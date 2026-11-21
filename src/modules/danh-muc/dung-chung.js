// Module danh-muc (Phúc): hàm cung cấp cho module khác.
// GIỮ NGUYÊN tên hàm, tham số và định dạng trả về. Muốn đổi thì nhắn group và chờ người dùng hàm đồng ý.

const db = require('../../db');

/**
 * @typedef {object} ViTriGhe
 * @property {string} maGhe     'A01' (tầng dưới A, tầng trên B)
 * @property {number} tang      1 | 2
 * @property {number} hang      bắt đầu từ 1
 * @property {number} cot       bắt đầu từ 1
 * @property {string} loaiGhe   'ghe_ngoi' | 'giuong_nam'
 */

/**
 * Sơ đồ ghế của xe, dùng để vẽ K04 Chọn ghế (Thịnh).
 * @param {number} xeId
 * @returns {Promise<{soDoId:number, ten:string, soTang:number, soHang:number, soCot:number,
 *   tongGhe:number, viTri:ViTriGhe[]} | null>} null nếu xe không tồn tại
 */
async function laySoDoGheCuaXe(xeId) {
  if (!Number.isInteger(Number(xeId)) || Number(xeId) <= 0) return null;
  const {
    rows: [soDo],
  } = await db.query(
    `SELECT s.id AS "soDoId", s.ten, s.so_tang AS "soTang", s.so_hang AS "soHang",
            s.so_cot AS "soCot", s.tong_ghe AS "tongGhe"
     FROM xe JOIN so_do_ghe s ON s.id = xe.so_do_ghe_id
     WHERE xe.id = $1`,
    [xeId],
  );
  if (!soDo) return null;
  const { rows: viTri } = await db.query(
    `SELECT ma_ghe AS "maGhe", tang, hang, cot, loai_ghe AS "loaiGhe"
     FROM so_do_ghe_vi_tri WHERE so_do_id = $1
     ORDER BY tang, hang, cot`,
    [soDo.soDoId],
  );
  return { ...soDo, viTri };
}

/**
 * Điểm dừng mặc định của tuyến theo thứ tự, Trúc Đào chép sang chuyen_diem_dung khi tạo chuyến.
 * @param {number} tuyenId
 * @returns {Promise<Array<{diemId:number, ten:string, diaChi:string, tinhThanh:string,
 *   thuTu:number, phutTuLucDi:number, loai:'don'|'tra'|'ca_hai'}>>}
 */
async function layDanhSachDiemDung(tuyenId) {
  if (!Number.isInteger(Number(tuyenId)) || Number(tuyenId) <= 0) return [];
  const { rows } = await db.query(
    `SELECT d.id AS "diemId", d.ten, d.dia_chi AS "diaChi", d.tinh_thanh AS "tinhThanh",
            tdd.thu_tu AS "thuTu", tdd.phut_tu_luc_di AS "phutTuLucDi", tdd.loai
     FROM tuyen_diem_dung tdd JOIN diem_don_tra d ON d.id = tdd.diem_id
     WHERE tdd.tuyen_id = $1
     ORDER BY tdd.thu_tu`,
    [tuyenId],
  );
  return rows;
}

/**
 * HÀM MỚI (21/11, chờ Trúc Đào đồng ý): xe đang hoạt động để chọn khi tạo chuyến (Q06).
 * Xe bảo trì không có trong danh sách.
 * @returns {Promise<Array<{id:number, bienSo:string, loaiXe:string, soDo:string, tongGhe:number}>>}
 */
async function layXeHoatDong() {
  const { rows } = await db.query(
    `SELECT x.id, x.bien_so AS "bienSo", x.loai_xe AS "loaiXe", s.ten AS "soDo", s.tong_ghe AS "tongGhe"
     FROM xe x JOIN so_do_ghe s ON s.id = x.so_do_ghe_id
     WHERE x.trang_thai = 'hoat_dong'
     ORDER BY x.bien_so`,
  );
  return rows;
}

/**
 * @typedef {object} TuyenTomTat
 * @property {number} id
 * @property {string} maTuyen           'SG-DL'
 * @property {string} benDi             tên bến đi
 * @property {string} benDen            tên bến đến
 * @property {string} tinhDi            tỉnh của bến đi
 * @property {string} tinhDen           tỉnh của bến đến
 * @property {number} quangDuongKm
 * @property {number} thoiGianDuKienPhut  để tính giờ đến dự kiến của chuyến
 * @property {number} giaCoBan           giá gợi ý (đồng) khi tạo chuyến
 * @property {string} trangThai         'hoat_dong' | 'ngung'
 */

const COT_TUYEN_TOM_TAT = `t.id, t.ma_tuyen AS "maTuyen", di.ten AS "benDi", den.ten AS "benDen",
  di.tinh_thanh AS "tinhDi", den.tinh_thanh AS "tinhDen", t.quang_duong_km AS "quangDuongKm",
  t.thoi_gian_du_kien_phut AS "thoiGianDuKienPhut", t.gia_co_ban AS "giaCoBan", t.trang_thai AS "trangThai"
  FROM tuyen t JOIN ben_xe di ON di.id = t.ben_di_id JOIN ben_xe den ON den.id = t.ben_den_id`;

/**
 * HÀM MỚI (21/11, cho Trúc Đào): tuyến đang hoạt động để chọn khi tạo chuyến (Q06).
 * Tuyến ngừng khai thác không có trong danh sách. Sắp theo mã tuyến.
 * @returns {Promise<TuyenTomTat[]>}
 */
async function layTuyenHoatDong() {
  const { rows } = await db.query(
    `SELECT ${COT_TUYEN_TOM_TAT} WHERE t.trang_thai = 'hoat_dong' ORDER BY t.ma_tuyen`,
  );
  return rows;
}

/**
 * HÀM MỚI (21/11, cho Trúc Đào): một tuyến theo id, kể cả tuyến đã ngừng
 * (để hiện tên tuyến của chuyến cũ ở Q06, K03).
 * @param {number} tuyenId
 * @returns {Promise<TuyenTomTat | null>} null nếu không có tuyến
 */
async function layTuyenTheoId(tuyenId) {
  if (!Number.isInteger(Number(tuyenId)) || Number(tuyenId) <= 0) return null;
  const {
    rows: [tuyen],
  } = await db.query(`SELECT ${COT_TUYEN_TOM_TAT} WHERE t.id = $1`, [tuyenId]);
  return tuyen ?? null;
}

module.exports = {
  laySoDoGheCuaXe,
  layDanhSachDiemDung,
  layXeHoatDong,
  layTuyenHoatDong,
  layTuyenTheoId,
};
