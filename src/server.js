const cauHinh = require('./cau-hinh');

cauHinh.kiemTraBienMoiTruong();

const app = require('./app');
const { batDauTacVu } = require('./lib/tac-vu-dinh-ky');

app.listen(cauHinh.cong, () => {
  console.log(`${cauHinh.tenUngDung} chạy tại ${cauHinh.urlTrang}`);
  console.log(`Sơ đồ trang: ${cauHinh.urlTrang}/so-do-trang`);
  const tacVu = batDauTacVu();
  if (tacVu.length) console.log(`Tác vụ định kỳ: ${tacVu.join(', ')}`);
});
