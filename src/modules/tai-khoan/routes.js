const { Router } = require('express');
const { chuaLam } = require('../../lib/chua-lam');
// const xuLy = require('./xu-ly');

// Module tai-khoan (Hoàng): T01-T06, Q11
// Thay chuaLam(...) bằng handler thật trong xu-ly.js khi làm xong từng trang.

const router = Router();

router.get('/dang-ky', chuaLam('T01'));
router.get('/xac-thuc/:token', chuaLam('T02'));
router.get('/dang-nhap', chuaLam('T03'));
router.get('/quen-mat-khau', chuaLam('T04', '/quen-mat-khau'));
router.get('/dat-lai-mat-khau/:token', chuaLam('T04', '/dat-lai-mat-khau/:token'));
router.get('/tai-khoan', chuaLam('T05'));
router.get('/tai-khoan/ve-cua-toi', chuaLam('T06'));
router.get('/quan-tri/nguoi-dung', chuaLam('Q11'));

module.exports = router;
