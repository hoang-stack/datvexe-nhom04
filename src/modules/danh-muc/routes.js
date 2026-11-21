const { Router } = require('express');
const { z } = require('zod');
const { chuaLam } = require('../../lib/chua-lam');
const { kiemTraForm, kiemTraJson } = require('../../middlewares/kiem-tra');
const { canVaiTro } = require('../tai-khoan/phan-quyen');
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

// ---------- Q02 Điểm đón/trả (AJAX) ----------
// /api/* không nằm trong nhóm /quan-tri nên tự gắn canVaiTro('quan_tri')

const chiQuanTri = canVaiTro('quan_tri');

const schemaDiem = z.object({
  // Có benXeId: điểm của bến (tỉnh lấy theo bến, địa chỉ mặc định là địa chỉ bến); không có: điểm dọc đường
  benXeId: z.coerce.number().int().positive().nullish(),
  ten: z
    .string()
    .trim()
    .min(2, 'Tên điểm phải có ít nhất 2 ký tự')
    .max(100, 'Tên điểm tối đa 100 ký tự'),
  diaChi: z.string().trim().max(200, 'Địa chỉ tối đa 200 ký tự').optional().default(''),
  tinhThanh: z.string().trim().max(60, 'Tỉnh/thành tối đa 60 ký tự').optional().default(''),
  loai: z.enum(['don', 'tra', 'ca_hai'], { error: 'Loại điểm không hợp lệ' }).default('ca_hai'),
});

router.post('/api/quan-tri/diem-don-tra', chiQuanTri, kiemTraJson(schemaDiem), xuLy.themDiemApi);
router.post('/api/quan-tri/diem-don-tra/:id/xoa', chiQuanTri, xuLy.xoaDiemApi);

// ---------- Chưa làm ----------

router.get('/quan-tri/tuyen', chuaLam('Q03'));
router.get('/quan-tri/so-do-ghe', chuaLam('Q04'));
router.get('/quan-tri/xe', chuaLam('Q05'));

module.exports = router;
