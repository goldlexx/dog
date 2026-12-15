import '../css/base.css';
import '../css/calculator.css';
import '../scripts/analytics.js';
import { parseDecimal, computeFood, calculateStayFood } from '../utils/food-calculator-core.mjs';

const form = document.getElementById('calcForm');
const steps = Array.from(form.querySelectorAll('[data-step]'));
const dots = Array.from(document.querySelectorAll('[data-step-dot]'));
const result = document.getElementById('result');
const blocked = document.getElementById('blocked');
let current = 1;

function reachGoal(name) {
  if (typeof window.ym === 'function') window.ym(113790002, 'reachGoal', name);
}

function scrollToCalculator() {
  const section = document.getElementById('calculator');
  if (!section) return;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  section.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
}

function showStep(n, focusFirst = false) {
  current = n;
  steps.forEach((s) => {
    const active = Number(s.dataset.step) === n;
    s.classList.toggle('is-active', active);
    s.setAttribute('aria-hidden', String(!active));
  });
  dots.forEach((d) => {
    const k = Number(d.dataset.stepDot);
    d.classList.toggle('is-active', k === n);
    d.classList.toggle('is-done', k < n);
    if (k === n) d.setAttribute('aria-current', 'step');
    else d.removeAttribute('aria-current');
  });
  const first = steps[n - 1].querySelector('input:not([type=hidden]), button');
  if (first && focusFirst) first.focus({ preventScroll: true });

  // On narrow screens the next step can be shorter than the previous one.
  // Align the card, not the focused input, so its title and progress stay visible.
  if (focusFirst && window.matchMedia('(max-width: 1024px)').matches) {
    const card = form.closest('.calc-card');
    const top = card.getBoundingClientRect().top + window.scrollY - 16;
    window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
  }
}

// Explicit mapping keeps each error connected to its field and preserves its hint.
const FIELD_FOR_ERROR = { weightErr: 'weight', kcalErr: 'kcal' };
const FIELD_HINT_FOR_ERROR = { kcalErr: 'kcalHint' };

function setError(errId, text) {
  const el = document.getElementById(errId);
  el.textContent = text || '';
  const field = document.getElementById(FIELD_FOR_ERROR[errId]);
  if (field) {
    if (text) {
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', errId);
    } else {
      field.removeAttribute('aria-invalid');
      if (FIELD_HINT_FOR_ERROR[errId]) field.setAttribute('aria-describedby', FIELD_HINT_FOR_ERROR[errId]);
      else field.removeAttribute('aria-describedby');
    }
  }
}

function isUnsuitable() {
  return form.age.value === 'young' || form.unsuitable.checked;
}

function readWeight() {
  const v = parseDecimal(form.weight.value);
  if (!Number.isFinite(v) || v < 0.5 || v > 90) {
    setError('weightErr', 'Укажите вес от 0,5 до 90 кг.');
    return null;
  }
  setError('weightErr', '');
  return v;
}

function readKcal() {
  const v = parseDecimal(form.kcal.value);
  if (!Number.isFinite(v) || v < 50 || v > 700) {
    setError('kcalErr', 'Укажите калорийность от 50 до 700 ккал на 100 г.');
    return null;
  }
  setError('kcalErr', '');
  return v;
}

// step 1: weight and age
form.querySelectorAll('[data-next]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (current === 1) {
      if (isUnsuitable()) {
        blocked.hidden = false;
        result.hidden = true;
        document.getElementById('resultPreview').hidden = false;
        document.querySelector('.calc-grid').classList.remove('has-result');
        return;
      }
      blocked.hidden = true;
      if (readWeight() === null) return;
    }
    showStep(current + 1, true);
  });
});

form.querySelectorAll('[data-back]').forEach((btn) => {
  btn.addEventListener('click', () => showStep(current - 1, true));
});

form.querySelectorAll('input[name="age"]').forEach((r) => {
  r.addEventListener('change', () => {
    blocked.hidden = !isUnsuitable();
    if (isUnsuitable()) {
      result.hidden = true;
      document.getElementById('resultPreview').hidden = false;
      document.querySelector('.calc-grid').classList.remove('has-result');
    }
  });
});

