// Module noi-dung (Phúc): handler cho từng trang.
// Handler đọc yêu cầu, gọi hàm trong truy-van.js (hoặc dung-chung.js của module khác),
// rồi res.render('noi-dung/views/<ten-view>', { ... }) hoặc res.json(...).
// Express 5 tự bắt lỗi của hàm async, không cần try/catch chỉ để gọi next(loi).

const AppError = require('../../lib/AppError');
const { taoSlug } = require('../../lib/dinh-dang');
const { doiLoiCsdl } = require('../../lib/loi-csdl');
const phanTrang = require('../../lib/phan-trang');
const { xoaAnh, boAnhVuaTai } = require('./anh');
const { layTinMoi } = require('./dung-chung');
const truyVan = require('./truy-van');

const laId = (giaTri) =>
  Number.isInteger(Number(giaTri)) && Number(giaTri) > 0 && Number(giaTri) <= 2147483647;

/** Đọc :id trên đường dẫn; sai định dạng thì báo 404 như không có bản ghi */
function docId(req, ten) {
  if (!laId(req.params.id)) throw new AppError(404, 'KHONG_TIM_THAY', `Không tìm thấy ${ten}`);
  return Number(req.params.id);
}

/** Lỗi trùng dữ liệu từ CSDL thì trả thông báo tiếng Việt, lỗi khác thì ném tiếp */
function loiTrung(loi) {
  const daDoi = doiLoiCsdl(loi);
  if (daDoi?.ma === 'DU_LIEU_TRUNG') return daDoi.thongBao;
  throw loi;
}

// CSS, JS của khung soạn nội dung và ô ảnh
const CSS_SOAN = ['/css/soan-noi-dung.css'];
const JS_SOAN = '/js/soan-noi-dung.js';
const JS_ANH = '/js/xem-truoc-anh.js';

// ---------- Q08 Tin tức (quản trị) ----------

const DUONG_DAN_TIN = '/quan-tri/tin-tuc';
const VIEW_FORM_TIN = 'noi-dung/views/tin-tuc-form';
const TRANG_THAI_TIN = [
  { giaTri: 'nhap', nhan: 'Nháp' },
  { giaTri: 'da_dang', nhan: 'Đã đăng' },
];

async function danhSachTin(req, res) {
  const q = String(req.query.q ?? '').trim();
  const trangThai = TRANG_THAI_TIN.some((t) => t.giaTri === req.query.trangThai)
    ? req.query.trangThai
    : '';
  const loc = { q, trangThai };
  const pt = phanTrang({
    tong: await truyVan.demTin(loc),
    trang: req.query.trang,
    moiTrang: 10,
    duongDan: req.path,
    query: req.query,
  });
  res.render('noi-dung/views/tin-tuc-danh-sach', {
    layout: 'quan-tri',
    tieuDe: 'Tin tức',
    css: CSS_SOAN,
    q,
    trangThai,
    dsTrangThai: TRANG_THAI_TIN,
    danhSach: await truyVan.danhSachTin(loc, pt),
    phanTrang: pt,
  });
}

/** Dữ liệu chung của form viết/sửa tin */
async function duLieuFormTin(req) {
  const laSua = Boolean(req.params.id);
  const tin = laSua ? await truyVan.layTin(docId(req, 'tin')) : null;
  if (laSua && !tin) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy tin');
  return {
    layout: 'quan-tri',
    tieuDe: laSua ? 'Sửa tin' : 'Viết tin',
    duongDanCha: [{ ten: 'Tin tức', url: DUONG_DAN_TIN }],
    hanhDong: laSua ? `${DUONG_DAN_TIN}/${req.params.id}` : DUONG_DAN_TIN,
    tin,
    dangDang: tin?.trangThai === 'da_dang',
    loiAnh: req.loiAnh,
    css: CSS_SOAN,
    js: [JS_SOAN, JS_ANH],
  };
}

async function formTin(req, res) {
  res.render(VIEW_FORM_TIN, await duLieuFormTin(req));
}

/** Cho kiemTraForm khi form sai: bỏ ảnh vừa tải (trình duyệt bắt chọn lại ảnh) rồi vẽ lại form */
async function formTinSai(req) {
  await boAnhVuaTai(req);
  return duLieuFormTin(req);
}

