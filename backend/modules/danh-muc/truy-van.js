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
  // Khóa ngoại của bảng nguoi_dung (Hoàng) trỏ về ben_xe: nhân viên được gán cho bến
  nguoi_dung_ben_xe_id_fkey: 'Bến đang có nhân viên được gán, không xóa được',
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

// Cách sắp xếp cho phép (API môn CSDL truyền sapXep); không truyền thì theo tỉnh rồi tên như Q02
const THU_TU_BEN_XE = {
  tinh: 'b.tinh_thanh, b.ten',
  ten: 'b.ten, b.tinh_thanh',
};

/** Một trang danh sách bến, kèm số điểm đón/trả và số tuyến đang dùng bến */
async function danhSachBenXe(loc, { limit, offset }) {
  const { where, thamSo } = dieuKienBenXe(loc);
  const thuTu = THU_TU_BEN_XE[loc.sapXep] ?? THU_TU_BEN_XE.tinh;
  const n = thamSo.length;
  const { rows } = await db.query(
    `SELECT ${COT_BEN_XE},
       (SELECT count(*) FROM diem_don_tra d WHERE d.ben_xe_id = b.id) AS "soDiem",
       (SELECT count(*) FROM tuyen t WHERE b.id IN (t.ben_di_id, t.ben_den_id)) AS "soTuyen"
     FROM ben_xe b ${where}
     ORDER BY ${thuTu}, b.id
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

/**
 * Chi tiết một bến cho API: thông tin bến, số tuyến đi, số tuyến đến và các điểm đón/trả tại bến.
 * Trả null nếu không có bến này.
 */
async function chiTietBenXe(id) {
  const {
    rows: [benXe],
  } = await db.query(
    `SELECT ${COT_BEN_XE},
       (SELECT count(*)::int FROM tuyen t WHERE t.ben_di_id = b.id) AS "soTuyenDi",
       (SELECT count(*)::int FROM tuyen t WHERE t.ben_den_id = b.id) AS "soTuyenDen"
     FROM ben_xe b WHERE b.id = $1`,
    [id],
  );
  if (!benXe) return null;
  const { rows: diem } = await db.query(
    `SELECT d.id, d.ten, d.dia_chi AS "diaChi", d.tinh_thanh AS "tinhThanh", d.loai
     FROM diem_don_tra d WHERE d.ben_xe_id = $1 ORDER BY d.id`,
    [id],
  );
  return { ...benXe, diemDonTra: diem };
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

// ---------- Tuyến và điểm dừng (Q03) ----------

dangKyThongBaoLoi({
  tuyen_ma_tuyen_key: 'Mã tuyến này đã có',
  tuyen_hai_ben_khac_nhau_check: 'Bến đi và bến đến phải khác nhau',
  tuyen_diem_dung_diem_key: 'Một điểm chỉ được dừng một lần trong tuyến',
  tuyen_diem_dung_thu_tu_key: 'Thứ tự điểm dừng bị trùng',
});

const COT_TUYEN = `t.id, t.ma_tuyen AS "maTuyen", t.ben_di_id AS "benDiId", t.ben_den_id AS "benDenId",
  di.ten AS "benDi", den.ten AS "benDen", t.quang_duong_km AS "quangDuongKm",
  t.thoi_gian_du_kien_phut AS "thoiGianDuKienPhut", t.gia_co_ban AS "giaCoBan", t.trang_thai AS "trangThai"`;
const TU_TUYEN = `FROM tuyen t JOIN ben_xe di ON di.id = t.ben_di_id JOIN ben_xe den ON den.id = t.ben_den_id`;

/** Lọc tuyến: q (mã tuyến hoặc tên bến, không dấu), trangThai */
function dieuKienTuyen({ q, trangThai }) {
  const dieuKien = [];
  const thamSo = [];
  if (q) {
    thamSo.push(q);
    const n = thamSo.length;
    dieuKien.push(
      `(bo_dau(t.ma_tuyen || ' ' || di.ten || ' ' || den.ten) LIKE '%' || bo_dau($${n}) || '%')`,
    );
  }
  if (trangThai) {
    thamSo.push(trangThai);
    dieuKien.push(`t.trang_thai = $${thamSo.length}`);
  }
  return { where: dieuKien.length ? `WHERE ${dieuKien.join(' AND ')}` : '', thamSo };
}

async function demTuyen(loc) {
  const { where, thamSo } = dieuKienTuyen(loc);
  const {
    rows: [{ tong }],
  } = await db.query(`SELECT count(*) AS tong ${TU_TUYEN} ${where}`, thamSo);
  return tong;
}

async function danhSachTuyen(loc, { limit, offset }) {
  const { where, thamSo } = dieuKienTuyen(loc);
  const n = thamSo.length;
  const { rows } = await db.query(
    `SELECT ${COT_TUYEN},
       (SELECT count(*) FROM tuyen_diem_dung tdd WHERE tdd.tuyen_id = t.id) AS "soDiemDung"
     ${TU_TUYEN} ${where}
     ORDER BY t.trang_thai, t.ma_tuyen
     LIMIT $${n + 1} OFFSET $${n + 2}`,
    [...thamSo, limit, offset],
  );
  return rows;
}

async function layTuyen(id) {
  const {
    rows: [tuyen],
  } = await db.query(`SELECT ${COT_TUYEN} ${TU_TUYEN} WHERE t.id = $1`, [id]);
  return tuyen ?? null;
}

/** Bến cho ô chọn bến đi, bến đến */
async function dsBenChon() {
  const { rows } = await db.query(
    `SELECT id AS "giaTri", ten || ' (' || tinh_thanh || ')' AS nhan FROM ben_xe ORDER BY tinh_thanh, ten`,
  );
  return rows;
}

/** Mọi điểm đón/trả, cho ô thêm điểm dừng */
async function dsDiemChon() {
  const { rows } = await db.query(
    `SELECT id, ten, tinh_thanh AS "tinhThanh", loai FROM diem_don_tra ORDER BY tinh_thanh, ten`,
  );
  return rows;
}

/**
 * Thêm tuyến, đồng thời tạo sẵn 2 điểm dừng mặc định: điểm đầu là điểm của bến đi (đón, phút 0),
 * điểm cuối là điểm của bến đến (trả, phút = thời gian dự kiến), nếu bến có điểm đón/trả.
 */
const themTuyen = ({ maTuyen, benDiId, benDenId, quangDuongKm, thoiGianDuKienPhut, giaCoBan }) =>
  db.giaoDich(async (client) => {
    const {
      rows: [{ id }],
    } = await client.query(
      `INSERT INTO tuyen (ma_tuyen, ben_di_id, ben_den_id, quang_duong_km, thoi_gian_du_kien_phut, gia_co_ban)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [maTuyen, benDiId, benDenId, quangDuongKm, thoiGianDuKienPhut, giaCoBan],
    );
    const diemDau = `(SELECT min(id) FROM diem_don_tra WHERE ben_xe_id = $2)`;
    const diemCuoi = `(SELECT min(id) FROM diem_don_tra WHERE ben_xe_id = $3)`;
    await client.query(
      `INSERT INTO tuyen_diem_dung (tuyen_id, diem_id, thu_tu, phut_tu_luc_di, loai)
       SELECT $1, d, thu_tu, phut, loai FROM (VALUES
         (${diemDau}, 1, 0, 'don'), (${diemCuoi}, 2, $4::int, 'tra')
       ) AS x (d, thu_tu, phut, loai)
       WHERE d IS NOT NULL`,
      [id, benDiId, benDenId, thoiGianDuKienPhut],
    );
    return id;
  });

