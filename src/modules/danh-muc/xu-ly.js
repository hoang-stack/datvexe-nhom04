// Module danh-muc (Phúc): handler cho từng trang.
// Handler đọc yêu cầu, gọi hàm trong truy-van.js (hoặc dung-chung.js của module khác),
// rồi res.render('danh-muc/views/<ten-view>', { ... }) hoặc res.json(...).
// Express 5 tự bắt lỗi của hàm async, không cần try/catch chỉ để gọi next(loi).

const AppError = require('../../lib/AppError');
const { doiLoiCsdl } = require('../../lib/loi-csdl');
const phanTrang = require('../../lib/phan-trang');
const truyVan = require('./truy-van');

const DUONG_DAN_BEN_XE = '/quan-tri/ben-xe';

/** Đọc :id trên đường dẫn; sai định dạng thì báo 404 như không có bến */
function docId(req) {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0 || id > 2147483647) {
    throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy bến xe');
  }
  return id;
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
  });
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

module.exports = {
  danhSachBenXe,
  duLieuFormBenXe,
  formThemBenXe,
  formSuaBenXe,
  themBenXe,
  suaBenXe,
  xoaBenXe,
};
