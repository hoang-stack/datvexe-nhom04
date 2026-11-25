const cauHinh = require('./cau-hinh');

cauHinh.kiemTraBienMoiTruong();

const app = require('./app');
const { batDauTacVu } = require('./lib/tac-vu-dinh-ky');

// Express 5 truyền lỗi (vd. cổng đã bị app khác dùng) vào callback thay vì ném ra
app.listen(cauHinh.cong, (loi) => {
  if (loi) {
    console.error(
      loi.code === 'EADDRINUSE'
        ? `Cổng ${cauHinh.cong} đang bị chương trình khác dùng. Đổi PORT trong .env rồi chạy lại.`
        : loi,
    );
    process.exit(1);
  }
  console.log(`${cauHinh.tenUngDung} chạy tại ${cauHinh.urlTrang}`);
  console.log(`Sơ đồ trang: ${cauHinh.urlTrang}/so-do-trang`);
  const tacVu = batDauTacVu();
  if (tacVu.length) console.log(`Tác vụ định kỳ: ${tacVu.join(', ')}`);
});
