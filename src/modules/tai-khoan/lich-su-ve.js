const AppError = require('../../lib/AppError');
const { layDatChoCuaNguoiDung, huyDatCho } = require('../dat-ve/dung-chung');

const DUONG_DAN = '/tai-khoan/ve-cua-toi';
const VIEW = 'tai-khoan/views/ve-cua-toi';
const CAC_TAB = [
  { id: 'sap-di', nhan: 'Sắp đi' },
  { id: 'da-di', nhan: 'Đã đi' },
  { id: 'da-huy', nhan: 'Đã hủy' },
];

function tabCua(datCho, thoiDiem) {
  if (['cancelled', 'expired'].includes(datCho.trangThai)) return 'da-huy';
  if (datCho.trangThai === 'checked_in' || datCho.gioKhoiHanh <= thoiDiem) return 'da-di';
  return 'sap-di';
}

async function duLieuLichSu(req, dangXem = 'sap-di') {
  const { id, vaiTro } = req.session.nguoiDung;
  const tatCa = await layDatChoCuaNguoiDung(id);
  const thoiDiem = Date.now();
  const danhSach = tatCa
    .filter((datCho) => tabCua(datCho, thoiDiem) === dangXem)
    .map((datCho) => ({
      ...datCho,
      danhSachGhe: datCho.ghe.join(', '),
      choXemVe: ['paid', 'checked_in'].includes(datCho.trangThai),
      // Hàm của module đặt vé hiện chỉ thực hiện hủy khi đơn chưa thanh toán.
      choHuy: vaiTro === 'khach_hang' && datCho.coTheHuy && datCho.trangThai === 'pending',
      choChinhSach: vaiTro === 'khach_hang' && datCho.coTheHuy && datCho.trangThai === 'paid',
    }));

  return {
    tieuDe: 'Vé của tôi',
    danhSach,
    cacTab: CAC_TAB.map(({ id: tab, nhan }) => ({
      nhan,
      url: `${DUONG_DAN}?tab=${tab}`,
      dangXem: tab === dangXem,
    })),
  };
}

async function trangLichSu(req, res) {
  return res.set('Cache-Control', 'no-store').render(VIEW, await duLieuLichSu(req, req.duLieu.tab));
}

async function huyVe(req, res) {
  const { id, vaiTro } = req.session.nguoiDung;
  const { maDatCho, lyDo } = req.duLieu;
  let ketQua;
  try {
    ketQua = await huyDatCho(maDatCho, { id, vaiTro }, lyDo);
  } catch (loi) {
    if (!(loi instanceof AppError)) throw loi;
    req.thongBao('loi', loi.message);
    return res.redirect(303, DUONG_DAN);
  }
  req.thongBao('thanh-cong', `Đã hủy đặt chỗ ${ketQua.maDatCho}`);
  return res.redirect(303, `${DUONG_DAN}?tab=da-huy`);
}

module.exports = { VIEW, duLieuLichSu, trangLichSu, huyVe };
