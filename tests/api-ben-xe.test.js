// Test 5 API bến xe (Phúc, môn Cơ sở dữ liệu): src/modules/danh-muc/api-ben-xe.js.
// Mỗi API có ít nhất một ca thành công và một ca lỗi, khớp 10 ca trong bộ Postman (docs/ltcsdl/).
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { api, db, dangNhap, taoPhien } = require('./tro-giup');

after(() => db.pool.end());

const GOC = '/api/v1/ben-xe';
const idBenTheoTen = async (ten) =>
  (await db.query('SELECT id FROM ben_xe WHERE ten = $1', [ten])).rows[0].id;

test('GET danh sách: phân trang, tìm không dấu, sắp xếp; tham số sai thì 400', async () => {
  let res = await api.get(GOC);
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.duLieu));
  assert.equal(typeof res.body.duLieu[0].soTuyen, 'number');
  assert.equal(res.body.phanTrang.trang, 1);
  assert.equal(res.body.phanTrang.moiTrang, 20);
  assert.ok(res.body.phanTrang.tong >= 9);

  res = await api.get(GOC).query({ q: 'mien dong' });
  assert.equal(res.status, 200);
  assert.deepEqual(
    res.body.duLieu.map((b) => b.ten),
    ['Bến xe Miền Đông mới'],
  );

  res = await api.get(GOC).query({ tinhThanh: 'Hà Nội', sapXep: 'ten' });
  assert.deepEqual(
    res.body.duLieu.map((b) => b.ten),
    ['Bến xe Giáp Bát', 'Bến xe Mỹ Đình'],
  );

  res = await api.get(GOC).query({ moiTrang: 2, trang: 2 });
  assert.equal(res.body.duLieu.length, 2);
  assert.equal(res.body.phanTrang.tongTrang, Math.ceil(res.body.phanTrang.tong / 2));

  res = await api.get(GOC).query({ trang: 'abc' });
  assert.equal(res.status, 400);
  assert.equal(res.body.loi.ma, 'DU_LIEU_KHONG_HOP_LE');
  assert.ok(res.body.loi.truong.trang);

  res = await api.get(GOC).query({ sapXep: 'gia' });
  assert.equal(res.status, 400);
  assert.ok(res.body.loi.truong.sapXep);
});

