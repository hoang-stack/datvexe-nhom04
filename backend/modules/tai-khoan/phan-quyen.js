// Module tai-khoan (Hoàng): middleware kiểm tra đăng nhập và vai trò, dùng chung cho cả nhóm.
//
// HỢP ĐỒNG với cả nhóm (đổi thì báo group):
//   - Đăng nhập xong, T03 gán req.session.nguoiDung = { id, hoTen, email, vaiTro, benXeId }
//   - vaiTro: 'khach_hang' | 'nhan_vien' | 'quan_tri'; benXeId chỉ có ở nhân viên
//   - Mọi view đọc được biến `nguoiDung` (null nếu chưa đăng nhập)
//
// Đã chặn sẵn theo nhóm đường dẫn trong backend/app.js:
//   /quan-tri/*  -> canVaiTro('quan_tri')
//   /nhan-vien/* -> canVaiTro('nhan_vien', 'quan_tri')
//   /tai-khoan/* -> canDangNhap
// Trang nằm ngoài các nhóm trên mà cần đăng nhập thì tự gắn:
//   router.get('/dat-ve/...', canDangNhap, xuLy.xxx)
//
// Mỗi yêu cầu của người đã đăng nhập, kiemTraPhien đọc lại tài khoản trong CSDL (1 truy vấn theo khóa
// chính): bị khóa hoặc bị xóa thì đăng xuất ngay; đổi vai trò, họ tên, bến thì phiên cập nhật theo.

const AppError = require('../../lib/AppError');
const { muonJson } = require('../../middlewares/xu-ly-loi');
const truyVan = require('./truy-van');

const THONG_BAO_BI_KHOA = 'Tài khoản của bạn đã bị khóa, vui lòng liên hệ nhà xe';

/** Tạo phiên mới (đổi mã phiên, bỏ hết dữ liệu phiên cũ). Dùng khi đăng nhập, đăng xuất, bị khóa. */
const taoPhienMoi = (req) =>
  new Promise((xong, loi) => req.session.regenerate((e) => (e ? loi(e) : xong())));

/** Phiên chỉ giữ những gì view và các module cần: { id, hoTen, email, vaiTro, benXeId } */
const thongTinPhien = ({ id, hoTen, email, vaiTro, benXeId }) => ({
  id,
  hoTen,
  email,
  vaiTro,
  benXeId: benXeId ?? null,
});

async function kiemTraPhien(req, res, next) {
  const dangNhap = req.session?.nguoiDung;
  if (!dangNhap) return next();

  const taiKhoan = await truyVan.layTheoId(dangNhap.id);
  if (!taiKhoan || taiKhoan.trangThai !== 'hoat_dong') {
    await taoPhienMoi(req);
    if (taiKhoan) req.thongBao('loi', THONG_BAO_BI_KHOA);
    return next();
  }
  if ((req.session.phienBanMatKhau ?? 0) !== taiKhoan.phienBanMatKhau) {
    await taoPhienMoi(req);
    req.thongBao('canh-bao', 'Phiên đăng nhập đã hết hiệu lực. Vui lòng đăng nhập lại');
    return next();
  }

  const moi = thongTinPhien(taiKhoan);
  const daDoi = Object.keys(moi).some((khoa) => moi[khoa] !== dangNhap[khoa]);
  if (daDoi) req.session.nguoiDung = moi;
  return next();
}

function canDangNhap(req, res, next) {
  if (req.session?.nguoiDung) return next();
  if (muonJson(req)) throw new AppError(401, 'CHUA_DANG_NHAP', 'Bạn cần đăng nhập để tiếp tục');
  return res.redirect(`/dang-nhap?tiep=${encodeURIComponent(req.originalUrl)}`);
}

/** canVaiTro('quan_tri', 'nhan_vien'): đã đăng nhập VÀ có một trong các vai trò */
function canVaiTro(...vaiTro) {
  const dungVaiTro = (req, res, next) => {
    if (vaiTro.includes(req.session.nguoiDung.vaiTro)) return next();
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền vào trang này');
  };
  return [canDangNhap, dungVaiTro];
}

module.exports = {
  canDangNhap,
  canVaiTro,
  kiemTraPhien,
  taoPhienMoi,
  thongTinPhien,
  THONG_BAO_BI_KHOA,
};
