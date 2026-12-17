// Module noi-dung (Phúc): handler cho từng trang.
// Handler đọc yêu cầu, gọi hàm trong truy-van.js (hoặc dung-chung.js của module khác),
// rồi res.render('noi-dung/views/<ten-view>', { ... }) hoặc res.json(...).
// Express 5 tự bắt lỗi của hàm async, không cần try/catch chỉ để gọi next(loi).

const AppError = require('../../lib/AppError');
const { taoSlug } = require('../../lib/dinh-dang');
const { doiLoiCsdl } = require('../../lib/loi-csdl');
const { guiMailTheoMau } = require('../../lib/mail');
const phanTrang = require('../../lib/phan-trang');
const { layTuyenHoatDong, layXeHoatDong } = require('../danh-muc/dung-chung');
const { xoaAnh, boAnhVuaTai } = require('./anh');
const { layChinhSach, layTinMoi, layKhuyenMaiDangChay } = require('./dung-chung');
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

// ---------- Q09 Khuyến mãi (quản trị) ----------

const DUONG_DAN_KM = '/quan-tri/khuyen-mai';
const VIEW_FORM_KM = 'noi-dung/views/khuyen-mai-form';
const HIEN_THI_KM = [
  { giaTri: 'hien', nhan: 'Hiện' },
  { giaTri: 'an', nhan: 'Ẩn' },
];

async function danhSachKhuyenMai(req, res) {
  const q = String(req.query.q ?? '').trim();
  res.render('noi-dung/views/khuyen-mai-danh-sach', {
    layout: 'quan-tri',
    tieuDe: 'Khuyến mãi',
    q,
    danhSach: await truyVan.danhSachKhuyenMai(q),
  });
}

/** Dữ liệu chung của form thêm/sửa khuyến mãi */
async function duLieuFormKhuyenMai(req) {
  const laSua = Boolean(req.params.id);
  const khuyenMai = laSua ? await truyVan.layKhuyenMai(docId(req, 'khuyến mãi')) : null;
  if (laSua && !khuyenMai) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy khuyến mãi');
  return {
    layout: 'quan-tri',
    tieuDe: laSua ? 'Sửa khuyến mãi' : 'Thêm khuyến mãi',
    duongDanCha: [{ ten: 'Khuyến mãi', url: DUONG_DAN_KM }],
    hanhDong: laSua ? `${DUONG_DAN_KM}/${req.params.id}` : DUONG_DAN_KM,
    khuyenMai,
    dsHienThi: HIEN_THI_KM,
    hienThiChon: req.body?.trangThai ?? khuyenMai?.trangThai ?? 'hien',
    loiAnh: req.loiAnh,
    js: [JS_ANH],
  };
}

async function formKhuyenMai(req, res) {
  res.render(VIEW_FORM_KM, await duLieuFormKhuyenMai(req));
}

async function formKhuyenMaiSai(req) {
  await boAnhVuaTai(req);
  return duLieuFormKhuyenMai(req);
}

/** POST /quan-tri/khuyen-mai (thêm) và /quan-tri/khuyen-mai/:id (sửa) */
async function luuKhuyenMai(req, res) {
  if (req.loiAnh) {
    return res
      .status(400)
      .render(VIEW_FORM_KM, { ...(await formKhuyenMaiSai(req)), duLieu: req.body });
  }
  const { boAnh, ...duLieu } = req.duLieu;
  let anhCu = null;
  try {
    if (req.params.id) {
      const id = docId(req, 'khuyến mãi');
      const cu = await truyVan.layKhuyenMai(id);
      if (!cu) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy khuyến mãi');
      const anh = req.file?.filename ?? (boAnh ? null : cu.anh);
      await truyVan.suaKhuyenMai(id, { ...duLieu, anh });
      if (cu.anh !== anh) anhCu = cu.anh;
    } else {
      await truyVan.themKhuyenMai({ ...duLieu, anh: req.file?.filename ?? null });
    }
  } catch (loi) {
    await boAnhVuaTai(req);
    throw loi;
  }
  await xoaAnh(anhCu); // xóa ảnh cũ sau khi đã lưu xong
  req.thongBao('thanh-cong', `Đã lưu khuyến mãi "${duLieu.tieuDe}"`);
  return res.redirect(DUONG_DAN_KM);
}

async function xoaKhuyenMai(req, res) {
  const daXoa = await truyVan.xoaKhuyenMai(docId(req, 'khuyến mãi'));
  if (!daXoa) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy khuyến mãi');
  await xoaAnh(daXoa.anh);
  req.thongBao('thanh-cong', `Đã xóa khuyến mãi "${daXoa.tieuDe}"`);
  res.redirect(DUONG_DAN_KM);
}

async function doiThuTuKhuyenMai(req, res) {
  const { huong } = req.body ?? {};
  if (!['len', 'xuong'].includes(huong))
    throw new AppError(400, 'DU_LIEU_KHONG_HOP_LE', 'Hướng sắp xếp không hợp lệ');
  if (!(await truyVan.doiThuTuKhuyenMai(docId(req, 'khuyến mãi'), huong)))
    throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy khuyến mãi');
  res.redirect(DUONG_DAN_KM);
}

