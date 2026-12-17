const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { db } = require('./tro-giup');
const config = require('../backend/cau-hinh');
const { hetHanDatCho } = require('../backend/modules/dat-ve/tac-vu');

after(async () => {
  await db.pool.end();
});

test('hetHanDatCho: het han dat cho va ve, chay lai khong doi', async () => {
  assert.equal(config.laTest, true);

  const { rows: csdl } = await db.query(
    'SELECT current_database() AS ten'
  );

  assert.equal(csdl[0].ten, 'datvexe_test');

  const tienTo = crypto.randomBytes(3).toString('hex').toUpperCase();
  const maHetHan = 'EH' + tienTo;
  const maConHan = 'CH' + tienTo;
  const maPaid = 'PD' + tienTo;
  const danhSachMa = [maHetHan, maConHan, maPaid];

  async function taoDon(client, ma, trangThai, giuDen, ghe) {
    const { rows } = await client.query(
      `INSERT INTO dat_cho
        (ma_dat_cho, chuyen_id, nguoi_dung_id,
         ho_ten, email, tong_tien, trang_thai, giu_den)
       VALUES ($1, 2, 3, 'Khach test het han',
               'test@example.invalid', $2, $3,
               NOW() + $4::interval)
       RETURNING id`,
      [ma, ghe.length * 300000, trangThai, giuDen]
    );

    for (const maGhe of ghe) {
      await client.query(
        `INSERT INTO ve
          (dat_cho_id, chuyen_id, ma_ghe, gia, trang_thai)
         VALUES ($1, 2, $2, 300000, $3)`,
        [rows[0].id, maGhe, trangThai]
      );
    }
  }

  async function layTrangThai() {
    const { rows } = await db.query(
      `SELECT d.ma_dat_cho,
              v.ma_ghe,
              d.trang_thai AS dat_cho,
              v.trang_thai AS ve
       FROM dat_cho d
       JOIN ve v ON v.dat_cho_id = d.id
       WHERE d.ma_dat_cho = ANY($1::text[])
       ORDER BY d.ma_dat_cho, v.ma_ghe`,
      [danhSachMa]
    );

    return rows;
  }

  try {
    await db.giaoDich(async client => {
      await taoDon(
        client, maHetHan, 'pending', '-5 minutes', ['A02', 'A03']
      );

      await taoDon(
        client, maConHan, 'pending', '10 minutes', ['A04']
      );

      await taoDon(
        client, maPaid, 'paid', '-5 minutes', ['A05']
      );
    });

    const truoc = await layTrangThai();

    assert.equal(truoc.length, 4);

    for (const row of truoc) {
      const trangThai = row.ma_dat_cho === maPaid
        ? 'paid'
        : 'pending';

      assert.equal(row.dat_cho, trangThai);
      assert.equal(row.ve, trangThai);
    }

    const lan1 = await hetHanDatCho();

    assert.ok(lan1 >= 1);

    const sau = await layTrangThai();

    assert.equal(sau.length, 4);

    for (const row of sau) {
      let mongDoi = 'pending';

      if (row.ma_dat_cho === maHetHan) {
        mongDoi = 'expired';
      } else if (row.ma_dat_cho === maPaid) {
        mongDoi = 'paid';
      }

      assert.equal(row.dat_cho, mongDoi);
      assert.equal(row.ve, mongDoi);
    }

    const lan2 = await hetHanDatCho();

    assert.equal(lan2, 0);
    assert.deepEqual(await layTrangThai(), sau);
  } finally {
    await db.giaoDich(async client => {
      await client.query(
        `DELETE FROM ve
         WHERE dat_cho_id IN (
           SELECT id FROM dat_cho
           WHERE ma_dat_cho = ANY($1::text[])
         )`,
        [danhSachMa]
      );

      await client.query(
        `DELETE FROM dat_cho
         WHERE ma_dat_cho = ANY($1::text[])`,
        [danhSachMa]
      );
    });
  }
});
