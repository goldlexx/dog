const COUNTER_ID = 113790002;

window.ym = window.ym || function () {
  (window.ym.a = window.ym.a || []).push(arguments);
};
window.ym.l = Date.now();

let metrikaLoaded = false;

function loadMetrika() {
  if (metrikaLoaded) return;
  metrikaLoaded = true;

  const metrikaScript = document.createElement('script');
  metrikaScript.async = true;
  metrikaScript.src = 'https://mc.yandex.ru/metrika/tag.js';
  const firstScript = document.getElementsByTagName('script')[0];
  if (firstScript?.parentNode) firstScript.parentNode.insertBefore(metrikaScript, firstScript);
  else document.head.appendChild(metrikaScript);
}

function loadMetrikaOnInteraction() {
  ['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach((eventName) => {
    window.removeEventListener(eventName, loadMetrikaOnInteraction, true);
  });
  loadMetrika();
}

['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach((eventName) => {
  window.addEventListener(eventName, loadMetrikaOnInteraction, {
    once: true,
    passive: true,
    capture: true
  });
});

// Keep page-view collection for visitors who do not interact, without making
// the analytics bundle compete with the initial page render.
function scheduleMetrikaFallback() {
  window.setTimeout(loadMetrika, 8000);
}

if (document.readyState === 'complete') scheduleMetrikaFallback();
else window.addEventListener('load', scheduleMetrikaFallback, { once: true });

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
