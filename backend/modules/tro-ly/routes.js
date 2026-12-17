const { Router } = require('express');
const { z } = require('zod');
const { kiemTraJson } = require('../../middlewares/kiem-tra');
const { taoGioiHan } = require('../tai-khoan/bao-mat');
const xuLy = require('./xu-ly');

const router = Router();
const schema = z.object({
  cauHoi: z.string().trim().min(1, 'Vui lòng nhập câu hỏi').max(300, 'Câu hỏi tối đa 300 ký tự'),
});
const gioiHan = taoGioiHan({
  phut: 15,
  soLan: 20,
  thongBao: 'Bạn đã gửi quá nhiều tin nhắn. Vui lòng thử lại sau 15 phút',
});
router.get('/tro-ly', xuLy.lichSu);
router.post('/tro-ly', gioiHan, kiemTraJson(schema), xuLy.nhanCauHoi);

module.exports = router;
