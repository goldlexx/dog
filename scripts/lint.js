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
if(errors){console.error('Syntax checks failed: '+errors+' error(s).');process.exit(1);}
console.log('Syntax checks passed: '+jsFiles.length+' JavaScript files and '+cssFiles.length+' CSS files.');
