// Module chuyen (Trúc Đào): hàm cung cấp cho module khác.
// GIỮ NGUYÊN tên hàm, tham số và định dạng trả về. Muốn đổi thì nhắn group và chờ người dùng hàm đồng ý.

const {
  layTuyenHoatDong,
  layTuyenTheoId,
  layXeHoatDong,
  layXeTheoId,
  layDiemTheoIds,
} = require('../danh-muc/dung-chung');
const { demGheConTrong } = require('../dat-ve/dung-chung');
const { MUI_GIO, boDau } = require('../../lib/dinh-dang');
const truyVan = require('./truy-van');

const chuan = (s) => boDau(s).toLowerCase().trim();
const khop = (tuKhoa, ...cacTen) => cacTen.some((t) => chuan(t).includes(chuan(tuKhoa)));
const homNayVietNam = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: MUI_GIO }).format(new Date());

const KHUNG_GIO = {
  sang: (gio) => gio >= 5 && gio <= 11,
  chieu: (gio) => gio >= 12 && gio <= 17,
  toi: (gio) => gio >= 18 && gio <= 21,
  dem: (gio) => gio >= 22 || gio <= 4,
};

const SAP_XEP = {
  gio_som: (a, b) => new Date(a.gioKhoiHanh) - new Date(b.gioKhoiHanh),
  gia_thap: (a, b) => a.giaVe - b.giaVe || new Date(a.gioKhoiHanh) - new Date(b.gioKhoiHanh),
  gia_cao: (a, b) => b.giaVe - a.giaVe || new Date(a.gioKhoiHanh) - new Date(b.gioKhoiHanh),
  nhieu_ghe: (a, b) => b.soGheCon - a.soGheCon || new Date(a.gioKhoiHanh) - new Date(b.gioKhoiHanh),
};

/** Lọc các tuyến hoạt động khớp điểm đi và điểm đến (không dấu) */
async function timTuyenKhop(diemDi, diemDen) {
  if (!diemDi || !diemDen) return [];
  return (await layTuyenHoatDong()).filter(
    (t) => khop(diemDi, t.tinhDi, t.benDi) && khop(diemDen, t.tinhDen, t.benDen),
  );
}

/**
 * Tìm chuyến cho K02 và trợ lý ảo (Hoàng). Chỉ trả chuyến active, còn ghế, chưa tới giờ chạy.
 * @param {object} dieuKien
 * @param {string} dieuKien.diemDi   tên tỉnh hoặc bến, ví dụ 'TP. Hồ Chí Minh'
 * @param {string} dieuKien.diemDen
 * @param {string} dieuKien.ngay     'YYYY-MM-DD'
 * @param {object} [dieuKien.loc]    { khungGio: 'sang'|'chieu'|'toi'|'dem', giaTu, giaDen, loaiXe }
 * @param {string} [dieuKien.sapXep] 'gio_som' | 'gia_thap' | 'gia_cao' | 'nhieu_ghe'
 * @returns {Promise<Array<{id:number, maTuyen:string, benDi:string, benDen:string,
 *   gioKhoiHanh:Date, gioDenDuKien:Date, giaVe:number, loaiXe:string, soGheCon:number}>>}
 */
async function timChuyen({ diemDi, diemDen, ngay, loc = {}, sapXep = 'gio_som' } = {}) {
  if (!diemDi || !diemDen || !/^\d{4}-\d{2}-\d{2}$/.test(String(ngay ?? ''))) return [];

  const tuyen = await timTuyenKhop(diemDi, diemDen);
  if (!tuyen.length) return [];

  const tuyenMap = new Map(tuyen.map((t) => [t.id, t]));
  const [dsChuyen, dsXe] = await Promise.all([
    truyVan.timChuyenTheoTuyenVaNgay(
      tuyen.map((t) => t.id),
      ngay,
    ),
    layXeHoatDong(),
  ]);
  if (!dsChuyen.length) return [];

  const xeMap = new Map(dsXe.map((x) => [x.id, x]));
  const soGheList = await Promise.all(dsChuyen.map((c) => demGheConTrong(c.id)));

  const { khungGio, giaTu, giaDen, loaiXe } = loc ?? {};
  const kiemTraKhungGio = KHUNG_GIO[khungGio];
  const coGiaTu = giaTu !== undefined && giaTu !== null && giaTu !== '';
  const coGiaDen = giaDen !== undefined && giaDen !== null && giaDen !== '';
  const loaiXeChuan = loaiXe ? chuan(loaiXe) : '';

  const ketQua = [];
  for (let i = 0; i < dsChuyen.length; i += 1) {
    const c = dsChuyen[i];
    const soGheCon = soGheList[i];
    if (soGheCon <= 0) continue;

    const xe = xeMap.get(c.xeId);
    const tenLoaiXe = xe?.loaiXe ?? '';
    if (coGiaTu && c.giaVe < Number(giaTu)) continue;
    if (coGiaDen && c.giaVe > Number(giaDen)) continue;
    if (loaiXeChuan && !chuan(tenLoaiXe).includes(loaiXeChuan)) continue;
    if (kiemTraKhungGio && !kiemTraKhungGio(c.gio)) continue;

    const t = tuyenMap.get(c.tuyenId);
    ketQua.push({
      id: c.id,
      maTuyen: t.maTuyen,
      benDi: t.benDi,
      benDen: t.benDen,
      gioKhoiHanh: c.gioKhoiHanh,
      gioDenDuKien: c.gioDenDuKien,
      giaVe: c.giaVe,
      loaiXe: tenLoaiXe,
      soGheCon,
    });
  }

  const hamSapXep = SAP_XEP[sapXep] ?? SAP_XEP.gio_som;
  return ketQua.sort(hamSapXep);
}

