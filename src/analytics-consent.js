(function () {
  'use strict';
  var KEY = 'dachadog-analytics-v1';
  var MAX_AGE = 180 * 24 * 60 * 60 * 1000;
  var COUNTER = 113790002;
  var started = false;
  function readChoice() {
    try {
      var record = JSON.parse(localStorage.getItem(KEY));
      if (record && (record.choice === 'yes' || record.choice === 'no') &&
          Number.isFinite(record.at) && Date.now() >= record.at &&
          Date.now() - record.at < MAX_AGE) return record.choice;
    } catch (e) {}
    return null;
  }
  function saveChoice(choice) {
    try { localStorage.setItem(KEY, JSON.stringify({choice:choice, at:Date.now()})); } catch (e) {}
  }
  function start() {
    if (started) return;
    started = true;
    window['disableYaCounter' + COUNTER] = false;
    window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
    window.ym.l = Date.now();
    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://mc.yandex.ru/metrika/tag.js';
    document.head.appendChild(script);
    window.ym(COUNTER, 'init', {clickmap:true, trackLinks:true, accurateTrackBounce:true, webvisor:true});
  }
  function stop() {
    window['disableYaCounter' + COUNTER] = true;
    if (typeof window.ym === 'function') {
      try { window.ym(COUNTER, 'destruct'); } catch (e) {}
    }
  }
  function clearFirstPartyAnalyticsCookies() {
    document.cookie.split(';').forEach(function (item) {
      var name = item.split('=')[0].trim();
      if (!/^_ym_[a-zA-Z0-9_]+$/.test(name)) return;
      var removal = name + '=; Max-Age=0; Path=/; SameSite=Lax';
      document.cookie = removal;
      document.cookie = removal + '; Domain=' + location.hostname;
      if (location.hostname === 'dachadog.ru') document.cookie = removal + '; Domain=.dachadog.ru';
    });
  }
  var panel = document.createElement('section');
  panel.className = 'analytics-consent';
  panel.hidden = true;
  panel.setAttribute('aria-labelledby', 'analytics-consent-title');
  panel.innerHTML = '<h2 id="analytics-consent-title">Согласие на аналитику</h2>' +
    '<p>Разрешаете Секретаревой А. В. собирать и анализировать данные о посещении сайта с помощью Яндекс Метрики и Вебвизора? Сервис использует cookie, технические идентификаторы, IP-адрес, сведения об устройстве и записывает действия на страницах. Данные передаются ООО «ЯНДЕКС» для анализа посещаемости и удобства сайта.</p>' +
    '<p>Согласие добровольное, на срок до 180 дней или до отзыва. Отказ не ограничивает работу сайта. <a href="/privacy/#analytics">Подробнее об обработке данных</a>.</p>' +
    '<div class="analytics-consent__actions"><button type="button" data-choice="no">Отказаться</button><button type="button" data-choice="yes">Согласен</button></div>';
  document.body.appendChild(panel);
  var opener = null;
  function hide() {
    panel.hidden = true;
    if (opener) { opener.focus(); opener = null; }
  }
  panel.addEventListener('click', function (event) {
    var button = event.target.closest('button[data-choice]');
    if (!button) return;
    var choice = button.dataset.choice;
    saveChoice(choice);
    hide();
    if (choice === 'yes') { start(); return; }
    var wasStarted = started;
    stop();
    clearFirstPartyAnalyticsCookies();
    if (wasStarted) location.reload();
  });
  document.querySelectorAll('[data-analytics-settings]').forEach(function (button) {
    button.hidden = false;
    button.addEventListener('click', function () {
      opener = button;
      panel.hidden = false;
      panel.querySelector('button').focus();
    });
  });
  var choice = readChoice();
  if (choice === 'yes') start();
  else if (!choice) panel.hidden = false;
  window.addEventListener('storage', function (event) {
    if (event.key !== KEY && event.key !== null) return;
    var current = readChoice();
    if (started && current !== 'yes') {
      stop();
      clearFirstPartyAnalyticsCookies();
      location.reload();
    } else if (current === 'yes') {
      hide();
      start();
    } else if (current === 'no') hide();
    else panel.hidden = false;
  });
})();
