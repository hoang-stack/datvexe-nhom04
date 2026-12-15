// Module chuyen (Trúc Đào): câu SQL cho bảng của module này: chuyen, chuyen_diem_dung.
// Luôn dùng tham số $1, $2; thao tác nhiều bảng dùng db.giaoDich(...).
// Cần dữ liệu bảng của người khác (tuyến, xe, điểm đón/trả) thì gọi hàm trong dung-chung.js của module đó.

const db = require('../../db');
const { dangKyThongBaoLoi } = require('../../lib/loi-csdl');

dangKyThongBaoLoi({
  chuyen_xe_khong_chong_gio: 'Xe này đã có chuyến khác trùng giờ',
  chuyen_gio_check: 'Giờ đến phải sau giờ khởi hành',
  chuyen_gia_ve_check: 'Giá vé phải lớn hơn 0',
  chuyen_xe_bat_buoc_check: 'Chuyến đang bán phải có xe',
  chuyen_ly_do_huy_check: 'Vui lòng nhập lý do hủy chuyến',
  chuyen_tuyen_fkey: 'Tuyến không tồn tại',
  chuyen_xe_fkey: 'Xe không tồn tại',
  dat_cho_chuyen_id_fkey: 'Chuyến đã có đặt chỗ nên không xóa được',
});

const MUI_GIO_SQL = `'Asia/Ho_Chi_Minh'`;

// gioKhoiHanhNhap: giá trị ô datetime-local ('2026-11-25T07:30'), hiểu là giờ Việt Nam
const COT_CHUYEN = `c.id, c.tuyen_id AS "tuyenId", c.xe_id AS "xeId",
  c.gio_khoi_hanh AS "gioKhoiHanh", c.gio_den_du_kien AS "gioDenDuKien",
  c.gia_ve::integer AS "giaVe", c.trang_thai AS "trangThai", c.ly_do_huy AS "lyDoHuy",
  to_char(c.gio_khoi_hanh AT TIME ZONE ${MUI_GIO_SQL}, 'YYYY-MM-DD"T"HH24:MI') AS "gioKhoiHanhNhap"`;

/** Điều kiện lọc dùng chung cho đếm và lấy trang: tuyenId, tuyenIds, trangThai, ngay ('YYYY-MM-DD') */
function dieuKien({ tuyenId, tuyenIds, trangThai, ngay }) {
  const dk = [];
  const thamSo = [];
  if (tuyenId) {
    thamSo.push(tuyenId);
    dk.push(`c.tuyen_id = $${thamSo.length}`);
  }
  if (Array.isArray(tuyenIds)) {
    thamSo.push(tuyenIds);
    dk.push(`c.tuyen_id = ANY($${thamSo.length}::int[])`);
  }
  if (trangThai) {
    thamSo.push(trangThai);
    dk.push(`c.trang_thai = $${thamSo.length}`);
  }
  if (ngay) {
    thamSo.push(ngay);
    dk.push(`(c.gio_khoi_hanh AT TIME ZONE ${MUI_GIO_SQL})::date = $${thamSo.length}::date`);
  }
  return { where: dk.length ? `WHERE ${dk.join(' AND ')}` : '', thamSo };
}

/** Danh sách id tuyến đang xuất hiện trong bảng chuyen (kể cả tuyến đã ngừng) */
async function layCacTuyenIdDaCoChuyen() {
  const { rows } = await db.query('SELECT DISTINCT tuyen_id AS "tuyenId" FROM chuyen');
  return rows.map((r) => r.tuyenId);
}

async function demChuyen(loc) {
  const { where, thamSo } = dieuKien(loc);
  const {
    rows: [{ tong }],
  } = await db.query(`SELECT count(*) AS tong FROM chuyen c ${where}`, thamSo);
  return tong;
}

const SAP_XEP_SQL = {
  gio_moi: 'c.gio_khoi_hanh DESC, c.id DESC',
  gio_cu: 'c.gio_khoi_hanh ASC, c.id ASC',
  gia_tang: 'c.gia_ve ASC, c.gio_khoi_hanh DESC, c.id DESC',
  gia_giam: 'c.gia_ve DESC, c.gio_khoi_hanh DESC, c.id DESC',
};

