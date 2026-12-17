// Test module tai-khoan (Hoàng): T01 đăng ký, T02 xác thực email, T03 đăng nhập/đăng xuất,
// kiểm tra phiên mỗi yêu cầu, CSRF, helmet, giới hạn số lần gọi. Chạy trên CSDL test có 4 tài khoản mẫu (database/seeds/200_tai-khoan_du-lieu-mau.js).
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { setTimeout: doi } = require('node:timers/promises');
const bcrypt = require('bcryptjs');
const { api, db, taoPhien, dangNhap, TAI_KHOAN_MAU, MAT_KHAU_MAU } = require('./tro-giup');
const { doiLoiCsdl } = require('../backend/lib/loi-csdl');
const { thuDaGui } = require('../backend/lib/mail');
const { duongDanNoiBo } = require('../backend/modules/tai-khoan/xu-ly');

after(() => db.pool.end());

// Bật CSRF và giới hạn số lần gọi cho một yêu cầu khi test (xem backend/modules/tai-khoan/bao-mat.js)
const BAT_BAO_MAT = ['x-kiem-bao-mat', '1'];

let soTaiKhoanThu = 0;
/** Tạo một tài khoản riêng cho từng test (không làm hỏng tài khoản mẫu), trả { id, email } */
async function taoTaiKhoan(them = {}) {
  soTaiKhoanThu += 1;
  const email = `thu${soTaiKhoanThu}@tai-khoan.test`;
  const { rows } = await db.query(
    `INSERT INTO nguoi_dung (ho_ten, email, so_dien_thoai, mat_khau_bam, vai_tro, da_xac_thuc_email, trang_thai)
     VALUES ($1, $2, '0911111111', $3, $4, $5, $6) RETURNING id`,
    [
      `Người thử ${soTaiKhoanThu}`,
      email,
      bcrypt.hashSync(MAT_KHAU_MAU, 4),
      them.vaiTro ?? 'khach_hang',
      them.daXacThuc ?? true,
      them.trangThai ?? 'hoat_dong',
    ],
  );
  return { id: rows[0].id, email };
}

const guiDangNhap = (phien, duLieu) => phien.post('/dang-nhap').type('form').send(duLieu);
const layCsrf = (html) => html.match(/<meta name="csrf-token" content="([^"]+)"/)?.[1];
const maPhien = (res) =>
  (res.headers['set-cookie'] ?? []).find((c) => c.startsWith('datvexe.sid='))?.split(';')[0];

test('T03: trang đăng nhập hiện form có ô email, mật khẩu, token CSRF và link quên mật khẩu', async () => {
  const res = await api.get('/dang-nhap');
  assert.equal(res.status, 200);
  assert.match(res.text, /name="email"/);
  assert.match(res.text, /name="matKhau"/);
  assert.match(res.text, /type="password"/);
  assert.match(res.text, /href="\/quen-mat-khau"/);
  assert.ok(layCsrf(res.text)?.length >= 64, 'thẻ meta có token CSRF');
  assert.match(res.text, /name="_csrf" value="[0-9a-f]{64,}"/);
});

test('T03: mỗi vai trò đăng nhập xong vào đúng trang (quản trị Q01, nhân viên N01, khách trang chủ)', async () => {
  const mongDoi = { quan_tri: '/quan-tri', nhan_vien: '/nhan-vien', khach_hang: '/' };
  for (const [vaiTro, trang] of Object.entries(mongDoi)) {
    const res = await guiDangNhap(api, { email: TAI_KHOAN_MAU[vaiTro], matKhau: MAT_KHAU_MAU });
    assert.equal(res.status, 302, vaiTro);
    assert.equal(res.headers.location, trang, vaiTro);
  }
});

test('T03: email không phân biệt hoa thường, có khoảng trắng thừa vẫn đăng nhập được', async () => {
  const res = await guiDangNhap(api, { email: '  QuanTri@DatVeXe.TEST ', matKhau: MAT_KHAU_MAU });
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, '/quan-tri');
});

test('T03: đăng nhập xong quay lại đúng trang đang xem dở', async () => {
  const phien = taoPhien();
  let res = await phien.get('/quan-tri/ben-xe?q=da%20lat');
  assert.equal(res.status, 302);
  assert.equal(
    res.headers.location,
    `/dang-nhap?tiep=${encodeURIComponent('/quan-tri/ben-xe?q=da%20lat')}`,
  );

  res = await phien.get(res.headers.location);
  assert.match(res.text, /name="tiep" value="\/quan-tri\/ben-xe\?q(=|&#x3D;)da%20lat"/);

  res = await guiDangNhap(phien, {
    email: TAI_KHOAN_MAU.quan_tri,
    matKhau: MAT_KHAU_MAU,
    tiep: '/quan-tri/ben-xe?q=da%20lat',
  });
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, '/quan-tri/ben-xe?q=da%20lat');

  res = await phien.get('/quan-tri/ben-xe?q=da%20lat');
  assert.equal(res.status, 200);
  assert.match(res.text, /Bến xe Liên tỉnh Đà Lạt/);
});

test('T03: `tiep` trỏ sang trang khác thì bỏ qua, về trang mặc định theo vai trò', async () => {
  for (const tiep of [
    '//vi-du.com',
    'https://vi-du.com/x',
    '/\\vi-du.com',
    '/\\/vi-du.com',
    'quan-tri',
    '/ /vi-du.com',
  ]) {
    assert.equal(duongDanNoiBo(tiep), null, tiep);
    const res = await guiDangNhap(api, {
      email: TAI_KHOAN_MAU.khach_hang,
      matKhau: MAT_KHAU_MAU,
      tiep,
    });
    assert.equal(res.headers.location, '/', tiep);
  }
  assert.equal(
    duongDanNoiBo('/tim-chuyen?ngay=2026-12-01#ket-qua'),
    '/tim-chuyen?ngay=2026-12-01#ket-qua',
  );
});

test('T03: sai mật khẩu và email không tồn tại báo cùng một câu, giữ email, không điền lại mật khẩu', async () => {
  for (const email of [TAI_KHOAN_MAU.khach_hang, 'khong-co-ai@datvexe.test']) {
    const res = await guiDangNhap(api, { email, matKhau: 'SaiMatKhau1' });
    assert.equal(res.status, 400, email);
    assert.match(res.text, /Email hoặc mật khẩu không đúng/);
    assert.match(res.text, new RegExp(`value="${email}"`));
    assert.doesNotMatch(res.text, /SaiMatKhau1/);
  }
  // Tài khoản mẫu không bị tính sai để các test khác vẫn dùng được
  await db.query('UPDATE nguoi_dung SET so_lan_sai = 0 WHERE email = $1', [
    TAI_KHOAN_MAU.khach_hang,
  ]);
});