// ---------- K10 Khuyến mãi (khách) ----------

async function khuyenMai(req, res) {
  res.render('noi-dung/views/khuyen-mai', {
    tieuDe: 'Khuyến mãi',
    danhSach: await layKhuyenMaiDangChay(),
  });
}

// ---------- Q10 Câu hỏi thường gặp (quản trị) ----------

const DUONG_DAN_NOI_DUNG = '/quan-tri/noi-dung';
const CHA_NOI_DUNG = [{ ten: 'FAQ và chính sách', url: DUONG_DAN_NOI_DUNG }];

async function danhSachCauHoi(req, res) {
  res.render('noi-dung/views/cau-hoi-danh-sach', {
    layout: 'quan-tri',
    tieuDe: 'FAQ và chính sách',
    dsNhom: await truyVan.cauHoiTheoNhom(),
    js: ['/js/sap-cau-hoi.js'],
  });
}

/** Dữ liệu chung của form thêm/sửa câu hỏi */
async function duLieuFormCauHoi(req) {
  const laSua = Boolean(req.params.id);
  const cauHoi = laSua ? await truyVan.layCauHoi(docId(req, 'câu hỏi')) : null;
  if (laSua && !cauHoi) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy câu hỏi');
  const goc = `${DUONG_DAN_NOI_DUNG}/cau-hoi`;
  return {
    layout: 'quan-tri',
    tieuDe: laSua ? 'Sửa câu hỏi' : 'Thêm câu hỏi',
    duongDanCha: CHA_NOI_DUNG,
    hanhDong: laSua ? `${goc}/${req.params.id}` : goc,
    cauHoi,
    dsTenNhom: (await truyVan.cauHoiTheoNhom()).map((n) => n.nhom),
  };
}

async function formCauHoi(req, res) {
  res.render('noi-dung/views/cau-hoi-form', await duLieuFormCauHoi(req));
}

/** POST /quan-tri/noi-dung/cau-hoi (thêm) và /quan-tri/noi-dung/cau-hoi/:id (sửa) */
async function luuCauHoi(req, res) {
  if (!req.params.id) await truyVan.themCauHoi(req.duLieu);
  else if (!(await truyVan.suaCauHoi(docId(req, 'câu hỏi'), req.duLieu)))
    throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy câu hỏi');
  req.thongBao('thanh-cong', `Đã lưu câu hỏi "${req.duLieu.cauHoi}"`);
  res.redirect(DUONG_DAN_NOI_DUNG);
}

async function xoaCauHoi(req, res) {
  const daXoa = await truyVan.xoaCauHoi(docId(req, 'câu hỏi'));
  if (!daXoa) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy câu hỏi');
  req.thongBao('thanh-cong', `Đã xóa câu hỏi "${daXoa.cauHoi}"`);
  res.redirect(DUONG_DAN_NOI_DUNG);
}

/** POST /api/quan-tri/cau-hoi/thu-tu */
async function luuThuTuCauHoiApi(req, res) {
  if (!(await truyVan.luuThuTuCauHoi(req.duLieu.ids)))
    throw new AppError(409, 'DU_LIEU_CU', 'Danh sách vừa thay đổi, vui lòng tải lại trang');
  res.json({ thongBao: 'Đã lưu thứ tự' });
}

// ---------- Q10 Chính sách (quản trị) ----------

const DUONG_DAN_CS = `${DUONG_DAN_NOI_DUNG}/chinh-sach`;
const VIEW_CS = 'noi-dung/views/chinh-sach-quan-tri';
// Trang khác (K03, chân trang) và dữ liệu mẫu đang liên kết tới nên không cho xóa
const CS_GOC = ['huy-ve', 'hoan-tien', 'hanh-ly', 'bao-mat'];

/** Không có slug (hoặc 'them') là thêm mới */
async function duLieuFormChinhSach(req) {
  const { slug } = req.params;
  const chinhSach = slug ? await layChinhSach(slug) : null;
  if (slug && !chinhSach) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy chính sách');
  return {
    layout: 'quan-tri',
    tieuDe: slug ? 'Chính sách' : 'Thêm chính sách',
    duongDanCha: CHA_NOI_DUNG,
    hanhDong: slug ? `${DUONG_DAN_CS}/${slug}` : DUONG_DAN_CS,
    dsChinhSach: await truyVan.danhSachChinhSach(),
    slugDangSua: slug,
    chinhSach,
    xoaDuoc: Boolean(slug) && !CS_GOC.includes(slug),
    css: CSS_SOAN,
    js: [JS_SOAN],
  };
}

/** GET /quan-tri/noi-dung/chinh-sach: mở chính sách đầu tiên */
async function moChinhSach(req, res) {
  const [dau] = await truyVan.danhSachChinhSach();
  res.redirect(`${DUONG_DAN_CS}/${dau ? dau.slug : 'them'}`);
}

async function formChinhSach(req, res) {
  res.render(VIEW_CS, await duLieuFormChinhSach(req));
}

