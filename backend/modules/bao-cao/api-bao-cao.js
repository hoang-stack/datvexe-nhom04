// Module bao-cao (Trúc Đào): 3 API REST thống kê, đồ án môn Cơ sở dữ liệu (nhánh ltcsdl).
//
//   GET /api/v1/bao-cao/doanh-thu-theo-tuyen  doanh thu và số vé theo tuyến (view bc_doanh_thu)
//   GET /api/v1/bao-cao/ve-ban-theo-ngay      số vé bán theo từng ngày (view bc_doanh_thu + generate_series)
//   GET /api/v1/bao-cao/lap-day-theo-tuyen    tỷ lệ lấp đầy theo tuyến (view bc_lap_day)
//
// Cả 3 API chỉ cho quản trị (chưa đăng nhập 401, vai trò khác 403).
// Thành công: { boLoc, duLieu, tong }. Lỗi: { loi: { ma, thongBao, truong? } }.

const { Router } = require('express');
const { z } = require('zod');
const { kiemTraJson } = require('../../middlewares/kiem-tra');
const { canVaiTro } = require('../tai-khoan/phan-quyen');
const { layTuyenHoatDong, layTuyenTheoId } = require('../danh-muc/dung-chung');
const truyVan = require('./truy-van');

const router = Router();
const GOC = '/api/v1/bao-cao';
const ID_TOI_DA = 2147483647;
const SO_NGAY_TOI_DA = 366;

const boTrongThanhKhong = (schema) => z.preprocess((v) => (v === '' ? undefined : v), schema);

const ngayVietNam = (lechNgay = 0) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(
    new Date(Date.now() + lechNgay * 24 * 60 * 60 * 1000),
  );

