const { z } = require('zod');
const AppError = require('../../lib/AppError');
const { MUI_GIO, ngay, boDau } = require('../../lib/dinh-dang');
const chuyen = require('../chuyen/dung-chung');
const truyVan = require('./truy-van');

const schemaTim = z.string().trim().max(100).optional();
const chuan = (s) => boDau(s).toLowerCase();

async function chuyenHomNay(req, res) {
  const nguoiDung = req.session?.nguoiDung;
  const laQuanTri = nguoiDung?.vaiTro === 'quan_tri';
  const benXeId = laQuanTri ? null : nguoiDung?.benXeId;
  if (!laQuanTri && (nguoiDung?.vaiTro !== 'nhan_vien'
      || !Number.isInteger(benXeId) || benXeId <= 0)) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn chưa được phân công bến xe hợp lệ');
  }
  const ketQuaTim = schemaTim.safeParse(req.query.q);
  if (!ketQuaTim.success) {
    throw new AppError(400, 'TIM_KIEM_KHONG_HOP_LE', 'Từ khóa tìm kiếm không hợp lệ (tối đa 100 ký tự)');
  }
  const q = ketQuaTim.data ?? '';
  const homNay = new Intl.DateTimeFormat('en-CA', { timeZone: MUI_GIO }).format(new Date());

  // Chỉ gọi hợp đồng của module chuyen, không tự truy vấn bảng chuyến.
  const ds = await chuyen.layChuyenTrongNgayCuaBen(benXeId, homNay);
  const dem = await truyVan.demVeTheoChuyen(ds.map((c) => c.id));
  const tatCa = ds.map((c) => ({ ...c, ...(dem.get(c.id) ?? { daBan: 0, daSoat: 0 }) }));
  const tong = tatCa.reduce((acc, c) => ({
    daBan: acc.daBan + c.daBan,
    daSoat: acc.daSoat + c.daSoat,
  }), { daBan: 0, daSoat: 0 });
  const danhSach = tatCa.filter((c) => [
    c.id, c.tuyen.maTuyen, c.tuyen.benDi.ten, c.tuyen.benDen.ten, c.xe?.bienSo,
  ].some((v) => chuan(v).includes(chuan(q))));

  res.render('soat-ve/views/chuyen-hom-nay', {
    layout: 'quan-tri',
    tieuDe: 'Chuyến hôm nay của bến',
    ngayHienThi: ngay(`${homNay}T00:00:00+07:00`),
    phamVi: laQuanTri ? 'Tất cả các bến' : (ds[0]?.tuyen.benDi.ten ?? 'Bến được phân công'),
    tongChuyen: tatCa.length,
    tong,
    danhSach,
    q,
  });
}

module.exports = { chuyenHomNay };
