const { Router } = require('express');
const { taoGioiHan } = require('../tai-khoan/bao-mat');
const n02 = require('./n02');
const xuLy = require('./xu-ly');

// Module soat-ve (Thịnh): N01, N02


const router = Router();

router.get('/nhan-vien', xuLy.chuyenHomNay);
router.get('/nhan-vien/chuyen/:id', n02.danhSach);
router.post('/nhan-vien/chuyen/:id/soat-ve', taoGioiHan({
  phut: 1, soLan: 120, thongBao: 'Thao tác quá nhanh, vui lòng thử lại sau một phút.',
}), n02.soatVe);

module.exports = router;
