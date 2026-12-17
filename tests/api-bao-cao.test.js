// Test 3 API báo cáo (Trúc Đào, môn Cơ sở dữ liệu): backend/modules/bao-cao/api-bao-cao.js.
// Mỗi API có ca thành công và ca lỗi, khớp BC01–BC06 trong bộ Postman (docs/ltcsdl/).
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { api, db, dangNhap } = require('./tro-giup');

after(() => db.pool.end());

const GOC = '/api/v1/bao-cao';
const URL_DOANH_THU = `${GOC}/doanh-thu-theo-tuyen`;
const URL_VE_BAN = `${GOC}/ve-ban-theo-ngay`;
const URL_LAP_DAY = `${GOC}/lap-day-theo-tuyen`;

const ngayVietNam = (lechNgay = 0) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(
    new Date(Date.now() + lechNgay * 86400000),
  );

test('Cả 3 API báo cáo chỉ cho quản trị: chưa đăng nhập 401, khách và nhân viên 403', async () => {
  for (const url of [URL_DOANH_THU, URL_VE_BAN, URL_LAP_DAY]) {
    const res = await api.get(url);
    assert.equal(res.status, 401);
    assert.equal(res.body.loi.ma, 'CHUA_DANG_NHAP');
  }

  const nhanVien = await dangNhap('nhan_vien');
  const khach = await dangNhap('khach_hang');
  for (const url of [URL_DOANH_THU, URL_VE_BAN, URL_LAP_DAY]) {
    assert.equal((await nhanVien.get(url)).status, 403);
    const resKhach = await khach.get(url);
    assert.equal(resKhach.status, 403);
    assert.equal(resKhach.body.loi.ma, 'KHONG_CO_QUYEN');
  }
});

test('GET doanh-thu-theo-tuyen: trả doanh thu, số vé và tổng; khoảng ngày sai trả 400', async () => {
  const qt = await dangNhap('quan_tri');
  const tuNgay = ngayVietNam(-29);
  const denNgay = ngayVietNam(0);

  let res = await qt.get(URL_DOANH_THU).query({ tuNgay, denNgay });
  assert.equal(res.status, 200);
  assert.equal(res.body.boLoc.tuNgay, tuNgay);
  assert.equal(res.body.boLoc.denNgay, denNgay);
  assert.ok(Array.isArray(res.body.duLieu));
  assert.ok(res.body.duLieu.length > 0);
  assert.equal(typeof res.body.duLieu[0].doanhThu, 'number');
  assert.equal(typeof res.body.duLieu[0].soVe, 'number');
  assert.ok(res.body.duLieu[0].maTuyen);
  assert.equal(
    res.body.tong.doanhThu,
    res.body.duLieu.reduce((s, d) => s + d.doanhThu, 0),
  );

  // Sắp theo mã tuyến
  res = await qt.get(URL_DOANH_THU).query({ tuNgay, denNgay, sapXep: 'ma_tuyen' });
  assert.equal(res.status, 200);

  // denNgay < tuNgay -> 400
  res = await qt.get(URL_DOANH_THU).query({ tuNgay: '2026-12-10', denNgay: '2026-12-01' });
  assert.equal(res.status, 400);
  assert.equal(res.body.loi.ma, 'DU_LIEU_KHONG_HOP_LE');
  assert.ok(res.body.loi.truong.denNgay);

  // sapXep sai -> 400
  res = await qt.get(URL_DOANH_THU).query({ sapXep: 'sai' });
  assert.equal(res.status, 400);
  assert.ok(res.body.loi.truong.sapXep);
});

