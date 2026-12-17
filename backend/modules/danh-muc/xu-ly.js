// Module danh-muc (Phúc): handler cho từng trang.
// Handler đọc yêu cầu, gọi hàm trong truy-van.js (hoặc dung-chung.js của module khác),
// rồi res.render('danh-muc/views/<ten-view>', { ... }) hoặc res.json(...).
// Express 5 tự bắt lỗi của hàm async, không cần try/catch chỉ để gọi next(loi).

const AppError = require('../../lib/AppError');
const { doiLoiCsdl } = require('../../lib/loi-csdl');
const phanTrang = require('../../lib/phan-trang');
const truyVan = require('./truy-van');
const { layDanhSachDiemDung } = require('./dung-chung');

const DUONG_DAN_BEN_XE = '/quan-tri/ben-xe';

const laId = (giaTri) =>
  Number.isInteger(Number(giaTri)) && Number(giaTri) > 0 && Number(giaTri) <= 2147483647;

/** Đọc :id trên đường dẫn; sai định dạng thì báo 404 như không có bản ghi */
function docId(req, ten = 'bến xe') {
  if (!laId(req.params.id)) throw new AppError(404, 'KHONG_TIM_THAY', `Không tìm thấy ${ten}`);
  return Number(req.params.id);
}

/** Lỗi trùng dữ liệu từ CSDL thì trả thông báo tiếng Việt, lỗi khác thì ném tiếp */
function loiTrung(loi) {
  const daDoi = doiLoiCsdl(loi);
  if (daDoi?.ma === 'DU_LIEU_TRUNG') return daDoi.thongBao;
  throw loi;
}

// ---------- Q02 Bến xe ----------

async function danhSachBenXe(req, res) {
  const q = String(req.query.q ?? '').trim();
  const tinh = String(req.query.tinh ?? '');
  const loc = { q, tinh };
  const pt = phanTrang({
    tong: await truyVan.demBenXe(loc),
    trang: req.query.trang,
    moiTrang: 10,
    duongDan: req.path,
    query: req.query,
  });
  const dsTinh = (await truyVan.dsTinhCoBen()).map((t) => ({ giaTri: t, nhan: t }));
  res.render('danh-muc/views/ben-xe-danh-sach', {
    layout: 'quan-tri',
    tieuDe: 'Bến xe',
    q,
    tinh,
    dsTinh,
    danhSach: await truyVan.danhSachBenXe(loc, pt),
    phanTrang: pt,
    dsDiemDocDuong: await truyVan.danhSachDiem(null),
    js: ['/js/diem-don-tra.js'],
  });
}

// ---------- Q02 Điểm đón/trả (AJAX) ----------

/** POST /api/quan-tri/diem-don-tra: thêm điểm cho một bến (benXeId) hoặc điểm dọc đường */
async function themDiemApi(req, res) {
  const { benXeId, ten, loai } = req.duLieu;
  let { diaChi, tinhThanh } = req.duLieu;
  if (benXeId) {
    const benXe = await truyVan.layBenXe(benXeId);
    if (!benXe) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy bến xe');
    tinhThanh = benXe.tinhThanh;
    diaChi ||= benXe.diaChi;
  } else if (!tinhThanh || !diaChi) {
    const truong = {};
    if (!tinhThanh) truong.tinhThanh = 'Vui lòng nhập tỉnh/thành';
    if (!diaChi) truong.diaChi = 'Vui lòng nhập địa chỉ';
    return res.status(400).json({
      loi: { ma: 'DU_LIEU_KHONG_HOP_LE', thongBao: Object.values(truong)[0], truong },
    });
  }
  const diem = await truyVan.themDiem({ ten, diaChi, tinhThanh, benXeId: benXeId ?? null, loai });
  res.status(201).json({ diem });
}

