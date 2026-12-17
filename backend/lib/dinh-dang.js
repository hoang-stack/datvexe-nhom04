// Định dạng tiền, ngày giờ theo kiểu Việt Nam. Dùng được ở server (JS) và trong view (helper cùng tên).

const MUI_GIO = 'Asia/Ho_Chi_Minh';

const dangTien = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
const dangNgay = new Intl.DateTimeFormat('vi-VN', {
  timeZone: MUI_GIO,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});
const dangGio = new Intl.DateTimeFormat('vi-VN', {
  timeZone: MUI_GIO,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});
const dangThu = new Intl.DateTimeFormat('vi-VN', { timeZone: MUI_GIO, weekday: 'long' });

const thanhNgay = (giaTri) => (giaTri instanceof Date ? giaTri : new Date(giaTri));
const hopLe = (giaTri) => giaTri !== null && giaTri !== undefined && giaTri !== '';

/** 350000 -> "350.000 ₫" */
const tien = (so) => (hopLe(so) ? dangTien.format(Number(so)) : '');

/** Date hoặc chuỗi ISO -> "18/11/2026" (giờ Việt Nam) */
const ngay = (giaTri) => (hopLe(giaTri) ? dangNgay.format(thanhNgay(giaTri)) : '');

/** -> "07:30" */
const gio = (giaTri) => (hopLe(giaTri) ? dangGio.format(thanhNgay(giaTri)) : '');

/** -> "07:30 18/11/2026" */
const ngayGio = (giaTri) => (hopLe(giaTri) ? `${gio(giaTri)} ${ngay(giaTri)}` : '');

/** -> "Thứ Tư" */
const thu = (giaTri) => {
  if (!hopLe(giaTri)) return '';
  const chuoi = dangThu.format(thanhNgay(giaTri));
  return chuoi.charAt(0).toUpperCase() + chuoi.slice(1);
};

/** "Đà Lạt" -> "Da Lat". Ở PostgreSQL dùng hàm bo_dau(...) có sẵn (migration 000). */
const boDau = (chuoi) =>
  String(chuoi ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');

/** "Khuyến mãi Tết 2027!" -> "khuyen-mai-tet-2027" (dùng cho slug tin tức, chính sách) */
const taoSlug = (chuoi) =>
  boDau(chuoi)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

module.exports = { MUI_GIO, tien, ngay, gio, ngayGio, thu, boDau, taoSlug };
