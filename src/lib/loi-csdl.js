// Đổi lỗi PostgreSQL thành thông báo tiếng Việt, để người dùng không bao giờ thấy lỗi SQL.
//
// Mỗi module đăng ký thông báo cho ràng buộc (constraint) và mã lỗi RAISE EXCEPTION của mình,
// thường đặt ở đầu file truy-van.js:
//
//   dangKyThongBaoLoi({
//     ben_xe_ten_tinh_key: 'Tỉnh này đã có bến cùng tên',
//     tuyen_ben_xe_fkey: 'Bến đang có tuyến sử dụng, không xóa được',
//     GHE_DA_CO_NGUOI: 'Ghế vừa có người khác giữ',      // từ RAISE EXCEPTION 'GHE_DA_CO_NGUOI'
//   });
//
// Tên ràng buộc xem bằng \d ten_bang trong psql. Nên đặt tên ràng buộc rõ ràng trong migration.

const thongBaoDaDangKy = new Map();

function dangKyThongBaoLoi(bang) {
  for (const [ten, thongBao] of Object.entries(bang)) thongBaoDaDangKy.set(ten, thongBao);
}

const MAC_DINH = {
  23505: [409, 'DU_LIEU_TRUNG', 'Dữ liệu bị trùng với dữ liệu đã có'],
  23503: [409, 'DANG_DUOC_DUNG', 'Dữ liệu đang được dùng ở nơi khác nên không thể xóa hoặc sửa'],
  // Khóa ngoại khai báo ON DELETE RESTRICT báo 23001 thay vì 23503 (Phúc phát hiện ở PR #1)
  23001: [409, 'DANG_DUOC_DUNG', 'Dữ liệu đang được dùng ở nơi khác nên không thể xóa hoặc sửa'],
  23502: [400, 'THIEU_DU_LIEU', 'Còn thiếu thông tin bắt buộc'],
  23514: [400, 'DU_LIEU_KHONG_HOP_LE', 'Dữ liệu không hợp lệ'],
  '23P01': [409, 'TRUNG_THOI_GIAN', 'Bị trùng thời gian với dữ liệu đã có'],
  '22P02': [400, 'DU_LIEU_KHONG_HOP_LE', 'Dữ liệu không đúng định dạng'],
};

/** Trả { status, ma, thongBao } nếu là lỗi PostgreSQL đã biết, ngược lại trả null. */
function doiLoiCsdl(loi) {
  if (!loi || typeof loi.code !== 'string') return null;

  // RAISE EXCEPTION 'MA_LOI' trong hàm/trigger PostgreSQL (mã lỗi P0001)
  if (loi.code === 'P0001') {
    const ma = String(loi.message).split(':')[0].trim();
    if (thongBaoDaDangKy.has(ma)) return { status: 409, ma, thongBao: thongBaoDaDangKy.get(ma) };
    return null;
  }

  const macDinh = MAC_DINH[loi.code];
  if (!macDinh) return null;
  const [status, ma, thongBao] = macDinh;
  return {
    status,
    ma,
    thongBao: thongBaoDaDangKy.get(loi.constraint) ?? thongBao,
  };
}

module.exports = { dangKyThongBaoLoi, doiLoiCsdl };
