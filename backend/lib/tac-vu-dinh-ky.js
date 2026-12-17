// Tác vụ chạy định kỳ, ví dụ mỗi phút:
//   - Thịnh: đặt chỗ pending quá giu_den -> expired
//   - Trúc Đào: chuyến active tới giờ khởi hành -> departed
//
// Đăng ký trong file tac-vu.js của module (backend/modules/index.js nạp file này nếu có):
//   dangKyTacVu('het-han-giu-ghe', async () => { await db.query('UPDATE dat_cho SET ...'); });
//
// Tác vụ chỉ chạy khi khởi động server (backend/server.js), không chạy khi test.
// Mỗi tác vụ phải chạy lại nhiều lần vẫn đúng (không cộng dồn, không gửi email trùng).

const danhSach = [];

function dangKyTacVu(ten, ham, chuKyMs = 60_000) {
  danhSach.push({ ten, ham, chuKyMs });
}

function batDauTacVu() {
  for (const { ten, ham, chuKyMs } of danhSach) {
    let dangChay = false;
    const chay = async () => {
      if (dangChay) return; // lần trước chưa xong thì bỏ qua lần này
      dangChay = true;
      try {
        await ham();
      } catch (loi) {
        console.error(`[tác vụ ${ten}]`, loi);
      } finally {
        dangChay = false;
      }
    };
    setInterval(chay, chuKyMs).unref();
  }
  return danhSach.map((t) => t.ten);
}

module.exports = { dangKyTacVu, batDauTacVu };
