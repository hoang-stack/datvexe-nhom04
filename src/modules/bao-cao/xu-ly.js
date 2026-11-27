// Module bao-cao (Trúc Đào): handler cho Q07 Đặt chỗ (và sau này Q01, Q12).
// Đọc bảng dat_cho, ve, thanh_toan qua hàm dùng chung của Thịnh (src/modules/dat-ve/dung-chung.js).

const AppError = require('../../lib/AppError');
const phanTrang = require('../../lib/phan-trang');
const { ngayGio } = require('../../lib/dinh-dang');
const { TRANG_THAI, nhanTrangThai } = require('../../lib/trang-thai');
const datVe = require('../dat-ve/dung-chung');

const DUONG_DAN_DAT_CHO = '/quan-tri/dat-cho';
const DS_TRANG_THAI_DAT_CHO = Object.entries(TRANG_THAI.dat_cho).map(([giaTri, { nhan }]) => ({
  giaTri,
  nhan,
}));

// Bản tạm cục bộ khi Thịnh chưa đẩy danhSachDatCho / layChiTietDatCho vào dat-ve/dung-chung.js.
// Khi Thịnh đẩy hàm thật, code tự động gọi thẳng datVe.danhSachDatCho và datVe.layChiTietDatCho.
const DU_LIEU_TAM = [
  {
    maDatCho: 'DEMO4001',
    hoTen: 'Khách mẫu 400',
    soDienThoai: '0900000400',
    chuyenId: 1,
    gioKhoiHanh: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
    soGhe: 1,
    tongTien: 300000,
    trangThai: 'paid',
    taoLuc: new Date(Date.now() - 2 * 60 * 60 * 1000),
    ghe: ['A01'],
    thanhToan: [
      {
        soTien: 300000,
        phuongThuc: 'Chuyển khoản',
        luc: new Date(Date.now() - 90 * 60 * 1000),
      },
    ],
    lichSu: [
      {
        trangThai: 'pending',
        luc: new Date(Date.now() - 2 * 60 * 60 * 1000),
        ghiChu: 'Khách tạo đặt chỗ',
      },
      {
        trangThai: 'paid',
        luc: new Date(Date.now() - 90 * 60 * 1000),
        ghiChu: 'Đã xác nhận thanh toán',
      },
    ],
  },
  {
    maDatCho: 'Q07TEST1',
    hoTen: 'Nguyễn Văn Thử',
    soDienThoai: '0901234567',
    chuyenId: 1,
    gioKhoiHanh: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
    soGhe: 1,
    tongTien: 300000,
    trangThai: 'pending',
    taoLuc: new Date(Date.now() - 10 * 60 * 1000),
    ghe: ['A02'],
    thanhToan: [],
    lichSu: [
      {
        trangThai: 'pending',
        luc: new Date(Date.now() - 10 * 60 * 1000),
        ghiChu: 'Khách tạo đặt chỗ',
      },
    ],
  },
];

async function goiDanhSachDatCho(loc, { limit, offset }) {
  if (typeof datVe.danhSachDatCho === 'function') {
    return datVe.danhSachDatCho(loc, { limit, offset });
  }
  const ketQua = DU_LIEU_TAM.filter((d) => {
    if (loc.ma && !d.maDatCho.toLowerCase().includes(loc.ma.toLowerCase())) return false;
    if (loc.chuyenId && d.chuyenId !== loc.chuyenId) return false;
    if (loc.trangThai && d.trangThai !== loc.trangThai) return false;
    return true;
  });
  return { tong: ketQua.length, ds: ketQua.slice(offset, offset + limit) };
}

async function goiLayChiTietDatCho(maDatCho) {
  if (typeof datVe.layChiTietDatCho === 'function') {
    return datVe.layChiTietDatCho(maDatCho);
  }
  const tim = DU_LIEU_TAM.find((d) => d.maDatCho.toLowerCase() === String(maDatCho).toLowerCase());
  return tim ?? null;
}

function docBoLoc(query) {
  const ma = String(query.ma ?? '').trim();
  const chuyenSo = Number(query.chuyenId);
  const chuyenId = Number.isInteger(chuyenSo) && chuyenSo > 0 ? chuyenSo : 0;
  const ngay = /^\d{4}-\d{2}-\d{2}$/.test(query.ngay ?? '') ? query.ngay : '';
  const trangThai = DS_TRANG_THAI_DAT_CHO.some((t) => t.giaTri === query.trangThai)
    ? query.trangThai
    : '';
  return { ma, chuyenId, ngay, trangThai };
}

function taoUrlXuatCsv(loc) {
  const p = new URLSearchParams();
  if (loc.ma) p.set('ma', loc.ma);
  if (loc.chuyenId) p.set('chuyenId', String(loc.chuyenId));
  if (loc.ngay) p.set('ngay', loc.ngay);
  if (loc.trangThai) p.set('trangThai', loc.trangThai);
  const qs = p.toString();
  return `${DUONG_DAN_DAT_CHO}/xuat-csv${qs ? `?${qs}` : ''}`;
}