/** Một trang danh sách chuyến, mặc định mới nhất lên đầu */
async function danhSachChuyen(loc, { limit, offset }) {
  const { where, thamSo } = dieuKien(loc);
  const n = thamSo.length;
  const sapXep = SAP_XEP_SQL[loc.sapXep] ?? SAP_XEP_SQL.gio_moi;
  const { rows } = await db.query(
    `SELECT ${COT_CHUYEN} FROM chuyen c ${where}
     ORDER BY ${sapXep} LIMIT $${n + 1} OFFSET $${n + 2}`,
    [...thamSo, limit, offset],
  );
  return rows;
}

async function layChuyenQuanTri(id) {
  const {
    rows: [chuyen],
  } = await db.query(`SELECT ${COT_CHUYEN} FROM chuyen c WHERE c.id = $1`, [id]);
  return chuyen ?? null;
}

/** Khóa dòng chuyến trong giao dịch để hai người không đổi trạng thái cùng lúc */
async function khoaChuyen(client, id) {
  const {
    rows: [chuyen],
  } = await client.query(`SELECT ${COT_CHUYEN} FROM chuyen c WHERE c.id = $1 FOR UPDATE`, [id]);
  return chuyen ?? null;
}

async function layDiemDungCuaChuyen(chuyenId) {
  const { rows } = await db.query(
    `SELECT id, diem_id AS "diemId", thu_tu AS "thuTu", gio_du_kien AS "gioDuKien", loai
     FROM chuyen_diem_dung WHERE chuyen_id = $1 ORDER BY thu_tu`,
    [chuyenId],
  );
  return rows;
}

/** Các chuyến active chưa tới giờ chạy của các tuyến cho trước trong một ngày (giờ Việt Nam) */
async function timChuyenTheoTuyenVaNgay(tuyenIds, ngay) {
  const ids = (tuyenIds ?? []).map(Number).filter(Number.isInteger);
  if (!ids.length || !ngay) return [];
  const { rows } = await db.query(
    `SELECT id, tuyen_id AS "tuyenId", xe_id AS "xeId", gio_khoi_hanh AS "gioKhoiHanh",
            gio_den_du_kien AS "gioDenDuKien", gia_ve::integer AS "giaVe",
            extract(hour FROM gio_khoi_hanh AT TIME ZONE ${MUI_GIO_SQL})::int AS "gio"
     FROM chuyen
     WHERE tuyen_id = ANY($1::int[]) AND trang_thai = 'active' AND gio_khoi_hanh > now()
       AND (gio_khoi_hanh AT TIME ZONE ${MUI_GIO_SQL})::date = $2::date`,
    [ids, ngay],
  );
  return rows;
}

/**
 * Các chuyến trong một ngày (giờ Việt Nam) của danh sách tuyến cho N01 soát vé.
 * Lấy active, departed, completed (loại draft và cancelled), sắp theo giờ khởi hành tăng dần.
 */
async function layChuyenTrongNgayTheoTuyen(tuyenIds, ngay) {
  const ids = (tuyenIds ?? []).map(Number).filter(Number.isInteger);
  if (!ids.length || !ngay) return [];
  const { rows } = await db.query(
    `SELECT ${COT_CHUYEN}
     FROM chuyen c
     WHERE c.tuyen_id = ANY($1::int[])
       AND c.trang_thai IN ('active', 'departed', 'completed')
       AND (c.gio_khoi_hanh AT TIME ZONE ${MUI_GIO_SQL})::date = $2::date
     ORDER BY c.gio_khoi_hanh ASC, c.id ASC`,
    [ids, ngay],
  );
  return rows;
}

/** Chép điểm dừng của tuyến vào chuyến: giờ dự kiến = giờ khởi hành + số phút từ lúc đi */
async function ghiDiemDung(client, chuyenId, diemDung) {
  await client.query('DELETE FROM chuyen_diem_dung WHERE chuyen_id = $1', [chuyenId]);
  if (!diemDung.length) return;
  await client.query(
    `INSERT INTO chuyen_diem_dung (chuyen_id, diem_id, thu_tu, gio_du_kien, loai)
     SELECT c.id, d.diem_id, d.thu_tu, c.gio_khoi_hanh + make_interval(mins => d.phut), d.loai
     FROM chuyen c,
          unnest($2::int[], $3::int[], $4::int[], $5::text[]) AS d (diem_id, thu_tu, phut, loai)
     WHERE c.id = $1`,
    [
      chuyenId,
      diemDung.map((d) => d.diemId),
      diemDung.map((d) => d.thuTu),
      diemDung.map((d) => d.phutTuLucDi),
      diemDung.map((d) => d.loai),
    ],
  );
}

