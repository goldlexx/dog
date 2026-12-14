'use strict';
const fs=require('fs');
const path=require('path');
const parser=require('@babel/parser');
const postcss=require('postcss');
const root=path.join(__dirname,'..');
function walk(dir){
  return fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
    const file=path.join(dir,entry.name);
    if(entry.isDirectory())return walk(file);
    return /\.(?:js|mjs)$/.test(entry.name)?[file]:[];
  });
}
const jsFiles=['webpack.config.js','babel.config.js','postcss.config.js'];
for(const dir of ['src','scripts','tests'])jsFiles.push(...walk(path.join(root,dir)));
let errors=0;
for(const file of jsFiles){
  try{parser.parse(fs.readFileSync(file,'utf8'),{sourceType:'unambiguous'});}
  catch(error){errors++;console.error('JS syntax error '+path.relative(root,file)+':'+(error.loc?.line??0)+' — '+error.message);}
}
const cssFiles=fs.readdirSync(path.join(root,'src/css')).filter(file=>file.endsWith('.css'));
for(const name of cssFiles){
  const file=path.join(root,'src/css',name);
  try{postcss.parse(fs.readFileSync(file,'utf8'),{from:file});}
  catch(error){errors++;console.error('CSS syntax error '+name+':'+(error.line??0)+' — '+error.reason);}
}

const htmlFiles=['src/index.html','src/calculator.html','src/privacy.html','src/404.html'];
function htmlTags(html){return [...html.matchAll(/<[a-z](?:"[^"]*"|'[^']*'|[^'">])*>/gi)].map(match=>match[0]);}
function htmlAttr(tag,name){
  const pattern=new RegExp("\\\\b"+name+"\\\\s*=\\\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\\\s>]+))",'i');
  const match=tag.match(pattern);
  return match?match[1]??match[2]??match[3]??null:null;
}
for(const relative of htmlFiles){
  const file=path.join(root,relative);
  const html=fs.readFileSync(file,'utf8');
  const tags=htmlTags(html);
  const report=message=>{errors++;console.error('HTML quality error '+relative+': '+message);};
  if(tags.some(tag=>/\\sstyle\\s*=/i.test(tag)))report('inline style attributes are not allowed');
  if(tags.some(tag=>/\\son[a-z]+\\s*=/i.test(tag)))report('inline event handlers are not allowed');
  for(const tag of tags.filter(tag=>/^<img\\b/i.test(tag))){
    const alt=htmlAttr(tag,'alt');
    const hidden=htmlAttr(tag,'aria-hidden')==='true'||htmlAttr(tag,'role')==='presentation';
    if(alt===null)report('image is missing alt text');
    else if(alt.trim()===''&&!hidden)report('decorative image must be marked aria-hidden or presentation');
  }
  for(const match of html.matchAll(/<script\\b([^>]*)>([\\s\\S]*?)<\\/script>/gi)){
    const tag='<script '+match[1]+'>';
    const type=(htmlAttr(tag,'type')||'').toLowerCase();
    if(!htmlAttr(tag,'src')&&type!=='application/ld+json'&&match[2].trim())report('executable inline script found');
    if(type==='application/ld+json'){try{JSON.parse(match[2]);}catch{report('invalid JSON-LD structured data');}}
  }
  const cspTag=tags.find(tag=>/^<meta\\b/i.test(tag)&&(htmlAttr(tag,'http-equiv')||'').toLowerCase()==='content-security-policy');
  const csp=htmlAttr(cspTag||'','content')||'';
  for(const directive of ["default-src 'self'","base-uri 'self'","object-src 'none'","script-src 'self'","style-src 'self'"]){
    if(!csp.includes(directive))report('CSP is missing '+directive);
  }
  if(/'unsafe-inline'|'unsafe-eval'/.test(csp))report('CSP must not allow unsafe-inline or unsafe-eval');
  if(!tags.some(tag=>/^<meta\\b/i.test(tag)&&htmlAttr(tag,'name')==='referrer'))report('referrer policy meta tag missing');
  if(relative==='src/index.html'||relative==='src/calculator.html'){
    for(const name of ['twitter:title','twitter:description','twitter:image']){
      if(!tags.some(tag=>/^<meta\\b/i.test(tag)&&htmlAttr(tag,'name')===name))report('missing '+name+' metadata');
    }
  }
  for(const tag of tags.filter(tag=>/^<a\\b/i.test(tag)&&htmlAttr(tag,'target')==='_blank')){
    const rel=(htmlAttr(tag,'rel')||'').split(/\\s+/);
    if(!rel.includes('noopener'))report('target=_blank link must include rel=noopener');
  }
}

