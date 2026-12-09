const { randomBytes } = require('node:crypto');
const bcrypt = require('bcryptjs');
const AppError = require('../../lib/AppError');
const phanTrang = require('../../lib/phan-trang');
const { layDanhSachBenXe } = require('../danh-muc/dung-chung');
const { guiLinkDatLai } = require('./mat-khau');
const truyVan = require('./truy-van');

const DUONG_DAN = '/quan-tri/nguoi-dung';
const VIEW_THEM = 'tai-khoan/views/tao-nhan-vien';
const VAI_TRO = [
  { giaTri: 'khach_hang', nhan: 'Khách hàng' },
  { giaTri: 'nhan_vien', nhan: 'Nhân viên' },
  { giaTri: 'quan_tri', nhan: 'Quản trị viên' },
];
const TRANG_THAI = [
  { giaTri: 'hoat_dong', nhan: 'Hoạt động' },
  { giaTri: 'khoa', nhan: 'Đã khóa' },
];
const nhanVaiTro = (vaiTro) => VAI_TRO.find((o) => o.giaTri === vaiTro)?.nhan ?? '';
const luaChonBen = (ben) =>
  ben.map(({ id, ten, tinhThanh }) => ({
    giaTri: id,
    nhan: `${ten} · ${tinhThanh}`,
  }));

async function trangDanhSach(req, res) {
  const { trang, ...loc } = req.duLieu;
  const [tong, ben] = await Promise.all([truyVan.demNguoiDung(loc), layDanhSachBenXe()]);
  const pt = phanTrang({ tong, trang, duongDan: DUONG_DAN, query: loc });
  const nguoiDung = await truyVan.danhSachNguoiDung(loc, pt);
  const benTheoId = new Map(ben.map(({ id, ten }) => [id, ten]));
  const danhSach = nguoiDung.map((taiKhoan) => ({
    ...taiKhoan,
    nhanVaiTro: nhanVaiTro(taiKhoan.vaiTro),
    benXe: benTheoId.get(taiKhoan.benXeId),
    dangKhoa: taiKhoan.trangThai === 'khoa',
    laChinhMinh: taiKhoan.id === req.session.nguoiDung.id,
  }));
  return res.set('Cache-Control', 'no-store').render('tai-khoan/views/nguoi-dung', {
    layout: 'quan-tri',
    tieuDe: 'Người dùng',
    js: ['/js/nguoi-dung.js'],
    danhSach,
    phanTrang: pt,
    duLieu: loc,
    cacVaiTro: VAI_TRO,
    cacTrangThai: TRANG_THAI,
    cacBen: luaChonBen(ben),
  });
}

async function duLieuThem() {
  return {
    layout: 'quan-tri',
    tieuDe: 'Tạo tài khoản nhân viên',
    cacBen: luaChonBen(await layDanhSachBenXe()),
  };
}

const formThem = async (req, res) => res.render(VIEW_THEM, await duLieuThem());

async function them(req, res) {
  const { email, hoTen } = req.duLieu;
  const matKhauBam = await bcrypt.hash(randomBytes(32).toString('base64url'), 10);
  let thuMoi;
  try {
    thuMoi = await truyVan.taoNhanVien({ ...req.duLieu, matKhauBam });
  } catch (loi) {
    const loiForm = {
      nguoi_dung_email_key: { email: 'Email này đã được sử dụng' },
      nguoi_dung_ben_xe_id_fkey: { benXeId: 'Bến xe không tồn tại' },
    }[loi.constraint];
    if (!loiForm) throw loi;
    return res.status(loi.code === '23505' ? 409 : 400).render(VIEW_THEM, {
      ...(await duLieuThem()),
      duLieu: req.body,
      loi: loiForm,
    });
  }
  try {
    await guiLinkDatLai({ email, hoTen, token: thuMoi.token }, true);
    req.thongBao('thanh-cong', 'Đã tạo tài khoản và gửi email mời nhân viên đặt mật khẩu');
  } catch {
    req.thongBao(
      'canh-bao',
      'Đã tạo tài khoản. Gửi thư chưa thành công, nhân viên có thể dùng chức năng Quên mật khẩu',
    );
  }
  return res.redirect(303, DUONG_DAN);
}

async function capNhat(req, res) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1 || id > 2147483647) {
    throw new AppError(400, 'NGUOI_DUNG_KHONG_HOP_LE', 'Mã người dùng không hợp lệ');
  }
  try {
    await truyVan.capNhatNguoiDung(req.session.nguoiDung.id, id, req.duLieu);
  } catch (loi) {
    if (loi.constraint !== 'nguoi_dung_ben_xe_id_fkey') throw loi;
    const thongBao = 'Bến xe không tồn tại';
    return res.status(400).json({
      loi: { ma: 'BEN_XE_KHONG_HOP_LE', thongBao, truong: { benXeId: thongBao } },
    });
  }
  req.thongBao('thanh-cong', 'Đã cập nhật người dùng');
  return res.json({ thanhCong: true });
}

module.exports = { VIEW_THEM, trangDanhSach, duLieuThem, formThem, them, capNhat };
