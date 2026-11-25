const { Router } = require('express');
const { chuaLam } = require('../../lib/chua-lam');
const xuLy = require('./xu-ly');

// Module dat-ve (Thịnh): K04-K08
// Thay chuaLam(...) bằng handler thật trong xu-ly.js khi làm xong từng trang.

const router = Router();

router.get('/dat-ve/:chuyenId/chon-ghe', xuLy.trangChonGhe);
router.get('/api/chuyen/:id/ghe', xuLy.apiTrangThaiGhe);
router.post('/api/dat-ve/giu-ghe', xuLy.apiGiuGhe);
router.get('/api/dat-ve/:maDatCho/thong-tin', xuLy.apiLayThongTinK05);
router.post('/api/dat-ve/:maDatCho/thong-tin', xuLy.apiLuuThongTinK05);
router.get('/dat-ve/:maDatCho/thong-tin', xuLy.trangThongTinK05);
router.post('/dat-ve/:maDatCho/thong-tin', xuLy.luuTrangThongTinK05);
router.get('/thanh-toan/:maDatCho', xuLy.trangThanhToanK06);
router.post('/thanh-toan/:maDatCho', xuLy.xuLyThanhToanK06);
router.get('/ve/:maDatCho', xuLy.trangVeK07);
router.post('/api/ve/xac-minh', xuLy.apiXacMinhQrK07);
router.get('/tra-cuu', chuaLam('K08'));

module.exports = router;
