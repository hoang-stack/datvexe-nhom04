const { Router } = require('express');
const { chuaLam } = require('../../lib/chua-lam');
// const xuLy = require('./xu-ly');

// Module danh-muc (Phúc): Q02-Q05
// Thay chuaLam(...) bằng handler thật trong xu-ly.js khi làm xong từng trang.

const router = Router();

router.get('/quan-tri/ben-xe', chuaLam('Q02'));
router.get('/quan-tri/tuyen', chuaLam('Q03'));
router.get('/quan-tri/so-do-ghe', chuaLam('Q04'));
router.get('/quan-tri/xe', chuaLam('Q05'));

module.exports = router;
