const cauHinh = require('../cau-hinh');
const AppError = require('../lib/AppError');
const { doiLoiCsdl } = require('../lib/loi-csdl');

/** Yêu cầu AJAX hoặc /api/... thì trả JSON, còn lại trả trang HTML */
const muonJson = (req) =>
  req.path.startsWith('/api/') || req.xhr || req.accepts(['html', 'json']) === 'json';

function chuanHoaLoi(loi) {
  if (loi instanceof AppError) return { status: loi.status, ma: loi.ma, thongBao: loi.message };

  const loiCsdl = doiLoiCsdl(loi);
  if (loiCsdl) return loiCsdl;

  if (loi.name === 'MulterError') {
    if (loi.code === 'LIMIT_FILE_SIZE')
      return { status: 400, ma: 'ANH_QUA_LON', thongBao: 'Ảnh tối đa 2 MB' };
    return { status: 400, ma: 'LOI_TAI_ANH', thongBao: 'Không tải được ảnh lên' };
  }
  if (loi.type === 'entity.parse.failed') {
    return {
      status: 400,
      ma: 'JSON_KHONG_HOP_LE',
      thongBao: 'Dữ liệu gửi lên không đúng định dạng',
    };
  }
  if (loi.code === 'EBADCSRFTOKEN' || loi.code === 'ERR_BAD_CSRF_TOKEN') {
    return {
      status: 403,
      ma: 'CSRF',
      thongBao: 'Phiên làm việc đã hết hạn, vui lòng tải lại trang',
    };
  }
  if (Number.isInteger(loi.status) && loi.status >= 400 && loi.status < 500) {
    return { status: loi.status, ma: 'YEU_CAU_KHONG_HOP_LE', thongBao: 'Yêu cầu không hợp lệ' };
  }
  return { status: 500, ma: 'LOI_HE_THONG', thongBao: 'Có lỗi xảy ra, vui lòng thử lại sau' };
}

/** Đặt sau mọi route: đường dẫn không khớp route nào thì báo 404 */
const khongTimThay = () => {
  throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy trang bạn yêu cầu');
};

// Express nhận biết middleware lỗi nhờ đủ 4 tham số (giữ `next` dù không dùng)
function xuLyLoi(loi, req, res, next) {
  const { status, ma, thongBao } = chuanHoaLoi(loi);
  if (status >= 500) console.error(loi);

  if (muonJson(req)) return res.status(status).json({ loi: { ma, thongBao } });

  const view = status === 404 ? 'chung/404' : status >= 500 ? 'chung/500' : 'chung/loi';
  return res.status(status).render(view, {
    layout: 'khach',
    tieuDe: status === 404 ? 'Không tìm thấy trang' : 'Có lỗi xảy ra',
    status,
    thongBao,
    // Chỉ hiện chi tiết lỗi khi đang phát triển, không bao giờ hiện khi chạy thật
    chiTiet: !cauHinh.laProduction && status >= 500 ? loi.stack : null,
  });
}

module.exports = { khongTimThay, xuLyLoi, muonJson };
