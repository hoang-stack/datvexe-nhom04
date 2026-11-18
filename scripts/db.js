// Công cụ CSDL cho cả nhóm:
//   npm run db:migrate   chạy các migration chưa chạy (database/migrations/*.sql, theo thứ tự tên file)
//   npm run db:seed      chạy các file dữ liệu mẫu chưa chạy (database/seeds/*.sql hoặc *.js)
//   npm run db:reset     XÓA SẠCH CSDL đang dev rồi chạy lại migrate + seed
//   node scripts/db.js khoi-dong   migrate + seed, Docker gọi mỗi lần app khởi động
//   thêm --test: làm trên CSDL test (DATABASE_URL_TEST), npm test tự gọi `reset --test`
//
// Mỗi file chỉ chạy một lần, ghi lại trong bảng _migration / _seed. Mỗi file chạy trong một giao dịch:
// lỗi thì không ghi gì, sửa file rồi chạy lại. File seed .js xuất ra: module.exports = async (client) => {...}

const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');

const laTest = process.argv.includes('--test');
const lenh = process.argv[2];
const url = laTest ? process.env.DATABASE_URL_TEST : process.env.DATABASE_URL;
const THU_MUC = path.join(__dirname, '..', 'database');

if (!url) {
  console.error(
    `Thiếu biến môi trường ${laTest ? 'DATABASE_URL_TEST' : 'DATABASE_URL'} (xem .env.example).`,
  );
  process.exit(1);
}

const tenCsdl = () => new URL(url).pathname.slice(1);

/** CSDL test chưa có thì tự tạo (máy dev đã có volume Docker từ trước) */
async function taoCsdlTestNeuThieu() {
  const client = new Client({ connectionString: url });
  try {
    await client.connect();
  } catch (loi) {
    if (loi.code !== '3D000') throw loi; // 3D000: database does not exist
    const quanTri = new URL(url);
    quanTri.pathname = '/postgres';
    const c = new Client({ connectionString: quanTri.toString() });
    await c.connect();
    await c.query(`CREATE DATABASE "${tenCsdl().replace(/"/g, '')}"`);
    await c.end();
    console.log(`Đã tạo CSDL test ${tenCsdl()}`);
    return;
  }
  await client.end();
}

async function chayThuMuc(client, loai) {
  const bang = loai === 'migrations' ? '_migration' : '_seed';
  await client.query(`CREATE TABLE IF NOT EXISTS ${bang} (
    ten text PRIMARY KEY,
    chay_luc timestamptz NOT NULL DEFAULT now()
  )`);
  const { rows } = await client.query(`SELECT ten FROM ${bang}`);
  const daChay = new Set(rows.map((r) => r.ten));

  const thuMuc = path.join(THU_MUC, loai);
  const danhSach = fs
    .readdirSync(thuMuc)
    .filter((f) => (loai === 'migrations' ? /\.sql$/ : /\.(sql|js)$/).test(f))
    .sort();

  let soFile = 0;
  for (const file of danhSach) {
    if (daChay.has(file)) continue;
    const duongDan = path.join(thuMuc, file);
    await client.query('BEGIN');
    try {
      if (file.endsWith('.sql')) await client.query(fs.readFileSync(duongDan, 'utf8'));
      else await require(duongDan)(client);
      await client.query(`INSERT INTO ${bang} (ten) VALUES ($1)`, [file]);
      await client.query('COMMIT');
    } catch (loi) {
      await client.query('ROLLBACK');
      loi.message = `Lỗi ở ${loai}/${file}: ${loi.message}`;
      throw loi;
    }
    console.log(`  ✓ ${loai}/${file}`);
    soFile += 1;
  }
  if (!soFile)
    console.log(`  (không có ${loai === 'migrations' ? 'migration' : 'file dữ liệu mẫu'} mới)`);
}

async function xoaSach(client) {
  await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  console.log(`Đã xóa sạch CSDL ${tenCsdl()}`);
}

async function main() {
  if (laTest) await taoCsdlTestNeuThieu();
  const client = new Client({ connectionString: url });
  await client.connect();
  // Không in cảnh báo NOTICE (vd. "extension already exists") cho đỡ rối
  client.on('notice', () => {});
  try {
    if (lenh === 'reset') await xoaSach(client);
    if (['migrate', 'reset', 'khoi-dong'].includes(lenh)) {
      console.log('Migration:');
      await chayThuMuc(client, 'migrations');
    }
    if (['seed', 'reset', 'khoi-dong'].includes(lenh)) {
      console.log('Dữ liệu mẫu:');
      await chayThuMuc(client, 'seeds');
    }
    if (!['migrate', 'seed', 'reset', 'khoi-dong'].includes(lenh)) {
      console.error('Lệnh: migrate | seed | reset | khoi-dong (thêm --test để làm trên CSDL test)');
      process.exitCode = 1;
    }
  } finally {
    await client.end();
  }
}

main().catch((loi) => {
  console.error(loi.message);
  process.exit(1);
});
