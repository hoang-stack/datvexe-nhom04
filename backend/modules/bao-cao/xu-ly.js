// Module bao-cao (Trúc Đào): handler cho Q01 Tổng quan, Q07 Đặt chỗ, Q12 Báo cáo.
// Đọc bảng dat_cho, ve, thanh_toan qua hàm dùng chung của Thịnh (backend/modules/dat-ve/dung-chung.js)
// và các view bc_doanh_thu, bc_lap_day qua truy-van.js.

const AppError = require('../../lib/AppError');
const phanTrang = require('../../lib/phan-trang');
const { ngayGio } = require('../../lib/dinh-dang');
const { TRANG_THAI, nhanTrangThai } = require('../../lib/trang-thai');
const { layTuyenHoatDong, layTuyenTheoId, layXeHoatDong } = require('../danh-muc/dung-chung');
const datVe = require('../dat-ve/dung-chung');
const truyVan = require('./truy-van');

const DUONG_DAN_DAT_CHO = '/quan-tri/dat-cho';
const DUONG_DAN_BAO_CAO = '/quan-tri/bao-cao';

const DS_TRANG_THAI_DAT_CHO = Object.entries(TRANG_THAI.dat_cho).map(([giaTri, { nhan }]) => ({
  giaTri,
  nhan,
}));

const DS_KY_BAO_CAO = [
  { giaTri: 'day', nhan: 'Theo ngày' },
  { giaTri: 'week', nhan: 'Theo tuần' },
  { giaTri: 'month', nhan: 'Theo tháng' },
];

const ngayVietNam = (lechNgay = 0) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(
    new Date(Date.now() + lechNgay * 24 * 60 * 60 * 1000),
  );

const nhanTuyen = (t) => (t ? `${t.maTuyen}: ${t.benDi} → ${t.benDen}` : '');