/** POST /api/quan-tri/diem-don-tra/:id/xoa: điểm đang nằm trong tuyến thì trả 409 */
async function xoaDiemApi(req, res) {
  const ten = await truyVan.xoaDiem(docId(req, 'điểm đón/trả'));
  if (!ten) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy điểm đón/trả');
  res.json({ daXoa: Number(req.params.id), ten });
}

/** Dữ liệu chung của form thêm/sửa; cũng dùng khi kiemTraForm vẽ lại form báo lỗi */
async function duLieuFormBenXe(req) {
  const laSua = Boolean(req.params.id);
  return {
    layout: 'quan-tri',
    tieuDe: laSua ? 'Sửa bến xe' : 'Thêm bến xe',
    duongDanCha: [{ ten: 'Bến xe', url: DUONG_DAN_BEN_XE }],
    laSua,
    hanhDong: laSua ? `${DUONG_DAN_BEN_XE}/${req.params.id}` : DUONG_DAN_BEN_XE,
    // Khung điểm đón/trả chỉ có ở form sửa
    ...(laSua &&
      laId(req.params.id) && {
        benXeId: Number(req.params.id),
        dsDiem: await truyVan.danhSachDiem(Number(req.params.id)),
        js: ['/js/diem-don-tra.js'],
      }),
  };
}

async function formThemBenXe(req, res) {
  res.render('danh-muc/views/ben-xe-form', await duLieuFormBenXe(req));
}

async function formSuaBenXe(req, res) {
  const benXe = await truyVan.layBenXe(docId(req));
  if (!benXe) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy bến xe');
  res.render('danh-muc/views/ben-xe-form', { ...(await duLieuFormBenXe(req)), benXe });
}

/** Trùng tên trong cùng tỉnh: vẽ lại form, báo lỗi dưới ô Tên bến, giữ dữ liệu đã nhập */
async function baoTrungTen(req, res, thongBao) {
  res.status(409).render('danh-muc/views/ben-xe-form', {
    ...(await duLieuFormBenXe(req)),
    loi: { ten: thongBao },
    duLieu: req.body,
  });
}

async function themBenXe(req, res) {
  try {
    await truyVan.themBenXe(req.duLieu);
  } catch (loi) {
    return baoTrungTen(req, res, loiTrung(loi));
  }
  req.thongBao('thanh-cong', `Đã thêm ${req.duLieu.ten}`);
  res.redirect(DUONG_DAN_BEN_XE);
}

async function suaBenXe(req, res) {
  const id = docId(req);
  let daSua;
  try {
    daSua = await truyVan.suaBenXe(id, req.duLieu);
  } catch (loi) {
    return baoTrungTen(req, res, loiTrung(loi));
  }
  if (!daSua) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy bến xe');
  req.thongBao('thanh-cong', `Đã lưu ${req.duLieu.ten}`);
  res.redirect(DUONG_DAN_BEN_XE);
}

async function xoaBenXe(req, res) {
  const id = docId(req);
  let ten;
  try {
    ten = await truyVan.xoaBenXe(id);
  } catch (loi) {
    // Bến đang được dùng (tuyến, điểm dừng, nhân viên): báo lỗi ngay trên trang danh sách
    const daDoi = doiLoiCsdl(loi);
    if (daDoi?.ma !== 'DANG_DUOC_DUNG') throw loi;
    req.thongBao('loi', daDoi.thongBao);
    return res.redirect(DUONG_DAN_BEN_XE);
  }
  if (!ten) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy bến xe');
  req.thongBao('thanh-cong', `Đã xóa ${ten}`);
  res.redirect(DUONG_DAN_BEN_XE);
}

// ---------- Q03 Tuyến ----------

const DUONG_DAN_TUYEN = '/quan-tri/tuyen';
const TRANG_THAI_TUYEN = [
  { giaTri: 'hoat_dong', nhan: 'Hoạt động' },
  { giaTri: 'ngung', nhan: 'Ngừng khai thác' },
];