/**
 * Thông tin đầy đủ một chuyến, cho K04, K05, K07, N01 (Thịnh).
 * Trả về đủ trangThai (kể cả cancelled, departed) để đọc được chuyến cũ khi in vé K07.
 * @param {number} chuyenId
 * @returns {Promise<{id:number, trangThai:string, gioKhoiHanh:Date, gioDenDuKien:Date, giaVe:number,
 *   tuyen:{id:number, maTuyen:string, benDi:{id:number, ten:string, tinhThanh:string},
 *          benDen:{id:number, ten:string, tinhThanh:string}} | null,
 *   xe:{id:number, bienSo:string, loaiXe:string, tienIch:string[], tongGhe:number} | null} | null>}
 */
async function layChuyen(chuyenId) {
  const id = Number(chuyenId);
  if (!Number.isInteger(id) || id <= 0) return null;

  const c = await truyVan.layChuyenQuanTri(id);
  if (!c) return null;

  const [t, xe] = await Promise.all([
    layTuyenTheoId(c.tuyenId),
    c.xeId ? layXeTheoId(c.xeId) : null,
  ]);

  return {
    id: c.id,
    trangThai: c.trangThai,
    gioKhoiHanh: c.gioKhoiHanh,
    gioDenDuKien: c.gioDenDuKien,
    giaVe: c.giaVe,
    tuyen: t
      ? {
          id: t.id,
          maTuyen: t.maTuyen,
          benDi: { id: t.benDiId, ten: t.benDi, tinhThanh: t.tinhDi },
          benDen: { id: t.benDenId, ten: t.benDen, tinhThanh: t.tinhDen },
        }
      : null,
    xe: xe
      ? {
          id: xe.id,
          bienSo: xe.bienSo,
          loaiXe: xe.loaiXe,
          tienIch: xe.tienIch,
          tongGhe: xe.tongGhe,
        }
      : null,
  };
}

/**
 * Điểm dừng của chuyến theo thứ tự, cho K05 chọn điểm đón/trả (Thịnh).
 * `id` là khóa chính của bảng chuyen_diem_dung (dùng cho dat_cho.diem_don_id / diem_tra_id).
 * @param {number} chuyenId
 * @returns {Promise<Array<{id:number, diemId:number, ten:string, diaChi:string, thuTu:number,
 *   gioDuKien:Date, loai:'don'|'tra'|'ca_hai'}>>}
 */
async function layDiemDungCuaChuyen(chuyenId) {
  const id = Number(chuyenId);
  if (!Number.isInteger(id) || id <= 0) return [];

  const ds = await truyVan.layDiemDungCuaChuyen(id);
  if (!ds.length) return [];

  const diemList = await layDiemTheoIds(ds.map((d) => d.diemId));
  const diemMap = new Map(diemList.map((d) => [d.id, d]));

  return ds.map((d) => {
    const info = diemMap.get(d.diemId);
    return {
      id: d.id,
      diemId: d.diemId,
      ten: info?.ten ?? '',
      diaChi: info?.diaChi ?? '',
      thuTu: d.thuTu,
      gioDuKien: d.gioDuKien,
      loai: d.loai,
    };
  });
}

