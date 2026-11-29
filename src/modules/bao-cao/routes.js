const { Router } = require('express');
const { z } = require('zod');
const { chuaLam } = require('../../lib/chua-lam');
const { kiemTraForm } = require('../../middlewares/kiem-tra');
const xuLy = require('./xu-ly');

// Module bao-cao (Trúc Đào): Q01, Q07, Q12
// Mọi đường dẫn /quan-tri/* đã được chặn chỉ cho quan_tri trong src/app.js.

const router = Router();

const schemaHuyDatCho = z.object({
  lyDo: z
    .string()
    .trim()
    .min(5, 'Lý do hủy phải có ít nhất 5 ký tự')
    .max(300, 'Lý do hủy tối đa 300 ký tự'),
});

router.get('/quan-tri', chuaLam('Q01'));

// ---------- Q07 Đặt chỗ ----------
router.get('/quan-tri/dat-cho', xuLy.danhSachDatCho);
router.get('/quan-tri/dat-cho/xuat-csv', xuLy.xuatCsvDatCho);
router.get('/quan-tri/dat-cho/:ma', xuLy.chiTietDatCho);
router.post(
  '/quan-tri/dat-cho/:ma/huy',
  kiemTraForm(schemaHuyDatCho, 'bao-cao/views/dat-cho-chi-tiet', xuLy.duLieuChiTietDatCho),
  xuLy.huyDatChoQuanTri,
);

router.get('/quan-tri/bao-cao', chuaLam('Q12'));

module.exports = router;
