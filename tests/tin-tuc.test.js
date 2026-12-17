// Test Q08 Tin tức (quản trị) và K09 Tin tức (khách), module noi-dung (Phúc).
const fs = require('node:fs');
const path = require('node:path');
const { test, after, before } = require('node:test');
const assert = require('node:assert/strict');
const { api, db, dangNhap } = require('./tro-giup');
const { locHtml, chuTrongHtml } = require('../backend/modules/noi-dung/loc-html');
const { layTinMoi } = require('../backend/modules/noi-dung/dung-chung');

const UPLOADS = path.join(__dirname, '..', 'uploads');
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const coFile = (ten) => fs.existsSync(path.join(UPLOADS, ten));
const soFile = () => fs.readdirSync(UPLOADS).length;

let phien;
before(async () => {
  phien = await dangNhap('quan_tri');
});
after(async () => {
  const { rows } = await db.query('DELETE FROM tin_tuc WHERE tieu_de LIKE $1 RETURNING anh', [
    'Thử %',
  ]);
  for (const { anh } of rows) if (anh) fs.rmSync(path.join(UPLOADS, anh), { force: true });
  await db.pool.end();
});

const tinTheoTieuDe = async (tieuDe) =>
  (await db.query('SELECT * FROM tin_tuc WHERE tieu_de = $1', [tieuDe])).rows[0];

/** Gửi form tin (multipart như trình duyệt), ảnh để sau cùng */
function guiTin(duongDan, duLieu, anh) {
  const yeuCau = phien.post(duongDan);
  const day = {
    tieuDe: 'Thử tin mới',
    tomTat: 'Tóm tắt thử',
    noiDung: '<p>Nội dung thử</p>',
    trangThai: 'nhap',
    ...duLieu,
  };
  for (const [ten, giaTri] of Object.entries(day)) yeuCau.field(ten, giaTri);
  if (anh) yeuCau.attach('anh', anh.noiDung, { filename: anh.ten, contentType: anh.loai });
  return yeuCau;
}

test('locHtml: giữ định dạng cho phép, bỏ script, iframe, sự kiện, style và link javascript:', () => {
  assert.equal(
    locHtml('<h1>A</h1><p style="color:red" onclick="x()">B <b>đậm</b> <i>nghiêng</i></p>'),
    '<h2>A</h2><p>B <strong>đậm</strong> <em>nghiêng</em></p>',
  );
  assert.equal(locHtml('<script>alert(1)</script><p>x</p>'), '<p>x</p>');
  assert.equal(locHtml('<iframe src="https://a.vn"></iframe><img src=x onerror=alert(1)>'), '');
  assert.equal(locHtml('<a href="javascript:alert(1)">x</a>'), '<a>x</a>');
  assert.equal(locHtml('<a href="//a.vn">x</a>'), '<a>x</a>');
  assert.equal(locHtml('<a href="/tim-chuyen">x</a>'), '<a href="/tim-chuyen">x</a>');
  assert.match(locHtml('<a href="https://a.vn">x</a>'), /rel="noopener noreferrer"/);
  assert.equal(chuTrongHtml('<p><br></p><p>&nbsp;</p>'), '');
});

test('Q08: chưa đăng nhập thì chuyển về đăng nhập, khách hàng bị 403', async () => {
  assert.equal((await api.get('/quan-tri/tin-tuc')).status, 302);
  const khach = await dangNhap('khach_hang');
  assert.equal((await khach.get('/quan-tri/tin-tuc')).status, 403);
  const gui = await khach.post('/quan-tri/tin-tuc').field('tieuDe', 'Thử khách viết tin');
  assert.equal(gui.status, 403);
});

test('Q08: danh sách tìm không dấu, lọc trạng thái', async () => {
  let res = await phien.get('/quan-tri/tin-tuc?q=ve+tet');
  assert.match(res.text, /Mở bán vé Tết 2027/);
  assert.doesNotMatch(res.text, /Hướng dẫn đặt vé trực tuyến/);
  res = await phien.get('/quan-tri/tin-tuc?trangThai=nhap');
  assert.match(res.text, /Lịch nghỉ lễ của văn phòng/);
  assert.doesNotMatch(res.text, /Mở bán vé Tết 2027/);
});