/**
 * HÀM MỚI (Thịnh cần cho N01): danh sách chuyến trong ngày (giờ Việt Nam) theo bến đi.
 * Trả các chuyến ở trạng thái active, departed, completed (loại draft và cancelled),
 * sắp theo giờ khởi hành tăng dần.
 * @param {number|null|undefined} benXeId  id bến đi; truyền null/undefined để lấy tất cả các bến (cho quản trị)
 * @param {string} [ngay]                  'YYYY-MM-DD' theo giờ Việt Nam; bỏ trống mặc định hôm nay
 * @returns {Promise<Array<{id:number, trangThai:string, gioKhoiHanh:Date, gioDenDuKien:Date, giaVe:number,
 *   tuyen:{id:number, maTuyen:string, benDi:{id:number, ten:string, tinhThanh:string},
 *          benDen:{id:number, ten:string, tinhThanh:string}},
 *   xe:{id:number, bienSo:string, loaiXe:string, tongGhe:number} | null}>>}
 */
async function layChuyenTrongNgayCuaBen(benXeId, ngay) {
  const coNgay = ngay !== undefined && ngay !== null && ngay !== '';
  const ngayChuan = coNgay ? String(ngay) : homNayVietNam();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ngayChuan)) return [];

  const coBen = benXeId !== undefined && benXeId !== null && benXeId !== '';
  let idBen = null;
  if (coBen) {
    idBen = Number(benXeId);
    if (!Number.isInteger(idBen) || idBen <= 0) return [];
  }

  const tatCaTuyen = await layTuyenHoatDong();
  const dsTuyen = coBen ? tatCaTuyen.filter((t) => t.benDiId === idBen) : tatCaTuyen;
  if (!dsTuyen.length) return [];

  const tuyenMap = new Map(dsTuyen.map((t) => [t.id, t]));
  const [dsChuyen, dsXeHoatDong] = await Promise.all([
    truyVan.layChuyenTrongNgayTheoTuyen(
      dsTuyen.map((t) => t.id),
      ngayChuan,
    ),
    layXeHoatDong(),
  ]);
  if (!dsChuyen.length) return [];

  const xeMap = new Map(dsXeHoatDong.map((x) => [x.id, x]));
  const xeThieuIds = [...new Set(dsChuyen.map((c) => c.xeId).filter((id) => id && !xeMap.has(id)))];
  if (xeThieuIds.length) {
    const xeThieu = await Promise.all(xeThieuIds.map((id) => layXeTheoId(id)));
    for (const x of xeThieu) {
      if (x) xeMap.set(x.id, x);
    }
  }

  return dsChuyen.map((c) => {
    const t = tuyenMap.get(c.tuyenId);
    const xe = c.xeId ? xeMap.get(c.xeId) : null;
    return {
      id: c.id,
      trangThai: c.trangThai,
      gioKhoiHanh: c.gioKhoiHanh,
      gioDenDuKien: c.gioDenDuKien,
      giaVe: c.giaVe,
      tuyen: {
        id: t.id,
        maTuyen: t.maTuyen,
        benDi: { id: t.benDiId, ten: t.benDi, tinhThanh: t.tinhDi },
        benDen: { id: t.benDenId, ten: t.benDen, tinhThanh: t.tinhDen },
      },
      xe: xe
        ? {
            id: xe.id,
            bienSo: xe.bienSo,
            loaiXe: xe.loaiXe,
            tongGhe: xe.tongGhe,
          }
        : null,
    };
  });
}

/**
 * HÀM MỚI (21/11, Phúc cần cho Q05): xe nào trong danh sách đang có chuyến active chưa tới giờ chạy.
 * Phúc dùng để chặn đổi sơ đồ ghế hoặc chuyển xe sang bảo trì.
 * @param {number[]} xeIds
 * @returns {Promise<number[]>} id các xe đang có chuyến đang bán
 */
/**
 * HÀM MỚI (Thịnh cần cho K04–K06): khóa dòng chuyến bằng FOR UPDATE trong giao dịch của người gọi,
 * giữ thứ tự khóa `chuyen -> dat_cho -> ve`.
 * @param {import('pg').PoolClient} client
 * @param {number} id
 * @returns {Promise<{id:number, tuyenId:number, xeId:number|null, gioKhoiHanh:Date,
 *   gioDenDuKien:Date, giaVe:number, trangThai:string, lyDoHuy:string|null,
 *   gioKhoiHanhNhap:string} | null>}
 */
const { xeCoChuyenDangBan, khoaChuyen } = truyVan;
module.exports = {
  timTuyenKhop,
  timChuyen,
  layChuyen,
  layDiemDungCuaChuyen,
  layChuyenTrongNgayCuaBen,
  xeCoChuyenDangBan,
  khoaChuyen,
};
