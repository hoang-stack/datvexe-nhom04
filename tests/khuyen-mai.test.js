// Test Q09 Khuyến mãi (quản trị) và K10 Khuyến mãi (khách), module noi-dung (Phúc).
const fs = require('node:fs');
const path = require('node:path');
const { test, after, before } = require('node:test');
const assert = require('node:assert/strict');
const { api, db, dangNhap } = require('./tro-giup');
const { layKhuyenMaiDangChay } = require('../backend/modules/noi-dung/dung-chung');

const UPLOADS = path.join(__dirname, '..', 'uploads');
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');

let phien;
before(async () => {
  phien = await dangNhap('quan_tri');
});
after(async () => {
  const { rows } = await db.query('DELETE FROM khuyen_mai WHERE tieu_de LIKE $1 RETURNING anh', [
    'Thử %',
  ]);
  for (const { anh } of rows) if (anh) fs.rmSync(path.join(UPLOADS, anh), { force: true });
  await db.pool.end();
});

const khuyenMai = async (tieuDe) =>
  (await db.query('SELECT * FROM khuyen_mai WHERE tieu_de = $1', [tieuDe])).rows[0];
/** Ngày cách hôm nay `them` ngày, dạng YYYY-MM-DD, theo đồng hồ CSDL */
const ngayCach = async (them) =>
  (await db.query('SELECT current_date + $1::int AS ngay', [them])).rows[0].ngay;

async function guiForm(duongDan, duLieu = {}, anh = null) {
  const yeuCau = phien.post(duongDan);
  const day = {
    tieuDe: 'Thử khuyến mãi',
    moTa: 'Mô tả thử',
    tuNgay: await ngayCach(0),
    denNgay: await ngayCach(5),
    trangThai: 'hien',
    ...duLieu,
  };
  for (const [ten, giaTri] of Object.entries(day)) yeuCau.field(ten, giaTri);
  if (anh) yeuCau.attach('anh', anh, { filename: 'a.png', contentType: 'image/png' });
  return yeuCau;
}

test('Q09: chưa đăng nhập chuyển về đăng nhập, khách hàng bị 403', async () => {
  assert.equal((await api.get('/quan-tri/khuyen-mai')).status, 302);
  const khach = await dangNhap('khach_hang');
  assert.equal((await khach.get('/quan-tri/khuyen-mai')).status, 403);
});

test('Q09: danh sách ghi đúng thời gian và hiển thị, tìm không dấu', async () => {
  const res = await phien.get('/quan-tri/khuyen-mai');
  assert.equal(res.status, 200);
  for (const chu of ['Đang chạy', 'Đã hết hạn', 'Hiện', 'Ẩn'])
    assert.ok(res.text.includes(chu), chu);
  const tim = await phien.get('/quan-tri/khuyen-mai?q=giam+10');
  assert.match(tim.text, /Giảm 10% tuyến Sài Gòn - Đà Lạt/);
  assert.doesNotMatch(tim.text, /Khuyến mãi tháng trước/);
});

test('Q09: thêm khuyến mãi có ảnh thì hiện ở K10; ẩn, hết hạn hoặc chưa tới ngày thì không (QT21)', async () => {
  let res = await guiForm('/quan-tri/khuyen-mai', { tieuDe: 'Thử đang chạy' }, PNG);
  assert.equal(res.status, 302);
  const km = await khuyenMai('Thử đang chạy');
  assert.match(km.anh, /^[0-9a-f-]{36}\.png$/);
  await guiForm('/quan-tri/khuyen-mai', { tieuDe: 'Thử đang ẩn', trangThai: 'an' });
  await guiForm('/quan-tri/khuyen-mai', {
    tieuDe: 'Thử sắp chạy',
    tuNgay: await ngayCach(3),
    denNgay: await ngayCach(9),
  });
  await guiForm('/quan-tri/khuyen-mai', {
    tieuDe: 'Thử hết hạn',
    tuNgay: await ngayCach(-9),
    denNgay: await ngayCach(-1),
  });

  res = await api.get('/khuyen-mai');
  assert.equal(res.status, 200);
  assert.ok(res.text.includes('Thử đang chạy'));
  assert.ok(res.text.includes(`/uploads/${km.anh}`));
  for (const tieuDe of ['Thử đang ẩn', 'Thử sắp chạy', 'Thử hết hạn', 'Khuyến mãi tháng trước'])
    assert.ok(!res.text.includes(tieuDe), tieuDe);
  assert.match((await phien.get('/quan-tri/khuyen-mai')).text, /Sắp chạy/);
});

