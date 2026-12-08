const db = require('../../db');
const AppError = require('../../lib/AppError');

// Vé đã soát vẫn là vé đã bán; không tính vé đang giữ, hết hạn hoặc đã hủy.
async function demVeTheoChuyen(chuyenIds) {
  if (!chuyenIds.length) return new Map();
  const { rows } = await db.query(
    `SELECT chuyen_id AS "chuyenId",
            COUNT(*) FILTER (WHERE trang_thai IN ('paid', 'checked_in'))::int AS "daBan",
            COUNT(*) FILTER (WHERE trang_thai = 'checked_in')::int AS "daSoat"
     FROM ve
     WHERE chuyen_id = ANY($1::int[])
     GROUP BY chuyen_id`,
    [chuyenIds],
  );
  return new Map(rows.map((r) => [r.chuyenId, { daBan: r.daBan, daSoat: r.daSoat }]));
}

async function layHanhKhach(chuyenId) {
  const { rows } = await db.query(
    `SELECT v.id, v.ma_ghe AS "maGhe", v.trang_thai AS "trangThai",
            v.checkin_luc AS "checkinLuc", d.ho_ten AS "hoTen", d.ma_dat_cho AS "maDatCho"
     FROM ve v JOIN dat_cho d ON d.id = v.dat_cho_id
     WHERE v.chuyen_id = $1 AND v.trang_thai IN ('paid', 'checked_in')
       AND d.trang_thai IN ('paid', 'checked_in') ORDER BY v.ma_ghe, v.id`, [chuyenId],
  );
  return rows;
}

// Bên gọi đã khóa chuyến trước, cùng thứ tự khóa với hủy và thanh toán.
async function ghiNhanSoatVe(client, chuyenId, veId, nguoiDungId) {
  const { rows: [ve] } = await client.query(
    `SELECT v.id, v.dat_cho_id AS "datChoId", v.trang_thai AS "trangThai",
            d.trang_thai AS "trangThaiDon"
     FROM ve v JOIN dat_cho d ON d.id = v.dat_cho_id
     WHERE v.id = $1 AND v.chuyen_id = $2 FOR UPDATE OF d, v`, [veId, chuyenId],
  );
  if (!ve) throw new AppError(404, 'KHONG_TIM_THAY_VE', 'Không tìm thấy vé của chuyến này.');
  if (ve.trangThai === 'checked_in') throw new AppError(409, 'VE_DA_SOAT', 'Vé đã được soát.');
  if (ve.trangThai !== 'paid' || ve.trangThaiDon !== 'paid') {
    throw new AppError(409, 'VE_KHONG_HOP_LE', 'Vé không còn hợp lệ hoặc chưa thanh toán.');
  }
  await client.query(
    `UPDATE ve SET trang_thai = 'checked_in', checkin_luc = now(), checkin_boi = $2
     WHERE id = $1`, [veId, nguoiDungId],
  );
  // Tạm chọn: chỉ đánh dấu cả đơn khi tất cả vé trong đơn đã soát.
  await client.query(
    `UPDATE dat_cho SET trang_thai = 'checked_in' WHERE id = $1 AND trang_thai = 'paid'
     AND NOT EXISTS (SELECT 1 FROM ve WHERE dat_cho_id = $1 AND trang_thai <> 'checked_in')`,
    [ve.datChoId],
  );
}

module.exports = { demVeTheoChuyen, layHanhKhach, ghiNhanSoatVe };
