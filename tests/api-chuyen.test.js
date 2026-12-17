// Test 5 API chuyến xe (Trúc Đào, môn Cơ sở dữ liệu): backend/modules/chuyen/api-chuyen.js.
// Mỗi API có ít nhất một ca thành công và một ca lỗi, khớp CH01–CH10 trong bộ Postman (docs/ltcsdl/).
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { api, db, dangNhap, taoPhien } = require('./tro-giup');

after(() => db.pool.end());

const GOC = '/api/v1/chuyen';

const ngayTuongLai = (soNgay = 40) => {
  const d = new Date(Date.now() + soNgay * 86400000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(d);
};

const layTuyenMau = async () =>
  (
    await db.query(
      "SELECT id, gia_co_ban FROM tuyen WHERE trang_thai = 'hoat_dong' ORDER BY id LIMIT 1",
    )
  ).rows[0];

const layXeMau = async () =>
  (await db.query("SELECT id FROM xe WHERE trang_thai = 'hoat_dong' ORDER BY id LIMIT 1")).rows[0];

const layChuyenTheoTrangThai = async (trangThai) =>
  (await db.query('SELECT id FROM chuyen WHERE trang_thai = $1 ORDER BY id LIMIT 1', [trangThai]))
    .rows[0];

test('GET danh sách: lọc, sắp xếp, phân trang; tham số sai thì 400', async () => {
  const qt = await dangNhap('quan_tri');

  let res = await qt.get(GOC);
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.duLieu));
  assert.ok(res.body.duLieu.length > 0);
  assert.equal(res.body.phanTrang.trang, 1);
  assert.equal(res.body.phanTrang.moiTrang, 20);

  res = await qt.get(GOC).query({ trangThai: 'active', sapXep: 'gia_tang', moiTrang: 5 });
  assert.equal(res.status, 200);
  assert.ok(res.body.duLieu.length > 0);
  assert.ok(res.body.duLieu.every((c) => c.trangThai === 'active'));
  for (let i = 1; i < res.body.duLieu.length; i += 1) {
    assert.ok(res.body.duLieu[i].giaVe >= res.body.duLieu[i - 1].giaVe);
  }

  // Trang vượt quá tongTrang thì về trang cuối (helper phanTrang)
  const { tongTrang } = res.body.phanTrang;
  res = await qt.get(GOC).query({ trangThai: 'active', moiTrang: 5, trang: 9999 });
  assert.equal(res.status, 200);
  assert.equal(res.body.phanTrang.trang, tongTrang);

  res = await qt.get(GOC).query({ trang: 'abc', trangThai: 'sai', ngay: '2026-02-30' });
  assert.equal(res.status, 400);
  assert.equal(res.body.loi.ma, 'DU_LIEU_KHONG_HOP_LE');
  assert.ok(res.body.loi.truong.trang);
  assert.ok(res.body.loi.truong.trangThai);
  assert.ok(res.body.loi.truong.ngay);

  // Năm 0000 không tồn tại trong PostgreSQL -> chặn từ bước kiểm tra (400, không phải 500)
  res = await qt.get(GOC).query({ ngay: '0000-01-01' });
  assert.equal(res.status, 400);
  assert.equal(res.body.loi.ma, 'DU_LIEU_KHONG_HOP_LE');
  assert.ok(res.body.loi.truong.ngay);

  // Tìm kiếm không dấu theo mã tuyến, tên bến; không khớp trả rỗng; q quá 100 ký tự trả 400
  res = await qt.get(GOC).query({ q: 'sg-dl', trangThai: 'active' });
  assert.equal(res.status, 200);
  assert.ok(res.body.duLieu.length > 0);
  assert.ok(res.body.duLieu.every((c) => c.maTuyen === 'SG-DL'));

  res = await qt.get(GOC).query({ q: 'mien dong', trangThai: 'active' });
  assert.equal(res.status, 200);
  assert.ok(res.body.duLieu.length > 0);
  assert.ok(res.body.duLieu.every((c) => c.tenTuyen.includes('Miền Đông')));

  res = await qt.get(GOC).query({ q: 'khong-co-tuyen-nao-nhu-vay' });
  assert.equal(res.status, 200);
  assert.deepEqual(res.body.duLieu, []);
  assert.equal(res.body.phanTrang.tong, 0);

  res = await qt.get(GOC).query({ q: 'a'.repeat(101) });
  assert.equal(res.status, 400);
  assert.equal(res.body.loi.ma, 'DU_LIEU_KHONG_HOP_LE');
  assert.ok(res.body.loi.truong.q);
});

