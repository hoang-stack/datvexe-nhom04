// Module dat-ve (Thịnh): handler K04, giai đoạn giao diện SSR.
const AppError = require('../../lib/AppError');
const { layChuyen } = require('../chuyen/dung-chung');
const { taoLuoiGhe } = require('./so-do-ghe');

async function trangChonGhe(req, res) {
  const chuyenId = Number(req.params.chuyenId);

  if (!Number.isSafeInteger(chuyenId) || chuyenId <= 0) {
    throw new AppError(400, 'CHUYEN_ID_KHONG_HOP_LE',
      'M? chuy?n kh?ng h?p l?.');
  }

  const trangThai = await truyVan.layTrangThaiGhe(chuyenId);
  const chuyen = await layChuyen(chuyenId);

  if (!chuyen) {
    throw new AppError(404, 'KHONG_TIM_THAY_CHUYEN',
      'Kh?ng t?m th?y chuy?n xe.');
  }

  if (trangThai.trangThaiChuyen !== 'active') {
    throw new AppError(409, 'CHUYEN_CHUA_MO_BAN',
      'Chuy?n xe hi?n kh?ng nh?n ??t v?.');
  }

  return res.render('dat-ve/views/chon-ghe', {
    title: 'K04 ? Ch?n gh?',
    layout: 'khach',
    js: ['/js/chon-ghe.js'],
    chuyen: {
      ...chuyen,
      giaVe: trangThai.giaVe,
    },
    soDo: trangThai.soDo,
    tang: taoLuoiGhe(trangThai.soDo),
    giaVe: trangThai.giaVe,
    gioiHanGhe: 5,
    chuyenId,
  });
}

const truyVan = require('./truy-van');

async function apiTrangThaiGhe(req, res) {
  const ketQua = await truyVan.layTrangThaiGhe(req.params.id);
  return res.json(ketQua);
}

async function apiGiuGhe(req, res) {
  const { chuyenId, ghe } = req.body || {};
  const nguoiDungId = req.session?.nguoiDung?.id ?? null;

  const ketQua = await truyVan.giuGhe(
    chuyenId, ghe, nguoiDungId
  );

  return res.status(201).json(ketQua);
}

module.exports = {
  trangChonGhe,
  apiTrangThaiGhe,
  apiGiuGhe,
};
