const crypto = require('node:crypto');
const db = require('../../db');
const AppError = require('../../lib/AppError');
const k05 = require('./k05');

function kiemTraMa(ma) {
  if (!/^[A-Z0-9]{8}$/.test(String(ma || ''))) {
    throw new AppError(400, 'MA_KHONG_HOP_LE',
      'Mã đặt chỗ không hợp lệ.');
  }
}

function kiemTraChuDon(don, phien) {
  if (don.nguoiDungId !== null) {
    const id = Number(phien?.nguoiDung?.id);
    if (!Number.isSafeInteger(id) || id !== don.nguoiDungId) {
      throw new AppError(403, 'KHONG_CO_QUYEN',
        'Bạn không có quyền thanh toán đặt chỗ này.');
    }
  } else if (
    !Array.isArray(phien?.donK04) ||
    !phien.donK04.includes(don.maDatCho)
  ) {
    throw new AppError(403, 'KHONG_CO_QUYEN',
      'Phiên hiện tại không sở hữu đặt chỗ.');
  }
}

function kiemTraThongTin(don) {
  if (
    !don.hoTen?.trim() ||
    !don.soDienThoai?.trim() ||
    !don.email?.trim() ||
    don.diemDonId === null ||
    don.diemTraId === null
  ) {
    throw new AppError(409, 'CHUA_NHAP_THONG_TIN',
      'Vui lòng hoàn thành thông tin hành khách trước.');
  }
}

async function layThanhToanK06(ma, phien) {
  kiemTraMa(ma);

  // Tái sử dụng kiểm soát quyền và hạn giữ ghế của K05.
  const don = await k05.layThongTinK05(ma, phien);

  kiemTraThongTin(don);

  if (!don.ghe.length || Number(don.tongTien) <= 0) {
    throw new AppError(409, 'DON_KHONG_HOP_LE',
      'Đặt chỗ không có vé hợp lệ.');
  }

  return {
    ...don,
    tongTienHienThi: Number(don.tongTien)
      .toLocaleString('vi-VN'),
    danhSachGhe: don.ghe.map(x => x.maGhe).join(', '),
    gioHetHan: new Date(don.giuDen).toISOString(),
  };
}

async function thanhToanGiaLap(ma, phien) {
  kiemTraMa(ma);

  return db.giaoDich(async (client) => {
    // Đọc chuyến để giữ thứ tự khóa giống K04:
    // chuyen -> dat_cho -> ve.
    const { rows: thamChieu } = await client.query(
      `SELECT chuyen_id
       FROM dat_cho
       WHERE ma_dat_cho = $1`,
      [ma]
    );

    if (!thamChieu.length) {
      throw new AppError(404, 'KHONG_TIM_THAY_DAT_CHO',
        'Không tìm thấy đặt chỗ.');
    }

    const { rows: chuyenRows } = await client.query(
      `SELECT id, trang_thai, gio_khoi_hanh
       FROM chuyen
       WHERE id = $1
       FOR UPDATE`,
      [thamChieu[0].chuyen_id]
    );

    const chuyen = chuyenRows[0];
    if (
      !chuyen ||
      chuyen.trang_thai !== 'active' ||
      new Date(chuyen.gio_khoi_hanh).getTime() <= Date.now()
    ) {
      throw new AppError(409, 'CHUYEN_NGUNG_BAN',
        'Chuyến không còn cho phép thanh toán.');
    }

    const { rows: donRows } = await client.query(
      `SELECT
         id,
         ma_dat_cho AS "maDatCho",
         chuyen_id AS "chuyenId",
         nguoi_dung_id AS "nguoiDungId",
         ho_ten AS "hoTen",
         so_dien_thoai AS "soDienThoai",
         email,
         diem_don_id AS "diemDonId",
         diem_tra_id AS "diemTraId",
         tong_tien AS "tongTien",
         trang_thai AS "trangThai",
         giu_den AS "giuDen"
       FROM dat_cho
       WHERE ma_dat_cho = $1
       FOR UPDATE`,
      [ma]
    );

    const don = donRows[0];
    if (!don) {
      throw new AppError(404, 'KHONG_TIM_THAY_DAT_CHO',
        'Không tìm thấy đặt chỗ.');
    }

    // Kiểm tra quyền trước khi tiết lộ trạng thái đơn.
    kiemTraChuDon(don, phien);

    if (
      don.trangThai !== 'pending' ||
      !don.giuDen ||
      new Date(don.giuDen).getTime() <= Date.now()
    ) {
      throw new AppError(409, 'DAT_CHO_HET_HAN',
        'Đặt chỗ đã thanh toán hoặc không còn hiệu lực.');
    }

    kiemTraThongTin(don);

    const { rows: ve } = await client.query(
      `SELECT id, gia, trang_thai
       FROM ve
       WHERE dat_cho_id = $1
       ORDER BY id
       FOR UPDATE`,
      [don.id]
    );

    const tongTien = Number(don.tongTien);
    const tongTienVe = ve.reduce(
      (tong, item) => tong + Number(item.gia), 0
    );

    if (
      !ve.length ||
      !ve.every(item => item.trang_thai === 'pending') ||
      !Number.isSafeInteger(tongTien) ||
      tongTien <= 0 ||
      tongTienVe !== tongTien
    ) {
      throw new AppError(409, 'VE_KHONG_HOP_LE',
        'Trạng thái vé hoặc tổng tiền không hợp lệ.');
    }

    // Mã giao dịch chỉ dùng trong hệ thống mô phỏng.
    const maGiaoDich = 'MOCK-' + crypto.randomUUID();

    await client.query(
      `INSERT INTO thanh_toan
        (dat_cho_id, so_tien, phuong_thuc,
         ma_giao_dich, ket_qua)
       VALUES ($1, $2, 'gia_lap', $3, 'thanh_cong')`,
      [don.id, tongTien, maGiaoDich]
    );

    const capNhatVe = await client.query(
      `UPDATE ve
       SET trang_thai = 'paid'
       WHERE dat_cho_id = $1
         AND trang_thai = 'pending'`,
      [don.id]
    );

    if (capNhatVe.rowCount !== ve.length) {
      throw new AppError(409, 'VE_DA_THAY_DOI',
        'Trạng thái vé đã thay đổi.');
    }

    const capNhatDon = await client.query(
      `UPDATE dat_cho
       SET trang_thai = 'paid'
       WHERE id = $1
         AND trang_thai = 'pending'
         AND giu_den > NOW()`,
      [don.id]
    );

    if (capNhatDon.rowCount !== 1) {
      throw new AppError(409, 'DAT_CHO_HET_HAN',
        'Đặt chỗ không còn hiệu lực.');
    }

    return {
      maDatCho: ma,
      trangThai: 'paid',
      maGiaoDich,
      duongDanTiepTheo: '/ve/' + ma,
    };
  });
}

module.exports = {
  layThanhToanK06,
  thanhToanGiaLap,
};
