const assert = require('node:assert/strict');
const { test, after } = require('node:test');
const { api, db, dangNhap } = require('./tro-giup');

const DUONG_DAN = '/api/quan-tri/nguoi-dung';
const email = 'rest-nhan-vien@datvexe.test';

after(async () => {
  await db.query('DELETE FROM nguoi_dung WHERE email = $1', [email]);
  await db.pool.end();
});

test('API quản trị người dùng: phiên, vai trò, CSRF và ID thuộc miền integer', async () => {
  const khach = await dangNhap('khach_hang');
  const quanTri = await dangNhap('quan_tri');
  await api.get(DUONG_DAN).expect(401);
  await khach.get(DUONG_DAN).expect(403);
  await quanTri.post(DUONG_DAN).set('x-kiem-bao-mat', '1').send({}).expect(403);
  const loi = await quanTri.get(DUONG_DAN + '/2147483648').expect(400);
  assert.equal(loi.body.loi.ma, 'DU_LIEU_KHONG_HOP_LE');
});

test('CRUD người dùng: mời, lọc, sửa nguyên tử, bảo vệ quản trị và xóa', async () => {
  const quanTri = await dangNhap('quan_tri');
  const {
    rows: [ben],
  } = await db.query('SELECT id FROM ben_xe ORDER BY id LIMIT 1');
  const moi = { hoTen: 'Nhân viên REST', email, soDienThoai: '0900000000', benXeId: ben.id };
  const tao = await quanTri.post(DUONG_DAN).send(moi).expect(201);
  const url = tao.headers.location;
  assert.equal(url, DUONG_DAN + '/' + tao.body.duLieu.id);
  const trung = await quanTri
    .post(DUONG_DAN)
    .send({ ...moi, email: email.toUpperCase() })
    .expect(409);
  assert.equal(trung.body.loi.ma, 'EMAIL_DA_DUNG');

  const danhSach = await quanTri
    .get(DUONG_DAN)
    .query({ q: email, trang: 99, moiTrang: 1 })
    .expect(200);
  assert.deepEqual(danhSach.body.phanTrang, { trang: 1, moiTrang: 1, tong: 1, tongTrang: 1 });
  assert.deepEqual(danhSach.body.duLieu, [tao.body.duLieu]);
  const chiTiet = await quanTri.get(url).expect(200);
  assert.deepEqual(
    Object.keys(chiTiet.body.duLieu).sort(),
    [
      'id',
      'hoTen',
      'email',
      'soDienThoai',
      'vaiTro',
      'benXeId',
      'trangThai',
      'daXacThucEmail',
    ].sort(),
  );
  const sua = { vaiTro: 'nhan_vien', trangThai: 'khoa', benXeId: ben.id };
  const loiBen = await quanTri
    .put(url)
    .send({ ...sua, benXeId: 2147483647 })
    .expect(400);
  assert.equal(loiBen.body.loi.ma, 'BEN_XE_KHONG_HOP_LE');
  await quanTri.get(url).expect(200, chiTiet.body);
  const daSua = await quanTri.put(url).send(sua).expect(200);
  assert.equal(daSua.body.duLieu.trangThai, 'khoa');

  const {
    rows: [admin],
  } = await db.query("SELECT id FROM nguoi_dung WHERE email = 'quantri@datvexe.test'");
  const urlQuanTri = DUONG_DAN + '/' + admin.id;
  const tuSua = await quanTri.put(urlQuanTri).send(sua).expect(403);
  assert.equal(tuSua.body.loi.ma, 'KHONG_THE_TU_SUA');
  const tuXoa = await quanTri.delete(urlQuanTri).expect(403);
  assert.equal(tuXoa.body.loi.ma, 'KHONG_THE_TU_XOA');

  await quanTri.delete(url).expect(204);
  await quanTri.get(url).expect(404);
});
