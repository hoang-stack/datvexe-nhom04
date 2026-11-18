/**
 * Lỗi có chủ đích, hiện cho người dùng bằng tiếng Việt.
 *   throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy chuyến xe');
 *   throw new AppError(409, 'GHE_DA_CO_NGUOI', 'Ghế A05 vừa có người khác giữ');
 * Trang thường: hiện trang lỗi. Yêu cầu AJAX (/api/...): trả JSON { loi: { ma, thongBao } }.
 */
class AppError extends Error {
  constructor(status, ma, thongBao) {
    super(thongBao);
    this.status = status;
    this.ma = ma;
  }
}

module.exports = AppError;
