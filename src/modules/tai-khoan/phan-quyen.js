// Module tai-khoan (Hoàng): middleware kiểm tra đăng nhập và vai trò, dùng chung cho cả nhóm.
//
// HỢP ĐỒNG với cả nhóm (đổi thì báo group):
//   - Đăng nhập xong, T03 gán req.session.nguoiDung = { id, hoTen, email, vaiTro, benXeId }
//   - vaiTro: 'khach_hang' | 'nhan_vien' | 'quan_tri'; benXeId chỉ có ở nhân viên
//   - Mọi view đọc được biến `nguoiDung` (null nếu chưa đăng nhập)
//
// Đã chặn sẵn theo nhóm đường dẫn trong src/app.js:
//   /quan-tri/*  -> canVaiTro('quan_tri')
//   /nhan-vien/* -> canVaiTro('nhan_vien', 'quan_tri')
//   /tai-khoan/* -> canDangNhap
// Trang nằm ngoài các nhóm trên mà cần đăng nhập thì tự gắn:
//   router.get('/dat-ve/...', canDangNhap, xuLy.xxx)
//
// Việc của Hoàng (PR T03): trang đăng nhập/đăng xuất, kiểm tra tài khoản còn hoạt động ở mỗi yêu cầu,
// kiểm tra `tiep` chỉ là đường dẫn nội bộ (bắt đầu bằng "/" nhưng không phải "//").

const AppError = require('../../lib/AppError');
const { muonJson } = require('../../middlewares/xu-ly-loi');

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

module.exports = { canDangNhap, canVaiTro };
