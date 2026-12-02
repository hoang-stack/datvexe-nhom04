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

// ---------- Q01 Tổng quan & Q12 Báo cáo ----------

test('Q01 & Q12: chưa đăng nhập bị chặn; khách hàng bị 403', async () => {
  for (const url of ['/quan-tri', '/quan-tri/bao-cao', '/quan-tri/bao-cao/xuat-csv']) {
    const chua = await api.get(url);
    assert.equal(chua.status, 302);
    assert.match(chua.headers.location, /^\/dang-nhap/);
  }
  const apiChua = await api.get('/api/quan-tri/bao-cao').set('Accept', 'application/json');
  assert.equal(apiChua.status, 401);

  const khach = await dangNhap('khach_hang');
  assert.equal((await khach.get('/quan-tri')).status, 403);
  assert.equal((await khach.get('/quan-tri/bao-cao')).status, 403);
  assert.equal(
    (await khach.get('/api/quan-tri/bao-cao').set('Accept', 'application/json')).status,
    403,
  );
});

test('Q01 & Q12: tổng quan, doanh thu tăng đúng khi thanh toán, trừ đúng tiền hoàn, kỳ abc báo 400, xuất CSV', async () => {
  const phien = await dangNhap('quan_tri');

  // Q01 Tổng quan
  const q01 = await phien.get('/quan-tri');
  assert.equal(q01.status, 200);
  assert.match(q01.text, /Tổng quan hôm nay/);
  assert.match(q01.text, /bieuDoDoanhThu/);
  assert.match(q01.text, /\/js\/tong-quan\.js/);

  // Q12 trang báo cáo có ghi công thức tính
  const q12 = await phien.get('/quan-tri/bao-cao');
  assert.equal(q12.status, 200);
  assert.match(q12.text, /Tỉ lệ lấp đầy = số vé đã thanh toán và đã lên xe/);
  assert.match(q12.text, /\/js\/bao-cao\.js/);

  // Kỳ không hợp lệ báo 400
  const saiKy = await phien.get('/api/quan-tri/bao-cao?ky=abc').set('Accept', 'application/json');
  assert.equal(saiKy.status, 400);

  // Kiểm tra số liệu doanh thu và trừ tiền hoàn trên một ngày riêng (2026-01-15)
  const ngayTest = '2026-01-15';
  const {
    rows: [chuyen],
  } = await db.query(
    "SELECT id, tuyen_id FROM chuyen WHERE trang_thai = 'completed' ORDER BY id LIMIT 1",
  );
  assert.ok(chuyen, 'Cần có ít nhất một chuyến completed trong dữ liệu mẫu');

  const truoc = await phien
    .get(
      `/api/quan-tri/bao-cao?ky=day&tuNgay=${ngayTest}&denNgay=${ngayTest}&tuyenId=${chuyen.tuyen_id}`,
    )
    .set('Accept', 'application/json');
  assert.equal(truoc.status, 200);
  const dtTruoc = truoc.body.tong.tongDoanhThu;

  const {
    rows: [{ id: datChoId }],
  } = await db.query(
    `INSERT INTO dat_cho
       (ma_dat_cho, chuyen_id, ho_ten, so_dien_thoai, email, tong_tien, trang_thai, so_tien_hoan)
     VALUES ('Q12TEST1', $1, 'Khách test Q12', '0900001212', 'q12@test.invalid', 400000, 'paid', 0)
     RETURNING id`,
    [chuyen.id],
  );
  await db.query(
    `INSERT INTO ve (dat_cho_id, chuyen_id, ma_ghe, gia, trang_thai)
     VALUES ($1, $2, 'Q12', 400000, 'paid')`,
    [datChoId, chuyen.id],
  );
  await db.query(
    `INSERT INTO thanh_toan (dat_cho_id, so_tien, phuong_thuc, ma_giao_dich, ket_qua, luc)
     VALUES ($1, 400000, 'chuyen_khoan', 'GD-Q12-TEST-1', 'thanh_cong', $2::timestamptz)`,
    [datChoId, `${ngayTest}T10:00:00+07:00`],
  );

  // Doanh thu tăng đúng 400.000
  const sauThanhToan = await phien
    .get(
      `/api/quan-tri/bao-cao?ky=day&tuNgay=${ngayTest}&denNgay=${ngayTest}&tuyenId=${chuyen.tuyen_id}`,
    )
    .set('Accept', 'application/json');
  assert.equal(sauThanhToan.status, 200);
  assert.equal(sauThanhToan.body.tong.tongDoanhThu, dtTruoc + 400000);

  // Có tiền hoàn 150.000 thì doanh thu trừ đúng 150.000
  await db.query('UPDATE dat_cho SET so_tien_hoan = 150000 WHERE id = $1', [datChoId]);
  const sauHoan = await phien
    .get(
      `/api/quan-tri/bao-cao?ky=day&tuNgay=${ngayTest}&denNgay=${ngayTest}&tuyenId=${chuyen.tuyen_id}`,
    )
    .set('Accept', 'application/json');
  assert.equal(sauHoan.status, 200);
  assert.equal(sauHoan.body.tong.tongDoanhThu, dtTruoc + 250000);

  // Xuất CSV mở được, có BOM UTF-8 và tiêu đề cột
  const csv = await phien.get(
    `/quan-tri/bao-cao/xuat-csv?ky=day&tuNgay=${ngayTest}&denNgay=${ngayTest}`,
  );
  assert.equal(csv.status, 200);
  assert.match(csv.headers['content-type'], /text\/csv/);
  assert.match(csv.headers['content-disposition'], /bao-cao-doanh-thu\.csv/);
  assert.ok(csv.text.startsWith('\uFEFF'), 'CSV phải có BOM UTF-8 cho Excel');
  assert.match(csv.text, /Kỳ,Doanh thu \(đồng\),Số vé,Tỉ lệ lấp đầy \(%\)/);

  // Dọn dữ liệu test
  await db.query('DELETE FROM thanh_toan WHERE dat_cho_id = $1', [datChoId]);
  await db.query('DELETE FROM ve WHERE dat_cho_id = $1', [datChoId]);
  await db.query('DELETE FROM dat_cho WHERE id = $1', [datChoId]);
});
