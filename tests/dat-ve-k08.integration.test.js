const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { api, db, dangNhap } = require('./tro-giup');

after(async () => { await db.pool.end(); });

test('K08: trang tra cuu, dung email/SDT va sai thong tin', async () => {
  assert.equal((await api.get('/tra-cuu')).status, 200);
  for (const lienHe of ['DEMO400@EXAMPLE.INVALID', '0900000400']) {
    const res = await api.post('/tra-cuu').type('form')
      .send({ maDatCho: 'demo4001', lienHe });
    assert.equal(res.status, 200);
    assert.match(res.text, /Khach mau 400/);
    assert.match(res.text, /Đã thanh toán/);
    assert.doesNotMatch(res.text, /href="\/ve\/DEMO4001"/);
  }
  const sai = await api.post('/tra-cuu').type('form')
    .send({ maDatCho: 'DEMO4001', lienHe: 'sai@example.com' });
  assert.equal(sai.status, 404);
  assert.doesNotMatch(sai.text, /Khach mau 400/);
  const thieu = await api.post('/tra-cuu').type('form').send({ maDatCho: 'X' });
  assert.equal(thieu.status, 400);
  const ve = await api.get('/ve/DEMO4001');
  assert.equal(ve.status, 403);
});

test('K08: chi chu tai khoan duoc huy don pending', async () => {
  const ma = 'K8' + crypto.randomBytes(3).toString('hex').toUpperCase();
  const { rows } = await db.query(
    `INSERT INTO dat_cho (ma_dat_cho, chuyen_id, nguoi_dung_id, ho_ten,
       email, tong_tien, trang_thai, giu_den)
     VALUES ($1, 2, 3, 'Khach test K08', 'k08@example.invalid', 300000,
       'pending', NOW() + INTERVAL '10 minutes') RETURNING id`, [ma],
  );
  const id = rows[0].id;
  try {
    await db.query(
      `INSERT INTO ve (dat_cho_id, chuyen_id, ma_ghe, gia, trang_thai)
       VALUES ($1, 2, 'A02', 300000, 'pending')`, [id],
    );
    const khach = await dangNhap('khach_hang');
    const form = { maDatCho: ma, lyDo: 'Thu huy ve' };
    assert.equal((await api.post('/tra-cuu/huy').type('form').send(form)).status, 302);
    const xem = await khach.post('/tra-cuu').type('form')
      .send({ maDatCho: ma, lienHe: 'k08@example.invalid' });
    assert.equal(xem.status, 200);
    assert.match(xem.text, /action="\/tra-cuu\/huy"/);
    assert.equal((await khach.post('/tra-cuu/huy').type('form').send(form)).status, 303);
    const ketQua = await db.query(
      `SELECT d.trang_thai AS don, v.trang_thai AS ve
       FROM dat_cho d JOIN ve v ON v.dat_cho_id = d.id WHERE d.id = $1`, [id],
    );
    assert.deepEqual(ketQua.rows, [{ don: 'cancelled', ve: 'cancelled' }]);
    assert.equal((await khach.post('/tra-cuu/huy').type('form').send(form)).status, 409);
  } finally {
    await db.giaoDich(async (client) => {
      await client.query('DELETE FROM ve WHERE dat_cho_id = $1', [id]);
      await client.query('DELETE FROM dat_cho WHERE id = $1', [id]);
    });
  }
});

test('K08: quy tac 24 gio va lam tron tien hoan', () => {
  const { conHanHuyVe, tinhTienHoanKhiHuy } = require('../backend/modules/dat-ve/dung-chung');
  const now = Date.now();
  const moc = now + 86400000;
  assert.equal(conHanHuyVe(new Date(moc - 1), now), false);
  assert.equal(conHanHuyVe(new Date(moc), now), true);
  assert.equal(conHanHuyVe(new Date(moc + 1), now), true);
  assert.equal(tinhTienHoanKhiHuy(380000), 342000);
  assert.equal(tinhTienHoanKhiHuy(100005), 90005);
});