const htmlFiles=['src/index.html','src/calculator.html','src/privacy.html','src/404.html'];
function htmlTags(html){return [...html.matchAll(/<[a-z](?:"[^"]*"|'[^']*'|[^'">])*>/gi)].map(match=>match[0]);}
function htmlAttr(tag,name){
  const pattern=new RegExp("\\b"+name+"\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))",'i');
  const match=tag.match(pattern);
  return match?match[1]??match[2]??match[3]??null:null;
}
for(const relative of htmlFiles){
  const file=path.join(root,relative);
  const html=fs.readFileSync(file,'utf8');
  const tags=htmlTags(html);
  const report=message=>{errors++;console.error('HTML quality error '+relative+': '+message);};
  if(tags.some(tag=>/\sstyle\s*=|^<style\b/i.test(tag)))report('inline styles are not allowed');
  if(tags.some(tag=>/\son[a-z]+\s*=/i.test(tag)))report('inline event handlers are not allowed');
  for(const tag of tags.filter(tag=>/^<img\b/i.test(tag))){
    const alt=htmlAttr(tag,'alt');
    const hidden=htmlAttr(tag,'aria-hidden')==='true'||htmlAttr(tag,'role')==='presentation';
    if(alt===null)report('image is missing alt text');
    else if(alt.trim()===''&&!hidden)report('decorative image must be marked aria-hidden or presentation');
  }
  for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
    const tag='<script '+match[1]+'>';
    const type=(htmlAttr(tag,'type')||'').toLowerCase();
    if(!htmlAttr(tag,'src')&&type!=='application/ld+json'&&match[2].trim())report('executable inline script found');
    if(type==='application/ld+json'){try{JSON.parse(match[2]);}catch{report('invalid JSON-LD structured data');}}
  }
  const cspTag=tags.find(tag=>/^<meta\b/i.test(tag)&&(htmlAttr(tag,'http-equiv')||'').toLowerCase()==='content-security-policy');
  const csp=htmlAttr(cspTag||'','content')||'';
  for(const directive of ["default-src 'self'","base-uri 'self'","object-src 'none'","script-src 'self'","style-src 'self'"]){
    if(!csp.includes(directive))report('CSP is missing '+directive);
  }
  if(/'unsafe-inline'|'unsafe-eval'/.test(csp))report('CSP must not allow unsafe-inline or unsafe-eval');
  if(!tags.some(tag=>/^<meta\b/i.test(tag)&&htmlAttr(tag,'name')==='referrer'))report('referrer policy meta tag missing');
  if(relative==='src/index.html'||relative==='src/calculator.html'){
    for(const name of ['twitter:title','twitter:description','twitter:image']){
      if(!tags.some(tag=>/^<meta\b/i.test(tag)&&htmlAttr(tag,'name')===name))report('missing '+name+' metadata');
    }
  }
  for(const tag of tags.filter(tag=>/^<a\b/i.test(tag)&&htmlAttr(tag,'target')==='_blank')){
    const rel=(htmlAttr(tag,'rel')||'').split(/\s+/);
    if(!rel.includes('noopener'))report('target=_blank link must include rel=noopener');
  }
}
if(errors){console.error('Lint checks failed: '+errors+' error(s).');process.exit(1);}
console.log('Source checks passed: '+jsFiles.length+' JavaScript files, '+cssFiles.length+' CSS files and '+htmlFiles.length+' HTML templates.');
