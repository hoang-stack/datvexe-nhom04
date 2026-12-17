'use strict';

process.env.VE_QR_SECRET ||= 'test-only-key-for-datvexe-integration-2026';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { taoPhien, dangNhap, db } = require('./tro-giup');
const mail = require('../backend/lib/mail');
const config = require('../backend/cau-hinh');

async function kiemTraLuong(t, { coTaiKhoan = false, loiMail = false } = {}) {

  assert.equal(config.laTest, true);




  const khachA = coTaiKhoan ? await dangNhap('khach_hang') : taoPhien();
  const thuTruoc = mail.thuDaGui.length;
  const guiLoi = loiMail ? t.mock.method(mail, 'guiMailTheoMau', async () => {
    throw new Error('SMTP test failure');
  }) : null;
  const khachB = taoPhien();
  let ma = null;

  try {
    const { rows } = await db.query(`
      SELECT c.id, don.id AS "donId", tra.id AS "traId"
      FROM chuyen c
      JOIN chuyen_diem_dung don
        ON don.chuyen_id = c.id
        AND don.loai IN ('don', 'ca_hai')
      JOIN chuyen_diem_dung tra
        ON tra.chuyen_id = c.id
        AND tra.loai IN ('tra', 'ca_hai')
        AND tra.thu_tu > don.thu_tu
      WHERE c.trang_thai = 'active'
        AND c.gio_khoi_hanh > NOW() + INTERVAL '2 hours'
      ORDER BY c.gio_khoi_hanh DESC
      LIMIT 50
    `);

    let chuyen = null;

    for (const item of rows) {
      const res = await khachA.get(
        `/api/chuyen/${item.id}/ghe`
      );

      const ghe = res.body.ghe?.find(
        x => x.trangThai === 'trong'
      );
      if (!ghe) continue;

      const giu = await khachA
        .post('/api/dat-ve/giu-ghe')
        .send({ chuyenId: item.id, ghe: [ghe.maGhe] });

      if (giu.status !== 201) continue;
      ma = giu.body.maDatCho;
      chuyen = item;
      break;
    }

    assert.ok(ma, 'Khong co chuyen phu hop de test');

    const k05 = `/dat-ve/${ma}/thong-tin`;
    const k06 = `/thanh-toan/${ma}`;
    const k07 = `/ve/${ma}`;

    assert.equal((await khachA.get(k05)).status, 200);
    assert.equal((await khachB.get(k05)).status, 403);
    assert.equal((await khachA.get(k06)).status, 409);
    assert.equal((await khachA.get(k07)).status, 409);

    const luu = await khachA.post(k05).type('form').send({
      hoTen: 'Nguyen Van Test',
      soDienThoai: '0900000123',
      email: 'datvexe-integration@example.invalid',
      diemDonId: chuyen.donId,
      diemTraId: chuyen.traId,
    });

    assert.equal(luu.status, 303);
    assert.equal(luu.headers.location, k06);
    assert.equal(mail.thuDaGui.length, thuTruoc);
    if (loiMail) assert.equal(guiLoi.mock.callCount(), 0);

    const trangThanhToan = await khachA.get(k06);
    assert.equal(trangThanhToan.status, 200);

    assert.equal((await khachB.post(k06)).status, 403);
    assert.equal(mail.thuDaGui.length, thuTruoc);

    const haiThanhToan = await Promise.all([
      khachA.post(k06),
      khachA.post(k06),
    ]);

    assert.deepEqual(
      haiThanhToan.map(x => x.status).sort(),
      [303, 409]
    );

    let anhQrEmail;
    if (loiMail) {
      assert.equal(guiLoi.mock.callCount(), 1);
      assert.equal(mail.thuDaGui.length, thuTruoc);
    } else {
      assert.equal(mail.thuDaGui.length, thuTruoc + 1);
      const thu = mail.thuDaGui.at(-1);
      assert.equal(thu.to, 'datvexe-integration@example.invalid');
      assert.equal(thu.subject, `Vé điện tử ${ma}`);
      assert.ok(thu.html.includes(ma));
      assert.ok(thu.html.includes(`${config.urlTrang}/ve/${ma}`));
      assert.equal(thu.attachments.length, 1);
      const qr = thu.attachments[0];
      assert.equal(qr.contentType, 'image/png');
      assert.ok(thu.html.includes(`cid:${qr.cid}`));
      // JSON transport có thể chuyển Buffer thành chuỗi base64.
      anhQrEmail = Buffer.from(qr.content, qr.encoding || 'base64');
      assert.deepEqual(anhQrEmail.subarray(0, 8), Buffer.from('89504e470d0a1a0a', 'hex'));
    }

    const { rows: ketQua } = await db.query(`
      SELECT
        d.id,
        d.trang_thai AS "trangThai",
        (SELECT COUNT(*)::int FROM thanh_toan t
         WHERE t.dat_cho_id = d.id
           AND t.ket_qua = 'thanh_cong') AS "soThanhToan",
        (SELECT COUNT(*)::int FROM ve v
         WHERE v.dat_cho_id = d.id
           AND v.trang_thai = 'paid') AS "soVePaid",
        (SELECT COUNT(*)::int FROM ve v
         WHERE v.dat_cho_id = d.id) AS "tongSoVe"
      FROM dat_cho d
      WHERE d.ma_dat_cho = $1
    `, [ma]);

    assert.equal(ketQua[0].trangThai, 'paid');
    assert.equal(ketQua[0].soThanhToan, 1);
    assert.equal(
      ketQua[0].soVePaid,
      ketQua[0].tongSoVe
    );

    const xemVe = await khachA.get(k07);
    assert.equal(xemVe.status, 200);
    const anhQrTrangVe = xemVe.text.match(/data:image\/png;base64,([A-Za-z0-9+/=]+)/);
    assert.ok(anhQrTrangVe, 'Trang ve phai co anh QR');
    if (!loiMail) {
      assert.deepEqual(anhQrEmail, Buffer.from(anhQrTrangVe[1], 'base64'));
    }

    assert.equal((await khachB.get(k07)).status, 403);
    assert.equal((await khachA.post(k06)).status, 409);
    assert.equal(mail.thuDaGui.length, thuTruoc + (loiMail ? 0 : 1));
    if (loiMail) assert.equal(guiLoi.mock.callCount(), 1);

    const { rows: ve } = await db.query(
      'SELECT id FROM ve WHERE dat_cho_id = $1 LIMIT 1',
      [ketQua[0].id]
    );

    const payload = `DVX1:${ve[0].id}`;
    const chuKy = crypto
      .createHmac('sha256', process.env.VE_QR_SECRET)
      .update(payload)
      .digest('hex');

    const maQr = `${payload}:${chuKy}`;

    const qrDung = await khachA
      .post('/api/ve/xac-minh')
      .send({ maQr });

    assert.equal(qrDung.status, 200);
    assert.equal(qrDung.body.hopLe, true);

    const qrSai = await khachA
      .post('/api/ve/xac-minh')
      .send({
        maQr: maQr.slice(0, -1) +
          (maQr.endsWith('a') ? 'b' : 'a'),
      });

    assert.equal(qrSai.body.hopLe, false);
  } finally {
    if (ma) {
      await db.giaoDich(async client => {
        const { rows } = await client.query(
          'SELECT id FROM dat_cho WHERE ma_dat_cho = $1',
          [ma]
        );

        if (!rows.length) return;
        const id = rows[0].id;

        await client.query(
          'DELETE FROM thanh_toan WHERE dat_cho_id = $1',
          [id]
        );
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
}

test.after(async () => db.pool.end());

test('K04-K07: dat ghe, nhap thong tin, thanh toan, QR va email khach vang lai', async (t) => {
  await kiemTraLuong(t);
});

test('K07: email ve cua khach co tai khoan, khong gui trung', async (t) => {
  await kiemTraLuong(t, { coTaiKhoan: true });
});

test('K07: loi SMTP khong rollback thanh toan, van xem duoc ve', async (t) => {
  await kiemTraLuong(t, { loiMail: true });
});
