const { Router } = require('express');
const { z } = require('zod');
const { kiemTraForm, kiemTraJson } = require('../../middlewares/kiem-tra');
const { canVaiTro } = require('../tai-khoan/phan-quyen');
const xuLy = require('./xu-ly');

// Module bao-cao (Trúc Đào): Q01, Q07, Q12
// Mọi đường dẫn /quan-tri/* đã được chặn chỉ cho quan_tri trong backend/app.js.

const router = Router();

const schemaHuyDatCho = z.object({
  lyDo: z
    .string()
    .trim()
    .min(5, 'Lý do hủy phải có ít nhất 5 ký tự')
    .max(300, 'Lý do hủy tối đa 300 ký tự'),
});

const boTrongThanhKhong = (schema) => z.preprocess((v) => (v === '' ? undefined : v), schema);

const schemaBaoCao = z
  .object({
    ky: z
      .enum(['day', 'week', 'month'], { error: 'Kỳ báo cáo chỉ nhận day, week hoặc month' })
      .default('day'),
    tuNgay: boTrongThanhKhong(
      z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Từ ngày không hợp lệ')
        .optional(),
    ),
    denNgay: boTrongThanhKhong(
      z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Đến ngày không hợp lệ')
        .optional(),
    ),
    tuyenId: boTrongThanhKhong(
      z.coerce
        .number({ error: 'Tuyến không hợp lệ' })
        .int()
        .positive('Tuyến không hợp lệ')
        .optional(),
    ),
  })
  .superRefine((d, ctx) => {
    if (d.tuNgay && d.denNgay && d.denNgay < d.tuNgay) {
      ctx.addIssue({
        code: 'custom',
        path: ['denNgay'],
        message: 'Đến ngày không được trước từ ngày',
      });
    }
  });

// ---------- Q01 Tổng quan ----------
router.get('/quan-tri', xuLy.tongQuan);

// ---------- Q07 Đặt chỗ ----------
router.get('/quan-tri/dat-cho', xuLy.danhSachDatCho);
router.get('/quan-tri/dat-cho/xuat-csv', xuLy.xuatCsvDatCho);
router.get('/quan-tri/dat-cho/:ma', xuLy.chiTietDatCho);
router.post(
  '/quan-tri/dat-cho/:ma/huy',
  kiemTraForm(schemaHuyDatCho, 'bao-cao/views/dat-cho-chi-tiet', xuLy.duLieuChiTietDatCho),
  xuLy.huyDatChoQuanTri,
);

// ---------- Q12 Báo cáo ----------
router.get('/quan-tri/bao-cao', xuLy.trangBaoCao);
router.get('/quan-tri/bao-cao/xuat-csv', xuLy.xuatCsvBaoCao);
router.get(
  '/api/quan-tri/bao-cao',
  canVaiTro('quan_tri'),
  kiemTraJson(schemaBaoCao, 'query'),
  xuLy.apiBaoCao,
);

// ---------- API REST báo cáo (môn Cơ sở dữ liệu) ----------
router.use(require('./api-bao-cao'));

module.exports = router;
