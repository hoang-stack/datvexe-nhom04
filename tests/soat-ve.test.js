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

test('N02: phạm vi bến, QR, soát từng vé, CSRF và chống soát đồng thời', async () => {
  const crypto = require('node:crypto');
  const secretCu = process.env.VE_QR_SECRET;
  process.env.VE_QR_SECRET = 'khoa-qr-gia-chi-dung-kiem-thu-n02-2026';
  const ids = [];
  const donIds = [];
  try {
    const { rows: [nv] } = await db.query(
      'SELECT id, ben_xe_id FROM nguoi_dung WHERE email = $1', ['nhanvien@datvexe.test'],
    );
    for (const cungBen of [true, false]) {
      const { rows: [c] } = await db.query(
        `INSERT INTO chuyen (tuyen_id, xe_id, gio_khoi_hanh, gio_den_du_kien, gia_ve, trang_thai)
         SELECT t.id, x.id, g.gio, g.gio + interval '1 minute', 100000, 'active'
         FROM tuyen t CROSS JOIN xe x
         CROSS JOIN LATERAL (
           SELECT (date_trunc('day', now() AT TIME ZONE 'Asia/Ho_Chi_Minh')
                   + interval '1 minute' * s) AT TIME ZONE 'Asia/Ho_Chi_Minh' AS gio
           FROM generate_series(1439, 0, -1) AS s
         ) g
         WHERE (t.ben_di_id = $1) = $2
           AND t.trang_thai = 'hoat_dong' AND x.trang_thai = 'hoat_dong'
           AND g.gio > now()
           AND NOT EXISTS (
             SELECT 1 FROM chuyen c WHERE c.xe_id = x.id AND c.trang_thai <> 'cancelled'
             AND c.gio_khoi_hanh < g.gio + interval '1 minute' AND c.gio_den_du_kien > g.gio
           )
         LIMIT 1 RETURNING id`, [nv.ben_xe_id, cungBen],
      );
      assert.ok(c, 'Cần chuyến tương lai trong ngày (không chạy test ngay trước nửa đêm)');
      ids.push(c.id);
      const { rows: [d] } = await db.query(
        `INSERT INTO dat_cho (ma_dat_cho, chuyen_id, ho_ten, tong_tien, trang_thai)
         VALUES ($1, $2, 'Khách N02 giả', 200000, 'paid') RETURNING id`,
        [cungBen ? 'N02TEST1' : 'N02TEST2', c.id],
      );
      donIds.push(d.id);
    }
    const { rows: ve } = await db.query(
      `INSERT INTO ve (dat_cho_id, chuyen_id, ma_ghe, gia, trang_thai)
       VALUES ($1,$2,'A01',100000,'paid'), ($1,$2,'A02',100000,'paid'),
              ($3,$4,'A01',100000,'paid') RETURNING id`,
      [donIds[0], ids[0], donIds[1], ids[1]],
    );
    const url = `/nhan-vien/chuyen/${ids[0]}`;
    const post = `${url}/soat-ve`;
    const gui = (phien, maVe) => phien.post(post).type('form').send({ maVe });
    assert.equal((await api.get(url)).status, 302);
    const khach = await dangNhap('khach_hang');
    assert.equal((await khach.get(url)).status, 403);
    assert.equal((await gui(khach, String(ve[0].id))).status, 403);
    const nhanVien = await dangNhap('nhan_vien');
    const nv2 = await dangNhap('nhan_vien');
    const admin = await dangNhap('quan_tri');
    assert.equal((await nhanVien.get(`/nhan-vien/chuyen/${ids[1]}`)).status, 404);
    assert.equal((await admin.get(`/nhan-vien/chuyen/${ids[1]}`)).status, 200);
    assert.equal((await nhanVien.post(`/nhan-vien/chuyen/${ids[1]}/soat-ve`).type('form').send({ maVe: String(ve[2].id) })).status, 404);
    const trang = await nhanVien.get(url);
    assert.equal(trang.status, 200);
    assert.match(trang.text, /Khách N02 giả/);
    assert.match(trang.text, /0 \/ 2/);
    assert.equal((await nhanVien.get(url).query({ q: 'khong-co-khach-n02' })).status, 200);
    assert.equal((await nhanVien.post(post).set('x-kiem-bao-mat', '1').type('form').send({ maVe: String(ve[0].id) })).status, 403);
    assert.equal((await gui(nhanVien, '')).status, 400);
    assert.equal((await gui(nhanVien, String(ve[2].id))).status, 404);
    const payload = `DVX1:${ve[0].id}`;
    const chuKy = crypto.createHmac('sha256', process.env.VE_QR_SECRET).update(payload).digest('hex');
    const gia = `${payload}:${chuKy[0] === '0' ? '1' : '0'}${chuKy.slice(1)}`;
    assert.equal((await gui(nhanVien, gia)).status, 400);
    assert.equal((await gui(nhanVien, `${payload}:${chuKy}`)).status, 303);
    assert.equal((await gui(nhanVien, String(ve[0].id))).status, 409);
    assert.equal((await db.query('SELECT trang_thai FROM dat_cho WHERE id=$1', [donIds[0]])).rows[0].trang_thai, 'paid');
    const kq = await Promise.all([gui(nhanVien, String(ve[1].id)), gui(nv2, String(ve[1].id))]);
    assert.deepEqual(kq.map((r) => r.status).sort(), [303, 409]);
    assert.equal((await db.query('SELECT trang_thai FROM dat_cho WHERE id=$1', [donIds[0]])).rows[0].trang_thai, 'checked_in');
    const { rows: daSoat } = await db.query('SELECT trang_thai, checkin_luc, checkin_boi FROM ve WHERE dat_cho_id=$1', [donIds[0]]);
    assert.ok(daSoat.every((v) => v.trang_thai === 'checked_in' && v.checkin_luc && v.checkin_boi === nv.id));
    assert.deepEqual((await demVeTheoChuyen([ids[0]])).get(ids[0]), { daBan: 2, daSoat: 2 });
    await db.query("UPDATE chuyen SET trang_thai='departed' WHERE id=$1", [ids[0]]);
    assert.equal((await gui(nhanVien, String(ve[1].id))).status, 409);
  } finally {
    if (secretCu === undefined) delete process.env.VE_QR_SECRET;
    else process.env.VE_QR_SECRET = secretCu;
    await db.query('DELETE FROM ve WHERE dat_cho_id = ANY($1::int[])', [donIds]);
    await db.query('DELETE FROM dat_cho WHERE id = ANY($1::int[])', [donIds]);
    await db.query('DELETE FROM chuyen WHERE id = ANY($1::int[])', [ids]);
  }
});


