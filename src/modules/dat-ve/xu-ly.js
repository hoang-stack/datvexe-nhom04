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
      'Không tìm thấy chuyến xe.');
  }

  const giaVe = Number(trangThai.giaVe);

  const sanSang =
    trangThai.trangThaiChuyen === 'active' &&
    chuyen.trangThai === 'active' &&
    new Date(chuyen.gioKhoiHanh).getTime() > Date.now() &&
    Number.isSafeInteger(giaVe) &&
    giaVe > 0 &&
    Number(chuyen.giaVe) === giaVe &&
    Number.isSafeInteger(Number(chuyen.xe?.id)) &&
    Number(chuyen.xe.id) > 0 &&
    Array.isArray(trangThai.soDo?.viTri) &&
    trangThai.soDo.viTri.length > 0;

  if (!sanSang) {
    throw new AppError(409, 'CHUYEN_CHUA_SAN_SANG',
      'Chuy?n xe ch?a s?n s?ng ?? ??t v?.');
  }

  return res.render('dat-ve/views/chon-ghe', {
    title: 'Chọn ghế',
    layout: 'khach',
    js: ['/js/chon-ghe.js'],
    chuyen: {
      ...chuyen,
      giaVe,
    },
    soDo: trangThai.soDo,
    tang: taoLuoiGhe(trangThai.soDo),
    giaVe,
    gioiHanGhe: 5,
    sanSang,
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
    nhan: [
      diem.ten,
      diem.diaChi,
      dinhDangGio(diem.gioDuKien),
    ].filter(Boolean).join(' - '),
  }));

  return res.render('dat-ve/views/thong-tin', {
    title: 'Thông tin hành khách',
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

  // Thanh toán đã commit; lỗi SMTP không được biến đơn paid thành thất bại.
  // Chỉ request thắng giao dịch được gửi email, không gửi lại khi mở trang vé.
  try {
    await k07.guiEmailVeK07(ketQua.maDatCho, req.session);
  } catch {
    console.warn('K07: Không gửi được email vé điện tử sau thanh toán.');
  }

  return res.redirect(303, ketQua.duongDanTiepTheo);
}


const k06 = require('./k06');

async function trangThanhToanK06(req, res) {
  const don = await k06.layThanhToanK06(
    req.params.maDatCho,
    req.session
  );

  return res.render('dat-ve/views/thanh-toan', {
    title: 'Thanh toán giả lập',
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
    title: 'Vé điện tử',
    css: ['/css/k07-print.css'],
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