/** Q07: Danh sách đặt chỗ (hỗ trợ cả tải trang thường và AJAX lọc/phân trang) */
async function danhSachDatCho(req, res) {
  const loc = docBoLoc(req.query);
  const moiTrang = 15;
  const trang = Math.max(Number.parseInt(req.query.trang, 10) || 1, 1);
  const offset = (trang - 1) * moiTrang;
  const { tong, ds } = await goiDanhSachDatCho(loc, { limit: moiTrang, offset });
  const pt = phanTrang({
    tong,
    trang,
    moiTrang,
    duongDan: DUONG_DAN_DAT_CHO,
    query: req.query,
  });

  const duLieuView = {
    loc,
    dsTrangThai: DS_TRANG_THAI_DAT_CHO,
    danhSach: ds,
    phanTrang: pt,
  };

  if (req.get('X-Requested-With') === 'XMLHttpRequest') {
    return res.render('bao-cao/views/partials/bang-dat-cho', {
      layout: false,
      ...duLieuView,
    });
  }

  return res.render('bao-cao/views/dat-cho-danh-sach', {
    layout: 'quan-tri',
    tieuDe: 'Danh sách đặt chỗ',
    urlXuatCsv: taoUrlXuatCsv(loc),
    js: ['/js/dat-cho.js'],
    ...duLieuView,
  });
}

/** Dữ liệu trang chi tiết đặt chỗ; dùng chung khi form hủy báo lỗi */
async function duLieuChiTietDatCho(req) {
  const ma = String(req.params.ma ?? '').trim();
  const datCho = ma ? await goiLayChiTietDatCho(ma) : null;
  if (!datCho) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy đặt chỗ');
  return {
    layout: 'quan-tri',
    tieuDe: `Đặt chỗ ${datCho.maDatCho}`,
    duongDanCha: [{ ten: 'Danh sách đặt chỗ', url: DUONG_DAN_DAT_CHO }],
    datCho,
    coTheHuy: ['pending', 'paid'].includes(datCho.trangThai),
  };
}

async function chiTietDatCho(req, res) {
  res.render('bao-cao/views/dat-cho-chi-tiet', await duLieuChiTietDatCho(req));
}

async function huyDatChoQuanTri(req, res) {
  const ma = String(req.params.ma ?? '').trim();
  const { lyDo } = req.duLieu;
  try {
    await datVe.huyDatCho(ma, { id: req.session.nguoiDung.id, vaiTro: 'quan_tri' }, lyDo);
  } catch (loi) {
    if (loi instanceof AppError) {
      return res.status(loi.status).render('bao-cao/views/dat-cho-chi-tiet', {
        ...(await duLieuChiTietDatCho(req)),
        loiChung: loi.message,
        duLieu: req.body,
      });
    }
    throw loi;
  }
  req.thongBao('thanh-cong', `Đã hủy đặt chỗ ${ma}`);
  return res.redirect(`${DUONG_DAN_DAT_CHO}/${encodeURIComponent(ma)}`);
}

/** Bọc dấu nháy kép nếu ô CSV chứa dấu phẩy, dấu nháy kép hoặc xuống dòng */
function oCsv(giaTri) {
  const s = String(giaTri ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Q07: Xuất danh sách đặt chỗ ra CSV UTF-8 có BOM cho Excel */
async function xuatCsvDatCho(req, res) {
  const loc = docBoLoc(req.query);
  const { ds } = await goiDanhSachDatCho(loc, { limit: 10000, offset: 0 });
  const tieuDe = [
    'Mã đặt chỗ',
    'Họ tên',
    'Số điện thoại',
    'Mã chuyến',
    'Giờ khởi hành',
    'Số ghế',
    'Tổng tiền',
    'Trạng thái',
    'Tạo lúc',
  ];
  const cacDong = [
    tieuDe.map(oCsv).join(','),
    ...ds.map((d) =>
      [
        d.maDatCho,
        d.hoTen,
        d.soDienThoai,
        d.chuyenId,
        ngayGio(d.gioKhoiHanh),
        d.soGhe,
        d.tongTien,
        nhanTrangThai('dat_cho', d.trangThai),
        ngayGio(d.taoLuc),
      ]
        .map(oCsv)
        .join(','),
    ),
  ];

  res.type('text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="dat-cho.csv"');
  res.send(`\uFEFF${cacDong.join('\r\n')}`);
}

module.exports = {
  danhSachDatCho,
  duLieuChiTietDatCho,
  chiTietDatCho,
  huyDatChoQuanTri,
  xuatCsvDatCho,
};
