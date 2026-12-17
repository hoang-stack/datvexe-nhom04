// Module chuyen (Trúc Đào): 5 API REST cho chuyến xe, đồ án môn Cơ sở dữ liệu (nhánh ltcsdl).
//
//   GET    /api/v1/chuyen        danh sách (quản trị): q (tìm không dấu theo mã tuyến/bến/tỉnh),
//                                tuyenId, trangThai, ngay, sapXep, trang, moiTrang
//   GET    /api/v1/chuyen/:id    chi tiết (quản trị): thông tin chuyến, tuyến, xe và danh sách điểm dừng
//   POST   /api/v1/chuyen        thêm chuyến nháp (quản trị): chép điểm dừng từ tuyến trong một giao dịch
//   PUT    /api/v1/chuyen/:id    sửa chuyến nháp (quản trị): cập nhật xe, giờ, giá và tính lại điểm dừng
//   DELETE /api/v1/chuyen/:id    xóa chuyến nháp (quản trị): chuyến đã mở bán/đã chạy trả 409
//
// Thành công: { duLieu, phanTrang? }. Lỗi: { loi: { ma, thongBao, truong? } } (xu-ly-loi.js, kiem-tra.js).
// Cả 5 API cần phiên quản trị (chưa đăng nhập 401, vai trò khác 403); POST, PUT, DELETE cần thêm
// header x-csrf-token (chongCsrf trong backend/app.js).

const { Router } = require('express');
const { z } = require('zod');
const AppError = require('../../lib/AppError');
const { boDau } = require('../../lib/dinh-dang');
const phanTrang = require('../../lib/phan-trang');
const { kiemTraJson, gomLoi } = require('../../middlewares/kiem-tra');
const { canVaiTro } = require('../tai-khoan/phan-quyen');
const {
  layTuyenHoatDong,
  layTuyenTheoId,
  layXeHoatDong,
  layXeTheoId,
  layDanhSachDiemDung,
} = require('../danh-muc/dung-chung');
const { layDiemDungCuaChuyen } = require('./dung-chung');
const truyVan = require('./truy-van');

const router = Router();
const GOC = '/api/v1/chuyen';
const ID_TOI_DA = 2147483647;

const TRANG_THAI_CHUYEN = ['draft', 'active', 'cancelled', 'departed', 'completed'];
const SAP_XEP_CHUYEN = ['gio_moi', 'gio_cu', 'gia_tang', 'gia_giam'];

const boTrongThanhKhong = (schema) => z.preprocess((v) => (v === '' ? undefined : v), schema);

/** Kiểm tra chuỗi YYYY-MM-DD có phải ngày lịch thật không (loại năm 0000 và 2026-02-30) */
function laNgayHopLe(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  if (Number(s.slice(0, 4)) < 1) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Kiểm tra chuỗi YYYY-MM-DDTHH:mm hợp lệ theo lịch và đồng hồ 24h */
function laGioKhoiHanhHopLe(s) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) return false;
  const [ngay, gioPhut] = s.split('T');
  if (!laNgayHopLe(ngay)) return false;
  const [gio, phut] = gioPhut.split(':').map(Number);
  return gio >= 0 && gio <= 23 && phut >= 0 && phut <= 59;
}

const laTuongLai = (s) => new Date(`${s}:00+07:00`) > new Date();

const schemaSoId = (ten) =>
  z.coerce
    .number({ error: `${ten} phải là số nguyên dương` })
    .int(`${ten} phải là số nguyên dương`)
    .positive(`${ten} phải là số nguyên dương`)
    .max(ID_TOI_DA, `${ten} tối đa ${ID_TOI_DA}`);

const schemaId = z.object({ id: schemaSoId('id') });

