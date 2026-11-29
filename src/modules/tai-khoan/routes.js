const { Router } = require('express');
const { z } = require('zod');
const { chuaLam } = require('../../lib/chua-lam');
const { kiemTraForm, kiemTraJson } = require('../../middlewares/kiem-tra');
const { taoGioiHan } = require('./bao-mat');
const xuLy = require('./xu-ly');

// Module tai-khoan (Hoàng): T01-T06, Q11
// Thay chuaLam(...) bằng handler thật trong xu-ly.js khi làm xong từng trang.

const router = Router();

const schemaDangNhap = z.object({
  email: z.string().trim().min(1, 'Vui lòng nhập email').pipe(z.email('Email không hợp lệ')),
  matKhau: z.string().min(1, 'Vui lòng nhập mật khẩu').max(200, 'Mật khẩu quá dài'),
});

// QT02: email đúng định dạng, tối đa 254 ký tự (giới hạn của chuẩn email), lưu chữ thường
const oEmail = z
  .string()
  .trim()
  .min(1, 'Vui lòng nhập email')
  .max(254, 'Email không hợp lệ')
  .pipe(z.email('Email không hợp lệ'))
  .transform((email) => email.toLowerCase());

// T01, theo quy tắc QT01–QT05 trong bản phân tích. Ô bỏ trống báo "Vui lòng nhập ..." trước.
const MAT_KHAU_YEU = 'Mật khẩu phải có ít nhất 8 ký tự, gồm cả chữ và số';
const schemaDangKy = z
  .object({
    hoTen: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập họ tên')
      .transform((ten) => ten.replace(/\s+/g, ' ')) // gộp nhiều khoảng trắng thành một
      .pipe(
        z
          .string()
          .min(2, 'Họ tên phải từ 2 đến 100 ký tự')
          .max(100, 'Họ tên phải từ 2 đến 100 ký tự'),
      ),
    email: oEmail,
    soDienThoai: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập số điện thoại')
      .regex(/^0[0-9]{9}$/, 'Số điện thoại gồm 10 số và bắt đầu bằng 0'),
    // QT04: ít nhất 8 ký tự, có ít nhất một chữ cái (kể cả chữ có dấu) và một chữ số.
    // bcrypt chỉ dùng 72 byte đầu, nên chặn mật khẩu dài hơn thay vì âm thầm cắt bớt.
    matKhau: z
      .string()
      .min(1, 'Vui lòng nhập mật khẩu')
      .regex(/^(?=.*\p{L})(?=.*[0-9]).{8,}$/su, MAT_KHAU_YEU)
      .refine((mk) => Buffer.byteLength(mk) <= 72, 'Mật khẩu quá dài (tối đa 72 ký tự)'),
    nhapLaiMatKhau: z.string().min(1, 'Vui lòng nhập lại mật khẩu'),
  })
  // QT05 (zod vẫn chạy bước so sánh này khi ô khác sai, nên người dùng thấy hết lỗi trong một lần gửi)
  .refine((d) => d.matKhau === d.nhapLaiMatKhau, {
    message: 'Mật khẩu nhập lại không khớp',
    path: ['nhapLaiMatKhau'],
  });

const schemaKiemTraEmail = z.object({ email: oEmail });

// Giới hạn theo IP (số liệu trong bản phân tích): đăng nhập 10 lần / 15 phút.
// Chỉ đếm lần gửi form, không đếm lần mở trang.
const gioiHanDangNhap = taoGioiHan({
  phut: 15,
  soLan: 10,
  thongBao: 'Bạn thử đăng nhập quá nhiều lần, vui lòng đợi 15 phút rồi thử lại',
  khiVuot: (req, res) =>
    res.status(429).render('tai-khoan/views/dang-nhap', {
      ...xuLy.duLieuForm(req),
      duLieu: { email: req.body?.email },
      loi: { _chung: 'Bạn thử đăng nhập quá nhiều lần, vui lòng đợi 15 phút rồi thử lại' },
    }),
});

// Đăng ký và gửi lại email xác thực đều gửi thư, nên chung một bộ đếm 10 lần / giờ / IP, để không ai
// dùng trang mình gửi thư rác (mỗi tài khoản còn bị chặn gửi lại quá 1 lần / phút, QT08).
// Kiểm tra email bằng AJAX cho biết email nào đã có tài khoản (đề yêu cầu), nên cũng giới hạn
// 30 lần / 15 phút / IP để không dò được cả danh sách email. Số liệu là đề xuất (QT22), nhóm chốt.
const gioiHanDangKy = taoGioiHan({
  phut: 60,
  soLan: 10,
  thongBao: 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút',
});
const gioiHanKiemTraEmail = taoGioiHan({
  phut: 15,
  soLan: 30,
  thongBao: 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút',
});

router.get('/dang-ky', xuLy.formDangKy);
router.post(
  '/dang-ky',
  gioiHanDangKy,
  kiemTraForm(schemaDangKy, 'tai-khoan/views/dang-ky', xuLy.duLieuFormDangKy),
  xuLy.dangKy,
);
router.post(
  '/api/dang-ky/kiem-tra-email',
  gioiHanKiemTraEmail,
  kiemTraJson(schemaKiemTraEmail),
  xuLy.kiemTraEmail,
);
router.get('/dang-ky/kiem-tra-email', xuLy.trangKiemTraEmail);
router.post('/dang-ky/gui-lai', gioiHanDangKy, xuLy.guiLaiEmailXacThuc);
router.get('/xac-thuc/:token', xuLy.xacThucEmail);
router.get('/dang-nhap', xuLy.formDangNhap);
router.post(
  '/dang-nhap',
  gioiHanDangNhap,
  kiemTraForm(schemaDangNhap, 'tai-khoan/views/dang-nhap', xuLy.duLieuForm),
  xuLy.dangNhap,
);
router.post('/dang-xuat', xuLy.dangXuat);
router.get('/quen-mat-khau', chuaLam('T04', '/quen-mat-khau'));
router.get('/dat-lai-mat-khau/:token', chuaLam('T04', '/dat-lai-mat-khau/:token'));
router.get('/tai-khoan', chuaLam('T05'));
router.get('/tai-khoan/ve-cua-toi', chuaLam('T06'));
router.get('/quan-tri/nguoi-dung', chuaLam('Q11'));

module.exports = router;
