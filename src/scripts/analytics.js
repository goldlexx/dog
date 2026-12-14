const COUNTER_ID = 113790002;

window.ym = window.ym || function () {
  (window.ym.a = window.ym.a || []).push(arguments);
};
window.ym.l = Date.now();

const metrikaScript = document.createElement('script');
metrikaScript.async = true;
metrikaScript.src = 'https://mc.yandex.ru/metrika/tag.js';
const firstScript = document.getElementsByTagName('script')[0];
firstScript.parentNode.insertBefore(metrikaScript, firstScript);

window.ym(COUNTER_ID, 'init', {
  clickmap: true,
  trackLinks: true,
  accurateTrackBounce: true,
  webvisor: true
});

document.addEventListener('click', (event) => {
  const target = event.target instanceof Element ? event.target : event.target?.parentElement;
  const link = target?.closest('a');
  if (!link || typeof window.ym !== 'function') return;

  const href = link.getAttribute('href') || '';
  if (href.startsWith('tel:')) window.ym(COUNTER_ID, 'reachGoal', 'click_phone');
  else if (href.includes('wa.me')) window.ym(COUNTER_ID, 'reachGoal', 'click_whatsapp');
  else if (href.includes('t.me')) window.ym(COUNTER_ID, 'reachGoal', 'click_telegram');
  else if (href.includes('max.ru')) window.ym(COUNTER_ID, 'reachGoal', 'click_max');
});
