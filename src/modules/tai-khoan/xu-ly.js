// Module tai-khoan (Hoàng): handler cho từng trang.
// Handler đọc yêu cầu, gọi hàm trong truy-van.js (hoặc dung-chung.js của module khác),
// rồi res.render('tai-khoan/views/<ten-view>', { ... }) hoặc res.json(...).
// Express 5 tự bắt lỗi của hàm async, không cần try/catch chỉ để gọi next(loi).

const bcrypt = require('bcryptjs');
const cauHinh = require('../../cau-hinh');
const { guiMailTheoMau } = require('../../lib/mail');
const AppError = require('../../lib/AppError');
const truyVan = require('./truy-van');
const { taoPhienMoi, thongTinPhien, THONG_BAO_BI_KHOA } = require('./phan-quyen');

const VIEW_DANG_NHAP = 'tai-khoan/views/dang-nhap';
const VIEW_DANG_KY = 'tai-khoan/views/dang-ky';
const EMAIL_DA_DUNG = 'Email này đã được dùng để đăng ký';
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

const loiKhoaTam = (phut) => ({
  status: 429,
  ma: 'TAI_KHOAN_TAM_KHOA',
  thongBao: `Tài khoản tạm khóa. Vui lòng thử lại sau ${phut} phút`,
  phut,
});

/** Kiểm tra thông tin đăng nhập dùng chung cho Web và API. */
async function kiemTraDangNhap({ email, matKhau }) {
  const taiKhoan = await truyVan.timTheoEmail(email);

  // QT09: đang khóa tạm thì không thử mật khẩu (kể cả đúng), không đếm thêm.
  if (taiKhoan?.phutKhoaConLai) return { loi: loiKhoaTam(taiKhoan.phutKhoaConLai) };

  const dungMatKhau = await bcrypt.compare(matKhau, taiKhoan?.matKhauBam ?? BAM_GIA);
  if (!taiKhoan || !dungMatKhau) {
    if (taiKhoan) {
      const { phutKhoaConLai } = await truyVan.ghiSaiMatKhau(taiKhoan.id);
      if (phutKhoaConLai) return { loi: loiKhoaTam(phutKhoaConLai) };
    }
    return {
      loi: { status: 401, ma: 'SAI_THONG_TIN_DANG_NHAP', thongBao: SAI_EMAIL_HOAC_MAT_KHAU },
    };
  }

  // Đúng mật khẩu: số lần sai về 0 trước, rồi mới xét khóa và xác thực email.
  await truyVan.xoaDemSai(taiKhoan.id);

  // QT11: chỉ báo khóa hoặc chưa xác thực sau khi kiểm tra đúng mật khẩu.
  if (taiKhoan.trangThai !== 'hoat_dong') {
    return { loi: { status: 403, ma: 'TAI_KHOAN_BI_KHOA', thongBao: THONG_BAO_BI_KHOA } };
  }
  if (!taiKhoan.daXacThucEmail) {
    return {
      loi: { status: 403, ma: 'EMAIL_CHUA_XAC_THUC', thongBao: CHUA_XAC_THUC },
      choXacThuc: { id: taiKhoan.id, email: taiKhoan.email },
    };
  }
  return { taiKhoan };
}

/** QT13: đổi mã phiên trước khi gắn người dùng. */
async function moPhienDangNhap(req, taiKhoan) {
  await taoPhienMoi(req);
  req.session.nguoiDung = thongTinPhien(taiKhoan);
  req.session.phienBanMatKhau = taiKhoan.phienBanMatKhau;
}

/** T03: POST /dang-nhap */
async function dangNhap(req, res) {
  const { loi, taiKhoan, choXacThuc } = await kiemTraDangNhap(req.duLieu);
  if (choXacThuc) {
    // Phiên Web cần tài khoản này cho nút "Gửi lại email xác thực".
    req.session.choXacThuc = choXacThuc;
    return baoLoi(req, res, loi.status, { chuaXacThuc: loi.thongBao });
  }
  if (loi?.phut) return baoLoi(req, res, loi.status, { khoaTam: { phut: loi.phut } });
  if (loi) {
    return baoLoi(req, res, loi.status === 401 ? 400 : loi.status, {
      loi: { _chung: loi.thongBao },
    });
  }

  const tiep = duongDanNoiBo(req.body.tiep);
  await moPhienDangNhap(req, taiKhoan);
  req.thongBao('thanh-cong', `Xin chào ${taiKhoan.hoTen}`);
  return res.redirect(tiep ?? trangMacDinh(taiKhoan.vaiTro));
}

