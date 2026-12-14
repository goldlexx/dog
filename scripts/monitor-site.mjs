const base=(process.env.SITE_URL||'https://dachadog.ru').replace(/\/$/,'');
const checks=[
  {path:'/',marker:'Передержка собак за городом и в Москве'},
  {path:'/tools/food-calculator/',marker:'Калькулятор корма для собак'},
  {path:'/privacy/',marker:'Политика обработки персональных данных'},
  {path:'/robots.txt',marker:'Sitemap: https://dachadog.ru/sitemap.xml'},
  {path:'/sitemap.xml',marker:'https://dachadog.ru/tools/food-calculator/'}
];
for(const item of checks){
  const url=base+item.path;
  let error;
  for(let attempt=1;attempt<=3;attempt++){
    try{
      const response=await fetch(url,{redirect:'follow',signal:AbortSignal.timeout(20000),headers:{'user-agent':'DachaDog-Uptime-Monitor/1.0'}});
      const body=await response.text();
      if(!response.ok)throw new Error('HTTP '+response.status);
      if(!body.includes(item.marker))throw new Error('Expected content marker not found');
      console.log('OK '+response.status+' '+url);
      error=null;break;
    }catch(err){error=err;if(attempt<3)await new Promise(resolve=>setTimeout(resolve,2000));}
  }
  if(error)throw new Error(url+': '+error.message);
}
