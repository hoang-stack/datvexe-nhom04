const { Router } = require('express');
const { chuaLam } = require('../../lib/chua-lam');
// const xuLy = require('./xu-ly');

// Module soat-ve (Thịnh): N01, N02
// Thay chuaLam(...) bằng handler thật trong xu-ly.js khi làm xong từng trang.

const router = Router();

router.get('/nhan-vien', chuaLam('N01'));
router.get('/nhan-vien/chuyen/:id', chuaLam('N02'));

module.exports = router;