/** 420 -> "7 giờ", 210 -> "3 giờ 30 phút", 45 -> "45 phút" */
function thoiGianChu(phut) {
  const gio = Math.floor(phut / 60);
  const du = phut % 60;
  if (!gio) return `${du} phút`;
  return du ? `${gio} giờ ${du} phút` : `${gio} giờ`;
}

async function danhSachTuyen(req, res) {
  const q = String(req.query.q ?? '').trim();
  const trangThai = TRANG_THAI_TUYEN.some((t) => t.giaTri === req.query.trangThai)
    ? req.query.trangThai
    : '';
  const loc = { q, trangThai };
  const pt = phanTrang({
    tong: await truyVan.demTuyen(loc),
    trang: req.query.trang,
    moiTrang: 10,
    duongDan: req.path,
    query: req.query,
  });
  const danhSach = (await truyVan.danhSachTuyen(loc, pt)).map((t) => ({
    ...t,
    thoiGian: thoiGianChu(t.thoiGianDuKienPhut),
  }));
  res.render('danh-muc/views/tuyen-danh-sach', {
    layout: 'quan-tri',
    tieuDe: 'Tuyến',
    q,
    trangThai,
    dsTrangThai: TRANG_THAI_TUYEN,
    danhSach,
    phanTrang: pt,
  });
}

/** Dữ liệu chung của form thêm/sửa tuyến; form sửa có thêm khung điểm dừng */
async function duLieuFormTuyen(req) {
  const laSua = Boolean(req.params.id);
  const tuyenId = laSua && laId(req.params.id) ? Number(req.params.id) : null;
  return {
    layout: 'quan-tri',
    tieuDe: laSua ? 'Sửa tuyến' : 'Thêm tuyến',
    duongDanCha: [{ ten: 'Tuyến', url: DUONG_DAN_TUYEN }],
    laSua,
    hanhDong: laSua ? `${DUONG_DAN_TUYEN}/${req.params.id}` : DUONG_DAN_TUYEN,
    dsBen: await truyVan.dsBenChon(),
    ...(tuyenId && {
      tuyenId,
      dsDiemDung: await layDanhSachDiemDung(tuyenId),
      dsDiem: await truyVan.dsDiemChon(),
      js: ['/js/tuyen-diem-dung.js'],
    }),
  };
}

async function formThemTuyen(req, res) {
  res.render('danh-muc/views/tuyen-form', await duLieuFormTuyen(req));
}

async function formSuaTuyen(req, res) {
  const tuyen = await truyVan.layTuyen(docId(req, 'tuyến'));
  if (!tuyen) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy tuyến');
  res.render('danh-muc/views/tuyen-form', { ...(await duLieuFormTuyen(req)), tuyen });
}

/** Mã tuyến trùng: vẽ lại form, báo lỗi dưới ô Mã tuyến */
async function baoTrungMaTuyen(req, res, thongBao) {
  res.status(409).render('danh-muc/views/tuyen-form', {
    ...(await duLieuFormTuyen(req)),
    loi: { maTuyen: thongBao },
    duLieu: req.body,
  });
}

async function themTuyen(req, res) {
  try {
    await truyVan.themTuyen(req.duLieu);
  } catch (loi) {
    return baoTrungMaTuyen(req, res, loiTrung(loi));
  }
  req.thongBao('thanh-cong', `Đã thêm tuyến ${req.duLieu.maTuyen}`);
  res.redirect(DUONG_DAN_TUYEN);
}

async function suaTuyen(req, res) {
  const id = docId(req, 'tuyến');
  let daSua;
  try {
    daSua = await truyVan.suaTuyen(id, req.duLieu);
  } catch (loi) {
    return baoTrungMaTuyen(req, res, loiTrung(loi));
  }
  if (!daSua) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy tuyến');
  req.thongBao('thanh-cong', `Đã lưu tuyến ${req.duLieu.maTuyen}`);
  res.redirect(DUONG_DAN_TUYEN);
}

