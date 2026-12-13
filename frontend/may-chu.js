// Máy chủ nhỏ cho frontend riêng của đồ án CSDL: phục vụ file tĩnh trong frontend/public
// và chuyển tiếp /api, /vendor sang backend.
//
// Vì sao cần: backend dùng cookie phiên và không bật CORS, nên trình duyệt phải thấy frontend và API
// ở cùng một origin (xem docs/ltcsdl/xac-thuc.md). Chỉ dùng thư viện có sẵn của Node.js.
//
//   node frontend/may-chu.js
//   BACKEND_URL    địa chỉ backend, mặc định http://localhost:3000
//   FRONTEND_PORT  cổng của frontend, mặc định 4000
//   FRONTEND_HOST  địa chỉ lắng nghe, mặc định 127.0.0.1 (chạy trong Docker thì đặt 0.0.0.0)

const fs = require('node:fs');
const http = require('node:http');
const https = require('node:https');
const path = require('node:path');

const BACKEND = new URL(process.env.BACKEND_URL || 'http://localhost:3000');
const CONG = Number(process.env.FRONTEND_PORT) || 4000;
const DIA_CHI = process.env.FRONTEND_HOST || '127.0.0.1';
const THU_MUC = path.join(__dirname, 'public');

const KIEU_FILE = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
};

const HEADER_AN_TOAN = {
  'Content-Security-Policy':
    "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'Cache-Control': 'no-cache',
};

/** Gửi nguyên yêu cầu sang backend rồi trả nguyên phản hồi (kể cả cookie phiên) về trình duyệt */
function chuyenTiep(req, res) {
  const goi = BACKEND.protocol === 'https:' ? https.request : http.request;
  const yeuCau = goi(
    new URL(req.url, BACKEND),
    { method: req.method, headers: { ...req.headers, host: BACKEND.host }, agent: false },
    (phanHoi) => {
      res.writeHead(phanHoi.statusCode, phanHoi.headers);
      phanHoi.pipe(res);
    },
  );
  yeuCau.on('error', (loi) => {
    console.error(`Không gọi được backend ${BACKEND.origin}: ${loi.message}`);
    if (res.headersSent) return res.destroy();
    // Cùng dạng lỗi với backend để giao diện hiện như mọi lỗi khác
    res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    return res.end(
      JSON.stringify({
        loi: { ma: 'BACKEND_KHONG_PHAN_HOI', thongBao: 'Không kết nối được máy chủ API' },
      }),
    );
  });
  req.pipe(yeuCau);
}

function guiFile(req, res, duongDan) {
  const file = path.join(THU_MUC, duongDan);
  const kieu = KIEU_FILE[path.extname(file)];
  // path.join đã gộp "..", nên chỉ cần kiểm tra file còn nằm trong frontend/public
  if (!kieu || !file.startsWith(THU_MUC + path.sep)) return khongThay(res);
  return fs.readFile(file, (loi, noiDung) => {
    if (loi) return khongThay(res);
    res.writeHead(200, { ...HEADER_AN_TOAN, 'Content-Type': kieu });
    return res.end(req.method === 'HEAD' ? undefined : noiDung);
  });
}

function khongThay(res) {
  res.writeHead(404, { ...HEADER_AN_TOAN, 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Không tìm thấy trang');
}

const mayChu = http.createServer((req, res) => {
  let duongDan;
  try {
    duongDan = decodeURIComponent(req.url.split('?')[0]);
  } catch {
    return khongThay(res);
  }
  if (/^\/(api|vendor)\//.test(duongDan)) return chuyenTiep(req, res);
  if (!['GET', 'HEAD'].includes(req.method)) return khongThay(res);
  if (duongDan === '/') {
    res.writeHead(302, { Location: '/ben-xe.html' });
    return res.end();
  }
  return guiFile(req, res, duongDan);
});

mayChu.listen(CONG, DIA_CHI, () => {
  console.log(`Frontend: http://localhost:${CONG}  (API: ${BACKEND.origin})`);
});
