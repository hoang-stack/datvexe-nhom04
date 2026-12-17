const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { api, db, taoPhien } = require('./tro-giup');
const mail = require('../backend/lib/mail');

after(async () => db.pool.end());

const email = 'khach-vang-lai-k08@example.invalid';
const phone = '0900000430';
const lyDo = 'Thay doi ke hoach';
const yeuCau = '/tra-cuu/yeu-cau-huy';
const xacNhan = '/tra-cuu/xac-nhan-huy';

async function voiDon({ trangThai = 'paid', chu = null, daSoat = false, som = false } = {}, fn) {
  const ma = 'VL' + crypto.randomBytes(3).toString('hex').toUpperCase();
  const { rows: [chuyen] } = await db.query(
    `INSERT INTO chuyen (tuyen_id, xe_id, gio_khoi_hanh, gio_den_du_kien, gia_ve, trang_thai)
     SELECT t.tuyen_id, x.id, NOW() + $1::interval, NOW() + $1::interval + INTERVAL '5 hours',
       380000, 'active'
     FROM (SELECT tuyen_id FROM chuyen ORDER BY id LIMIT 1) t CROSS JOIN xe x
     WHERE NOT EXISTS (
       SELECT 1 FROM chuyen c WHERE c.xe_id = x.id AND c.trang_thai <> 'cancelled'
         AND c.gio_khoi_hanh < NOW() + $1::interval + INTERVAL '5 hours'
         AND c.gio_den_du_kien > NOW() + $1::interval
     )
     ORDER BY x.id LIMIT 1 RETURNING id`,
    [som ? '12 hours' : '60 days'],
  );
  let id;
  try {
    const { rows: [don] } = await db.query(
      `INSERT INTO dat_cho (ma_dat_cho, chuyen_id, nguoi_dung_id, ho_ten, email, so_dien_thoai,
         tong_tien, trang_thai, giu_den)
       VALUES ($1, $2, $3, 'Khach test K08', $4, $5, 380000, $6, NOW() + INTERVAL '10 minutes')
       RETURNING id`, [ma, chuyen.id, chu, email, phone, trangThai],
    );
    id = don.id;
    await db.query(
      `INSERT INTO ve (dat_cho_id, chuyen_id, ma_ghe, gia, trang_thai)
       VALUES ($1, $2, 'A01', 380000, $3)`, [id, chuyen.id, daSoat ? 'checked_in' : trangThai],
    );
    await fn({ ma, id, chuyenId: chuyen.id });
  } finally {
    await db.giaoDich(async (client) => {
      if (id) {
        await client.query('DELETE FROM ve WHERE dat_cho_id = $1', [id]);
        await client.query('DELETE FROM dat_cho WHERE id = $1', [id]);
      }
      await client.query('DELETE FROM chuyen WHERE id = $1', [chuyen.id]);
    });
  }
}

async function docDon(id) {
  const { rows: [don] } = await db.query(
    `SELECT d.trang_thai AS don, v.trang_thai AS ve, d.so_tien_hoan, d.ly_do_huy,
       d.ma_huy_vang_lai_bam AS bam
     FROM dat_cho d JOIN ve v ON v.dat_cho_id = d.id WHERE d.id = $1`, [id],
  );
  return don;
}

async function xinMa(ma, lienHe = phone) {
  const res = await api.post(yeuCau).type('form').send({ maDatCho: ma, lienHe, lyDo });
  assert.equal(res.status, 303);
  assert.equal(res.headers.location, '/tra-cuu');
}

