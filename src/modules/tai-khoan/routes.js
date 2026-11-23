const { Router } = require('express');
const { z } = require('zod');
const { chuaLam } = require('../../lib/chua-lam');
const { kiemTraForm } = require('../../middlewares/kiem-tra');
const { taoGioiHan } = require('./bao-mat');
const xuLy = require('./xu-ly');

// Module tai-khoan (Hoàng): T01-T06, Q11
// Thay chuaLam(...) bằng handler thật trong xu-ly.js khi làm xong từng trang.

const router = Router();

const schemaDangNhap = z.object({
  email: z.string().trim().min(1, 'Vui lòng nhập email').pipe(z.email('Email không hợp lệ')),
  matKhau: z.string().min(1, 'Vui lòng nhập mật khẩu').max(200, 'Mật khẩu quá dài'),
});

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

router.get('/dang-ky', chuaLam('T01'));
router.get('/xac-thuc/:token', chuaLam('T02'));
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
