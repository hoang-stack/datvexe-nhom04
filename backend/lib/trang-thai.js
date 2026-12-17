// Trạng thái trong CSDL giữ đúng tiếng Anh như Hình 1 trong đề (để thầy đối chiếu);
// giao diện hiện nhãn tiếng Việt qua helper {{nhanTrangThai "dat_cho" trangThai}}.

const TRANG_THAI = {
  chuyen: {
    draft: { nhan: 'Nháp', mau: 'secondary' },
    active: { nhan: 'Đang mở bán', mau: 'success' },
    cancelled: { nhan: 'Đã hủy', mau: 'danger' },
    departed: { nhan: 'Đã xuất bến', mau: 'info' },
    completed: { nhan: 'Hoàn thành', mau: 'primary' },
  },
  dat_cho: {
    pending: { nhan: 'Chờ thanh toán', mau: 'warning' },
    paid: { nhan: 'Đã thanh toán', mau: 'success' },
    cancelled: { nhan: 'Đã hủy', mau: 'danger' },
    expired: { nhan: 'Hết hạn', mau: 'secondary' },
    checked_in: { nhan: 'Đã lên xe', mau: 'primary' },
  },
};

const timTrangThai = (loai, ma) => TRANG_THAI[loai]?.[ma];

/** nhanTrangThai('dat_cho', 'paid') -> 'Đã thanh toán' */
const nhanTrangThai = (loai, ma) => timTrangThai(loai, ma)?.nhan ?? ma ?? '';

/** mauTrangThai('dat_cho', 'paid') -> 'success' (màu badge Bootstrap) */
const mauTrangThai = (loai, ma) => timTrangThai(loai, ma)?.mau ?? 'secondary';

module.exports = { TRANG_THAI, nhanTrangThai, mauTrangThai };