/**
 * Tạo chuyến ở trạng thái draft cùng điểm dừng, trong một giao dịch.
 * @returns {Promise<number>} id chuyến mới
 */
function themChuyen({ tuyenId, xeId, gioKhoiHanhNhap, giaVe, thoiGianPhut, diemDung }) {
  return db.giaoDich(async (client) => {
    const {
      rows: [{ id }],
    } = await client.query(
      `WITH gio AS (SELECT ($4::timestamp AT TIME ZONE ${MUI_GIO_SQL}) AS di)
       INSERT INTO chuyen (tuyen_id, xe_id, gio_khoi_hanh, gio_den_du_kien, gia_ve, trang_thai)
       SELECT $1::int, $2::int, gio.di, gio.di + make_interval(mins => $3::int), $5::numeric, 'draft'
       FROM gio
       RETURNING id`,
      [tuyenId, xeId, thoiGianPhut, gioKhoiHanhNhap, giaVe],
    );
    await ghiDiemDung(client, id, diemDung);
    return id;
  });
}

/**
 * Sửa chuyến draft (xe, giờ, giá) và tính lại giờ đến, giờ ở điểm dừng.
 * @returns {Promise<boolean>} false nếu chuyến không còn là draft
 */
function suaChuyenNhap(id, { xeId, gioKhoiHanhNhap, giaVe, thoiGianPhut, diemDung }) {
  return db.giaoDich(async (client) => {
    const { rowCount } = await client.query(
      `WITH gio AS (SELECT ($4::timestamp AT TIME ZONE ${MUI_GIO_SQL}) AS di)
       UPDATE chuyen SET xe_id = $2::int, gio_khoi_hanh = gio.di,
              gio_den_du_kien = gio.di + make_interval(mins => $3::int), gia_ve = $5::numeric
       FROM gio WHERE chuyen.id = $1 AND chuyen.trang_thai = 'draft'`,
      [id, xeId, thoiGianPhut, gioKhoiHanhNhap, giaVe],
    );
    if (!rowCount) return false;
    await ghiDiemDung(client, id, diemDung);
    return true;
  });
}

/**
 * Xóa chuyến ở trạng thái draft (điểm dừng tự xóa theo ON DELETE CASCADE).
 * Khóa dòng bằng FOR UPDATE để tránh tranh chấp với mở bán/sửa cùng lúc.
 * @returns {Promise<'DA_XOA' | 'KHONG_TIM_THAY' | 'KHONG_PHAI_NHAP'>}
 */
function xoaChuyenNhap(id) {
  return db.giaoDich(async (client) => {
    const chuyen = await khoaChuyen(client, id);
    if (!chuyen) return 'KHONG_TIM_THAY';
    if (chuyen.trangThai !== 'draft') return 'KHONG_PHAI_NHAP';
    await client.query('DELETE FROM chuyen WHERE id = $1', [id]);
    return 'DA_XOA';
  });
}

/** Chép lại điểm dừng mặc định của tuyến vào chuyến draft (xóa điểm dừng đang có) */
function datLaiDiemDung(id, diemDung) {
  return db.giaoDich(async (client) => {
    const chuyen = await khoaChuyen(client, id);
    if (!chuyen || chuyen.trangThai !== 'draft') return false;
    await ghiDiemDung(client, id, diemDung);
    return true;
  });
}

/** Mở bán: draft -> active. Cần đã có xe và giờ khởi hành chưa qua. */
async function moBan(id) {
  const { rowCount } = await db.query(
    `UPDATE chuyen SET trang_thai = 'active'
     WHERE id = $1 AND trang_thai = 'draft' AND xe_id IS NOT NULL AND gio_khoi_hanh > now()`,
    [id],
  );
  return rowCount === 1;
}

/** Đánh dấu đã đến nơi: departed -> completed */
async function danhDauDenNoi(id) {
  const { rowCount } = await db.query(
    `UPDATE chuyen SET trang_thai = 'completed' WHERE id = $1 AND trang_thai = 'departed'`,
    [id],
  );
  return rowCount === 1;
}

