// Module noi-dung (Phúc): câu SQL cho bảng của module này: tin_tuc, khuyen_mai, cau_hoi, chinh_sach.
// Luôn dùng tham số $1, $2; thao tác nhiều bảng dùng db.giaoDich(...).
// Cần dữ liệu bảng của người khác thì gọi hàm trong dung-chung.js của module đó.

const db = require('../../db');
const { dangKyThongBaoLoi } = require('../../lib/loi-csdl');

dangKyThongBaoLoi({
  tin_tuc_slug_key: 'Đường dẫn này đã có, vui lòng đổi tiêu đề',
  chinh_sach_slug_key: 'Đường dẫn chính sách này đã có, vui lòng đổi tiêu đề',
});

// ---------- Tin tức (Q08, K09) ----------

// anh: tên file trong uploads/, anhUrl: đường dẫn để hiện ảnh
const COT_TIN = `id, tieu_de AS "tieuDe", slug, tom_tat AS "tomTat", anh, '/uploads/' || anh AS "anhUrl",
  trang_thai AS "trangThai", ngay_dang AS "ngayDang"`;

function dieuKienTin({ q, trangThai }) {
  const dieuKien = [];
  const thamSo = [];
  if (q) {
    thamSo.push(q);
    dieuKien.push(`bo_dau(tieu_de) LIKE '%' || bo_dau($${thamSo.length}) || '%'`);
  }
  if (trangThai) {
    thamSo.push(trangThai);
    dieuKien.push(`trang_thai = $${thamSo.length}`);
  }
  return { where: dieuKien.length ? `WHERE ${dieuKien.join(' AND ')}` : '', thamSo };
}

async function demTin(loc) {
  const { where, thamSo } = dieuKienTin(loc);
  const { rows } = await db.query(`SELECT count(*) AS tong FROM tin_tuc ${where}`, thamSo);
  return rows[0].tong;
}

/** Danh sách quản trị: tin nháp lên đầu, rồi tin mới đăng trước */
async function danhSachTin(loc, { limit, offset }) {
  const { where, thamSo } = dieuKienTin(loc);
  const n = thamSo.length;
  const { rows } = await db.query(
    `SELECT ${COT_TIN} FROM tin_tuc ${where}
     ORDER BY ngay_dang DESC NULLS FIRST, id DESC LIMIT $${n + 1} OFFSET $${n + 2}`,
    [...thamSo, limit, offset],
  );
  return rows;
}

async function layTin(id) {
  const { rows } = await db.query(
    `SELECT ${COT_TIN}, noi_dung AS "noiDung" FROM tin_tuc WHERE id = $1`,
    [id],
  );
  return rows[0] ?? null;
}

async function themTin({ tieuDe, slug, tomTat, noiDung, anh, trangThai }) {
  const { rows } = await db.query(
    `INSERT INTO tin_tuc (tieu_de, slug, tom_tat, noi_dung, anh, trang_thai, ngay_dang)
     VALUES ($1, $2, $3, $4, $5, $6::text, CASE WHEN $6::text = 'da_dang' THEN now() END)
     RETURNING id`,
    [tieuDe, slug, tomTat, noiDung, anh, trangThai],
  );
  return rows[0].id;
}

/**
 * Sửa tin. Tin đang đăng thì giữ nguyên đường dẫn (link đã gửi đi vẫn mở được) và ngày đăng;
 * tin nháp thì đường dẫn đổi theo tiêu đề, bấm Đăng thì ngày đăng là lúc bấm.
 */
async function suaTin(id, { tieuDe, slug, tomTat, noiDung, anh, trangThai }) {
  const { rowCount } = await db.query(
    `UPDATE tin_tuc SET
       tieu_de = $2, tom_tat = $4, noi_dung = $5, anh = $6, trang_thai = $7::text,
       slug = CASE WHEN trang_thai = 'da_dang' THEN slug ELSE $3 END,
       ngay_dang = CASE WHEN $7::text = 'nhap' THEN NULL
                        WHEN trang_thai = 'da_dang' THEN ngay_dang ELSE now() END
     WHERE id = $1`,
    [id, tieuDe, slug, tomTat, noiDung, anh, trangThai],
  );
  return rowCount > 0;
}

/** Trả { tieuDe, anh } của tin vừa xóa, null nếu không có */
async function xoaTin(id) {
  const { rows } = await db.query(
    'DELETE FROM tin_tuc WHERE id = $1 RETURNING tieu_de AS "tieuDe", anh',
    [id],
  );
  return rows[0] ?? null;
}

// Khách chỉ xem được tin đã đăng (QT19)
const DA_DANG = `trang_thai = 'da_dang' AND ngay_dang <= now()`;

async function demTinDaDang() {
  const { rows } = await db.query(`SELECT count(*) AS tong FROM tin_tuc WHERE ${DA_DANG}`);
  return rows[0].tong;
}

