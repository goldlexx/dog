import fs from 'node:fs';
const files = process.argv.slice(2);
if (files.length !== 2) throw new Error('Expected Lighthouse JSON paths for homepage and calculator.');
const labels = ['Главная', 'Калькулятор'];
const rows = files.map((file, index) => {
  const report = JSON.parse(fs.readFileSync(file, 'utf8'));
  const score = (name) => Math.round((report.categories?.[name]?.score ?? 0) * 100);
  const metric = (id) => report.audits?.[id]?.displayValue ?? '—';
  return { page: labels[index], performance: score('performance'), accessibility: score('accessibility'), bestPractices: score('best-practices'), seo: score('seo'), lcp: metric('largest-contentful-paint'), cls: metric('cumulative-layout-shift'), tbt: metric('total-blocking-time') };
});
const lines = [
  '## Lighthouse — mobile', '',
  '| Страница | Performance | Accessibility | Best Practices | SEO | LCP | CLS | TBT |',
  '|---|---:|---:|---:|---:|---:|---:|---:|',
  ...rows.map((row) => '| ' + row.page + ' | ' + row.performance + ' | ' + row.accessibility + ' | ' + row.bestPractices + ' | ' + row.seo + ' | ' + row.lcp + ' | ' + row.cls + ' | ' + row.tbt + ' |'),
  '',
  'Оценки Lighthouse зависят от сетевых условий и сторонних ресурсов; это мониторинг, а не гарантия одинакового результата при каждом запуске.', ''
];
process.stdout.write(lines.join('\n'));
