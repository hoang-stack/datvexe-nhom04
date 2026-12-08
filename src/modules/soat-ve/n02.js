const { z } = require('zod');
const db = require('../../db');
const AppError = require('../../lib/AppError');
const { MUI_GIO, boDau } = require('../../lib/dinh-dang');
const chuyen = require('../chuyen/dung-chung');
const { xacMinhQr } = require('../dat-ve/k07');
const truyVan = require('./truy-van');

const schemaId = z.string().regex(/^[1-9][0-9]{0,9}$/).transform(Number).refine((n) => n <= 2147483647);
const schemaSoat = z.object({ maVe: z.string().trim().min(1, 'Vui lòng nhập mã vé').max(100) });
const ngayVN = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: MUI_GIO }).format(new Date(d));
const chuan = (s) => boDau(s).toLowerCase();

async function chuyenDuocPhep(req) {
  const id = schemaId.safeParse(req.params.id);
  if (!id.success) throw new AppError(400, 'CHUYEN_KHONG_HOP_LE', 'Mã chuyến không hợp lệ.');
  const nv = req.session?.nguoiDung;
  if (!nv || !Number.isInteger(nv.id) || nv.id <= 0 || !['quan_tri', 'nhan_vien'].includes(nv.vaiTro)) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền soát vé.');
  }
  const c = await chuyen.layChuyen(id.data);
  if (!c?.tuyen || (nv.vaiTro === 'nhan_vien' && (!Number.isInteger(nv.benXeId) || nv.benXeId <= 0 || nv.benXeId !== c.tuyen.benDi.id))) {
    throw new AppError(404, 'KHONG_TIM_THAY_CHUYEN', 'Không tìm thấy chuyến trong phạm vi của bạn.');
  }
  if (ngayVN(c.gioKhoiHanh) !== ngayVN(new Date()) || !['active', 'departed', 'completed'].includes(c.trangThai)) {
    throw new AppError(404, 'KHONG_TIM_THAY_CHUYEN', 'Chuyến không thuộc danh sách hôm nay.');
  }
  return c;
}

async function danhSach(req, res) {
  const c = await chuyenDuocPhep(req);
  const tim = z.string().trim().max(100).optional().safeParse(req.query.q);
  if (!tim.success) throw new AppError(400, 'TIM_KIEM_KHONG_HOP_LE', 'Từ khóa không hợp lệ.');
  const q = tim.data ?? '';
  const tatCa = await truyVan.layHanhKhach(c.id);
  res.render('soat-ve/views/hanh-khach', {
    layout: 'quan-tri', tieuDe: 'Danh sách hành khách và soát vé', chuyen: c, q,
    coTheSoat: c.trangThai === 'active' && new Date(c.gioKhoiHanh) > new Date(),
    daBan: tatCa.length, daSoat: tatCa.filter((v) => v.trangThai === 'checked_in').length,
    danhSach: tatCa.filter((v) => [v.id, v.maGhe, v.hoTen, v.maDatCho].some((s) => chuan(s).includes(chuan(q)))),
    js: ['/js/soat-ve-qr.js'],
  });
}

async function soatVe(req, res) {
  const c = await chuyenDuocPhep(req);
  const duLieu = schemaSoat.safeParse(req.body);
  if (!duLieu.success) throw new AppError(400, 'MA_VE_KHONG_HOP_LE', 'Vui lòng nhập mã vé hoặc QR hợp lệ.');
  const ma = duLieu.data.maVe;
  let veId;
  const qr = /^DVX1:([1-9][0-9]{0,9}):[a-f0-9]{64}$/.exec(ma);
  if (qr) {
    const id = schemaId.safeParse(qr[1]);
    if (!id.success || !(await xacMinhQr(ma)).hopLe) {
      throw new AppError(400, 'QR_KHONG_HOP_LE', 'Mã QR không hợp lệ.');
    }
    veId = id.data;
  } else {
    const id = schemaId.safeParse(ma);
    if (!id.success) throw new AppError(400, 'MA_VE_KHONG_HOP_LE', 'Mã vé hoặc QR không hợp lệ.');
    veId = id.data;
  }
  await db.giaoDich(async (client) => {
    const khoa = await chuyen.khoaChuyen(client, c.id);
    // Kiểm tra lại trạng thái, ngày và tuyến sau khi lấy khóa; không dùng dữ liệu cũ để cập nhật.
    if (!khoa || khoa.tuyenId !== c.tuyen.id || khoa.trangThai !== 'active'
        || ngayVN(khoa.gioKhoiHanh) !== ngayVN(new Date()) || new Date(khoa.gioKhoiHanh) <= new Date()) {
      throw new AppError(409, 'CHUYEN_KHONG_THE_SOAT', 'Chuyến không còn được phép soát vé.');
    }
    await truyVan.ghiNhanSoatVe(client, c.id, veId, req.session.nguoiDung.id);
  });
  req.thongBao('thanh-cong', `Đã soát vé #${veId}.`);
  res.redirect(303, `/nhan-vien/chuyen/${c.id}`);
}

module.exports = { danhSach, soatVe };