async function veLaiFormTin(req, res, status, loi = {}) {
  res.status(status).render(VIEW_FORM_TIN, { ...(await formTinSai(req)), loi, duLieu: req.body });
}

/** POST /quan-tri/tin-tuc (thêm) và /quan-tri/tin-tuc/:id (sửa) */
async function luuTin(req, res) {
  if (req.loiAnh) return veLaiFormTin(req, res, 400);
  const { boAnh, ...duLieu } = req.duLieu;
  const slug = taoSlug(duLieu.tieuDe);
  let anhCu = null;

  try {
    if (req.params.id) {
      const id = docId(req, 'tin');
      const cu = await truyVan.layTin(id);
      if (!cu) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy tin');
      const anh = req.file?.filename ?? (boAnh ? null : cu.anh);
      await truyVan.suaTin(id, { ...duLieu, slug, anh });
      if (cu.anh !== anh) anhCu = cu.anh;
    } else {
      await truyVan.themTin({ ...duLieu, slug, anh: req.file?.filename ?? null });
    }
  } catch (loi) {
    await boAnhVuaTai(req);
    return veLaiFormTin(req, res, 409, { tieuDe: loiTrung(loi) });
  }

  await xoaAnh(anhCu); // xóa ảnh cũ sau khi đã lưu xong
  const viec = duLieu.trangThai === 'da_dang' ? 'Đã đăng tin' : 'Đã lưu nháp';
  req.thongBao('thanh-cong', `${viec} "${duLieu.tieuDe}"`);
  return res.redirect(DUONG_DAN_TIN);
}

async function xoaTin(req, res) {
  const daXoa = await truyVan.xoaTin(docId(req, 'tin'));
  if (!daXoa) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy tin');
  await xoaAnh(daXoa.anh);
  req.thongBao('thanh-cong', `Đã xóa tin "${daXoa.tieuDe}"`);
  res.redirect(DUONG_DAN_TIN);
}

// ---------- K09 Tin tức (khách) ----------

const TIN_MOI_TRANG = 6;

async function trangTin(soTrang) {
  const pt = phanTrang({
    tong: await truyVan.demTinDaDang(),
    trang: soTrang,
    moiTrang: TIN_MOI_TRANG,
  });
  return {
    danhSach: await truyVan.danhSachTinDaDang(pt),
    trang: pt.trang,
    trangSau: pt.trang < pt.tongTrang ? pt.trang + 1 : null,
  };
}

/** Tắt JavaScript thì nút Xem thêm là link ?trang=2, vẫn xem được hết tin */
async function tinTuc(req, res) {
  res.render('noi-dung/views/tin-tuc', {
    tieuDe: 'Tin tức',
    ...(await trangTin(req.query.trang)),
    js: ['/js/tin-tuc.js'],
  });
}

/** GET /api/tin-tuc?trang=2: trả { html, trangSau } cho nút Xem thêm */
async function tinTucApi(req, res) {
  const { danhSach, trangSau, trang } = await trangTin(req.duLieu.trang);
  // Số trang quá lớn thì phanTrang kéo về trang cuối: không trả lại tin đã hiện
  if (trang !== req.duLieu.trang) return res.json({ html: '', trangSau: null });
  const html = await new Promise((xong, hong) => {
    res.render('noi-dung/views/tin-tuc-them', { layout: false, danhSach }, (loi, chuoi) =>
      loi ? hong(loi) : xong(chuoi),
    );
  });
  return res.json({ html, trangSau });
}

async function chiTietTin(req, res) {
  const tin = await truyVan.layTinDaDang(req.params.slug);
  if (!tin) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy trang bạn yêu cầu');
  const tinKhac = (await layTinMoi(4)).filter((t) => t.id !== tin.id).slice(0, 3);
  res.render('noi-dung/views/tin-tuc-chi-tiet', { tieuDe: tin.tieuDe, tin, tinKhac });
}

module.exports = {
  danhSachTin,
  formTin,
  formTinSai,
  luuTin,
  xoaTin,
  tinTuc,
  tinTucApi,
  chiTietTin,
};
