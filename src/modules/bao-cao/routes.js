const { Router } = require('express');
const { chuaLam } = require('../../lib/chua-lam');
// const xuLy = require('./xu-ly');

// Module bao-cao (Trúc Đào): Q01, Q07, Q12
// Thay chuaLam(...) bằng handler thật trong xu-ly.js khi làm xong từng trang.

const router = Router();

router.get('/quan-tri', chuaLam('Q01'));
router.get('/quan-tri/dat-cho', chuaLam('Q07'));
router.get('/quan-tri/bao-cao', chuaLam('Q12'));

module.exports = router;
