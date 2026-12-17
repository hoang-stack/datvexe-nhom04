const js = require('@eslint/js');
const globals = require('globals');
const prettier = require('eslint-config-prettier');

module.exports = [
  { ignores: ['node_modules/**', 'uploads/**', 'public/css/**'] },
  js.configs.recommended,
  {
    // Code chạy trên server (Node.js, CommonJS)
    files: [
      'backend/**/*.js',
      'scripts/**/*.js',
      'tests/**/*.js',
      'database/**/*.js',
      'eslint.config.js',
    ],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
  },
  {
    // JS chạy trên trình duyệt (ES module, nạp bằng <script type="module">)
    files: ['public/js/**/*.js'],
    languageOptions: {
      sourceType: 'module',
      globals: { ...globals.browser, bootstrap: 'readonly', Chart: 'readonly' },
    },
  },
  {
    rules: {
      // Tham số không dùng (req, res, next...) là bình thường trong Express
      'no-unused-vars': ['error', { args: 'none' }],
      eqeqeq: ['error', 'always'],
      'no-var': 'error',
      'prefer-const': 'error',
    },
  },
  prettier,
];
