// Cấu hình đọc từ biến môi trường: file .env khi chạy trên máy, docker-compose.yml khi chạy Docker.
// Mọi file khác lấy cấu hình từ đây, không đọc process.env trực tiếp.

const laTest = process.env.NODE_ENV === 'test';
const cong = Number(process.env.PORT) || 3000;
const urlTrang = (process.env.APP_URL || `http://localhost:${cong}`).replace(/\/$/, '');

const cauHinh = {
  laTest,
  laProduction: process.env.NODE_ENV === 'production',
  tenUngDung: process.env.TEN_UNG_DUNG || 'Đặt vé xe khách',
  cong,
  // Địa chỉ đầy đủ của trang, dùng để tạo link trong email (xác thực, vé điện tử)
  urlTrang,
  // Khi chạy test luôn dùng CSDL test riêng, không bao giờ đụng CSDL đang dev
  csdl: laTest ? process.env.DATABASE_URL_TEST : process.env.DATABASE_URL,
  biMatPhien: process.env.SESSION_SECRET || (laTest ? 'bi-mat-chi-dung-khi-test' : undefined),
  cookieAnToan: urlTrang.startsWith('https://'),
  mail: {
    host: process.env.SMTP_HOST || 'localhost',
    port: Number(process.env.SMTP_PORT) || 1025,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    tu: process.env.MAIL_FROM || 'Đặt vé xe khách <no-reply@datvexe.test>',
  },
};

// Trả giá trị tại thời điểm sử dụng; test có thể thay process.env sau khi require.
function layBiMatQr() {
  return process.env.VE_QR_SECRET;
}

function kiemTraBienMoiTruong() {
  const thieu = [];
  if (!cauHinh.csdl) thieu.push(laTest ? 'DATABASE_URL_TEST' : 'DATABASE_URL');
  if (!cauHinh.biMatPhien) thieu.push('SESSION_SECRET');
  if (thieu.length) {
    console.error(
      `Thiếu biến môi trường: ${thieu.join(', ')}. Sao chép .env.example thành .env rồi điền.`,
    );
    process.exit(1);
  }
}

module.exports = { ...cauHinh, kiemTraBienMoiTruong, layBiMatQr };
