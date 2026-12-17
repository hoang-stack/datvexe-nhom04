// Test module noi-dung (Phúc): hàm dùng chung cho Hoàng (trợ lý ảo) và Trúc Đào (trang chủ).
// Chạy trên CSDL test đã có dữ liệu mẫu (database/seeds/500_noi-dung_du-lieu-mau.sql).
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { db } = require('./tro-giup');
const {
  timCauHoiTheoTuKhoa,
  layChinhSach,
  layKhuyenMaiDangChay,
  layTinMoi,
} = require('../backend/modules/noi-dung/dung-chung');

after(() => db.pool.end());

test('timCauHoiTheoTuKhoa: khớp không dấu, câu đúng nhất lên đầu, tối đa 3 câu', async () => {
  let ds = await timCauHoiTheoTuKhoa('huy ve co mat phi khong');
  assert.ok(ds.length >= 1 && ds.length <= 3);
  assert.equal(ds[0].cauHoi, 'Hủy vé có mất phí không?');
  assert.deepEqual(Object.keys(ds[0]).sort(), ['cauHoi', 'id', 'nhom', 'traLoi']);

  ds = await timCauHoiTheoTuKhoa('Mang bao nhiêu HÀNH LÝ?');
  assert.equal(ds[0].nhom, 'Hành lý');

  assert.deepEqual(await timCauHoiTheoTuKhoa(''), []);
  assert.deepEqual(await timCauHoiTheoTuKhoa('có không'), []); // chỉ có từ bỏ qua
  assert.deepEqual(await timCauHoiTheoTuKhoa('xyzxyz'), []);
});

test('layChinhSach: theo slug, không có thì null', async () => {
  const cs = await layChinhSach('huy-ve');
  assert.equal(cs.tieuDe, 'Chính sách hủy vé');
  assert.deepEqual(Object.keys(cs).sort(), ['noiDung', 'slug', 'tieuDe']);
  assert.equal(await layChinhSach('khong-co'), null);
  assert.equal(await layChinhSach(''), null);
});

test('layKhuyenMaiDangChay: chỉ khuyến mãi đang hiện và còn hạn, ngày dạng YYYY-MM-DD', async () => {
  const ds = await layKhuyenMaiDangChay();
  const tieuDe = ds.map((k) => k.tieuDe);
  assert.ok(tieuDe.includes('Giảm 10% tuyến Sài Gòn - Đà Lạt'));
  assert.ok(!tieuDe.includes('Khuyến mãi tháng trước'), 'đã hết hạn');
  assert.ok(!tieuDe.includes('Khuyến mãi đang ẩn'), 'đang ẩn');
  assert.match(ds[0].tuNgay, /^\d{4}-\d{2}-\d{2}$/);
});

test('layTinMoi: tin đã đăng, mới nhất trước, đúng số lượng', async () => {
  const ds = await layTinMoi(2);
  assert.equal(ds.length, 2);
  assert.equal(ds[0].slug, 'mo-ban-ve-tet-2027');
  assert.ok(ds[0].ngayDang instanceof Date);
  assert.ok(ds[0].ngayDang >= ds[1].ngayDang);

  const tatCa = await layTinMoi(10);
  assert.ok(!tatCa.some((t) => t.slug === 'lich-nghi-le-van-phong'), 'tin nháp không được hiện');
  assert.equal((await layTinMoi()).length, 3);
});
