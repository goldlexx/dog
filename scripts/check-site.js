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
  const ids=[...html.matchAll(/\bid=["']([^"']+)["']/gi)].map(m=>m[1]);
  const duplicates=ids.filter((id,index)=>ids.indexOf(id)!==index);
  if(duplicates.length)fail(page.file+': duplicate IDs '+[...new Set(duplicates)].join(', '));
  for(const [index,match] of [...html.matchAll(/<img\b[^>]*>/gi)].entries()){
    const tag=match[0];
    if(!/\balt=["'][^"']*["']/i.test(tag))fail(page.file+': image '+(index+1)+' has no alt attribute');
    const src=tag.match(/\bsrc=["']([^"']+)["']/i)?.[1]||'';
    const remote=/^https?:\/\//i.test(src);
    const decorative=/\balt=["']\s*["']/i.test(tag);
    if(!remote&&!decorative&&(!/\bwidth=["']\d+["']/i.test(tag)||!/\bheight=["']\d+["']/i.test(tag)))fail(page.file+': meaningful image '+(index+1)+' has no dimensions');
  }
  if(!/<main\b/i.test(html))fail(page.file+': main landmark missing');
  if(!/<title>[^<]+<\/title>/i.test(html))fail(page.file+': title missing');
  if(!/<meta[^>]+name=["']description["']/i.test(html))fail(page.file+': description missing');
  for(const match of html.matchAll(/\baria-controls=["']([^"']+)["']/gi)){
    if(!ids.includes(match[1]))fail(page.file+': aria-controls target #'+match[1]+' missing');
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
    if(!targetHtml.includes('id="'+id+'"')&&!targetHtml.includes("id='"+id+"'"))fail(source+': missing fragment #'+id);
  }
}
for(const page of pages){
  const html=documents.get(page.route);
  if(!html)continue;
  for(const match of html.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi))checkReference(match[1],page.route,page.file);
  const refs=[
    ...[...html.matchAll(/<(?:img|script|source)\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)].map(m=>m[1]),
    ...[...html.matchAll(/<link\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi)].map(m=>m[1])
  ];
  refs.forEach(ref=>checkReference(ref,page.route,page.file));
  for(const match of html.matchAll(/\bsrcset=["']([^"']+)["']/gi)){
    match[1].split(',').forEach(candidate=>checkReference(candidate.trim().split(/\s+/)[0],page.route,page.file));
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
const files=fs.readdirSync(dist);
for(const pattern of [/^main\.[a-f0-9]{8}\.js$/i,/^main\.[a-f0-9]{8}\.css$/i,/^calculator\.[a-f0-9]{8}\.js$/i,/^calculator\.[a-f0-9]{8}\.css$/i]){
  if(!files.some(name=>pattern.test(name)))fail('hashed asset missing: '+pattern);
}
if(process.exitCode)process.exit(1);
console.log('Site check passed: pages, headings, image attributes, internal links, assets, sitemap, robots and hashed bundles.');
