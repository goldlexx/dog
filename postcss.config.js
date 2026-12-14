// Плагины PostCSS для совместимости и минификации CSS.
const autoprefixer = require('autoprefixer');
const cssnano = require('cssnano');

module.exports = {
  plugins: [
    autoprefixer,
    // cssnano 10: preset default is now implicit.
    // Keep the previous broad browser target rather than silently narrowing support.
    cssnano({ browserslist: { query: 'defaults' } })
  ]
};
