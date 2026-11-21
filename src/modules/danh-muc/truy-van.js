// Module danh-muc (Phúc): câu SQL cho bảng của module này: ben_xe, diem_don_tra, tuyen, tuyen_diem_dung, so_do_ghe, so_do_ghe_vi_tri, xe.
// Luôn dùng tham số $1, $2; thao tác nhiều bảng dùng db.giaoDich(...).
// Cần dữ liệu bảng của người khác thì gọi hàm trong dung-chung.js của module đó.

const db = require('../../db');
const { dangKyThongBaoLoi } = require('../../lib/loi-csdl');

dangKyThongBaoLoi({
  ben_xe_ten_tinh_key: 'Tỉnh/thành này đã có bến cùng tên',
  ben_xe_so_dien_thoai_check: 'Số điện thoại gồm 10 số và bắt đầu bằng 0',
  diem_don_tra_ten_tinh_key: 'Tỉnh/thành này đã có điểm đón/trả cùng tên',
  diem_don_tra_ben_xe_fkey: 'Bến còn điểm đón/trả, không xóa được',
  tuyen_ben_di_fkey: 'Bến đang là bến đi của một tuyến, không xóa được',
  tuyen_ben_den_fkey: 'Bến đang là bến đến của một tuyến, không xóa được',
  tuyen_diem_dung_diem_fkey: 'Điểm đón/trả đang nằm trong một tuyến, không xóa được',
});

// ---------- Bến xe (Q02) ----------

const COT_BEN_XE = `b.id, b.ten, b.tinh_thanh AS "tinhThanh", b.dia_chi AS "diaChi",
  b.so_dien_thoai AS "soDienThoai", b.cap_nhat_luc AS "capNhatLuc"`;

/** Điều kiện lọc dùng chung cho đếm và lấy trang: q (tên, không dấu), tinh (đúng tên tỉnh) */
function dieuKienBenXe({ q, tinh }) {
  const dieuKien = [];
  const thamSo = [];
  if (q) {
    thamSo.push(q);
    dieuKien.push(`bo_dau(b.ten) LIKE '%' || bo_dau($${thamSo.length}) || '%'`);
  }
  if (tinh) {
    thamSo.push(tinh);
    dieuKien.push(`b.tinh_thanh = $${thamSo.length}`);
  }
  return { where: dieuKien.length ? `WHERE ${dieuKien.join(' AND ')}` : '', thamSo };
}

async function demBenXe(loc) {
  const { where, thamSo } = dieuKienBenXe(loc);
  const {
    rows: [{ tong }],
  } = await db.query(`SELECT count(*) AS tong FROM ben_xe b ${where}`, thamSo);
  return tong;
}

/** Một trang danh sách bến, kèm số điểm đón/trả và số tuyến đang dùng bến */
async function danhSachBenXe(loc, { limit, offset }) {
  const { where, thamSo } = dieuKienBenXe(loc);
  const n = thamSo.length;
  const { rows } = await db.query(
    `SELECT ${COT_BEN_XE},
       (SELECT count(*) FROM diem_don_tra d WHERE d.ben_xe_id = b.id) AS "soDiem",
       (SELECT count(*) FROM tuyen t WHERE b.id IN (t.ben_di_id, t.ben_den_id)) AS "soTuyen"
     FROM ben_xe b ${where}
     ORDER BY b.tinh_thanh, b.ten
     LIMIT $${n + 1} OFFSET $${n + 2}`,
    [...thamSo, limit, offset],
  );
  return rows;
}

async function layBenXe(id) {
  const {
    rows: [benXe],
  } = await db.query(`SELECT ${COT_BEN_XE} FROM ben_xe b WHERE b.id = $1`, [id]);
  return benXe ?? null;
}

/** Danh sách tỉnh/thành đang có bến, cho ô lọc */
async function dsTinhCoBen() {
  const { rows } = await db.query('SELECT DISTINCT tinh_thanh AS ten FROM ben_xe ORDER BY 1');
  return rows.map((r) => r.ten);
}

