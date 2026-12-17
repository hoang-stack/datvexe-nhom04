// Test các hàm dùng chung trong backend/lib, backend/db.js, backend/middlewares.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const express = require('express');
const { z } = require('zod');
const { db, request } = require('./tro-giup');
const dinhDang = require('../backend/lib/dinh-dang');
const phanTrang = require('../backend/lib/phan-trang');
const { dangKyThongBaoLoi, doiLoiCsdl } = require('../backend/lib/loi-csdl');
const { guiMail, guiMailTheoMau, thuDaGui } = require('../backend/lib/mail');
const { kiemTraJson } = require('../backend/middlewares/kiem-tra');

after(() => db.pool.end());

test('định dạng tiền và ngày giờ theo kiểu Việt Nam', () => {
  assert.match(dinhDang.tien(350000), /^350\.000\s₫$/);
  assert.equal(dinhDang.tien(null), '');
  const luc = '2026-11-18T01:05:00Z'; // = 08:05 giờ Việt Nam
  assert.equal(dinhDang.ngay(luc), '18/11/2026');
  assert.equal(dinhDang.gio(luc), '08:05');
  assert.equal(dinhDang.ngayGio(luc), '08:05 18/11/2026');
  assert.equal(dinhDang.thu(luc), 'Thứ Tư');
});

test('bỏ dấu và tạo slug', () => {
  assert.equal(dinhDang.boDau('Đà Lạt'), 'Da Lat');
  assert.equal(dinhDang.taoSlug('Khuyến mãi Tết 2027!'), 'khuyen-mai-tet-2027');
});

test('phân trang: tính offset, giữ bộ lọc trong link, chặn số trang sai', () => {
  const pt = phanTrang({
    tong: 45,
    trang: 2,
    moiTrang: 20,
    duongDan: '/x',
    query: { q: 'a', trang: '2' },
  });
  assert.equal(pt.tongTrang, 3);
  assert.equal(pt.offset, 20);
  assert.equal(pt.truoc, '/x?q=a');
  assert.equal(pt.sau, '/x?q=a&trang=3');
  assert.equal(phanTrang({ tong: 45, trang: 99 }).trang, 3);
  assert.equal(phanTrang({ tong: 45, trang: 'abc' }).trang, 1);
  assert.equal(phanTrang({ tong: 0 }).tongTrang, 1);
});

test('lỗi PostgreSQL đổi thành thông báo tiếng Việt, module đăng ký được thông báo riêng', () => {
  assert.equal(
    doiLoiCsdl({ code: '23505', constraint: 'khong_dang_ky' }).thongBao,
    'Dữ liệu bị trùng với dữ liệu đã có',
  );
  dangKyThongBaoLoi({ thu_ten_key: 'Tên này đã có', THU_MA_LOI: 'Ghế vừa có người khác giữ' });
  assert.deepEqual(doiLoiCsdl({ code: '23505', constraint: 'thu_ten_key' }), {
    status: 409,
    ma: 'DU_LIEU_TRUNG',
    thongBao: 'Tên này đã có',
  });
  assert.equal(
    doiLoiCsdl({ code: 'P0001', message: 'THU_MA_LOI' }).thongBao,
    'Ghế vừa có người khác giữ',
  );
  assert.equal(doiLoiCsdl(new Error('lỗi JS thường')), null);
});

test('hàm bo_dau trong PostgreSQL tìm được không dấu', async () => {
  const { rows } = await db.query('SELECT bo_dau($1) AS a, bo_dau($2) AS b', [
    'Đà Lạt',
    'ĐƯỜNG Lê Lợi',
  ]);
  assert.equal(rows[0].a, 'da lat');
  assert.equal(rows[0].b, 'duong le loi');
});

test('giaoDich: lỗi giữa chừng thì ROLLBACK toàn bộ', async () => {
  await assert.rejects(
    db.giaoDich(async (client) => {
      await client.query('CREATE TABLE _thu_giao_dich (id int)');
      throw new Error('lỗi thử');
    }),
    /lỗi thử/,
  );
  const { rows } = await db.query("SELECT to_regclass('_thu_giao_dich') AS bang");
  assert.equal(rows[0].bang, null);
});

test('kiemTraJson: sai trả 400 kèm lỗi từng ô, đúng thì có req.duLieu', async () => {
  const app = express();
  app.use(express.json());
  const schema = z.object({
    email: z.email('Email không hợp lệ'),
    soVe: z.coerce.number().int().min(1),
  });
  app.post('/thu', kiemTraJson(schema), (req, res) => res.json(req.duLieu));

  let res = await request(app).post('/thu').send({ email: 'sai', soVe: '2' });
  assert.equal(res.status, 400);
  assert.equal(res.body.loi.truong.email, 'Email không hợp lệ');

  res = await request(app).post('/thu').send({ email: 'a@vd.test', soVe: '2' });
  assert.deepEqual(res.body, { email: 'a@vd.test', soVe: 2 });
});

test('mail: khi test không gửi thật mà lưu lại; gửi được theo mẫu .hbs với layout email', async () => {
  await guiMail({ den: 'a@vd.test', tieuDe: 'Thử', html: '<p>Xin chào</p>' });
  await guiMailTheoMau({
    den: 'b@vd.test',
    tieuDe: 'Vé điện tử AB12CD34',
    mau: path.join(__dirname, 'mau', 'email-thu'),
    duLieu: { hoTen: 'Nguyễn <Văn> A' },
  });
  assert.equal(thuDaGui.length, 2);
  assert.equal(thuDaGui[1].to, 'b@vd.test');
  assert.match(thuDaGui[1].html, /Xin chào Nguyễn &lt;Văn&gt; A/); // đã chống chèn HTML
  assert.match(thuDaGui[1].html, /Email này được gửi tự động/); // có layout email
});