test('T03: bỏ trống hoặc email sai dạng thì báo lỗi dưới từng ô', async () => {
  let res = await guiDangNhap(api, { email: '', matKhau: '' });
  assert.equal(res.status, 400);
  assert.match(res.text, /Vui lòng nhập email/);
  assert.match(res.text, /Vui lòng nhập mật khẩu/);

  res = await guiDangNhap(api, { email: 'khong-phai-email', matKhau: 'x' });
  assert.match(res.text, /Email không hợp lệ/);
});

test('T03: sai 5 lần liên tiếp thì khóa tạm 15 phút, kể cả nhập đúng; hết khóa thì vào được', async () => {
  const { id, email } = await taoTaiKhoan();

  for (let lan = 1; lan <= 4; lan += 1) {
    const res = await guiDangNhap(api, { email, matKhau: 'SaiMatKhau1' });
    assert.equal(res.status, 400, `lần ${lan}`);
  }
  let res = await guiDangNhap(api, { email, matKhau: 'SaiMatKhau1' });
  assert.equal(res.status, 429);
  assert.match(res.text, /Tạm khóa đăng nhập 15 phút/);
  assert.match(res.text, /Thử lại sau 15 phút/);

  // Đang khóa: mật khẩu đúng cũng không vào được
  res = await guiDangNhap(api, { email, matKhau: MAT_KHAU_MAU });
  assert.equal(res.status, 429);
  assert.match(res.text, /Tạm khóa đăng nhập/);

  // Giả lập đã hết 15 phút
  await db.query("UPDATE nguoi_dung SET khoa_den = now() - interval '1 second' WHERE id = $1", [
    id,
  ]);
  res = await guiDangNhap(api, { email, matKhau: MAT_KHAU_MAU });
  assert.equal(res.status, 302);

  const { rows } = await db.query('SELECT so_lan_sai, khoa_den FROM nguoi_dung WHERE id = $1', [
    id,
  ]);
  assert.deepEqual(rows[0], { so_lan_sai: 0, khoa_den: null });
});

test('T03: đăng nhập đúng thì số lần sai về 0 (sai lại phải đủ 5 lần mới khóa)', async () => {
  const { id, email } = await taoTaiKhoan();
  for (let lan = 0; lan < 4; lan += 1) await guiDangNhap(api, { email, matKhau: 'SaiMatKhau1' });
  assert.equal((await guiDangNhap(api, { email, matKhau: MAT_KHAU_MAU })).status, 302);
  const { rows } = await db.query('SELECT so_lan_sai FROM nguoi_dung WHERE id = $1', [id]);
  assert.equal(rows[0].so_lan_sai, 0);
  assert.equal((await guiDangNhap(api, { email, matKhau: 'SaiMatKhau1' })).status, 400);
});

test('T03: tài khoản bị quản trị viên khóa thì báo bị khóa (chỉ khi nhập đúng mật khẩu)', async () => {
  const { email } = await taoTaiKhoan({ trangThai: 'khoa' });

  let res = await guiDangNhap(api, { email, matKhau: MAT_KHAU_MAU });
  assert.equal(res.status, 403);
  assert.match(res.text, /Tài khoản của bạn đã bị khóa, vui lòng liên hệ nhà xe/);

  res = await guiDangNhap(api, { email, matKhau: 'SaiMatKhau1' });
  assert.equal(res.status, 400);
  assert.match(res.text, /Email hoặc mật khẩu không đúng/);
});

test('T03: tài khoản chưa xác thực email thì chưa đăng nhập được (cách B, theo đề)', async () => {
  const phien = taoPhien();
  let res = await guiDangNhap(phien, { email: 'chuaxacthuc@datvexe.test', matKhau: MAT_KHAU_MAU });
  assert.equal(res.status, 403);
  assert.match(res.text, /Tài khoản chưa xác thực email/);

  // Chỉ có phiên khách (giữ token CSRF), chưa đăng nhập: trang tài khoản vẫn bắt đăng nhập
  res = await phien.get('/tai-khoan');
  assert.equal(res.status, 302);
  assert.match(res.headers.location, /^\/dang-nhap/);
});

test('T03: đăng nhập xong đổi mã phiên (chống chiếm phiên), phiên có đủ thông tin người dùng', async () => {
  const phien = taoPhien();
  const truoc = maPhien(await phien.get('/dang-nhap'));
  assert.ok(truoc, 'mở trang đăng nhập đã có phiên (giữ token CSRF)');

  const res = await guiDangNhap(phien, { email: TAI_KHOAN_MAU.nhan_vien, matKhau: MAT_KHAU_MAU });
  const sau = maPhien(res);
  assert.ok(sau);
  assert.notEqual(sau, truoc);

  const sid = decodeURIComponent(sau.split('=')[1]).slice(2).split('.')[0];
  const { rows } = await db.query('SELECT sess FROM phien WHERE sid = $1', [sid]);
  const { nguoiDung } = rows[0].sess;
  assert.equal(nguoiDung.email, TAI_KHOAN_MAU.nhan_vien);
  assert.equal(nguoiDung.vaiTro, 'nhan_vien');
  assert.ok(Number.isInteger(nguoiDung.benXeId), 'nhân viên có bến');
  assert.equal(nguoiDung.matKhauBam, undefined, 'phiên không chứa mật khẩu băm');
  // Phiên cũ đã bị xóa khỏi CSDL
  const cu = decodeURIComponent(truoc.split('=')[1]).slice(2).split('.')[0];
  assert.equal((await db.query('SELECT 1 FROM phien WHERE sid = $1', [cu])).rowCount, 0);
});

test('T03: đã đăng nhập thì mở /dang-nhap chuyển về trang của vai trò; menu hiện tên người dùng', async () => {
  const phien = await dangNhap('quan_tri');
  let res = await phien.get('/dang-nhap');
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, '/quan-tri');

  res = await (await dangNhap('khach_hang')).get('/');
  assert.match(res.text, /Xin chào Khách hàng \(dữ liệu giả\)/); // thông báo flash
  assert.match(res.text, /action="\/dang-xuat"/);
});