const schemaLoc = z.object({
  q: boTrongThanhKhong(z.string().trim().max(100, 'Từ khóa tối đa 100 ký tự').optional()),
  tuyenId: boTrongThanhKhong(schemaSoId('tuyenId').optional()),
  trangThai: boTrongThanhKhong(
    z
      .enum(TRANG_THAI_CHUYEN, {
        error: `trangThai chỉ nhận ${TRANG_THAI_CHUYEN.join(', ')}`,
      })
      .optional(),
  ),
  ngay: boTrongThanhKhong(
    z
      .string({ error: 'ngay phải có dạng YYYY-MM-DD' })
      .trim()
      .refine(laNgayHopLe, 'ngay phải là ngày hợp lệ dạng YYYY-MM-DD')
      .optional(),
  ),
  sapXep: z
    .enum(SAP_XEP_CHUYEN, { error: `sapXep chỉ nhận ${SAP_XEP_CHUYEN.join(', ')}` })
    .default('gio_moi'),
  trang: z.coerce
    .number({ error: 'trang phải là số nguyên từ 1' })
    .int('trang phải là số nguyên từ 1')
    .min(1, 'trang phải là số nguyên từ 1')
    .default(1),
  moiTrang: z.coerce
    .number({ error: 'moiTrang phải là số nguyên từ 1 đến 100' })
    .int('moiTrang phải là số nguyên từ 1 đến 100')
    .min(1, 'moiTrang phải là số nguyên từ 1 đến 100')
    .max(100, 'moiTrang phải là số nguyên từ 1 đến 100')
    .default(20),
});

const truongChung = {
  xeId: z.preprocess(
    (v) => (v === '' || v === null ? undefined : v),
    schemaSoId('xeId').optional(),
  ),
  gioKhoiHanh: z
    .string({ error: 'Vui lòng nhập giờ khởi hành (YYYY-MM-DDTHH:mm)' })
    .trim()
    .refine(laGioKhoiHanhHopLe, 'Giờ khởi hành phải hợp lệ theo dạng YYYY-MM-DDTHH:mm')
    .refine(laTuongLai, 'Giờ khởi hành phải ở tương lai'),
  giaVe: z.preprocess(
    (v) => (v === '' || v === null ? undefined : v),
    z.coerce
      .number({ error: 'Giá vé phải là số' })
      .int('Giá vé phải là số nguyên')
      .min(1000, 'Giá vé phải từ 1.000 đồng trở lên')
      .max(10000000, 'Giá vé tối đa 10.000.000 đồng')
      .optional(),
  ),
};

const schemaThem = z.object({
  tuyenId: schemaSoId('tuyenId'),
  ...truongChung,
});

const schemaSua = z.object(truongChung);

const khongCoChuyen = (id) => new AppError(404, 'KHONG_TIM_THAY', `Không có chuyến xe id ${id}`);
const nhanTuyen = (t) => (t ? `${t.maTuyen}: ${t.benDi} → ${t.benDen}` : '');

function traLoiTruong(res, truong) {
  return res.status(400).json({
    loi: { ma: 'DU_LIEU_KHONG_HOP_LE', thongBao: Object.values(truong)[0], truong },
  });
}

async function kiemTraXeHoatDong(xeId) {
  if (!xeId) return null;
  const dsXe = await layXeHoatDong();
  return dsXe.some((x) => x.id === xeId) ? null : 'Xe này đang bảo trì hoặc không tồn tại';
}

/** Chi tiết chuyến đầy đủ dùng chung cho GET /:id, POST và PUT */
async function layChiTietDayDu(id) {
  const c = await truyVan.layChuyenQuanTri(id);
  if (!c) return null;
  const [t, xe, diemDung] = await Promise.all([
    layTuyenTheoId(c.tuyenId),
    c.xeId ? layXeTheoId(c.xeId) : null,
    layDiemDungCuaChuyen(id),
  ]);
  return {
    id: c.id,
    tuyenId: c.tuyenId,
    tuyen: t
      ? {
          id: t.id,
          maTuyen: t.maTuyen,
          benDi: t.benDi,
          benDen: t.benDen,
          tinhDi: t.tinhDi,
          tinhDen: t.tinhDen,
        }
      : null,
    xeId: c.xeId,
    xe: xe
      ? {
          id: xe.id,
          bienSo: xe.bienSo,
          loaiXe: xe.loaiXe,
          tongGhe: xe.tongGhe,
        }
      : null,
    gioKhoiHanh: c.gioKhoiHanh,
    gioDenDuKien: c.gioDenDuKien,
    giaVe: c.giaVe,
    trangThai: c.trangThai,
    lyDoHuy: c.lyDoHuy,
    diemDung,
  };
}

