// Cấu hình ESLint cho riêng thư mục frontend (ESLint 10 tìm cấu hình gần file nhất).
// Dùng lại quy tắc chung ở gốc, chỉ thêm biến môi trường của Node.js và trình duyệt.
const globals = require('globals');
const chung = require('../eslint.config.js');

module.exports = [
  ...chung,
  {
    files: ['**/*.js'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
  },
  {
    files: ['public/js/**/*.js'],
    languageOptions: {
      sourceType: 'module',
      globals: { ...globals.browser, Chart: 'readonly' },
    },
  },
];