test('GET ve-ban-theo-ngay: trả đủ từng ngày liên tục (kể cả 0 vé), lọc tuyenId; ngày sai 400', async () => {
  const qt = await dangNhap('quan_tri');
  const tuNgay = ngayVietNam(-6);
  const denNgay = ngayVietNam(0);

  let res = await qt.get(URL_VE_BAN).query({ tuNgay, denNgay });
  assert.equal(res.status, 200);
  assert.equal(res.body.duLieu.length, 7);
  assert.equal(res.body.duLieu[0].ngay, tuNgay);
  assert.equal(res.body.duLieu.at(-1).ngay, denNgay);
  assert.equal(
    res.body.tong.soVe,
    res.body.duLieu.reduce((s, d) => s + d.soVe, 0),
  );

  // Lọc theo tuyến cụ thể
  const tuyen = (await db.query('SELECT id FROM tuyen ORDER BY id LIMIT 1')).rows[0];
  res = await qt.get(URL_VE_BAN).query({ tuNgay, denNgay, tuyenId: tuyen.id });
  assert.equal(res.status, 200);
  assert.equal(res.body.boLoc.tuyenId, tuyen.id);
  assert.equal(res.body.duLieu.length, 7);

  // Ngày lịch không tồn tại + tuyenId tràn integer -> 400
  res = await qt.get(URL_VE_BAN).query({ tuNgay: '2026-02-30', tuyenId: 2147483648 });
  assert.equal(res.status, 400);
  assert.ok(res.body.loi.truong.tuNgay);
  assert.ok(res.body.loi.truong.tuyenId);

  // Khoảng quá 366 ngày -> 400
  res = await qt.get(URL_VE_BAN).query({ tuNgay: '2025-01-01', denNgay: '2026-12-31' });
  assert.equal(res.status, 400);
  assert.ok(res.body.loi.truong.denNgay);
});

test('GET lap-day-theo-tuyen: trả tỷ lệ lấp đầy từng tuyến và tổng; tham số sai 400', async () => {
  const qt = await dangNhap('quan_tri');
  const tuNgay = ngayVietNam(-29);
  const denNgay = ngayVietNam(0);

  let res = await qt.get(URL_LAP_DAY).query({ tuNgay, denNgay });
  assert.equal(res.status, 200);
  assert.ok(Array.isArray(res.body.duLieu));
  assert.ok(res.body.duLieu.length > 0);
  const dau = res.body.duLieu[0];
  assert.ok(dau.soChuyen > 0);
  assert.ok(dau.tongGhe > 0);
  assert.equal(typeof dau.tyLeLapDay, 'number');
  assert.ok(dau.tyLeLapDay >= 0 && dau.tyLeLapDay <= 100);
  assert.equal(typeof res.body.tong.tyLeLapDay, 'number');

  // Sắp theo số chuyến
  res = await qt.get(URL_LAP_DAY).query({ tuNgay, denNgay, sapXep: 'so_chuyen' });
  assert.equal(res.status, 200);

  // sapXep sai -> 400
  res = await qt.get(URL_LAP_DAY).query({ sapXep: 'khong_hop_le' });
  assert.equal(res.status, 400);
  assert.ok(res.body.loi.truong.sapXep);
});

test('Ngày năm 0000 (0000-01-01) bị chặn trả 400 DU_LIEU_KHONG_HOP_LE ở cả 3 API báo cáo', async () => {
  const qt = await dangNhap('quan_tri');
  for (const url of [URL_DOANH_THU, URL_VE_BAN, URL_LAP_DAY]) {
    let res = await qt.get(url).query({ tuNgay: '0000-01-01', denNgay: '0000-01-10' });
    assert.equal(res.status, 400);
    assert.equal(res.body.loi.ma, 'DU_LIEU_KHONG_HOP_LE');
    assert.ok(res.body.loi.truong.tuNgay);
    assert.ok(res.body.loi.truong.denNgay);

    res = await qt.get(url).query({ tuNgay: '0000-01-01' });
    assert.equal(res.status, 400);
    assert.equal(res.body.loi.ma, 'DU_LIEU_KHONG_HOP_LE');
    assert.ok(res.body.loi.truong.tuNgay);
  }
});
