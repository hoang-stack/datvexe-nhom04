// Module tai-khoan (Hoàng): bảo mật chung cho cả app, gắn trong backend/app.js.
//   - helmet: header bảo mật, trong đó có CSP (chỉ chạy JS, CSS từ chính trang mình)
//   - chống CSRF bằng csrf-sync (token lưu trong phiên)
//   - giới hạn số lần gọi bằng express-rate-limit (đăng nhập; T04, K08, K11 dùng lại)
//
// CSRF: mọi yêu cầu POST/PUT/PATCH/DELETE phải gửi token của phiên, bằng một trong hai cách:
//   - form: ô ẩn _csrf (partial {{> form/csrf}}, có sẵn trong mọi form của khung)
//   - AJAX: header x-csrf-token (goiApi trong public/js/chung.js tự gửi, đọc từ thẻ meta)
// Form có ảnh (multipart) thì body chưa được đọc lúc kiểm tra, nên gửi token trên đường dẫn:
//   <form method="post" enctype="multipart/form-data" action="/quan-tri/tin-tuc?_csrf={{csrfToken}}">
//
// Khi chạy test (NODE_ENV=test), CSRF và giới hạn số lần gọi chỉ bật cho yêu cầu có header
// `x-kiem-bao-mat: 1`, để test nghiệp vụ của cả nhóm không phải lấy token (giống Rails tắt chống
// CSRF trong môi trường test). tests/tai-khoan.test.js bật header này để kiểm tra chính cơ chế bảo vệ.
// Chạy thật và chạy dev thì luôn bật.

const helmet = require('helmet');
const { csrfSync } = require('csrf-sync');
const { rateLimit } = require('express-rate-limit');
const cauHinh = require('../../cau-hinh');
const AppError = require('../../lib/AppError');

const boQuaKhiTest = (req) => cauHinh.laTest && req.get('x-kiem-bao-mat') !== '1';

// --- helmet ---
// Chạy http (máy dev, mở bằng IP LAN trên điện thoại) thì không bật upgrade-insecure-requests và HSTS,
// nếu không trình duyệt sẽ đổi mọi file CSS/JS sang https và trang mất giao diện.
const baoVeHeader = helmet({
  contentSecurityPolicy: {
    directives: {
      upgradeInsecureRequests: cauHinh.cookieAnToan ? [] : null,
    },
  },
  strictTransportSecurity: cauHinh.cookieAnToan,
});

// --- chống CSRF ---
const { csrfSynchronisedProtection, generateToken } = csrfSync({
  getTokenFromRequest: (req) => {
    if (typeof req.headers['x-csrf-token'] === 'string') return req.headers['x-csrf-token'];
    if (typeof req.body?._csrf === 'string') return req.body._csrf;
    // Chỉ form multipart mới nhận token trên đường dẫn (xem đầu file)
    if (req.is('multipart/form-data') && typeof req.query._csrf === 'string')
      return req.query._csrf;
    return undefined;
  },
  skipCsrfProtection: boQuaKhiTest,
});

/** Gán token cho view (thẻ meta và ô ẩn _csrf trong layout, form) */
function ganCsrfToken(req, res, next) {
  res.locals.csrfToken = generateToken(req);
  next();
}

// --- giới hạn số lần gọi ---
/**
 * Tạo bộ giới hạn theo địa chỉ IP. Quá giới hạn thì báo lỗi 429 tiếng Việt
 * (trang lỗi, hoặc JSON cho AJAX), hoặc gọi `khiVuot(req, res)` nếu trang muốn tự hiện lỗi.
 *   const gioiHanTraCuu = taoGioiHan({ phut: 15, soLan: 20, thongBao: '...' });
 *   router.post('/tra-cuu', gioiHanTraCuu, xuLy.traCuu);
 */
function taoGioiHan({ phut, soLan, thongBao, khiVuot }) {
  return rateLimit({
    windowMs: phut * 60 * 1000,
    limit: soLan,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip: boQuaKhiTest,
    handler: (req, res, next) => {
      if (khiVuot) return khiVuot(req, res, next);
      return next(new AppError(429, 'QUA_NHIEU_YEU_CAU', thongBao));
    },
  });
}

module.exports = {
  baoVeHeader,
  chongCsrf: csrfSynchronisedProtection,
  ganCsrfToken,
  taoGioiHan,
};
