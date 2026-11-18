const { Pool, types } = require('pg');
const cauHinh = require('./cau-hinh');

types.setTypeParser(1700, Number); // NUMERIC -> number (tiền)
types.setTypeParser(20, Number); // BIGINT -> number (COUNT(*), SUM(...) trả về BIGINT)
types.setTypeParser(1082, (v) => v); // DATE -> chuỗi 'YYYY-MM-DD', tránh lệch múi giờ

const pool = new Pool({ connectionString: cauHinh.csdl });

/** Chạy một câu truy vấn. Luôn truyền giá trị qua tham số $1, $2, không nối chuỗi SQL. */
const query = (text, params) => pool.query(text, params);

/**
 * Chạy nhiều câu lệnh trong một giao dịch: lỗi ở bất kỳ câu nào thì ROLLBACK toàn bộ.
 *
 *   const datCho = await giaoDich(async (client) => {
 *     await client.query('SELECT ... FOR UPDATE', [id]);
 *     const { rows } = await client.query('INSERT ... RETURNING *', [...]);
 *     return rows[0];
 *   });
 *
 * Trong hàm, mọi câu truy vấn phải dùng `client` (không dùng db.query) để nằm trong cùng giao dịch.
 */
async function giaoDich(congViec) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const ketQua = await congViec(client);
    await client.query('COMMIT');
    return ketQua;
  } catch (loi) {
    await client.query('ROLLBACK');
    throw loi;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, giaoDich };
