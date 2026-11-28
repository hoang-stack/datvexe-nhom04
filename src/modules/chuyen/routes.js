const { Router } = require('express');
const { z } = require('zod');
const { kiemTraForm } = require('../../middlewares/kiem-tra');
const { chuaLam, chuaLamApi } = require('../../lib/chua-lam');
const xuLy = require('./xu-ly');

// Module chuyen (Trúc Đào): K01-K03, Q06
// Thay chuaLam(...) bằng handler thật trong xu-ly.js khi làm xong từng trang.
// Mọi đường dẫn /quan-tri/* đã được chặn chỉ cho quan_tri trong src/app.js.

const router = Router();

router.get('/', chuaLam('K01'));
router.get('/tim-chuyen', xuLy.timChuyenTrang); // K02: trang khung, chưa có bộ lọc và sắp xếp
router.get('/chuyen/:id', xuLy.chiTietChuyen);
router.get('/api/goi-y-dia-diem', chuaLamApi('Gợi ý điểm đi/đến', 'Trúc Đào'));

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

router.get('/quan-tri/chuyen', xuLy.danhSach);
router.get('/quan-tri/chuyen/them', xuLy.formThem);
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
router.post('/quan-tri/chuyen/:id/diem-dung/dat-lai', xuLy.datLaiDiemDung);
router.post('/quan-tri/chuyen/:id/mo-ban', xuLy.moBan);
router.post(
  '/quan-tri/chuyen/:id/huy',
  kiemTraForm(schemaHuy, 'chuyen/views/chuyen-chi-tiet', xuLy.duLieuChiTiet),
  xuLy.huy,
);

module.exports = router;
