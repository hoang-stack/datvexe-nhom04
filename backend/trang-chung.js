// Đường dẫn của khung dự án (không thuộc module nào):
//   /suc-khoe       kiểm tra app và CSDL còn chạy
//   /so-do-trang    danh sách mọi trang để cả nhóm bấm thử
//   /mau-giao-dien  trang mẫu dùng thử mọi partial dùng chung (bảng, form, phân trang, xác nhận...)
//                   Xem mã nguồn file này và backend/views/chung/mau-giao-dien.hbs để chép cách dùng.

const { Router } = require('express');
const { z } = require('zod');
const db = require('./db');
const phanTrang = require('./lib/phan-trang');
const { boDau } = require('./lib/dinh-dang');
const { TRANG } = require('./lib/danh-sach-trang');
const { kiemTraForm } = require('./middlewares/kiem-tra');

const router = Router();

router.get('/suc-khoe', async (req, res) => {
  await db.query('SELECT 1');
  res.json({ trangThai: 'ok' });
});

router.get('/so-do-trang', (req, res) => {
  res.render('chung/so-do-trang', { tieuDe: 'Sơ đồ trang', danhSach: TRANG });
});

// ---------- Trang mẫu giao diện (dữ liệu giả, không đọc/ghi CSDL) ----------

const BEN_MAU = [
  ['Bến xe Miền Đông mới', 'TP. Hồ Chí Minh'],
  ['Bến xe Miền Tây', 'TP. Hồ Chí Minh'],
  ['Bến xe Giáp Bát', 'Hà Nội'],
  ['Bến xe Mỹ Đình', 'Hà Nội'],
  ['Bến xe Trung tâm Đà Nẵng', 'Đà Nẵng'],
  ['Bến xe Liên tỉnh Đà Lạt', 'Lâm Đồng'],
  ['Bến xe phía Nam Nha Trang', 'Khánh Hòa'],
  ['Bến xe Trung tâm Cần Thơ', 'Cần Thơ'],
  ['Bến xe Vũng Tàu', 'Bà Rịa - Vũng Tàu'],
  ['Bến xe Phía Bắc Huế', 'Thừa Thiên Huế'],
  ['Bến xe Quy Nhơn', 'Bình Định'],
  ['Bến xe Buôn Ma Thuột', 'Đắk Lắk'],
].map(([ten, tinhThanh], i) => ({
  id: i + 1,
  ten,
  tinhThanh,
  trangThai: ['active', 'draft', 'cancelled', 'completed'][i % 4],
}));

const DS_TINH = [...new Set(BEN_MAU.map((b) => b.tinhThanh))].map((t) => ({ giaTri: t, nhan: t }));

const schemaMau = z.object({
  ten: z
    .string()
    .trim()
    .min(2, 'Tên bến phải có ít nhất 2 ký tự')
    .max(100, 'Tên bến tối đa 100 ký tự'),
  tinhThanh: z.string().min(1, 'Vui lòng chọn tỉnh/thành'),
  soDienThoai: z
    .string()
    .trim()
    .regex(/^0\d{9}$/, 'Số điện thoại gồm 10 số và bắt đầu bằng 0'),
  ghiChu: z.string().trim().max(500, 'Ghi chú tối đa 500 ký tự').optional(),
});

/** Dữ liệu trang mẫu: lọc + phân trang trên mảng giả (trang thật thì làm bằng SQL) */
function duLieuTrangMau(req) {
  const q = String(req.query.q ?? '').trim();
  const tinh = String(req.query.tinh ?? '');
  const khop = BEN_MAU.filter(
    (b) =>
      (!q || boDau(b.ten).toLowerCase().includes(boDau(q).toLowerCase())) &&
      (!tinh || b.tinhThanh === tinh),
  );
  const pt = phanTrang({
    tong: khop.length,
    trang: req.query.trang,
    moiTrang: 5,
    duongDan: req.path,
    query: req.query,
  });
  const xemQuanTri = req.query.layout === 'quan-tri';
  return {
    layout: xemQuanTri ? 'quan-tri' : 'khach',
    tieuDe: 'Mẫu giao diện',
    duongDanCha: [{ ten: 'Sơ đồ trang', url: '/so-do-trang' }],
    // Chỉ để xem thử menu quản trị; không tạo phiên đăng nhập nào
    ...(xemQuanTri && { nguoiDung: { hoTen: 'Quản trị (xem thử)', vaiTro: 'quan_tri' } }),
    q,
    tinh,
    dsTinh: DS_TINH,
    danhSach: khop.slice(pt.offset, pt.offset + pt.limit),
    phanTrang: pt,
    chuyenMau: {
      id: 1,
      benDi: 'Bến xe Miền Đông mới',
      benDen: 'Bến xe Liên tỉnh Đà Lạt',
      gioKhoiHanh: new Date('2026-12-01T07:30:00+07:00'),
      gioDenDuKien: new Date('2026-12-01T14:30:00+07:00'),
      giaVe: 300000,
      loaiXe: 'Giường nằm 34 chỗ',
      soGheCon: 12,
    },
    js: ['/js/mau-giao-dien.js'],
  };
}

router.get('/mau-giao-dien', (req, res) => {
  res.render('chung/mau-giao-dien', duLieuTrangMau(req));
});

router.post(
  '/mau-giao-dien',
  kiemTraForm(schemaMau, 'chung/mau-giao-dien', duLieuTrangMau),
  (req, res) => {
    req.thongBao(
      'thanh-cong',
      `Dữ liệu hợp lệ: ${req.duLieu.ten} (${req.duLieu.tinhThanh}). Trang mẫu không lưu vào CSDL.`,
    );
    res.redirect('/mau-giao-dien');
  },
);

router.post('/mau-giao-dien/xoa/:id', (req, res) => {
  req.thongBao('canh-bao', `Đã bấm Đồng ý xóa dòng ${req.params.id} (trang mẫu không xóa thật).`);
  res.redirect('/mau-giao-dien');
});

module.exports = router;