async function nhanMa(ma, lienHe = phone) {
  const truoc = mail.thuDaGui.length;
  await xinMa(ma, lienHe);
  assert.equal(mail.thuDaGui.length, truoc + 1);
  const thu = mail.thuDaGui.at(-1);
  assert.equal(thu.to, email);
  assert.ok(thu.subject.includes(ma));
  const match = thu.html.match(/#([A-Z0-9]{8})\.([A-Za-z0-9_-]{43})/);
  assert.ok(match, 'Email phai co link xac nhan');
  assert.equal(match[1], ma);
  return match[2];
}

const huy = (ma, token) => api.post(xacNhan).type('form')
  .send({ maDatCho: ma, maXacNhan: token, lyDo: 'Ly do bi sua' });

test('K08 vang lai: nhan lien he rieng, loi form giu ly do va cho sua lai', async () => {
  await voiDon({}, async ({ ma }) => {
    const tra = await api.post('/tra-cuu').type('form').send({ maDatCho: ma, lienHe: phone });
    assert.equal(tra.status, 200);
    assert.equal((tra.text.match(/id="o-lienHe"/g) || []).length, 1);
    assert.match(tra.text, /<label for="o-lienHeHuy"[^>]*>Nhập lại số điện thoại hoặc email đặt vé/);
    assert.match(tra.text, /id="o-lienHeHuy"\s+name="lienHeHuy"/);

    const truoc = mail.thuDaGui.length;
    const lyDoDai = 'a'.repeat(501);
    const saiLyDo = await api.post(yeuCau).type('form')
      .send({ maDatCho: ma, lienHeHuy: phone, lyDo: lyDoDai });
    assert.equal(saiLyDo.status, 400);
    assert.match(saiLyDo.text, new RegExp(`Đặt chỗ ${ma}`));
    assert.match(saiLyDo.text, /action="\/tra-cuu\/yeu-cau-huy"/);
    assert.match(saiLyDo.text, /name="lienHeHuy"\s+value="0900000430"/);
    assert.match(saiLyDo.text, /Lý do hủy tối đa 500 ký tự/);
    assert.ok(saiLyDo.text.includes(`${lyDoDai}</textarea>`));

    const saiLienHe = await api.post(yeuCau).type('form')
      .send({ maDatCho: ma, lienHeHuy: '090', lyDo });
    assert.equal(saiLienHe.status, 400);
    assert.match(saiLienHe.text, /action="\/tra-cuu\/yeu-cau-huy"/);
    assert.match(saiLienHe.text, /name="lienHeHuy"\s+value="090"/);
    assert.match(saiLienHe.text, /id="loi-lienHeHuy">Vui lòng nhập số điện thoại 10 số hoặc email hợp lệ/);
    assert.doesNotMatch(saiLienHe.text, new RegExp(`Đặt chỗ ${ma}`));
    assert.equal(mail.thuDaGui.length, truoc);

    const guiLai = await api.post(yeuCau).type('form').send({ maDatCho: ma, lienHeHuy: phone, lyDo });
    assert.equal(guiLai.status, 303);
    assert.equal(mail.thuDaGui.length, truoc + 1);
  });
});

test('K08 vang lai: email, GET an toan, CSRF, huy dong thoi, hoan 90% va giai phong ghe', async () => {
  await voiDon({}, async ({ ma, id, chuyenId }) => {
    const tra = await api.post('/tra-cuu').type('form').send({ maDatCho: ma, lienHe: phone });
    assert.equal(tra.status, 200);
    assert.match(tra.text, /action="\/tra-cuu\/yeu-cau-huy"/);
    assert.doesNotMatch(tra.text, /action="\/tra-cuu\/huy"/);
    const truoc = mail.thuDaGui.length;
    await xinMa(ma, 'sai@example.invalid');
    assert.equal(mail.thuDaGui.length, truoc);
    assert.equal((await api.post('/tra-cuu/huy').type('form').send({ maDatCho: ma, lyDo })).status, 302);
    const token = await nhanMa(ma);
    const don = await docDon(id);
    assert.equal(don.don, 'paid');
    assert.match(don.bam, /^[a-f0-9]{64}$/);
    assert.notEqual(don.bam, token);
    await xinMa(ma);
    assert.equal(mail.thuDaGui.length, truoc + 1);
    assert.equal((await huy(ma, 'A'.repeat(43))).status, 403);
    const phien = taoPhien();
    const page = await phien.get(xacNhan);
    assert.equal(page.status, 200);
    assert.equal(page.headers['cache-control'], 'no-store');
    assert.equal(page.headers['referrer-policy'], 'no-referrer');
    assert.equal((await docDon(id)).don, 'paid');
    assert.equal((await phien.post(xacNhan).set('x-kiem-bao-mat', '1').type('form')
      .send({ maDatCho: ma, maXacNhan: token })).status, 403);
    const csrf = page.text.match(/<meta name="csrf-token" content="([^"]+)"/)?.[1];
    assert.ok(csrf);
    const gui = () => phien.post(xacNhan).set('x-kiem-bao-mat', '1').type('form')
      .send({ maDatCho: ma, maXacNhan: token, _csrf: csrf });
    const hai = await Promise.all([gui(), gui()]);
    assert.deepEqual(hai.map(x => x.status).sort(), [303, 403]);
    const sau = await docDon(id);
    assert.deepEqual(sau, { don: 'cancelled', ve: 'cancelled', so_tien_hoan: 342000, ly_do_huy: lyDo, bam: null });
    const { rows: [ghe] } = await db.query(
      `SELECT COUNT(*)::int AS so FROM ve WHERE chuyen_id = $1 AND ma_ghe = 'A01'
       AND trang_thai IN ('pending','paid','checked_in')`, [chuyenId],
    );
    assert.equal(ghe.so, 0);
    assert.equal((await huy(ma, token)).status, 403);
  });
});