/** Bọc dấu nháy kép nếu ô CSV chứa dấu phẩy, dấu nháy kép hoặc xuống dòng */
function oCsv(giaTri) {
  const s = String(giaTri ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// ---------- Q01 Tổng quan ----------

async function tongQuan(req, res) {
  const [soLieu, doanhThu7Ngay, dsSapChayRaw, dsTuyen, dsXe] = await Promise.all([
    truyVan.soLieuHomNay(),
    truyVan.doanhThu7Ngay(),
    truyVan.chuyenSapChay(6),
    layTuyenHoatDong(),
    layXeHoatDong(),
  ]);

  const tuyenMap = new Map(dsTuyen.map((t) => [t.id, t]));
  for (const id of new Set(dsSapChayRaw.map((c) => c.tuyenId))) {
    if (!tuyenMap.has(id)) tuyenMap.set(id, await layTuyenTheoId(id));
  }
  const xeMap = new Map(dsXe.map((x) => [x.id, x]));
  const soGheList = await Promise.all(dsSapChayRaw.map((c) => datVe.demGheConTrong(c.id)));

  const chuyenSapChay = dsSapChayRaw.map((c, i) => ({
    ...c,
    maTuyen: tuyenMap.get(c.tuyenId)?.maTuyen ?? `#${c.tuyenId}`,
    tenTuyen: nhanTuyen(tuyenMap.get(c.tuyenId)),
    bienSo: c.xeId ? (xeMap.get(c.xeId)?.bienSo ?? `Xe #${c.xeId}`) : 'Chưa gán',
    soGheCon: soGheList[i],
  }));

  res.render('bao-cao/views/tong-quan', {
    layout: 'quan-tri',
    tieuDe: 'Tổng quan',
    homNay: { ...soLieu, coLapDay: soLieu.lapDay !== null },
    duLieuJson: JSON.stringify(doanhThu7Ngay),
    chuyenSapChay,
    js: ['/js/tong-quan.js'],
  });
}

// ---------- Q07 Đặt chỗ ----------

function docBoLocDatCho(query) {
  const ma = String(query.ma ?? '').trim();
  const chuyenSo = Number(query.chuyenId);
  const chuyenId = Number.isInteger(chuyenSo) && chuyenSo > 0 ? chuyenSo : 0;
  const ngay = /^\d{4}-\d{2}-\d{2}$/.test(query.ngay ?? '') ? query.ngay : '';
  const trangThai = DS_TRANG_THAI_DAT_CHO.some((t) => t.giaTri === query.trangThai)
    ? query.trangThai
    : '';
  return { ma, chuyenId, ngay, trangThai };
}

function taoUrlXuatCsvDatCho(loc) {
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
  const loc = docBoLocDatCho(req.query);
  const moiTrang = 15;
  const trang = Math.max(Number.parseInt(req.query.trang, 10) || 1, 1);
  const offset = (trang - 1) * moiTrang;
  const { tong, ds } = await datVe.danhSachDatCho(loc, { limit: moiTrang, offset });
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

  res.vary('X-Requested-With');
  if (req.get('X-Requested-With') === 'XMLHttpRequest') {
    return res.render('bao-cao/views/partials/bang-dat-cho', {
      layout: false,
      ...duLieuView,
    });
  }

  return res.render('bao-cao/views/dat-cho-danh-sach', {
    layout: 'quan-tri',
    tieuDe: 'Danh sách đặt chỗ',
    urlXuatCsv: taoUrlXuatCsvDatCho(loc),
    js: ['/js/dat-cho.js'],
    ...duLieuView,
  });
}

/** Dữ liệu trang chi tiết đặt chỗ; dùng chung khi form hủy báo lỗi */
async function duLieuChiTietDatCho(req) {
  const ma = String(req.params.ma ?? '').trim();
  const datCho = ma ? await datVe.layChiTietDatCho(ma) : null;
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

/** Q07: Xuất danh sách đặt chỗ ra CSV UTF-8 có BOM cho Excel */
async function xuatCsvDatCho(req, res) {
  const loc = docBoLocDatCho(req.query);
  const { ds } = await datVe.danhSachDatCho(loc, { limit: 10000, offset: 0 });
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

// ---------- Q12 Báo cáo ----------

function docBoLocBaoCao(query) {
  const ky = ['day', 'week', 'month'].includes(query.ky) ? query.ky : 'day';
  let tuNgay = /^\d{4}-\d{2}-\d{2}$/.test(query.tuNgay ?? '') ? query.tuNgay : ngayVietNam(-29);
  let denNgay = /^\d{4}-\d{2}-\d{2}$/.test(query.denNgay ?? '') ? query.denNgay : ngayVietNam(0);
  if (denNgay < tuNgay) [tuNgay, denNgay] = [denNgay, tuNgay];
  const so = Number(query.tuyenId);
  const tuyenId = Number.isInteger(so) && so > 0 ? so : null;
  return { ky, tuNgay, denNgay, tuyenId };
}

function taoUrlXuatCsvBaoCao(loc) {
  const p = new URLSearchParams({ ky: loc.ky, tuNgay: loc.tuNgay, denNgay: loc.denNgay });
  if (loc.tuyenId) p.set('tuyenId', String(loc.tuyenId));
  return `${DUONG_DAN_BAO_CAO}/xuat-csv?${p.toString()}`;
}

function tongHopBaoCao(ketQua) {
  const tongDoanhThu = ketQua.reduce((s, d) => s + d.doanhThu, 0);
  const tongVe = ketQua.reduce((s, d) => s + d.soVe, 0);
  return { tongDoanhThu, tongVe };
}

async function trangBaoCao(req, res) {
  const loc = docBoLocBaoCao(req.query);
  const [ketQua, dsTuyen] = await Promise.all([truyVan.baoCaoTheoKy(loc), layTuyenHoatDong()]);

  res.render('bao-cao/views/bao-cao', {
    layout: 'quan-tri',
    tieuDe: 'Báo cáo doanh thu & lấp đầy',
    loc: { ...loc, tuyenId: loc.tuyenId ?? '' },
    dsKy: DS_KY_BAO_CAO,
    dsTuyen: dsTuyen.map((t) => ({ giaTri: t.id, nhan: nhanTuyen(t) })),
    ketQua: ketQua.map((d) => ({ ...d, coLapDay: d.lapDay !== null })),
    tong: tongHopBaoCao(ketQua),
    duLieuJson: JSON.stringify(ketQua),
    urlXuatCsv: taoUrlXuatCsvBaoCao(loc),
    js: ['/js/bao-cao.js'],
  });
}

async function apiBaoCao(req, res) {
  const { ky, tuNgay = ngayVietNam(-29), denNgay = ngayVietNam(0), tuyenId = null } = req.duLieu;
  if (denNgay < tuNgay) {
    throw new AppError(400, 'DU_LIEU_KHONG_HOP_LE', 'Đến ngày không được trước từ ngày');
  }
  const loc = { ky, tuNgay, denNgay, tuyenId };
  const ketQua = await truyVan.baoCaoTheoKy(loc);
  return res.json({ loc, ketQua, tong: tongHopBaoCao(ketQua) });
}

async function xuatCsvBaoCao(req, res) {
  const loc = docBoLocBaoCao(req.query);
  const ketQua = await truyVan.baoCaoTheoKy(loc);
  const tieuDe = ['Kỳ', 'Doanh thu (đồng)', 'Số vé', 'Tỉ lệ lấp đầy (%)'];
  const cacDong = [
    tieuDe.map(oCsv).join(','),
    ...ketQua.map((d) =>
      [d.ky, d.doanhThu, d.soVe, d.lapDay === null ? '' : d.lapDay].map(oCsv).join(','),
    ),
  ];

  res.type('text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="bao-cao-doanh-thu.csv"');
  res.send(`\uFEFF${cacDong.join('\r\n')}`);
}

module.exports = {
  tongQuan,
  danhSachDatCho,
  duLieuChiTietDatCho,
  chiTietDatCho,
  huyDatChoQuanTri,
  xuatCsvDatCho,
  trangBaoCao,
  apiBaoCao,
  xuatCsvBaoCao,
};
