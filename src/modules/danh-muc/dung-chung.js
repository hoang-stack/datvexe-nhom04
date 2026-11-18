// Module danh-muc (Phúc): hàm cung cấp cho module khác.
//
// BẢN TẠM: trả dữ liệu mẫu đúng định dạng để người gọi làm trước (hạn bản tạm: 21/11).
// Phúc thay phần thân hàm bằng truy vấn thật, GIỮ NGUYÊN tên hàm, tham số và định dạng trả về.
// Muốn đổi định dạng thì nhắn group và chờ người dùng hàm đồng ý.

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
  if (!xeId) return null;
  const viTri = [];
  for (let hang = 1; hang <= 4; hang += 1) {
    for (const cot of [1, 3]) {
      const so = viTri.length + 1;
      viTri.push({
        maGhe: `A${String(so).padStart(2, '0')}`,
        tang: 1,
        hang,
        cot,
        loaiGhe: 'ghe_ngoi',
      });
    }
  }
  return {
    soDoId: 1,
    ten: 'Ghế ngồi 8 chỗ (mẫu)',
    soTang: 1,
    soHang: 4,
    soCot: 3,
    tongGhe: 8,
    viTri,
  };
}

/**
 * Điểm dừng mặc định của tuyến theo thứ tự, Trúc Đào chép sang chuyen_diem_dung khi tạo chuyến.
 * @param {number} tuyenId
 * @returns {Promise<Array<{diemId:number, ten:string, diaChi:string, tinhThanh:string,
 *   thuTu:number, phutTuLucDi:number, loai:'don'|'tra'|'ca_hai'}>>}
 */
async function layDanhSachDiemDung(tuyenId) {
  if (!tuyenId) return [];
  return [
    {
      diemId: 1,
      ten: 'Bến xe Miền Đông mới',
      diaChi: '501 Hoàng Hữu Nam, TP. Thủ Đức',
      tinhThanh: 'TP. Hồ Chí Minh',
      thuTu: 1,
      phutTuLucDi: 0,
      loai: 'don',
    },
    {
      diemId: 2,
      ten: 'Ngã tư Dầu Giây',
      diaChi: 'QL1A, Thống Nhất',
      tinhThanh: 'Đồng Nai',
      thuTu: 2,
      phutTuLucDi: 90,
      loai: 'ca_hai',
    },
    {
      diemId: 3,
      ten: 'Bến xe Liên tỉnh Đà Lạt',
      diaChi: '01 Tô Hiến Thành, Phường 3',
      tinhThanh: 'Lâm Đồng',
      thuTu: 3,
      phutTuLucDi: 420,
      loai: 'tra',
    },
  ];
}

module.exports = { laySoDoGheCuaXe, layDanhSachDiemDung };
