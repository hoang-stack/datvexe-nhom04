const { Router } = require('express');
const { chuaLam } = require('../../lib/chua-lam');
// const xuLy = require('./xu-ly');

// Module noi-dung (Phúc): Q08-Q10, K09, K10, S01-S04
// Thay chuaLam(...) bằng handler thật trong xu-ly.js khi làm xong từng trang.

const router = Router();

router.get('/tin-tuc', chuaLam('K09', '/tin-tuc'));
router.get('/tin-tuc/:slug', chuaLam('K09', '/tin-tuc/:slug'));
router.get('/khuyen-mai', chuaLam('K10'));
router.get('/gioi-thieu', chuaLam('S01'));
router.get('/chinh-sach/:slug', chuaLam('S02'));
router.get('/hoi-dap', chuaLam('S03'));
router.get('/lien-he', chuaLam('S04'));
router.get('/quan-tri/tin-tuc', chuaLam('Q08'));
router.get('/quan-tri/khuyen-mai', chuaLam('Q09'));
router.get('/quan-tri/noi-dung', chuaLam('Q10'));

module.exports = router;
