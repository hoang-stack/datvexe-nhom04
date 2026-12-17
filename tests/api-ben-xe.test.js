// Test 5 API bến xe (Phúc, môn Cơ sở dữ liệu): backend/modules/danh-muc/api-ben-xe.js.
// Mỗi API có ít nhất một ca thành công và một ca lỗi, khớp 10 ca trong bộ Postman (docs/ltcsdl/).
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { api, db, dangNhap, taoPhien } = require('./tro-giup');

after(() => db.pool.end());

const GOC = '/api/v1/ben-xe';
const idBenTheoTen = async (ten) =>
  (await db.query('SELECT id FROM ben_xe WHERE ten = $1', [ten])).rows[0].id;

test('GET danh sách: phân trang, tìm không dấu, sắp xếp; tham số sai thì 400', async () => {
  const qt = await dangNhap('quan_tri');
  let res = await qt.get(GOC);
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.duLieu));
  assert.equal(typeof res.body.duLieu[0].soTuyen, 'number');
  assert.equal(res.body.phanTrang.trang, 1);
  assert.equal(res.body.phanTrang.moiTrang, 20);
  assert.ok(res.body.phanTrang.tong >= 9);

  res = await qt.get(GOC).query({ q: 'mien dong' });
  assert.equal(res.status, 200);
  assert.deepEqual(
    res.body.duLieu.map((b) => b.ten),
    ['Bến xe Miền Đông mới'],
  );

  res = await qt.get(GOC).query({ tinhThanh: 'Hà Nội', sapXep: 'ten' });
  assert.deepEqual(
    res.body.duLieu.map((b) => b.ten),
    ['Bến xe Giáp Bát', 'Bến xe Mỹ Đình'],
  );

  res = await qt.get(GOC).query({ moiTrang: 2, trang: 2 });
  assert.equal(res.body.duLieu.length, 2);
  assert.equal(res.body.phanTrang.tongTrang, Math.ceil(res.body.phanTrang.tong / 2));

  // Trang vượt quá tongTrang thì về trang cuối (quy ước chung, helper phanTrang)
  const { tongTrang, tong } = res.body.phanTrang;
  res = await qt.get(GOC).query({ moiTrang: 2, trang: 999 });
  assert.equal(res.status, 200);
  assert.equal(res.body.phanTrang.trang, tongTrang);
  assert.equal(res.body.duLieu.length, tong - (tongTrang - 1) * 2);

  res = await qt.get(GOC).query({ trang: 'abc' });
  assert.equal(res.status, 400);
  assert.equal(res.body.loi.ma, 'DU_LIEU_KHONG_HOP_LE');
  assert.ok(res.body.loi.truong.trang);

  res = await qt.get(GOC).query({ sapXep: 'gia' });
  assert.equal(res.status, 400);
  assert.ok(res.body.loi.truong.sapXep);
});

test('GET chi tiết: có số tuyến và điểm đón/trả; id không có thì 404, id sai thì 400', async () => {
  const qt = await dangNhap('quan_tri');
  const id = await idBenTheoTen('Bến xe Miền Đông mới');
  let res = await qt.get(`${GOC}/${id}`);
  assert.equal(res.status, 200);
  assert.equal(res.body.duLieu.ten, 'Bến xe Miền Đông mới');
  assert.ok(res.body.duLieu.soTuyenDi > 0);
  assert.equal(typeof res.body.duLieu.soTuyenDen, 'number');
  assert.ok(res.body.duLieu.diemDonTra.length >= 1);

  res = await qt.get(`${GOC}/999999`);
  assert.equal(res.status, 404);
  assert.equal(res.body.loi.ma, 'KHONG_TIM_THAY');

  res = await qt.get(`${GOC}/abc`);
  assert.equal(res.status, 400);
  assert.ok(res.body.loi.truong.id);
});

test('id vượt miền integer của PostgreSQL (2147483648): GET, PUT, DELETE trả 400, không phải 500', async () => {
  const qt = await dangNhap('quan_tri');
  const ben = { ten: 'Bến tràn số', tinhThanh: 'Bình Dương', diaChi: 'Đường số 1, Thủ Dầu Một' };
  assert.equal((await qt.get(`${GOC}/2147483647`)).status, 404);
  for (const res of [
    await qt.get(`${GOC}/2147483648`),
    await qt.put(`${GOC}/2147483648`).send(ben),
    await qt.delete(`${GOC}/2147483648`),
    await qt.get(`${GOC}/99999999999999999999`),
  ]) {
    assert.equal(res.status, 400);
    assert.equal(res.body.loi.ma, 'DU_LIEU_KHONG_HOP_LE');
    assert.ok(res.body.loi.truong.id);
  }
});