/** Ngừng khai thác / mở lại. Tuyến không bị xóa vì chuyến cũ còn tham chiếu. */
async function doiTrangThaiTuyen(req, res) {
  const kq = await truyVan.doiTrangThaiTuyen(docId(req, 'tuyến'));
  if (!kq) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy tuyến');
  req.thongBao(
    'thanh-cong',
    kq.trangThai === 'ngung'
      ? `Đã ngừng khai thác tuyến ${kq.maTuyen}`
      : `Đã mở lại tuyến ${kq.maTuyen}`,
  );
  res.redirect(DUONG_DAN_TUYEN);
}

/** POST /api/quan-tri/tuyen/:id/diem-dung: lưu thứ tự điểm dừng (đã kiểm tra bằng schema ở routes) */
async function luuDiemDungApi(req, res) {
  const id = docId(req, 'tuyến');
  const daLuu = await truyVan.luuDiemDung(id, req.duLieu.diemDung);
  if (!daLuu) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy tuyến');
  res.json({ diemDung: await layDanhSachDiemDung(id) });
}

// ---------- Q04 Sơ đồ ghế ----------

const DUONG_DAN_SO_DO = '/quan-tri/so-do-ghe';

/** Đánh mã ghế theo thứ tự tầng, hàng, cột: tầng dưới A01, A02...; tầng trên B01, B02... */
function danhMaGhe(viTri) {
  const dem = { 1: 0, 2: 0 };
  return [...viTri]
    .sort((a, b) => a.tang - b.tang || a.hang - b.hang || a.cot - b.cot)
    .map((v) => {
      dem[v.tang] += 1;
      return { ...v, maGhe: `${v.tang === 1 ? 'A' : 'B'}${String(dem[v.tang]).padStart(2, '0')}` };
    });
}

/**
 * Lưới để vẽ sơ đồ (trình dựng Q04 và trang xem trước): mỗi tầng một bảng hàng x cột,
 * ô có ghế thì có maGhe, ô trống là lối đi hoặc chỗ không đặt ghế.
 */
function taoLuoi({ soTang, soHang, soCot, viTri }) {
  const theoO = new Map(viTri.map((v) => [`${v.tang}-${v.hang}-${v.cot}`, v]));
  return Array.from({ length: soTang }, (_, t) => ({
    tang: t + 1,
    tenTang: soTang === 1 ? 'Một tầng' : t === 0 ? 'Tầng dưới' : 'Tầng trên',
    hang: Array.from({ length: soHang }, (__, h) => ({
      o: Array.from({ length: soCot }, (___, c) => {
        const ghe = theoO.get(`${t + 1}-${h + 1}-${c + 1}`);
        return { tang: t + 1, hang: h + 1, cot: c + 1, maGhe: ghe?.maGhe, loaiGhe: ghe?.loaiGhe };
      }),
    })),
  }));
}

/**
 * Sơ đồ đã gắn với xe có chuyến đang bán thì không cho sửa (file phân công Q04).
 * Cần hàm xeCoChuyenDangBan(xeIds) -> Promise<number[]> (id các xe có chuyến active chưa chạy)
 * của Trúc Đào trong chuyen/dung-chung.js; hàm chưa có thì tạm cho sửa.
 */
async function xeDangBanCuaSoDo(soDoId) {
  const { xeCoChuyenDangBan } = require('../chuyen/dung-chung');
  if (typeof xeCoChuyenDangBan !== 'function') return [];
  const xe = await truyVan.xeDungSoDo(soDoId);
  if (!xe.length) return [];
  const dangBan = new Set(await xeCoChuyenDangBan(xe.map((x) => x.id)));
  return xe.filter((x) => dangBan.has(x.id));
}

async function danhSachSoDo(req, res) {
  res.render('danh-muc/views/so-do-danh-sach', {
    layout: 'quan-tri',
    tieuDe: 'Sơ đồ ghế',
    danhSach: await truyVan.danhSachSoDo(),
  });
}