test('Q08: lưu nháp, nội dung được lọc; nháp không hiện ở K09, mở bằng đường dẫn báo 404 (QT19)', async () => {
  const res = await guiTin('/quan-tri/tin-tuc', {
    tieuDe: 'Thử tin nháp Đà Lạt',
    noiDung: '<p>Chào</p><script>alert(1)</script>',
  });
  assert.equal(res.status, 302);
  const tin = await tinTheoTieuDe('Thử tin nháp Đà Lạt');
  assert.equal(tin.slug, 'thu-tin-nhap-da-lat');
  assert.equal(tin.noi_dung, '<p>Chào</p>');
  assert.equal(tin.trang_thai, 'nhap');
  assert.equal(tin.ngay_dang, null);
  assert.equal((await api.get('/tin-tuc/thu-tin-nhap-da-lat')).status, 404);
  assert.doesNotMatch((await api.get('/tin-tuc')).text, /Thử tin nháp Đà Lạt/);
});

test('Q08: thiếu trường trạng thái thì coi là nháp, không đăng nhầm', async () => {
  await guiTin('/quan-tri/tin-tuc', { tieuDe: 'Thử không chọn nút', trangThai: 'nhap' });
  const res = await phien
    .post('/quan-tri/tin-tuc')
    .field('tieuDe', 'Thử bấm Enter')
    .field('tomTat', 'x')
    .field('noiDung', '<p>x</p>');
  assert.equal(res.status, 302);
  assert.equal((await tinTheoTieuDe('Thử bấm Enter')).trang_thai, 'nhap');
});

test('Q08: đăng tin có ảnh thì hiện ở K09 và trang chủ; sửa tin đang đăng giữ đường dẫn và ngày đăng', async () => {
  let res = await guiTin(
    '/quan-tri/tin-tuc',
    { tieuDe: 'Thử tin có ảnh', trangThai: 'da_dang', noiDung: '<p>Có <strong>ảnh</strong></p>' },
    { noiDung: PNG, ten: 'a.png', loai: 'image/png' },
  );
  assert.equal(res.status, 302);
  const tin = await tinTheoTieuDe('Thử tin có ảnh');
  assert.match(tin.anh, /^[0-9a-f-]{36}\.png$/, 'CSDL chỉ lưu tên file');
  assert.ok(coFile(tin.anh));

  res = await api.get('/tin-tuc/thu-tin-co-anh');
  assert.equal(res.status, 200);
  assert.match(res.text, /Có <strong>ảnh<\/strong>/);
  assert.ok(res.text.includes(`/uploads/${tin.anh}`));
  assert.equal((await layTinMoi(1))[0].anh, `/uploads/${tin.anh}`, 'K01 dùng thẳng làm src');

  // Đổi tiêu đề, thay ảnh: giữ đường dẫn và ngày đăng, xóa file ảnh cũ
  res = await guiTin(
    `/quan-tri/tin-tuc/${tin.id}`,
    { tieuDe: 'Thử tin đã đổi tên', trangThai: 'da_dang' },
    { noiDung: PNG, ten: 'b.png', loai: 'image/png' },
  );
  assert.equal(res.status, 302);
  const sau = await tinTheoTieuDe('Thử tin đã đổi tên');
  assert.equal(sau.slug, 'thu-tin-co-anh');
  assert.equal(sau.ngay_dang.getTime(), tin.ngay_dang.getTime());
  assert.notEqual(sau.anh, tin.anh);
  assert.ok(coFile(sau.anh) && !coFile(tin.anh));

  // Sửa không chọn ảnh thì giữ ảnh; tích "Bỏ ảnh" thì xóa
  await guiTin(`/quan-tri/tin-tuc/${tin.id}`, {
    tieuDe: 'Thử tin đã đổi tên',
    trangThai: 'da_dang',
  });
  assert.equal((await tinTheoTieuDe('Thử tin đã đổi tên')).anh, sau.anh);
  await guiTin(`/quan-tri/tin-tuc/${tin.id}`, {
    tieuDe: 'Thử tin đã đổi tên',
    trangThai: 'nhap',
    boAnh: '1',
  });
  const cuoi = await tinTheoTieuDe('Thử tin đã đổi tên');
  assert.equal(cuoi.anh, null);
  assert.equal(cuoi.ngay_dang, null, 'gỡ xuống nháp thì bỏ ngày đăng');
  assert.ok(!coFile(sau.anh));
});

test('Q08: để trống báo lỗi từng ô, giữ chữ đã nhập, không để lại file ảnh thừa', async () => {
  const truoc = soFile();
  const res = await guiTin(
    '/quan-tri/tin-tuc',
    { tieuDe: 'abc', tomTat: 'Giữ lại câu này', noiDung: '<p><br></p>' },
    { noiDung: PNG, ten: 'a.png', loai: 'image/png' },
  );
  assert.equal(res.status, 400);
  assert.match(res.text, /Tiêu đề phải có ít nhất 5 ký tự/);
  assert.match(res.text, /Vui lòng nhập nội dung/);
  assert.match(res.text, /Giữ lại câu này/);
  assert.equal(soFile(), truoc);
});