/** Kiểm tra chuỗi YYYY-MM-DD có phải ngày lịch thật không (loại năm 0000 và 2026-02-30) */
function laNgayHopLe(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  if (Number(s.slice(0, 4)) < 1) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

const schemaNgay = (ten) =>
  boTrongThanhKhong(
    z
      .string({ error: `${ten} phải có dạng YYYY-MM-DD` })
      .trim()
      .refine(laNgayHopLe, `${ten} phải là ngày hợp lệ dạng YYYY-MM-DD`)
      .optional(),
  );

function kiemTraKhoangNgay(d, ctx) {
  const tuNgay = d.tuNgay ?? ngayVietNam(-29);
  const denNgay = d.denNgay ?? ngayVietNam(0);
  if (denNgay < tuNgay) {
    ctx.addIssue({
      code: 'custom',
      path: ['denNgay'],
      message: 'Đến ngày không được trước từ ngày',
    });
    return;
  }
  const soNgay =
    Math.round((new Date(`${denNgay}T00:00:00Z`) - new Date(`${tuNgay}T00:00:00Z`)) / 86400000) + 1;
  if (soNgay > SO_NGAY_TOI_DA) {
    ctx.addIssue({
      code: 'custom',
      path: ['denNgay'],
      message: `Khoảng ngày tối đa là ${SO_NGAY_TOI_DA} ngày`,
    });
  }
}

const schemaDoanhThuTheoTuyen = z
  .object({
    tuNgay: schemaNgay('tuNgay'),
    denNgay: schemaNgay('denNgay'),
    sapXep: z
      .enum(['doanh_thu', 'so_ve', 'ma_tuyen'], {
        error: 'sapXep chỉ nhận doanh_thu, so_ve hoặc ma_tuyen',
      })
      .default('doanh_thu'),
  })
  .superRefine(kiemTraKhoangNgay);

const schemaVeBanTheoNgay = z
  .object({
    tuNgay: schemaNgay('tuNgay'),
    denNgay: schemaNgay('denNgay'),
    tuyenId: boTrongThanhKhong(
      z.coerce
        .number({ error: 'tuyenId phải là số nguyên dương' })
        .int('tuyenId phải là số nguyên dương')
        .positive('tuyenId phải là số nguyên dương')
        .max(ID_TOI_DA, `tuyenId tối đa ${ID_TOI_DA}`)
        .optional(),
    ),
  })
  .superRefine(kiemTraKhoangNgay);

const schemaLapDayTheoTuyen = z
  .object({
    tuNgay: schemaNgay('tuNgay'),
    denNgay: schemaNgay('denNgay'),
    sapXep: z
      .enum(['lap_day', 'so_chuyen', 'ma_tuyen'], {
        error: 'sapXep chỉ nhận lap_day, so_chuyen hoặc ma_tuyen',
      })
      .default('lap_day'),
  })
  .superRefine(kiemTraKhoangNgay);

const nhanTuyen = (t) => (t ? `${t.maTuyen}: ${t.benDi} → ${t.benDen}` : '');

/** Lấy bản đồ thông tin tuyến qua module danh-muc (gồm cả tuyến đã ngừng khai thác) */
async function taoBanDoTuyen(tuyenIds) {
  const map = new Map((await layTuyenHoatDong()).map((t) => [t.id, t]));
  const thieu = [...new Set(tuyenIds.filter((id) => !map.has(id)))];
  if (thieu.length) {
    const boSung = await Promise.all(thieu.map((id) => layTuyenTheoId(id)));
    for (const t of boSung) if (t) map.set(t.id, t);
  }
  return map;
}

function ganThongTinTuyen(dong, tuyenMap) {
  const t = tuyenMap.get(dong.tuyenId);
  return {
    ...dong,
    maTuyen: t?.maTuyen ?? `#${dong.tuyenId}`,
    tenTuyen: nhanTuyen(t),
    benDi: t?.benDi ?? null,
    benDen: t?.benDen ?? null,
  };
}

async function doanhThuTheoTuyen(req, res) {
  const tuNgay = req.duLieu.tuNgay ?? ngayVietNam(-29);
  const denNgay = req.duLieu.denNgay ?? ngayVietNam(0);
  const { sapXep } = req.duLieu;

  const rows = await truyVan.doanhThuTheoTuyen({ tuNgay, denNgay });
  const tuyenMap = await taoBanDoTuyen(rows.map((r) => r.tuyenId));
  const duLieu = rows.map((r) => ganThongTinTuyen(r, tuyenMap));

  if (sapXep === 'so_ve') {
    duLieu.sort((a, b) => b.soVe - a.soVe || b.doanhThu - a.doanhThu || a.tuyenId - b.tuyenId);
  } else if (sapXep === 'ma_tuyen') {
    duLieu.sort((a, b) => a.maTuyen.localeCompare(b.maTuyen, 'vi'));
  }

  const tong = {
    doanhThu: duLieu.reduce((s, d) => s + d.doanhThu, 0),
    soVe: duLieu.reduce((s, d) => s + d.soVe, 0),
    soGiaoDich: duLieu.reduce((s, d) => s + d.soGiaoDich, 0),
  };

  res.json({ boLoc: { tuNgay, denNgay, sapXep }, duLieu, tong });
}

async function veBanTheoNgay(req, res) {
  const tuNgay = req.duLieu.tuNgay ?? ngayVietNam(-29);
  const denNgay = req.duLieu.denNgay ?? ngayVietNam(0);
  const tuyenId = req.duLieu.tuyenId ?? null;

  const duLieu = await truyVan.veBanTheoNgay({ tuNgay, denNgay, tuyenId });
  const tong = {
    soVe: duLieu.reduce((s, d) => s + d.soVe, 0),
    doanhThu: duLieu.reduce((s, d) => s + d.doanhThu, 0),
    soGiaoDich: duLieu.reduce((s, d) => s + d.soGiaoDich, 0),
  };

  res.json({ boLoc: { tuNgay, denNgay, tuyenId }, duLieu, tong });
}

async function lapDayTheoTuyen(req, res) {
  const tuNgay = req.duLieu.tuNgay ?? ngayVietNam(-29);
  const denNgay = req.duLieu.denNgay ?? ngayVietNam(0);
  const { sapXep } = req.duLieu;

  const rows = await truyVan.lapDayTheoTuyen({ tuNgay, denNgay });
  const tuyenMap = await taoBanDoTuyen(rows.map((r) => r.tuyenId));
  const duLieu = rows.map((r) => ganThongTinTuyen(r, tuyenMap));

  if (sapXep === 'so_chuyen') {
    duLieu.sort((a, b) => b.soChuyen - a.soChuyen || (b.tyLeLapDay ?? -1) - (a.tyLeLapDay ?? -1));
  } else if (sapXep === 'ma_tuyen') {
    duLieu.sort((a, b) => a.maTuyen.localeCompare(b.maTuyen, 'vi'));
  }

  const soChuyen = duLieu.reduce((s, d) => s + d.soChuyen, 0);
  const soVe = duLieu.reduce((s, d) => s + d.soVe, 0);
  const tongGhe = duLieu.reduce((s, d) => s + d.tongGhe, 0);
  const tyLeLapDay = tongGhe > 0 ? Math.round((1000 * soVe) / tongGhe) / 10 : null;

  res.json({
    boLoc: { tuNgay, denNgay, sapXep },
    duLieu,
    tong: { soChuyen, soVe, tongGhe, tyLeLapDay },
  });
}

const quanTri = canVaiTro('quan_tri');

router.get(
  `${GOC}/doanh-thu-theo-tuyen`,
  quanTri,
  kiemTraJson(schemaDoanhThuTheoTuyen, 'query'),
  doanhThuTheoTuyen,
);
router.get(
  `${GOC}/ve-ban-theo-ngay`,
  quanTri,
  kiemTraJson(schemaVeBanTheoNgay, 'query'),
  veBanTheoNgay,
);
router.get(
  `${GOC}/lap-day-theo-tuyen`,
  quanTri,
  kiemTraJson(schemaLapDayTheoTuyen, 'query'),
  lapDayTheoTuyen,
);

module.exports = router;