async function xemSoDo(req, res) {
  const soDo = await truyVan.laySoDo(docId(req, 'sơ đồ ghế'));
  if (!soDo) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy sơ đồ ghế');
  res.render('danh-muc/views/so-do-xem', {
    layout: 'quan-tri',
    tieuDe: soDo.ten,
    duongDanCha: [{ ten: 'Sơ đồ ghế', url: DUONG_DAN_SO_DO }],
    soDo,
    luoi: taoLuoi(soDo),
    dsXe: await truyVan.xeDungSoDo(soDo.id),
  });
}

/**
 * Dữ liệu form dựng sơ đồ. Khi kiemTraForm vẽ lại form báo lỗi, lấy lại lưới từ ô ẩn viTri
 * đã gửi lên để người dùng không mất các ô đã bật.
 */
async function duLieuFormSoDo(req, soDo) {
  const laSua = Boolean(req.params.id);
  let khung = soDo;
  if (!khung && req.body?.viTri) {
    let viTri;
    try {
      viTri = JSON.parse(req.body.viTri);
    } catch {
      viTri = [];
    }
    const so = (ten, nho, lon, macDinh) =>
      Math.min(Math.max(Number.parseInt(req.body[ten], 10) || macDinh, nho), lon);
    khung = {
      soTang: so('soTang', 1, 2, 1),
      soHang: so('soHang', 1, 20, 7),
      soCot: so('soCot', 1, 6, 5),
      viTri: Array.isArray(viTri)
        ? danhMaGhe(viTri.filter((v) => v && v.tang && v.hang && v.cot))
        : [],
    };
  }
  khung ??= { soTang: 1, soHang: 7, soCot: 5, viTri: [] };
  return {
    layout: 'quan-tri',
    tieuDe: laSua ? 'Sửa sơ đồ ghế' : 'Tạo sơ đồ ghế',
    duongDanCha: [{ ten: 'Sơ đồ ghế', url: DUONG_DAN_SO_DO }],
    laSua,
    hanhDong: laSua ? `${DUONG_DAN_SO_DO}/${req.params.id}` : DUONG_DAN_SO_DO,
    khung,
    luoi: taoLuoi(khung),
    moi: !soDo && !req.body?.viTri, // sơ đồ mới: JS bật sẵn mọi ô trừ cột giữa làm lối đi
    dsTang: [
      { giaTri: 1, nhan: '1 tầng' },
      { giaTri: 2, nhan: '2 tầng' },
    ],
    js: ['/js/so-do-ghe.js'],
  };
}

async function formThemSoDo(req, res) {
  res.render('danh-muc/views/so-do-form', await duLieuFormSoDo(req));
}

async function formSuaSoDo(req, res) {
  const soDo = await truyVan.laySoDo(docId(req, 'sơ đồ ghế'));
  if (!soDo) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy sơ đồ ghế');
  res.render('danh-muc/views/so-do-form', {
    ...(await duLieuFormSoDo(req, soDo)),
    soDo,
    dsXe: await truyVan.xeDungSoDo(soDo.id),
    dsXeDangBan: await xeDangBanCuaSoDo(soDo.id),
  });
}

async function luuSoDo(req, res) {
  const id = req.params.id ? docId(req, 'sơ đồ ghế') : null;
  if (id) {
    const dangBan = await xeDangBanCuaSoDo(id);
    if (dangBan.length) {
      req.thongBao(
        'loi',
        `Sơ đồ đang dùng cho xe có chuyến đang bán (${dangBan.map((x) => x.bienSo).join(', ')}), không sửa được`,
      );
      return res.redirect(`${DUONG_DAN_SO_DO}/${id}/sua`);
    }
  }
  const duLieu = { ...req.duLieu, viTri: danhMaGhe(req.duLieu.viTri) };
  let soDoId;
  try {
    soDoId = await truyVan.luuSoDo(id, duLieu);
  } catch (loi) {
    return res.status(409).render('danh-muc/views/so-do-form', {
      ...(await duLieuFormSoDo(req)),
      loi: { ten: loiTrung(loi) },
      duLieu: req.body,
    });
  }
  if (!soDoId) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy sơ đồ ghế');
  req.thongBao('thanh-cong', `Đã lưu sơ đồ ${duLieu.ten} (${duLieu.viTri.length} ghế)`);
  res.redirect(`${DUONG_DAN_SO_DO}/${soDoId}`);
}

