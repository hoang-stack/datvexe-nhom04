const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { api, db, dangNhap } = require('./tro-giup');
const { demVeTheoChuyen } = require('../src/modules/soat-ve/truy-van');

after(() => db.pool.end());

test('N01: chặn khách và người chưa đăng nhập', async () => {
  const chua = await api.get('/nhan-vien');
  assert.equal(chua.status, 302);
  const khach = await dangNhap('khach_hang');
  assert.equal((await khach.get('/nhan-vien')).status, 403);
});

test('N01: chuyến hôm nay theo bến, quản trị xem tất cả, đếm vé và tìm kiếm', async () => {
  // Tạo fixture trên CSDL test, chọn xe không có chuyến trùng khung giờ.
  const { rows: [nv] } = await db.query(
    "SELECT ben_xe_id FROM nguoi_dung WHERE email = $1", ['nhanvien@datvexe.test'],
  );
  const ids = [];
  const donIds = [];
  try {
    for (const cungBen of [true, false]) {
      const { rows: [c] } = await db.query(
        `INSERT INTO chuyen (tuyen_id, xe_id, gio_khoi_hanh, gio_den_du_kien, gia_ve, trang_thai)
         SELECT t.id, x.id, g.gio, g.gio + interval '1 minute', 100000, 'completed'
         FROM tuyen t CROSS JOIN xe x
         CROSS JOIN LATERAL (
           SELECT (date_trunc('day', now() AT TIME ZONE 'Asia/Ho_Chi_Minh')
                   + interval '1 minute' * s) AT TIME ZONE 'Asia/Ho_Chi_Minh' AS gio
           FROM generate_series(0, 1438) AS s
         ) g
         WHERE (t.ben_di_id = $1) = $2
           AND t.trang_thai = 'hoat_dong' AND x.trang_thai = 'hoat_dong'
           AND NOT EXISTS (
             SELECT 1 FROM chuyen c WHERE c.xe_id = x.id AND c.trang_thai <> 'cancelled'
             AND c.gio_khoi_hanh < g.gio + interval '1 minute' AND c.gio_den_du_kien > g.gio
           )
         LIMIT 1 RETURNING id`,
        [nv.ben_xe_id, cungBen],
      );
      assert.ok(c, 'Cần tuyến hoạt động ở hai bến và xe trống');
      ids.push(c.id);
    }
    const { rows: [d] } = await db.query(
      `INSERT INTO dat_cho (ma_dat_cho, chuyen_id, tong_tien, trang_thai)
       VALUES ('N01TEST1', $1, 200000, 'paid') RETURNING id`, [ids[0]],
    );
    donIds.push(d.id);
    await db.query(
      `INSERT INTO ve (dat_cho_id, chuyen_id, ma_ghe, gia, trang_thai)
       VALUES ($1, $2, 'A01', 100000, 'paid'),
              ($1, $2, 'A02', 100000, 'checked_in'),
              ($1, $2, 'A03', 100000, 'cancelled'),
              ($1, $2, 'A04', 100000, 'pending'),
              ($1, $2, 'A05', 100000, 'expired')`,
      [d.id, ids[0]],
    );
    const dem = await demVeTheoChuyen(ids);
    assert.deepEqual(dem.get(ids[0]), { daBan: 2, daSoat: 1 });
    assert.equal(dem.has(ids[1]), false);
    assert.equal((await demVeTheoChuyen([])).size, 0);

    const nvPhien = await dangNhap('nhan_vien');
    const res = await nvPhien.get('/nhan-vien').query({ benXeId: 99999 });
    assert.equal(res.status, 200);
    assert.ok(res.text.includes(`/nhan-vien/chuyen/${ids[0]}"`));
    assert.ok(!res.text.includes(`/nhan-vien/chuyen/${ids[1]}"`));
    assert.match(res.text, /1 \/ 2/);

    const admin = await dangNhap('quan_tri');
    const tatCa = await admin.get('/nhan-vien');
    assert.equal(tatCa.status, 200);
    for (const id of ids) assert.ok(tatCa.text.includes(`/nhan-vien/chuyen/${id}"`));

    const rong = await nvPhien.get('/nhan-vien').query({ q: 'N01-khong-ton-tai-xyz' });
    assert.equal(rong.status, 200);
    assert.match(rong.text, /Không có chuyến phù hợp/);
    assert.equal((await nvPhien.get('/nhan-vien').query({ q: 'x'.repeat(101) })).status, 400);
  } finally {
    await db.query('DELETE FROM ve WHERE dat_cho_id = ANY($1::int[])', [donIds]);
    await db.query('DELETE FROM dat_cho WHERE id = ANY($1::int[])', [donIds]);
    await db.query('DELETE FROM chuyen WHERE id = ANY($1::int[])', [ids]);
  }
});
