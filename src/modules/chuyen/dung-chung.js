// Module chuyen (Trúc Đào): hàm cung cấp cho module khác.
//
// BẢN TẠM: trả dữ liệu mẫu đúng định dạng để người gọi làm trước (hạn bản tạm: 21/11).
// Trúc Đào thay phần thân hàm bằng truy vấn thật, GIỮ NGUYÊN tên hàm, tham số và định dạng trả về.

const db = require('../../db');

const mai = () => {
  const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
  d.setHours(7, 30, 0, 0);
  return d;
};

/**
 * Tìm chuyến cho K02 và trợ lý ảo (Hoàng). Chỉ trả chuyến active, còn ghế, chưa tới giờ chạy.
 * @param {object} dieuKien
 * @param {string} dieuKien.diemDi   tên tỉnh hoặc bến, ví dụ 'TP. Hồ Chí Minh'
 * @param {string} dieuKien.diemDen
 * @param {string} dieuKien.ngay     'YYYY-MM-DD'
 * @param {object} [dieuKien.loc]    { khungGio: 'sang'|'chieu'|'toi'|'dem', giaTu, giaDen, loaiXe }
 * @param {string} [dieuKien.sapXep] 'gio_som' | 'gia_thap' | 'gia_cao' | 'nhieu_ghe'
 * @returns {Promise<Array<{id:number, maTuyen:string, benDi:string, benDen:string,
 *   gioKhoiHanh:Date, gioDenDuKien:Date, giaVe:number, loaiXe:string, soGheCon:number}>>}
 */
async function timChuyen({ diemDi, diemDen, ngay } = {}) {
  if (!diemDi || !diemDen || !ngay) return [];
  const gioDi = mai();
  return [
    {
      id: 1,
      maTuyen: 'SG-DL',
      benDi: 'Bến xe Miền Đông mới',
      benDen: 'Bến xe Liên tỉnh Đà Lạt',
      gioKhoiHanh: gioDi,
      gioDenDuKien: new Date(gioDi.getTime() + 7 * 60 * 60 * 1000),
      giaVe: 300000,
      loaiXe: 'Giường nằm 34 chỗ',
      soGheCon: 12,
    },
  ];
}

/**
 * Thông tin đầy đủ một chuyến, cho K04, K05, K07, N01 (Thịnh).
 * @param {number} chuyenId
 * @returns {Promise<{id:number, trangThai:string, gioKhoiHanh:Date, gioDenDuKien:Date, giaVe:number,
 *   tuyen:{id:number, maTuyen:string, benDi:{id:number, ten:string, tinhThanh:string},
 *          benDen:{id:number, ten:string, tinhThanh:string}},
 *   xe:{id:number, bienSo:string, loaiXe:string, tienIch:string[]}} | null>}
 */
async function layChuyen(chuyenId) {
  if (!chuyenId) return null;
  const gioDi = mai();
  return {
    id: Number(chuyenId),
    trangThai: 'active',
    gioKhoiHanh: gioDi,
    gioDenDuKien: new Date(gioDi.getTime() + 7 * 60 * 60 * 1000),
    giaVe: 300000,
    tuyen: {
      id: 1,
      maTuyen: 'SG-DL',
      benDi: { id: 1, ten: 'Bến xe Miền Đông mới', tinhThanh: 'TP. Hồ Chí Minh' },
      benDen: { id: 2, ten: 'Bến xe Liên tỉnh Đà Lạt', tinhThanh: 'Lâm Đồng' },
    },
    xe: {
      id: 1,
      bienSo: '51B-123.45',
      loaiXe: 'Giường nằm 34 chỗ',
      tienIch: ['Wifi', 'Nước uống'],
    },
  };
}

/**
 * Điểm dừng của chuyến theo thứ tự, cho K05 chọn điểm đón/trả (Thịnh).
 * @param {number} chuyenId
 * @returns {Promise<Array<{diemId:number, ten:string, diaChi:string, thuTu:number,
 *   gioDuKien:Date, loai:'don'|'tra'}>>}
 */
async function layDiemDungCuaChuyen(chuyenId) {
  if (!chuyenId) return [];
  const gioDi = mai();
  return [
    {
      diemId: 1,
      ten: 'Bến xe Miền Đông mới',
      diaChi: '501 Hoàng Hữu Nam, TP. Thủ Đức',
      thuTu: 1,
      gioDuKien: gioDi,
      loai: 'don',
    },
    {
      diemId: 3,
      ten: 'Bến xe Liên tỉnh Đà Lạt',
      diaChi: '01 Tô Hiến Thành, Phường 3',
      thuTu: 2,
      gioDuKien: new Date(gioDi.getTime() + 7 * 60 * 60 * 1000),
      loai: 'tra',
    },
  ];
}

/**
 * Xe nào đang có chuyến đang bán vé (active, chưa tới giờ chạy), cho Q04, Q05 của Phúc:
 * xe đang bán vé thì không cho sửa sơ đồ ghế, không cho chuyển bảo trì.
 * @param {number[]} xeIds  ví dụ [1, 2, 3]
 * @returns {Promise<number[]>} id các xe trong xeIds đang có chuyến như vậy
 */
async function xeCoChuyenDangBan(xeIds) {
  if (!Array.isArray(xeIds) || xeIds.length === 0) return [];
  const { rows } = await db.query(
    `SELECT DISTINCT xe_id AS "xeId" FROM chuyen
     WHERE xe_id = ANY($1::int[]) AND trang_thai = 'active' AND gio_khoi_hanh > now()`,
    [xeIds],
  );
  return rows.map((r) => r.xeId);
}

module.exports = { timChuyen, layChuyen, layDiemDungCuaChuyen, xeCoChuyenDangBan };
