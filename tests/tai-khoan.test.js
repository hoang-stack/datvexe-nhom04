// Test module tai-khoan (Hoàng): T03 đăng nhập/đăng xuất, kiểm tra phiên mỗi yêu cầu, CSRF, helmet,
// giới hạn số lần gọi. Chạy trên CSDL test có 4 tài khoản mẫu (database/seeds/200_tai-khoan_du-lieu-mau.js).
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { api, db, taoPhien, dangNhap, TAI_KHOAN_MAU, MAT_KHAU_MAU } = require('./tro-giup');
const { doiLoiCsdl } = require('../src/lib/loi-csdl');
const { duongDanNoiBo } = require('../src/modules/tai-khoan/xu-ly');

after(() => db.pool.end());

// Bật CSRF và giới hạn số lần gọi cho một yêu cầu khi test (xem src/modules/tai-khoan/bao-mat.js)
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
  assert.equal((await phien.get('/tai-khoan')).status, 501); // T05 còn khung "chưa làm"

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

// Đặt cuối file: bộ đếm giới hạn dùng chung cả tiến trình test
test('Giới hạn số lần gọi: gửi form đăng nhập quá 10 lần trong 15 phút thì báo 429', async () => {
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
});