async function danhSachTinDaDang({ limit, offset }) {
  const { rows } = await db.query(
    `SELECT ${COT_TIN} FROM tin_tuc WHERE ${DA_DANG}
     ORDER BY ngay_dang DESC, id DESC LIMIT $1 OFFSET $2`,
    [limit, offset],
  );
  return rows;
}

async function layTinDaDang(slug) {
  const { rows } = await db.query(
    `SELECT ${COT_TIN}, noi_dung AS "noiDung" FROM tin_tuc WHERE slug = $1 AND ${DA_DANG}`,
    [slug],
  );
  return rows[0] ?? null;
}

// ---------- Khuyến mãi (Q09) ----------

const COT_KHUYEN_MAI = `id, tieu_de AS "tieuDe", mo_ta AS "moTa", anh, '/uploads/' || anh AS "anhUrl",
  tu_ngay AS "tuNgay", den_ngay AS "denNgay", trang_thai AS "trangThai",
  CASE WHEN current_date < tu_ngay THEN 'sap_chay'
       WHEN current_date > den_ngay THEN 'het_han' ELSE 'dang_chay' END AS "thoiGian"`;

async function danhSachKhuyenMai(q) {
  const { rows } = await db.query(
    `SELECT ${COT_KHUYEN_MAI} FROM khuyen_mai
     WHERE bo_dau(tieu_de) LIKE '%' || bo_dau($1) || '%' ORDER BY thu_tu, id`,
    [q],
  );
  return rows;
}