/**
 * Thêm bến và tạo luôn một điểm đón/trả trùng tên tại bến (cùng một giao dịch),
 * để bến mới dùng được ngay khi xếp điểm dừng cho tuyến.
 */
const themBenXe = ({ ten, tinhThanh, diaChi, soDienThoai }) =>
  db.giaoDich(async (client) => {
    const {
      rows: [{ id }],
    } = await client.query(
      `INSERT INTO ben_xe (ten, tinh_thanh, dia_chi, so_dien_thoai)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [ten, tinhThanh, diaChi, soDienThoai],
    );
    await client.query(
      `INSERT INTO diem_don_tra (ten, dia_chi, tinh_thanh, ben_xe_id, loai)
       VALUES ($1, $2, $3, $4, 'ca_hai')`,
      [ten, diaChi, tinhThanh, id],
    );
    return id;
  });

/** Sửa bến; trả false nếu không có bến này */
async function suaBenXe(id, { ten, tinhThanh, diaChi, soDienThoai }) {
  const { rowCount } = await db.query(
    `UPDATE ben_xe SET ten = $2, tinh_thanh = $3, dia_chi = $4, so_dien_thoai = $5
     WHERE id = $1`,
    [id, ten, tinhThanh, diaChi, soDienThoai],
  );
  return rowCount > 0;
}

/**
 * Xóa bến cùng các điểm đón/trả gắn với bến (một giao dịch).
 * Bến đang có tuyến, hoặc điểm của bến đang nằm trong tuyến, thì lỗi khóa ngoại và không xóa gì.
 * Trả tên bến đã xóa, null nếu không có bến này.
 */
const xoaBenXe = (id) =>
  db.giaoDich(async (client) => {
    await client.query('DELETE FROM diem_don_tra WHERE ben_xe_id = $1', [id]);
    const { rows } = await client.query('DELETE FROM ben_xe WHERE id = $1 RETURNING ten', [id]);
    return rows[0]?.ten ?? null;
  });

// ---------- Điểm đón/trả (Q02) ----------

const COT_DIEM = `d.id, d.ten, d.dia_chi AS "diaChi", d.tinh_thanh AS "tinhThanh",
  d.ben_xe_id AS "benXeId", d.loai,
  (SELECT count(*) FROM tuyen_diem_dung tdd WHERE tdd.diem_id = d.id) AS "soTuyen"`;

/** Điểm của một bến; benXeId = null thì lấy các điểm dọc đường (không thuộc bến nào) */
async function danhSachDiem(benXeId) {
  const { rows } = await db.query(
    `SELECT ${COT_DIEM} FROM diem_don_tra d
     WHERE d.ben_xe_id IS NOT DISTINCT FROM $1
     ORDER BY d.tinh_thanh, d.ten`,
    [benXeId],
  );
  return rows;
}

async function themDiem({ ten, diaChi, tinhThanh, benXeId, loai }) {
  const {
    rows: [{ id }],
  } = await db.query(
    `INSERT INTO diem_don_tra (ten, dia_chi, tinh_thanh, ben_xe_id, loai)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [ten, diaChi, tinhThanh, benXeId, loai],
  );
  const {
    rows: [diem],
  } = await db.query(`SELECT ${COT_DIEM} FROM diem_don_tra d WHERE d.id = $1`, [id]);
  return diem;
}

/** Xóa điểm; điểm đang nằm trong tuyến thì lỗi khóa ngoại. Trả tên điểm, null nếu không có. */
async function xoaDiem(id) {
  const { rows } = await db.query('DELETE FROM diem_don_tra WHERE id = $1 RETURNING ten', [id]);
  return rows[0]?.ten ?? null;
}

module.exports = {
  danhSachDiem,
  themDiem,
  xoaDiem,
  demBenXe,
  danhSachBenXe,
  layBenXe,
  dsTinhCoBen,
  themBenXe,
  suaBenXe,
  xoaBenXe,
};