test('K08 vang lai: pending hoan 0, ma het han va ma cu bi vo hieu', async () => {
  await voiDon({ trangThai: 'pending' }, async ({ ma, id }) => {
    const token = await nhanMa(ma, email.toUpperCase());
    await db.query("UPDATE dat_cho SET ma_huy_vang_lai_het_han = NOW() - INTERVAL '1 second' WHERE id = $1", [id]);
    assert.equal((await huy(ma, token)).status, 403);
    const moi = await nhanMa(ma);
    assert.notEqual(moi, token);
    assert.equal((await huy(ma, token)).status, 403);
    assert.equal((await huy(ma, moi)).status, 303);
    assert.deepEqual(await docDon(id), { don: 'cancelled', ve: 'cancelled', so_tien_hoan: 0, ly_do_huy: lyDo, bam: null });
  });
});

test('K08 vang lai: khong cap ma cho don tai khoan, ve da soat hoac duoi 24 gio', async () => {
  for (const opts of [{ chu: 3 }, { daSoat: true }, { som: true }, { trangThai: 'checked_in' }]) {
    await voiDon(opts, async ({ ma, id }) => {
      const truoc = mail.thuDaGui.length;
      await xinMa(ma);
      assert.equal(mail.thuDaGui.length, truoc);
      assert.equal((await docDon(id)).bam, null);
      assert.equal((await huy(ma, 'A'.repeat(43))).status, 403);
    });
  }
});

test('K08 vang lai: kiem tra lai trang thai, email va han huy luc xac nhan', async () => {
  await voiDon({ trangThai: 'pending' }, async ({ ma, id }) => {
    const token = await nhanMa(ma);
    await db.giaoDich(async (client) => {
      await client.query("UPDATE dat_cho SET trang_thai = 'paid' WHERE id = $1", [id]);
      await client.query("UPDATE ve SET trang_thai = 'paid' WHERE dat_cho_id = $1", [id]);
    });
    assert.equal((await huy(ma, token)).status, 403);
    assert.equal((await docDon(id)).don, 'paid');
  });
  await voiDon({}, async ({ ma, id }) => {
    const token = await nhanMa(ma);
    await db.query("UPDATE dat_cho SET email = 'moi@example.invalid' WHERE id = $1", [id]);
    assert.equal((await huy(ma, token)).status, 403);
    assert.equal((await docDon(id)).don, 'paid');
  });
  await voiDon({}, async ({ ma, id, chuyenId }) => {
    const token = await nhanMa(ma);
    const { rows: [chuyen] } = await db.query('SELECT gio_khoi_hanh FROM chuyen WHERE id = $1', [chuyenId]);
    // Kiểm tra lại mốc 24 giờ trong chính nghiệp vụ, không sửa lịch xe mẫu.
    const that = Date.now;
    try {
      Date.now = () => chuyen.gio_khoi_hanh.getTime() - 86400000 + 1;
      // Mã phải còn hạn trong mô phỏng này để thực sự đi tới kiểm tra mốc 24 giờ.
      await db.query('UPDATE dat_cho SET ma_huy_vang_lai_het_han = $2 WHERE id = $1',
        [id, new Date(Date.now() + 60000)]);
      assert.equal((await huy(ma, token)).status, 409);
    } finally { Date.now = that; }
    assert.equal((await docDon(id)).don, 'paid');
  });
  await voiDon({}, async ({ ma, id }) => {
    const token = await nhanMa(ma);
    await db.query("UPDATE ve SET trang_thai = 'checked_in' WHERE dat_cho_id = $1", [id]);
    assert.equal((await huy(ma, token)).status, 409);
    assert.equal((await docDon(id)).don, 'paid');
  });
});

test('K08 vang lai: loi SMTP khong huy don, CSRF va gioi han yeu cau', async (t) => {
  await voiDon({}, async ({ ma, id }) => {
    const guiMail = t.mock.method(mail, 'guiMailTheoMau', async () => { throw new Error('SMTP test'); });
    await xinMa(ma);
    assert.equal(guiMail.mock.callCount(), 1);
    assert.equal((await docDon(id)).don, 'paid');
    const phien = taoPhien();
    const page = await phien.get('/tra-cuu');
    const csrf = page.text.match(/<meta name="csrf-token" content="([^"]+)"/)?.[1];
    assert.ok(csrf);
    const gui = (coToken) => phien.post(yeuCau).set('x-kiem-bao-mat', '1').type('form')
      .send({ maDatCho: ma, lienHe: 'sai@example.invalid', lyDo, ...(coToken ? { _csrf: csrf } : {}) });
    assert.equal((await gui(false)).status, 403);
    for (let i = 0; i < 5; i += 1) assert.equal((await gui(true)).status, 303);
    assert.equal((await gui(true)).status, 429);
  });
});
