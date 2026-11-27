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

/**
 * Tạo đặt chỗ pending có mã `Q07TEST1` trong CSDL thật (khi migration 400 của module dat-ve đã chạy)
 * để test hủy không lệ thuộc vào mã giả AB12CD34 hay chính sách hoàn tiền của vé paid.
 */
async function taoDatChoPendingNeuCoBang() {
  const {
    rows: [{ co }],
  } = await db.query("SELECT to_regclass('public.dat_cho') AS co");
  if (!co) return;

  await db.query(
    "DELETE FROM ve WHERE dat_cho_id IN (SELECT id FROM dat_cho WHERE ma_dat_cho = 'Q07TEST1')",
  );
  await db.query("DELETE FROM dat_cho WHERE ma_dat_cho = 'Q07TEST1'");

  const {
    rows: [chuyen],
  } = await db.query(
    "SELECT id, gia_ve FROM chuyen WHERE trang_thai = 'active' ORDER BY id LIMIT 1",
  );
  assert.ok(chuyen, 'Cần có ít nhất một chuyến active trong dữ liệu mẫu');

  const {
    rows: [{ id: datChoId }],
  } = await db.query(
    `INSERT INTO dat_cho
       (ma_dat_cho, chuyen_id, ho_ten, so_dien_thoai, email, tong_tien, trang_thai, giu_den)
     VALUES ('Q07TEST1', $1, 'Khách test Q07', '0900000707', 'q07@test.invalid', $2, 'pending', now() + interval '10 minutes')
     RETURNING id`,
    [chuyen.id, chuyen.gia_ve],
  );

  await db.query(
    `INSERT INTO ve (dat_cho_id, chuyen_id, ma_ghe, gia, trang_thai)
     VALUES ($1, $2, 'Z99', $3, 'pending')`,
    [datChoId, chuyen.id, chuyen.gia_ve],
  );
}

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

  const chiTiet = await phien.get('/quan-tri/dat-cho/DEMO4001');
  assert.equal(chiTiet.status, 200);
  assert.match(chiTiet.text, /DEMO4001/);
  assert.match(chiTiet.text, /A01/);

  const huyThieuLyDo = await phien
    .post('/quan-tri/dat-cho/DEMO4001/huy')
    .type('form')
    .send({ lyDo: 'huy' });
  assert.equal(huyThieuLyDo.status, 400);
  assert.match(huyThieuLyDo.text, /ít nhất 5 ký tự/);

  await taoDatChoPendingNeuCoBang();
  const huyOk = await phien
    .post('/quan-tri/dat-cho/Q07TEST1/huy')
    .type('form')
    .send({ lyDo: 'Khách yêu cầu hủy vé qua tổng đài' });
  assert.equal(huyOk.status, 302);
});
