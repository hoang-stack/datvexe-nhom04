// Chỉ dùng với CSDL test cách ly và Mailpit localhost. Không gửi email ra Internet.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { setTimeout: sleep } = require('node:timers/promises');
const request = require('supertest');

const url = new URL(process.env.DATABASE_URL_TEST);
assert.ok(['localhost', '127.0.0.1'].includes(url.hostname));
assert.ok(['/datvexe_test', '/datvexe_k07k08_test'].includes(url.pathname));
assert.ok(['5432', '5434'].includes(url.port));
process.env.NODE_ENV = 'development';
process.env.DATABASE_URL = url.toString();
process.env.APP_URL = 'http://localhost:3006';
process.env.SMTP_HOST = '127.0.0.1';
process.env.SMTP_PORT = '1025';
process.env.SMTP_USER = '';
process.env.SMTP_PASS = '';
process.env.VE_QR_SECRET ||= crypto.randomBytes(32).toString('hex');
process.env.SESSION_SECRET ||= crypto.randomBytes(32).toString('hex');

const app = require('../src/app');
const db = require('../src/db');
const mailpit = 'http://127.0.0.1:8025/api/v1';
const email = 'k07k08-' + crypto.randomBytes(6).toString('hex') + '@example.invalid';
const phone = '0900000123';

