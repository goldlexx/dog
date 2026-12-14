'use strict';
const fs=require('fs');
const path=require('path');
const dist=path.resolve(__dirname,'..','dist');
const pages=[
  {route:'/',file:'index.html',h1:'Передержка собак за городом и в Москве'},
  {route:'/tools/food-calculator/',file:'tools/food-calculator/index.html',h1:'Калькулятор корма для собак'},
  {route:'/privacy/',file:'privacy/index.html'}
];
function fail(message){console.error('Site check failed: '+message);process.exitCode=1;}
function read(file){
  const full=path.join(dist,file);
  if(!fs.existsSync(full)){fail('missing file: '+file);return '';}
  return fs.readFileSync(full,'utf8');
}
function attr(tag,name){
  const re=new RegExp("\\b"+name+"\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))","i");
  const match=tag.match(re);
  if(!match)return null;
  return match[1]??match[2]??match[3]??'';
}
function tags(html){return [...html.matchAll(/<[^>]+>/g)].map(match=>match[0]);}
function idsIn(html){return tags(html).map(tag=>attr(tag,'id')).filter(id=>id!==null);}
function resolvePublicFile(pathname){
  const clean=decodeURIComponent(pathname).replace(/^\/+/, '');
  let candidate=path.resolve(dist,clean||'index.html');
  if(!candidate.startsWith(dist+path.sep)&&candidate!==path.join(dist,'index.html'))return null;
  if(fs.existsSync(candidate)&&fs.statSync(candidate).isDirectory())candidate=path.join(candidate,'index.html');
  else if(!path.extname(candidate))candidate=path.join(candidate,'index.html');
  return candidate;
}
const documents=new Map();
for(const page of pages){
  const html=read(page.file);
  if(!html)continue;
  documents.set(page.route,html);
  const h1=[...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)];
  if(h1.length!==1)fail(page.file+': expected one H1, found '+h1.length);
  if(page.h1&&!h1[0]?.[1].includes(page.h1))fail(page.file+': unexpected H1');
  const ids=idsIn(html);
  const duplicates=ids.filter((id,index)=>ids.indexOf(id)!==index);
  if(duplicates.length)fail(page.file+': duplicate IDs '+[...new Set(duplicates)].join(', '));
  for(const [index,tag] of tags(html).filter(tag=>/^<img\b/i.test(tag)).entries()){
    const alt=attr(tag,'alt');
    const src=attr(tag,'src')||'';
    const hidden=attr(tag,'aria-hidden')==='true'||attr(tag,'role')==='presentation';
    const remote=/^https?:\/\//i.test(src);
    if(alt===null&&!hidden&&!remote)fail(page.file+': image '+(index+1)+' has no alt attribute');
    if(alt===''&&!hidden&&!remote)fail(page.file+': decorative image '+(index+1)+' should be aria-hidden');
    const decorative=alt===''||hidden;
    if(!remote&&!decorative&&(!attr(tag,'width')||!attr(tag,'height')))fail(page.file+': meaningful image '+(index+1)+' has no intrinsic dimensions');
  }
  if(!/<main\b/i.test(html))fail(page.file+': main landmark missing');
  if(!/<title>[^<]+<\/title>/i.test(html))fail(page.file+': title missing');
  const hasDescription=tags(html).some(tag=>/^<meta\b/i.test(tag)&&attr(tag,'name')==='description');
  if(!hasDescription)fail(page.file+': meta description missing');

  const meta=(name,attribute='name')=>tags(html).find(tag=>/^<meta\b/i.test(tag)&&attr(tag,attribute)===name);
  const cspTag=meta('Content-Security-Policy','http-equiv');
  const csp=attr(cspTag||'','content')||'';
  for(const directive of ["default-src 'self'","base-uri 'self'","object-src 'none'","script-src 'self'","style-src 'self'"]){
    if(!csp.includes(directive))fail(page.file+': CSP is missing '+directive);
  }
  if(/'unsafe-inline'|'unsafe-eval'/.test(csp))fail(page.file+': CSP allows unsafe inline execution');
  const referrerTag=meta('referrer');
  if(attr(referrerTag||'','content')!=='strict-origin-when-cross-origin')fail(page.file+': referrer policy missing');
  if(tags(html).some(tag=>/\sstyle\s*=|^<style\b/i.test(tag)||/\son[a-z]+\s*=/i.test(tag)))fail(page.file+': inline styles or event handlers found');
  for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
    const scriptTag='<script '+match[1]+'>';
    const type=(attr(scriptTag,'type')||'').toLowerCase();
    if(!attr(scriptTag,'src')&&type!=='application/ld+json'&&match[2].trim())fail(page.file+': executable inline script found');
    if(type==='application/ld+json'){try{JSON.parse(match[2]);}catch{fail(page.file+': invalid JSON-LD');}}
  }
  if(page.route!=='/privacy/'){
    for(const name of ['twitter:title','twitter:description','twitter:image']){
      if(!meta(name))fail(page.file+': '+name+' metadata missing');
    }
  }
  for(const tag of tags(html).filter(tag=>/^<a\b/i.test(tag)&&attr(tag,'target')==='_blank')){
    if(!(attr(tag,'rel')||'').split(/\s+/).includes('noopener'))fail(page.file+': target=_blank link must include rel=noopener');
  }
  if(page.route==='/privacy/'&&!fs.existsSync(path.join(dist,'privacy.css')))fail('privacy.css missing');
  if(!fs.existsSync(path.join(dist,'404.css')))fail('404.css missing');

  const meta=(name,attribute='name')=>tags(html).find(tag=>/^<meta\\b/i.test(tag)&&attr(tag,attribute)===name);
  const cspTag=meta('Content-Security-Policy','http-equiv');
  const csp=attr(cspTag||'','content')||'';
  for(const directive of ["default-src 'self'","base-uri 'self'","object-src 'none'","script-src 'self'","style-src 'self'"]){
    if(!csp.includes(directive))fail(page.file+': CSP is missing '+directive);
  }
  if(/'unsafe-inline'|'unsafe-eval'/.test(csp))fail(page.file+': CSP allows unsafe inline execution');
  const referrerTag=meta('referrer');
  if(attr(referrerTag||'','content')!=='strict-origin-when-cross-origin')fail(page.file+': referrer policy missing');
  if(tags(html).some(tag=>/\\sstyle\\s*=/i.test(tag)||/\\son[a-z]+\\s*=/i.test(tag)))fail(page.file+': inline styles or event handlers found');
  for(const match of html.matchAll(/<script\\b([^>]*)>([\\s\\S]*?)<\\/script>/gi)){
    const scriptTag='<script '+match[1]+'>';
    const type=(attr(scriptTag,'type')||'').toLowerCase();
    if(!attr(scriptTag,'src')&&type!=='application/ld+json'&&match[2].trim())fail(page.file+': executable inline script found');
    if(type==='application/ld+json'){try{JSON.parse(match[2]);}catch{fail(page.file+': invalid JSON-LD');}}
  }
  if(page.route!=='/privacy/'){
    for(const name of ['twitter:title','twitter:description','twitter:image']){
      if(!meta(name))fail(page.file+': '+name+' metadata missing');
    }
  }
  for(const tag of tags(html).filter(tag=>/^<a\\b/i.test(tag)&&attr(tag,'target')==='_blank')){
    if(!(attr(tag,'rel')||'').split(/\\s+/).includes('noopener'))fail(page.file+': target=_blank link must include rel=noopener');
  }
  if(page.route==='/privacy/'&&!fs.existsSync(path.join(dist,'privacy.css')))fail('privacy.css missing');

  for(const tag of tags(html)){
    const controls=attr(tag,'aria-controls');
    if(controls&&!ids.includes(controls))fail(page.file+': aria-controls target #'+controls+' missing');
  }
}
function checkReference(ref,route,source){
  if(!ref||/^(?:data:|blob:|mailto:|tel:|javascript:)/i.test(ref))return;
  let url;
  try{url=new URL(ref,'https://dachadog.ru'+route);}catch{fail(source+': invalid reference '+ref);return;}
  if(url.origin!=='https://dachadog.ru')return;
  const target=resolvePublicFile(url.pathname);
  if(!target||!fs.existsSync(target)){fail(source+': missing target '+ref);return;}
  if(url.hash){
    const targetHtml=fs.readFileSync(target,'utf8');
    const id=decodeURIComponent(url.hash.slice(1));
    if(!idsIn(targetHtml).includes(id))fail(source+': missing fragment #'+id);
  }
}
for(const page of pages){
  const html=documents.get(page.route);
  if(!html)continue;
  for(const tag of tags(html)){
    if(/^<a\b/i.test(tag)){const href=attr(tag,'href');if(href)checkReference(href,page.route,page.file);}
    if(/^<(?:img|script|source)\b/i.test(tag)){const src=attr(tag,'src');if(src)checkReference(src,page.route,page.file);}
    if(/^<link\b/i.test(tag)){const href=attr(tag,'href');if(href)checkReference(href,page.route,page.file);}
    const srcset=attr(tag,'srcset');
    if(srcset)srcset.split(',').forEach(candidate=>checkReference(candidate.trim().split(/\s+/)[0],page.route,page.file));
  }
}
for(const name of fs.readdirSync(dist).filter(file=>file.endsWith('.css'))){
  const css=read(name);
  for(const match of css.matchAll(/url\((?:["']?)([^)"']+)(?:["']?)\)/gi))checkReference(match[1],'/',name);
}
const sitemap=read('sitemap.xml');
for(const match of sitemap.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)){
  const url=new URL(match[1]);
  const target=resolvePublicFile(url.pathname);
  if(!target||!fs.existsSync(target))fail('sitemap page missing: '+url.href);
}
if(!read('robots.txt').includes('https://dachadog.ru/sitemap.xml'))fail('robots.txt has no sitemap reference');
if(!fs.existsSync(path.join(dist,'.nojekyll')))fail('dist/.nojekyll missing');
for(const name of ['favicon.svg','favicon.ico','apple-touch-icon.png']){
  if(!fs.existsSync(path.join(dist,name)))fail('favicon asset missing: '+name);
}
const files=fs.readdirSync(dist);
for(const pattern of [/^main\.[a-f0-9]{8}\.js$/i,/^main\.[a-f0-9]{8}\.css$/i,/^calculator\.[a-f0-9]{8}\.js$/i,/^calculator\.[a-f0-9]{8}\.css$/i]){
  if(!files.some(name=>pattern.test(name)))fail('hashed asset missing: '+pattern);
}
if(process.exitCode)process.exit(1);
console.log('Site check passed: pages, headings, image attributes, internal links, assets, sitemap, robots and hashed bundles.');
