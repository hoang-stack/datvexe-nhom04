// Module dat-ve (Thịnh): handler K04, giai đoạn giao diện SSR.
const AppError = require('../../lib/AppError');
const { layChuyen } = require('../chuyen/dung-chung');
const { laySoDoGheCuaXe } = require('../danh-muc/dung-chung');
const { taoLuoiGhe } = require('./so-do-ghe');

async function trangChonGhe(req, res) {
  const chuyenId = Number(req.params.chuyenId);
  if (!Number.isSafeInteger(chuyenId) || chuyenId <= 0) {
    throw new AppError(400, 'CHUYEN_ID_KHONG_HOP_LE', 'Mã chuyến không hợp lệ.');
  }

  const chuyen = await layChuyen(chuyenId);
  if (!chuyen) {
    throw new AppError(404, 'KHONG_TIM_THAY_CHUYEN', 'Không tìm thấy chuyến xe.');
  }
  if (chuyen.trangThai !== 'active') {
    throw new AppError(409, 'CHUYEN_CHUA_MO_BAN', 'Chuyến xe hiện không nhận đặt vé.');
  }
  if (!chuyen.xe || !chuyen.xe.id) {
    throw new AppError(503, 'CHUYEN_CHUA_CO_XE', 'Chuyến xe chưa có thông tin xe.');
  }

  // Chỉ truy cập dữ liệu module khác qua hàm dùng chung.
  const soDo = await laySoDoGheCuaXe(chuyen.xe.id);
  if (!soDo) {
    throw new AppError(503, 'CHUA_CO_SO_DO_GHE', 'Chưa có sơ đồ ghế cho chuyến xe.');
  }

  const giaVe = Number(chuyen.giaVe);
  if (!Number.isSafeInteger(giaVe) || giaVe <= 0) {
    throw new AppError(503, 'GIA_VE_KHONG_HOP_LE', 'Chuyến xe chưa có giá vé hợp lệ.');
  }

  return res.render('dat-ve/views/chon-ghe', {
    title: 'K04 – Chọn ghế',
    layout: 'khach',
    js: ['/js/chon-ghe.js'],
    chuyen,
    soDo,
    tang: taoLuoiGhe(soDo),
    giaVe,
    gioiHanGhe: 5,
  });
}

module.exports = { trangChonGhe };
