const path = require('node:path');
const express = require('express');
const morgan = require('morgan');
const session = require('express-session');
const PgSession = require('connect-pg-simple')(session);
const { z } = require('zod');

const cauHinh = require('./cau-hinh');
const db = require('./db');
const { caiGiaoDien } = require('./giao-dien');
const thongBao = require('./middlewares/thong-bao');
const luuPhienTruocKhiChuyenTrang = require('./middlewares/luu-phien');
const { khongTimThay, xuLyLoi } = require('./middlewares/xu-ly-loi');
const { canDangNhap, canVaiTro, kiemTraPhien } = require('./modules/tai-khoan/phan-quyen');
const { baoVeHeader, chongCsrf, ganCsrfToken } = require('./modules/tai-khoan/bao-mat');
const trangChung = require('./trang-chung');
const napModule = require('./modules');

z.config(z.locales.vi()); // thông báo lỗi mặc định của zod bằng tiếng Việt

const app = express();
caiGiaoDien(app);

// --- Header bảo mật (helmet, có CSP), đặt đầu tiên để mọi phản hồi đều có (xem tai-khoan/bao-mat.js) ---
app.use(baoVeHeader);

// --- File tĩnh (đặt trước phiên để không tốn truy vấn phiên cho mỗi file) ---
const tinh = (thuMuc) => express.static(path.join(__dirname, '..', thuMuc), { maxAge: '1h' });
app.use(tinh('public'));
app.use('/uploads', tinh('uploads'));
app.use('/vendor/bootstrap', tinh('node_modules/bootstrap/dist'));
app.use('/vendor/bootstrap-icons', tinh('node_modules/bootstrap-icons/font'));
app.use('/vendor/chart.js', tinh('node_modules/chart.js/dist'));

if (!cauHinh.laTest) {
  // Chỉ ghi đường dẫn. Chuỗi truy vấn có thể chứa token của biểu mẫu tải ảnh.
  morgan.token('url', (req) => req.path);
  // Link đặt lại mật khẩu và xác thực chứa mã dùng một lần.
  app.use(morgan('dev', { skip: (req) => /^\/(?:dat-lai-mat-khau|xac-thuc)\//i.test(req.path) }));
}
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

// --- Phiên đăng nhập, lưu trong bảng `phien` của PostgreSQL ---
// helmet, chống CSRF (csrf-sync), giới hạn số lần gọi (express-rate-limit): backend/modules/tai-khoan/bao-mat.js
app.use(
  session({
    store: new PgSession({
      pool: db.pool,
      tableName: 'phien',
      pruneSessionInterval: cauHinh.laTest ? false : 15 * 60,
    }),
    name: 'datvexe.sid',
    secret: cauHinh.biMatPhien,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: cauHinh.cookieAnToan,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    },
  }),
);
app.use(luuPhienTruocKhiChuyenTrang);
app.use(thongBao);
app.use(kiemTraPhien); // tài khoản bị khóa thì đăng xuất ngay ở yêu cầu kế tiếp
app.use(chongCsrf); // POST/PUT/PATCH/DELETE phải có token của phiên
app.use(ganCsrfToken); // token cho thẻ meta và ô ẩn _csrf

// --- Biến dùng chung cho mọi view ---
app.use((req, res, next) => {
  res.locals.tenUngDung = cauHinh.tenUngDung;
  res.locals.duongDan = req.path;
  res.locals.nguoiDung = req.session?.nguoiDung ?? null;
  next();
});

app.use(trangChung); // /suc-khoe, /so-do-trang, /mau-giao-dien

// --- Kiểm tra quyền theo nhóm đường dẫn (chặn ở server, không chỉ ẩn nút) ---
app.use('/quan-tri', canVaiTro('quan_tri'));
app.use('/nhan-vien', canVaiTro('nhan_vien', 'quan_tri'));
app.use('/tai-khoan', canDangNhap);

napModule(app);

app.use(khongTimThay);
app.use(xuLyLoi);

module.exports = app;