async function suaTuyen(
  id,
  { maTuyen, benDiId, benDenId, quangDuongKm, thoiGianDuKienPhut, giaCoBan },
) {
  const { rowCount } = await db.query(
    `UPDATE tuyen SET ma_tuyen = $2, ben_di_id = $3, ben_den_id = $4, quang_duong_km = $5,
       thoi_gian_du_kien_phut = $6, gia_co_ban = $7
     WHERE id = $1`,
    [id, maTuyen, benDiId, benDenId, quangDuongKm, thoiGianDuKienPhut, giaCoBan],
  );
  return rowCount > 0;
}

/** Ngừng khai thác hoặc mở lại tuyến; trả { maTuyen, trangThai } mới, null nếu không có tuyến */
async function doiTrangThaiTuyen(id) {
  const { rows } = await db.query(
    `UPDATE tuyen SET trang_thai = CASE trang_thai WHEN 'hoat_dong' THEN 'ngung' ELSE 'hoat_dong' END
     WHERE id = $1 RETURNING ma_tuyen AS "maTuyen", trang_thai AS "trangThai"`,
    [id],
  );
  return rows[0] ?? null;
}

/** Thay toàn bộ điểm dừng của tuyến theo thứ tự mới (một giao dịch). Trả false nếu không có tuyến. */
const luuDiemDung = (tuyenId, diemDung) =>
  db.giaoDich(async (client) => {
    const { rowCount } = await client.query('SELECT 1 FROM tuyen WHERE id = $1 FOR UPDATE', [
      tuyenId,
    ]);
    if (!rowCount) return false;
    await client.query('DELETE FROM tuyen_diem_dung WHERE tuyen_id = $1', [tuyenId]);
    await client.query(
      `INSERT INTO tuyen_diem_dung (tuyen_id, diem_id, thu_tu, phut_tu_luc_di, loai)
       SELECT $1, x.diem_id, x.thu_tu, x.phut, x.loai
       FROM unnest($2::int[], $3::int[], $4::text[]) WITH ORDINALITY AS x (diem_id, phut, loai, thu_tu)`,
      [
        tuyenId,
        diemDung.map((d) => d.diemId),
        diemDung.map((d) => d.phutTuLucDi),
        diemDung.map((d) => d.loai),
      ],
    );
    return true;
  });

