import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createServer} from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
const dist=path.resolve('dist');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.ico':'image/x-icon','.woff2':'font/woff2','.svg':'image/svg+xml'};
const server=createServer((req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
  if(pathname==='/__axe.js'){
    const axePath=process.env.AXE_CORE_PATH;
    if(!axePath||!fs.existsSync(axePath)){res.writeHead(404).end('axe-core unavailable');return;}
    res.writeHead(200,{'content-type':'text/javascript; charset=utf-8','cache-control':'no-store'});
    fs.createReadStream(axePath).pipe(res);
    return;
  }
  const relative=pathname==='/'?'index.html':pathname.replace(/^\/+/, '');
  let file=path.resolve(dist,relative);
  if(!file.startsWith(dist+path.sep)&&file!==path.join(dist,'index.html')){res.writeHead(403).end();return;}
  if(fs.existsSync(file)&&fs.statSync(file).isDirectory())file=path.join(file,'index.html');
  if(!path.extname(file))file=path.join(file,'index.html');
  if(!fs.existsSync(file)){res.writeHead(404).end();return;}
  res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});
  fs.createReadStream(file).pipe(res);
});
await new Promise(resolve=>server.listen(4173,'127.0.0.1',resolve));
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'dachadog-chrome-'));
const chrome=spawn(process.env.CHROME_BIN||'google-chrome',['--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--no-first-run','--no-default-browser-check','--remote-debugging-port=9222','--remote-allow-origins=*','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',detached:process.platform!=='win32'});
let socket;
let chromeError=null;
chrome.on('error',error=>{chromeError=error;});
try{
  let version;
  for(let i=0;i<60;i++){
    if(chromeError)throw chromeError;
    try{const response=await fetch('http://127.0.0.1:9222/json/version');if(response.ok){version=await response.json();break;}}catch{}
    await delay(250);
  }
  assert.ok(version,'Chrome DevTools endpoint did not start');
  const targetResponse=await fetch('http://127.0.0.1:9222/json/new?about:blank',{method:'PUT'});
  assert.ok(targetResponse.ok,'Could not create Chrome page target');
  const target=await targetResponse.json();
  socket=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true});});
  let id=0;
  const pending=new Map();
  const exceptions=[];
  socket.addEventListener('message',event=>{
    const msg=JSON.parse(String(event.data));
    if(msg.id&&pending.has(msg.id)){
      const p=pending.get(msg.id);pending.delete(msg.id);
      if(msg.error)p.reject(new Error(msg.error.message));else p.resolve(msg.result||{});
    }else if(msg.method==='Runtime.exceptionThrown')exceptions.push(msg.params.exceptionDetails.text||'Uncaught exception');
  });
  function send(method,params={}){
    const command=++id;
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{pending.delete(command);reject(new Error('CDP timeout: '+method));},10000);
      pending.set(command,{resolve:value=>{clearTimeout(timer);resolve(value);},reject:error=>{clearTimeout(timer);reject(error);}});
      socket.send(JSON.stringify({id:command,method,params}));
    });
  }
  async function evaluate(expression){
    const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});
    if(result.exceptionDetails)throw new Error(result.exceptionDetails.text||'Browser evaluation failed');
    return result.result?.value;
  }
  async function waitUntil(check,label){
    for(let i=0;i<50;i++){if(await check())return;await delay(100);}
    throw new Error('Timed out: '+label);
  }
  async function navigate(url){
    await send('Page.navigate',{url});
    await waitUntil(async()=>{const state=await evaluate('({ready:document.readyState,url:location.href})');return state.ready==='complete'&&state.url===url;},url);
    await delay(250);
  }
  async function auditAccessibility(pageName){
    assert.ok(process.env.AXE_CORE_PATH,'AXE_CORE_PATH must point to the pinned axe-core build');
    await evaluate("new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='/__axe.js';script.onload=resolve;script.onerror=()=>reject(new Error('Could not load axe-core'));document.head.appendChild(script);})");
    const violations=await evaluate("axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}}).then(result=>result.violations.map(violation=>({id:violation.id,impact:violation.impact,help:violation.help,nodes:violation.nodes.map(node=>({target:node.target,summary:node.failureSummary}))})))");
    if(violations.length)throw new Error('WCAG accessibility violations on '+pageName+': '+JSON.stringify(violations));
    console.log('Axe WCAG 2.2 AA checks passed: '+pageName);
  }
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Network.setBlockedURLs',{urls:['https://mc.yandex.ru/*','https://mc.yandex.com/*']});
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await navigate('http://127.0.0.1:4173/');
  const home=await evaluate('({title:document.title,main:!!document.querySelector("main#main-content"),skip:!!document.querySelector(".skip-link")})');
  assert.ok(home.title.includes('ДачаДог')&&home.main&&home.skip,'Home landmark or skip link missing');
  await auditAccessibility('home');
  const routeCityLayout = "(()=>{const city=document.querySelector('.route__city'),steps=document.querySelector('.route__steps'),card=steps.lastElementChild,s=getComputedStyle(city),r=city.getBoundingClientRect(),p=steps.getBoundingClientRect();return {gap:r.top-p.bottom,aligned:Math.abs(r.left-p.left)<1&&Math.abs(r.width-p.width)<1,sameBackground:s.backgroundColor===getComputedStyle(card).backgroundColor,sameRadius:s.borderRadius===getComputedStyle(card).borderRadius,heading:city.querySelector('h3')?.textContent.trim(),steps:steps.children.length};})()";
  const mobileRoute = await evaluate(routeCityLayout);
  assert.ok(Math.abs(mobileRoute.gap-20)<1&&mobileRoute.aligned&&mobileRoute.sameBackground&&mobileRoute.sameRadius&&mobileRoute.heading==='Передержка в Москве'&&mobileRoute.steps===3,'City boarding card layout must match the existing route cards: '+JSON.stringify(mobileRoute));
  const analyticsBeforeInteraction=await evaluate("({stub:typeof window.ym==='function',queued:Array.isArray(window.ym.a),loaded:Array.from(document.scripts).some(script=>script.src==='https://mc.yandex.ru/metrika/tag.js')})");
  assert.ok(analyticsBeforeInteraction.stub&&analyticsBeforeInteraction.queued&&!analyticsBeforeInteraction.loaded,'Metrika must be queued but deferred before interaction');
  await evaluate("window.dispatchEvent(new Event('pointerdown'))");
  const analyticsAfterInteraction=await evaluate("Array.from(document.scripts).filter(script=>script.src==='https://mc.yandex.ru/metrika/tag.js').length");
  assert.equal(analyticsAfterInteraction,1,'Metrika should load exactly once after the first interaction');
  await evaluate("window.dispatchEvent(new Event('keydown'))");
  assert.equal(await evaluate("Array.from(document.scripts).filter(script=>script.src==='https://mc.yandex.ru/metrika/tag.js').length"),1,'Metrika must not be inserted more than once');
  const menu=await evaluate("(()=>{const b=document.querySelector('.top__menu-toggle'),n=document.getElementById('topNav');b.click();const opened=b.getAttribute('aria-expanded')==='true'&&n.classList.contains('is-open')&&getComputedStyle(n).display!=='none';document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));return {opened,closed:b.getAttribute('aria-expanded')==='false'&&!n.classList.contains('is-open')&&document.activeElement===b};})()");
  assert.ok(menu.opened&&menu.closed,'Mobile navigation open/close failed');
  // A real Tab from the opened disclosure must reach its first link.
  await evaluate("(()=>{const b=document.querySelector('.top__menu-toggle');b.focus();b.click();})()");
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
  assert.ok(await evaluate("document.activeElement===document.querySelector('#topNav a')"),'Tab must enter open mobile menu');
  await evaluate("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))");
  await evaluate("document.getElementById('reviewsMore').click()");
  await evaluate("document.getElementById('reviewsMore').scrollIntoView({behavior:'instant',block:'center'})");
  await evaluate("document.getElementById('reviewsMore').click()");
  await waitUntil(()=>evaluate("(()=>{const b=document.getElementById('reviewsMore'),r=b.getBoundingClientRect();return b.getAttribute('aria-expanded')==='false'&&r.top>=0&&r.bottom<=innerHeight;})()"),'reviews collapse keeps button visible');

  const calculatorMenuLink=await evaluate("(()=>{const b=document.querySelector('.top__menu-toggle');b.click();const a=document.querySelector('#topNav .top__nav-mobile');const result={visible:!!a&&a.getClientRects().length>0,label:a?.textContent.trim(),href:a?.getAttribute('href'),last:a?.nextElementSibling?.classList.contains('top__nav-cta')};b.click();return result;})()");
  assert.deepEqual(calculatorMenuLink,{visible:true,label:'Калькулятор корма',href:'/tools/food-calculator/',last:true},'Mobile calculator menu link missing or misplaced');
  const carousel=await evaluate("(()=>{const b=document.getElementById('carouselToggle');b.click();const paused=b.getAttribute('aria-pressed')==='true'&&b.textContent.trim()==='Продолжить';b.click();return {paused,resumed:b.getAttribute('aria-pressed')==='false'&&b.textContent.trim()==='Пауза'};})()");
  assert.ok(carousel.paused&&carousel.resumed,'Carousel pause/resume failed');
  // Preserve the original gallery geometry and verify every per-photo focal point.
  const galleryCrop = await evaluate("Array.from(document.querySelectorAll('#dogGallery .car__slide')).map(slide=>{const img=slide.querySelector('img'),s=getComputedStyle(img),r=img.getBoundingClientRect();return {position:s.objectPosition,expected:'50% '+(slide.dataset.cropY||'50')+'%',fit:s.objectFit,width:r.width,height:r.height,slideWidth:slide.getBoundingClientRect().width};})");
  assert.equal(galleryCrop.length,49,'All original gallery photos must remain');
  assert.ok(galleryCrop.every(c=>c.fit==='cover'&&c.position===c.expected&&Math.abs(c.width-c.slideWidth)<1&&Math.abs(c.height-galleryCrop[0].height)<1),'Gallery crop or card geometry mismatch: '+JSON.stringify(galleryCrop.filter(c=>c.fit!=='cover'||c.position!==c.expected||Math.abs(c.width-c.slideWidth)>=1||Math.abs(c.height-galleryCrop[0].height)>=1)));
  assert.equal(galleryCrop.filter(c=>c.expected!=='50% 50%').length,41,'All reviewed focal points must be applied');

  await evaluate('window.scrollTo({top:document.documentElement.scrollHeight,behavior:"auto"})');
  await delay(150);
  const mobileTopHidden = "(()=>{const b=document.getElementById('toTop');return scrollY>800&&getComputedStyle(b).display==='none'&&!b.classList.contains('is-visible')&&b.getAttribute('aria-hidden')==='true'&&b.tabIndex===-1;})()";
  await waitUntil(()=>evaluate(mobileTopHidden),'back-to-top absent on mobile after scrolling');
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:1,mobile:false});
  await waitUntil(()=>evaluate("matchMedia('(min-width: 1025px)').matches"),'desktop viewport');
  const desktopRoute = await evaluate(routeCityLayout);
  assert.ok(Math.abs(desktopRoute.gap-20)<1&&desktopRoute.aligned&&desktopRoute.sameBackground&&desktopRoute.sameRadius&&desktopRoute.steps===3,'City boarding card must align beneath the desktop route grid: '+JSON.stringify(desktopRoute));
  assert.ok(await evaluate("document.querySelector('#topNav .top__nav-mobile').getClientRects().length===0"),'Calculator menu link must remain hidden on desktop');
  await evaluate('window.scrollTo({top:document.documentElement.scrollHeight,behavior:"instant"})');
  await waitUntil(()=>evaluate("document.getElementById('toTop').classList.contains('is-visible')"),'visible desktop back-to-top');
  // Fixed elements align to the layout viewport, which excludes classic scrollbars.
  const desktopTop = await evaluate("(()=>{const b=document.getElementById('toTop'),r=b.getBoundingClientRect(),v=document.documentElement,s=getComputedStyle(b);return {right:v.clientWidth-r.right,bottom:v.clientHeight-r.bottom,cssRight:s.right,cssBottom:s.bottom,viewport:v.clientWidth,innerWidth:innerWidth};})()");
  assert.ok(Math.abs(desktopTop.right-16)<1&&Math.abs(desktopTop.bottom-16)<1&&desktopTop.cssRight==='16px'&&desktopTop.cssBottom==='16px','Desktop back-to-top must be in the lower right: '+JSON.stringify(desktopTop));
  await evaluate('document.getElementById("toTop").focus();document.getElementById("toTop").click()');
  await waitUntil(()=>evaluate('window.scrollY<10'),'scroll to top');
  assert.ok(await evaluate("(()=>{const b=document.getElementById('toTop');return b.getAttribute('aria-hidden')==='true'&&b.tabIndex===-1&&document.activeElement.id==='main-content';})()"),'Back-to-top focus handling failed');
  await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await waitUntil(()=>evaluate("matchMedia('(max-width: 768px)').matches"),'mobile viewport restored');
  await evaluate("document.querySelector('.top__menu-toggle').click()");
  assert.ok(await evaluate("document.querySelector('#topNav .top__nav-mobile').getClientRects().length>0"),'Calculator menu link must be visible before navigation');
  await evaluate("document.querySelector('#topNav .top__nav-mobile').click();true");
  await waitUntil(()=>evaluate("location.pathname==='/tools/food-calculator/'&&document.readyState==='complete'&&!!document.getElementById('calcForm')"),'calculator opens from mobile menu');
  await delay(250);
  await auditAccessibility('food calculator');
  // Reproduce navigation from the bottom of the mobile wizard, with the
  // progress row above the viewport. All successful step changes restore it.
  const progressVisible = "(()=>{const card=document.querySelector('.calc-card').getBoundingClientRect(),progress=document.querySelector('.calc-progress').getBoundingClientRect(),legend=document.querySelector('.calc-step.is-active legend').getBoundingClientRect();return card.top>=0&&card.top<=24&&progress.top>=0&&progress.bottom<=innerHeight&&legend.bottom<=innerHeight;})()";
  async function navigateCalculatorStep(from, to, action) {
    const selector = '[data-step="' + from + '"] [data-' + action + ']';
    await evaluate("(()=>{const p=document.querySelector('.calc-progress');window.scrollTo({top:p.getBoundingClientRect().bottom+scrollY+20,behavior:'instant'});})()");
    assert.ok(await evaluate("document.querySelector('.calc-progress').getBoundingClientRect().bottom<0"),'Progress should be above viewport before changing step');
    await evaluate("document.querySelector("+JSON.stringify(selector)+").click()");
    await waitUntil(()=>evaluate(progressVisible),'calculator progress visible after step '+from+' to '+to);
    assert.equal(await evaluate("document.querySelector('.calc-progress [aria-current]').dataset.stepDot"),String(to),'Progress indicator did not update');
  }
  await evaluate("document.getElementById('weight').value='10'");
  await navigateCalculatorStep(1,2,'next');
  await navigateCalculatorStep(2,3,'next');
  await navigateCalculatorStep(3,2,'back');
  await navigateCalculatorStep(2,1,'back');
  console.log('Mobile calculator: progress visible after all forward and backward step transitions.');

  const result=await evaluate("(()=>{const f=document.getElementById('calcForm'),w=document.getElementById('weight');w.value='10';w.dispatchEvent(new Event('input',{bubbles:true}));f.querySelector('[data-step=\"1\"] [data-next]').click();f.querySelector('[data-step=\"2\"] [data-back]').click();const focusReturned=document.activeElement===w;f.querySelector('[data-step=\"1\"] [data-next]').click();f.querySelector('[data-step=\"2\"] [data-next]').click();const k=document.getElementById('kcal');k.value='350';k.dispatchEvent(new Event('input',{bubbles:true}));f.requestSubmit();return {focusReturned,visible:!document.getElementById('result').hidden,grams:document.getElementById('resGrams').textContent,daily:document.getElementById('stayDaily').getAttribute('aria-describedby').includes('stayError'),days:document.getElementById('stayDays').getAttribute('aria-describedby').includes('stayError')};})()");
  assert.ok(result.focusReturned&&result.visible&&result.grams==='180','Calculator flow or result failed');
  assert.ok(result.daily&&result.days,'Stay calculator validation descriptions missing');

  const setStay = (id,value)=>evaluate("(()=>{const e=document.getElementById("+JSON.stringify(id)+");e.value="+JSON.stringify(value)+";e.dispatchEvent(new Event('input',{bubbles:true}));})()");
  const stayText = id=>evaluate("document.getElementById("+JSON.stringify(id)+").textContent");
  await setStay('stayDaily','220');
  await evaluate("(()=>{const f=document.getElementById('calcForm');f.weight.value='8,5';f.kcal.value='360';f.requestSubmit();})()");
  assert.equal(await stayText('resGrams'),'155');
  assert.equal(await evaluate("document.getElementById('stayDaily').value"),'220','Upper estimate must preserve manual portion');
  assert.equal(await stayText('stayTotal'),'1,694');
  await evaluate("document.getElementById('useCalculatedPortion').click()");
  assert.equal(await evaluate("document.getElementById('stayDaily').value"),'155','Explicit transfer should apply estimated portion');
  assert.equal(await stayText('stayTotal'),'1,194');
  await evaluate("document.getElementById('resetCalc').click()");
  assert.equal(await evaluate("document.getElementById('stayDaily').value"),'155','Reset upper calculator must not change independent stay form');
  await setStay('stayDaily','101');
  await setStay('stayDays','10');
  await setStay('stayReserve','0');
  await setStay('stayMeals','3');
  assert.equal(await stayText('stayTotal'),'1,01');
  assert.equal(await stayText('stayPerMeal'),'≈ 33,667 г');
  await evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>Promise.reject(new Error('blocked'))}})");
  await evaluate("document.getElementById('stayCopy').click()");
  await waitUntil(async()=>Boolean(await stayText('stayCopyStatus')),'clipboard fallback');
  await setStay('stayDays','1.5');
  assert.equal(await stayText('stayCopyStatus'),'','Invalid input must clear previous copied text');
  assert.ok((await stayText('stayError')).includes('целое число'));
  await setStay('stayDaily','1');
  await setStay('stayDays','1');
  assert.equal(await stayText('stayTotal'),'1');
  assert.equal(await stayText('stayUnit'),'г');
  await evaluate("Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:()=>new Promise(resolve=>{window.finishCopy=resolve;})}})");
  await evaluate("document.getElementById('stayCopy').click()");
  await setStay('stayDaily','2');
  await evaluate("window.finishCopy();true");
  assert.equal(await stayText('stayCopyStatus'),'','Late clipboard completion must not show stale status');
  const goals=await evaluate("(()=>{const a=document.querySelector('a[href*=\"max.ru\"]');a.addEventListener('click',e=>e.preventDefault(),{once:true});const count=()=>window.ym.a.filter(x=>x[1]==='reachGoal'&&x[2]==='click_max').length;const before=count();a.click();return count()-before;})()");
  assert.equal(goals,1,'A MAX click must enqueue exactly one goal');
  const calcBundle=await evaluate("Array.from(document.scripts).find(s=>/calculator\\.[a-f0-9]+\\.js/.test(s.src)).src");
  await send('Network.setCacheDisabled',{cacheDisabled:true});
  await send('Network.setBlockedURLs',{urls:['https://mc.yandex.ru/*','https://mc.yandex.com/*',calcBundle]});
  await navigate('http://127.0.0.1:4173/tools/food-calculator/');
  assert.ok(await evaluate("document.getElementById('stayDaily').disabled&&document.getElementById('stayCopy').disabled&&document.getElementById('stayTotal').textContent==='—'&&document.querySelector('#calcForm fieldset').disabled"),'Failed JS must not present usable forms or fake results');
  console.log('Independent audit regression tests passed.');
  if(exceptions.length)throw new Error('Browser runtime exceptions: '+exceptions.join('; '));
  console.log('Browser smoke tests passed: mobile menu, carousel, back-to-top and calculator.');
}finally{
  if(socket&&socket.readyState===WebSocket.OPEN)socket.close();
  const exited=()=>chrome.exitCode!==null||chrome.signalCode!==null;
  try{
    if(process.platform!=='win32')process.kill(-chrome.pid,'SIGTERM');
    else chrome.kill('SIGTERM');
  }catch{}
  if(!exited())await Promise.race([once(chrome,'exit'),delay(2500)]);
  if(!exited()){
    try{
      if(process.platform!=='win32')process.kill(-chrome.pid,'SIGKILL');
      else chrome.kill('SIGKILL');
    }catch{}
    if(!exited())await Promise.race([once(chrome,'exit'),delay(1500)]);
  }
  await new Promise(resolve=>server.close(resolve));
  fs.rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:200});
}