test('T03: đăng xuất xóa phiên, trang cần đăng nhập lại chuyển về /dang-nhap', async () => {
  const phien = await dangNhap('khach_hang');
  let res = await phien.get('/tai-khoan');
  assert.notEqual(res.status, 302);

  res = await phien.post('/dang-xuat');
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, '/');

  res = await phien.get('/');
  assert.match(res.text, /Bạn đã đăng xuất/);
  assert.match(res.text, /href="\/dang-nhap"/);

  res = await phien.get('/tai-khoan');
  assert.equal(res.status, 302);
  assert.match(res.headers.location, /^\/dang-nhap/);
});

test('QT11: đang đăng nhập mà bị khóa thì yêu cầu kế tiếp bị đăng xuất và được báo lý do', async () => {
  const { id, email } = await taoTaiKhoan();
  const phien = taoPhien();
  await guiDangNhap(phien, { email, matKhau: MAT_KHAU_MAU });
  assert.equal((await phien.get('/tai-khoan')).status, 200);

  await db.query("UPDATE nguoi_dung SET trang_thai = 'khoa' WHERE id = $1", [id]);
  let res = await phien.get('/tai-khoan');
  assert.equal(res.status, 302);
  res = await phien.get(res.headers.location);
  assert.match(res.text, /Tài khoản của bạn đã bị khóa/);
  assert.match(res.text, /name="matKhau"/);
});

test('Phiên cập nhật theo CSDL: đổi vai trò có hiệu lực ngay, không cần đăng nhập lại', async () => {
  const { id, email } = await taoTaiKhoan();
  const phien = taoPhien();
  await guiDangNhap(phien, { email, matKhau: MAT_KHAU_MAU });
  assert.equal((await phien.get('/quan-tri/ben-xe')).status, 403);

  await db.query("UPDATE nguoi_dung SET vai_tro = 'quan_tri' WHERE id = $1", [id]);
  assert.equal((await phien.get('/quan-tri/ben-xe')).status, 200);

  await db.query("UPDATE nguoi_dung SET vai_tro = 'khach_hang' WHERE id = $1", [id]);
  assert.equal((await phien.get('/quan-tri/ben-xe')).status, 403);
});

test('CSDL: email trùng (khác hoa thường) và nhân viên không có bến bị chặn bằng ràng buộc', async () => {
  await assert.rejects(
    db.query(
      `INSERT INTO nguoi_dung (ho_ten, email, so_dien_thoai, mat_khau_bam) VALUES ('Trùng', 'KHACH@datvexe.test', '0912345678', 'x')`,
    ),
    { constraint: 'nguoi_dung_email_key' },
  );
  await assert.rejects(
    db.query(
      `INSERT INTO nguoi_dung (ho_ten, email, so_dien_thoai, mat_khau_bam, vai_tro) VALUES ('NV', 'nv-moi@datvexe.test', '0912345678', 'x', 'nhan_vien')`,
    ),
    { constraint: 'nguoi_dung_nhan_vien_co_ben_check' },
  );
  // Khóa ngoại ON DELETE RESTRICT (mã 23001) cũng báo tiếng Việt như 23503
  assert.equal(doiLoiCsdl({ code: '23001' }).status, 409);
});

test('helmet: có CSP chỉ cho JS từ chính trang, chặn nhúng trang vào iframe, không ép https khi chạy http', async () => {
  const res = await api.get('/');
  const csp = res.headers['content-security-policy'];
  assert.match(csp, /script-src 'self'/);
  assert.match(csp, /frame-ancestors 'self'/);
  assert.doesNotMatch(csp, /upgrade-insecure-requests/);
  assert.equal(res.headers['x-content-type-options'], 'nosniff');
  assert.equal(res.headers['x-powered-by'], undefined);
});

test('CSRF: gửi form không có token hoặc sai token bị chặn 403, đúng token thì cho qua', async () => {
  const phien = await dangNhap('khach_hang');

  let res = await phien.post('/dang-xuat').set(...BAT_BAO_MAT);
  assert.equal(res.status, 403);
  assert.match(res.text, /Phiên làm việc đã hết hạn, vui lòng tải lại trang/);

  res = await phien
    .post('/dang-xuat')
    .set(...BAT_BAO_MAT)
    .type('form')
    .send({ _csrf: 'sai' });
  assert.equal(res.status, 403);

  // AJAX: sai token trả JSON
  res = await phien
    .post('/dang-xuat')
    .set(...BAT_BAO_MAT)
    .set('Accept', 'application/json');
  assert.equal(res.status, 403);
  assert.equal(res.body.loi.ma, 'CSRF');

  const token = layCsrf((await phien.get('/')).text);
  res = await phien
    .post('/dang-xuat')
    .set(...BAT_BAO_MAT)
    .type('form')
    .send({ _csrf: token });
  assert.equal(res.status, 302, 'token trong ô ẩn _csrf');

  const moi = await dangNhap('khach_hang');
  const tokenMoi = layCsrf((await moi.get('/')).text);
  assert.notEqual(tokenMoi, token, 'mỗi phiên một token');
  res = await moi
    .post('/dang-xuat')
    .set(...BAT_BAO_MAT)
    .set('x-csrf-token', tokenMoi);
  assert.equal(res.status, 302, 'token trong header x-csrf-token (goiApi)');
});

test('CSRF: form đăng nhập cũng cần token (chống đăng nhập hộ vào tài khoản kẻ xấu)', async () => {
  const phien = taoPhien();
  const dungDuLieu = { email: TAI_KHOAN_MAU.khach_hang, matKhau: MAT_KHAU_MAU };
  let res = await phien
    .post('/dang-nhap')
    .set(...BAT_BAO_MAT)
    .type('form')
    .send(dungDuLieu);
  assert.equal(res.status, 403);

  const token = layCsrf((await phien.get('/dang-nhap')).text);
  res = await phien
    .post('/dang-nhap')
    .set(...BAT_BAO_MAT)
    .type('form')
    .send({ ...dungDuLieu, _csrf: token });
  assert.equal(res.status, 302);
});

// ---------- T01 Đăng ký, T02 Xác thực email ----------

