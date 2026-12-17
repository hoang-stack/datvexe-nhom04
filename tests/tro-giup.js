// Nạp đầu mọi file test: const { api, db } = require('./tro-giup');
// Test chạy trên CSDL test riêng (DATABASE_URL_TEST); `npm test` tự xóa sạch, migrate và seed lại trước khi chạy.
process.env.NODE_ENV = 'test';

const request = require('supertest');
const app = require('../backend/app');
const db = require('../backend/db');

// Tài khoản mẫu (database/seeds/200_tai-khoan_du-lieu-mau.js), cùng mật khẩu MAT_KHAU_MAU
const TAI_KHOAN_MAU = {
  quan_tri: 'quantri@datvexe.test',
  nhan_vien: 'nhanvien@datvexe.test',
  khach_hang: 'khach@datvexe.test',
};
const MAT_KHAU_MAU = 'Matkhau123';

const taoPhien = () => request.agent(app);

/**
 * Đăng nhập thật qua T03 bằng tài khoản mẫu, trả phiên (agent) giữ cookie cho các lần gọi sau:
 *   const phien = await dangNhap('quan_tri');
 *   const res = await phien.get('/quan-tri/xe');
 * Khi test, CSRF chỉ bật cho yêu cầu có header x-kiem-bao-mat (xem tai-khoan/bao-mat.js),
 * nên test nghiệp vụ gửi form bình thường, không cần lấy token.
 */
async function dangNhap(vaiTro) {
  const email = TAI_KHOAN_MAU[vaiTro];
  if (!email) throw new Error(`Không có tài khoản mẫu cho vai trò ${vaiTro}`);
  const phien = taoPhien();
  const res = await phien.post('/dang-nhap').type('form').send({ email, matKhau: MAT_KHAU_MAU });
  if (res.status !== 302) throw new Error(`Đăng nhập ${email} thất bại (${res.status})`);
  return phien;
}

module.exports = {
  app,
  db,
  request,
  /** Gọi thẳng vào app, không giữ cookie */
  api: request(app),
  /** Giữ cookie giữa các lần gọi (cần cho phiên, thông báo flash, đăng nhập) */
  taoPhien,
  dangNhap,
  TAI_KHOAN_MAU,
  MAT_KHAU_MAU,
};
