const { Router } = require('express');
const { z } = require('zod');
const AppError = require('../../lib/AppError');
const { kiemTraForm, kiemTraJson } = require('../../middlewares/kiem-tra');
const { taoGioiHan } = require('./bao-mat');
const xuLy = require('./xu-ly');
const matKhau = require('./mat-khau');
const hoSo = require('./ho-so');
const lichSu = require('./lich-su-ve');
const nguoiDung = require('./nguoi-dung');
const { canDangNhap, canVaiTro } = require('./phan-quyen');

// Module tai-khoan (Hoàng): T01-T06, Q11

const router = Router();

const API_XAC_THUC = '/api/xac-thuc';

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
const oHoTen = z
  .string()
  .trim()
  .min(1, 'Vui lòng nhập họ tên')
  .transform((ten) => ten.replace(/\s+/g, ' ')) // gộp nhiều khoảng trắng thành một
  .pipe(
    z.string().min(2, 'Họ tên phải từ 2 đến 100 ký tự').max(100, 'Họ tên phải từ 2 đến 100 ký tự'),
  );
const oSoDienThoai = z
  .string()
  .trim()
  .min(1, 'Vui lòng nhập số điện thoại')
  .regex(/^0[0-9]{9}$/, 'Số điện thoại gồm 10 số và bắt đầu bằng 0');
const schemaMatKhau = z.object({
  // QT04: ít nhất 8 ký tự, có ít nhất một chữ cái (kể cả chữ có dấu) và một chữ số.
  // bcrypt chỉ dùng 72 byte đầu, nên chặn mật khẩu dài hơn thay vì âm thầm cắt bớt.
  matKhau: z
    .string()
    .min(1, 'Vui lòng nhập mật khẩu')
    .regex(/^(?=.*\p{L})(?=.*[0-9]).{8,}$/su, MAT_KHAU_YEU)
    .refine((mk) => Buffer.byteLength(mk) <= 72, 'Mật khẩu quá dài (tối đa 72 byte)'),
  nhapLaiMatKhau: z.string().min(1, 'Vui lòng nhập lại mật khẩu'),
});
// QT05 (zod vẫn chạy bước so sánh này khi ô khác sai, nên người dùng thấy hết lỗi trong một lần gửi)
const matKhauKhop = (schema) =>
  schema.refine((d) => d.matKhau === d.nhapLaiMatKhau, {
    message: 'Mật khẩu nhập lại không khớp',
    path: ['nhapLaiMatKhau'],
  });

const schemaHoSo = z.object({ hoTen: oHoTen, soDienThoai: oSoDienThoai });
const schemaDangKy = matKhauKhop(schemaHoSo.extend({ email: oEmail, ...schemaMatKhau.shape }));
const schemaKiemTraEmail = z.object({ email: oEmail });

