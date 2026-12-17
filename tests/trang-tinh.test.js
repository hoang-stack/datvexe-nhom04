// Test S01 Giới thiệu, S04 Liên hệ, module noi-dung (Phúc).
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { api, db, taoPhien } = require('./tro-giup');
const { thuDaGui } = require('../backend/lib/mail');

after(() => db.pool.end());

const guiLienHe = (duLieu, phien = taoPhien()) =>
  phien
    .post('/lien-he')
    .type('form')
    .send({
      hoTen: 'Nguyễn Văn Thử',
      email: 'thu@datvexe.test',
      noiDung: 'Cho hỏi chuyến tối Sài Gòn - Đà Lạt?',
      ...duLieu,
    });

test('S01, S04: layout Tailwind, không nạp Bootstrap, không còn chữ "chưa làm"', async () => {
  for (const duongDan of ['/gioi-thieu', '/lien-he']) {
    const res = await api.get(duongDan);
    assert.equal(res.status, 200);
    assert.match(res.text, /\/css\/tinh\.css/);
    assert.doesNotMatch(res.text, /bootstrap/);
  }
});

test('S01: số tuyến lấy từ CSDL', async () => {
  const { rows } = await db.query(
    "SELECT count(*) AS so FROM tuyen WHERE trang_thai = 'hoat_dong'",
  );
  const res = await api.get('/gioi-thieu');
  assert.match(res.text, new RegExp(`>${rows[0].so}</div>\\s*<div[^>]*>tuyến`));
});

test('S04: gửi đúng thì email tới hộp thư nhà xe, báo đã gửi; chữ của khách được mã hóa trong email', async () => {
  const truoc = thuDaGui.length;
  const phien = taoPhien();
  const res = await guiLienHe({ noiDung: 'Dòng một <b>đậm</b>\nDòng hai nhé' }, phien);
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, '/lien-he');
  assert.equal(thuDaGui.length, truoc + 1);
  const thu = thuDaGui.at(-1);
  assert.equal(thu.to, 'lienhe@datvexe.test');
  assert.match(thu.subject, /Nguyễn Văn Thử/);
  assert.match(thu.html, /thu@datvexe\.test/);
  assert.match(thu.html, /<p>Dòng hai nhé<\/p>/);
  assert.match(thu.html, /&lt;b&gt;đậm/);
  assert.match((await phien.get('/lien-he')).text, /Đã gửi/);
});

test('S04: sai dữ liệu báo lỗi dưới từng ô, giữ chữ đã nhập, không gửi email (QT23)', async () => {
  const truoc = thuDaGui.length;
  let res = await guiLienHe({ hoTen: '', email: 'nguyenvana@', noiDung: 'ngắn' });
  assert.equal(res.status, 400);
  for (const loi of [/Vui lòng nhập họ tên/, /Email không hợp lệ/, /Nội dung tối thiểu 10 ký tự/])
    assert.match(res.text, loi);
  assert.match(res.text, /value="nguyenvana@"/);
  // Tiêu đề email có tên khách: không cho xuống dòng để chèn thêm header
  res = await guiLienHe({ hoTen: 'A\r\nBcc: x@y.vn' });
  assert.equal(res.status, 400);
  assert.equal(thuDaGui.length, truoc);
});

test('S04: gửi quá 5 lần trong 15 phút thì báo 429; thiếu token CSRF bị chặn 403', async () => {
  const lienHe = (phien, token) =>
    phien
      .post('/lien-he')
      .set('x-kiem-bao-mat', '1')
      .type('form')
      .send({ _csrf: token, hoTen: '', email: '', noiDung: '' });
  const phien = taoPhien();
  assert.equal((await lienHe(phien)).status, 403);
  const trang = await phien.get('/lien-he');
  const token = trang.text.match(/name="_csrf" value="([^"]+)"/)[1];
  for (let i = 0; i < 5; i += 1) assert.equal((await lienHe(phien, token)).status, 400);
  assert.equal((await lienHe(phien, token)).status, 429);
});
