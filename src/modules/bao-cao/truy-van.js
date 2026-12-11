// Module bao-cao (Trúc Đào): câu SQL đọc các view bc_doanh_thu, bc_lap_day và bảng chuyen cho Q01, Q12.
// Luôn dùng tham số $1, $2; cần dữ liệu bảng của người khác thì gọi hàm trong dung-chung.js của module đó.

const db = require('../../db');

const MUI_GIO_SQL = `'Asia/Ho_Chi_Minh'`;

/** Q01: 4 ô số liệu hôm nay (giờ Việt Nam). lapDay là null nếu hôm nay chưa có chuyến đã chạy. */
async function soLieuHomNay() {
  const {
    rows: [dong],
  } = await db.query(
    `SELECT
       (SELECT coalesce(sum(so_ve), 0) FROM bc_doanh_thu WHERE ngay = h.ngay) AS "veBan",
       (SELECT coalesce(sum(doanh_thu), 0) FROM bc_doanh_thu WHERE ngay = h.ngay) AS "doanhThu",
       (SELECT count(*) FROM chuyen WHERE trang_thai IN ('active', 'departed', 'completed')
         AND (gio_khoi_hanh AT TIME ZONE ${MUI_GIO_SQL})::date = h.ngay) AS "soChuyen",
       (SELECT round(100.0 * sum(so_ve) / nullif(sum(tong_ghe), 0), 1)
         FROM bc_lap_day WHERE ngay = h.ngay) AS "lapDay"
     FROM (SELECT (now() AT TIME ZONE ${MUI_GIO_SQL})::date AS ngay) h`,
  );
  return {
    veBan: Number(dong?.veBan ?? 0),
    doanhThu: Number(dong?.doanhThu ?? 0),
    soChuyen: Number(dong?.soChuyen ?? 0),
    lapDay: dong?.lapDay === null || dong?.lapDay === undefined ? null : Number(dong.lapDay),
  };
}

/** Q01: Doanh thu 7 ngày gần nhất (kể cả ngày không bán được = 0) */
async function doanhThu7Ngay() {
  const { rows } = await db.query(
    `SELECT to_char(g.ngay::date, 'YYYY-MM-DD') AS ngay,
            coalesce(sum(b.doanh_thu), 0) AS "doanhThu"
     FROM generate_series((now() AT TIME ZONE ${MUI_GIO_SQL})::date - 6,
                          (now() AT TIME ZONE ${MUI_GIO_SQL})::date, interval '1 day') AS g (ngay)
     LEFT JOIN bc_doanh_thu b ON b.ngay = g.ngay::date
     GROUP BY g.ngay ORDER BY g.ngay`,
  );
  return rows.map((r) => ({ ngay: r.ngay, doanhThu: Number(r.doanhThu) }));
}

/** Q01: Danh sách chuyến đang mở bán sắp khởi hành */
async function chuyenSapChay(gioiHan = 6) {
  const { rows } = await db.query(
    `SELECT id, tuyen_id AS "tuyenId", xe_id AS "xeId",
            gio_khoi_hanh AS "gioKhoiHanh", gia_ve::integer AS "giaVe",
            trang_thai AS "trangThai"
     FROM chuyen
     WHERE trang_thai = 'active' AND gio_khoi_hanh > now()
     ORDER BY gio_khoi_hanh ASC
     LIMIT $1`,
    [gioiHan],
  );
  return rows;
}

/**
 * Q12: Báo cáo doanh thu, số vé và tỉ lệ lấp đầy theo kỳ ('day' | 'week' | 'month').
 * @param {{ ky: 'day'|'week'|'month', tuNgay: string, denNgay: string, tuyenId: number|null }} params
 */
async function baoCaoTheoKy({ ky, tuNgay, denNgay, tuyenId }) {
  const { rows } = await db.query(
    `WITH dt AS (
       SELECT date_trunc($1, ngay)::date AS ky, sum(doanh_thu) AS doanh_thu, sum(so_ve) AS so_ve
       FROM bc_doanh_thu
       WHERE ngay BETWEEN $2::date AND $3::date AND ($4::int IS NULL OR tuyen_id = $4)
       GROUP BY 1
     ), ld AS (
       SELECT date_trunc($1, ngay)::date AS ky, sum(so_ve) AS ve, sum(tong_ghe) AS ghe
       FROM bc_lap_day
       WHERE ngay BETWEEN $2::date AND $3::date AND ($4::int IS NULL OR tuyen_id = $4)
       GROUP BY 1
     )
     SELECT to_char(coalesce(dt.ky, ld.ky), 'YYYY-MM-DD') AS ky,
            coalesce(dt.doanh_thu, 0) AS "doanhThu",
            coalesce(dt.so_ve, 0) AS "soVe",
            round(100.0 * ld.ve / nullif(ld.ghe, 0), 1) AS "lapDay"
     FROM dt FULL JOIN ld ON ld.ky = dt.ky
     ORDER BY 1`,
    [ky, tuNgay, denNgay, tuyenId ?? null],
  );
  return rows.map((r) => ({
    ky: r.ky,
    doanhThu: Number(r.doanhThu),
    soVe: Number(r.soVe),
    lapDay: r.lapDay === null || r.lapDay === undefined ? null : Number(r.lapDay),
  }));
}