test('GET chi tiết: có tuyến, xe và điểm dừng; id không có thì 404, id sai thì 400', async () => {
  const qt = await dangNhap('quan_tri');
  const active = await layChuyenTheoTrangThai('active');

  let res = await qt.get(`${GOC}/${active.id}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.duLieu.id, active.id);
  assert.ok(res.body.duLieu.tuyen);
  assert.ok(res.body.duLieu.xe);
  assert.ok(Array.isArray(res.body.duLieu.diemDung));
  assert.ok(res.body.duLieu.diemDung.length >= 2);

  res = await qt.get(`${GOC}/999999`);
  assert.equal(res.status, 404);
  assert.equal(res.body.loi.ma, 'KHONG_TIM_THAY');

  res = await qt.get(`${GOC}/abc`);
  assert.equal(res.status, 400);
  assert.ok(res.body.loi.truong.id);
});

test('id vượt miền integer của PostgreSQL (2147483648): GET, PUT, DELETE trả 400, không phải 500', async () => {
  const qt = await dangNhap('quan_tri');
  const duLieuSua = { gioKhoiHanh: `${ngayTuongLai(45)}T08:00`, giaVe: 250000 };

  assert.equal((await qt.get(`${GOC}/2147483647`)).status, 404);
  for (const res of [
    await qt.get(`${GOC}/2147483648`),
    await qt.put(`${GOC}/2147483648`).send(duLieuSua),
    await qt.delete(`${GOC}/2147483648`),
    await qt.get(`${GOC}/99999999999999999999`),
  ]) {
    assert.equal(res.status, 400);
    assert.equal(res.body.loi.ma, 'DU_LIEU_KHONG_HOP_LE');
    assert.ok(res.body.loi.truong.id);
  }
});

test('Cả 5 API chỉ cho quản trị: chưa đăng nhập 401, khách và nhân viên 403', async () => {
  const active = await layChuyenTheoTrangThai('active');
  const tuyen = await layTuyenMau();
  const payload = { tuyenId: tuyen.id, gioKhoiHanh: `${ngayTuongLai(50)}T08:00` };

  for (const res of [
    await api.get(GOC),
    await api.get(`${GOC}/${active.id}`),
    await api.post(GOC).send(payload),
    await api.put(`${GOC}/${active.id}`).send(payload),
    await api.delete(`${GOC}/${active.id}`),
  ]) {
    assert.equal(res.status, 401);
    assert.equal(res.body.loi.ma, 'CHUA_DANG_NHAP');
  }

  const nhanVien = await dangNhap('nhan_vien');
  assert.equal((await nhanVien.get(GOC)).status, 403);

  const khach = await dangNhap('khach_hang');
  for (const res of [
    await khach.get(GOC),
    await khach.get(`${GOC}/${active.id}`),
    await khach.post(GOC).send(payload),
    await khach.put(`${GOC}/${active.id}`).send(payload),
    await khach.delete(`${GOC}/${active.id}`),
  ]) {
    assert.equal(res.status, 403);
    assert.equal(res.body.loi.ma, 'KHONG_CO_QUYEN');
  }
});

test('POST thêm chuyến: 201 tạo nháp kèm điểm dừng; xe trùng giờ 409; dữ liệu sai 400', async () => {
  const qt = await dangNhap('quan_tri');
  const tuyen = await layTuyenMau();
  const xe = await layXeMau();
  const gio = `${ngayTuongLai(60)}T09:00`;

  let res = await qt.post(GOC).send({ tuyenId: tuyen.id, xeId: xe.id, gioKhoiHanh: gio });
  assert.equal(res.status, 201);
  assert.equal(res.headers.location, `${GOC}/${res.body.duLieu.id}`);
  assert.equal(res.body.duLieu.trangThai, 'draft');
  assert.equal(res.body.duLieu.giaVe, Number(tuyen.gia_co_ban));
  assert.ok(res.body.duLieu.diemDung.length >= 2);
  const { id } = res.body.duLieu;

  // Cùng xe, trùng khung giờ -> ràng buộc chuyen_xe_khong_chong_gio trả 409 TRUNG_THOI_GIAN
  res = await qt.post(GOC).send({ tuyenId: tuyen.id, xeId: xe.id, gioKhoiHanh: gio });
  assert.equal(res.status, 409);
  assert.equal(res.body.loi.ma, 'TRUNG_THOI_GIAN');

  // Giờ quá khứ + giá vé sai -> 400
  res = await qt.post(GOC).send({ tuyenId: tuyen.id, gioKhoiHanh: '2020-01-01T08:00', giaVe: 500 });
  assert.equal(res.status, 400);
  assert.ok(res.body.loi.truong.gioKhoiHanh);
  assert.ok(res.body.loi.truong.giaVe);

  await db.query('DELETE FROM chuyen WHERE id = $1', [id]);
});

test('PUT sửa chuyến nháp: 200 cập nhật và tính lại điểm dừng; chuyến active 409; gom lỗi id + body 400', async () => {
  const qt = await dangNhap('quan_tri');
  const tuyen = await layTuyenMau();
  const xe = await layXeMau();
  const active = await layChuyenTheoTrangThai('active');

  let res = await qt
    .post(GOC)
    .send({ tuyenId: tuyen.id, gioKhoiHanh: `${ngayTuongLai(65)}T07:00`, giaVe: 260000 });
  const { id } = res.body.duLieu;

  res = await qt
    .put(`${GOC}/${id}`)
    .send({ xeId: xe.id, gioKhoiHanh: `${ngayTuongLai(66)}T10:30`, giaVe: 320000 });
  assert.equal(res.status, 200);
  assert.equal(res.body.duLieu.xeId, xe.id);
  assert.equal(res.body.duLieu.giaVe, 320000);
  assert.ok(res.body.duLieu.diemDung.length >= 2);

  // Chuyến đang mở bán không được sửa -> 409
  res = await qt
    .put(`${GOC}/${active.id}`)
    .send({ xeId: xe.id, gioKhoiHanh: `${ngayTuongLai(67)}T10:30`, giaVe: 320000 });
  assert.equal(res.status, 409);
  assert.equal(res.body.loi.ma, 'CHUYEN_KHONG_SUA_DUOC');

  // id không có -> 404
  res = await qt
    .put(`${GOC}/999999`)
    .send({ gioKhoiHanh: `${ngayTuongLai(67)}T10:30`, giaVe: 320000 });
  assert.equal(res.status, 404);

  // Gom lỗi cả id lẫn body -> 400
  res = await qt.put(`${GOC}/abc`).send({ gioKhoiHanh: '2020-01-01T08:00', giaVe: -10 });
  assert.equal(res.status, 400);
  assert.ok(res.body.loi.truong.id);
  assert.ok(res.body.loi.truong.gioKhoiHanh);
  assert.ok(res.body.loi.truong.giaVe);

  await db.query('DELETE FROM chuyen WHERE id = $1', [id]);
});

test('DELETE xóa chuyến: nháp trả 204 rồi GET 404; chuyến active trả 409', async () => {
  const qt = await dangNhap('quan_tri');
  const tuyen = await layTuyenMau();
  const active = await layChuyenTheoTrangThai('active');

  let res = await qt
    .post(GOC)
    .send({ tuyenId: tuyen.id, gioKhoiHanh: `${ngayTuongLai(70)}T08:00` });
  const { id } = res.body.duLieu;

  res = await qt.delete(`${GOC}/${id}`);
  assert.equal(res.status, 204);
  assert.equal((await qt.get(`${GOC}/${id}`)).status, 404);
  assert.equal((await qt.delete(`${GOC}/${id}`)).status, 404);

  res = await qt.delete(`${GOC}/${active.id}`);
  assert.equal(res.status, 409);
  assert.equal(res.body.loi.ma, 'CHUYEN_KHONG_XOA_DUOC');
  assert.equal((await qt.get(`${GOC}/${active.id}`)).status, 200);
});

test('Khi bật kiểm tra bảo mật: POST thiếu token CSRF bị chặn 403', async () => {
  const phien = taoPhien();
  const res = await phien
    .post(GOC)
    .set('x-kiem-bao-mat', '1')
    .send({ tuyenId: 1, gioKhoiHanh: `${ngayTuongLai(75)}T08:00` });
  assert.equal(res.status, 403);
  assert.equal(res.body.loi.ma, 'CSRF');
});
