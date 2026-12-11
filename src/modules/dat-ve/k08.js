const { z } = require('zod');
const crypto = require('node:crypto');
const db = require('../../db');
const cauHinh = require('../../cau-hinh');
const mail = require('../../lib/mail');
const AppError = require('../../lib/AppError');
const { traCuuDatCho, huyDatCho, conHanHuyVe, tinhTienHoanKhiHuy, bamMaHuyVangLai } = require('./dung-chung');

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

const schemaYeuCauHuyVangLai = schemaHuy.extend({ lienHeHuy: schemaTraCuu.shape.lienHe });
const schemaXacNhanHuyVangLai = z.object({
  maDatCho,
  maXacNhan: z.string().regex(/^[A-Za-z0-9_-]{43}$/, 'Mã xác nhận không hợp lệ.'),
});
const viewXacNhan = 'dat-ve/views/xac-nhan-huy-vang-lai';
const duLieuXacNhan = { layout: 'khach', tieuDe: 'Xác nhận hủy vé', js: ['/js/k08-xac-nhan-huy.js'] };

const duLieuForm = { layout: 'khach', tieuDe: 'Tra cứu và hủy vé' };

function trangTraCuu(req, res) {
  return res.render(view, duLieuForm);
}

async function traCuu(req, res) {
  const { maDatCho: ma, lienHe } = req.duLieu;
  const ketQua = await layKetQuaTraCuu(req, ma, lienHe);
  if (!ketQua) {
    return res.status(404).render(view, {
      ...duLieuForm,
      duLieu: { maDatCho: ma },
      loi: { _chung: 'Không tìm thấy đặt chỗ hoặc thông tin liên hệ không khớp.' },
    });
  }

  return res.render(view, { ...duLieuForm, duLieu: { maDatCho: ma }, ...ketQua });
}