let soLanDangKy = 0;
/** Dữ liệu form đăng ký hợp lệ với email chưa ai dùng */
function duLieuDangKy(them = {}) {
  soLanDangKy += 1;
  return {
    hoTen: 'Nguyễn Văn An',
    email: `dang-ky-${soLanDangKy}@tai-khoan.test`,
    soDienThoai: '0912345678',
    matKhau: 'Matkhau456',
    nhapLaiMatKhau: 'Matkhau456',
    ...them,
  };
}
const guiDangKy = (phien, duLieu) => phien.post('/dang-ky').type('form').send(duLieu);

/** Email cuối cùng gửi tới địa chỉ này (khi test, mail.js lưu thư vào thuDaGui) */
const thuCuoi = (email) => thuDaGui.findLast((thu) => thu.to === email);
const soThu = (email) => thuDaGui.filter((thu) => thu.to === email).length;
const tokenTrongThu = (thu) => thu?.html.match(/\/xac-thuc\/([A-Za-z0-9_-]{43})"/)?.[1];

test('T01: trang đăng ký có đủ 5 ô, token CSRF, JS kiểm tra email và link sang đăng nhập', async () => {
  const res = await api.get('/dang-ky');
  assert.equal(res.status, 200);
  for (const ten of ['hoTen', 'email', 'soDienThoai', 'matKhau', 'nhapLaiMatKhau'])
    assert.match(res.text, new RegExp(`name="${ten}"`), ten);
  assert.equal(res.text.match(/type="password"/g).length, 2);
  assert.match(res.text, /autocomplete="new-password"/);
  assert.match(res.text, /name="_csrf" value="[0-9a-f]{64,}"/);
  assert.match(res.text, /<script type="module" src="\/js\/dang-ky.js">/);
  assert.match(res.text, /href="\/dang-nhap"/);
});

test('T01: đã đăng nhập thì mở hoặc gửi form đăng ký đều chuyển về trang của vai trò', async () => {
  const phien = await dangNhap('khach_hang');
  let res = await phien.get('/dang-ky');
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, '/');

  const duLieu = duLieuDangKy();
  res = await guiDangKy(phien, duLieu);
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, '/');
  assert.equal(await truyVanEmail(duLieu.email), undefined, 'không tạo tài khoản');
});

/** Đọc tài khoản theo email để kiểm tra (undefined nếu không có) */
async function truyVanEmail(email) {
  const { rows } = await db.query(
    `SELECT id, ho_ten, email, so_dien_thoai, mat_khau_bam, vai_tro, da_xac_thuc_email, trang_thai
       FROM nguoi_dung WHERE lower(email) = lower($1)`,
    [email],
  );
  return rows[0];
}

test('T01: nhập sai thì báo lỗi tiếng Việt dưới từng ô (QT01, QT03-QT05), giữ dữ liệu, không điền lại mật khẩu', async () => {
  let res = await guiDangKy(api, {
    hoTen: ' A ',
    email: 'khong-phai-email',
    soDienThoai: '09123',
    matKhau: 'abc1',
    nhapLaiMatKhau: 'abc2',
  });
  assert.equal(res.status, 400);
  assert.match(res.text, /Họ tên phải từ 2 đến 100 ký tự/);
  assert.match(res.text, /Email không hợp lệ/);
  assert.match(res.text, /Số điện thoại gồm 10 số và bắt đầu bằng 0/);
  assert.match(res.text, /Mật khẩu phải có ít nhất 8 ký tự, gồm cả chữ và số/);
  assert.match(res.text, /value="09123"/);
  assert.doesNotMatch(res.text, /abc1|abc2/);

  // Đủ 8 ký tự nhưng thiếu số, hoặc thiếu chữ
  for (const matKhau of ['abcdefgh', '12345678']) {
    res = await guiDangKy(api, duLieuDangKy({ matKhau, nhapLaiMatKhau: matKhau }));
    assert.equal(res.status, 400, matKhau);
    assert.match(res.text, /Mật khẩu phải có ít nhất 8 ký tự, gồm cả chữ và số/, matKhau);
  }

  // Mật khẩu đúng quy tắc nhưng nhập lại không khớp (QT05); số điện thoại không bắt đầu bằng 0
  res = await guiDangKy(
    api,
    duLieuDangKy({ nhapLaiMatKhau: 'Matkhau457', soDienThoai: '1912345678' }),
  );
  assert.equal(res.status, 400);
  assert.match(res.text, /Mật khẩu nhập lại không khớp/);
  assert.match(res.text, /Số điện thoại gồm 10 số và bắt đầu bằng 0/);

  // Bỏ trống hết (trình duyệt gửi chuỗi rỗng cho ô bỏ trống)
  res = await guiDangKy(api, {
    hoTen: '',
    email: '',
    soDienThoai: '',
    matKhau: '',
    nhapLaiMatKhau: '',
  });
  assert.equal(res.status, 400);
  for (const o of ['họ tên', 'email', 'số điện thoại', 'mật khẩu', 'lại mật khẩu'])
    assert.match(res.text, new RegExp(`Vui lòng nhập ${o}<`), o);
});

test('T01: email đã được dùng (khác hoa thường) thì báo dưới ô email, không tạo thêm tài khoản (QT02)', async () => {
  const { rows } = await db.query('SELECT count(*) AS so FROM nguoi_dung');
  const res = await guiDangKy(api, duLieuDangKy({ email: '  KHACH@DatVeXe.test ' }));
  assert.equal(res.status, 409);
  assert.match(res.text, /id="loi-email">Email này đã được dùng để đăng ký/);
  assert.match(res.text, /value="Nguyễn Văn An"/, 'giữ họ tên đã nhập');
  assert.doesNotMatch(res.text, /Matkhau456/);
  const sau = await db.query('SELECT count(*) AS so FROM nguoi_dung');
  assert.equal(sau.rows[0].so, rows[0].so);
});

