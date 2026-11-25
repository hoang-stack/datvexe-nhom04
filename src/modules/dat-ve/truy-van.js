const crypto = require('node:crypto');
const db = require('../../db');
const AppError = require('../../lib/AppError');
const { laySoDoGheCuaXe } = require('../danh-muc/dung-chung');

const PHUT_GIU_GHE = 10;
const GIOI_HAN_GHE = 5;

function kiemTraChuyenId(giaTri) {
  const id = Number(giaTri);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new AppError(400, 'CHUYEN_ID_KHONG_HOP_LE',
      'Mã chuyến không hợp lệ.');
  }
  return id;
}

async function layTrangThaiGhe(chuyenId) {
  const id = kiemTraChuyenId(chuyenId);

  // Đọc chuyến thật thay vì layChuyen() đang dùng dữ liệu mẫu.
  const { rows: chuyenRows } = await db.query(
    `SELECT id, xe_id, gia_ve, trang_thai, gio_khoi_hanh
     FROM chuyen WHERE id = $1`,
    [id]
  );

  const chuyen = chuyenRows[0];
  if (!chuyen) {
    throw new AppError(404, 'KHONG_TIM_THAY_CHUYEN',
      'Không tìm thấy chuyến xe.');
  }

  const soDo = await laySoDoGheCuaXe(chuyen.xe_id);
  if (!soDo) {
    throw new AppError(503, 'CHUA_CO_SO_DO_GHE',
      'Chuyến chưa có sơ đồ ghế.');
  }

  const { rows } = await db.query(
    `SELECT v.ma_ghe,
            CASE
              WHEN v.trang_thai = 'pending'
                THEN 'dang_giu'
              ELSE 'da_ban'
            END AS trang_thai
     FROM ve v
     JOIN dat_cho d ON d.id = v.dat_cho_id
     WHERE v.chuyen_id = $1
       AND (
         (v.trang_thai = 'pending'
          AND d.trang_thai = 'pending'
          AND d.giu_den > NOW())
         OR
         (v.trang_thai IN ('paid', 'checked_in')
          AND d.trang_thai IN ('paid', 'checked_in'))
       )`,
    [id]
  );

  const daChiem = new Map(
    rows.map(row => [row.ma_ghe, row.trang_thai])
  );

  const ghe = soDo.viTri.map(viTri => ({
    ...viTri,
    trangThai: daChiem.get(viTri.maGhe) || 'trong',
  }));

  return {
    chuyenId: id,
    giaVe: Number(chuyen.gia_ve),
    trangThaiChuyen: chuyen.trang_thai,
    soDo: {
      ...soDo,
      viTri: ghe,
    },
    ghe,
    soGheTrong: ghe.filter(x => x.trangThai === 'trong').length,
  };
}