test('Q09: ngày kết thúc trước ngày bắt đầu báo lỗi dưới ô (QT20), để trống báo từng ô, giữ dữ liệu', async () => {
  let res = await guiForm('/quan-tri/khuyen-mai', {
    tieuDe: 'Thử sai ngày',
    tuNgay: '2026-12-10',
    denNgay: '2026-12-09',
  });
  assert.equal(res.status, 400);
  assert.match(res.text, /Ngày kết thúc phải từ ngày bắt đầu trở đi/);
  assert.match(res.text, /value="2026-12-09"/);
  assert.equal(await khuyenMai('Thử sai ngày'), undefined);

  res = await guiForm('/quan-tri/khuyen-mai', { tieuDe: '', moTa: '', tuNgay: '', denNgay: '' });
  assert.equal(res.status, 400);
  for (const loi of [
    /Tiêu đề phải có ít nhất 5 ký tự/,
    /Vui lòng nhập mô tả/,
    /Vui lòng chọn ngày/,
  ])
    assert.match(res.text, loi);
  res = await guiForm('/quan-tri/khuyen-mai', { tieuDe: 'Thử ngày lạ', tuNgay: '2026-02-31' });
  assert.equal(res.status, 400, 'ngày không có thật');
});

test('Q09: sửa, bỏ ảnh, xóa; id không có thì 404', async () => {
  const km = await khuyenMai('Thử đang chạy');
  const form = await phien.get(`/quan-tri/khuyen-mai/${km.id}/sua`);
  assert.match(form.text, /Thử đang chạy/);
  let res = await guiForm(`/quan-tri/khuyen-mai/${km.id}`, {
    tieuDe: 'Thử đã sửa',
    trangThai: 'an',
    boAnh: '1',
  });
  assert.equal(res.status, 302);
  const sau = await khuyenMai('Thử đã sửa');
  assert.equal(sau.trang_thai, 'an');
  assert.equal(sau.anh, null);
  assert.ok(!fs.existsSync(path.join(UPLOADS, km.anh)));
  res = await phien.post(`/quan-tri/khuyen-mai/${km.id}/xoa`);
  assert.equal(res.status, 302);
  assert.equal(await khuyenMai('Thử đã sửa'), undefined);
  assert.equal((await phien.post('/quan-tri/khuyen-mai/999999/xoa')).status, 404);
  assert.equal((await phien.get('/quan-tri/khuyen-mai/999999/sua')).status, 404);
});

test('Q09: đổi thứ tự bằng nút lên/xuống, K10 và trang chủ hiện theo thứ tự mới', async () => {
  const thuTu = async () => (await layKhuyenMaiDangChay()).map((k) => k.tieuDe);
  await db.query('DELETE FROM khuyen_mai WHERE tieu_de LIKE $1', ['Thử %']);
  await guiForm('/quan-tri/khuyen-mai', { tieuDe: 'Thử thứ tự' });
  const truoc = await thuTu();
  assert.equal(truoc.at(-1), 'Thử thứ tự', 'khuyến mãi mới nằm cuối');

  const { id } = await khuyenMai('Thử thứ tự');
  const { rows } = await db.query('SELECT count(*) AS n FROM khuyen_mai');
  for (let i = 1; i < rows[0].n; i += 1) {
    const res = await phien
      .post(`/quan-tri/khuyen-mai/${id}/thu-tu`)
      .type('form')
      .send({ huong: 'len' });
    assert.equal(res.status, 302);
  }
  assert.equal((await thuTu())[0], 'Thử thứ tự');
  // Đang ở đầu, bấm lên nữa thì giữ nguyên
  await phien.post(`/quan-tri/khuyen-mai/${id}/thu-tu`).type('form').send({ huong: 'len' });
  assert.equal((await thuTu())[0], 'Thử thứ tự');
  await phien.post(`/quan-tri/khuyen-mai/${id}/thu-tu`).type('form').send({ huong: 'xuong' });
  const { rows: ds } = await db.query('SELECT thu_tu FROM khuyen_mai ORDER BY thu_tu');
  assert.deepEqual(
    ds.map((d) => d.thu_tu),
    ds.map((_, i) => i + 1),
    'thứ tự liền nhau, không trùng',
  );
  const sai = await phien
    .post(`/quan-tri/khuyen-mai/${id}/thu-tu`)
    .type('form')
    .send({ huong: 'abc' });
  assert.equal(sai.status, 400);
});
