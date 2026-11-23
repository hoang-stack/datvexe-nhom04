const { Router } = require('express');
const { chuaLam, chuaLamApi } = require('../../lib/chua-lam');
const xuLy = require('./xu-ly');

// Module chuyen (Trúc Đào): K01-K03, Q06
// Thay chuaLam(...) bằng handler thật trong xu-ly.js khi làm xong từng trang.

const router = Router();

router.get('/', chuaLam('K01'));
router.get('/tim-chuyen', xuLy.timChuyenTrang); // K02: trang khung, chưa có bộ lọc và sắp xếp
router.get('/chuyen/:id', chuaLam('K03'));
router.get('/api/goi-y-dia-diem', chuaLamApi('Gợi ý điểm đi/đến', 'Trúc Đào'));
router.get('/quan-tri/chuyen', chuaLam('Q06'));

module.exports = router;
