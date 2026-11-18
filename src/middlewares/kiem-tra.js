// Kiểm tra dữ liệu gửi lên bằng zod. Dữ liệu đã kiểm tra (đã ép kiểu) nằm ở req.duLieu.
// Express 5 không cho gán lại req.query nên không ghi đè dữ liệu gốc.
//
// Form HTML lưu ý: mọi ô gửi lên đều là chuỗi, nên số dùng z.coerce.number(),
// ô bỏ trống là '' (không phải undefined).

/** Gom lỗi zod thành { tenO: 'thông báo đầu tiên của ô đó' } để hiện dưới từng ô */
function gomLoi(issues) {
  const loi = {};
  for (const van of issues) {
    const ten = van.path.join('.') || '_chung';
    loi[ten] ??= van.message;
  }
  return loi;
}

/**
 * Cho form HTML (POST rồi tải lại trang). Sai thì vẽ lại `view` với lỗi dưới từng ô
 * và giữ nguyên dữ liệu đã nhập; partial form/* tự đọc biến `loi` và `duLieu`.
 *
 *   router.post('/quan-tri/xe', kiemTraForm(schemaXe, 'danh-muc/views/xe-form', layDanhSachSoDo), xuLy.themXe);
 *
 * `duLieuThem`: object hoặc async (req) => object, cho các dữ liệu view cần (danh sách chọn...).
 */
const kiemTraForm = (schema, view, duLieuThem = {}) =>
  async function kiemTraForm(req, res, next) {
    const ketQua = await schema.safeParseAsync(req.body ?? {});
    if (ketQua.success) {
      req.duLieu = ketQua.data;
      return next();
    }
    const them = typeof duLieuThem === 'function' ? await duLieuThem(req, res) : duLieuThem;
    return res.status(400).render(view, {
      ...them,
      loi: gomLoi(ketQua.error.issues),
      duLieu: req.body,
    });
  };

/**
 * Cho yêu cầu AJAX. Sai thì trả 400:
 *   { loi: { ma: 'DU_LIEU_KHONG_HOP_LE', thongBao: '...', truong: { email: 'Email không hợp lệ' } } }
 * `noi`: 'body' (mặc định), 'query' hoặc 'params'.
 */
const kiemTraJson = (schema, noi = 'body') =>
  async function kiemTraJson(req, res, next) {
    const ketQua = await schema.safeParseAsync(req[noi] ?? {});
    if (ketQua.success) {
      req.duLieu = ketQua.data;
      return next();
    }
    const truong = gomLoi(ketQua.error.issues);
    return res.status(400).json({
      loi: { ma: 'DU_LIEU_KHONG_HOP_LE', thongBao: Object.values(truong)[0], truong },
    });
  };

module.exports = { kiemTraForm, kiemTraJson, gomLoi };
