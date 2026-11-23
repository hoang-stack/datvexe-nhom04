// Test module chuyen (Trúc Đào): K02 trang khung tìm chuyến.
// Chạy trên CSDL test đã có dữ liệu mẫu (database/seeds/300_chuyen_du-lieu-mau.sql).
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { api, db } = require('./tro-giup');

after(() => db.pool.end());

test('K02: chưa tìm thì chỉ hiện form; tìm đủ điều kiện thì hiện thẻ chuyến; thiếu ô thì báo lỗi', async () => {
  const trang = await api.get('/tim-chuyen');
  assert.equal(trang.status, 200);
  assert.match(trang.text, /name="diemDi"/);
  assert.doesNotMatch(trang.text, /class="card the-chuyen/);

  const ketQua = await api.get(
    '/tim-chuyen?diemDi=TP.%20H%E1%BB%93%20Ch%C3%AD%20Minh&diemDen=L%C3%A2m%20%C4%90%E1%BB%93ng&ngay=2030-01-01',
  );
  assert.equal(ketQua.status, 200);
  assert.match(ketQua.text, /class="card the-chuyen/);
  assert.match(ketQua.text, /Chọn chuyến/);

  const thieu = await api.get('/tim-chuyen?diemDi=Da%20Lat');
  assert.equal(thieu.status, 200);
  assert.match(thieu.text, /Vui lòng nhập điểm đến/);
  assert.match(thieu.text, /Vui lòng chọn ngày đi/);
});

test('xeCoChuyenDangBan: xe có chuyến active sắp chạy thì có, xe không có chuyến thì không', async () => {
  const { xeCoChuyenDangBan } = require('../src/modules/chuyen/dung-chung');
  const { rows } = await db.query(
    "SELECT xe_id FROM chuyen WHERE trang_thai = 'active' AND gio_khoi_hanh > now() LIMIT 1",
  );
  const xeDangBan = rows[0].xe_id;
  assert.deepEqual(await xeCoChuyenDangBan([xeDangBan, 999999]), [xeDangBan]);
  assert.deepEqual(await xeCoChuyenDangBan([]), []);
});