test('GET chi tiết: có số tuyến và điểm đón/trả; id không có thì 404, id sai thì 400', async () => {
  const id = await idBenTheoTen('Bến xe Miền Đông mới');
  let res = await api.get(`${GOC}/${id}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.duLieu.ten, 'Bến xe Miền Đông mới');
  assert.ok(res.body.duLieu.soTuyenDi > 0);
  assert.equal(typeof res.body.duLieu.soTuyenDen, 'number');
  assert.ok(res.body.duLieu.diemDonTra.length >= 1);

  res = await api.get(`${GOC}/999999`);
  assert.equal(res.status, 404);
  assert.equal(res.body.loi.ma, 'KHONG_TIM_THAY');

  res = await api.get(`${GOC}/abc`);
  assert.equal(res.status, 400);
  assert.ok(res.body.loi.truong.id);
});

test('POST, PUT, DELETE: chưa đăng nhập 401, khách 403', async () => {
  const id = await idBenTheoTen('Bến xe Vũng Tàu');
  const ben = { ten: 'Bến thử quyền', tinhThanh: 'Bình Dương', diaChi: 'Đường số 1, Thủ Dầu Một' };

  let res = await api.post(GOC).send(ben);
  assert.equal(res.status, 401);
  assert.equal(res.body.loi.ma, 'CHUA_DANG_NHAP');

  const khach = await dangNhap('khach_hang');
  res = await khach.post(GOC).send(ben);
  assert.equal(res.status, 403);
  assert.equal(res.body.loi.ma, 'KHONG_CO_QUYEN');
  res = await khach.put(`${GOC}/${id}`).send(ben);
  assert.equal(res.status, 403);
  res = await khach.delete(`${GOC}/${id}`);
  assert.equal(res.status, 403);
});

test('POST thêm bến: 201, tạo kèm điểm đón/trả; trùng tên trong tỉnh 409; thiếu dữ liệu 400', async () => {
  const qt = await dangNhap('quan_tri');
  const ben = {
    ten: 'Bến xe Thử API',
    tinhThanh: 'Bình Dương',
    diaChi: 'Đại lộ Bình Dương, Thủ Dầu Một',
    soDienThoai: '0274000001',
  };

  let res = await qt.post(GOC).send(ben);
  assert.equal(res.status, 201);
  assert.equal(res.headers.location, `${GOC}/${res.body.duLieu.id}`);
  assert.equal(res.body.duLieu.ten, ben.ten);
  assert.equal(res.body.duLieu.diemDonTra.length, 1);
  assert.equal(res.body.duLieu.diemDonTra[0].tinhThanh, 'Bình Dương');

  res = await qt.post(GOC).send(ben);
  assert.equal(res.status, 409);
  assert.equal(res.body.loi.ma, 'DU_LIEU_TRUNG');
  assert.equal(res.body.loi.thongBao, 'Tỉnh/thành này đã có bến cùng tên');

  res = await qt.post(GOC).send({ ten: 'A', tinhThanh: 'Bình Dương', soDienThoai: '123' });
  assert.equal(res.status, 400);
  assert.ok(res.body.loi.truong.ten);
  assert.ok(res.body.loi.truong.diaChi);
  assert.ok(res.body.loi.truong.soDienThoai);

  const id = await idBenTheoTen(ben.ten);
  await db.query('DELETE FROM diem_don_tra WHERE ben_xe_id = $1', [id]);
  await db.query('DELETE FROM ben_xe WHERE id = $1', [id]);
});

test('PUT sửa bến: 200, trigger đồng bộ tỉnh của điểm tại bến; id không có thì 404', async () => {
  const qt = await dangNhap('quan_tri');
  let res = await qt
    .post(GOC)
    .send({ ten: 'Bến xe Thử Sửa', tinhThanh: 'Long An', diaChi: 'Quốc lộ 1A, Tân An' });
  const { id } = res.body.duLieu;

  res = await qt
    .put(`${GOC}/${id}`)
    .send({ ten: 'Bến xe Thử Sửa', tinhThanh: 'Tiền Giang', diaChi: 'Quốc lộ 1A, Mỹ Tho' });
  assert.equal(res.status, 200);
  assert.equal(res.body.duLieu.tinhThanh, 'Tiền Giang');
  assert.equal(res.body.duLieu.soDienThoai, null);
  // Trigger ben_xe_dong_bo_tinh_diem: tỉnh của điểm tại bến đổi theo, không còn lệch
  assert.deepEqual(
    res.body.duLieu.diemDonTra.map((d) => d.tinhThanh),
    ['Tiền Giang'],
  );

  res = await qt
    .put(`${GOC}/999999`)
    .send({ ten: 'Không có', tinhThanh: 'Long An', diaChi: 'Quốc lộ 1A, Tân An' });
  assert.equal(res.status, 404);

  res = await qt.put(`${GOC}/abc`).send({ ten: 'X' });
  assert.equal(res.status, 400);
  assert.ok(res.body.loi.truong.id);
  assert.ok(res.body.loi.truong.tinhThanh);

  await db.query('DELETE FROM diem_don_tra WHERE ben_xe_id = $1', [id]);
  await db.query('DELETE FROM ben_xe WHERE id = $1', [id]);
});

test('DELETE xóa bến: 204 rồi GET 404; bến còn tuyến 409, không xóa gì', async () => {
  const qt = await dangNhap('quan_tri');
  let res = await qt
    .post(GOC)
    .send({ ten: 'Bến xe Thử Xóa', tinhThanh: 'Tây Ninh', diaChi: 'Đường 30 Tháng 4, Tây Ninh' });
  const { id } = res.body.duLieu;

  res = await qt.delete(`${GOC}/${id}`);
  assert.equal(res.status, 204);
  assert.equal((await api.get(`${GOC}/${id}`)).status, 404);
  assert.equal((await qt.delete(`${GOC}/${id}`)).status, 404);

  const coTuyen = await idBenTheoTen('Bến xe Miền Đông mới');
  res = await qt.delete(`${GOC}/${coTuyen}`);
  assert.equal(res.status, 409);
  assert.equal(res.body.loi.ma, 'DANG_DUOC_DUNG');
  assert.equal((await api.get(`${GOC}/${coTuyen}`)).status, 200);
});

test('Khi bật kiểm tra bảo mật: POST thiếu token CSRF bị chặn 403', async () => {
  const phien = taoPhien();
  const res = await phien
    .post(GOC)
    .set('x-kiem-bao-mat', '1')
    .send({ ten: 'Bến CSRF', tinhThanh: 'Bình Dương', diaChi: 'Đường số 1, Thủ Dầu Một' });
  assert.equal(res.status, 403);
  assert.equal(res.body.loi.ma, 'CSRF');
});