// step 3: submit shows the result
form.unsuitable.addEventListener('change', () => {
  blocked.hidden = !isUnsuitable();
  if (isUnsuitable()) {
    result.hidden = true;
    document.getElementById('resultPreview').hidden = false;
    document.querySelector('.calc-grid').classList.remove('has-result');
  }
});

// If any answer changes after a result is shown, hide that result so the
// numbers on screen always match the data currently entered.
function hideStaleResult() {
  if (result.hidden) return;
  result.hidden = true;
  document.getElementById('resultPreview').hidden = false;
  document.querySelector('.calc-grid').classList.remove('has-result');
}
form.addEventListener('input', hideStaleResult);
form.addEventListener('change', hideStaleResult);

form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (isUnsuitable()) {
    blocked.hidden = false;
    result.hidden = true;
    document.getElementById('resultPreview').hidden = false;
    document.querySelector('.calc-grid').classList.remove('has-result');
    return;
  }
  const weight = readWeight();
  if (weight === null) {
    showStep(1, true);
    return;
  }
  const kcal = readKcal();
  if (kcal === null) {
    showStep(3, true);
    return;
  }
  const activity = form.activity.value;
  const r = computeFood(weight, activity, kcal);
  reachGoal('calculator_result');
  document.getElementById('resGrams').textContent = r.grams;
  calculatedPortion = r.grams;
  useCalculatedPortion.textContent = `Подставить ${r.grams} г на передержку`;
  document.getElementById('resMeal').textContent = r.perMeal.toLocaleString('ru-RU', { maximumFractionDigits: 1 });
  document.getElementById('resKcal').textContent = r.mer;
  document.getElementById('resRer').textContent = r.rer;
  document.getElementById('seniorNote').hidden = form.age.value !== 'senior';
  result.hidden = false;
  document.getElementById('resultPreview').hidden = true;
  document.querySelector('.calc-grid').classList.add('has-result');
  // On phones the result follows the form; scroll to it only when it is not already visible.
  if (window.matchMedia('(max-width: 1024px)').matches) {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    result.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    result.focus({ preventScroll: true });
  }
});

// Changing values preserves the entered data; a full reset starts a fresh calculation.
document.getElementById('redo').addEventListener('click', () => {
  result.hidden = true;
  document.getElementById('resultPreview').hidden = false;
  document.querySelector('.calc-grid').classList.remove('has-result');
  showStep(1, true);
  if (!window.matchMedia('(max-width: 1024px)').matches) scrollToCalculator();
});

document.getElementById('resetCalc').addEventListener('click', () => {
  form.reset();
  setError('weightErr', '');
  setError('kcalErr', '');
  blocked.hidden = true;
  result.hidden = true;
  document.getElementById('resultPreview').hidden = false;
  document.getElementById('seniorNote').hidden = true;
  document.getElementById('resGrams').textContent = '0';
  document.getElementById('resMeal').textContent = '0';
  document.getElementById('resKcal').textContent = '0';
  document.getElementById('resRer').textContent = '0';
  document.querySelector('.calc-grid').classList.remove('has-result');
  calculatedPortion = null;
  showStep(1, true);
  if (!window.matchMedia('(max-width: 1024px)').matches) scrollToCalculator();
});

// Enter advances through the wizard instead of submitting the whole form from step 1 or 2.
form.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing || e.target.matches('button, a, textarea')) return;
  if (current < 3) {
    e.preventDefault();
    const next = form.querySelector(`[data-step="${current}"] [data-next]`);
    if (next) next.click();
  }
});

showStep(1);
setError('weightErr', '');
setError('kcalErr', '');

// Estimate how much of the dog's usual food to bring for a stay. This does not set a feeding norm.
const stayDaily = document.getElementById('stayDaily');
const stayDays = document.getElementById('stayDays');
const stayReserve = document.getElementById('stayReserve');
const stayMeals = document.getElementById('stayMeals');
const stayError = document.getElementById('stayError');
const stayTotal = document.getElementById('stayTotal');
const stayBreakdown = document.getElementById('stayBreakdown');
const stayPerMeal = document.getElementById('stayPerMeal');
const stayCopy = document.getElementById('stayCopy');
const stayCopyStatus = document.getElementById('stayCopyStatus');
const stayUnit = document.getElementById('stayUnit');
const stayDailyHint = document.getElementById('stayDailyHint');
const useCalculatedPortion = document.getElementById('useCalculatedPortion');
let calculatedPortion = null;
let staySummary = '';
let stayRevision = 0;