// ---------- Sơ đồ ghế (Q04) ----------

dangKyThongBaoLoi({
  so_do_ghe_ten_key: 'Đã có sơ đồ cùng tên',
  xe_so_do_ghe_fkey: 'Sơ đồ đang được xe sử dụng, không xóa được',
});

const COT_SO_DO = `s.id, s.ten, s.so_tang AS "soTang", s.so_hang AS "soHang", s.so_cot AS "soCot",
  s.tong_ghe AS "tongGhe"`;

async function danhSachSoDo() {
  const { rows } = await db.query(
    `SELECT ${COT_SO_DO}, (SELECT count(*) FROM xe WHERE xe.so_do_ghe_id = s.id) AS "soXe"
     FROM so_do_ghe s ORDER BY s.ten`,
  );
  return rows;
}

/** Sơ đồ kèm danh sách vị trí ghế (maGhe, tang, hang, cot, loaiGhe); null nếu không có */
async function laySoDo(id) {
  const {
    rows: [soDo],
  } = await db.query(`SELECT ${COT_SO_DO} FROM so_do_ghe s WHERE s.id = $1`, [id]);
  if (!soDo) return null;
  const { rows: viTri } = await db.query(
    `SELECT ma_ghe AS "maGhe", tang, hang, cot, loai_ghe AS "loaiGhe"
     FROM so_do_ghe_vi_tri WHERE so_do_id = $1 ORDER BY tang, hang, cot`,
    [id],
  );
  return { ...soDo, viTri };
}

/** Biển số các xe đang dùng sơ đồ (để cảnh báo trước khi sửa) */
async function xeDungSoDo(id) {
  const { rows } = await db.query(
    'SELECT id, bien_so AS "bienSo" FROM xe WHERE so_do_ghe_id = $1 ORDER BY bien_so',
    [id],
  );
  return rows;
}

/**
 * Thêm (id = null) hoặc sửa sơ đồ trong một giao dịch: lưu khung, xóa vị trí cũ, thêm vị trí mới,
 * cập nhật tong_ghe đúng bằng số vị trí. viTri đã có maGhe. Trả id, null nếu sửa sơ đồ không tồn tại.
 */
const luuSoDo = (id, { ten, soTang, soHang, soCot, viTri }) =>
  db.giaoDich(async (client) => {
    let soDoId = id;
    if (soDoId) {
      const { rowCount } = await client.query(
        'UPDATE so_do_ghe SET ten = $2, so_tang = $3, so_hang = $4, so_cot = $5 WHERE id = $1',
        [soDoId, ten, soTang, soHang, soCot],
      );
      if (!rowCount) return null;
      await client.query('DELETE FROM so_do_ghe_vi_tri WHERE so_do_id = $1', [soDoId]);
    } else {
      const { rows } = await client.query(
        'INSERT INTO so_do_ghe (ten, so_tang, so_hang, so_cot) VALUES ($1, $2, $3, $4) RETURNING id',
        [ten, soTang, soHang, soCot],
      );
      soDoId = rows[0].id;
    }
    await client.query(
      `INSERT INTO so_do_ghe_vi_tri (so_do_id, ma_ghe, tang, hang, cot, loai_ghe)
       SELECT $1, * FROM unnest($2::text[], $3::int[], $4::int[], $5::int[], $6::text[])`,
      [
        soDoId,
        viTri.map((v) => v.maGhe),
        viTri.map((v) => v.tang),
        viTri.map((v) => v.hang),
        viTri.map((v) => v.cot),
        viTri.map((v) => v.loaiGhe),
      ],
    );
    await client.query(
      `UPDATE so_do_ghe SET tong_ghe = (SELECT count(*) FROM so_do_ghe_vi_tri WHERE so_do_id = $1)
       WHERE id = $1`,
      [soDoId],
    );
    return soDoId;
  });

