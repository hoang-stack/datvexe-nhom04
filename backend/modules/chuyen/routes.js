const { Router } = require('express');
const { z } = require('zod');
const { kiemTraForm } = require('../../middlewares/kiem-tra');
const { canVaiTro } = require('../tai-khoan/phan-quyen');
const xuLy = require('./xu-ly');

// Module chuyen (Trúc Đào): K01-K03, Q06
// Mọi đường dẫn /quan-tri/* đã được chặn chỉ cho quan_tri trong backend/app.js.

const router = Router();

router.get('/', xuLy.trangChu);
router.get('/tim-chuyen', xuLy.timChuyenTrang);
router.get('/chuyen/:id', xuLy.chiTietChuyen);
router.get('/api/goi-y-dia-diem', xuLy.goiYDiaDiem);

// ---------- Q06 Chuyến và lập lịch ----------

// Ô giờ khởi hành là datetime-local, hiểu là giờ Việt Nam (UTC+7)
const laTuongLai = (chuoi) => new Date(`${chuoi}:00+07:00`) > new Date();

// Ô bỏ trống gửi lên là '' nên đổi về undefined trước khi ép kiểu
const boTrongThanhKhong = (schema) => z.preprocess((v) => (v === '' ? undefined : v), schema);

const truongChung = {
  xeId: boTrongThanhKhong(
    z.coerce.number({ error: 'Xe không hợp lệ' }).int('Xe không hợp lệ').positive().optional(),
  ),
  gioKhoiHanh: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Vui lòng chọn giờ khởi hành')
    .refine(laTuongLai, 'Giờ khởi hành phải ở tương lai'),
  // Bỏ trống thì lấy giá cơ bản của tuyến
  giaVe: boTrongThanhKhong(
    z.coerce
      .number({ error: 'Giá vé phải là số' })
      .int('Giá vé phải là số nguyên')
      .min(1000, 'Giá vé phải từ 1.000 đồng trở lên')
      .max(10000000, 'Giá vé tối đa 10.000.000 đồng')
      .optional(),
  ),
};

const schemaThem = z.object({
  tuyenId: z.coerce.number({ error: 'Vui lòng chọn tuyến' }).int().positive('Vui lòng chọn tuyến'),
  ...truongChung,
});
const schemaSua = z.object(truongChung);
const schemaHuy = z.object({
  lyDo: z
    .string()
    .trim()
    .min(5, 'Lý do hủy phải có ít nhất 5 ký tự')
    .max(300, 'Lý do hủy tối đa 300 ký tự'),
});

const DINH_DANG_GIO = /^([01]\d|2[0-3]):[0-5]\d$/;
const schemaHangLoat = z
  .object({
    tuyenId: z.coerce
      .number({ error: 'Vui lòng chọn tuyến' })
      .int()
      .positive('Vui lòng chọn tuyến'),
    tuNgay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Vui lòng chọn từ ngày'),
    denNgay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Vui lòng chọn đến ngày'),
    cacGio: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập ít nhất 1 giờ chạy (ví dụ: 07:30, 13:00)')
      .transform((s) => [
        ...new Set(
          s
            .split(',')
            .map((g) => g.trim())
            .filter(Boolean),
        ),
      ])
      .refine((ds) => ds.length >= 1 && ds.length <= 10, 'Nhập từ 1 đến 10 giờ chạy')
      .refine(
        (ds) => ds.every((g) => DINH_DANG_GIO.test(g)),
        'Mỗi giờ chạy phải đúng dạng HH:mm (ví dụ: 07:30, 22:00)',
      ),
    giaVe: truongChung.giaVe,
  })
  .superRefine((d, ctx) => {
    const tu = new Date(`${d.tuNgay}T00:00:00Z`);
    const den = new Date(`${d.denNgay}T00:00:00Z`);
    const soNgay = Math.round((den - tu) / 86400000) + 1;
    if (soNgay < 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['denNgay'],
        message: 'Đến ngày không được trước từ ngày',
      });
    } else if (soNgay > 60) {
      ctx.addIssue({
        code: 'custom',
        path: ['denNgay'],
        message: 'Khoảng ngày tối đa là 60 ngày',
      });
    }
  });

router.get('/quan-tri/chuyen', xuLy.danhSach);
router.get('/quan-tri/chuyen/them', xuLy.formThem);
router.get('/quan-tri/chuyen/hang-loat', xuLy.formHangLoat);
router.post(
  '/quan-tri/chuyen/hang-loat',
  kiemTraForm(schemaHangLoat, 'chuyen/views/chuyen-hang-loat', xuLy.duLieuFormHangLoat),
  xuLy.themHangLoat,
);
router.post(
  '/quan-tri/chuyen',
  kiemTraForm(schemaThem, 'chuyen/views/chuyen-form', xuLy.duLieuForm),
  xuLy.them,
);
router.get('/quan-tri/chuyen/:id', xuLy.chiTiet);
router.get('/quan-tri/chuyen/:id/sua', xuLy.formSua);
router.post(
  '/quan-tri/chuyen/:id',
  kiemTraForm(schemaSua, 'chuyen/views/chuyen-form', xuLy.duLieuForm),
  xuLy.sua,
);
router.post('/quan-tri/chuyen/:id/diem-dung', xuLy.suaDiemDung);
router.post('/quan-tri/chuyen/:id/diem-dung/dat-lai', xuLy.datLaiDiemDung);
router.post('/quan-tri/chuyen/:id/mo-ban', xuLy.moBan);
router.post('/quan-tri/chuyen/:id/den-noi', xuLy.denNoi);
router.post(
  '/quan-tri/chuyen/:id/huy',
  kiemTraForm(schemaHuy, 'chuyen/views/chuyen-chi-tiet', xuLy.duLieuChiTiet),
  xuLy.huy,
);

// API AJAX đổi trạng thái chuyến (/api/* không chặn sẵn nên gắn canVaiTro)
router.post('/api/quan-tri/chuyen/:id/mo-ban', canVaiTro('quan_tri'), xuLy.apiMoBan);
router.post('/api/quan-tri/chuyen/:id/den-noi', canVaiTro('quan_tri'), xuLy.apiDenNoi);

// ---------- API REST chuyến xe (môn Cơ sở dữ liệu) ----------
router.use(require('./api-chuyen'));

module.exports = router;
