const { Router } = require('express');
const { z } = require('zod');
const { taoSlug } = require('../../lib/dinh-dang');
const { kiemTraForm, kiemTraJson } = require('../../middlewares/kiem-tra');
const { taoGioiHan } = require('../tai-khoan/bao-mat');
const { canVaiTro } = require('../tai-khoan/phan-quyen');
const { nhanAnh } = require('./anh');
const { chuTrongHtml, locO } = require('./loc-html');
const xuLy = require('./xu-ly');

// Module noi-dung (Phúc): Q08-Q10, K09, K10, S01-S04
// Mọi đường dẫn /quan-tri/* đã được chặn chỉ cho quan_tri trong backend/app.js.

const router = Router();

/** Nội dung HTML (đã lọc bằng locO): phải có chữ thật, không tính thẻ trống */
const oNoiDung = z
  .string()
  .max(50000, 'Nội dung tối đa 50.000 ký tự')
  .refine((html) => chuTrongHtml(html) !== '', 'Vui lòng nhập nội dung');

// ---------- Q08 Tin tức (quản trị) ----------

const schemaTin = z.object({
  tieuDe: z
    .string()
    .trim()
    .min(5, 'Tiêu đề phải có ít nhất 5 ký tự')
    .max(150, 'Tiêu đề tối đa 150 ký tự')
    .refine((s) => taoSlug(s) !== '', 'Tiêu đề phải có chữ hoặc số'),
  tomTat: z.string().trim().min(1, 'Vui lòng nhập tóm tắt').max(300, 'Tóm tắt tối đa 300 ký tự'),
  noiDung: oNoiDung,
  // Nút Lưu nháp hoặc Đăng tin; thiếu thì coi là nháp để không đăng nhầm
  trangThai: z.enum(['nhap', 'da_dang'], { error: 'Trạng thái không hợp lệ' }).default('nhap'),
  boAnh: z.literal('1').optional(),
});

const kiemTraTin = [
  nhanAnh,
  locO('noiDung'),
  kiemTraForm(schemaTin, 'noi-dung/views/tin-tuc-form', (req) => xuLy.formTinSai(req)),
];

router.get('/quan-tri/tin-tuc', xuLy.danhSachTin);
router.get('/quan-tri/tin-tuc/them', xuLy.formTin);
router.post('/quan-tri/tin-tuc', kiemTraTin, xuLy.luuTin);
router.get('/quan-tri/tin-tuc/:id/sua', xuLy.formTin);
router.post('/quan-tri/tin-tuc/:id', kiemTraTin, xuLy.luuTin);
router.post('/quan-tri/tin-tuc/:id/xoa', xuLy.xoaTin);

// ---------- K09 Tin tức (khách) ----------

const schemaTrang = z.object({ trang: z.coerce.number().int().min(1).max(10000) });

router.get('/tin-tuc', xuLy.tinTuc);
router.get('/api/tin-tuc', kiemTraJson(schemaTrang, 'query'), xuLy.tinTucApi);
router.get('/tin-tuc/:slug', xuLy.chiTietTin);

// ---------- Q09 Khuyến mãi (quản trị), K10 (khách) ----------

const oNgay = z.iso.date('Vui lòng chọn ngày'); // YYYY-MM-DD và là ngày có thật

const schemaKhuyenMai = z
  .object({
    tieuDe: z
      .string()
      .trim()
      .min(5, 'Tiêu đề phải có ít nhất 5 ký tự')
      .max(150, 'Tiêu đề tối đa 150 ký tự'),
    moTa: z.string().trim().min(1, 'Vui lòng nhập mô tả').max(1000, 'Mô tả tối đa 1.000 ký tự'),
    tuNgay: oNgay,
    denNgay: oNgay,
    trangThai: z.enum(['hien', 'an'], { error: 'Vui lòng chọn Hiện hoặc Ẩn' }),
    boAnh: z.literal('1').optional(),
  })
  // QT20. Ngày dạng YYYY-MM-DD nên so sánh chuỗi cũng là so sánh ngày
  .refine((k) => k.tuNgay <= k.denNgay, {
    message: 'Ngày kết thúc phải từ ngày bắt đầu trở đi',
    path: ['denNgay'],
  });

const kiemTraKhuyenMai = [
  nhanAnh,
  kiemTraForm(schemaKhuyenMai, 'noi-dung/views/khuyen-mai-form', (req) =>
    xuLy.formKhuyenMaiSai(req),
  ),
];

router.get('/quan-tri/khuyen-mai', xuLy.danhSachKhuyenMai);
router.get('/quan-tri/khuyen-mai/them', xuLy.formKhuyenMai);
router.post('/quan-tri/khuyen-mai', kiemTraKhuyenMai, xuLy.luuKhuyenMai);
router.get('/quan-tri/khuyen-mai/:id/sua', xuLy.formKhuyenMai);
router.post('/quan-tri/khuyen-mai/:id', kiemTraKhuyenMai, xuLy.luuKhuyenMai);
router.post('/quan-tri/khuyen-mai/:id/xoa', xuLy.xoaKhuyenMai);
router.post('/quan-tri/khuyen-mai/:id/thu-tu', xuLy.doiThuTuKhuyenMai);
router.get('/khuyen-mai', xuLy.khuyenMai);