test('T01: đăng ký đúng thì tạo khách hàng CHƯA xác thực, chưa đăng nhập, gửi email có link 24 giờ', async () => {
  const phien = taoPhien();
  const duLieu = duLieuDangKy({
    hoTen: '  Trần   Thị   Bình ',
    email: 'Binh.Tran@Tai-Khoan.TEST',
  });
  let res = await guiDangKy(phien, duLieu);
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, '/dang-ky/kiem-tra-email');

  const taiKhoan = await truyVanEmail(duLieu.email);
  assert.equal(taiKhoan.email, 'binh.tran@tai-khoan.test', 'email lưu chữ thường');
  assert.equal(taiKhoan.ho_ten, 'Trần Thị Bình', 'bỏ khoảng trắng thừa');
  assert.equal(taiKhoan.so_dien_thoai, '0912345678');
  assert.equal(taiKhoan.vai_tro, 'khach_hang');
  assert.equal(taiKhoan.da_xac_thuc_email, false);
  assert.equal(taiKhoan.trang_thai, 'hoat_dong');
  // QT06: chỉ lưu bản băm bcrypt
  assert.match(taiKhoan.mat_khau_bam, /^\$2[aby]\$10\$/);
  assert.ok(await bcrypt.compare('Matkhau456', taiKhoan.mat_khau_bam));

  // Trang "Kiểm tra email" hiện đúng email và nút gửi lại; chưa đăng nhập (QT08)
  res = await phien.get(res.headers.location);
  assert.equal(res.status, 200);
  assert.match(res.text, /Kiểm tra email để kích hoạt tài khoản/);
  assert.match(res.text, /binh.tran@tai-khoan.test/);
  assert.match(res.text, /action="\/dang-ky\/gui-lai"/);
  assert.doesNotMatch(res.text, /action="\/dang-xuat"/);
  assert.equal((await phien.get('/tai-khoan')).status, 302);

  // Email xác thực: link đầy đủ, CSDL chỉ lưu SHA-256 của token, hết hạn sau 24 giờ
  const thu = thuCuoi('binh.tran@tai-khoan.test');
  assert.match(thu.subject, /Xác thực email/);
  assert.match(thu.html, /Xin chào Trần Thị Bình/);
  assert.match(thu.html, /href="http:\/\/[^"]+\/xac-thuc\/[A-Za-z0-9_-]{43}"/);
  const token = tokenTrongThu(thu);
  const ma = await db.query(
    `SELECT token_bam, loai, dung_luc, extract(epoch FROM het_han - tao_luc)::int AS giay_hieu_luc
       FROM ma_xac_thuc WHERE nguoi_dung_id = $1`,
    [taiKhoan.id],
  );
  assert.equal(ma.rowCount, 1);
  assert.equal(ma.rows[0].loai, 'xac_thuc_email');
  assert.equal(ma.rows[0].dung_luc, null);
  assert.equal(ma.rows[0].token_bam, crypto.createHash('sha256').update(token).digest('hex'));
  assert.notEqual(ma.rows[0].token_bam, token);
  assert.equal(ma.rows[0].giay_hieu_luc, 24 * 60 * 60);

  // Chưa xác thực thì đăng nhập chưa được
  res = await guiDangNhap(api, { email: duLieu.email, matKhau: 'Matkhau456' });
  assert.equal(res.status, 403);
});

test('T01 -> T02 -> T03: bấm link trong email thì xác thực xong, đăng nhập được; bấm lại báo đã xác thực', async () => {
  const phien = taoPhien();
  const duLieu = duLieuDangKy();
  await guiDangKy(phien, duLieu);
  const token = tokenTrongThu(thuCuoi(duLieu.email));

  let res = await phien.get(`/xac-thuc/${token}`);
  assert.equal(res.status, 200);
  assert.match(res.text, /Xác thực email thành công/);
  assert.match(res.text, /href="\/dang-nhap"/);
  assert.equal((await truyVanEmail(duLieu.email)).da_xac_thuc_email, true);
  // Xác thực không tự đăng nhập (ai có link cũng mở được); đăng nhập bằng mật khẩu như thường
  assert.equal((await phien.get('/tai-khoan')).status, 302);

  res = await guiDangNhap(phien, { email: duLieu.email, matKhau: duLieu.matKhau });
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, '/');

  // Link chỉ dùng một lần: bấm lại không đổi gì, chỉ báo đã xác thực
  res = await api.get(`/xac-thuc/${token}`);
  assert.equal(res.status, 200);
  assert.match(res.text, /Tài khoản đã được xác thực/);
});

test('T02: link sai hoặc không có thì báo "đã hết hạn hoặc đã được dùng", không lỗi 500', async () => {
  for (const token of ['ma-mau', 'A'.repeat(43), `${'b'.repeat(42)}%27`, 'x'.repeat(500)]) {
    const res = await api.get(`/xac-thuc/${token}`);
    assert.equal(res.status, 400, token);
    assert.match(res.text, /Link xác thực đã hết hạn hoặc đã được dùng/);
    assert.doesNotMatch(res.text, /action="\/dang-ky\/gui-lai"/, 'không biết tài khoản nào');
    assert.match(res.text, /href="\/dang-nhap"/);
  }
});

test('T02: link quá 24 giờ thì hết hạn (QT07), bấm gửi lại nhận link mới, link cũ hết dùng được', async () => {
  const duLieu = duLieuDangKy();
  await guiDangKy(api, duLieu);
  const { id } = await truyVanEmail(duLieu.email);
  const tokenCu = tokenTrongThu(thuCuoi(duLieu.email));
  // Giả lập email gửi từ hơn 24 giờ trước
  await db.query(
    `UPDATE ma_xac_thuc SET tao_luc = now() - interval '25 hours', het_han = now() - interval '1 hour'
      WHERE nguoi_dung_id = $1`,
    [id],
  );

  const phien = taoPhien();
  let res = await phien.get(`/xac-thuc/${tokenCu}`);
  assert.equal(res.status, 400);
  assert.match(res.text, /Link xác thực đã hết hạn hoặc đã được dùng/);
  assert.match(res.text, /action="\/dang-ky\/gui-lai"/);
  assert.equal((await truyVanEmail(duLieu.email)).da_xac_thuc_email, false);

  const truoc = soThu(duLieu.email);
  res = await phien.post('/dang-ky/gui-lai');
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, '/dang-ky/kiem-tra-email');
  res = await phien.get(res.headers.location);
  assert.match(res.text, new RegExp(`Đã gửi lại email xác thực đến ${duLieu.email}`));
  assert.equal(soThu(duLieu.email), truoc + 1);

  const tokenMoi = tokenTrongThu(thuCuoi(duLieu.email));
  assert.notEqual(tokenMoi, tokenCu);
  assert.equal((await api.get(`/xac-thuc/${tokenCu}`)).status, 400, 'link cũ không dùng được nữa');
  res = await api.get(`/xac-thuc/${tokenMoi}`);
  assert.equal(res.status, 200);
  assert.equal((await truyVanEmail(duLieu.email)).da_xac_thuc_email, true);
});

