// Chạy mỗi phút qua bộ lập lịch chung; không tự tạo setInterval.
// Cập nhật vé trước đơn để giải phóng unique index ghế.
// Tuân thủ thứ tự khóa: chuyến -> đặt chỗ -> vé (giống K04/K06).
const db = require('../../db');
const { khoaChuyen } = require('../chuyen/dung-chung');
const { dangKyTacVu } = require('../../lib/tac-vu-dinh-ky');

async function hetHanDatCho() {
  // Giới hạn số chuyến mỗi lượt để tránh giao dịch chạy quá lâu.
  // Những chuyến còn lại được xử lý ở lần chạy kế tiếp.
  const { rows } = await db.query(`
    SELECT DISTINCT chuyen_id
    FROM dat_cho
    WHERE trang_thai = 'pending' AND giu_den <= NOW()
    ORDER BY chuyen_id
    LIMIT 100
  `);

  let soDatCho = 0;
  for (const { chuyen_id: chuyenId } of rows) {
    soDatCho += await db.giaoDich(async (client) => {
      // Khóa chuyến trước. Thanh toán hoặc đặt ghế sẽ chờ khóa này.
      const chuyen = await khoaChuyen(client, chuyenId);
      if (!chuyen) return 0;

      await client.query(`
        UPDATE ve v
        SET trang_thai = 'expired'
        FROM dat_cho d
        WHERE v.dat_cho_id = d.id
          AND d.chuyen_id = $1
          AND d.trang_thai = 'pending'
          AND d.giu_den <= NOW()
          AND v.trang_thai = 'pending'
      `, [chuyenId]);

      const ketQua = await client.query(`
        UPDATE dat_cho
        SET trang_thai = 'expired'
        WHERE chuyen_id = $1
          AND trang_thai = 'pending'
          AND giu_den <= NOW()
      `, [chuyenId]);
      return ketQua.rowCount;
    });
  }
  return soDatCho;
}

dangKyTacVu('het-han-dat-cho', hetHanDatCho);

module.exports = { hetHanDatCho };
