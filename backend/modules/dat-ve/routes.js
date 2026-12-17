const { Router } = require('express');
const { kiemTraForm } = require('../../middlewares/kiem-tra');
const { taoGioiHan } = require('../tai-khoan/bao-mat');
const { canVaiTro } = require('../tai-khoan/phan-quyen');
const k08 = require('./k08');
const xuLy = require('./xu-ly');

// Module dat-ve (Thịnh): K04-K08

const router = Router();
router.use(require('./api-dat-cho'));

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
const gioiHanTraCuu = taoGioiHan({
  phut: 15,
  soLan: 20,
  thongBao: 'Bạn thao tác quá nhiều lần, vui lòng thử lại sau 15 phút.',
});
const gioiHanYeuCauHuy = taoGioiHan({
  phut: 15, soLan: 5,
  thongBao: 'Bạn đã yêu cầu xác nhận quá nhiều lần, vui lòng thử lại sau 15 phút.',
});
const gioiHanXacNhanHuy = taoGioiHan({
  phut: 15, soLan: 20,
  thongBao: 'Bạn thao tác quá nhiều lần, vui lòng thử lại sau 15 phút.',
});
router.get('/tra-cuu/xac-nhan-huy', k08.baoMatXacNhan, k08.trangXacNhanHuyVangLai);
router.post('/tra-cuu/xac-nhan-huy', k08.baoMatXacNhan, gioiHanXacNhanHuy,
  kiemTraForm(k08.schemaXacNhanHuyVangLai, k08.viewXacNhan, k08.duLieuXacNhan), k08.xacNhanHuyVangLai);
router.post('/tra-cuu/yeu-cau-huy', gioiHanYeuCauHuy, k08.chuanHoaLienHeHuyVangLai,
  kiemTraForm(k08.schemaYeuCauHuyVangLai, k08.view, k08.duLieuLoiYeuCauHuyVangLai),
  k08.yeuCauHuyVangLai);
router.get('/tra-cuu', k08.trangTraCuu);
router.post('/tra-cuu', gioiHanTraCuu,
  kiemTraForm(k08.schemaTraCuu, k08.view, k08.duLieuForm), k08.traCuu);
router.post('/tra-cuu/huy', canVaiTro('khach_hang'), gioiHanTraCuu,
  kiemTraForm(k08.schemaHuy, k08.view, k08.duLieuForm), k08.huy);


module.exports = router;
