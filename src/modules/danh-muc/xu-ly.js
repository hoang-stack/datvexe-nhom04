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

module.exports = {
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