test('T01: gửi lại email tối đa 1 lần mỗi phút (QT08); đã xác thực thì không gửi nữa', async () => {
  const phien = taoPhien();
  const duLieu = duLieuDangKy();
  await guiDangKy(phien, duLieu);
  const { id } = await truyVanEmail(duLieu.email);
  assert.equal(soThu(duLieu.email), 1);

  // Vừa đăng ký xong bấm gửi lại ngay: phải đợi
  let res = await phien.post('/dang-ky/gui-lai');
  assert.equal(res.headers.location, '/dang-ky/kiem-tra-email');
  res = await phien.get(res.headers.location);
  assert.match(res.text, /Vui lòng đợi 1 phút trước khi gửi lại \(còn \d+ giây\)/);
  assert.equal(soThu(duLieu.email), 1, 'không gửi thêm');

  // Hai lần bấm cùng lúc sau khi đủ 1 phút: chỉ gửi đúng một email (khóa dòng FOR UPDATE)
  await db.query(
    "UPDATE ma_xac_thuc SET tao_luc = now() - interval '61 seconds' WHERE nguoi_dung_id = $1",
    [id],
  );
  await Promise.all([phien.post('/dang-ky/gui-lai'), phien.post('/dang-ky/gui-lai')]);
  assert.equal(soThu(duLieu.email), 2);
  const ma = await db.query('SELECT count(*) AS so FROM ma_xac_thuc WHERE nguoi_dung_id = $1', [
    id,
  ]);
  assert.equal(ma.rows[0].so, 1, 'mã cũ chưa dùng bị xóa, chỉ còn mã mới');

  // Đã xác thực rồi thì nút gửi lại chỉ báo và chuyển sang đăng nhập
  await api.get(`/xac-thuc/${tokenTrongThu(thuCuoi(duLieu.email))}`);
  res = await phien.post('/dang-ky/gui-lai');
  assert.equal(res.headers.location, '/dang-nhap');
  res = await phien.get('/dang-nhap');
  assert.match(res.text, /Tài khoản đã được xác thực, bạn có thể đăng nhập/);
  assert.equal(soThu(duLieu.email), 2);
});

test('T01: không có tài khoản nào trong phiên thì không gửi lại được, trang kiểm tra email quay về đăng ký', async () => {
  const phien = taoPhien();
  let res = await phien.get('/dang-ky/kiem-tra-email');
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, '/dang-ky');

  res = await phien.post('/dang-ky/gui-lai');
  assert.equal(res.headers.location, '/dang-nhap');
  res = await phien.get('/dang-nhap');
  assert.match(res.text, /Vui lòng đăng nhập để gửi lại email xác thực/);
});

test('T03: tài khoản chưa xác thực nhập đúng mật khẩu thì có nút gửi lại email; sai mật khẩu thì không', async () => {
  const { email } = await taoTaiKhoan({ daXacThuc: false });
  const phien = taoPhien();

  let res = await guiDangNhap(phien, { email, matKhau: 'SaiMatKhau1' });
  assert.doesNotMatch(res.text, /action="\/dang-ky\/gui-lai"/);
  assert.equal((await phien.post('/dang-ky/gui-lai')).headers.location, '/dang-nhap');
  assert.equal(soThu(email), 0);

  res = await guiDangNhap(phien, { email, matKhau: MAT_KHAU_MAU });
  assert.equal(res.status, 403);
  assert.match(res.text, /action="\/dang-ky\/gui-lai"/);

  res = await phien.post('/dang-ky/gui-lai');
  assert.equal(res.headers.location, '/dang-ky/kiem-tra-email');
  assert.equal(soThu(email), 1);
  assert.ok(tokenTrongThu(thuCuoi(email)));
});

test('T01 AJAX: kiểm tra email đã được dùng khi rời ô (không phân biệt hoa thường), sai dạng trả 400', async () => {
  const goi = (email) =>
    api.post('/api/dang-ky/kiem-tra-email').send({ email }).set('Accept', 'application/json');

  let res = await goi(' QuanTri@DatVeXe.test ');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { daDung: true });

  res = await goi('chua-ai-dung@tai-khoan.test');
  assert.deepEqual(res.body, { daDung: false });

  res = await goi('abc');
  assert.equal(res.status, 400);
  assert.equal(res.body.loi.truong.email, 'Email không hợp lệ');
});

// Đặt cuối file: bộ đếm giới hạn dùng chung cả tiến trình test
test('Giới hạn số lần gọi: form và API đăng nhập dùng chung 10 lượt trong 15 phút', async () => {
  const phien = taoPhien();
  const token = layCsrf((await phien.get('/dang-nhap')).text);
  const gui = () =>
    phien
      .post('/dang-nhap')
      .set(...BAT_BAO_MAT)
      .type('form')
      .send({ email: 'khong-co-ai@datvexe.test', matKhau: 'SaiMatKhau1', _csrf: token });

  // Test trước đã gửi 1 lần đăng nhập đúng token (có tính); ở đây gửi thêm 9 lần là đủ 10
  for (let lan = 2; lan <= 10; lan += 1) assert.equal((await gui()).status, 400, `lần ${lan}`);
  const res = await gui();
  assert.equal(res.status, 429);
  assert.match(res.text, /Bạn thử đăng nhập quá nhiều lần/);
  assert.ok(res.headers.ratelimit, 'có header RateLimit');

  const resApi = await phien
    .post('/api/xac-thuc/dang-nhap')
    .set(...BAT_BAO_MAT)
    .set('x-csrf-token', token)
    .send({ email: 'khong-co-ai@datvexe.test', matKhau: 'SaiMatKhau1' });
  assert.equal(resApi.status, 429);
  assert.equal(resApi.body.loi.ma, 'QUA_NHIEU_YEU_CAU');
});

test('Giới hạn số lần gọi: AJAX kiểm tra email cần token CSRF và tối đa 30 lần trong 15 phút', async () => {
  const phien = taoPhien();
  const token = layCsrf((await phien.get('/dang-ky')).text);
  const goi = (coToken = true) => {
    const yeuCau = phien
      .post('/api/dang-ky/kiem-tra-email')
      .set(...BAT_BAO_MAT)
      .set('Accept', 'application/json');
    if (coToken) yeuCau.set('x-csrf-token', token);
    return yeuCau.send({ email: 'do-email@tai-khoan.test' });
  };

  let res = await goi(false);
  assert.equal(res.status, 403);
  assert.equal(res.body.loi.ma, 'CSRF');

  for (let lan = 1; lan <= 30; lan += 1) assert.equal((await goi()).status, 200, `lần ${lan}`);
  res = await goi();
  assert.equal(res.status, 429);
  assert.equal(res.body.loi.ma, 'QUA_NHIEU_YEU_CAU');
});

