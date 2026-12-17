// Nạp route của mọi module. Mỗi module = phần của một người (xem README, mục "Ai làm phần nào").
//
// Cấu trúc một module (backend/modules/<ten-module>/):
//   routes.js      khai báo đường dẫn -> handler
//   xu-ly.js       handler: đọc yêu cầu, gọi truy-van, render view hoặc trả JSON
//   truy-van.js    câu SQL vào bảng CỦA MODULE NÀY (không truy vấn bảng module khác)
//   dung-chung.js  hàm cung cấp cho module khác (bảng "Chỗ nối giữa các phần")
//   tac-vu.js      (nếu có) đăng ký tác vụ định kỳ
//   views/         file .hbs của module; views/partials/ cho partial riêng

const fs = require('node:fs');
const path = require('node:path');

const MODULE = [
  'tai-khoan', // Hoàng: T01-T06, Q11
  'tro-ly', // Hoàng: K11
  'danh-muc', // Phúc: Q02-Q05
  'noi-dung', // Phúc: Q08-Q10, K09, K10, S01-S04
  'chuyen', // Trúc Đào: K01-K03, Q06
  'bao-cao', // Trúc Đào: Q01, Q07, Q12
  'dat-ve', // Thịnh: K04-K08
  'soat-ve', // Thịnh: N01, N02
];

module.exports = function napModule(app) {
  for (const ten of MODULE) {
    app.use(require(`./${ten}/routes`));
    if (fs.existsSync(path.join(__dirname, ten, 'tac-vu.js'))) require(`./${ten}/tac-vu`);
  }
};

module.exports.MODULE = MODULE;