test('K08: huy paid dung quyen, hoan 90%, chan huy tre va huy lai', async () => {
  const { huyDatCho } = require('../backend/modules/dat-ve/dung-chung');
  const ma = 'P8' + crypto.randomBytes(3).toString('hex').toUpperCase();
  const { rows: [chuyen] } = await db.query(
    `INSERT INTO chuyen (tuyen_id, xe_id, gio_khoi_hanh, gio_den_du_kien, gia_ve, trang_thai)
     SELECT tuyen_id, xe_id, NOW() + INTERVAL '60 days', NOW() + INTERVAL '60 days 5 hours', 380000, 'active'
     FROM chuyen WHERE xe_id IS NOT NULL ORDER BY id LIMIT 1 RETURNING id`,
  );
  let id;
  try {
    const { rows } = await db.query(
      `INSERT INTO dat_cho (ma_dat_cho, chuyen_id, nguoi_dung_id, ho_ten, email, tong_tien, trang_thai)
       VALUES ($1, $2, 3, 'Khach paid K08', 'paid-k08@example.invalid', 380000, 'paid') RETURNING id`,
      [ma, chuyen.id],
    );
    id = rows[0].id;
    await db.query(
      `INSERT INTO ve (dat_cho_id, chuyen_id, ma_ghe, gia, trang_thai)
       VALUES ($1, $2, 'A01', 380000, 'paid')`, [id, chuyen.id],
    );
    const chu = { id: 3, vaiTro: 'khach_hang' };
    await assert.rejects(huyDatCho(ma, { id: 4, vaiTro: 'khach_hang' }, 'Sai quyen'),
      (err) => err.status === 403);
    // Dùng đồng hồ giả chỉ trong hàm dùng chung, không thay đổi giờ chuyến/seed.
    const { rows: [gio] } = await db.query('SELECT gio_khoi_hanh FROM chuyen WHERE id = $1', [chuyen.id]);
    const that = Date.now;
    try {
      Date.now = () => gio.gio_khoi_hanh.getTime() - 86400000 + 1;
      await assert.rejects(huyDatCho(ma, chu, 'Qua han'), (err) => err.ma === 'QUA_HAN_HUY_VE');
    } finally { Date.now = that; }
    const khach = await dangNhap('khach_hang');
    const xem = await khach.post('/tra-cuu').type('form').send({ maDatCho: ma, lienHe: 'paid-k08@example.invalid' });
    assert.equal(xem.status, 200);
    assert.match(xem.text, /Tiền hoàn dự kiến/);
    const form = { maDatCho: ma, lyDo: 'Thu hoan tien' };
    assert.equal((await khach.post('/tra-cuu/huy').type('form').send(form)).status, 303);
    const { rows: [ketQua] } = await db.query(
      `SELECT d.trang_thai AS don, v.trang_thai AS ve, d.so_tien_hoan, d.ly_do_huy, d.huy_luc
       FROM dat_cho d JOIN ve v ON v.dat_cho_id = d.id WHERE d.id = $1`, [id],
    );
    assert.equal(ketQua.don, 'cancelled');
    assert.equal(ketQua.ve, 'cancelled');
    assert.equal(ketQua.so_tien_hoan, 342000);
    const { rows: [ghe] } = await db.query(
      `SELECT COUNT(*)::integer AS so FROM ve WHERE chuyen_id = $1 AND ma_ghe = 'A01'
       AND trang_thai IN ('pending', 'paid', 'checked_in')`, [chuyen.id],
    );
    assert.equal(ghe.so, 0);
    assert.equal(ketQua.ly_do_huy, form.lyDo);
    assert.ok(ketQua.huy_luc);
    assert.equal((await khach.post('/tra-cuu/huy').type('form').send(form)).status, 409);
  } finally {
    await db.giaoDich(async (client) => {
      if (id) {
        await client.query('DELETE FROM ve WHERE dat_cho_id = $1', [id]);
        await client.query('DELETE FROM dat_cho WHERE id = $1', [id]);
      }
      await client.query('DELETE FROM chuyen WHERE id = $1', [chuyen.id]);
    });
  }
});

test('K08: CSRF va gioi han 20 lan tra cuu trong 15 phut', async () => {
  const { taoPhien } = require('./tro-giup');
  const phien = taoPhien();
  const trang = await phien.get('/tra-cuu');
  const token = trang.text.match(/<meta name="csrf-token" content="([^"]+)"/)?.[1];
  assert.ok(token);
  const gui = (coToken) => phien.post('/tra-cuu').set('x-kiem-bao-mat', '1').type('form')
    .send({ maDatCho: 'DEMO4001', lienHe: 'sai@example.invalid', ...(coToken ? { _csrf: token } : {}) });
  assert.equal((await gui(false)).status, 403);
  for (let lan = 1; lan <= 20; lan += 1) {
    assert.equal((await gui(true)).status, 404, `lan ${lan}`);
  }
  const res = await gui(true);
  assert.equal(res.status, 429);
  assert.ok(res.headers.ratelimit);
});
