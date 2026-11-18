// Module dat-ve (Thịnh): hàm cung cấp cho module khác.
//
// BẢN TẠM: trả dữ liệu mẫu đúng định dạng để người gọi làm trước (hạn bản tạm: 21/11).
// Thịnh thay phần thân hàm bằng truy vấn thật, GIỮ NGUYÊN tên hàm, tham số và định dạng trả về.
//
// Hàm có ghi dữ liệu nhận thêm tham số cuối `{ client }` (tùy chọn): khi người gọi đang ở trong
// db.giaoDich(...) thì truyền client vào để cùng một giao dịch (ví dụ Trúc Đào hủy chuyến).

/**
 * Số ghế còn trống của chuyến (ghế pending quá hạn giữ tính là trống), cho K02, K03 (Trúc Đào).
 * @param {number} chuyenId
 * @returns {Promise<number>}
 */
async function demGheConTrong(chuyenId) {
  return chuyenId ? 12 : 0;
}

/**
 * Hủy một đặt chỗ theo quy tắc: pending hủy lúc nào cũng được; paid chỉ hủy khi còn từ 24 giờ
 * trở lên trước giờ chạy. Dùng cho T06 (Hoàng) và Q07 (Trúc Đào). Sai quy tắc thì ném AppError.
 * @param {string} maDatCho
 * @param {{id:number|null, vaiTro:string}} nguoiHuy  khách vãng lai: { id: null, vaiTro: 'khach' }
 * @param {string} lyDo
 * @param {{client?: import('pg').PoolClient}} [tuyChon]
 * @returns {Promise<{maDatCho:string, trangThai:'cancelled', soTienHoan:number}>}
 */
async function huyDatCho(maDatCho, nguoiHuy, lyDo, tuyChon = {}) {
  return { maDatCho, trangThai: 'cancelled', soTienHoan: 300000 };
}

/**
 * Hủy mọi đặt chỗ còn hiệu lực của một chuyến, hoàn 100%. Trúc Đào gọi khi hủy chuyến (Q06),
 * rồi dùng danh sách trả về để gửi email báo khách.
 * @param {number} chuyenId
 * @param {{client?: import('pg').PoolClient}} [tuyChon]
 * @returns {Promise<Array<{maDatCho:string, hoTen:string, email:string, soTienHoan:number}>>}
 */
async function huyMoiDatChoCuaChuyen(chuyenId, tuyChon = {}) {
  if (!chuyenId) return [];
  return [
    { maDatCho: 'AB12CD34', hoTen: 'Nguyễn Văn Mẫu', email: 'mau@vd.test', soTienHoan: 300000 },
  ];
}

/**
 * Tra cứu đặt chỗ bằng mã kèm số điện thoại hoặc email (không chỉ mã, tránh đoán mã).
 * Dùng cho trợ lý ảo (Hoàng).
 * @param {string} ma
 * @param {string} soDienThoaiHoacEmail
 * @returns {Promise<{maDatCho:string, trangThai:string, hoTen:string, chuyenId:number,
 *   tuyen:string, gioKhoiHanh:Date, ghe:string[], tongTien:number} | null>} null nếu không khớp
 */
async function traCuuDatCho(ma, soDienThoaiHoacEmail) {
  if (!ma || !soDienThoaiHoacEmail) return null;
  return {
    maDatCho: ma,
    trangThai: 'paid',
    hoTen: 'Nguyễn Văn Mẫu',
    chuyenId: 1,
    tuyen: 'TP. Hồ Chí Minh → Đà Lạt',
    gioKhoiHanh: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
    ghe: ['A05', 'A06'],
    tongTien: 600000,
  };
}

/**
 * Mọi đặt chỗ của một tài khoản, mới nhất trước, cho T06 Lịch sử đặt vé (Hoàng).
 * `coTheHuy` đã tính sẵn theo quy tắc 24 giờ để Hoàng không phải viết lại quy tắc.
 * @param {number} nguoiDungId
 * @returns {Promise<Array<{maDatCho:string, trangThai:string, chuyenId:number, tuyen:string,
 *   gioKhoiHanh:Date, ghe:string[], tongTien:number, coTheHuy:boolean}>>}
 */
async function layDatChoCuaNguoiDung(nguoiDungId) {
  if (!nguoiDungId) return [];
  return [
    {
      maDatCho: 'AB12CD34',
      trangThai: 'paid',
      chuyenId: 1,
      tuyen: 'TP. Hồ Chí Minh → Đà Lạt',
      gioKhoiHanh: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
      ghe: ['A05'],
      tongTien: 300000,
      coTheHuy: true,
    },
  ];
}

module.exports = {
  demGheConTrong,
  huyDatCho,
  huyMoiDatChoCuaChuyen,
  traCuuDatCho,
  layDatChoCuaNguoiDung,
};
