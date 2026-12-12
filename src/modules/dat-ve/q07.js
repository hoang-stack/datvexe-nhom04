'use strict';

// Q07: read only from dat-ve tables. Data owned by chuyen comes from its shared API.
const db = require('../../db');
const AppError = require('../../lib/AppError');
const { layChuyen } = require('../chuyen/dung-chung');

const TRANG_THAI = new Set(['pending', 'paid', 'cancelled', 'expired', 'checked_in']);

function soNguyenKhongAm(value, fallback, max) {
  if (value === undefined || value === null || value === '') return fallback;
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < 0 || n > max) {
    throw new AppError(400, 'PHAN_TRANG_KHONG_HOP_LE', 'Tham số phân trang không hợp lệ.');
  }
  return n;
}

function ngayVietNam(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(date));
  const v = Object.fromEntries(parts.map(p => [p.type, p.value]));
  return `${v.year}-${v.month}-${v.day}`;
}

function ngayHopLe(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function taoDieuKien(loc = {}) {
  const ma = String(loc.ma ?? '').trim();
  const ngay = String(loc.ngay ?? '').trim();
  const trangThai = String(loc.trangThai ?? '').trim();
  const chuyenId =
  loc.chuyenId === null ||
  loc.chuyenId === undefined ||
  loc.chuyenId === ''
    ? 0
    : Number(loc.chuyenId);
  if (!Number.isSafeInteger(chuyenId) || chuyenId < 0) {
    throw new AppError(400, 'CHUYEN_ID_KHONG_HOP_LE', 'Mã chuyến không hợp lệ.');
  }
  if (ngay && !ngayHopLe(ngay)) {
    throw new AppError(400, 'NGAY_KHONG_HOP_LE', 'Ngày khởi hành không hợp lệ.');
  }
  if (trangThai && !TRANG_THAI.has(trangThai)) {
    throw new AppError(400, 'TRANG_THAI_KHONG_HOP_LE', 'Trạng thái đặt chỗ không hợp lệ.');
  }
  const clauses = [];
  const params = [];
  if (ma) {
    params.push(ma);
    // Literal substring match: unlike ILIKE, % and _ are ordinary characters.
    clauses.push(`POSITION(LOWER($${params.length}) IN LOWER(TRIM(d.ma_dat_cho))) > 0`);
  }
  if (chuyenId > 0) {
    params.push(chuyenId);
    clauses.push(`d.chuyen_id = $${params.length}`);
  }
  if (trangThai) {
    params.push(trangThai);
    clauses.push(`d.trang_thai = $${params.length}`);
  }
  return { where: clauses.length ? ` WHERE ${clauses.join(' AND ')}` : '', params, ngay };
}

async function danhSachDatCho(loc = {}, { limit = 15, offset = 0 } = {}) {
  const soDong = soNguyenKhongAm(limit, 15, 10000);
  const batDau = soNguyenKhongAm(offset, 0, Number.MAX_SAFE_INTEGER);
  const { where, params, ngay } = taoDieuKien(loc);
  let whereDay = where;
  const values = [...params];
  const chuyenMap = new Map();

  if (ngay) {
    // Filter by departure date BEFORE pagination/counting. Cross-module data comes
    // only from layChuyen, never a direct JOIN on chuyen.
    const { rows: ids } = await db.query(
      `SELECT DISTINCT d.chuyen_id AS id FROM dat_cho d${where}`,
      params,
    );
    const khop = [];
    // Batch lookups so a large Q07 export does not cause an unbounded burst.
    for (let i = 0; i < ids.length; i += 20) {
      const batch = ids.slice(i, i + 20);
      const list = await Promise.all(batch.map(r => layChuyen(r.id)));
      for (let j = 0; j < batch.length; j++) {
        const c = list[j];
        if (c?.gioKhoiHanh && ngayVietNam(c.gioKhoiHanh) === ngay) {
          khop.push(batch[j].id);
          chuyenMap.set(batch[j].id, c);
        }
      }
    }
    if (khop.length === 0) return { tong: 0, ds: [] };
    values.push(khop);
    whereDay += `${whereDay ? ' AND' : ' WHERE'} d.chuyen_id = ANY($${values.length}::integer[])`;
  }

  const { rows: [count] } = await db.query(
    `SELECT COUNT(*)::integer AS tong FROM dat_cho d${whereDay}`,
    values,
  );
  const tong = Number(count?.tong ?? 0);
  if (!tong || soDong === 0) return { tong, ds: [] };

  const thuTu = loc.sapXep === 'cu-nhat' ? 'ASC' : 'DESC';
  const listParams = [...values, soDong, batDau];
  const { rows } = await db.query(
    `SELECT d.ma_dat_cho AS "maDatCho", d.ho_ten AS "hoTen",
            d.so_dien_thoai AS "soDienThoai", d.chuyen_id AS "chuyenId",
            d.tong_tien AS "tongTien", d.trang_thai AS "trangThai",
            d.tao_luc AS "taoLuc", COALESCE(v.so_ghe, 0)::integer AS "soGhe"
     FROM dat_cho d
     LEFT JOIN (
       SELECT dat_cho_id, COUNT(*) AS so_ghe FROM ve GROUP BY dat_cho_id
     ) v ON v.dat_cho_id = d.id
     ${whereDay}
     ORDER BY d.tao_luc ${thuTu}, d.id ${thuTu}
     LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
    listParams,
  );

  const missing = [...new Set(rows.map(r => r.chuyenId))].filter(id => !chuyenMap.has(id));
  for (let i = 0; i < missing.length; i += 20) {
    const batch = missing.slice(i, i + 20);
    const chuyens = await Promise.all(batch.map(id => layChuyen(id)));
    batch.forEach((id, k) => chuyenMap.set(id, chuyens[k]));
  }
  return {
    tong,
    ds: rows.map(r => ({
      maDatCho: String(r.maDatCho).trim(),
      hoTen: r.hoTen ?? '',
      soDienThoai: r.soDienThoai ?? '',
      chuyenId: Number(r.chuyenId),
      gioKhoiHanh: chuyenMap.get(r.chuyenId)?.gioKhoiHanh ?? null,
      soGhe: Number(r.soGhe),
      tongTien: Number(r.tongTien),
      trangThai: r.trangThai,
      taoLuc: r.taoLuc,
    })),
  };
}

async function layChiTietDatCho(maDatCho) {
  const ma = String(maDatCho ?? '').trim().toUpperCase();
  if (!ma) return null;
  const { rows: [d] } = await db.query(
    `SELECT id, TRIM(ma_dat_cho) AS "maDatCho", ho_ten AS "hoTen",
            so_dien_thoai AS "soDienThoai", chuyen_id AS "chuyenId",
            tong_tien AS "tongTien", trang_thai AS "trangThai",
            tao_luc AS "taoLuc"
     FROM dat_cho WHERE UPPER(TRIM(ma_dat_cho)) = $1 LIMIT 1`,
    [ma],
  );
  if (!d) return null;
  const [chuyen, ve, thanhToan, exists] = await Promise.all([
    layChuyen(d.chuyenId),
    db.query('SELECT ma_ghe AS "maGhe" FROM ve WHERE dat_cho_id = $1 ORDER BY ma_ghe', [d.id]),
    db.query(`SELECT luc, phuong_thuc AS "phuongThuc", so_tien AS "soTien"
              FROM thanh_toan WHERE dat_cho_id = $1 ORDER BY luc DESC, id DESC`, [d.id]),
    db.query("SELECT to_regclass('public.dat_cho_lich_su') AS ten"),
  ]);
  let lichSu = [];
  if (exists.rows[0]?.ten) {
    const kq = await db.query(
      `SELECT luc, trang_thai AS "trangThai", ghi_chu AS "ghiChu"
       FROM dat_cho_lich_su WHERE dat_cho_id = $1 ORDER BY luc DESC, id DESC`,
      [d.id],
    );
    lichSu = kq.rows;
  }
  return {
    maDatCho: d.maDatCho,
    hoTen: d.hoTen ?? '',
    soDienThoai: d.soDienThoai ?? '',
    chuyenId: Number(d.chuyenId),
    gioKhoiHanh: chuyen?.gioKhoiHanh ?? null,
    tongTien: Number(d.tongTien),
    trangThai: d.trangThai,
    taoLuc: d.taoLuc,
    ghe: ve.rows.map(r => r.maGhe),
    thanhToan: thanhToan.rows.map(r => ({
      luc: r.luc, phuongThuc: r.phuongThuc, soTien: Number(r.soTien),
    })),
    lichSu,
  };
}

module.exports = { danhSachDatCho, layChiTietDatCho };
