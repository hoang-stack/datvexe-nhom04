const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const db = require('../src/db');

const {
  traCuuDatCho,
  layDatChoCuaNguoiDung,
} = require('../src/modules/dat-ve/dung-chung');

const url = process.env.DATABASE_URL;
const duocPhep =
  process.env.DATVE_DB_INTEGRATION === '1' &&
  url &&
  new URL(url).pathname === '/datvexe_so_do_test';

after(async () => {
  await db.pool.end();
});

test('K08: tra cuu dung email, sai email', {
  skip: !duocPhep,
}, async () => {
  const dung = await traCuuDatCho(
    'DEMO4001',
    'demo400@example.invalid'
  );

  assert.ok(dung);
  assert.equal(dung.maDatCho, 'DEMO4001');
  assert.equal(dung.trangThai, 'paid');
  assert.deepEqual(dung.ghe, ['A01']);
  assert.equal(dung.tongTien, 380000);

  const sai = await traCuuDatCho(
    'DEMO4001',
    'sai@example.com'
  );

  assert.equal(sai, null);
});

test('K08: lich su dat ve va phan quyen', {
  skip: !duocPhep,
}, async () => {
  const ma = 'IT' + crypto.randomBytes(3)
    .toString('hex').toUpperCase();

  let id;

  try {
    id = await db.giaoDich(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO dat_cho (
          ma_dat_cho, chuyen_id, nguoi_dung_id,
          ho_ten, so_dien_thoai, email,
          tong_tien, trang_thai, giu_den
        )
        VALUES (
          $1, 2, 3, 'Khach integration test',
          '0900000401', 'integration@example.invalid',
          300000, 'pending',
          NOW() + INTERVAL '10 minutes'
        )
        RETURNING id`,
        [ma]
      );

      await client.query(
        `INSERT INTO ve (
          dat_cho_id, chuyen_id, ma_ghe,
          gia, trang_thai
        )
        VALUES ($1, 2, 'A02', 300000, 'pending')`,
        [rows[0].id]
      );

      return rows[0].id;
    });

    const cuaChuDon = await layDatChoCuaNguoiDung(3);
    const don = cuaChuDon.find(x => x.maDatCho === ma);

    assert.ok(don);
    assert.equal(don.chuyenId, 2);
    assert.equal(don.trangThai, 'pending');
    assert.equal(don.tongTien, 300000);
    assert.deepEqual(don.ghe, ['A02']);
    assert.equal(don.coTheHuy, true);

    const cuaNguoiKhac = await layDatChoCuaNguoiDung(4);
    assert.equal(
      cuaNguoiKhac.some(x => x.maDatCho === ma),
      false
    );
  } finally {
    if (id !== undefined) {
      await db.giaoDich(async client => {
        await client.query(
          'DELETE FROM ve WHERE dat_cho_id = $1',
          [id]
        );
        await client.query(
          'DELETE FROM dat_cho WHERE id = $1',
          [id]
        );
      });
    }
  }
});

test('K08: chu don huy pending, nguoi khac bi chan', {
  skip: !duocPhep,
}, async () => {
  const ma = 'HC' + crypto.randomBytes(3)
    .toString('hex').toUpperCase();
  let id;

  try {
    id = await db.giaoDich(async client => {
      const { rows } = await client.query(
        `INSERT INTO dat_cho
          (ma_dat_cho, chuyen_id, nguoi_dung_id,
           ho_ten, tong_tien, trang_thai, giu_den)
         VALUES ($1, 2, 3, 'Khach test', 300000,
                 'pending', NOW() + INTERVAL '10 minutes')
         RETURNING id`,
        [ma]
      );

      await client.query(
        `INSERT INTO ve
          (dat_cho_id, chuyen_id, ma_ghe, gia, trang_thai)
         VALUES ($1, 2, 'A03', 300000, 'pending')`,
        [rows[0].id]
      );

      return rows[0].id;
    });

    const { huyDatCho } =
      require('../src/modules/dat-ve/dung-chung');

    await assert.rejects(
      huyDatCho(ma, {
        id: 4,
        vaiTro: 'khach_hang',
      }, 'Thu huy sai quyen'),
      err => err.status === 403
    );

    // Đảm bảo lần hủy sai quyền không thay đổi dữ liệu.
    const truoc = await db.query(
      'SELECT trang_thai FROM dat_cho WHERE id = $1',
      [id]
    );
    assert.equal(truoc.rows[0].trang_thai, 'pending');

    const ketQua = await huyDatCho(
      ma,
      { id: 3, vaiTro: 'khach_hang' },
      'Khong con nhu cau'
    );

    assert.equal(ketQua.trangThai, 'cancelled');
    assert.equal(ketQua.soTienHoan, 0);

    const { rows } = await db.query(
      `SELECT d.trang_thai AS dat_cho,
              v.trang_thai AS ve
       FROM dat_cho d
       JOIN ve v ON v.dat_cho_id = d.id
       WHERE d.id = $1`,
      [id]
    );

    assert.equal(rows.length, 1);
    assert.equal(rows[0].dat_cho, 'cancelled');
    assert.equal(rows[0].ve, 'cancelled');
  } finally {
    if (id !== undefined) {
      await db.giaoDich(async client => {
        await client.query(
          'DELETE FROM ve WHERE dat_cho_id = $1', [id]
        );
        await client.query(
          'DELETE FROM dat_cho WHERE id = $1', [id]
        );
      });
    }
  }
});

test('Q06/K08: huy ca chuyen trong transaction va rollback', {
  skip: !duocPhep,
}, async () => {
  const { huyMoiDatChoCuaChuyen } =
    require('../src/modules/dat-ve/dung-chung');

  const maPending = 'HP' + crypto.randomBytes(3)
    .toString('hex').toUpperCase();
  const maPaid = 'HD' + crypto.randomBytes(3)
    .toString('hex').toUpperCase();

  const client = await db.pool.connect();
  let dangGiaoDich = false;

  try {
    await client.query('BEGIN');
    dangGiaoDich = true;

    const chuyen = await client.query(
      'SELECT id FROM chuyen WHERE id = 2 FOR UPDATE'
    );
    assert.equal(chuyen.rows.length, 1);

    // Không thử hủy chuyến đã có đơn từ trước.
    const hienCo = await client.query(
      `SELECT COUNT(*)::integer AS so
       FROM dat_cho WHERE chuyen_id = 2`
    );
    assert.equal(hienCo.rows[0].so, 0);

    async function taoDon(ma, ghe, trangThai) {
      const { rows } = await client.query(
        `INSERT INTO dat_cho
          (ma_dat_cho, chuyen_id, nguoi_dung_id,
           ho_ten, email, tong_tien, trang_thai, giu_den)
         VALUES ($1, 2, 3, 'Khach test',
                 'test@example.invalid', 300000,
                 $2, NOW() + INTERVAL '10 minutes')
         RETURNING id`,
        [ma, trangThai]
      );

      await client.query(
        `INSERT INTO ve
          (dat_cho_id, chuyen_id, ma_ghe, gia, trang_thai)
         VALUES ($1, 2, $2, 300000, $3)`,
        [rows[0].id, ghe, trangThai]
      );
    }

    await taoDon(maPending, 'A04', 'pending');
    await taoDon(maPaid, 'A05', 'paid');

    const ketQua = await huyMoiDatChoCuaChuyen(
      2, { client }
    );

    assert.equal(ketQua.length, 2);

    const pending = ketQua.find(
      x => x.maDatCho === maPending
    );
    const paid = ketQua.find(
      x => x.maDatCho === maPaid
    );

    assert.ok(pending);
    assert.ok(paid);
    assert.equal(pending.soTienHoan, 0);
    assert.equal(paid.soTienHoan, 300000);

    const { rows } = await client.query(
      `SELECT d.ma_dat_cho,
              d.trang_thai AS dat_cho,
              v.trang_thai AS ve
       FROM dat_cho d
       JOIN ve v ON v.dat_cho_id = d.id
       WHERE d.ma_dat_cho IN ($1, $2)`,
      [maPending, maPaid]
    );

    assert.equal(rows.length, 2);

    for (const row of rows) {
      assert.equal(row.dat_cho, 'cancelled');
      assert.equal(row.ve, 'cancelled');
    }

    await client.query('ROLLBACK');
    dangGiaoDich = false;

    // Kiểm tra không còn đơn thử nghiệm sau rollback.
    const conLai = await db.query(
      `SELECT id FROM dat_cho
       WHERE ma_dat_cho IN ($1, $2)`,
      [maPending, maPaid]
    );
    assert.equal(conLai.rows.length, 0);
  } finally {
    if (dangGiaoDich) {
      await client.query('ROLLBACK');
    }
    client.release();
  }
});

test('K04: HTTP giu ghe 10 phut va chan dat trung', {
  skip: !duocPhep,
}, async () => {
  const csdl = new URL(require('../src/cau-hinh').csdl);

  assert.equal(csdl.pathname, '/datvexe_so_do_test');
  assert.equal(csdl.hostname, 'localhost');
  assert.equal(csdl.port, '5434');

  const { api } = require('./tro-giup');
  const maCanXoa = [];

  try {
    const { rows: chuyenRows } = await db.query(
      `SELECT id
       FROM chuyen
       WHERE trang_thai = 'active'
         AND gio_khoi_hanh > NOW() + INTERVAL '2 hours'
       ORDER BY gio_khoi_hanh DESC
       LIMIT 30`
    );

    let chuyenId;
    let maGhe;

    for (const chuyen of chuyenRows) {
      const res = await api.get(`/api/chuyen/${chuyen.id}/ghe`);
      const gheTrong = res.body.ghe?.find(
        ghe => ghe.trangThai === 'trong'
      );

      if (res.status === 200 && gheTrong) {
        chuyenId = chuyen.id;
        maGhe = gheTrong.maGhe;
        break;
      }
    }

    assert.ok(chuyenId, 'Khong co chuyen tuong lai de test');

    const lan1 = await api.post('/api/dat-ve/giu-ghe')
      .send({ chuyenId, ghe: [maGhe] });

    if (lan1.body.maDatCho) {
      maCanXoa.push(lan1.body.maDatCho);
    }

    assert.equal(lan1.status, 201);
    assert.equal(lan1.body.soPhutGiu, 10);
    assert.equal(lan1.body.trangThai, 'pending');

    const trangThai = await api.get(
      `/api/chuyen/${chuyenId}/ghe`
    );

    assert.equal(trangThai.status, 200);
    assert.equal(
      trangThai.body.ghe.find(
        ghe => ghe.maGhe === maGhe
      ).trangThai,
      'dang_giu'
    );

    const lan2 = await api.post('/api/dat-ve/giu-ghe')
      .send({ chuyenId, ghe: [maGhe] });

    if (lan2.body.maDatCho) {
      maCanXoa.push(lan2.body.maDatCho);
    }

    assert.equal(lan2.status, 409);
  } finally {
    if (maCanXoa.length) {
      await db.giaoDich(async client => {
        await client.query(
          `DELETE FROM ve
           WHERE dat_cho_id IN (
             SELECT id FROM dat_cho
             WHERE ma_dat_cho = ANY($1::text[])
           )`,
          [maCanXoa]
        );

        await client.query(
          `DELETE FROM dat_cho
           WHERE ma_dat_cho = ANY($1::text[])`,
          [maCanXoa]
        );
      });
    }
  }
});

test('K04: HTTP tu choi yeu cau giu ghe khong hop le', { skip: !duocPhep }, async () => {
  const { api } = require('./tro-giup');
  const url = new URL(require('../src/cau-hinh').csdl);

  assert.equal(url.pathname, '/datvexe_so_do_test');
  assert.equal(url.hostname, 'localhost');
  assert.equal(url.port, '5434');

  const cases = [
    {
      ten: 'Chuyen da khoi hanh',
      body: { chuyenId: 1, ghe: ['A02'] },
      status: 409,
    },
    {
      ten: 'Chuyen khong ton tai',
      body: { chuyenId: 999999, ghe: ['A01'] },
      status: 404,
    },
    {
      ten: 'Ghe khong thuoc so do',
      body: { chuyenId: 40, ghe: ['Z99'] },
      status: 400,
    },
    {
      ten: 'Vuot gioi han 5 ghe',
      body: {
        chuyenId: 40,
        ghe: ['A01', 'A02', 'A03', 'A04', 'A05', 'A06'],
      },
      status: 400,
    },
    {
      ten: 'Danh sach ghe rong',
      body: { chuyenId: 40, ghe: [] },
      status: 400,
    },
  ];

  for (const tc of cases) {
    const res = await api.post('/api/dat-ve/giu-ghe')
      .send(tc.body);

    assert.equal(
      res.status,
      tc.status,
      tc.ten + ': ' + JSON.stringify(res.body),
    );
  }
});
