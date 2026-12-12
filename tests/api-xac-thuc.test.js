const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { api, db, taoPhien, TAI_KHOAN_MAU, MAT_KHAU_MAU } = require('./tro-giup');

after(() => db.pool.end());

const GOC = '/api/xac-thuc';
const THONG_TIN = { email: TAI_KHOAN_MAU.quan_tri, matKhau: MAT_KHAU_MAU };
const kiemBaoMat = (yeuCau) => yeuCau.set('x-kiem-bao-mat', '1');
const layCsrf = (phien) => kiemBaoMat(phien.get(`${GOC}/csrf`)).expect(200);
const guiDangNhap = (phien, csrf, duLieu) =>
  kiemBaoMat(phien.post(`${GOC}/dang-nhap`))
    .set('x-csrf-token', csrf)
    .send(duLieu);
const guiDangXuat = (phien, csrf) =>
  kiemBaoMat(phien.post(`${GOC}/dang-xuat`)).set('x-csrf-token', csrf);
const cookiePhien = (res) => res.headers['set-cookie']?.[0]?.split(';')[0];

test('Xác thực API: đổi phiên và CSRF khi đăng nhập, thu hồi phiên khi đăng xuất', async () => {
  const phien = taoPhien();
  const khach = await layCsrf(phien);
  const csrfKhach = khach.body.duLieu.csrfToken;
  assert.ok(csrfKhach);
  assert.equal(khach.headers['cache-control'], 'no-store');
  assert.match(khach.headers['set-cookie'][0], /HttpOnly; SameSite=Lax/);

  const quanTri = await guiDangNhap(phien, csrfKhach, THONG_TIN).expect(200);
  assert.deepEqual(Object.keys(quanTri.body.duLieu).sort(), ['benXeId', 'hoTen', 'id', 'vaiTro']);
  assert.equal(quanTri.body.duLieu.vaiTro, 'quan_tri');
  assert.ok(cookiePhien(quanTri));
  assert.notEqual(cookiePhien(quanTri), cookiePhien(khach));
  await phien.get('/api/v1/ben-xe').expect(200);
  await api.get('/api/v1/ben-xe').set('Cookie', cookiePhien(khach)).expect(401);

  const loaiCsrfCu = await guiDangXuat(phien, csrfKhach).expect(403);
  assert.equal(loaiCsrfCu.body.loi.ma, 'CSRF');
  const csrfQuanTri = (await layCsrf(phien)).body.duLieu.csrfToken;
  assert.notEqual(csrfQuanTri, csrfKhach);
  await guiDangXuat(phien, csrfQuanTri).expect(204, '');
  await api.get('/api/v1/ben-xe').set('Cookie', cookiePhien(quanTri)).expect(401);

  const csrfMoi = (await layCsrf(phien)).body.duLieu.csrfToken;
  assert.notEqual(csrfMoi, csrfQuanTri);
  const dangXuatLai = await guiDangXuat(phien, csrfMoi).expect(401);
  assert.equal(dangXuatLai.body.loi.ma, 'CHUA_DANG_NHAP');
});

test('Xác thực API: từ chối sai mật khẩu, thiếu CSRF và body sai định dạng', async () => {
  const phien = taoPhien();
  const csrf = (await layCsrf(phien)).body.duLieu.csrfToken;

  const saiMatKhau = await guiDangNhap(phien, csrf, {
    email: THONG_TIN.email,
    matKhau: 'sai-mat-khau',
  }).expect(401);
  assert.equal(saiMatKhau.body.loi.ma, 'SAI_THONG_TIN_DANG_NHAP');

  const thieuCsrf = await kiemBaoMat(phien.post(`${GOC}/dang-nhap`))
    .send(THONG_TIN)
    .expect(403);
  assert.equal(thieuCsrf.body.loi.ma, 'CSRF');

  const thieuTruong = await guiDangNhap(phien, csrf, { email: THONG_TIN.email }).expect(400);
  assert.equal(thieuTruong.body.loi.ma, 'DU_LIEU_KHONG_HOP_LE');
  assert.ok(thieuTruong.body.loi.truong.matKhau);
  await guiDangNhap(phien, csrf, THONG_TIN).expect(200);
});