/**
 * Lập lịch hàng loạt chuyến draft (chưa gán xe), tự bỏ giờ đã qua và chuyến trùng tuyến+giờ.
 * @returns {Promise<number[]>} danh sách id chuyến mới tạo
 */
function themChuyenHangLoat({ tuyenId, tuNgay, denNgay, thoiGianPhut, giaVe, cacGio, diemDung }) {
  return db.giaoDich(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO chuyen (tuyen_id, gio_khoi_hanh, gio_den_du_kien, gia_ve)
       SELECT $1::int, g.gio, g.gio + make_interval(mins => $4::int), $5::numeric
       FROM generate_series($2::date, $3::date, interval '1 day') AS d,
            unnest($6::time[]) AS t,
            LATERAL (SELECT (d::date + t) AT TIME ZONE ${MUI_GIO_SQL} AS gio) AS g
       WHERE g.gio > now()
         AND NOT EXISTS (
           SELECT 1 FROM chuyen c
           WHERE c.tuyen_id = $1 AND c.gio_khoi_hanh = g.gio AND c.trang_thai <> 'cancelled'
         )
       RETURNING id`,
      [tuyenId, tuNgay, denNgay, thoiGianPhut, giaVe, cacGio],
    );
    const ids = rows.map((r) => r.id);
    for (const id of ids) {
      await ghiDiemDung(client, id, diemDung);
    }
    return ids;
  });
}

/** Đổi trạng thái sang cancelled trong giao dịch của người gọi (client) */
async function datDaHuy(client, id, lyDo) {
  await client.query(`UPDATE chuyen SET trang_thai = 'cancelled', ly_do_huy = $2 WHERE id = $1`, [
    id,
    lyDo,
  ]);
}

/** Id các xe (trong xeIds) đang có chuyến active chưa tới giờ chạy */
async function xeCoChuyenDangBan(xeIds) {
  const ids = (xeIds ?? []).map(Number).filter(Number.isInteger);
  if (!ids.length) return [];
  const { rows } = await db.query(
    `SELECT DISTINCT xe_id AS "xeId" FROM chuyen
     WHERE xe_id = ANY($1::int[]) AND trang_thai = 'active' AND gio_khoi_hanh > now()`,
    [ids],
  );
  return rows.map((r) => r.xeId);
}

/** Chuyến active đã tới giờ khởi hành thì chuyển sang departed. Trả số chuyến vừa đổi. */
async function danhDauDaKhoiHanh() {
  const { rowCount } = await db.query(
    "UPDATE chuyen SET trang_thai = 'departed' WHERE trang_thai = 'active' AND gio_khoi_hanh <= now()",
  );
  return rowCount;
}

/** Ngày gần nhất (so với `ngay`) còn chuyến active chưa tới giờ chạy của các tuyến cho trước */
async function timNgayGanNhatTheoTuyen(tuyenIds, ngay) {
  const ids = (tuyenIds ?? []).map(Number).filter(Number.isInteger);
  if (!ids.length || !ngay) return null;
  const {
    rows: [dong],
  } = await db.query(
    `SELECT to_char((gio_khoi_hanh AT TIME ZONE ${MUI_GIO_SQL})::date, 'YYYY-MM-DD') AS ngay
     FROM chuyen
     WHERE tuyen_id = ANY($1::int[]) AND trang_thai = 'active' AND gio_khoi_hanh > now()
     GROUP BY (gio_khoi_hanh AT TIME ZONE ${MUI_GIO_SQL})::date
     ORDER BY abs((gio_khoi_hanh AT TIME ZONE ${MUI_GIO_SQL})::date - $2::date), 1
     LIMIT 1`,
    [ids, ngay],
  );
  return dong?.ngay ?? null;
}

module.exports = {
  demChuyen,
  danhSachChuyen,
  layCacTuyenIdDaCoChuyen,
  layChuyenQuanTri,
  khoaChuyen,
  layDiemDungCuaChuyen,
  timChuyenTheoTuyenVaNgay,
  layChuyenTrongNgayTheoTuyen,
  timNgayGanNhatTheoTuyen,
  themChuyen,
  themChuyenHangLoat,
  suaChuyenNhap,
  xoaChuyenNhap,
  datLaiDiemDung,
  moBan,
  danhDauDenNoi,
  datDaHuy,
  xeCoChuyenDangBan,
  danhDauDaKhoiHanh,
};
