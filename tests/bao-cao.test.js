// Test module bao-cao (Trúc Đào): Q07 Danh sách, chi tiết, hủy đặt chỗ và xuất CSV.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { api, db, dangNhap } = require('./tro-giup');

after(() => db.pool.end());

test('Q07: chưa đăng nhập chuyển về /dang-nhap; khách hàng bị 403', async () => {
  const chua = await api.get('/quan-tri/dat-cho');
  assert.equal(chua.status, 302);
  assert.match(chua.headers.location, /^\/dang-nhap/);

  const khach = await dangNhap('khach_hang');
  const biChan = await khach.get('/quan-tri/dat-cho');
  assert.equal(biChan.status, 403);
});

test('Q07: quản trị xem danh sách, lọc AJAX, chi tiết, hủy và xuất CSV', async () => {
  const phien = await dangNhap('quan_tri');

  const danhSach = await phien.get('/quan-tri/dat-cho');
  assert.equal(danhSach.status, 200);
  assert.match(danhSach.text, /Danh sách đặt chỗ/);
  assert.match(danhSach.text, /\/js\/dat-cho\.js/);

  const ajax = await phien
    .get('/quan-tri/dat-cho?trangThai=paid')
    .set('X-Requested-With', 'XMLHttpRequest');
  assert.equal(ajax.status, 200);
  assert.doesNotMatch(ajax.text, /<!doctype html>/i);

  const csv = await phien.get('/quan-tri/dat-cho/xuat-csv');
  assert.equal(csv.status, 200);
  assert.match(csv.headers['content-type'], /text\/csv/);
  assert.match(csv.headers['content-disposition'], /dat-cho\.csv/);
  assert.ok(csv.text.startsWith('\uFEFF'), 'CSV phải có BOM UTF-8 cho Excel');

  const chiTiet = await phien.get('/quan-tri/dat-cho/AB12CD34');
  assert.equal(chiTiet.status, 200);
  assert.match(chiTiet.text, /AB12CD34/);
  assert.match(chiTiet.text, /A05/);

  const huyThieuLyDo = await phien
    .post('/quan-tri/dat-cho/AB12CD34/huy')
    .type('form')
    .send({ lyDo: 'huy' });
  assert.equal(huyThieuLyDo.status, 400);
  assert.match(huyThieuLyDo.text, /ít nhất 5 ký tự/);

  const huyOk = await phien
    .post('/quan-tri/dat-cho/AB12CD34/huy')
    .type('form')
    .send({ lyDo: 'Khách yêu cầu hủy vé qua tổng đài' });
  assert.equal(huyOk.status, 302);
});
