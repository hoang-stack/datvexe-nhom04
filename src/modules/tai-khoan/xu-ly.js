// Module tai-khoan (Hoàng): handler cho từng trang.
// Handler đọc yêu cầu, gọi hàm trong truy-van.js (hoặc dung-chung.js của module khác),
// rồi res.render('tai-khoan/views/<ten-view>', { ... }) hoặc res.json(...).
// Express 5 tự bắt lỗi của hàm async, không cần try/catch chỉ để gọi next(loi).

const bcrypt = require('bcryptjs');
const truyVan = require('./truy-van');
const { taoPhienMoi, thongTinPhien, THONG_BAO_BI_KHOA } = require('./phan-quyen');

const VIEW_DANG_NHAP = 'tai-khoan/views/dang-nhap';
const SAI_EMAIL_HOAC_MAT_KHAU = 'Email hoặc mật khẩu không đúng'; // QT10: không lộ email nào có tài khoản
const CHUA_XAC_THUC =
  'Tài khoản chưa xác thực email. Vui lòng kiểm tra hộp thư hoặc gửi lại email xác thực';

// Bản băm bcrypt (cùng độ khó 10) của một chuỗi ngẫu nhiên đã bỏ đi, không ai biết mật khẩu gốc.
// Email không có tài khoản vẫn so mật khẩu với bản băm này, để thời gian trả lời giống hệt email
// có tài khoản (không đoán được email nào đã đăng ký qua tốc độ trả lời).
const BAM_GIA = '$2b$10$NIXAZ881zb/jXcJmwZdG..wzHEQ3NQBKIcKNlO5sdDZEdHvY2Aq3i';

/**
 * QT12: `tiep` chỉ nhận đường dẫn trong trang: bắt đầu bằng "/" nhưng không phải "//" hay "/\"
 * (trình duyệt hiểu hai dạng này là sang trang khác). Sai thì trả null.
 */
function duongDanNoiBo(tiep) {
  if (typeof tiep !== 'string' || !/^\/(?![/\\])/.test(tiep) || /[\s\\]/.test(tiep)) return null;
  // Kiểm tra thêm bằng URL: phân tích xong vẫn phải ở đúng trang mình
  const goc = 'http://trang-minh.invalid';
  const url = new URL(tiep, goc);
  return url.origin === goc ? url.pathname + url.search + url.hash : null;
}

/** Không có `tiep`: quản trị viên vào Q01, nhân viên vào N01, khách hàng về trang chủ */
const trangMacDinh = (vaiTro) =>
  ({ quan_tri: '/quan-tri', nhan_vien: '/nhan-vien' })[vaiTro] ?? '/';

const duLieuTrang = (req, them = {}) => ({
  tieuDe: 'Đăng nhập',
  tiep: duongDanNoiBo(req.body?.tiep ?? req.query.tiep),
  ...them,
});

/** Dữ liệu thêm cho kiemTraForm khi form sai (giữ `tiep`) */
const duLieuForm = (req) => duLieuTrang(req);

/** T03: GET /dang-nhap. Đã đăng nhập thì không hiện form nữa. */
function formDangNhap(req, res) {
  const dangNhap = req.session.nguoiDung;
  if (dangNhap) return res.redirect(duongDanNoiBo(req.query.tiep) ?? trangMacDinh(dangNhap.vaiTro));
  return res.render(VIEW_DANG_NHAP, duLieuTrang(req));
}

/** Vẽ lại form kèm lỗi, giữ email đã nhập (ô mật khẩu không bao giờ điền lại) */
const baoLoi = (req, res, status, them) =>
  res
    .status(status)
    .render(VIEW_DANG_NHAP, duLieuTrang(req, { duLieu: { email: req.body.email }, ...them }));

const phutConLai = (khoaDen) => Math.max(1, Math.ceil((new Date(khoaDen) - Date.now()) / 60000));

/** T03: POST /dang-nhap */
async function dangNhap(req, res) {
  const { email, matKhau } = req.duLieu;
  const taiKhoan = await truyVan.timTheoEmail(email);

  // QT09: đang khóa tạm thì không thử mật khẩu (kể cả đúng), không đếm thêm
  if (taiKhoan?.dangKhoaTam) {
    return baoLoi(req, res, 429, { khoaTam: { phut: phutConLai(taiKhoan.khoaDen) } });
  }

  const dungMatKhau = await bcrypt.compare(matKhau, taiKhoan?.matKhauBam ?? BAM_GIA);
  if (!taiKhoan || !dungMatKhau) {
    if (taiKhoan) {
      const { khoaDen } = await truyVan.ghiSaiMatKhau(taiKhoan.id);
      if (khoaDen)
        return baoLoi(req, res, 429, { khoaTam: { phut: phutConLai(khoaDen), vuaKhoa: true } });
    }
    return baoLoi(req, res, 400, { loi: { _chung: SAI_EMAIL_HOAC_MAT_KHAU } });
  }

  // Đúng mật khẩu: số lần sai về 0 trước, rồi mới xét khóa và xác thực email
  await truyVan.xoaDemSai(taiKhoan.id);

  // QT11: chỉ báo "bị khóa" khi đã nhập đúng mật khẩu, để người lạ không dò được tài khoản nào bị khóa
  if (taiKhoan.trangThai !== 'hoat_dong') {
    return baoLoi(req, res, 403, { loi: { _chung: THONG_BAO_BI_KHOA } });
  }
  // QT08 (cách B, theo đề): khách hàng phải xác thực email rồi mới đăng nhập được
  if (!taiKhoan.daXacThucEmail) {
    return baoLoi(req, res, 403, { chuaXacThuc: CHUA_XAC_THUC });
  }

  // QT13: tạo phiên mới (đổi mã phiên) để chống chiếm phiên, rồi mới gắn người dùng
  const tiep = duongDanNoiBo(req.body.tiep);
  await taoPhienMoi(req);
  req.session.nguoiDung = thongTinPhien(taiKhoan);
  req.thongBao('thanh-cong', `Xin chào ${taiKhoan.hoTen}`);
  return res.redirect(tiep ?? trangMacDinh(taiKhoan.vaiTro));
}

/** T03: POST /dang-xuat (form trong menu của layout khách và layout quản trị) */
async function dangXuat(req, res) {
  await taoPhienMoi(req);
  req.thongBao('thanh-cong', 'Bạn đã đăng xuất');
  res.redirect('/');
}

module.exports = {
  formDangNhap,
  dangNhap,
  dangXuat,
  duLieuForm,
  duongDanNoiBo,
  trangMacDinh,
};