const matKhauMoi = { matKhau: 'MatKhauMoi456', nhapLaiMatKhau: 'MatKhauMoi456' };

async function tokenDatLaiTrongThu(email) {
  for (let lan = 0; lan < 100; lan += 1) {
    const token = thuDaGui
      .findLast((thu) => thu.to === email && thu.html.includes('/dat-lai-mat-khau/'))
      ?.html.match(/\/dat-lai-mat-khau\/([A-Za-z0-9_-]{43})"/)?.[1];
    if (token) return token;
    await doi(20);
  }
  assert.fail('Không nhận được email đặt lại mật khẩu');
}

test('T04: cùng phản hồi cho email có hoặc không, link chỉ dùng một lần và thu hồi phiên cũ', async () => {
  const { email } = await taoTaiKhoan();
  const phienCu = [taoPhien(), taoPhien()];
  for (const phien of phienCu) {
    assert.equal((await guiDangNhap(phien, { email, matKhau: MAT_KHAU_MAU })).status, 302);
  }
  for (const diaChi of [email, 'khong-ton-tai@tai-khoan.test']) {
    const res = await api.post('/quen-mat-khau').type('form').send({ email: diaChi });
    assert.equal(res.status, 303);
    assert.equal(res.headers.location, '/quen-mat-khau/da-gui');
  }
  const daGui = await api.get('/quen-mat-khau/da-gui');
  assert.match(daGui.text, /Nếu email tồn tại/);
  const token = await tokenDatLaiTrongThu(email);
  const url = '/dat-lai-mat-khau/' + token;
  const form = await api.get(url);
  assert.equal(form.status, 200);
  assert.equal(form.headers['cache-control'], 'no-store');

  const {
    rows: [ma],
  } = await db.query(
    'SELECT token_bam, extract(epoch FROM het_han - tao_luc)::int AS giay FROM ma_xac_thuc WHERE token_bam = $1',
    [crypto.createHash('sha256').update(token).digest('hex')],
  );
  assert.equal(ma.giay, 1800);
  const haiLan = await Promise.all([
    api.post(url).type('form').send(matKhauMoi),
    api.post(url).type('form').send(matKhauMoi),
  ]);
  assert.deepEqual(haiLan.map(({ status }) => status).sort(), [303, 400]);
  assert.equal((await api.get(url)).status, 400);
  for (const phien of phienCu) {
    assert.equal((await phien.get('/tai-khoan')).status, 302);
  }
  assert.equal((await guiDangNhap(taoPhien(), { email, matKhau: MAT_KHAU_MAU })).status, 400);
  assert.equal((await guiDangNhap(taoPhien(), { email, matKhau: matKhauMoi.matKhau })).status, 302);
});

test('T04: link hết hạn bị chặn cả khi mở form và khi gửi form', async () => {
  const { id, email } = await taoTaiKhoan();
  await api.post('/quen-mat-khau').type('form').send({ email }).expect(303);
  const url = '/dat-lai-mat-khau/' + (await tokenDatLaiTrongThu(email));
  await db.query(
    "UPDATE ma_xac_thuc SET het_han = now() - interval '1 second' WHERE nguoi_dung_id = $1",
    [id],
  );
  assert.match((await api.get(url).expect(400)).text, /Liên kết không còn hiệu lực/);
  await api.post(url).type('form').send(matKhauMoi).expect(400);
});

test('T05: chỉ sửa hồ sơ của phiên hiện tại và đổi mật khẩu khi xác nhận mật khẩu cũ', async () => {
  const { email } = await taoTaiKhoan();
  const phien = taoPhien();
  const phienKhac = taoPhien();
  for (const p of [phien, phienKhac])
    await guiDangNhap(p, { email, matKhau: MAT_KHAU_MAU }).expect(302);
  await api.post('/api/tai-khoan/ho-so').send({ hoTen: 'Người khác' }).expect(401);
  const trang = await phien.get('/tai-khoan').expect(200);
  const csrf = layCsrf(trang.text);
  const hoSoMoi = {
    hoTen: ' An  Nguyễn ',
    soDienThoai: '0912345678',
    email: 'bo-qua@test.invalid',
  };
  await phien
    .post('/api/tai-khoan/ho-so')
    .set(...BAT_BAO_MAT)
    .send(hoSoMoi)
    .expect(403);
  const luu = await phien
    .post('/api/tai-khoan/ho-so')
    .set(...BAT_BAO_MAT)
    .set('x-csrf-token', csrf)
    .send(hoSoMoi)
    .expect(200);
  assert.equal(luu.body.hoTen, 'An Nguyễn');
  const moi = await phien.get('/tai-khoan').expect(200);
  assert.match(moi.text, /value="An Nguyễn"/);
  assert.ok(moi.text.includes(email));
  assert.doesNotMatch(moi.text, /bo-qua@test/);

  const url = '/api/tai-khoan/doi-mat-khau';
  const sai = await phien
    .post(url)
    .send({ ...matKhauMoi, matKhauCu: 'SaiMatKhau123' })
    .expect(400);
  assert.equal(sai.body.loi.truong.matKhauCu, 'Mật khẩu hiện tại không đúng');
  await phien
    .post(url)
    .send({ ...matKhauMoi, matKhauCu: MAT_KHAU_MAU })
    .expect(200);
  await phien.get('/tai-khoan').expect(200);
  await phienKhac.get('/tai-khoan').expect(302);
});

test('T06: tách tab, mở vé và hoàn 90% khi hủy vé đã thanh toán của chính mình', async () => {
  const { id, email } = await taoTaiKhoan();
  const { id: nguoiKhac } = await taoTaiKhoan();
  const {
    rows: [chuyen],
  } = await db.query(
    "SELECT id FROM chuyen WHERE trang_thai = 'active' AND gio_khoi_hanh > now() + interval '24 hours' ORDER BY id LIMIT 1",
  );
  const {
    rows: [chuyenCu],
  } = await db.query("SELECT id FROM chuyen WHERE trang_thai = 'completed' ORDER BY id LIMIT 1");
  assert.ok(chuyen && chuyenCu);
  await db.query(
    `INSERT INTO dat_cho (ma_dat_cho, chuyen_id, nguoi_dung_id, trang_thai, giu_den, tong_tien) VALUES
      ('T06TEST1', $1, $3, 'pending', now() + interval '10 minutes', 280000),
      ('T06TEST2', $1, $4, 'paid', NULL, 280000),
      ('T06TEST3', $2, $3, 'paid', NULL, 280000),
      ('T06TEST4', $1, $3, 'paid', NULL, 280000)`,
    [chuyen.id, chuyenCu.id, id, nguoiKhac],
  );

  const phien = taoPhien();
  await guiDangNhap(phien, { email, matKhau: MAT_KHAU_MAU }).expect(302);
  const url = '/tai-khoan/ve-cua-toi';
  const sapDi = await phien.get(url).expect(200);
  assert.match(sapDi.text, /T06TEST1/);
  assert.match(sapDi.text, /Hủy đặt chỗ T06TEST4\? Vé được hoàn 90%, phí hủy 10%\./);
  assert.doesNotMatch(sapDi.text, /T06TEST2|T06TEST3/);
  assert.match((await phien.get(url + '?tab=da-di').expect(200)).text, /href="\/ve\/T06TEST3"/);

  const huyCuaNguoiKhac = await phien
    .post(url + '/huy')
    .type('form')
    .set(...BAT_BAO_MAT)
    .send({ maDatCho: 'T06TEST2', lyDo: 'Lý do thử', _csrf: layCsrf(sapDi.text) })
    .expect(303);
  assert.equal(huyCuaNguoiKhac.headers.location, url);
  await phien
    .post(url + '/huy')
    .type('form')
    .set(...BAT_BAO_MAT)
    .send({ maDatCho: 'T06TEST1', lyDo: 'Lý do thử', _csrf: layCsrf(sapDi.text) })
    .expect(303)
    .expect('Location', url + '?tab=da-huy');
  assert.match((await phien.get(url + '?tab=da-huy').expect(200)).text, /T06TEST1/);
  await phien
    .post(url + '/huy')
    .type('form')
    .set(...BAT_BAO_MAT)
    .send({ maDatCho: 'T06TEST4', lyDo: 'Lý do thử', _csrf: layCsrf(sapDi.text) })
    .expect(303)
    .expect('Location', url + '?tab=da-huy');
  const daHuy = await phien.get(url + '?tab=da-huy').expect(200);
  assert.match(daHuy.text, /Đã hủy đặt chỗ T06TEST4\. Tiền hoàn 252\.000/);
  const { rows } = await db.query(
    `SELECT trang_thai, so_tien_hoan FROM dat_cho WHERE ma_dat_cho IN ('T06TEST1', 'T06TEST2', 'T06TEST4')
     ORDER BY ma_dat_cho`,
  );
  assert.deepEqual(rows, [
    { trang_thai: 'cancelled', so_tien_hoan: 0 },
    { trang_thai: 'paid', so_tien_hoan: 0 },
    { trang_thai: 'cancelled', so_tien_hoan: 252000 },
  ]);
});

test('Q11: tìm người dùng, phân quyền và thu hồi phiên khi khóa rồi mở lại', async () => {
  const { id, email } = await taoTaiKhoan();
  const khach = taoPhien();
  await guiDangNhap(khach, { email, matKhau: MAT_KHAU_MAU }).expect(302);
  const quanTri = await dangNhap('quan_tri');
  const danhSach = await quanTri
    .get('/quan-tri/nguoi-dung')
    .query({ q: email, vaiTro: 'khach_hang' })
    .expect(200);
  assert.ok(danhSach.text.includes(email));
  assert.doesNotMatch(danhSach.text, /nhanvien@datvexe\.test/);
  const url = '/api/quan-tri/nguoi-dung/' + id;
  await khach
    .post(url + '/trang-thai')
    .send({ trangThai: 'khoa' })
    .expect(403);
  await quanTri
    .post(url + '/trang-thai')
    .send({ trangThai: 'khoa' })
    .expect(200);
  await quanTri
    .post(url + '/trang-thai')
    .send({ trangThai: 'hoat_dong' })
    .expect(200);
  await khach.get('/tai-khoan').expect(302);
  await quanTri
    .post(url + '/vai-tro')
    .send({ vaiTro: 'nhan_vien' })
    .expect(400);

  const {
    rows: [admin],
  } = await db.query('SELECT id FROM nguoi_dung WHERE email = $1', [TAI_KHOAN_MAU.quan_tri]);
  const chinhMinh = '/api/quan-tri/nguoi-dung/' + admin.id;
  await quanTri
    .post(chinhMinh + '/trang-thai')
    .send({ trangThai: 'khoa' })
    .expect(403);
  await quanTri
    .post(chinhMinh + '/vai-tro')
    .send({ vaiTro: 'khach_hang' })
    .expect(403);
});

test('Q11: tạo nhân viên gán bến và gửi link để tự đặt mật khẩu', async () => {
  const quanTri = await dangNhap('quan_tri');
  const {
    rows: [ben],
  } = await db.query('SELECT id FROM ben_xe ORDER BY id LIMIT 1');
  const duLieu = {
    hoTen: 'Nhân viên thử Q11',
    email: 'nhan-vien-moi@tai-khoan.test',
    soDienThoai: '0912345678',
    benXeId: ben.id,
  };
  await quanTri.get('/quan-tri/nguoi-dung/them').expect(200);
  await quanTri.post('/quan-tri/nguoi-dung/them').type('form').send(duLieu).expect(303);
  await quanTri.post('/quan-tri/nguoi-dung/them').type('form').send(duLieu).expect(409);
  const token = await tokenDatLaiTrongThu(duLieu.email);
  await api
    .post('/dat-lai-mat-khau/' + token)
    .type('form')
    .send(matKhauMoi)
    .expect(303);
  await guiDangNhap(taoPhien(), { email: duLieu.email, matKhau: matKhauMoi.matKhau })
    .expect(302)
    .expect('Location', '/nhan-vien');
  const {
    rows: [taiKhoan],
  } = await db.query(
    'SELECT vai_tro, ben_xe_id, da_xac_thuc_email FROM nguoi_dung WHERE email = $1',
    [duLieu.email],
  );
  assert.deepEqual(taiKhoan, { vai_tro: 'nhan_vien', ben_xe_id: ben.id, da_xac_thuc_email: true });
});
