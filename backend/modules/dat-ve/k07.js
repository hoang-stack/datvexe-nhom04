'use strict';

const crypto = require('node:crypto');
const QRCode = require('qrcode');
const cauHinh = require('../../cau-hinh');
const db = require('../../db');
const mail = require('../../lib/mail');
const AppError = require('../../lib/AppError');
const {
  layChuyen,
  layDiemDungCuaChuyen,
} = require('../chuyen/dung-chung');

function khoaQr() {
  const secret = cauHinh.layBiMatQr();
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
       d.chuyen_id AS "chuyenId",
       d.diem_don_id AS "diemDonId",
       d.diem_tra_id AS "diemTraId",
       v.id AS "veId",
       v.ma_ghe AS "maGhe",
       v.gia,
       v.trang_thai AS "trangThaiVe"
     FROM dat_cho d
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

  const [chuyen, diemDung] = await Promise.all([
    layChuyen(don.chuyenId),
    layDiemDungCuaChuyen(don.chuyenId),
  ]);

  if (!chuyen) {
    throw new AppError(
      404,
      'KHONG_TIM_THAY_CHUYEN',
      'Không tìm thấy chuyến xe.'
    );
  }

  const diemDon = diemDung.find(
    diem => diem.id === don.diemDonId
  );

  const diemTra = diemDung.find(
    diem => diem.id === don.diemTraId
  );

  const diemDonHienThi = [
    diemDon?.ten,
    diemDon?.diaChi,
  ].filter(Boolean).join(' - ');

  const diemTraHienThi = [
    diemTra?.ten,
    diemTra?.diaChi,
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
    email: don.email,
    chuyenId: don.chuyenId,
    tuyenHienThi: `${chuyen.tuyen.benDi.ten} → ${chuyen.tuyen.benDen.ten}`,
      maTuyen: chuyen.tuyen?.maTuyen ?? '',
      bienSo: chuyen.xe?.bienSo ?? '',
      loaiXe: chuyen.xe?.loaiXe ?? '',
      diemDonHienThi,
      diemTraHienThi,
    gioKhoiHanh: new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(chuyen.gioKhoiHanh)),
    tongTien: Number(don.tongTien).toLocaleString('vi-VN'),
    trangThai: don.trangThaiDon,
    ve,
  };
}

// Chỉ gọi sau khi K06 đã commit thanh toán thành công.
// Dùng lại kiểm tra quyền và QR của trang vé, không tạo đường dẫn bỏ qua phiên.
async function guiEmailVeK07(ma, phien) {
  const don = await layVeK07(ma, phien);
  const ve = don.ve.map((item) => ({
    ...item,
    cid: `ve-${item.id}@datvexe`,
  }));
  const attachments = ve.map((item) => ({
    filename: `ve-${item.id}-${item.maGhe}.png`,
    content: Buffer.from(item.qr.split(',')[1], 'base64'),
    contentType: 'image/png',
    cid: item.cid,
  }));

  await mail.guiMailTheoMau({
    den: don.email,
    tieuDe: `Vé điện tử ${don.maDatCho}`,
    mau: 'dat-ve/views/email-ve',
    duLieu: {
      don,
      ve,
      linkVe: `${cauHinh.urlTrang}/ve/${don.maDatCho}`,
      linkTraCuu: `${cauHinh.urlTrang}/tra-cuu`,
    },
    attachments,
  });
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
    `SELECT
       v.trang_thai AS "trangThaiVe",
       d.trang_thai AS "trangThaiDon",
       d.chuyen_id AS "chuyenId"
     FROM ve v
     JOIN dat_cho d ON d.id = v.dat_cho_id
     WHERE v.id = $1`,
    [veId]
  );

  const ve = rows[0];
  if (!ve) {
    return { hopLe: false };
  }

  const chuyen = await layChuyen(ve.chuyenId);

  return {
    hopLe: Boolean(
      chuyen &&
      ['paid', 'checked_in'].includes(ve.trangThaiVe) &&
      ['paid', 'checked_in'].includes(ve.trangThaiDon) &&
      chuyen.trangThai === 'active'
    ),
  };
}

module.exports = { layVeK07, guiEmailVeK07, xacMinhQr };
