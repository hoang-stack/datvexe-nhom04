const db = require('../../db');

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

module.exports = { demVeTheoChuyen };