async function getMail(path) {
  const r = await fetch(mailpit + path, { signal: AbortSignal.timeout(5000) });
  assert.equal(r.status, 200, 'Mailpit HTTP ' + r.status);
  return r;
}
async function messages(subject) {
  const data = await (await getMail('/messages?limit=100')).json();
  return (data.messages || []).filter(m => m.Subject === subject && m.To?.some(x => x.Address === email));
}
async function oneMail(subject) {
  for (let i = 0; i < 25; i += 1) {
    const list = await messages(subject);
    assert.ok(list.length <= 1, 'Duplicate email');
    if (list.length === 1) return (await getMail('/message/' + encodeURIComponent(list[0].ID))).json();
    await sleep(200);
  }
  throw new Error('Mailpit did not receive expected email');
}
async function token(agent, path) {
  const r = await agent.get(path);
  assert.equal(r.status, 200);
  const csrf = r.text.match(/<meta name="csrf-token" content="([^"]+)"/)?.[1];
  assert.ok(csrf, 'CSRF missing');
  return csrf;
}
async function main() {
  const { rows: [safe] } = await db.query('SELECT current_database() AS ten');
  assert.equal('/' + safe.ten, url.pathname);
  await getMail('/messages?limit=1');
  const guest = request.agent(app);
  const other = request.agent(app);
  const csrf = await token(guest, '/');
  let ma, chuyen, ghe;
  try {
    const { rows } = await db.query(`
      SELECT c.id, don.id AS "donId", tra.id AS "traId"
      FROM chuyen c JOIN chuyen_diem_dung don ON don.chuyen_id = c.id AND don.loai IN ('don','ca_hai')
      JOIN chuyen_diem_dung tra ON tra.chuyen_id = c.id AND tra.loai IN ('tra','ca_hai') AND tra.thu_tu > don.thu_tu
      WHERE c.trang_thai = 'active' AND c.gio_khoi_hanh > NOW() + INTERVAL '25 hours'
      ORDER BY c.gio_khoi_hanh DESC LIMIT 50`);
    for (const row of rows) {
      const res = await guest.get(`/api/chuyen/${row.id}/ghe`);
      const free = res.body.ghe?.find(x => x.trangThai === 'trong');
      if (!free) continue;
      const hold = await guest.post('/api/dat-ve/giu-ghe').set('x-csrf-token', csrf)
        .send({ chuyenId: row.id, ghe: [free.maGhe] });
      if (hold.status !== 201) continue;
      ma = hold.body.maDatCho;
      chuyen = row;
      ghe = free.maGhe;
      break;
    }
    assert.ok(ma, 'No available trip');
    const k05 = await guest.post(`/dat-ve/${ma}/thong-tin`).type('form').send({
      _csrf: csrf, hoTen: 'K07 K08 SMTP Test', soDienThoai: phone, email,
      diemDonId: chuyen.donId, diemTraId: chuyen.traId,
    });
    assert.equal(k05.status, 303);
    const pay = () => guest.post(`/thanh-toan/${ma}`).set('x-csrf-token', csrf);
    assert.equal((await pay()).status, 303);
    const subject = `Vé điện tử ${ma}`;
    const ve = await oneMail(subject);
    assert.ok(ve.To.some(x => x.Address === email));
    const parts = [...(ve.Inline || []), ...(ve.Attachments || [])];
    const png = parts.find(x => x.ContentType === 'image/png');
    assert.ok(png, 'No PNG in actual SMTP email');
    const image = Buffer.from(await (await getMail('/message/' + encodeURIComponent(ve.ID) + '/part/' + encodeURIComponent(png.PartID))).arrayBuffer());
    assert.deepEqual(image.subarray(0,8), Buffer.from('89504e470d0a1a0a','hex'));
    const page = await guest.get(`/ve/${ma}`);
    assert.equal(page.status, 200);
    const data = page.text.match(/data:image\/png;base64,([A-Za-z0-9+/=]+)/);
    assert.ok(data);
    assert.deepEqual(image, Buffer.from(data[1], 'base64'));
    assert.equal((await pay()).status, 409);
    assert.equal((await messages(subject)).length, 1);
    console.log('PASS K07: SMTP email received, PNG matches ticket, no duplicate');
    const { rows: [don] } = await db.query('SELECT id, tong_tien, trang_thai FROM dat_cho WHERE ma_dat_cho = $1', [ma]);
    assert.equal(don.trang_thai, 'paid');
    const otherCsrf = await token(other, '/tra-cuu');
    const lookup = await other.post('/tra-cuu').type('form').send({ _csrf: otherCsrf, maDatCho: ma, lienHe: email });
    assert.equal(lookup.status, 200);
    assert.match(lookup.text, /action="\/tra-cuu\/yeu-cau-huy"/);
    assert.equal((await other.get(`/ve/${ma}`)).status, 403);
    const ask = await other.post('/tra-cuu/yeu-cau-huy').type('form')
      .send({ _csrf: otherCsrf, maDatCho: ma, lienHe: email, lyDo: 'SMTP integration test' });
    assert.equal(ask.status, 303);
    const cancelSubject = `Xác nhận hủy đặt chỗ ${ma}`;
    const cancelMail = await oneMail(cancelSubject);
    const match = cancelMail.HTML.match(/#([A-Z0-9]{8})\.([A-Za-z0-9_-]{43})/);
    assert.ok(match, 'Cancellation email missing link');
    assert.equal(match[1], ma);
    const mailSession = request.agent(app);
    const cancelCsrf = await token(mailSession, '/tra-cuu/xac-nhan-huy');
    const before = await db.query('SELECT trang_thai FROM dat_cho WHERE id = $1', [don.id]);
    assert.equal(before.rows[0].trang_thai, 'paid');
    const confirm = () => mailSession.post('/tra-cuu/xac-nhan-huy').type('form')
      .send({ _csrf: cancelCsrf, maDatCho: ma, maXacNhan: match[2] });
    assert.equal((await confirm()).status, 303);
    assert.equal((await confirm()).status, 403);
    const { rows: [after] } = await db.query(`
      SELECT d.trang_thai, d.so_tien_hoan, d.ma_huy_vang_lai_bam, v.id AS ve_id, v.trang_thai AS ve
      FROM dat_cho d JOIN ve v ON v.dat_cho_id = d.id WHERE d.id = $1`, [don.id]);
    assert.equal(after.trang_thai, 'cancelled');
    assert.equal(after.ve, 'cancelled');
    assert.equal(after.so_tien_hoan, Math.round(don.tong_tien * 0.9));
    assert.equal(after.ma_huy_vang_lai_bam, null);
    const afterSeats = await guest.get(`/api/chuyen/${chuyen.id}/ghe`);
    assert.equal(afterSeats.body.ghe.find(x => x.maGhe === ghe)?.trangThai, 'trong');
    const payload = 'DVX1:' + after.ve_id;
    const signature = crypto.createHmac('sha256', process.env.VE_QR_SECRET).update(payload).digest('hex');
    const check = await guest.post('/api/ve/xac-minh').set('x-csrf-token', csrf).send({ maQr: payload + ':' + signature });
    assert.equal(check.status, 200);
    assert.equal(check.body.hopLe, false);
    assert.equal((await messages(cancelSubject)).length, 1);
    console.log('PASS K08: SMTP confirmation received, replay rejected, seat released, QR invalid');
    console.log('PASS REFUND: ' + don.tong_tien + ' -> ' + after.so_tien_hoan + ' VND');
    console.log('MAILPIT E2E PASS');
  } finally {
    if (ma) await db.giaoDich(async client => {
      const { rows: [don] } = await client.query('SELECT id FROM dat_cho WHERE ma_dat_cho = $1 AND email = $2', [ma, email]);
      if (!don) return;
      await client.query('DELETE FROM thanh_toan WHERE dat_cho_id = $1', [don.id]);
      await client.query('DELETE FROM ve WHERE dat_cho_id = $1', [don.id]);
      await client.query('DELETE FROM dat_cho WHERE id = $1', [don.id]);
    });
  }
}
main().catch(err => {
  console.error('MAILPIT E2E FAIL:', err.message);
  process.exitCode = 1;
}).finally(async () => {
  await db.pool.end();
  // Development session pruning has a timer; exit after all awaited work and cleanup.
  process.exit(process.exitCode || 0);
});