test('N02/Q06 E2E: soat mot phan va toan bo, nha xe huy va hoan 100%', async () => {
  const mail = require('../src/lib/mail');
  const { rows: [nv] } = await db.query(
    'SELECT id, ben_xe_id FROM nguoi_dung WHERE email = $1', ['nhanvien@datvexe.test'],
  );
  let chuyenId;
  const donIds = [];
  const thuTruoc = mail.thuDaGui.length;
  try {
    const { rows: [c] } = await db.query(
      `INSERT INTO chuyen (tuyen_id, xe_id, gio_khoi_hanh, gio_den_du_kien, gia_ve, trang_thai)
       SELECT t.id, x.id, g.gio, g.gio + interval '1 minute', 280000, 'active'
       FROM tuyen t CROSS JOIN xe x
       CROSS JOIN LATERAL (
         SELECT (date_trunc('day', now() AT TIME ZONE 'Asia/Ho_Chi_Minh')
                 + interval '1 minute' * s) AT TIME ZONE 'Asia/Ho_Chi_Minh' AS gio
         FROM generate_series(1439, 0, -1) AS s
       ) g
       WHERE t.ben_di_id = $1 AND t.trang_thai = 'hoat_dong' AND x.trang_thai = 'hoat_dong'
         AND g.gio > now()
         AND NOT EXISTS (
           SELECT 1 FROM chuyen c WHERE c.xe_id = x.id AND c.trang_thai <> 'cancelled'
           AND c.gio_khoi_hanh < g.gio + interval '1 minute' AND c.gio_den_du_kien > g.gio
         ) LIMIT 1 RETURNING id`, [nv.ben_xe_id],
    );
    assert.ok(c, 'Can chuyen tuong lai trong ngay');
    chuyenId = c.id;
    for (const [ma, email, tong] of [
      ['N33PART1', 'partial-n33@example.invalid', 560000],
      ['N33FULL1', 'full-n33@example.invalid', 280000],
    ]) {
      const { rows: [d] } = await db.query(
        `INSERT INTO dat_cho (ma_dat_cho, chuyen_id, ho_ten, email, tong_tien, trang_thai)
         VALUES ($1, $2, 'Khach test N33', $3, $4, 'paid') RETURNING id`,
        [ma, chuyenId, email, tong],
      );
      donIds.push(d.id);
    }
    const { rows: ve } = await db.query(
      `INSERT INTO ve (dat_cho_id, chuyen_id, ma_ghe, gia, trang_thai)
       VALUES ($1,$3,'A01',280000,'paid'), ($1,$3,'A02',280000,'paid'),
              ($2,$3,'A03',280000,'paid') RETURNING id, ma_ghe`,
      [donIds[0], donIds[1], chuyenId],
    );
    const nhanVien = await dangNhap('nhan_vien');
    const admin = await dangNhap('quan_tri');
    const post = '/nhan-vien/chuyen/' + chuyenId + '/soat-ve';
    for (const ghe of ['A01', 'A03']) {
      const id = ve.find(v => v.ma_ghe === ghe).id;
      assert.equal((await nhanVien.post(post).type('form').send({ maVe: String(id) })).status, 303);
    }
    const before = await db.query(
      'SELECT id, trang_thai FROM dat_cho WHERE id = ANY($1::int[]) ORDER BY id', [donIds]);
    assert.deepEqual(before.rows.map(d => d.trang_thai), ['paid', 'checked_in']);
    const lichSoat = await db.query(
      'SELECT id, checkin_luc, checkin_boi FROM ve WHERE chuyen_id = $1 ORDER BY id', [chuyenId]);
    const url = '/quan-tri/chuyen/' + chuyenId + '/huy';
    assert.equal((await nhanVien.post(url).type('form').send({ lyDo: 'Test huy chuyen N33' })).status, 403);
    const huy = () => admin.post(url).type('form').send({ lyDo: 'Test huy chuyen N33' });
    assert.ok([302, 303].includes((await huy()).status));
    const { rows: [chuyen] } = await db.query('SELECT trang_thai FROM chuyen WHERE id = $1', [chuyenId]);
    assert.equal(chuyen.trang_thai, 'cancelled');
    const { rows: dons } = await db.query(
      'SELECT trang_thai, so_tien_hoan FROM dat_cho WHERE id = ANY($1::int[]) ORDER BY id', [donIds]);
    assert.deepEqual(dons.map(d => [d.trang_thai, Number(d.so_tien_hoan)]),
      [['cancelled', 560000], ['cancelled', 280000]]);
    const { rows: ves } = await db.query(
      'SELECT id, trang_thai, checkin_luc, checkin_boi FROM ve WHERE chuyen_id = $1 ORDER BY id', [chuyenId]);
    assert.ok(ves.every(v => v.trang_thai === 'cancelled'));
    assert.deepEqual(ves.map(({id, checkin_luc, checkin_boi}) => ({id, checkin_luc, checkin_boi})), lichSoat.rows);
    assert.equal(mail.thuDaGui.length, thuTruoc + 2);
    const thu = mail.thuDaGui.slice(thuTruoc);
    for (const [email, ma, tien] of [
      ['partial-n33@example.invalid', 'N33PART1', 560000],
      ['full-n33@example.invalid', 'N33FULL1', 280000],
    ]) {
      const m = thu.find(x => x.to === email);
      assert.ok(m);
      assert.ok(m.subject.includes(ma));
      assert.ok(m.html.includes(tien.toLocaleString('vi-VN')));
    }
    assert.equal((await huy()).status, 409);
    assert.equal(mail.thuDaGui.length, thuTruoc + 2);
    console.log('N02/Q06 E2E PASS: partial 560000, full 280000, 2 emails, check-in history retained, no duplicate refund');
  } finally {
    if (chuyenId) {
      await db.query('DELETE FROM ve WHERE chuyen_id = $1', [chuyenId]);
      await db.query('DELETE FROM dat_cho WHERE chuyen_id = $1', [chuyenId]);
      await db.query('DELETE FROM chuyen WHERE id = $1', [chuyenId]);
    }
  }
});