/** Gắn tên tuyến, mã tuyến và biển số vào từng chuyến trong danh sách */
async function ghepThongTinDanhSach(dsChuyen) {
  if (!dsChuyen.length) return [];
  const [dsTuyen, dsXe] = await Promise.all([layTuyenHoatDong(), layXeHoatDong()]);
  const tuyenMap = new Map(dsTuyen.map((t) => [t.id, t]));
  const xeMap = new Map(dsXe.map((x) => [x.id, x]));

  const tuyenThieu = [...new Set(dsChuyen.map((c) => c.tuyenId).filter((id) => !tuyenMap.has(id)))];
  const xeThieu = [...new Set(dsChuyen.map((c) => c.xeId).filter((id) => id && !xeMap.has(id)))];

  const [tuyenBoSung, xeBoSung] = await Promise.all([
    Promise.all(tuyenThieu.map((id) => layTuyenTheoId(id))),
    Promise.all(xeThieu.map((id) => layXeTheoId(id))),
  ]);
  for (const t of tuyenBoSung) if (t) tuyenMap.set(t.id, t);
  for (const x of xeBoSung) if (x) xeMap.set(x.id, x);

  return dsChuyen.map((c) => {
    const t = tuyenMap.get(c.tuyenId);
    const x = c.xeId ? xeMap.get(c.xeId) : null;
    return {
      id: c.id,
      tuyenId: c.tuyenId,
      maTuyen: t?.maTuyen ?? `#${c.tuyenId}`,
      tenTuyen: nhanTuyen(t),
      xeId: c.xeId,
      bienSo: x?.bienSo ?? (c.xeId ? `Xe #${c.xeId}` : null),
      gioKhoiHanh: c.gioKhoiHanh,
      gioDenDuKien: c.gioDenDuKien,
      giaVe: c.giaVe,
      trangThai: c.trangThai,
      lyDoHuy: c.lyDoHuy,
    };
  });
}

const chuanTuKhoa = (s) =>
  boDau(String(s ?? ''))
    .toLowerCase()
    .trim();

/** Tìm id các tuyến khớp từ khóa q (không dấu) theo mã tuyến, tên bến đi/đến hoặc tỉnh đi/đến */
async function timTuyenIdsTheoTuKhoa(q) {
  const tuKhoa = chuanTuKhoa(q);
  const [dsHoatDong, tatCaId] = await Promise.all([
    layTuyenHoatDong(),
    truyVan.layCacTuyenIdDaCoChuyen(),
  ]);
  const tuyenMap = new Map(dsHoatDong.map((t) => [t.id, t]));
  const thieu = tatCaId.filter((id) => !tuyenMap.has(id));
  if (thieu.length) {
    const boSung = await Promise.all(thieu.map((id) => layTuyenTheoId(id)));
    for (const t of boSung) if (t) tuyenMap.set(t.id, t);
  }
  const khop = [];
  for (const t of tuyenMap.values()) {
    const cacTruong = [t.maTuyen, t.benDi, t.benDen, t.tinhDi, t.tinhDen];
    if (cacTruong.some((v) => chuanTuKhoa(v).includes(tuKhoa))) khop.push(t.id);
  }
  return khop;
}

async function danhSach(req, res) {
  const { q, tuyenId, trangThai, ngay, sapXep, trang, moiTrang } = req.duLieu;
  const tuyenIds = q ? await timTuyenIdsTheoTuKhoa(q) : undefined;
  const loc = {
    tuyenId: tuyenId ?? 0,
    tuyenIds,
    trangThai: trangThai ?? '',
    ngay: ngay ?? '',
    sapXep,
  };
  const pt = phanTrang({ tong: await truyVan.demChuyen(loc), trang, moiTrang });
  const rows = await truyVan.danhSachChuyen(loc, pt);
  res.json({
    duLieu: await ghepThongTinDanhSach(rows),
    phanTrang: { trang: pt.trang, moiTrang, tong: pt.tong, tongTrang: pt.tongTrang },
  });
}

async function chiTiet(req, res) {
  const chuyen = await layChiTietDayDu(req.duLieu.id);
  if (!chuyen) throw khongCoChuyen(req.duLieu.id);
  res.json({ duLieu: chuyen });
}