async function giuGhe(chuyenId, danhSachGhe, nguoiDungId = null) {
  const id = kiemTraChuyenId(chuyenId);

  if (!Array.isArray(danhSachGhe) ||
      danhSachGhe.length < 1 ||
      danhSachGhe.length > GIOI_HAN_GHE) {
    throw new AppError(400, 'SO_LUONG_GHE_KHONG_HOP_LE',
      'Bạn phải chọn từ 1 đến 5 ghế.');
  }

  if (!danhSachGhe.every(
    ghe => typeof ghe === 'string' &&
      /^[A-Za-z0-9]{1,10}$/.test(ghe.trim())
  )) {
    throw new AppError(400, 'MA_GHE_KHONG_HOP_LE',
      'Danh sách ghế không hợp lệ.');
  }

  const ghe = danhSachGhe.map(x => x.trim().toUpperCase());

  if (new Set(ghe).size !== ghe.length) {
    throw new AppError(400, 'TRUNG_GHE',
      'Danh sách có ghế bị trùng.');
  }

  const userId = (nguoiDungId === null || nguoiDungId === undefined) ? null : Number(nguoiDungId);
  if (userId !== null &&
      (!Number.isSafeInteger(userId) || userId <= 0)) {
    throw new AppError(400, 'NGUOI_DUNG_KHONG_HOP_LE',
      'Người dùng không hợp lệ.');
  }

  try {
    return await db.giaoDich(async client => {
      // Mọi yêu cầu giữ ghế của cùng chuyến phải chờ khóa này.
      const { rows: chuyenRows } = await client.query(
        `SELECT id, xe_id, gia_ve, trang_thai, gio_khoi_hanh
         FROM chuyen
         WHERE id = $1
         FOR UPDATE`,
        [id]
      );

      const chuyen = chuyenRows[0];
      if (!chuyen) {
        throw new AppError(404, 'KHONG_TIM_THAY_CHUYEN',
          'Không tìm thấy chuyến xe.');
      }

      if (chuyen.trang_thai !== 'active' ||
          new Date(chuyen.gio_khoi_hanh).getTime() <= Date.now()) {
        throw new AppError(409, 'CHUYEN_KHONG_NHAN_DAT',
          'Chuyến xe hiện không nhận đặt vé.');
      }

      const giaVe = Number(chuyen.gia_ve);
      if (!Number.isSafeInteger(giaVe) || giaVe <= 0) {
        throw new AppError(503, 'GIA_VE_KHONG_HOP_LE',
          'Giá vé chưa hợp lệ.');
      }

      const soDo = await laySoDoGheCuaXe(chuyen.xe_id);
      if (!soDo) {
        throw new AppError(503, 'CHUA_CO_SO_DO_GHE',
          'Chuyến chưa có sơ đồ ghế.');
      }

      const gheHopLe = new Set(
        soDo.viTri.map(x => x.maGhe)
      );

      if (ghe.some(x => !gheHopLe.has(x))) {
        throw new AppError(400, 'GHE_KHONG_TON_TAI',
          'Có ghế không thuộc sơ đồ xe.');
      }

      // Giải phóng các vé pending đã quá thời hạn.
      // Phải cập nhật VE trước để giải phóng unique index.
      await client.query(
        `UPDATE ve v
         SET trang_thai = 'expired'
         FROM dat_cho d
         WHERE v.dat_cho_id = d.id
           AND d.chuyen_id = $1
           AND d.trang_thai = 'pending'
           AND d.giu_den <= NOW()
           AND v.trang_thai = 'pending'`,
        [id]
      );

      await client.query(
        `UPDATE dat_cho
         SET trang_thai = 'expired'
         WHERE chuyen_id = $1
           AND trang_thai = 'pending'
           AND giu_den <= NOW()`,
        [id]
      );

      const { rows: daChiem } = await client.query(
        `SELECT ma_ghe FROM ve
         WHERE chuyen_id = $1
           AND ma_ghe = ANY($2::text[])
           AND trang_thai IN ('pending', 'paid', 'checked_in')`,
        [id, ghe]
      );

      if (daChiem.length > 0) {
        throw new AppError(409, 'GHE_DA_DUOC_GIU',
          'Một hoặc nhiều ghế đã được giữ hoặc bán.');
      }

      const maDatCho = crypto.randomBytes(4)
        .toString('hex').toUpperCase();

      const { rows: datChoRows } = await client.query(
        `INSERT INTO dat_cho
         (ma_dat_cho, chuyen_id, nguoi_dung_id,
          tong_tien, trang_thai, giu_den)
         VALUES
         ($1, $2, $3, $4, 'pending',
          NOW() + INTERVAL '10 minutes')
         RETURNING id, giu_den`,
        [maDatCho, id, userId, giaVe * ghe.length]
      );

      const datCho = datChoRows[0];

      for (const maGhe of ghe) {
        await client.query(
          `INSERT INTO ve
           (dat_cho_id, chuyen_id, ma_ghe, gia, trang_thai)
           VALUES ($1, $2, $3, $4, 'pending')`,
          [datCho.id, id, maGhe, giaVe]
        );
      }

      return {
        maDatCho,
        chuyenId: id,
        ghe,
        tongTien: giaVe * ghe.length,
        trangThai: 'pending',
        giuDen: datCho.giu_den,
        soPhutGiu: PHUT_GIU_GHE,
      };
    });
  } catch (err) {
    // PostgreSQL: unique_violation.
    // Bao gồm xung đột ghế và va chạm mã đặt chỗ.
    if (err.code === '23505') {
      throw new AppError(409, 'XUNG_DOT_DAT_CHO',
        'Có xung đột đặt chỗ. Vui lòng thử lại.');
    }
    throw err;
  }
}

module.exports = { layTrangThaiGhe, giuGhe };
