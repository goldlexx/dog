'use strict';

const { execFileSync } = require('child_process');
const path = require('path');
const config = require('./indexnow.config.json');

const IGNORED_HTML_RE = /^(404\.html|yandex_[0-9a-f]+\.html|google[0-9a-f]+\.html)$/i;

function parseArgs(argv) {
  const args = {
    ref: 'origin/gh-pages',
    base: null,
    urls: null,
    endpoint: config.endpoint,
    dryRun: false,
    verifyKeyOnly: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--ref' && argv[i + 1]) {
      args.ref = argv[++i];
    } else if (arg === '--base' && argv[i + 1]) {
      args.base = argv[++i];
    } else if (arg === '--urls' && argv[i + 1]) {
      args.urls = argv[++i]
        .split(',')
        .map((u) => u.trim())
        .filter(Boolean);
    } else if (arg === '--endpoint' && argv[i + 1]) {
      args.endpoint = argv[++i];
    } else if (arg === '--dry-run') {
      args.dryRun = true;
    } else if (arg === '--verify-key-only') {
      args.verifyKeyOnly = true;
    } else {
      throw new Error(`Unknown or incomplete argument: ${arg}`);
    }
  }

  return args;
}

function readGitFile(ref, filePath) {
  try {
    return execFileSync('git', ['show', `${ref}:${filePath}`], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    });
  } catch {
    return '';
  }
}

function extractSitemapLocs(xml) {
  const locs = new Set();
  const re = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;
  let match;
  while ((match = re.exec(xml)) !== null) {
    locs.add(match[1].trim());
  }
  return locs;
}

function mapPathToUrl(rawPath, host, key) {
  const p = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!p || p === `${key}.txt`) {
    return [];
  }

  if (p === 'index.html') {
    return [`https://${host}/`];
  }
  if (p.endsWith('/index.html')) {
    const dir = p.slice(0, -'index.html'.length);
    return [`https://${host}/${dir}`];
  }
  if (p.endsWith('.html')) {
    if (IGNORED_HTML_RE.test(p)) {
      return [];
    }
    return [`https://${host}/${p}`];
  }
  if (/^main(?:\.[a-f0-9]{8})?\.(?:js|css)$/i.test(p)) {
    return [`https://${host}/`];
  }
  if (/^calculator(?:\.[a-f0-9]{8})?\.(?:js|css)$/i.test(p)) {
    return [`https://${host}/tools/food-calculator/`];
  }

  return [];
}

function detectChangedUrls(baseRef, targetRef, host, key) {
  const diffOutput = execFileSync(
    'git',
    ['diff', '--name-status', baseRef, targetRef],
    { encoding: 'utf8' }
  );

  const urls = new Set();
  let sitemapChanged = false;

  for (const line of diffOutput.split(/\r?\n/)) {
    if (!line.trim()) {
      continue;
    }
    const parts = line.split('\t');
    const status = parts[0];
    const paths = status.startsWith('R') || status.startsWith('C')
      ? [parts[1], parts[2]]
      : [parts[1]];

    for (const filePath of paths) {
      if (!filePath) {
        continue;
      }
      const normalized = filePath.replace(/\\/g, '/').replace(/^\/+/, '');
      if (normalized === 'sitemap.xml') {
        sitemapChanged = true;
        continue;
      }
      for (const url of mapPathToUrl(normalized, host, key)) {
        urls.add(url);
      }
    }
  }

  if (sitemapChanged) {
    const baseLocs = extractSitemapLocs(readGitFile(baseRef, 'sitemap.xml'));
    const targetLocs = extractSitemapLocs(readGitFile(targetRef, 'sitemap.xml'));
    for (const loc of targetLocs) {
      if (!baseLocs.has(loc)) {
        urls.add(loc);
      }
    }
    for (const loc of baseLocs) {
      if (!targetLocs.has(loc)) {
        urls.add(loc);
      }
    }
  }

  const prefix = `https://${host}/`;
  return Array.from(urls)
    .filter((u) => u.startsWith(prefix))
    .sort();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function verifyKeyLocation(keyLocation, expectedKey) {
  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const res = await fetch(keyLocation, {
        method: 'GET',
        signal: AbortSignal.timeout(10000),
      });
      const body = (await res.text()).trim();
      if (res.status === 200 && body === expectedKey) {
        console.log(`Key file verified (${res.status}): ${keyLocation}`);
        return;
      }
      throw new Error(`Unexpected response from ${keyLocation}: HTTP ${res.status}, body=${JSON.stringify(body)}`);
    } catch (err) {
      if (attempt === maxAttempts) {
        throw err;
      }
      console.warn(`Key verification attempt ${attempt}/${maxAttempts} failed: ${err.message}. Retrying in 5s...`);
      await sleep(5000);
    }
  }
}

async function submitIndexNow(endpoint, payload) {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(15000),
  });

  const text = await res.text();
  console.log(`IndexNow response (${endpoint}): HTTP ${res.status} ${res.statusText}`);
  if (text.trim()) {
    console.log(`Response body: ${text.trim()}`);
  }

  if (res.status !== 200 && res.status !== 202) {
    throw new Error(`IndexNow submission failed with HTTP ${res.status}`);
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const { host, key } = config;
  const keyLocation = `https://${host}/${key}.txt`;

  if (args.verifyKeyOnly) {
    await verifyKeyLocation(keyLocation, key);
    return;
  }

  const prefix = `https://${host}/`;
  let urlList;

  if (args.urls) {
    urlList = Array.from(new Set(args.urls))
      .filter((u) => u.startsWith(prefix))
      .sort();
  } else {
    const baseRef = args.base || `${args.ref}~1`;
    urlList = detectChangedUrls(baseRef, args.ref, host, key);
  }

  if (urlList.length === 0) {
    console.log('No changed indexable page URLs detected. Skipping IndexNow notification.');
    return;
  }

  const payload = {
    host,
    key,
    keyLocation,
    urlList,
  };

  if (args.dryRun) {
    console.log('Dry-run mode. Detected URLs and payload:');
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  await verifyKeyLocation(keyLocation, key);
  await submitIndexNow(args.endpoint, payload);
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