// ---------- Q10 Câu hỏi thường gặp (quản trị), S03 (khách) ----------

const schemaCauHoi = z.object({
  cauHoi: z.string().trim().min(1, 'Vui lòng nhập câu hỏi').max(200, 'Câu hỏi tối đa 200 ký tự'),
  traLoi: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập câu trả lời')
    .max(2000, 'Câu trả lời tối đa 2.000 ký tự'),
  nhom: z.string().trim().min(1, 'Vui lòng nhập nhóm').max(50, 'Nhóm tối đa 50 ký tự'),
});
const schemaThuTu = z.object({
  ids: z.array(z.number().int().positive()).max(500, 'Danh sách không hợp lệ'),
});

const kiemTraCauHoi = kiemTraForm(schemaCauHoi, 'noi-dung/views/cau-hoi-form', (req) =>
  xuLy.duLieuFormCauHoi(req),
);

router.get('/quan-tri/noi-dung', xuLy.danhSachCauHoi);
router.get('/quan-tri/noi-dung/cau-hoi/them', xuLy.formCauHoi);
router.post('/quan-tri/noi-dung/cau-hoi', kiemTraCauHoi, xuLy.luuCauHoi);
router.get('/quan-tri/noi-dung/cau-hoi/:id/sua', xuLy.formCauHoi);
router.post('/quan-tri/noi-dung/cau-hoi/:id', kiemTraCauHoi, xuLy.luuCauHoi);
router.post('/quan-tri/noi-dung/cau-hoi/:id/xoa', xuLy.xoaCauHoi);
// /api/* không nằm trong nhóm /quan-tri nên tự gắn canVaiTro
router.post(
  '/api/quan-tri/cau-hoi/thu-tu',
  canVaiTro('quan_tri'),
  kiemTraJson(schemaThuTu),
  xuLy.luuThuTuCauHoiApi,
);
router.get('/hoi-dap', xuLy.hoiDap);

// ---------- Q10 Chính sách (quản trị), S02 (khách) ----------

const schemaChinhSach = z.object({
  tieuDe: z
    .string()
    .trim()
    .min(3, 'Tiêu đề phải có ít nhất 3 ký tự')
    .max(150, 'Tiêu đề tối đa 150 ký tự')
    // 'them' là đường dẫn của trang thêm mới
    .refine((s) => !['', 'them'].includes(taoSlug(s)), 'Tiêu đề này không dùng được'),
  // Form gửi dạng urlencoded (Express nhận tối đa 100 KB) nên giới hạn ngắn hơn tin tức
  noiDung: oNoiDung.max(10000, 'Nội dung tối đa 10.000 ký tự'),
});

const kiemTraChinhSach = [
  locO('noiDung'),
  kiemTraForm(schemaChinhSach, 'noi-dung/views/chinh-sach-quan-tri', (req) =>
    xuLy.duLieuFormChinhSach(req),
  ),
];

router.get('/quan-tri/noi-dung/chinh-sach', xuLy.moChinhSach);
router.get('/quan-tri/noi-dung/chinh-sach/them', xuLy.formChinhSach);
router.post('/quan-tri/noi-dung/chinh-sach', kiemTraChinhSach, xuLy.luuChinhSach);
router.get('/quan-tri/noi-dung/chinh-sach/:slug', xuLy.formChinhSach);
router.post('/quan-tri/noi-dung/chinh-sach/:slug', kiemTraChinhSach, xuLy.luuChinhSach);
router.post('/quan-tri/noi-dung/chinh-sach/:slug/xoa', xuLy.xoaChinhSach);
router.get('/chinh-sach/:slug', xuLy.chinhSach);

// ---------- S01 Giới thiệu, S04 Liên hệ ----------

// QT23
const schemaLienHe = z.object({
  hoTen: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập họ tên')
    .max(100, 'Họ tên tối đa 100 ký tự')
    // Họ tên nằm trong tiêu đề email nên không được có ký tự xuống dòng
    .regex(/^[^\r\n]*$/, 'Họ tên không hợp lệ'),
  email: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập email')
    .max(254, 'Email không hợp lệ')
    .pipe(z.email('Email không hợp lệ')),
  noiDung: z
    .string()
    .trim()
    .min(10, 'Nội dung tối thiểu 10 ký tự')
    .max(3000, 'Nội dung tối đa 3.000 ký tự'),
});

// Form gửi email nên giới hạn số lần, tránh bị dùng để gửi thư rác
const gioiHanLienHe = taoGioiHan({
  phut: 15,
  soLan: 5,
  thongBao: 'Bạn gửi quá nhiều lần, vui lòng thử lại sau ít phút',
});

router.get('/gioi-thieu', xuLy.gioiThieu);
router.get('/lien-he', xuLy.formLienHe);
router.post(
  '/lien-he',
  gioiHanLienHe,
  kiemTraForm(schemaLienHe, 'noi-dung/views/tinh/lien-he', () => xuLy.duLieuLienHe()),
  xuLy.guiLienHe,
);

module.exports = router;
