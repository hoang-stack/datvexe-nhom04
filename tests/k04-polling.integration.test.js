const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { db, taoPhien } = require('./tro-giup');

after(() => db.pool.end());

test('K04 polling API: hai phien doc ghe trong, giu, het han va giu lai', async () => {
  const a = taoPhien(), b = taoPhien();
  const maCanXoa = [];
  let chuyenId, maGhe;
  try {
    const { rows } = await db.query(
      `SELECT id FROM chuyen WHERE trang_thai = 'active'
       AND gio_khoi_hanh > NOW() + INTERVAL '2 hours'
       ORDER BY gio_khoi_hanh DESC LIMIT 30`,
    );
    for (const c of rows) {
      const r = await a.get('/api/chuyen/' + c.id + '/ghe');
      const g = r.body.ghe?.find(x => x.trangThai === 'trong');
      if (r.status === 200 && g) { chuyenId = c.id; maGhe = g.maGhe; break; }
    }
    assert.ok(chuyenId);
    const doc = async (phien, expect) => {
      const r = await phien.get('/api/chuyen/' + chuyenId + '/ghe');
      assert.equal(r.status, 200);
      assert.equal(r.body.coTheDat, true);
      assert.equal(r.body.ghe.find(x => x.maGhe === maGhe)?.trangThai, expect);
    };
    const giu = async phien => {
      const r = await phien.post('/api/dat-ve/giu-ghe').send({chuyenId,ghe:[maGhe]});
      if (r.body.maDatCho) maCanXoa.push(r.body.maDatCho);
      return r;
    };
    await doc(a,'trong'); await doc(b,'trong');
    const hold = await giu(a);
    assert.equal(hold.status,201);
    await doc(b,'dang_giu');
    assert.equal((await giu(b)).status,409);
    await db.query("UPDATE dat_cho SET giu_den = NOW() - INTERVAL '1 second' WHERE ma_dat_cho = $1",[hold.body.maDatCho]);
    await doc(b,'trong');
    assert.equal((await giu(b)).status,201);
    await doc(a,'dang_giu');
  } finally {
    if (maCanXoa.length) await db.giaoDich(async client => {
      await client.query('DELETE FROM ve WHERE dat_cho_id IN (SELECT id FROM dat_cho WHERE ma_dat_cho = ANY($1::text[]))',[maCanXoa]);
      await client.query('DELETE FROM dat_cho WHERE ma_dat_cho = ANY($1::text[])',[maCanXoa]);
    });
  }
});
