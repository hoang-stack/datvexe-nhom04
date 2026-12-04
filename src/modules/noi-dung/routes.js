const { Router } = require('express');
const { z } = require('zod');
const { chuaLam } = require('../../lib/chua-lam');
const { taoSlug } = require('../../lib/dinh-dang');
const { kiemTraForm, kiemTraJson } = require('../../middlewares/kiem-tra');
const { nhanAnh } = require('./anh');
const { chuTrongHtml, locO } = require('./loc-html');
const xuLy = require('./xu-ly');

// Module noi-dung (Phúc): Q08-Q10, K09, K10, S01-S04
// Mọi đường dẫn /quan-tri/* đã được chặn chỉ cho quan_tri trong src/app.js.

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

// ---------- Chưa làm ----------

router.get('/gioi-thieu', chuaLam('S01'));
router.get('/chinh-sach/:slug', chuaLam('S02'));
router.get('/hoi-dap', chuaLam('S03'));
router.get('/lien-he', chuaLam('S04'));
router.get('/quan-tri/noi-dung', chuaLam('Q10'));

module.exports = router;