function updateStayEstimate() {
  stayRevision++;
  stayCopyStatus.textContent = '';
  const daily = parseDecimal(stayDaily.value);
  const days = Number(stayDays.value);
  const reserve = Number(stayReserve.value);
  const meals = Number(stayMeals.value);
  const valid = Number.isFinite(daily) && daily >= 1 && daily <= 10000 && Number.isInteger(days) && days >= 1 && days <= 90;
  const validDaily = Number.isFinite(daily) && daily >= 1 && daily <= 10000;
  const validDays = Number.isInteger(days) && days >= 1 && days <= 90;
  stayError.hidden = valid;
  stayError.textContent = [
    !validDaily ? 'Суточная порция: от 1 до 10 000 г.' : '',
    !validDays ? 'Срок: целое число от 1 до 90 дней.' : ''
  ].filter(Boolean).join(' ');
  stayDaily.setAttribute('aria-invalid', String(!validDaily));
  stayDays.setAttribute('aria-invalid', String(!validDays));
  stayCopy.disabled = !valid;
  if (!valid) {
    stayTotal.textContent = '—';
    stayUnit.textContent = '';
    stayBreakdown.textContent = 'Проверьте суточную порцию и срок передержки.';
    stayPerMeal.textContent = '—';
    staySummary = '';
    return;
  }
  const estimate = calculateStayFood(daily, days, reserve, meals);
  const { base, extra, total, perMeal } = estimate;
  const fmt = (n) => n.toLocaleString('ru-RU', { maximumFractionDigits: 3 });
  const mass = (n) => n < 1000 ? fmt(n) + ' г' : fmt(n / 1000) + ' кг';
  const portion = (Number.isInteger(perMeal) ? '' : '≈ ') + fmt(perMeal) + ' г';
  stayTotal.textContent = fmt(total < 1000 ? total : total / 1000);
  stayUnit.textContent = total < 1000 ? 'г' : 'кг';
  stayBreakdown.textContent = reserve > 0
    ? `${mass(base)} на основной срок + ${reserve}% запаса (${fmt(extra)} г)`
    : `${mass(base)} ровно на ${days} дн., без запаса`;
  stayPerMeal.textContent = portion;
  staySummary = `Корм на передержку: ${fmt(daily)} г в сутки × ${days} дн. = ${fmt(base)} г; запас ${reserve}% — ${fmt(extra)} г; всего ${fmt(total)} г. ${portion} за кормление при ${meals} кормлениях в день.`;
}
[stayDaily, stayDays, stayReserve, stayMeals].forEach((field) => {
  field.addEventListener('input', updateStayEstimate);
  field.addEventListener('change', updateStayEstimate);
});
stayDaily.addEventListener('input', () => {
  stayDailyHint.textContent = 'Используйте норму, которую ест ваша собака.';
});
useCalculatedPortion.addEventListener('click', () => {
  if (calculatedPortion === null || result.hidden) return;
  stayDaily.value = String(calculatedPortion);
  stayDailyHint.textContent = 'Подставлен ориентир из верхнего расчёта. При необходимости измените его.';
  updateStayEstimate();
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.getElementById('stay-calculator').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
});
stayCopy.addEventListener('click', async () => {
  if (!staySummary) return;
  const summary = staySummary;
  const revision = stayRevision;
  try {
    await navigator.clipboard.writeText(summary);
    if (revision === stayRevision) stayCopyStatus.textContent = 'Расчёт скопирован.';
  } catch (err) {
    if (revision === stayRevision) stayCopyStatus.textContent = summary;
  }
});
// Enable the forms only after the calculation handlers have been installed.
updateStayEstimate();
[stayDaily, stayDays, stayReserve, stayMeals].forEach(field => { field.disabled = false; });
steps.forEach(step => { step.disabled = false; });
document.getElementById('calcUnavailable').hidden = true;