async function layKetQuaTraCuu(req, ma, lienHe) {
  const don = await traCuuDatCho(ma, lienHe);
  if (!don) return null;

  // Tra cứu không cấp thêm quyền xem QR hoặc hủy đơn.
  const { rows } = await db.query(
    `SELECT nguoi_dung_id AS "nguoiDungId", trang_thai AS "trangThai",
            giu_den AS "giuDen", so_tien_hoan AS "soTienHoan", email,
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
  const coTheHuyVangLai = hienTai?.nguoiDungId === null && z.email().safeParse(hienTai.email).success && !hienTai.daSoat && (
    (hienTai.trangThai === 'pending' && new Date(hienTai.giuDen).getTime() > Date.now()) ||
    (daThanhToan && chuyen?.trangThai === 'active' && conHanHuyVe(don.gioKhoiHanh))
  );
  const tienHoanDuKien = daThanhToan ? tinhTienHoanKhiHuy(don.tongTien) : 0;

  return {
    don: { ...don, maDatCho: ma, danhSachGhe: don.ghe.join(', ') },
    coTheXemVe,
    coTheHuy,
    coTheHuyVangLai,
    daThanhToan,
    tienHoanDuKien,
    phiHuy: don.tongTien - tienHoanDuKien,
    daHuy: hienTai?.trangThai === 'cancelled',
    soTienHoan: hienTai?.soTienHoan,
  };
}

// Giữ form để khách sửa dữ liệu. Chỉ hiện thông tin đơn nếu liên hệ xác minh được.
async function duLieuLoiYeuCauHuyVangLai(req) {
  const ma = maDatCho.safeParse(req.body?.maDatCho);
  if (!ma.success) return duLieuForm;

  const lienHe = schemaYeuCauHuyVangLai.shape.lienHeHuy.safeParse(req.body.lienHeHuy);
  const ketQua = lienHe.success ? await layKetQuaTraCuu(req, ma.data, lienHe.data) : null;
  return { ...duLieuForm, ...ketQua, maDatChoHuyVangLai: ma.data };
}

async function huy(req, res) {
  // Danh tính chỉ lấy từ phiên đã được middleware xác thực.
  const { maDatCho: ma, lyDo } = req.duLieu;
  const { id, vaiTro } = req.session.nguoiDung;
  const ketQua = await huyDatCho(ma, { id, vaiTro }, lyDo);
  req.thongBao('thanh-cong', `Đã hủy đặt chỗ ${ma}. Số tiền hoàn ghi nhận: ${ketQua.soTienHoan.toLocaleString('vi-VN')} đ.`);
  return res.redirect(303, '/tra-cuu');
}

function chuanHoaLienHeHuyVangLai(req, res, next) {
  if (req.body?.lienHeHuy === undefined && req.body?.lienHe !== undefined) {
    req.body.lienHeHuy = req.body.lienHe;
  }
  next();
}

// Chỉ gửi vào email đã lưu trên đơn. Không cấp quyền hủy chỉ bằng kết quả tra cứu.
async function yeuCauHuyVangLai(req, res) {
  const { maDatCho: ma, lienHeHuy: lienHe, lyDo } = req.duLieu;
  const token = crypto.randomBytes(32).toString('base64url');
  const { rows: [don] } = await db.query(
    `SELECT d.id, d.email, d.trang_thai AS "trangThai", d.tong_tien AS "tongTien"
     FROM dat_cho d JOIN chuyen c ON c.id = d.chuyen_id
     WHERE d.ma_dat_cho = $1 AND d.nguoi_dung_id IS NULL
       AND (d.so_dien_thoai = $2 OR lower(d.email) = lower($2))
       AND NOT EXISTS (SELECT 1 FROM ve WHERE dat_cho_id = d.id AND trang_thai = 'checked_in')
       AND ((d.trang_thai = 'pending' AND d.giu_den > NOW())
         OR (d.trang_thai = 'paid' AND c.trang_thai = 'active'
             AND c.gio_khoi_hanh >= NOW() + INTERVAL '24 hours'))`, [ma, lienHe],
  );
  if (don && z.email().safeParse(don.email).success) {
    const bam = bamMaHuyVangLai(ma, token, don.email, don.trangThai, don.tongTien);
    // Mỗi đơn chỉ gửi lại sau ít nhất 60 giây; mã mới vô hiệu mã cũ.
    // Kiểm tra lại dữ liệu đã đọc để không phát hành mã cho email/trạng thái đã đổi.
    const capNhat = await db.query(
      `UPDATE dat_cho SET ma_huy_vang_lai_bam = $2,
        ma_huy_vang_lai_het_han = NOW() + INTERVAL '15 minutes',
        ma_huy_vang_lai_ly_do = $3
       WHERE id = $1 AND nguoi_dung_id IS NULL AND email = $4
         AND trang_thai = $5 AND tong_tien = $6
         AND (ma_huy_vang_lai_het_han IS NULL
           OR ma_huy_vang_lai_het_han <= NOW() + INTERVAL '14 minutes')`,
      [don.id, bam, lyDo, don.email, don.trangThai, don.tongTien],
    );
    if (capNhat.rowCount === 1) {
      try {
        await mail.guiMailTheoMau({
          den: don.email,
          tieuDe: `Xác nhận hủy đặt chỗ ${ma}`,
          mau: 'dat-ve/views/email-xac-nhan-huy',
          duLieu: {
            ma, lyDo, token,
            tienHoan: don.trangThai === 'paid' ? tinhTienHoanKhiHuy(don.tongTien) : 0,
            // Fragment không được gửi tới server khi mở link, tránh ghi token vào access log.
            link: `${cauHinh.urlTrang}/tra-cuu/xac-nhan-huy#${ma}.${token}`,
          },
        });
      } catch {
        console.warn('K08: Không gửi được email xác nhận hủy vé.');
      }
    }
  }
  // Cùng phản hồi cho đơn sai, không đủ điều kiện, đang cooldown hoặc hợp lệ.
  req.thongBao('thanh-cong', 'Nếu thông tin đúng và vé còn đủ điều kiện, thư xác nhận hủy sẽ được gửi tới email đặt vé. Kiểm tra hộp thư hoặc thử lại sau 1 phút.');
  return res.redirect(303, '/tra-cuu');
}

function baoMatXacNhan(req, res, next) {
  res.set('Cache-Control', 'no-store');
  res.set('Referrer-Policy', 'no-referrer');
  next();
}

function trangXacNhanHuyVangLai(req, res) {
  return res.render(viewXacNhan, duLieuXacNhan);
}

async function xacNhanHuyVangLai(req, res) {
  const { maDatCho: ma, maXacNhan } = req.duLieu;
  try {
    const ketQua = await huyDatCho(ma, null, '', { maXacNhan });
    req.thongBao('thanh-cong', `Đã hủy đặt chỗ ${ma}. Số tiền hoàn ghi nhận: ${ketQua.soTienHoan.toLocaleString('vi-VN')} đ.`);
    return res.redirect(303, '/tra-cuu');
  } catch (err) {
    if (err instanceof AppError && [403, 404, 409].includes(err.status)) {
      return res.status(err.status === 404 ? 403 : err.status).render(viewXacNhan, {
        ...duLieuXacNhan,
        loi: { _chung: err.status === 409 ? err.message : 'Mã xác nhận hủy không hợp lệ hoặc đã hết hạn.' },
      });
    }
    throw err;
  }
}

module.exports = {
  view, duLieuForm, schemaTraCuu, schemaHuy, trangTraCuu, traCuu, huy,
  schemaYeuCauHuyVangLai, schemaXacNhanHuyVangLai, viewXacNhan, duLieuXacNhan,
  chuanHoaLienHeHuyVangLai, duLieuLoiYeuCauHuyVangLai, yeuCauHuyVangLai,
  baoMatXacNhan, trangXacNhanHuyVangLai, xacNhanHuyVangLai,
};
