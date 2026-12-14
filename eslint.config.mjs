const browserGlobals = Object.fromEntries([
  'window','document','navigator','HTMLElement','Element','Node','Event','KeyboardEvent',
  'MouseEvent','PointerEvent','WheelEvent','TouchEvent','MutationObserver','IntersectionObserver',
  'Image','File','Blob','FormData','URL','URLSearchParams','localStorage','sessionStorage',
  'location','history','getComputedStyle','matchMedia','requestAnimationFrame','cancelAnimationFrame',
  'scrollTo','fetch','console','setTimeout','clearTimeout','setInterval','clearInterval',
  'AbortController','AbortSignal','Intl','ym'
].map((name) => [name, 'readonly']));

const nodeGlobals = Object.fromEntries([
  'require','module','__dirname','__filename','process','Buffer','console','global',
  'setTimeout','clearTimeout','setInterval','clearInterval','setImmediate','clearImmediate',
  'fetch','AbortSignal','WebSocket','URL','URLSearchParams'
].map((name) => [name, 'readonly']));

const sharedRules = {
  'no-undef': 'error',
  'no-unreachable': 'error',
  'no-dupe-keys': 'error',
  'no-duplicate-imports': 'error',
  'no-constant-condition': ['error', { checkLoops: false }],
  'no-unexpected-multiline': 'error',
  'valid-typeof': 'error',
  'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_' }]
};

export default [
  { ignores: ['dist/**', 'node_modules/**'] },
  {
    files: ['src/**/*.{js,mjs}'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: browserGlobals },
    rules: sharedRules
  },
  {
    files: ['scripts/**/*.{js,mjs}', 'tests/**/*.mjs', '*.{js,mjs}'],
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', globals: nodeGlobals },
    rules: sharedRules
  }
];