test('Q08: ảnh sai loại, ảnh giả và ảnh quá 2 MB báo lỗi cạnh ô ảnh, giữ chữ đã nhập', async () => {
  const truoc = soFile();
  const cac = [
    [{ noiDung: Buffer.from('%PDF-1.4'), ten: 'a.pdf', loai: 'application/pdf' }, /Chỉ nhận ảnh/],
    [{ noiDung: Buffer.from('<html>'), ten: 'a.png', loai: 'image/png' }, /Chỉ nhận ảnh/],
    [
      { noiDung: Buffer.alloc(2 * 1024 * 1024 + 1, 1), ten: 'a.jpg', loai: 'image/jpeg' },
      /Ảnh tối đa 2 MB/,
    ],
  ];
  for (const [anh, loi] of cac) {
    const res = await guiTin('/quan-tri/tin-tuc', { tieuDe: 'Thử ảnh sai' }, anh);
    assert.equal(res.status, 400, anh.ten);
    assert.match(res.text, loi);
    assert.match(res.text, /Thử ảnh sai/);
  }
  assert.equal(await tinTheoTieuDe('Thử ảnh sai'), undefined);
  assert.equal(soFile(), truoc);
});

test('Q08: tiêu đề trùng đường dẫn với tin khác thì báo dưới ô tiêu đề (QT17), bỏ ảnh vừa tải', async () => {
  const truoc = soFile();
  const res = await guiTin(
    '/quan-tri/tin-tuc',
    { tieuDe: 'Mở bán vé tết 2027!' },
    { noiDung: PNG, ten: 'a.png', loai: 'image/png' },
  );
  assert.equal(res.status, 409);
  assert.match(res.text, /Đường dẫn này đã có, vui lòng đổi tiêu đề/);
  assert.equal(soFile(), truoc);
});

test('Q08: xóa tin thì xóa luôn file ảnh; id không có báo 404', async () => {
  await guiTin(
    '/quan-tri/tin-tuc',
    { tieuDe: 'Thử tin sẽ xóa' },
    { noiDung: PNG, ten: 'a.png', loai: 'image/png' },
  );
  const tin = await tinTheoTieuDe('Thử tin sẽ xóa');
  assert.equal((await phien.post(`/quan-tri/tin-tuc/${tin.id}/xoa`)).status, 302);
  assert.equal(await tinTheoTieuDe('Thử tin sẽ xóa'), undefined);
  assert.ok(!coFile(tin.anh));
  assert.equal((await phien.post('/quan-tri/tin-tuc/999999/xoa')).status, 404);
  assert.equal((await phien.get('/quan-tri/tin-tuc/abc/sua')).status, 404);
  assert.equal((await guiTin('/quan-tri/tin-tuc/999999', {})).status, 404);
});

test('K09: trang đầu 6 tin mới nhất, Xem thêm (AJAX) trả các tin còn lại, không lặp', async () => {
  const demThe = (html) => [...html.matchAll(/href="\/tin-tuc\/([a-z0-9-]+)"/g)].map((m) => m[1]);
  const trang1 = await api.get('/tin-tuc');
  const ds1 = demThe(trang1.text);
  assert.equal(ds1.length, 6);
  assert.match(trang1.text, /data-xem-them="2"/);

  const trang2 = await api.get('/api/tin-tuc?trang=2');
  assert.equal(trang2.status, 200);
  const ds2 = demThe(trang2.body.html);
  assert.ok(ds2.length >= 1);
  assert.ok(!ds2.some((s) => ds1.includes(s)));
  assert.doesNotMatch(trang2.body.html, /<html/);

  assert.deepEqual((await api.get('/api/tin-tuc?trang=999')).body, { html: '', trangSau: null });
  assert.equal((await api.get('/api/tin-tuc?trang=abc')).status, 400);
  assert.equal((await api.get('/tin-tuc?trang=2')).status, 200, 'tắt JavaScript vẫn xem được');
});

test('K09: chi tiết tin, đường dẫn không có thì 404', async () => {
  const res = await api.get('/tin-tuc/huong-dan-dat-ve-truc-tuyen');
  assert.equal(res.status, 200);
  assert.match(res.text, /<li>Tìm chuyến<\/li>/);
  assert.match(res.text, /Tin khác/);
  assert.equal((await api.get('/tin-tuc/khong-co')).status, 404);
});