/** POST /quan-tri/noi-dung/chinh-sach (thêm) và .../chinh-sach/:slug (sửa, giữ nguyên đường dẫn) */
async function luuChinhSach(req, res) {
  let { slug } = req.params;
  if (slug) {
    if (!(await truyVan.suaChinhSach(slug, req.duLieu)))
      throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy chính sách');
  } else {
    slug = taoSlug(req.duLieu.tieuDe);
    try {
      await truyVan.themChinhSach({ ...req.duLieu, slug });
    } catch (loi) {
      const loiO = { tieuDe: loiTrung(loi) };
      return res
        .status(409)
        .render(VIEW_CS, { ...(await duLieuFormChinhSach(req)), loi: loiO, duLieu: req.body });
    }
  }
  req.thongBao('thanh-cong', `Đã lưu "${req.duLieu.tieuDe}"`);
  return res.redirect(`${DUONG_DAN_CS}/${slug}`);
}

async function xoaChinhSach(req, res) {
  const { slug } = req.params;
  if (CS_GOC.includes(slug))
    throw new AppError(409, 'DANG_DUOC_DUNG', 'Chính sách này đang được các trang khác dùng');
  const daXoa = await truyVan.xoaChinhSach(slug);
  if (!daXoa) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy chính sách');
  req.thongBao('thanh-cong', `Đã xóa "${daXoa.tieuDe}"`);
  res.redirect(DUONG_DAN_CS);
}

// ---------- S02 Chính sách, S03 Hỏi đáp (khách) ----------

async function chinhSach(req, res) {
  const cs = await layChinhSach(req.params.slug);
  if (!cs) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy trang bạn yêu cầu');
  res.render('noi-dung/views/tinh/chinh-sach', {
    layout: 'tinh',
    tieuDe: cs.tieuDe,
    chinhSach: cs,
    dsChinhSach: await truyVan.danhSachChinhSach(),
  });
}

async function hoiDap(req, res) {
  res.render('noi-dung/views/tinh/hoi-dap', {
    layout: 'tinh',
    tieuDe: 'Câu hỏi thường gặp',
    dsNhom: await truyVan.cauHoiTheoNhom(),
  });
}

// ---------- S01 Giới thiệu, S04 Liên hệ (khách) ----------

const EMAIL_LIEN_HE = 'lienhe@datvexe.test'; // hộp thư giả, xem trong Mailpit
const VIEW_LIEN_HE = 'noi-dung/views/tinh/lien-he';

async function gioiThieu(req, res) {
  const [tuyen, xe] = await Promise.all([layTuyenHoatDong(), layXeHoatDong()]);
  const ben = new Set(tuyen.flatMap((t) => [t.benDiId, t.benDenId]));
  res.render('noi-dung/views/tinh/gioi-thieu', {
    layout: 'tinh',
    tieuDe: 'Giới thiệu',
    conSo: [
      { so: ben.size, nhan: 'bến xe đang phục vụ' },
      { so: tuyen.length, nhan: 'tuyến đang khai thác' },
      { so: xe.length, nhan: 'xe đang hoạt động' },
    ],
  });
}

const duLieuLienHe = () => ({ layout: 'tinh', tieuDe: 'Liên hệ', emailLienHe: EMAIL_LIEN_HE });

function formLienHe(req, res) {
  res.render(VIEW_LIEN_HE, duLieuLienHe());
}

async function guiLienHe(req, res) {
  const { hoTen, email, noiDung } = req.duLieu;
  try {
    await guiMailTheoMau({
      den: EMAIL_LIEN_HE,
      tieuDe: `Liên hệ từ ${hoTen}`,
      mau: 'noi-dung/views/email-lien-he',
      duLieu: { hoTen, email, cacDong: noiDung.split(/\r?\n/) },
    });
  } catch (loi) {
    console.error('Không gửi được email liên hệ:', loi.message);
    return res.status(503).render(VIEW_LIEN_HE, {
      ...duLieuLienHe(),
      loi: { _chung: 'Chưa gửi được, vui lòng thử lại sau ít phút' },
      duLieu: req.body,
    });
  }
  req.thongBao('thanh-cong', 'Đã gửi. Nhà xe sẽ trả lời qua email của bạn.');
  return res.redirect('/lien-he');
}

module.exports = {
  gioiThieu,
  duLieuLienHe,
  formLienHe,
  guiLienHe,
  danhSachCauHoi,
  duLieuFormCauHoi,
  formCauHoi,
  luuCauHoi,
  xoaCauHoi,
  luuThuTuCauHoiApi,
  duLieuFormChinhSach,
  moChinhSach,
  formChinhSach,
  luuChinhSach,
  xoaChinhSach,
  chinhSach,
  hoiDap,
  danhSachKhuyenMai,
  formKhuyenMai,
  formKhuyenMaiSai,
  luuKhuyenMai,
  xoaKhuyenMai,
  doiThuTuKhuyenMai,
  khuyenMai,
  danhSachTin,
  formTin,
  formTinSai,
  luuTin,
  xoaTin,
  tinTuc,
  tinTucApi,
  chiTietTin,
};
