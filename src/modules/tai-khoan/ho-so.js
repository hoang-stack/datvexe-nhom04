const bcrypt = require('bcryptjs');
const AppError = require('../../lib/AppError');
const { taoPhienMoi, thongTinPhien } = require('./phan-quyen');
const truyVan = require('./truy-van');

function canHoSo(duLieu) {
  if (!duLieu) throw new AppError(401, 'CHUA_DANG_NHAP', 'Vui lòng đăng nhập lại');
  return duLieu;
}

async function trangHoSo(req, res) {
  const { hoTen, email, soDienThoai } = canHoSo(await truyVan.layHoSo(req.session.nguoiDung.id));
  res.set('Cache-Control', 'no-store').render('tai-khoan/views/ho-so', {
    tieuDe: 'Hồ sơ',
    js: ['/js/ho-so.js'],
    duLieu: { hoTen, email, soDienThoai },
  });
}

async function luuHoSo(req, res) {
  const hoSo = canHoSo(await truyVan.luuHoSo(req.session.nguoiDung.id, req.duLieu));
  req.session.nguoiDung = thongTinPhien(hoSo);
  const { hoTen, soDienThoai } = hoSo;
  return res.json({ hoTen, soDienThoai, thongBao: 'Đã lưu hồ sơ' });
}

async function doiMatKhau(req, res) {
  const { id } = req.session.nguoiDung;
  const { matKhauCu, matKhau } = req.duLieu;
  const { matKhauBam } = canHoSo(await truyVan.layHoSo(id));

  if (!(await bcrypt.compare(matKhauCu, matKhauBam))) {
    const thongBao = 'Mật khẩu hiện tại không đúng';
    return res.status(400).json({
      loi: { ma: 'SAI_MAT_KHAU', thongBao, truong: { matKhauCu: thongBao } },
    });
  }
  const taiKhoan = await truyVan.doiMatKhau(id, matKhauBam, await bcrypt.hash(matKhau, 10));
  if (!taiKhoan) {
    throw new AppError(409, 'MAT_KHAU_DA_DOI', 'Mật khẩu vừa thay đổi. Vui lòng đăng nhập lại');
  }
  await taoPhienMoi(req);
  req.session.nguoiDung = thongTinPhien(taiKhoan);
  req.session.phienBanMatKhau = taiKhoan.phienBanMatKhau;
  req.thongBao('thanh-cong', 'Đã đổi mật khẩu');
  return res.json({ duongDan: '/tai-khoan' });
}

module.exports = { trangHoSo, luuHoSo, doiMatKhau };