async function xoaSoDo(req, res) {
  let ten;
  try {
    ten = await truyVan.xoaSoDo(docId(req, 'sơ đồ ghế'));
  } catch (loi) {
    const daDoi = doiLoiCsdl(loi);
    if (daDoi?.ma !== 'DANG_DUOC_DUNG') throw loi;
    req.thongBao('loi', daDoi.thongBao);
    return res.redirect(DUONG_DAN_SO_DO);
  }
  if (!ten) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy sơ đồ ghế');
  req.thongBao('thanh-cong', `Đã xóa sơ đồ ${ten}`);
  res.redirect(DUONG_DAN_SO_DO);
}

// ---------- Q05 Xe ----------

const DUONG_DAN_XE = '/quan-tri/xe';
const TRANG_THAI_XE = [
  { giaTri: 'hoat_dong', nhan: 'Hoạt động' },
  { giaTri: 'bao_tri', nhan: 'Bảo trì' },
];
const TIEN_ICH = ['Wifi', 'Nước uống', 'Chăn đắp', 'Cổng sạc USB', 'Nhà vệ sinh', 'Tivi'];

/** Xe có chuyến đang bán (cần hàm xeCoChuyenDangBan của Trúc Đào; chưa có thì coi như không) */
async function xeDangBan(xeId) {
  const { xeCoChuyenDangBan } = require('../chuyen/dung-chung');
  if (typeof xeCoChuyenDangBan !== 'function') return false;
  return (await xeCoChuyenDangBan([xeId])).includes(xeId);
}

async function danhSachXe(req, res) {
  const q = String(req.query.q ?? '').trim();
  const trangThai = TRANG_THAI_XE.some((t) => t.giaTri === req.query.trangThai)
    ? req.query.trangThai
    : '';
  const loc = { q, trangThai };
  const pt = phanTrang({
    tong: await truyVan.demXe(loc),
    trang: req.query.trang,
    moiTrang: 10,
    duongDan: req.path,
    query: req.query,
  });
  res.render('danh-muc/views/xe-danh-sach', {
    layout: 'quan-tri',
    tieuDe: 'Xe',
    q,
    trangThai,
    dsTrangThai: TRANG_THAI_XE,
    danhSach: await truyVan.danhSachXe(loc, pt),
    phanTrang: pt,
  });
}

/** Dữ liệu chung form thêm/sửa xe. tienIchDaChon lấy từ dữ liệu vừa gửi (khi báo lỗi) hoặc của xe. */
async function duLieuFormXe(req, xe) {
  const laSua = Boolean(req.params.id);
  let daChon = xe?.tienIch ?? [];
  if (req.body?.tienIch !== undefined) daChon = [req.body.tienIch].flat();
  return {
    layout: 'quan-tri',
    tieuDe: laSua ? 'Sửa xe' : 'Thêm xe',
    duongDanCha: [{ ten: 'Xe', url: DUONG_DAN_XE }],
    laSua,
    hanhDong: laSua ? `${DUONG_DAN_XE}/${req.params.id}` : DUONG_DAN_XE,
    dsSoDo: await truyVan.dsSoDoChon(),
    dsTrangThai: TRANG_THAI_XE,
    dsTienIch: TIEN_ICH.map((ten, i) => ({ ten, ma: `tien-ich-${i}`, chon: daChon.includes(ten) })),
    trangThaiChon: req.body?.trangThai ?? xe?.trangThai ?? 'hoat_dong',
  };
}