/** API LTCSDL: Doanh thu và số vé bán theo từng tuyến trong khoảng ngày [tuNgay, denNgay] */
async function doanhThuTheoTuyen({ tuNgay, denNgay }) {
  const { rows } = await db.query(
    `SELECT tuyen_id AS "tuyenId",
            coalesce(sum(doanh_thu), 0) AS "doanhThu",
            coalesce(sum(so_ve), 0) AS "soVe",
            count(*)::int AS "soGiaoDich"
     FROM bc_doanh_thu
     WHERE ngay BETWEEN $1::date AND $2::date
     GROUP BY tuyen_id
     ORDER BY sum(doanh_thu) DESC, tuyen_id ASC`,
    [tuNgay, denNgay],
  );
  return rows.map((r) => ({
    tuyenId: r.tuyenId,
    doanhThu: Number(r.doanhThu),
    soVe: Number(r.soVe),
    soGiaoDich: Number(r.soGiaoDich),
  }));
}

/** API LTCSDL: Số vé bán và doanh thu theo từng ngày (kể cả ngày không bán được = 0) */
async function veBanTheoNgay({ tuNgay, denNgay, tuyenId = null }) {
  const { rows } = await db.query(
    `SELECT to_char(g.ngay::date, 'YYYY-MM-DD') AS ngay,
            coalesce(sum(b.so_ve), 0) AS "soVe",
            coalesce(sum(b.doanh_thu), 0) AS "doanhThu",
            count(b.tuyen_id)::int AS "soGiaoDich"
     FROM generate_series($1::date, $2::date, interval '1 day') AS g (ngay)
     LEFT JOIN bc_doanh_thu b
       ON b.ngay = g.ngay::date
      AND ($3::int IS NULL OR b.tuyen_id = $3)
     GROUP BY g.ngay
     ORDER BY g.ngay ASC`,
    [tuNgay, denNgay, tuyenId ?? null],
  );
  return rows.map((r) => ({
    ngay: r.ngay,
    soVe: Number(r.soVe),
    doanhThu: Number(r.doanhThu),
    soGiaoDich: Number(r.soGiaoDich),
  }));
}

/** API LTCSDL: Tỷ lệ lấp đầy theo từng tuyến từ các chuyến đã chạy (bc_lap_day) */
async function lapDayTheoTuyen({ tuNgay, denNgay }) {
  const { rows } = await db.query(
    `SELECT tuyen_id AS "tuyenId",
            count(*)::int AS "soChuyen",
            coalesce(sum(so_ve), 0) AS "soVe",
            coalesce(sum(tong_ghe), 0) AS "tongGhe",
            round(100.0 * sum(so_ve) / nullif(sum(tong_ghe), 0), 1) AS "tyLeLapDay"
     FROM bc_lap_day
     WHERE ngay BETWEEN $1::date AND $2::date
     GROUP BY tuyen_id
     ORDER BY round(100.0 * sum(so_ve) / nullif(sum(tong_ghe), 0), 1) DESC NULLS LAST, tuyen_id ASC`,
    [tuNgay, denNgay],
  );
  return rows.map((r) => ({
    tuyenId: r.tuyenId,
    soChuyen: Number(r.soChuyen),
    soVe: Number(r.soVe),
    tongGhe: Number(r.tongGhe),
    tyLeLapDay: r.tyLeLapDay === null || r.tyLeLapDay === undefined ? null : Number(r.tyLeLapDay),
  }));
}

module.exports = {
  soLieuHomNay,
  doanhThu7Ngay,
  chuyenSapChay,
  baoCaoTheoKy,
  doanhThuTheoTuyen,
  veBanTheoNgay,
  lapDayTheoTuyen,
};