test('Cả 5 API chỉ cho quản trị: chưa đăng nhập 401, khách và nhân viên 403', async () => {
  const id = await idBenTheoTen('Bến xe Vũng Tàu');
  const ben = { ten: 'Bến thử quyền', tinhThanh: 'Bình Dương', diaChi: 'Đường số 1, Thủ Dầu Một' };

  for (const res of [
    await api.get(GOC),
    await api.get(`${GOC}/${id}`),
    await api.post(GOC).send(ben),
    await api.put(`${GOC}/${id}`).send(ben),
    await api.delete(`${GOC}/${id}`),
  ]) {
    assert.equal(res.status, 401);
    assert.equal(res.body.loi.ma, 'CHUA_DANG_NHAP');
  }

  const nhanVien = await dangNhap('nhan_vien');
  assert.equal((await nhanVien.get(GOC)).status, 403);

  const khach = await dangNhap('khach_hang');
  let res = await khach.get(GOC);
  assert.equal(res.status, 403);
  assert.equal(res.body.loi.ma, 'KHONG_CO_QUYEN');
  res = await khach.get(`${GOC}/${id}`);
  assert.equal(res.status, 403);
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
  assert.equal((await qt.get(`${GOC}/${id}`)).status, 404);
  assert.equal((await qt.delete(`${GOC}/${id}`)).status, 404);

  const coTuyen = await idBenTheoTen('Bến xe Miền Đông mới');
  res = await qt.delete(`${GOC}/${coTuyen}`);
  assert.equal(res.status, 409);
  assert.equal(res.body.loi.ma, 'DANG_DUOC_DUNG');
  assert.equal((await qt.get(`${GOC}/${coTuyen}`)).status, 200);
});

test('Migration 110 đồng bộ điểm đã lệch tỉnh trên CSDL cũ; trigger chỉ chạy khi tỉnh đổi', async () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const sql = fs.readFileSync(
    path.join(__dirname, '..', 'database', 'migrations', '110_danh-muc_dong-bo-tinh-diem.sql'),
    'utf8',
  );
  // Lấy riêng câu UPDATE đồng bộ một lần (bước 1) để chạy lại trên dữ liệu đã làm lệch
  const dongBo = sql.slice(
    sql.indexOf('UPDATE diem_don_tra d'),
    sql.indexOf(';', sql.indexOf('UPDATE diem_don_tra d')) + 1,
  );
  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');
    const {
      rows: [ben],
    } = await client.query(
      `SELECT b.id, b.tinh_thanh FROM ben_xe b WHERE b.ten = 'Bến xe Vũng Tàu'`,
    );
    // Giả lập dữ liệu lệch của CSDL web cũ: tắt trigger, đổi tỉnh của bến
    await client.query('ALTER TABLE ben_xe DISABLE TRIGGER ben_xe_dong_bo_tinh_diem');
    await client.query(`UPDATE ben_xe SET tinh_thanh = 'Tỉnh Lệch' WHERE id = $1`, [ben.id]);
    await client.query('ALTER TABLE ben_xe ENABLE TRIGGER ben_xe_dong_bo_tinh_diem');
    const lech = `SELECT count(*)::int AS n FROM diem_don_tra d JOIN ben_xe b ON b.id = d.ben_xe_id
                  WHERE d.tinh_thanh IS DISTINCT FROM b.tinh_thanh`;
    assert.ok((await client.query(lech)).rows[0].n >= 1);

    const { rowCount } = await client.query(dongBo);
    assert.ok(rowCount >= 1);
    assert.equal((await client.query(lech)).rows[0].n, 0);

    // Sửa bến mà không đổi tỉnh: trigger không chạy (WHEN), điểm giữ nguyên
    await client.query(`UPDATE ben_xe SET dia_chi = dia_chi || '.' WHERE id = $1`, [ben.id]);
    assert.equal((await client.query(lech)).rows[0].n, 0);
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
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
