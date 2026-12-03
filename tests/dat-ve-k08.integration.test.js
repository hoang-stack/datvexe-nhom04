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
