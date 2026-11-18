// Module noi-dung (Phúc): hàm cung cấp cho module khác.
//
// BẢN TẠM: trả dữ liệu mẫu đúng định dạng để người gọi làm trước (hạn bản tạm: 21/11).
// Phúc thay phần thân hàm bằng truy vấn thật, GIỮ NGUYÊN tên hàm, tham số và định dạng trả về.

/**
 * Câu hỏi thường gặp khớp từ khóa (không phân biệt dấu), cho trợ lý ảo K11 (Hoàng).
 * @param {string} chuoi  câu người dùng gõ, ví dụ "hủy vé có mất phí không"
 * @returns {Promise<Array<{id:number, cauHoi:string, traLoi:string, nhom:string}>>} tối đa 3 câu
 */
async function timCauHoiTheoTuKhoa(chuoi) {
  if (!chuoi) return [];
  return [
    {
      id: 1,
      cauHoi: 'Hủy vé có mất phí không?',
      traLoi: 'Vé đã thanh toán được hủy khi còn từ 24 giờ trở lên trước giờ chạy (dữ liệu mẫu).',
      nhom: 'Hủy vé',
    },
  ];
}

/**
 * Một chính sách theo slug, cho trợ lý ảo (Hoàng) và S02.
 * @param {string} slug  ví dụ 'huy-ve', 'hoan-tien', 'hanh-ly'
 * @returns {Promise<{slug:string, tieuDe:string, noiDung:string} | null>}
 */
async function layChinhSach(slug) {
  if (slug !== 'huy-ve') return null;
  return {
    slug: 'huy-ve',
    tieuDe: 'Chính sách hủy vé',
    noiDung:
      '<p>Vé đã thanh toán được hủy khi còn từ 24 giờ trở lên trước giờ chạy (dữ liệu mẫu).</p>',
  };
}

/**
 * Khuyến mãi đang trong thời gian chạy, cho trang chủ K01 (Trúc Đào).
 * @returns {Promise<Array<{id:number, tieuDe:string, moTa:string, anh:string|null,
 *   tuNgay:string, denNgay:string}>>}  tuNgay, denNgay dạng 'YYYY-MM-DD'
 */
async function layKhuyenMaiDangChay() {
  return [
    {
      id: 1,
      tieuDe: 'Giảm 10% tuyến Sài Gòn - Đà Lạt',
      moTa: 'Dữ liệu mẫu',
      anh: null,
      tuNgay: '2026-11-01',
      denNgay: '2026-12-31',
    },
  ];
}

/**
 * Tin đã đăng mới nhất, cho trang chủ K01 (Trúc Đào).
 * @param {number} [soLuong=3]
 * @returns {Promise<Array<{id:number, tieuDe:string, slug:string, tomTat:string,
 *   anh:string|null, ngayDang:Date}>>}
 */
async function layTinMoi(soLuong = 3) {
  return [
    {
      id: 1,
      tieuDe: 'Mở bán vé Tết 2027',
      slug: 'mo-ban-ve-tet-2027',
      tomTat: 'Dữ liệu mẫu',
      anh: null,
      ngayDang: new Date('2026-11-15T08:00:00+07:00'),
    },
  ].slice(0, soLuong);
}

module.exports = { timCauHoiTheoTuKhoa, layChinhSach, layKhuyenMaiDangChay, layTinMoi };
