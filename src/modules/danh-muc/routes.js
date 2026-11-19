const { Router } = require('express');
const { z } = require('zod');
const { chuaLam } = require('../../lib/chua-lam');
const { kiemTraForm } = require('../../middlewares/kiem-tra');
const xuLy = require('./xu-ly');

// Module danh-muc (Phúc): Q02-Q05
// Thay chuaLam(...) bằng handler thật trong xu-ly.js khi làm xong từng trang.
// Mọi đường dẫn /quan-tri/* đã được chặn chỉ cho quan_tri trong src/app.js.

const router = Router();

// ---------- Q02 Bến xe ----------

const schemaBenXe = z.object({
  ten: z
    .string()
    .trim()
    .min(2, 'Tên bến phải có ít nhất 2 ký tự')
    .max(100, 'Tên bến tối đa 100 ký tự'),
  tinhThanh: z
    .string()
    .trim()
    .min(2, 'Vui lòng nhập tỉnh/thành')
    .max(60, 'Tỉnh/thành tối đa 60 ký tự'),
  diaChi: z
    .string()
    .trim()
    .min(5, 'Địa chỉ phải có ít nhất 5 ký tự')
    .max(200, 'Địa chỉ tối đa 200 ký tự'),
  // Không bắt buộc: bỏ trống thì lưu NULL
  soDienThoai: z
    .string()
    .trim()
    .regex(/^(0\d{9})?$/, 'Số điện thoại gồm 10 số và bắt đầu bằng 0')
    .transform((s) => s || null),
});

const kiemTraBenXe = kiemTraForm(schemaBenXe, 'danh-muc/views/ben-xe-form', xuLy.duLieuFormBenXe);

router.get('/quan-tri/ben-xe', xuLy.danhSachBenXe);
router.get('/quan-tri/ben-xe/them', xuLy.formThemBenXe);
router.post('/quan-tri/ben-xe', kiemTraBenXe, xuLy.themBenXe);
router.get('/quan-tri/ben-xe/:id/sua', xuLy.formSuaBenXe);
router.post('/quan-tri/ben-xe/:id', kiemTraBenXe, xuLy.suaBenXe);
router.post('/quan-tri/ben-xe/:id/xoa', xuLy.xoaBenXe);

// ---------- Chưa làm ----------

router.get('/quan-tri/tuyen', chuaLam('Q03'));
router.get('/quan-tri/so-do-ghe', chuaLam('Q04'));
router.get('/quan-tri/xe', chuaLam('Q05'));

module.exports = router;