async function dangNhapApi(req, res) {
  const { loi, taiKhoan } = await kiemTraDangNhap(req.duLieu);
  if (loi) throw new AppError(loi.status, loi.ma, loi.thongBao);

  await moPhienDangNhap(req, taiKhoan);
  const { id, hoTen, vaiTro, benXeId } = req.session.nguoiDung;
  return res.json({ duLieu: { id, hoTen, vaiTro, benXeId } });
}

async function dangXuatApi(req, res) {
  await taoPhienMoi(req);
  return res.status(204).end();
}

/** T03: POST /dang-xuat (form trong menu của layout khách và layout quản trị) */
async function dangXuat(req, res) {
  await taoPhienMoi(req);
  req.thongBao('thanh-cong', 'Bạn đã đăng xuất');
  res.redirect('/');
}

// ---------- T01 Đăng ký ----------

/** Gửi email chứa link xác thực (hết hạn sau 24 giờ). Gọi sau khi giao dịch đã lưu xong. */
const guiEmailXacThuc = ({ email, hoTen, token }) =>
  guiMailTheoMau({
    den: email,
    tieuDe: `Xác thực email tài khoản ${cauHinh.tenUngDung}`,
    mau: 'tai-khoan/views/email-xac-thuc',
    duLieu: {
      hoTen,
      link: `${cauHinh.urlTrang}/xac-thuc/${token}`,
      soGio: truyVan.GIO_HET_HAN_XAC_THUC,
    },
  });

/**
 * Gửi email mà lỗi (máy chủ mail tắt...) thì không chặn đăng ký: tài khoản đã lưu,
 * người dùng bấm "Gửi lại email xác thực" sau. Trả true nếu gửi được.
 */
async function thuGuiEmailXacThuc(req, thu) {
  try {
    await guiEmailXacThuc(thu);
    return true;
  } catch (loi) {
    console.error('Không gửi được email xác thực:', loi.message);
    req.thongBao('loi', 'Chưa gửi được email xác thực, vui lòng bấm "Gửi lại email xác thực"');
    return false;
  }
}

const duLieuDangKy = (them = {}) => ({ tieuDe: 'Đăng ký', js: ['/js/dang-ky.js'], ...them });

/** Dữ liệu thêm cho kiemTraForm khi form đăng ký sai */
const duLieuFormDangKy = () => duLieuDangKy();

/** T01: GET /dang-ky. Đã đăng nhập thì không cần đăng ký nữa. */
function formDangKy(req, res) {
  const dangNhap = req.session.nguoiDung;
  if (dangNhap) return res.redirect(trangMacDinh(dangNhap.vaiTro));
  return res.render(VIEW_DANG_KY, duLieuDangKy());
}

/** Vẽ lại form đăng ký với lỗi ở ô email, giữ mọi ô trừ hai ô mật khẩu */
const baoEmailDaDung = (req, res) =>
  res
    .status(409)
    .render(VIEW_DANG_KY, duLieuDangKy({ duLieu: req.body, loi: { email: EMAIL_DA_DUNG } }));

/** T01: POST /dang-ky */
async function dangKy(req, res) {
  if (req.session.nguoiDung) return res.redirect(trangMacDinh(req.session.nguoiDung.vaiTro));

  const { hoTen, email, soDienThoai, matKhau } = req.duLieu;
  // QT02: kiểm tra lại ở server (ô email có thể đã kiểm tra bằng AJAX, nhưng không tin trình duyệt)
  if (await truyVan.emailDaDung(email)) return baoEmailDaDung(req, res);

  // QT06: chỉ lưu bản băm bcrypt, không lưu và không ghi log mật khẩu gốc
  const matKhauBam = await bcrypt.hash(matKhau, 10);
  let taiKhoan;
  try {
    taiKhoan = await truyVan.taoTaiKhoanKhach({ hoTen, email, soDienThoai, matKhauBam });
  } catch (loi) {
    // Người khác vừa đăng ký cùng email ngay sau lúc kiểm tra ở trên: chỉ mục duy nhất chặn lại
    if (loi.code === '23505' && loi.constraint === 'nguoi_dung_email_key')
      return baoEmailDaDung(req, res);
    throw loi;
  }

  // QT08: đăng ký xong CHƯA đăng nhập; gửi email sau khi giao dịch đã lưu
  req.session.choXacThuc = { id: taiKhoan.id, email };
  await thuGuiEmailXacThuc(req, { email, hoTen, token: taiKhoan.token });
  return res.redirect('/dang-ky/kiem-tra-email');
}

