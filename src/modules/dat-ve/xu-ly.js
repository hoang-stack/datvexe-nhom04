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

  // Ghi nhan don duoc tao boi phien hien tai.
  // Khong dua danh sach nay vao response.
  const danhSach = Array.isArray(req.session.donK04)
    ? req.session.donK04
    : [];

  req.session.donK04 = [
    ...new Set([...danhSach, ketQua.maDatCho]),
  ].slice(-20);

  // Luu session truoc khi tra ket qua cho trinh duyet.
  await new Promise((resolve, reject) => {
    req.session.save(err => {
      if (err) reject(err);
      else resolve();
    });
  });

  return res.status(201).json(ketQua);
}

const k05 = require('./k05');

async function apiLayThongTinK05(req, res) {
  const result = await k05.layThongTinK05(
    req.params.maDatCho, req.session
  );
  return res.json(result);
}

async function apiLuuThongTinK05(req, res) {
  const result = await k05.luuThongTinK05(
    req.params.maDatCho, req.session, req.body
  );
  return res.json(result);
}


async function trangThongTinK05(req, res) {
  const datCho = await k05.layThongTinK05(
    req.params.maDatCho, req.session
  );

  const dinhDangGio = (value) =>
    new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(value));

  const diemDung = datCho.diemDung.map((diem) => ({
    ...diem,
    nhan: '?i?m d?ng #' + diem.thuTu +
      ' - ' + dinhDangGio(diem.gioDuKien),
  }));

  return res.render('dat-ve/views/thong-tin', {
    title: 'K05 - Th?ng tin h?nh kh?ch',
    layout: 'khach',
    js: ['/js/k05-thong-tin.js'],
    datCho: {
      ...datCho,
      tongTienHienThi: Number(datCho.tongTien).toLocaleString('vi-VN'),
      danhSachGhe: datCho.ghe.map(g => g.maGhe).join(', '),
      gioHetHan: new Date(datCho.giuDen).toISOString(),
    },
    diemDon: diemDung.filter(
      d => d.loai === 'don' || d.loai === 'ca_hai'
    ),
    diemTra: diemDung.filter(
      d => d.loai === 'tra' || d.loai === 'ca_hai'
    ),
  });
}

async function luuTrangThongTinK05(req, res) {
  const ketQua = await k05.luuThongTinK05(
    req.params.maDatCho,
    req.session,
    req.body
  );

  return res.redirect(303, ketQua.duongDanTiepTheo);
}


const k06 = require('./k06');

async function trangThanhToanK06(req, res) {
  const don = await k06.layThanhToanK06(
    req.params.maDatCho,
    req.session
  );

  return res.render('dat-ve/views/thanh-toan', {
    title: 'K06 - Thanh to?n gi? l?p',
    layout: 'khach',
    js: ['/js/k06-thanh-toan.js'],
    don,
  });
}

async function xuLyThanhToanK06(req, res) {
  const ketQua = await k06.thanhToanGiaLap(
    req.params.maDatCho,
    req.session
  );

  return res.redirect(303, ketQua.duongDanTiepTheo);
}


const k07 = require('./k07');

async function trangVeK07(req, res) {
  const don = await k07.layVeK07(
    req.params.maDatCho,
    req.session
  );

  return res.render('dat-ve/views/ve-dien-tu', {
    title: 'K07 - V? ?i?n t?',
    js: ['/js/k07-ve.js'],
    layout: 'khach',
    don,
  });
}

async function apiXacMinhQrK07(req, res) {
  const ketQua = await k07.xacMinhQr(req.body?.maQr);
  return res.json(ketQua);
}

module.exports = {
  trangChonGhe,
  apiTrangThaiGhe,
  apiGiuGhe,
  apiLayThongTinK05,
  apiLuuThongTinK05,
  trangThongTinK05,
  luuTrangThongTinK05,
  trangThanhToanK06,
  xuLyThanhToanK06,
  trangVeK07,
  apiXacMinhQrK07,
};