async function layKhuyenMai(id) {
  const { rows } = await db.query(`SELECT ${COT_KHUYEN_MAI} FROM khuyen_mai WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

/** Khuyến mãi mới nằm cuối danh sách */
async function themKhuyenMai({ tieuDe, moTa, anh, tuNgay, denNgay, trangThai }) {
  await db.query(
    `INSERT INTO khuyen_mai (tieu_de, mo_ta, anh, tu_ngay, den_ngay, trang_thai, thu_tu)
     SELECT $1, $2, $3, $4, $5, $6, coalesce(max(thu_tu), 0) + 1 FROM khuyen_mai`,
    [tieuDe, moTa, anh, tuNgay, denNgay, trangThai],
  );
}

async function suaKhuyenMai(id, { tieuDe, moTa, anh, tuNgay, denNgay, trangThai }) {
  await db.query(
    `UPDATE khuyen_mai SET tieu_de = $2, mo_ta = $3, anh = $4, tu_ngay = $5, den_ngay = $6,
       trang_thai = $7 WHERE id = $1`,
    [id, tieuDe, moTa, anh, tuNgay, denNgay, trangThai],
  );
}

async function xoaKhuyenMai(id) {
  const { rows } = await db.query(
    'DELETE FROM khuyen_mai WHERE id = $1 RETURNING tieu_de AS "tieuDe", anh',
    [id],
  );
  return rows[0] ?? null;
}

/**
 * Đưa khuyến mãi lên hoặc xuống một bậc rồi đánh số lại 1, 2, 3... cho cả danh sách.
 * Khóa bảng trong giao dịch để hai người sắp cùng lúc không làm trùng số. Trả false nếu không có id.
 */
const doiThuTuKhuyenMai = (id, huong) =>
  db.giaoDich(async (client) => {
    await client.query('LOCK TABLE khuyen_mai IN SHARE ROW EXCLUSIVE MODE');
    const { rows } = await client.query('SELECT id FROM khuyen_mai ORDER BY thu_tu, id');
    const ds = rows.map((r) => r.id);
    const cu = ds.indexOf(id);
    if (cu === -1) return false;
    const moi = cu + (huong === 'len' ? -1 : 1);
    if (moi >= 0 && moi < ds.length) [ds[cu], ds[moi]] = [ds[moi], ds[cu]];
    await client.query(
      `UPDATE khuyen_mai k SET thu_tu = t.so
       FROM unnest($1::int[]) WITH ORDINALITY AS t (id, so) WHERE k.id = t.id`,
      [ds],
    );
    return true;
  });

// ---------- Câu hỏi thường gặp (Q10, S03) ----------

const COT_CAU_HOI = 'id, cau_hoi AS "cauHoi", tra_loi AS "traLoi", nhom';

/** Nhóm xếp theo lúc tạo, trong nhóm xếp theo thu_tu */
const THU_TU_CAU_HOI = 'min(id) OVER (PARTITION BY nhom), thu_tu, id';

/** Trả [{ nhom, cauHoi: [{ id, cauHoi, traLoi }] }] */
async function cauHoiTheoNhom() {
  const { rows } = await db.query(`SELECT ${COT_CAU_HOI} FROM cau_hoi ORDER BY ${THU_TU_CAU_HOI}`);
  const theoNhom = new Map();
  for (const c of rows) {
    if (!theoNhom.has(c.nhom)) theoNhom.set(c.nhom, []);
    theoNhom.get(c.nhom).push(c);
  }
  return [...theoNhom].map(([nhom, cauHoi]) => ({ nhom, cauHoi }));
}

async function layCauHoi(id) {
  const { rows } = await db.query(`SELECT ${COT_CAU_HOI} FROM cau_hoi WHERE id = $1`, [id]);
  return rows[0] ?? null;
}

/** Câu hỏi mới nằm cuối nhóm */
async function themCauHoi({ cauHoi, traLoi, nhom }) {
  await db.query(
    `INSERT INTO cau_hoi (cau_hoi, tra_loi, nhom, thu_tu)
     SELECT $1, $2, $3, coalesce(max(thu_tu), 0) + 1 FROM cau_hoi WHERE nhom = $3`,
    [cauHoi, traLoi, nhom],
  );
}

/** Đổi sang nhóm khác thì nằm cuối nhóm mới, cùng nhóm thì giữ thứ tự. Trả false nếu không có id. */
async function suaCauHoi(id, { cauHoi, traLoi, nhom }) {
  const { rowCount } = await db.query(
    `UPDATE cau_hoi SET cau_hoi = $2, tra_loi = $3, nhom = $4,
       thu_tu = CASE WHEN nhom = $4 THEN thu_tu
         ELSE (SELECT coalesce(max(thu_tu), 0) + 1 FROM cau_hoi WHERE nhom = $4) END
     WHERE id = $1`,
    [id, cauHoi, traLoi, nhom],
  );
  return rowCount > 0;
}

async function xoaCauHoi(id) {
  const { rows } = await db.query(
    'DELETE FROM cau_hoi WHERE id = $1 RETURNING cau_hoi AS "cauHoi"',
    [id],
  );
  return rows[0] ?? null;
}

/**
 * Lưu thứ tự: ids là mọi câu hỏi theo thứ tự trên màn hình; đánh số lại 1, 2, 3... trong từng nhóm.
 * Trả false (không đổi gì) nếu ids không đúng là các câu hỏi đang có, tức là có người vừa thêm hoặc xóa.
 */
const luuThuTuCauHoi = (ids) =>
  db.giaoDich(async (client) => {
    await client.query('LOCK TABLE cau_hoi IN SHARE ROW EXCLUSIVE MODE');
    const { rows } = await client.query('SELECT id FROM cau_hoi');
    const dangCo = new Set(rows.map((r) => r.id));
    const gui = new Set(ids);
    if (gui.size !== ids.length || gui.size !== dangCo.size || ids.some((id) => !dangCo.has(id)))
      return false;
    await client.query(
      `UPDATE cau_hoi c SET thu_tu = t.so
       FROM (SELECT x.id, row_number() OVER (PARTITION BY h.nhom ORDER BY x.vi_tri) AS so
             FROM unnest($1::int[]) WITH ORDINALITY AS x (id, vi_tri)
             JOIN cau_hoi h ON h.id = x.id) t
       WHERE c.id = t.id`,
      [ids],
    );
    return true;
  });

// ---------- Chính sách (Q10, S02) ----------

async function danhSachChinhSach() {
  const { rows } = await db.query('SELECT slug, tieu_de AS "tieuDe" FROM chinh_sach ORDER BY id');
  return rows;
}

async function themChinhSach({ slug, tieuDe, noiDung }) {
  await db.query('INSERT INTO chinh_sach (slug, tieu_de, noi_dung) VALUES ($1, $2, $3)', [
    slug,
    tieuDe,
    noiDung,
  ]);
}

async function suaChinhSach(slug, { tieuDe, noiDung }) {
  const { rowCount } = await db.query(
    'UPDATE chinh_sach SET tieu_de = $2, noi_dung = $3 WHERE slug = $1',
    [slug, tieuDe, noiDung],
  );
  return rowCount > 0;
}

async function xoaChinhSach(slug) {
  const { rows } = await db.query(
    'DELETE FROM chinh_sach WHERE slug = $1 RETURNING tieu_de AS "tieuDe"',
    [slug],
  );
  return rows[0] ?? null;
}

module.exports = {
  cauHoiTheoNhom,
  layCauHoi,
  themCauHoi,
  suaCauHoi,
  xoaCauHoi,
  luuThuTuCauHoi,
  danhSachChinhSach,
  themChinhSach,
  suaChinhSach,
  xoaChinhSach,
  danhSachKhuyenMai,
  layKhuyenMai,
  themKhuyenMai,
  suaKhuyenMai,
  xoaKhuyenMai,
  doiThuTuKhuyenMai,
  demTin,
  danhSachTin,
  layTin,
  themTin,
  suaTin,
  xoaTin,
  demTinDaDang,
  danhSachTinDaDang,
  layTinDaDang,
};
