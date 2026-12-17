const bcrypt = require('bcryptjs');
const cauHinh = require('../../cau-hinh');
const { guiMailTheoMau } = require('../../lib/mail');
const truyVan = require('./truy-van');
const { taoPhienMoi } = require('./phan-quyen');

const VIEW_QUEN = 'tai-khoan/views/quen-mat-khau';
const VIEW_DAT_LAI = 'tai-khoan/views/dat-lai-mat-khau';
const TOKEN_HOP_LE = /^[A-Za-z0-9_-]{43}$/;
const duLieuQuen = { tieuDe: 'Quên mật khẩu' };
const duLieuDatLai = (req) => ({ tieuDe: 'Đặt lại mật khẩu', token: req.params.token });

function khongLuuTrang(req, res, next) {
  res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' });
  next();
}

const guiLinkDatLai = ({ email, hoTen, token }, laThuMoi = false) =>
  guiMailTheoMau({
    den: email,
    tieuDe: laThuMoi ? 'Thiết lập mật khẩu tài khoản nhân viên' : 'Đặt lại mật khẩu',
    mau: 'tai-khoan/views/email-dat-lai-mat-khau',
    duLieu: {
      hoTen,
      link: `${cauHinh.urlTrang}/dat-lai-mat-khau/${token}`,
      soPhut: truyVan.PHUT_HET_HAN_DAT_LAI,
      laThuMoi,
    },
  });

const formQuen = (req, res) => res.render(VIEW_QUEN, duLieuQuen);
const trangDaGui = (req, res) => res.render(VIEW_QUEN, { ...duLieuQuen, daGui: true });

async function quen(req, res) {
  const thu = await truyVan.yeuCauDatLai(req.duLieu.email);
  // Trả cùng phản hồi, không để thời gian gửi SMTP lộ kết quả tìm tài khoản.
  if (thu) {
    void guiLinkDatLai(thu).catch(() => console.error('Không gửi được email đặt lại mật khẩu'));
  }
  return res.redirect(303, '/quen-mat-khau/da-gui');
}

async function canMaConHan(req, res, next) {
  const { token } = req.params;
  if (TOKEN_HOP_LE.test(token) && (await truyVan.maDatLaiConHan(token))) return next();
  return formMaHetHan(req, res);
}

const formMaHetHan = (req, res) =>
  res.status(400).render(VIEW_DAT_LAI, { ...duLieuDatLai(req), maHetHan: true });
const formDatLai = (req, res) => res.render(VIEW_DAT_LAI, duLieuDatLai(req));

async function datLai(req, res) {
  const matKhauBam = await bcrypt.hash(req.duLieu.matKhau, 10);
  if (!(await truyVan.datLaiMatKhau(req.params.token, matKhauBam))) return formMaHetHan(req, res);
  await taoPhienMoi(req);
  req.thongBao('thanh-cong', 'Đã đặt lại mật khẩu. Bạn có thể đăng nhập bằng mật khẩu mới');
  return res.redirect(303, '/dang-nhap');
}

module.exports = {
  VIEW_QUEN,
  VIEW_DAT_LAI,
  duLieuQuen,
  duLieuDatLai,
  khongLuuTrang,
  guiLinkDatLai,
  formQuen,
  trangDaGui,
  quen,
  canMaConHan,
  formDatLai,
  datLai,
};