async function them(req, res) {
  const { tuyenId, xeId = null, gioKhoiHanh, giaVe } = req.duLieu;
  const tuyen = await layTuyenTheoId(tuyenId);
  if (!tuyen || tuyen.trangThai !== 'hoat_dong') {
    return traLoiTruong(res, { tuyenId: 'Tuyến này đã ngừng khai thác hoặc không tồn tại' });
  }
  const loiChonXe = await kiemTraXeHoatDong(xeId);
  if (loiChonXe) return traLoiTruong(res, { xeId: loiChonXe });

  const id = await truyVan.themChuyen({
    tuyenId,
    xeId,
    gioKhoiHanhNhap: gioKhoiHanh,
    giaVe: giaVe ?? tuyen.giaCoBan,
    thoiGianPhut: tuyen.thoiGianDuKienPhut,
    diemDung: await layDanhSachDiemDung(tuyenId),
  });
  return res
    .status(201)
    .location(`${GOC}/${id}`)
    .json({ duLieu: await layChiTietDayDu(id) });
}

async function sua(req, res) {
  const { id, xeId = null, gioKhoiHanh, giaVe } = req.duLieu;
  const cu = await truyVan.layChuyenQuanTri(id);
  if (!cu) throw khongCoChuyen(id);
  if (cu.trangThai !== 'draft') {
    throw new AppError(
      409,
      'CHUYEN_KHONG_SUA_DUOC',
      'Chỉ sửa được chuyến nháp. Chuyến đã mở bán thì hủy rồi tạo chuyến mới.',
    );
  }
  const loiChonXe = await kiemTraXeHoatDong(xeId);
  if (loiChonXe) return traLoiTruong(res, { xeId: loiChonXe });

  const tuyen = await layTuyenTheoId(cu.tuyenId);
  const ok = await truyVan.suaChuyenNhap(id, {
    xeId,
    gioKhoiHanhNhap: gioKhoiHanh,
    giaVe: giaVe ?? tuyen.giaCoBan,
    thoiGianPhut: tuyen.thoiGianDuKienPhut,
    diemDung: await layDanhSachDiemDung(cu.tuyenId),
  });
  if (!ok) {
    throw new AppError(409, 'CHUYEN_KHONG_SUA_DUOC', 'Chỉ sửa được chuyến nháp');
  }
  return res.json({ duLieu: await layChiTietDayDu(id) });
}

async function xoa(req, res) {
  const ketQua = await truyVan.xoaChuyenNhap(req.duLieu.id);
  if (ketQua === 'KHONG_TIM_THAY') throw khongCoChuyen(req.duLieu.id);
  if (ketQua === 'KHONG_PHAI_NHAP') {
    throw new AppError(
      409,
      'CHUYEN_KHONG_XOA_DUOC',
      'Chỉ xóa được chuyến nháp. Chuyến đã mở bán hoặc đã chạy không thể xóa.',
    );
  }
  res.status(204).end();
}

/** PUT cần kiểm tra cả :id lẫn body rồi gom lỗi vào cùng một phản hồi 400 */
async function kiemTraSua(req, res, next) {
  const [id, body] = await Promise.all([
    schemaId.safeParseAsync(req.params),
    schemaSua.safeParseAsync(req.body ?? {}),
  ]);
  if (id.success && body.success) {
    req.duLieu = { ...body.data, id: id.data.id };
    return next();
  }
  const truong = gomLoi([...(id.error?.issues ?? []), ...(body.error?.issues ?? [])]);
  return traLoiTruong(res, truong);
}

const quanTri = canVaiTro('quan_tri');

router.get(GOC, quanTri, kiemTraJson(schemaLoc, 'query'), danhSach);
router.get(`${GOC}/:id`, quanTri, kiemTraJson(schemaId, 'params'), chiTiet);
router.post(GOC, quanTri, kiemTraJson(schemaThem), them);
router.put(`${GOC}/:id`, quanTri, kiemTraSua, sua);
router.delete(`${GOC}/:id`, quanTri, kiemTraJson(schemaId, 'params'), xoa);

module.exports = router;
