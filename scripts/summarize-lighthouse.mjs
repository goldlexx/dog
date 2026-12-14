import fs from 'node:fs';

const files = process.argv.slice(2);
if (![2, 4].includes(files.length)) {
  throw new Error('Expected Lighthouse JSON paths: two mobile reports or four mobile/desktop reports.');
}

const labels = files.length === 2
  ? ['Главная · mobile', 'Калькулятор · mobile']
  : ['Главная · mobile', 'Калькулятор · mobile', 'Главная · desktop', 'Калькулятор · desktop'];
const reports = files.map((file, index) => {
  const report = JSON.parse(fs.readFileSync(file, 'utf8'));
  const score = (name) => Math.round((report.categories?.[name]?.score ?? 0) * 100);
  const metric = (id) => report.audits?.[id]?.displayValue ?? '—';
  const categories = ['performance', 'accessibility', 'best-practices', 'seo'];
  const problems = categories.flatMap((category) => {
    const refs = report.categories?.[category]?.auditRefs ?? [];
    return refs
      .filter((ref) => ref.weight > 0 && report.audits?.[ref.id]?.score !== null && report.audits?.[ref.id]?.score < 1)
      .map((ref) => {
        const audit = report.audits[ref.id];
        return { category, id: ref.id, title: audit.title, score: audit.score, displayValue: audit.displayValue ?? '' };
      });
  });
  return {
    label: labels[index],
    scores: { performance: score('performance'), accessibility: score('accessibility'), bestPractices: score('best-practices'), seo: score('seo') },
    metrics: { lcp: metric('largest-contentful-paint'), cls: metric('cumulative-layout-shift'), tbt: metric('total-blocking-time'), inp: metric('interaction-to-next-paint') },
    problems
  };
});

const lines = [
  '## Lighthouse — mobile and desktop', '',
  '| Страница | Performance | Accessibility | Best Practices | SEO | LCP | CLS | TBT | INP |',
  '|---|---:|---:|---:|---:|---:|---:|---:|---:|',
  ...reports.map((report) => '| ' + report.label + ' | ' + report.scores.performance + ' | ' + report.scores.accessibility + ' | ' + report.scores.bestPractices + ' | ' + report.scores.seo + ' | ' + report.metrics.lcp + ' | ' + report.metrics.cls + ' | ' + report.metrics.tbt + ' | ' + report.metrics.inp + ' |'),
  '',
  '### Непройденные проверки', ''
];
for (const report of reports) {
  lines.push('**' + report.label + '**');
  if (!report.problems.length) lines.push('- Нет weighted audit failures.');
  else for (const problem of report.problems.slice(0, 12)) {
    const score = Math.round(problem.score * 100);
    lines.push('- [' + problem.category + '] `' + problem.id + '` — ' + problem.title + ' (score ' + score + ')' + (problem.displayValue ? ': ' + problem.displayValue : ''));
  }
  lines.push('');
}
lines.push('Lighthouse scores vary with network conditions and third-party resources. JSON reports are attached as a workflow artifact for detailed inspection.', '');
process.stdout.write(lines.join('\n'));
