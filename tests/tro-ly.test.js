const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { api, db, taoPhien } = require('./tro-giup');

after(() => db.pool.end());

const nhan = (phien, cauHoi) =>
  phien.post('/tro-ly').set('Accept', 'application/json').send({ cauHoi });
const tinCuoi = (res) => res.body.tinNhan.at(-1);

test('K11: khung chat khách, tìm chuyến theo địa danh và ngày, tối đa ba link đặt', async () => {
  const phien = taoPhien();
  const trang = await phien.get('/').expect(200);
  assert.match(trang.text, /id="tro-ly-chat"/);
  const ketQua = await nhan(phien, 'Sài Gòn đi Đà Lạt ngày mai').expect(200);
  assert.match(tinCuoi(ketQua).noiDung, /Chuyến từ.*Đà Lạt/);
  const links = tinCuoi(ketQua).lienKet;
  assert.ok(links.length >= 1 && links.length <= 3);
  for (const { url } of links) assert.match(url, /^\/dat-ve\/\d+\/chon-ghe$/);
  const saiNgay = await nhan(phien, 'Sài Gòn đi Đà Lạt ngày 31/02').expect(200);
  assert.match(tinCuoi(saiNgay).noiDung, /Ngày đi không hợp lệ/);
});

test('K11: hỏi mã và xác minh liên hệ trước khi trả trạng thái; lịch sử riêng theo phiên', async () => {
  const phien = taoPhien();
  const cauDau = await nhan(phien, 'Tra cứu DEMO4001').expect(200);
  assert.match(tinCuoi(cauDau).noiDung, /số điện thoại hoặc email/);
  const sai = await nhan(phien, 'sai@kiem-tra.test').expect(200);
  assert.match(tinCuoi(sai).noiDung, /không khớp/);
  const dung = await nhan(phien, '0900000400').expect(200);
  assert.match(tinCuoi(dung).noiDung, /Đã thanh toán/);
  assert.doesNotMatch(JSON.stringify(dung.body), /0900000400|sai@kiem-tra\.test|Khach mau 400/);
  const sau = await phien.get('/tro-ly').expect(200);
  assert.equal(sau.headers['cache-control'], 'no-store');
  assert.deepEqual(sau.body, dung.body);
  assert.deepEqual((await api.get('/tro-ly').expect(200)).body, { tinNhan: [] });
});

test('K11: trả chính sách và gợi ý; giới hạn tin nhắn theo IP với CSRF bật', async () => {
  const phien = taoPhien();
  const chinhSach = await nhan(phien, 'Chính sách hủy').expect(200);
  assert.match(tinCuoi(chinhSach).noiDung, /24 giờ/);
  assert.doesNotMatch(tinCuoi(chinhSach).noiDung, /<p>/);
  const khongHieu = await nhan(phien, 'zzzqqq').expect(200);
  assert.deepEqual(tinCuoi(khongHieu).goiY, ['Tìm chuyến', 'Tra cứu vé', 'Chính sách hủy']);

  const token = (await phien.get('/').expect(200)).text.match(
    /name="csrf-token" content="([^"]+)"/,
  )[1];
  const gui = () => nhan(phien, 'Tìm chuyến').set('x-kiem-bao-mat', '1');
  await gui().expect(403);
  for (let i = 0; i < 20; i += 1) await gui().set('x-csrf-token', token).expect(200);
  await gui().set('x-csrf-token', token).expect(429);
  assert.equal((await phien.get('/tro-ly').expect(200)).body.tinNhan.length, 20);
});
