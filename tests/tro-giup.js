// Nạp đầu mọi file test: const { api, db } = require('./tro-giup');
// Test chạy trên CSDL test riêng (DATABASE_URL_TEST); `npm test` tự xóa sạch, migrate và seed lại trước khi chạy.
process.env.NODE_ENV = 'test';

const request = require('supertest');
const app = require('../src/app');
const db = require('../src/db');

module.exports = {
  app,
  db,
  request,
  /** Gọi thẳng vào app, không giữ cookie */
  api: request(app),
  /** Giữ cookie giữa các lần gọi (cần cho phiên, thông báo flash, đăng nhập) */
  taoPhien: () => request.agent(app),
};
