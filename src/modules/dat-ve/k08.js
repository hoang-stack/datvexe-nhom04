const { z } = require('zod');
const db = require('../../db');
const { traCuuDatCho, huyDatCho, conHanHuyVe, tinhTienHoanKhiHuy } = require('./dung-chung');

const view = 'dat-ve/views/tra-cuu';
const maDatCho = z.string().trim().toUpperCase()
  .regex(/^[A-Z0-9]{8}$/, 'Mã đặt chỗ gồm 8 chữ cái hoặc chữ số.');
const schemaTraCuu = z.object({
  maDatCho,
  lienHe: z.string().trim().max(254, 'Thông tin liên hệ quá dài.')
    .refine((s) => /^0[0-9]{9}$/.test(s) || z.email().safeParse(s).success,
      'Vui lòng nhập số điện thoại 10 số hoặc email hợp lệ.'),
});
const schemaHuy = z.object({
  maDatCho,
  lyDo: z.string().trim().min(1, 'Vui lòng nhập lý do hủy.')
    .max(500, 'Lý do hủy tối đa 500 ký tự.'),
});

const duLieuForm = { layout: 'khach', tieuDe: 'Tra cứu và hủy vé' };

function trangTraCuu(req, res) {
  return res.render(view, duLieuForm);
}

async function traCuu(req, res) {
  const { maDatCho: ma, lienHe } = req.duLieu;
  const don = await traCuuDatCho(ma, lienHe);
  if (!don) {
    return res.status(404).render(view, {
      ...duLieuForm,
      duLieu: { maDatCho: ma },
      loi: { _chung: 'Không tìm thấy đặt chỗ hoặc thông tin liên hệ không khớp.' },
    });
  }

  // Tra cứu không cấp thêm quyền xem QR hoặc hủy đơn.
  const { rows } = await db.query(
    `SELECT nguoi_dung_id AS "nguoiDungId", trang_thai AS "trangThai",
            giu_den AS "giuDen", so_tien_hoan AS "soTienHoan",
            EXISTS (SELECT 1 FROM ve WHERE dat_cho_id = dat_cho.id
              AND trang_thai = 'checked_in') AS "daSoat"
     FROM dat_cho WHERE ma_dat_cho = $1`, [ma],
  );
  const hienTai = rows[0];
  const nguoiDung = req.session?.nguoiDung;
  const laChuDon = Boolean(hienTai && hienTai.nguoiDungId !== null &&
    nguoiDung?.id === hienTai.nguoiDungId);
  const cungPhien = hienTai?.nguoiDungId === null &&
    Array.isArray(req.session?.donK04) && req.session.donK04.includes(ma);
  const coTheXemVe = (laChuDon || cungPhien) &&
    ['paid', 'checked_in'].includes(hienTai?.trangThai);
  const chuyen = await require('../chuyen/dung-chung').layChuyen(don.chuyenId);
  const daThanhToan = hienTai?.trangThai === 'paid';
  const coTheHuy = laChuDon && nguoiDung.vaiTro === 'khach_hang' && !hienTai.daSoat && (
    (hienTai.trangThai === 'pending' && new Date(hienTai.giuDen).getTime() > Date.now()) ||
    (daThanhToan && chuyen?.trangThai === 'active' && conHanHuyVe(don.gioKhoiHanh))
  );
  const tienHoanDuKien = daThanhToan ? tinhTienHoanKhiHuy(don.tongTien) : 0;

  return res.render(view, {
    ...duLieuForm,
    duLieu: { maDatCho: ma },
    don: { ...don, maDatCho: ma, danhSachGhe: don.ghe.join(', ') },
    coTheXemVe,
    coTheHuy,
    daThanhToan,
    tienHoanDuKien,
    phiHuy: don.tongTien - tienHoanDuKien,
    daHuy: hienTai?.trangThai === 'cancelled',
    soTienHoan: hienTai?.soTienHoan,
  });
}

async function huy(req, res) {
  // Danh tính chỉ lấy từ phiên đã được middleware xác thực.
  const { maDatCho: ma, lyDo } = req.duLieu;
  const { id, vaiTro } = req.session.nguoiDung;
  const ketQua = await huyDatCho(ma, { id, vaiTro }, lyDo);
  req.thongBao('thanh-cong', `Đã hủy đặt chỗ ${ma}. Số tiền hoàn ghi nhận: ${ketQua.soTienHoan.toLocaleString('vi-VN')} đ.`);
  return res.redirect(303, '/tra-cuu');
}

module.exports = { view, duLieuForm, schemaTraCuu, schemaHuy, trangTraCuu, traCuu, huy };