/**
 * T01 (AJAX): POST /api/dang-ky/kiem-tra-email, gọi khi rời ô email.
 * Trả { daDung: true|false }. Có giới hạn số lần gọi theo IP để không dò được danh sách email.
 */
async function kiemTraEmail(req, res) {
  res.json({ daDung: await truyVan.emailDaDung(req.duLieu.email) });
}

/** T01: GET /dang-ky/kiem-tra-email, trang "Kiểm tra email để kích hoạt tài khoản" */
function trangKiemTraEmail(req, res) {
  const cho = req.session.choXacThuc;
  if (!cho) return res.redirect('/dang-ky');
  return res.render('tai-khoan/views/kiem-tra-email', {
    tieuDe: 'Kiểm tra email',
    email: cho.email,
    soGio: truyVan.GIO_HET_HAN_XAC_THUC,
  });
}

/** T01, T02, T03: POST /dang-ky/gui-lai, gửi lại email xác thực cho tài khoản ghi trong phiên */
async function guiLaiEmailXacThuc(req, res) {
  const cho = req.session.choXacThuc;
  if (!cho) {
    req.thongBao('loi', 'Vui lòng đăng nhập để gửi lại email xác thực');
    return res.redirect('/dang-nhap');
  }

  const ketQua = await truyVan.taoLaiMaXacThuc(cho.id);
  if (!ketQua || ketQua.daXacThuc) {
    delete req.session.choXacThuc;
    if (ketQua) req.thongBao('thanh-cong', 'Tài khoản đã được xác thực, bạn có thể đăng nhập');
    return res.redirect('/dang-nhap');
  }
  if (ketQua.giayCho) {
    req.thongBao('canh-bao', `Vui lòng đợi 1 phút trước khi gửi lại (còn ${ketQua.giayCho} giây)`);
  } else if (await thuGuiEmailXacThuc(req, ketQua)) {
    req.thongBao('thanh-cong', `Đã gửi lại email xác thực đến ${ketQua.email}`);
  }
  return res.redirect('/dang-ky/kiem-tra-email');
}

// ---------- T02 Xác thực email ----------

const TOKEN_HOP_LE = /^[A-Za-z0-9_-]{43}$/; // 32 byte ngẫu nhiên dạng base64url (truy-van.taoMaXacThuc)

/** T02: GET /xac-thuc/:token (bấm link trong email) */
async function xacThucEmail(req, res) {
  const { token } = req.params;
  const { ketQua, nguoiDungId, email } = TOKEN_HOP_LE.test(token)
    ? await truyVan.xacThucEmail(token)
    : { ketQua: 'khong_hop_le' };

  const thanhCong = ketQua === 'thanh_cong' || ketQua === 'da_xac_thuc';
  if (thanhCong) delete req.session.choXacThuc;
  // Link hết hạn: biết tài khoản nên cho bấm gửi lại ngay. Link sai: phải đăng nhập để gửi lại.
  if (ketQua === 'het_han') req.session.choXacThuc = { id: nguoiDungId, email };

  return res.status(thanhCong ? 200 : 400).render('tai-khoan/views/xac-thuc', {
    tieuDe: 'Xác thực email',
    ketQua,
    thanhCong,
    vuaXacThuc: ketQua === 'thanh_cong',
    choGuiLai: ketQua === 'het_han',
  });
}

module.exports = {
  formDangNhap,
  dangNhap,
  dangNhapApi,
  dangXuat,
  dangXuatApi,
  duLieuForm,
  duongDanNoiBo,
  trangMacDinh,
  formDangKy,
  duLieuFormDangKy,
  dangKy,
  kiemTraEmail,
  trangKiemTraEmail,
  guiLaiEmailXacThuc,
  xacThucEmail,
};