async function formThemXe(req, res) {
  res.render('danh-muc/views/xe-form', await duLieuFormXe(req));
}

async function formSuaXe(req, res) {
  const xe = await truyVan.layXe(docId(req, 'xe'));
  if (!xe) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy xe');
  res.render('danh-muc/views/xe-form', { ...(await duLieuFormXe(req, xe)), xe });
}

async function baoTrungBienSo(req, res, thongBao) {
  res.status(409).render('danh-muc/views/xe-form', {
    ...(await duLieuFormXe(req)),
    loi: { bienSo: thongBao },
    duLieu: req.body,
  });
}

async function themXe(req, res) {
  try {
    await truyVan.themXe(req.duLieu);
  } catch (loi) {
    return baoTrungBienSo(req, res, loiTrung(loi));
  }
  req.thongBao('thanh-cong', `Đã thêm xe ${req.duLieu.bienSo}`);
  res.redirect(DUONG_DAN_XE);
}

async function suaXe(req, res) {
  const id = docId(req, 'xe');
  const cu = await truyVan.layXe(id);
  if (!cu) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy xe');
  const doiSoDo = cu.soDoGheId !== req.duLieu.soDoGheId;
  const sangBaoTri = cu.trangThai !== 'bao_tri' && req.duLieu.trangThai === 'bao_tri';
  if ((doiSoDo || sangBaoTri) && (await xeDangBan(id))) {
    req.thongBao(
      'loi',
      `Xe ${cu.bienSo} có chuyến đang bán, không đổi sơ đồ hoặc chuyển bảo trì được`,
    );
    return res.redirect(`${DUONG_DAN_XE}/${id}/sua`);
  }
  try {
    await truyVan.suaXe(id, req.duLieu);
  } catch (loi) {
    return baoTrungBienSo(req, res, loiTrung(loi));
  }
  req.thongBao('thanh-cong', `Đã lưu xe ${req.duLieu.bienSo}`);
  res.redirect(DUONG_DAN_XE);
}

/** Chuyển bảo trì hoặc hoạt động lại (nút trên danh sách) */
async function doiTrangThaiXe(req, res) {
  const id = docId(req, 'xe');
  const cu = await truyVan.layXe(id);
  if (!cu) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy xe');
  const moi = cu.trangThai === 'hoat_dong' ? 'bao_tri' : 'hoat_dong';
  if (moi === 'bao_tri' && (await xeDangBan(id))) {
    req.thongBao('loi', `Xe ${cu.bienSo} có chuyến đang bán, chưa chuyển bảo trì được`);
    return res.redirect(DUONG_DAN_XE);
  }
  await truyVan.datTrangThaiXe(id, moi);
  req.thongBao(
    'thanh-cong',
    moi === 'bao_tri' ? `Đã chuyển xe ${cu.bienSo} sang bảo trì` : `Xe ${cu.bienSo} hoạt động lại`,
  );
  res.redirect(DUONG_DAN_XE);
}

module.exports = {
  TIEN_ICH,
  danhSachXe,
  duLieuFormXe,
  formThemXe,
  formSuaXe,
  themXe,
  suaXe,
  doiTrangThaiXe,
  danhMaGhe,
  taoLuoi,
  danhSachSoDo,
  xemSoDo,
  duLieuFormSoDo,
  formThemSoDo,
  formSuaSoDo,
  luuSoDo,
  xoaSoDo,
  danhSachTuyen,
  duLieuFormTuyen,
  formThemTuyen,
  formSuaTuyen,
  themTuyen,
  suaTuyen,
  doiTrangThaiTuyen,
  luuDiemDungApi,
  thoiGianChu,
  themDiemApi,
  xoaDiemApi,
  danhSachBenXe,
  duLieuFormBenXe,
  formThemBenXe,
  formSuaBenXe,
  themBenXe,
  suaBenXe,
  xoaBenXe,
};
