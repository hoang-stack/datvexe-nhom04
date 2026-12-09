const { Router } = require('express');
const { chuaLam } = require('../../lib/chua-lam');
const xuLy = require('./xu-ly');

// Module soat-ve (Thịnh): N01, N02
// N02 tiếp tục dùng khung cho đến khi hoàn thành soát vé.

const router = Router();

router.get('/nhan-vien', xuLy.chuyenHomNay);
router.get('/nhan-vien/chuyen/:id', chuaLam('N02'));

module.exports = router;
