const { Router } = require('express');
const { chuaLam, chuaLamApi } = require('../../lib/chua-lam');
// const xuLy = require('./xu-ly');

// Module dat-ve (Thịnh): K04-K08
// Thay chuaLam(...) bằng handler thật trong xu-ly.js khi làm xong từng trang.

const router = Router();

router.get('/dat-ve/:chuyenId/chon-ghe', chuaLam('K04'));
router.get('/api/chuyen/:id/ghe', chuaLamApi('Trạng thái ghế', 'Thịnh'));
router.get('/dat-ve/:maDatCho/thong-tin', chuaLam('K05'));
router.get('/thanh-toan/:maDatCho', chuaLam('K06'));
router.get('/ve/:maDatCho', chuaLam('K07'));
router.get('/tra-cuu', chuaLam('K08'));

module.exports = router;