/** Xóa sơ đồ (vị trí ghế xóa theo); còn xe dùng thì lỗi khóa ngoại. Trả tên, null nếu không có. */
async function xoaSoDo(id) {
  const { rows } = await db.query('DELETE FROM so_do_ghe WHERE id = $1 RETURNING ten', [id]);
  return rows[0]?.ten ?? null;
}

// ---------- Xe (Q05) ----------

dangKyThongBaoLoi({ xe_bien_so_key: 'Biển số này đã có' });

const COT_XE = `x.id, x.bien_so AS "bienSo", x.loai_xe AS "loaiXe", x.tien_ich AS "tienIch",
  x.trang_thai AS "trangThai", x.so_do_ghe_id AS "soDoGheId", s.ten AS "soDo", s.tong_ghe AS "tongGhe"`;
const TU_XE = 'FROM xe x JOIN so_do_ghe s ON s.id = x.so_do_ghe_id';

function dieuKienXe({ q, trangThai }) {
  const dieuKien = [];
  const thamSo = [];
  if (q) {
    thamSo.push(q);
    dieuKien.push(
      `bo_dau(x.bien_so || ' ' || x.loai_xe) LIKE '%' || bo_dau($${thamSo.length}) || '%'`,
    );
  }
  if (trangThai) {
    thamSo.push(trangThai);
    dieuKien.push(`x.trang_thai = $${thamSo.length}`);
  }
  return { where: dieuKien.length ? `WHERE ${dieuKien.join(' AND ')}` : '', thamSo };
}

async function demXe(loc) {
  const { where, thamSo } = dieuKienXe(loc);
  const {
    rows: [{ tong }],
  } = await db.query(`SELECT count(*) AS tong ${TU_XE} ${where}`, thamSo);
  return tong;
}

async function danhSachXe(loc, { limit, offset }) {
  const { where, thamSo } = dieuKienXe(loc);
  const n = thamSo.length;
  const { rows } = await db.query(
    `SELECT ${COT_XE} ${TU_XE} ${where} ORDER BY x.bien_so LIMIT $${n + 1} OFFSET $${n + 2}`,
    [...thamSo, limit, offset],
  );
  return rows;
}

async function layXe(id) {
  const {
    rows: [xe],
  } = await db.query(`SELECT ${COT_XE} ${TU_XE} WHERE x.id = $1`, [id]);
  return xe ?? null;
}

/** Sơ đồ cho ô chọn của form xe */
async function dsSoDoChon() {
  const { rows } = await db.query(
    `SELECT id AS "giaTri", ten || ' (' || tong_ghe || ' ghế)' AS nhan FROM so_do_ghe ORDER BY ten`,
  );
  return rows;
}

async function themXe({ bienSo, loaiXe, soDoGheId, tienIch, trangThai }) {
  const {
    rows: [{ id }],
  } = await db.query(
    `INSERT INTO xe (bien_so, loai_xe, so_do_ghe_id, tien_ich, trang_thai)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [bienSo, loaiXe, soDoGheId, tienIch, trangThai],
  );
  return id;
}

async function suaXe(id, { bienSo, loaiXe, soDoGheId, tienIch, trangThai }) {
  const { rowCount } = await db.query(
    `UPDATE xe SET bien_so = $2, loai_xe = $3, so_do_ghe_id = $4, tien_ich = $5, trang_thai = $6
     WHERE id = $1`,
    [id, bienSo, loaiXe, soDoGheId, tienIch, trangThai],
  );
  return rowCount > 0;
}

async function datTrangThaiXe(id, trangThai) {
  const { rows } = await db.query(
    'UPDATE xe SET trang_thai = $2 WHERE id = $1 RETURNING bien_so AS "bienSo"',
    [id, trangThai],
  );
  return rows[0] ?? null;
}

module.exports = {
  demXe,
  danhSachXe,
  layXe,
  dsSoDoChon,
  themXe,
  suaXe,
  datTrangThaiXe,
  danhSachSoDo,
  laySoDo,
  xeDungSoDo,
  luuSoDo,
  xoaSoDo,
  demTuyen,
  danhSachTuyen,
  layTuyen,
  dsBenChon,
  dsDiemChon,
  themTuyen,
  suaTuyen,
  doiTrangThaiTuyen,
  luuDiemDung,
  danhSachDiem,
  themDiem,
  xoaDiem,
  demBenXe,
  danhSachBenXe,
  layBenXe,
  chiTietBenXe,
  dsTinhCoBen,
  themBenXe,
  suaBenXe,
  xoaBenXe,
};