// Dùng chung giới hạn theo IP cho form Web và API: 10 lần gửi / 15 phút.
const QUA_NHIEU_LAN_THU = 'Bạn thử đăng nhập quá nhiều lần, vui lòng đợi 15 phút rồi thử lại';
const gioiHanDangNhap = taoGioiHan({
  phut: 15,
  soLan: 10,
  khiVuot: (req, res, next) => {
    if (req.route.path !== '/dang-nhap') {
      return next(new AppError(429, 'QUA_NHIEU_YEU_CAU', QUA_NHIEU_LAN_THU));
    }
    return res.status(429).render('tai-khoan/views/dang-nhap', {
      ...xuLy.duLieuForm(req),
      duLieu: { email: req.body?.email },
      loi: { _chung: QUA_NHIEU_LAN_THU },
    });
  },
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
router.use(API_XAC_THUC, (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
router.get(`${API_XAC_THUC}/csrf`, (req, res) =>
  res.json({ duLieu: { csrfToken: res.locals.csrfToken } }),
);
router.post(
  `${API_XAC_THUC}/dang-nhap`,
  gioiHanDangNhap,
  kiemTraJson(schemaDangNhap),
  xuLy.dangNhapApi,
);
router.post(`${API_XAC_THUC}/dang-xuat`, canDangNhap, xuLy.dangXuatApi);

const gioiHanQuen = taoGioiHan({
  phut: 15,
  soLan: 5,
  thongBao: 'Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau 15 phút',
});
const gioiHanDatLai = taoGioiHan({
  phut: 15,
  soLan: 10,
  thongBao: 'Bạn đã thử quá nhiều lần. Vui lòng thử lại sau 15 phút',
});
router.get('/quen-mat-khau', matKhau.khongLuuTrang, matKhau.formQuen);
router.get('/quen-mat-khau/da-gui', matKhau.khongLuuTrang, matKhau.trangDaGui);
router.post(
  '/quen-mat-khau',
  matKhau.khongLuuTrang,
  gioiHanQuen,
  kiemTraForm(schemaKiemTraEmail, matKhau.VIEW_QUEN, matKhau.duLieuQuen),
  matKhau.quen,
);
router.get(
  '/dat-lai-mat-khau/:token',
  matKhau.khongLuuTrang,
  matKhau.canMaConHan,
  matKhau.formDatLai,
);
router.post(
  '/dat-lai-mat-khau/:token',
  matKhau.khongLuuTrang,
  gioiHanDatLai,
  matKhau.canMaConHan,
  kiemTraForm(matKhauKhop(schemaMatKhau), matKhau.VIEW_DAT_LAI, matKhau.duLieuDatLai),
  matKhau.datLai,
);
const schemaDoiMatKhau = matKhauKhop(
  schemaMatKhau.extend({
    matKhauCu: z.string().min(1, 'Vui lòng nhập mật khẩu hiện tại').max(200, 'Mật khẩu quá dài'),
  }),
);
router.get('/tai-khoan', hoSo.trangHoSo);
router.post('/api/tai-khoan/ho-so', canDangNhap, kiemTraJson(schemaHoSo), hoSo.luuHoSo);
router.post(
  '/api/tai-khoan/doi-mat-khau',
  canDangNhap,
  taoGioiHan({
    phut: 15,
    soLan: 10,
    thongBao: 'Bạn đã thử quá nhiều lần. Vui lòng thử lại sau 15 phút',
  }),
  kiemTraJson(schemaDoiMatKhau),
  hoSo.doiMatKhau,
);

const schemaTab = z.object({ tab: z.enum(['sap-di', 'da-di', 'da-huy']).catch('sap-di') });
const schemaHuyVe = z.object({
  maDatCho: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{8}$/, 'Mã đặt chỗ không hợp lệ'),
  lyDo: z.string().trim().min(1, 'Vui lòng nhập lý do hủy').max(500, 'Lý do tối đa 500 ký tự'),
});
router.get('/tai-khoan/ve-cua-toi', kiemTraJson(schemaTab, 'query'), lichSu.trangLichSu);
router.post(
  '/tai-khoan/ve-cua-toi/huy',
  canVaiTro('khach_hang'),
  kiemTraForm(schemaHuyVe, lichSu.VIEW, (req, res) => {
    res.set('Cache-Control', 'no-store');
    return lichSu.duLieuLichSu(req);
  }),
  lichSu.huyVe,
);
const oVaiTro = z.enum(['khach_hang', 'nhan_vien', 'quan_tri'], {
  error: 'Vui lòng chọn vai trò hợp lệ',
});
const oTrangThai = z.enum(['hoat_dong', 'khoa'], { error: 'Trạng thái không hợp lệ' });
const oBenXe = z
  .union([z.string().regex(/^\d+$/), z.number()], {
    error: 'Vui lòng chọn bến xe',
  })
  .pipe(z.coerce.number().int().min(1).max(2147483647));
const schemaLocNguoiDung = z.object({
  q: z.string().trim().max(100, 'Từ khóa tối đa 100 ký tự').catch(''),
  vaiTro: oVaiTro.catch(''),
  trangThai: oTrangThai.catch(''),
  trang: z.coerce.number().int().positive().catch(1),
});
const schemaNhanVien = schemaHoSo.extend({ email: oEmail, benXeId: oBenXe });
const truongVaiTro = {
  vaiTro: oVaiTro,
  benXeId: z.preprocess((id) => (id === '' ? null : id), oBenXe.nullish()),
};
const kiemTraVaiTro = (schema) =>
  schema
    .refine(({ vaiTro, benXeId }) => vaiTro !== 'nhan_vien' || Number.isInteger(benXeId), {
      message: 'Vui lòng chọn bến xe cho nhân viên',
      path: ['benXeId'],
    })
    .transform((data) => ({
      ...data,
      benXeId: data.vaiTro === 'nhan_vien' ? data.benXeId : null,
    }));
const schemaVaiTro = kiemTraVaiTro(z.object(truongVaiTro));
const apiNguoiDung = require('./api-nguoi-dung');
router.use(
  apiNguoiDung({
    oVaiTro,
    oTrangThai,
    schemaNhanVien,
    schemaVaiTro: kiemTraVaiTro(z.object({ ...truongVaiTro, trangThai: oTrangThai })),
  }),
);
const chiQuanTri = canVaiTro('quan_tri');
router.get(
  '/quan-tri/nguoi-dung',
  kiemTraJson(schemaLocNguoiDung, 'query'),
  nguoiDung.trangDanhSach,
);
router.get('/quan-tri/nguoi-dung/them', nguoiDung.formThem);
router.post(
  '/quan-tri/nguoi-dung/them',
  kiemTraForm(schemaNhanVien, nguoiDung.VIEW_THEM, nguoiDung.duLieuThem),
  nguoiDung.them,
);
router.post(
  '/api/quan-tri/nguoi-dung/:id/trang-thai',
  chiQuanTri,
  kiemTraJson(z.object({ trangThai: oTrangThai })),
  nguoiDung.capNhat,
);
router.post(
  '/api/quan-tri/nguoi-dung/:id/vai-tro',
  chiQuanTri,
  kiemTraJson(schemaVaiTro),
  nguoiDung.capNhat,
);

module.exports = router;
