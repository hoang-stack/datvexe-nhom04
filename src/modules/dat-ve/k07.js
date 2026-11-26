'use strict';

const crypto = require('node:crypto');
const QRCode = require('qrcode');
const db = require('../../db');
const AppError = require('../../lib/AppError');

function khoaQr() {
  const secret = process.env.VE_QR_SECRET;
  if (!secret || secret.length < 32) {
    throw new AppError(503, 'QR_CHUA_CAU_HINH',
      'Chưa cấu hình khóa xác minh vé điện tử.');
  }
  return secret;
}

function maHopLe(ma) {
  if (!/^[A-Z0-9]{8}$/.test(String(ma || ''))) {
    throw new AppError(400, 'MA_DAT_CHO_KHONG_HOP_LE',
      'Mã đặt chỗ không hợp lệ.');
  }
}

function coQuyen(don, phien) {
  if (don.nguoiDungId !== null) {
    const id = Number(phien?.nguoiDung?.id);
    return Number.isSafeInteger(id) &&
      id > 0 && id === don.nguoiDungId;
  }

  return Array.isArray(phien?.donK04) &&
    phien.donK04.includes(don.maDatCho);
}

function taoMaQr(veId) {
  const payload = 'DVX1:' + veId;
  const chuKy = crypto
    .createHmac('sha256', khoaQr())
    .update(payload)
    .digest('hex');

  return payload + ':' + chuKy;
}

async function layVeK07(ma, phien) {
  maHopLe(ma);

  const { rows } = await db.query(
    `SELECT
       d.id AS "datChoId",
       d.ma_dat_cho AS "maDatCho",
       d.nguoi_dung_id AS "nguoiDungId",
       d.ho_ten AS "hoTen",
       d.so_dien_thoai AS "soDienThoai",
       d.email,
       d.tong_tien AS "tongTien",
       d.trang_thai AS "trangThaiDon",
       c.id AS "chuyenId",
       c.gio_khoi_hanh AS "gioKhoiHanh",
         t.ma_tuyen AS "maTuyen",
         x.bien_so AS "bienSo",
         x.loai_xe AS "loaiXe",
       v.id AS "veId",
       v.ma_ghe AS "maGhe",
       v.gia,
       v.trang_thai AS "trangThaiVe"
     FROM dat_cho d
     JOIN chuyen c ON c.id = d.chuyen_id
       LEFT JOIN tuyen t ON t.id = c.tuyen_id
       LEFT JOIN xe x ON x.id = c.xe_id
     JOIN ve v ON v.dat_cho_id = d.id
     WHERE d.ma_dat_cho = $1
     ORDER BY v.id`,
    [ma]
  );

  if (!rows.length) {
    throw new AppError(404, 'KHONG_TIM_THAY_VE',
      'Không tìm thấy vé điện tử.');
  }

  const don = rows[0];

  if (!coQuyen(don, phien)) {
    throw new AppError(403, 'KHONG_CO_QUYEN',
      'Bạn không có quyền xem vé này.');
  }

  if (
    !['paid', 'checked_in'].includes(don.trangThaiDon) ||
    !rows.every(v => ['paid', 'checked_in'].includes(v.trangThaiVe))
  ) {
    throw new AppError(409, 'VE_CHUA_THANH_TOAN',
      'Đặt chỗ chưa thanh toán hoặc vé không còn hợp lệ.');
  }

  // QR không chứa thông tin liên hệ hay dữ liệu cá nhân.

  const { rows: diemDungVe } = await db.query(
    `SELECT
       don_dd.ten AS "tenDiemDon",
       don_dd.dia_chi AS "diaChiDiemDon",
       tra_dd.ten AS "tenDiemTra",
       tra_dd.dia_chi AS "diaChiDiemTra"
     FROM dat_cho d
     LEFT JOIN chuyen_diem_dung don_cd
       ON don_cd.id = d.diem_don_id
       AND don_cd.chuyen_id = d.chuyen_id
     LEFT JOIN diem_don_tra don_dd
       ON don_dd.id = don_cd.diem_id
     LEFT JOIN chuyen_diem_dung tra_cd
       ON tra_cd.id = d.diem_tra_id
       AND tra_cd.chuyen_id = d.chuyen_id
     LEFT JOIN diem_don_tra tra_dd
       ON tra_dd.id = tra_cd.diem_id
     WHERE d.id = $1`,
    [don.datChoId]
  );

  const diemVe = diemDungVe[0] || {};

  const diemDonHienThi = [
    diemVe.tenDiemDon,
    diemVe.diaChiDiemDon,
  ].filter(Boolean).join(' - ');

  const diemTraHienThi = [
    diemVe.tenDiemTra,
    diemVe.diaChiDiemTra,
  ].filter(Boolean).join(' - ');

const ve = await Promise.all(rows.map(async row => {
    const noiDungQr = taoMaQr(row.veId);

    return {
      id: row.veId,
      maGhe: row.maGhe,
      gia: Number(row.gia).toLocaleString('vi-VN'),
      trangThai: row.trangThaiVe,
      qr: await QRCode.toDataURL(noiDungQr, {
        errorCorrectionLevel: 'M',
        width: 240,
        margin: 2,
      }),
    };
  }));

  return {
    maDatCho: don.maDatCho,
    hoTen: don.hoTen,
    chuyenId: don.chuyenId,
      maTuyen: don.maTuyen,
      bienSo: don.bienSo,
      loaiXe: don.loaiXe,
      diemDonHienThi,
      diemTraHienThi,
    gioKhoiHanh: new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(don.gioKhoiHanh)),
    tongTien: Number(don.tongTien).toLocaleString('vi-VN'),
    trangThai: don.trangThaiDon,
    ve,
  };
}

async function xacMinhQr(maQr) {
  const match = /^DVX1:([1-9][0-9]*):([a-f0-9]{64})$/
    .exec(String(maQr || ''));

  if (!match) return { hopLe: false };

  const veId = Number(match[1]);
  if (!Number.isSafeInteger(veId)) {
    return { hopLe: false };
  }

  const payload = 'DVX1:' + match[1];
  const chuKyDung = crypto
    .createHmac('sha256', khoaQr())
    .update(payload)
    .digest();

  const chuKyNhan = Buffer.from(match[2], 'hex');

  if (
    chuKyNhan.length !== chuKyDung.length ||
    !crypto.timingSafeEqual(chuKyNhan, chuKyDung)
  ) {
    return { hopLe: false };
  }

  const { rows } = await db.query(
    `SELECT v.trang_thai AS "trangThaiVe",
            d.trang_thai AS "trangThaiDon",
            c.trang_thai AS "trangThaiChuyen"
     FROM ve v
     JOIN dat_cho d ON d.id = v.dat_cho_id
     JOIN chuyen c ON c.id = v.chuyen_id
     WHERE v.id = $1`,
    [veId]
  );

  const ve = rows[0];
  return {
    hopLe: Boolean(
      ve &&
      ['paid', 'checked_in'].includes(ve.trangThaiVe) &&
      ['paid', 'checked_in'].includes(ve.trangThaiDon) &&
      ve.trangThaiChuyen === 'active'
    ),
  };
}

module.exports = { layVeK07, xacMinhQr };
