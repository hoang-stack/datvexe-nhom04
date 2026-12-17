// Test module chuyen (Trúc Đào): K02 trang khung tìm chuyến, Q06 chuyến và lập lịch.
// Chạy trên CSDL test đã có dữ liệu mẫu (database/seeds/300_chuyen_du-lieu-mau.sql).
const crypto = require('node:crypto');
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { api, db, dangNhap } = require('./tro-giup');
const cauHinh = require('../backend/cau-hinh');
const { thuDaGui } = require('../backend/lib/mail');
const {
  layTuyenHoatDong,
  layXeHoatDong,
  layDanhSachDiemDung,
} = require('../backend/modules/danh-muc/dung-chung');
const {
  timChuyen,
  layChuyen,
  layDiemDungCuaChuyen,
  layChuyenTrongNgayCuaBen,
  xeCoChuyenDangBan,
  khoaChuyen,
} = require('../backend/modules/chuyen/dung-chung');
const truyVanChuyen = require('../backend/modules/chuyen/truy-van');

/** Trả chuỗi 'YYYY-MM-DD' theo giờ Việt Nam, lệch `lechNgay` ngày so với hôm nay */
function ngayVietNam(lechNgay = 0) {
  const d = new Date(Date.now() + lechNgay * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(d);
}

after(() => db.pool.end());

test('K02: chưa tìm thì chỉ hiện form; tìm đủ điều kiện thì hiện thẻ chuyến; thiếu ô thì báo lỗi', async () => {
  const trang = await api.get('/tim-chuyen');
  assert.equal(trang.status, 200);
  assert.match(trang.text, /name="diemDi"/);
  assert.doesNotMatch(trang.text, /class="card the-chuyen/);

  const ngayMai = ngayVietNam(1);
  const ketQua = await api.get(
    `/tim-chuyen?diemDi=TP.%20H%E1%BB%93%20Ch%C3%AD%20Minh&diemDen=L%C3%A2m%20%C4%90%E1%BB%93ng&ngay=${ngayMai}`,
  );
  assert.equal(ketQua.status, 200);
  assert.match(ketQua.text, /class="card the-chuyen/);
  assert.match(ketQua.text, /Chọn chuyến/);

  const thieu = await api.get('/tim-chuyen?diemDi=Da%20Lat');
  assert.equal(thieu.status, 200);
  assert.match(thieu.text, /Vui lòng nhập điểm đến/);
  assert.match(thieu.text, /Vui lòng chọn ngày đi/);
});

// ---------- Q06 ----------

/** Tạo sẵn phiên quản trị trong bảng `phien` rồi trả cookie đã ký (cách làm như tests/danh-muc.test.js) */
async function cookieQuanTri() {
  const sid = crypto.randomUUID();
  const sess = {
    cookie: { originalMaxAge: 3600000, httpOnly: true, path: '/', sameSite: 'lax' },
    nguoiDung: { id: 1, hoTen: 'Quản trị (test)', email: 'qt@test.vn', vaiTro: 'quan_tri' },
  };
  await db.query(
    "INSERT INTO phien (sid, sess, expire) VALUES ($1, $2, now() + interval '1 hour')",
    [sid, sess],
  );
  const chuKy = crypto
    .createHmac('sha256', cauHinh.biMatPhien)
    .update(sid)
    .digest('base64')
    .replace(/=+$/, '');
  return `datvexe.sid=${encodeURIComponent(`s:${sid}.${chuKy}`)}`;
}

const layChuyenTheoId = async (id) =>
  (await db.query('SELECT * FROM chuyen WHERE id = $1', [id])).rows[0];

/** Gửi form tạo chuyến; mỗi test dùng một ngày riêng năm 2031 để không trùng giờ với dữ liệu mẫu */
async function taoChuyen(cookie, duLieu) {
  const [tuyen] = await layTuyenHoatDong();
  return api
    .post('/quan-tri/chuyen')
    .set('Cookie', cookie)
    .type('form')
    .send({ tuyenId: tuyen.id, xeId: '', giaVe: '', gioKhoiHanh: '2031-03-01T07:30', ...duLieu });
}

const idTuDuongDan = (res) => Number(res.headers.location.split('/').pop());

test('Q06: chưa đăng nhập thì chuyển về trang đăng nhập', async () => {
  const res = await api.get('/quan-tri/chuyen');
  assert.equal(res.status, 302);
  assert.match(res.headers.location, /^\/dang-nhap/);
});

test('Q06: danh sách có dữ liệu mẫu và lọc được theo trạng thái', async () => {
  const cookie = await cookieQuanTri();
  const tatCa = await api.get('/quan-tri/chuyen').set('Cookie', cookie);
  assert.equal(tatCa.status, 200);
  assert.match(tatCa.text, /SG-DL/);
  assert.match(tatCa.text, /Đang mở bán/);

  const daHuy = await api.get('/quan-tri/chuyen?trangThai=cancelled').set('Cookie', cookie);
  assert.equal(daHuy.status, 200);
  const dongDuLieu = daHuy.text.match(/<tbody>([\s\S]*?)<\/tbody>/)?.[1] ?? '';
  assert.match(dongDuLieu, /Đã hủy/);
  assert.doesNotMatch(dongDuLieu, /Hoàn thành/);
  assert.doesNotMatch(dongDuLieu, /Đang mở bán/);
});

test('Q06: tạo chuyến nháp chép điểm dừng của tuyến và tính giờ đến; sai dữ liệu thì báo lỗi', async () => {
  const cookie = await cookieQuanTri();
  const [tuyen] = await layTuyenHoatDong();

  const sai = await taoChuyen(cookie, { tuyenId: '', gioKhoiHanh: '2020-01-01T07:30' });
  assert.equal(sai.status, 400);
  assert.match(sai.text, /Vui lòng chọn tuyến/);
  assert.match(sai.text, /Giờ khởi hành phải ở tương lai/);

  const res = await taoChuyen(cookie, { tuyenId: tuyen.id });
  assert.equal(res.status, 302);
  const chuyen = await layChuyenTheoId(idTuDuongDan(res));
  assert.equal(chuyen.trang_thai, 'draft');
  assert.equal(chuyen.xe_id, null);
  assert.equal(Number(chuyen.gia_ve), Number(tuyen.giaCoBan), 'bỏ trống giá thì lấy giá cơ bản');
  assert.equal(
    (new Date(chuyen.gio_den_du_kien) - new Date(chuyen.gio_khoi_hanh)) / 60000,
    tuyen.thoiGianDuKienPhut,
  );

  const diemTuyen = await layDanhSachDiemDung(tuyen.id);
  const { rows: diem } = await db.query(
    'SELECT * FROM chuyen_diem_dung WHERE chuyen_id = $1 ORDER BY thu_tu',
    [chuyen.id],
  );
  assert.equal(diem.length, diemTuyen.length);
  assert.equal(
    new Date(diem[1].gio_du_kien) - new Date(chuyen.gio_khoi_hanh),
    diemTuyen[1].phutTuLucDi * 60000,
  );

  const chiTiet = await api.get(`/quan-tri/chuyen/${chuyen.id}`).set('Cookie', cookie);
  assert.equal(chiTiet.status, 200);
  assert.match(chiTiet.text, /Nháp/);
});

test('Q06: gán xe, chặn xe trùng giờ, mở bán cần xe và chỉ chuyến nháp mới sửa được', async () => {
  const cookie = await cookieQuanTri();
  const [xe] = await layXeHoatDong();

  const nhap = idTuDuongDan(await taoChuyen(cookie, { gioKhoiHanh: '2031-04-01T07:30' }));

  // chưa gán xe thì không mở bán được
  let res = await api.post(`/quan-tri/chuyen/${nhap}/mo-ban`).set('Cookie', cookie);
  assert.equal(res.status, 302);
  assert.equal((await layChuyenTheoId(nhap)).trang_thai, 'draft');

  // gán xe bằng cách sửa chuyến
  res = await api
    .post(`/quan-tri/chuyen/${nhap}`)
    .set('Cookie', cookie)
    .type('form')
    .send({ xeId: xe.id, gioKhoiHanh: '2031-04-01T08:00', giaVe: '350000' });
  assert.equal(res.status, 302);
  let chuyen = await layChuyenTheoId(nhap);
  assert.equal(chuyen.xe_id, xe.id);
  assert.equal(Number(chuyen.gia_ve), 350000);

  // chuyến khác của cùng xe, trùng giờ, bị chặn
  res = await taoChuyen(cookie, { xeId: xe.id, gioKhoiHanh: '2031-04-01T09:00' });
  assert.equal(res.status, 400);
  assert.match(res.text, /đã có chuyến khác trùng giờ/);

  res = await api.post(`/quan-tri/chuyen/${nhap}/mo-ban`).set('Cookie', cookie);
  assert.equal(res.status, 302);
  assert.equal((await layChuyenTheoId(nhap)).trang_thai, 'active');

  // đã mở bán thì không sửa được nữa
  res = await api
    .post(`/quan-tri/chuyen/${nhap}`)
    .set('Cookie', cookie)
    .type('form')
    .send({ xeId: xe.id, gioKhoiHanh: '2031-04-02T08:00', giaVe: '1000' });
  assert.equal(res.status, 302);
  chuyen = await layChuyenTheoId(nhap);
  assert.equal(Number(chuyen.gia_ve), 350000);
  assert.deepEqual(await xeCoChuyenDangBan([xe.id]), [xe.id]);
});

test('Q06: hủy chuyến cần lý do, đổi trạng thái, báo khách và không hủy được hai lần', async () => {
  const cookie = await cookieQuanTri();
  const [xe] = await layXeHoatDong();
  const id = idTuDuongDan(
    await taoChuyen(cookie, { xeId: xe.id, gioKhoiHanh: '2031-05-01T07:30' }),
  );
  await api.post(`/quan-tri/chuyen/${id}/mo-ban`).set('Cookie', cookie);

  let res = await api
    .post(`/quan-tri/chuyen/${id}/huy`)
    .set('Cookie', cookie)
    .type('form')
    .send({ lyDo: 'xe' });
  assert.equal(res.status, 400);
  assert.match(res.text, /ít nhất 5 ký tự/);
  assert.equal((await layChuyenTheoId(id)).trang_thai, 'active');

  const soThuTruoc = thuDaGui.length;
  res = await api
    .post(`/quan-tri/chuyen/${id}/huy`)
    .set('Cookie', cookie)
    .type('form')
    .send({ lyDo: 'Xe hỏng đột xuất' });
  assert.equal(res.status, 302);
  const chuyen = await layChuyenTheoId(id);
  assert.equal(chuyen.trang_thai, 'cancelled');
  assert.equal(chuyen.ly_do_huy, 'Xe hỏng đột xuất');
  for (const thu of thuDaGui.slice(soThuTruoc)) assert.match(thu.subject, /đã bị hủy/);

  res = await api
    .post(`/quan-tri/chuyen/${id}/huy`)
    .set('Cookie', cookie)
    .type('form')
    .send({ lyDo: 'Hủy lần hai' });
  assert.equal(res.status, 409);
});

test('xeCoChuyenDangBan: xe có chuyến đang bán trong dữ liệu mẫu thì có, xe bảo trì thì không', async () => {
  const { rows } = await db.query('SELECT id, trang_thai FROM xe ORDER BY bien_so');
  const baoTri = rows.find((x) => x.trang_thai === 'bao_tri').id;
  const hoatDong = rows.find((x) => x.trang_thai === 'hoat_dong').id;
  const ketQua = await xeCoChuyenDangBan([baoTri, hoatDong]);
  assert.ok(ketQua.includes(hoatDong));
  assert.ok(!ketQua.includes(baoTri));
  assert.deepEqual(await xeCoChuyenDangBan([]), []);
});

// ---------- 3 hàm dùng chung ----------

test('timChuyen: tìm không dấu, lọc giá/khung giờ/sắp xếp, không trả chuyến draft hay đã qua giờ', async () => {
  const ngayMai = ngayVietNam(1);
  const ds = await timChuyen({ diemDi: 'ho chi minh', diemDen: 'da lat', ngay: ngayMai });
  assert.ok(ds.length >= 2, 'dữ liệu mẫu có 2 chuyến SG-DL ngày mai');
  assert.equal(ds[0].maTuyen, 'SG-DL');
  assert.ok(ds[0].soGheCon > 0);
  assert.ok(new Date(ds[0].gioKhoiHanh) <= new Date(ds[1].gioKhoiHanh));

  const giaCao = await timChuyen({
    diemDi: 'ho chi minh',
    diemDen: 'da lat',
    ngay: ngayMai,
    sapXep: 'gia_cao',
  });
  assert.ok(giaCao[0].giaVe >= giaCao[giaCao.length - 1].giaVe);

  const locGia = await timChuyen({
    diemDi: 'ho chi minh',
    diemDen: 'da lat',
    ngay: ngayMai,
    loc: { giaTu: 350000, khungGio: 'sang' },
  });
  assert.ok(locGia.length >= 1);
  assert.ok(locGia.every((c) => c.giaVe >= 350000));

  // Chuyến đã qua giờ (hôm qua) không được hiện
  const homQua = await timChuyen({
    diemDi: 'ho chi minh',
    diemDen: 'da lat',
    ngay: ngayVietNam(-1),
  });
  assert.deepEqual(homQua, []);

  // Chuyến draft trong dữ liệu mẫu (SG-CT, +10 ngày) không được hiện
  const nhap = await timChuyen({
    diemDi: 'ho chi minh',
    diemDen: 'can tho',
    ngay: ngayVietNam(10),
  });
  assert.deepEqual(nhap, []);
});

test('layChuyen và layDiemDungCuaChuyen: đủ thông tin, đọc cả chuyến hủy/nháp, 99999 trả null', async () => {
  assert.equal(await layChuyen(99999), null);

  const {
    rows: [chuyenActive],
  } = await db.query("SELECT id FROM chuyen WHERE trang_thai = 'active' LIMIT 1");
  const ct = await layChuyen(chuyenActive.id);
  assert.equal(ct.id, chuyenActive.id);
  assert.equal(ct.trangThai, 'active');
  assert.ok(ct.tuyen.benDi.id > 0);
  assert.ok(ct.tuyen.benDen.id > 0);
  assert.ok(Array.isArray(ct.xe.tienIch));

  const {
    rows: [chuyenNhap],
  } = await db.query("SELECT id FROM chuyen WHERE trang_thai = 'draft' AND xe_id IS NULL LIMIT 1");
  const ctNhap = await layChuyen(chuyenNhap.id);
  assert.equal(ctNhap.trangThai, 'draft');
  assert.equal(ctNhap.xe, null);

  const {
    rows: [chuyenHuy],
  } = await db.query("SELECT id FROM chuyen WHERE trang_thai = 'cancelled' LIMIT 1");
  const ctHuy = await layChuyen(chuyenHuy.id);
  assert.equal(ctHuy.trangThai, 'cancelled');

  const diem = await layDiemDungCuaChuyen(chuyenActive.id);
  assert.ok(diem.length >= 2);
  assert.ok(Number.isInteger(diem[0].id) && diem[0].id > 0);
  assert.ok(Number.isInteger(diem[0].diemId) && diem[0].diemId > 0);
  assert.ok(diem[0].ten.length > 0);
  assert.ok(diem[0].diaChi.length > 0);
});

test('khoaChuyen: khóa dòng chuyến trong giao dịch và trả null khi không tồn tại', async () => {
  const {
    rows: [chuyenActive],
  } = await db.query("SELECT id FROM chuyen WHERE trang_thai = 'active' LIMIT 1");

  const { co, khongCo } = await db.giaoDich(async (client) => ({
    co: await khoaChuyen(client, chuyenActive.id),
    khongCo: await khoaChuyen(client, 99999),
  }));

  assert.equal(co.id, chuyenActive.id);
  assert.equal(co.trangThai, 'active');
  assert.equal(typeof co.giaVe, 'number');
  assert.equal(khongCo, null);
});

test('layChuyenTrongNgayCuaBen: lọc đúng bến đi và ngày, hỗ trợ benXeId=null, loại draft/cancelled', async () => {
  const dsTuyen = await layTuyenHoatDong();
  const tuyenSgDl = dsTuyen.find((t) => t.maTuyen === 'SG-DL');
  const tuyenDlSg = dsTuyen.find((t) => t.maTuyen === 'DL-SG');
  const ngayMai = ngayVietNam(1);

  // Lọc theo bến đi của SG-DL ngày mai
  const theoBen = await layChuyenTrongNgayCuaBen(tuyenSgDl.benDiId, ngayMai);
  assert.ok(theoBen.length >= 2);
  assert.ok(theoBen.every((c) => c.tuyen.benDi.id === tuyenSgDl.benDiId));
  assert.ok(theoBen.every((c) => c.xe && c.xe.bienSo && c.xe.tongGhe > 0));
  for (let i = 1; i < theoBen.length; i += 1) {
    assert.ok(new Date(theoBen[i - 1].gioKhoiHanh) <= new Date(theoBen[i].gioKhoiHanh));
  }

  // benXeId = null: lấy tất cả các bến trong ngày (gồm cả DL-SG)
  const tatCaBen = await layChuyenTrongNgayCuaBen(null, ngayMai);
  assert.ok(tatCaBen.length > theoBen.length);
  assert.ok(tatCaBen.some((c) => c.tuyen.benDi.id === tuyenDlSg.benDiId));

  // Chuyến completed hôm qua vẫn được trả về
  const homQua = await layChuyenTrongNgayCuaBen(tuyenSgDl.benDiId, ngayVietNam(-1));
  assert.ok(homQua.some((c) => c.trangThai === 'completed'));

  // Chuyến cancelled (+3 ngày) và draft (+10 ngày) không được trả về
  const ngayCoHuy = await layChuyenTrongNgayCuaBen(null, ngayVietNam(3));
  assert.ok(ngayCoHuy.every((c) => c.trangThai !== 'cancelled'));
  const ngayCoNhap = await layChuyenTrongNgayCuaBen(null, ngayVietNam(10));
  assert.deepEqual(ngayCoNhap, []);

  // Chuyến departed được trả về
  const [xe] = await layXeHoatDong();
  await db.query(
    `INSERT INTO chuyen (tuyen_id, xe_id, gio_khoi_hanh, gio_den_du_kien, gia_ve, trang_thai)
     VALUES ($1, $2, '2031-06-01T08:00+07:00', '2031-06-01T14:00+07:00', 300000, 'departed')`,
    [tuyenSgDl.id, xe.id],
  );
  const ngayDeparted = await layChuyenTrongNgayCuaBen(tuyenSgDl.benDiId, '2031-06-01');
  assert.equal(ngayDeparted.length, 1);
  assert.equal(ngayDeparted[0].trangThai, 'departed');

  // Tham số không hợp lệ trả mảng rỗng; bỏ trống ngày không lỗi
  assert.deepEqual(await layChuyenTrongNgayCuaBen(-1, ngayMai), []);
  assert.deepEqual(await layChuyenTrongNgayCuaBen(99999, ngayMai), []);
  assert.deepEqual(await layChuyenTrongNgayCuaBen(tuyenSgDl.benDiId, 'sai-ngay'), []);
  assert.ok(Array.isArray(await layChuyenTrongNgayCuaBen(tuyenSgDl.benDiId)));
});
// ---------- K03 Chi tiết chuyến ----------

test('K03: chuyến active trả 200 và có nút Chọn ghế; chuyến draft hoặc 99999 trả 404; chuyến hủy khóa nút', async () => {
  const {
    rows: [chuyenActive],
  } = await db.query(
    "SELECT id FROM chuyen WHERE trang_thai = 'active' AND gio_khoi_hanh > now() LIMIT 1",
  );
  const ok = await api.get(`/chuyen/${chuyenActive.id}`);
  assert.equal(ok.status, 200);
  assert.match(ok.text, /Chọn ghế/);
  assert.match(ok.text, new RegExp(`/dat-ve/${chuyenActive.id}/chon-ghe`));
  assert.match(ok.text, /\/chinh-sach\/huy-ve/);

  const {
    rows: [chuyenHuy],
  } = await db.query("SELECT id FROM chuyen WHERE trang_thai = 'cancelled' LIMIT 1");
  const huy = await api.get(`/chuyen/${chuyenHuy.id}`);
  assert.equal(huy.status, 200);
  assert.match(huy.text, /Chuyến đã hủy/);
  assert.doesNotMatch(huy.text, new RegExp(`/dat-ve/${chuyenHuy.id}/chon-ghe`));

  const {
    rows: [chuyenNhap],
  } = await db.query("SELECT id FROM chuyen WHERE trang_thai = 'draft' LIMIT 1");
  assert.equal((await api.get(`/chuyen/${chuyenNhap.id}`)).status, 404);
  assert.equal((await api.get('/chuyen/99999')).status, 404);
});

// ---------- K01 Trang chủ & gợi ý địa điểm ----------

test('K01: trang chủ trả 200 có form /tim-chuyen; API gợi ý địa điểm tìm không dấu; K02 chặn ngày đã qua', async () => {
  const trang = await api.get('/');
  assert.equal(trang.status, 200);
  assert.match(trang.text, /action="\/tim-chuyen"/);
  assert.match(trang.text, /\/js\/trang-chu\.js/);
  assert.match(trang.text, /Tuyến phổ biến/);

  const goiY = await api.get('/api/goi-y-dia-diem?q=da%20lat');
  assert.equal(goiY.status, 200);
  assert.ok(Array.isArray(goiY.body));
  assert.ok(goiY.body.some((d) => d.ten.includes('Đà Lạt')));

  const rong = await api.get('/api/goi-y-dia-diem?q=');
  assert.equal(rong.status, 200);
  assert.deepEqual(rong.body, []);

  const quaKhu = await api.get(
    '/tim-chuyen?diemDi=TP.%20H%E1%BB%93%20Ch%C3%AD%20Minh&diemDen=L%C3%A2m%20%C4%90%E1%BB%93ng&ngay=2020-01-01',
  );
  assert.equal(quaKhu.status, 200);
  assert.match(quaKhu.text, /Ngày đi không được ở quá khứ/);
  assert.doesNotMatch(quaKhu.text, /class="card the-chuyen/);
});

// ---------- Việc 1, 2, 3: Thẻ chuyến -> K03, tác vụ departed, K02 bộ lọc & sắp xếp ----------

test('K02: thẻ chuyến dẫn sang K03, lọc khung giờ/giá, sắp xếp gia_cao, AJAX, giá trị lạ và gợi ý ngày', async () => {
  const ngayMai = ngayVietNam(1);
  const coBan = `/tim-chuyen?diemDi=TP.%20H%E1%BB%93%20Ch%C3%AD%20Minh&diemDen=L%C3%A2m%20%C4%90%E1%BB%93ng&ngay=${ngayMai}`;

  // Thẻ chuyến dẫn vào /chuyen/:id (K03)
  const trang = await api.get(coBan);
  assert.equal(trang.status, 200);
  assert.match(trang.text, /href="\/chuyen\/\d+">Chọn chuyến<\/a>/);
  assert.match(trang.text, /\/js\/tim-chuyen\.js/);

  // Lọc khung giờ và khoảng giá
  const loc = await api.get(`${coBan}&khungGio=sang&giaTu=350000&giaDen=450000`);
  assert.equal(loc.status, 200);
  assert.match(loc.text, /class="card the-chuyen/);
  assert.match(loc.text, /380\.000/);
  assert.doesNotMatch(loc.text, /300\.000/);

  // Sắp xếp gia_cao: giá cao hơn xuất hiện trước
  const sapXep = await api.get(`${coBan}&sapXep=gia_cao`);
  assert.equal(sapXep.status, 200);
  const viTri380 = sapXep.text.indexOf('380.000');
  const viTri300 = sapXep.text.indexOf('300.000');
  assert.ok(viTri380 > -1 && viTri300 > -1 && viTri380 < viTri300);

  // Yêu cầu AJAX chỉ trả partial, không chứa <html
  const ajax = await api.get(`${coBan}&sapXep=gia_thap`).set('X-Requested-With', 'XMLHttpRequest');
  assert.equal(ajax.status, 200);
  assert.doesNotMatch(ajax.text, /<html/i);
  assert.match(ajax.text, /class="card the-chuyen/);
  assert.match(String(ajax.headers.vary ?? ''), /X-Requested-With/i);

  // Tham số lọc không hợp lệ không báo lỗi
  const thamSoLa = await api.get(`${coBan}&khungGio=abc&sapXep=xyz&giaTu=khongphaiso`);
  assert.equal(thamSoLa.status, 200);
  assert.match(thamSoLa.text, /class="card the-chuyen/);

  // Lọc không ra chuyến thì hiện nút Bỏ bộ lọc
  const khongKhop = await api.get(`${coBan}&giaTu=9000000`);
  assert.equal(khongKhop.status, 200);
  assert.match(khongKhop.text, /Không có chuyến khớp bộ lọc/);
  assert.match(khongKhop.text, /Bỏ bộ lọc/);

  // Ngày không có chuyến (không lọc) thì gợi ý ngày gần nhất còn chuyến
  const ngayTrong = await api.get(
    '/tim-chuyen?diemDi=TP.%20H%E1%BB%93%20Ch%C3%AD%20Minh&diemDen=L%C3%A2m%20%C4%90%E1%BB%93ng&ngay=2030-01-01',
  );
  assert.equal(ngayTrong.status, 200);
  assert.match(ngayTrong.text, /Xem chuyến ngày/);
  assert.match(ngayTrong.text, /href="\/tim-chuyen\?/);
});

test('Tác vụ danhDauDaKhoiHanh: chuyển active đã tới giờ sang departed, giữ nguyên draft và chuyến tương lai', async () => {
  const [tuyen] = await layTuyenHoatDong();
  const [xe] = await layXeHoatDong();

  // Tạo chuyến active rồi dời giờ khởi hành về 1 phút trước
  const {
    rows: [{ id: idQuaGio }],
  } = await db.query(
    `INSERT INTO chuyen (tuyen_id, xe_id, gio_khoi_hanh, gio_den_du_kien, gia_ve, trang_thai)
     VALUES ($1, $2, now() - interval '1 minute', now() + interval '4 hours', 300000, 'active')
     RETURNING id`,
    [tuyen.id, xe.id],
  );
  // Tạo chuyến draft đã qua giờ -> phải giữ nguyên draft
  const {
    rows: [{ id: idNhap }],
  } = await db.query(
    `INSERT INTO chuyen (tuyen_id, xe_id, gio_khoi_hanh, gio_den_du_kien, gia_ve, trang_thai)
     VALUES ($1, NULL, now() - interval '1 minute', now() + interval '4 hours', 300000, 'draft')
     RETURNING id`,
    [tuyen.id],
  );
  // Tạo chuyến active ở tương lai -> phải giữ nguyên active
  const {
    rows: [{ id: idTuongLai }],
  } = await db.query(
    `INSERT INTO chuyen (tuyen_id, xe_id, gio_khoi_hanh, gio_den_du_kien, gia_ve, trang_thai)
     VALUES ($1, $2, now() + interval '40 days', now() + interval '40 days 4 hours', 300000, 'active')
     RETURNING id`,
    [tuyen.id, xe.id],
  );

  const lanMot = await truyVanChuyen.danhDauDaKhoiHanh();
  assert.ok(lanMot >= 1);
  assert.equal((await layChuyenTheoId(idQuaGio)).trang_thai, 'departed');
  assert.equal((await layChuyenTheoId(idNhap)).trang_thai, 'draft');
  assert.equal((await layChuyenTheoId(idTuongLai)).trang_thai, 'active');

  const lanHai = await truyVanChuyen.danhDauDaKhoiHanh();
  assert.equal(lanHai, 0);

  await db.query('DELETE FROM chuyen WHERE id = ANY($1::int[])', [[idQuaGio, idNhap, idTuongLai]]);
});

// ---------- Q06 bổ sung: lập lịch hàng loạt, Đã đến nơi, AJAX trạng thái, sửa điểm dừng ----------

test('Q06 (4a): lập lịch hàng loạt kiểm tra zod, tạo chuyến nháp kèm điểm dừng và không trùng khi bấm lại', async () => {
  const cookie = await cookieQuanTri();
  const [tuyen] = await layTuyenHoatDong();

  const form = await api.get('/quan-tri/chuyen/hang-loat').set('Cookie', cookie);
  assert.equal(form.status, 200);
  assert.match(form.text, /Lập lịch hàng loạt/);

  // Khoảng ngày > 60 ngày hoặc giờ sai định dạng báo 400
  const sai = await api.post('/quan-tri/chuyen/hang-loat').set('Cookie', cookie).type('form').send({
    tuyenId: tuyen.id,
    tuNgay: '2032-01-01',
    denNgay: '2032-04-01',
    cacGio: '25:99',
    giaVe: '',
  });
  assert.equal(sai.status, 400);
  assert.match(sai.text, /HH:mm/);
  assert.match(sai.text, /60 ngày/);

  // Tạo 2 ngày x 2 giờ = 4 chuyến nháp năm 2032
  const ok1 = await api.post('/quan-tri/chuyen/hang-loat').set('Cookie', cookie).type('form').send({
    tuyenId: tuyen.id,
    tuNgay: '2032-06-01',
    denNgay: '2032-06-02',
    cacGio: '07:30, 22:00',
    giaVe: '',
  });
  assert.equal(ok1.status, 302);

  const { rows: sauLan1 } = await db.query(
    `SELECT id, trang_thai, xe_id FROM chuyen
     WHERE tuyen_id = $1 AND gio_khoi_hanh >= '2032-06-01T00:00:00+07:00'
       AND gio_khoi_hanh < '2032-06-03T00:00:00+07:00'`,
    [tuyen.id],
  );
  assert.equal(sauLan1.length, 4);
  assert.ok(sauLan1.every((c) => c.trang_thai === 'draft' && c.xe_id === null));

  const { rows: diem } = await db.query('SELECT id FROM chuyen_diem_dung WHERE chuyen_id = $1', [
    sauLan1[0].id,
  ]);
  assert.ok(diem.length >= 2);

  // Bấm lần hai cùng khoảng ngày và giờ -> không tạo thêm chuyến trùng
  const ok2 = await api.post('/quan-tri/chuyen/hang-loat').set('Cookie', cookie).type('form').send({
    tuyenId: tuyen.id,
    tuNgay: '2032-06-01',
    denNgay: '2032-06-02',
    cacGio: '07:30, 22:00',
    giaVe: '',
  });
  assert.equal(ok2.status, 302);

  const { rows: sauLan2 } = await db.query(
    `SELECT id FROM chuyen
     WHERE tuyen_id = $1 AND gio_khoi_hanh >= '2032-06-01T00:00:00+07:00'
       AND gio_khoi_hanh < '2032-06-03T00:00:00+07:00'`,
    [tuyen.id],
  );
  assert.equal(sauLan2.length, 4);
});

test('Q06 (4b, 4c): nút Đã đến nơi và API AJAX mở bán / đến nơi phân quyền đúng', async () => {
  const cookie = await cookieQuanTri();
  const [xe] = await layXeHoatDong();
  const id = idTuDuongDan(
    await taoChuyen(cookie, { xeId: xe.id, gioKhoiHanh: '2031-07-01T08:00' }),
  );

  // Chưa đăng nhập -> 401; khách hàng -> 403 trên /api/quan-tri/chuyen/*
  const chua = await api
    .post(`/api/quan-tri/chuyen/${id}/mo-ban`)
    .set('Accept', 'application/json');
  assert.equal(chua.status, 401);

  const khach = await dangNhap('khach_hang');
  const biChan = await khach
    .post(`/api/quan-tri/chuyen/${id}/mo-ban`)
    .set('Accept', 'application/json');
  assert.equal(biChan.status, 403);

  // Chưa departed thì gọi /den-noi báo 409
  const chuaChay = await api.post(`/quan-tri/chuyen/${id}/den-noi`).set('Cookie', cookie);
  assert.equal(chuaChay.status, 409);

  // Mở bán bằng API AJAX
  const apiMo = await api
    .post(`/api/quan-tri/chuyen/${id}/mo-ban`)
    .set('Cookie', cookie)
    .set('Accept', 'application/json');
  assert.equal(apiMo.status, 200);
  assert.equal(apiMo.body.trangThai, 'active');
  assert.equal((await layChuyenTheoId(id)).trang_thai, 'active');

  // Chuyển sang departed rồi đánh dấu đã đến nơi bằng API AJAX
  await db.query("UPDATE chuyen SET trang_thai = 'departed' WHERE id = $1", [id]);
  const chiTietDeparted = await api.get(`/quan-tri/chuyen/${id}`).set('Cookie', cookie);
  assert.equal(chiTietDeparted.status, 200);
  assert.match(chiTietDeparted.text, /Đã đến nơi/);

  const apiDen = await api
    .post(`/api/quan-tri/chuyen/${id}/den-noi`)
    .set('Cookie', cookie)
    .set('Accept', 'application/json');
  assert.equal(apiDen.status, 200);
  assert.equal(apiDen.body.trangThai, 'completed');
  assert.equal((await layChuyenTheoId(id)).trang_thai, 'completed');

  // Gọi lần hai báo 409
  const lanHai = await api
    .post(`/api/quan-tri/chuyen/${id}/den-noi`)
    .set('Cookie', cookie)
    .set('Accept', 'application/json');
  assert.equal(lanHai.status, 409);
});

test('Q06 (4d): sửa điểm dừng khi còn nháp (bỏ điểm giữa, đổi phút; chặn bỏ bến đầu/cuối)', async () => {
  const cookie = await cookieQuanTri();
  const dsTuyen = await layTuyenHoatDong();
  // Chọn tuyến có ít nhất 3 điểm dừng để thử bỏ điểm giữa
  let tuyenChon = dsTuyen[0];
  let diemTuyen = [];
  for (const t of dsTuyen) {
    const d = await layDanhSachDiemDung(t.id);
    if (d.length >= 3) {
      tuyenChon = t;
      diemTuyen = d;
      break;
    }
  }
  const id = idTuDuongDan(
    await taoChuyen(cookie, { tuyenId: tuyenChon.id, gioKhoiHanh: '2031-08-01T08:00' }),
  );
  const chuyen = await layChuyenTheoId(id);

  // Thử bỏ bến đầu -> bị từ chối, giữ nguyên số điểm
  const boDau = await api
    .post(`/quan-tri/chuyen/${id}/diem-dung`)
    .set('Cookie', cookie)
    .type('form')
    .send({
      diemId: diemTuyen.map((d) => String(d.diemId)),
      phutTuLucDi: diemTuyen.map((d) => String(d.phutTuLucDi)),
      giu: diemTuyen.slice(1).map((d) => String(d.diemId)),
    });
  assert.equal(boDau.status, 302);
  const { rows: sauBoDau } = await db.query(
    'SELECT * FROM chuyen_diem_dung WHERE chuyen_id = $1 ORDER BY thu_tu',
    [id],
  );
  assert.equal(sauBoDau.length, diemTuyen.length);

  // Giữ bến đầu và bến cuối, đổi số phút của bến cuối thành 420
  const diemDau = diemTuyen[0];
  const diemCuoi = diemTuyen[diemTuyen.length - 1];
  const suaOk = await api
    .post(`/quan-tri/chuyen/${id}/diem-dung`)
    .set('Cookie', cookie)
    .type('form')
    .send({
      diemId: diemTuyen.map((d) => String(d.diemId)),
      phutTuLucDi: diemTuyen.map((d, i) =>
        i === diemTuyen.length - 1 ? '420' : String(d.phutTuLucDi),
      ),
      giu: [String(diemDau.diemId), String(diemCuoi.diemId)],
    });
  assert.equal(suaOk.status, 302);

  const { rows: sauSua } = await db.query(
    'SELECT * FROM chuyen_diem_dung WHERE chuyen_id = $1 ORDER BY thu_tu',
    [id],
  );
  assert.equal(sauSua.length, 2);
  assert.equal(sauSua[0].diem_id, diemDau.diemId);
  assert.equal(sauSua[1].diem_id, diemCuoi.diemId);
  assert.equal((new Date(sauSua[1].gio_du_kien) - new Date(chuyen.gio_khoi_hanh)) / 60000, 420);
});
