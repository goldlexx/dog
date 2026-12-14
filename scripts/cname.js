// Runs after the build: writes the custom domain and the Yandex.Webmaster and Google Search Console verification files into dist,
// so GitHub Pages keeps dachadog.ru and the site can be verified after every deploy.
const fs = require('fs');
const path = require('path');
const indexNowConfig = require('./indexnow.config.json');
const dir = path.join(__dirname, '..', 'dist');
fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'CNAME'), 'dachadog.ru\n');
fs.copyFileSync(path.join(__dirname, '..', '.nojekyll'), path.join(dir, '.nojekyll'));
const verification =
  '<html>\n    <head>\n        <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">\n    </head>\n' +
  '    <body>Verification: 2061106fdd976aaf</body>\n</html>\n';
fs.writeFileSync(path.join(dir, 'yandex_2061106fdd976aaf.html'), verification);
fs.writeFileSync(path.join(dir, 'google0189880190f5cf63.html'),
  'google-site-verification: google0189880190f5cf63.html');
const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  '  <url>\n    <loc>https://dachadog.ru/</loc>\n  </url>\n' +
  '  <url>\n    <loc>https://dachadog.ru/tools/food-calculator/</loc>\n  </url>\n  <url>\n    <loc>https://dachadog.ru/privacy/</loc>\n  </url>\n</urlset>\n';
fs.writeFileSync(path.join(dir, 'sitemap.xml'), sitemap);
fs.copyFileSync(path.join(__dirname, 'og-cover.jpg'), path.join(dir, 'og-cover.jpg'));
const faviconDir = path.join(__dirname, '..', 'src', 'img', 'ico');
for (const name of ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png']) {
  fs.copyFileSync(path.join(faviconDir, name), path.join(dir, name));
}
fs.copyFileSync(path.join(__dirname, '..', 'src', '404.html'), path.join(dir, '404.html'));
fs.copyFileSync(path.join(__dirname, '..', 'src', '404.css'), path.join(dir, '404.css'));
fs.copyFileSync(path.join(__dirname, '..', 'src', 'privacy.css'), path.join(dir, 'privacy.css'));
fs.mkdirSync(path.join(dir, 'privacy'), { recursive: true });
fs.copyFileSync(path.join(__dirname, '..', 'src', 'privacy.html'), path.join(dir, 'privacy', 'index.html'));
fs.writeFileSync(path.join(dir, 'robots.txt'), 'User-agent: *\nAllow: /\n\nSitemap: https://dachadog.ru/sitemap.xml\n');
fs.writeFileSync(path.join(dir, `${indexNowConfig.key}.txt`), indexNowConfig.key, 'utf8');
console.log(`CNAME, .nojekyll, verification files, ${indexNowConfig.key}.txt, sitemap.xml, og-cover.jpg, favicon assets, 404.html and robots.txt written to dist`);
