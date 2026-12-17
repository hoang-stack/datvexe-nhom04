// Test khung dự án: route chung, trang lỗi, phân quyền theo nhóm đường dẫn, partial dùng chung.
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { api, db, taoPhien } = require('./tro-giup');
const { TRANG } = require('../backend/lib/danh-sach-trang');
const { canDangNhap, canVaiTro } = require('../backend/modules/tai-khoan/phan-quyen');

after(() => db.pool.end());

test('/suc-khoe kiểm tra được kết nối CSDL', async () => {
  const res = await api.get('/suc-khoe');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { trangThai: 'ok' });
});

test('đường dẫn không tồn tại hiện trang 404 tiếng Việt', async () => {
  const res = await api.get('/khong-co-trang-nay');
  assert.equal(res.status, 404);
  assert.match(res.headers['content-type'], /html/);
  assert.match(res.text, /Không tìm thấy trang/);
});

test('đường dẫn /api không tồn tại trả JSON 404', async () => {
  const res = await api.get('/api/khong-co');
  assert.equal(res.status, 404);
  assert.equal(res.body.loi.ma, 'KHONG_TIM_THAY');
});

test('mọi trang không cần đăng nhập đều mở được, không lỗi 500', async () => {
  for (const trang of TRANG.filter((t) => !t.vaiTro)) {
    const res = await api.get(trang.lienKet);
    // 501 = trang còn khung "chưa làm"; làm xong thì thành 200 (hoặc 404 nếu id mẫu không có)
    assert.ok(
      res.status < 500 || res.status === 501,
      `${trang.ma} ${trang.lienKet} trả ${res.status}`,
    );
  }
});

test('trang chưa làm ghi rõ mã trang và người phụ trách', async () => {
  const res = await api.get('/dat-ve/1/chon-ghe');
  if (res.status !== 501) return; // Thịnh đã làm trang này
  assert.match(res.text, /K04 Chọn ghế/);
  assert.match(res.text, /Thịnh/);
});

test('trang cần đăng nhập chuyển về /dang-nhap kèm đường dẫn quay lại', async () => {
  for (const trang of TRANG.filter((t) => t.vaiTro)) {
    const res = await api.get(trang.lienKet);
    assert.equal(res.status, 302, `${trang.ma} ${trang.lienKet}`);
    assert.equal(res.headers.location, `/dang-nhap?tiep=${encodeURIComponent(trang.lienKet)}`);
  }
});

test('yêu cầu AJAX vào trang quản trị khi chưa đăng nhập trả 401 JSON', async () => {
  const res = await api.get('/quan-tri/xe').set('Accept', 'application/json');
  assert.equal(res.status, 401);
  assert.equal(res.body.loi.ma, 'CHUA_DANG_NHAP');
});

test('canVaiTro: sai vai trò bị chặn 403, đúng vai trò thì cho qua', () => {
  const [, kiemVaiTro] = canVaiTro('quan_tri', 'nhan_vien');
  const yeuCau = (vaiTro) => ({ session: { nguoiDung: { id: 1, vaiTro } } });

  assert.throws(() => kiemVaiTro(yeuCau('khach_hang'), {}, () => {}), {
    status: 403,
    ma: 'KHONG_CO_QUYEN',
  });

  let choQua = 0;
  kiemVaiTro(yeuCau('nhan_vien'), {}, () => (choQua += 1));
  kiemVaiTro(yeuCau('quan_tri'), {}, () => (choQua += 1));
  canDangNhap(yeuCau('khach_hang'), {}, () => (choQua += 1));
  assert.equal(choQua, 3);
});

test('file tĩnh: Bootstrap, Bootstrap Icons, Chart.js, JS chung', async () => {
  for (const duongDan of [
    '/vendor/bootstrap/css/bootstrap.min.css',
    '/vendor/bootstrap/js/bootstrap.bundle.min.js',
    '/vendor/bootstrap-icons/bootstrap-icons.min.css',
    '/vendor/chart.js/chart.umd.min.js',
    '/js/chung.js',
    '/css/ung-dung.css',
  ]) {
    const res = await api.get(duongDan);
    assert.equal(res.status, 200, duongDan);
  }
});

test('trang tĩnh dùng layout Tailwind, không nạp Bootstrap', async () => {
  const res = await api.get('/gioi-thieu');
  assert.match(res.text, /\/css\/tinh\.css/);
  assert.doesNotMatch(res.text, /bootstrap\.min\.css/);
});

test('/so-do-trang liệt kê đủ các trang', async () => {
  const res = await api.get('/so-do-trang');
  assert.equal(res.status, 200);
  for (const trang of TRANG) assert.ok(res.text.includes(trang.duongDan), trang.duongDan);
});

test('partial bảng: tìm không dấu, bộ lọc và phân trang', async () => {
  let res = await api.get('/mau-giao-dien').query({ q: 'da lat' });
  assert.equal(res.status, 200);
  assert.match(res.text, /Liên tỉnh Đà Lạt/);
  assert.doesNotMatch(res.text, /Giáp Bát/);
  assert.match(res.text, /name="tinh"/); // bộ lọc khai báo bằng inline partial

  res = await api.get('/mau-giao-dien').query({ trang: 2 });
  assert.match(res.text, /trang 2\/3/);
  // Handlebars mã hóa "=" thành "&#x3D;" trong thuộc tính; trình duyệt vẫn đọc đúng
  assert.match(res.text, /href="\/mau-giao-dien\?trang(=|&#x3D;)3"/);
});

test('partial form: sai thì hiện lỗi dưới từng ô và giữ dữ liệu, đúng thì có thông báo flash một lần', async () => {
  const phien = taoPhien();

  let res = await phien
    .post('/mau-giao-dien')
    .type('form')
    .send({ ten: 'A', tinhThanh: '', soDienThoai: '123' });
  assert.equal(res.status, 400);
  assert.match(res.text, /Tên bến phải có ít nhất 2 ký tự/);
  assert.match(res.text, /Vui lòng chọn tỉnh\/thành/);
  assert.match(res.text, /Số điện thoại gồm 10 số và bắt đầu bằng 0/);
  assert.match(res.text, /name="soDienThoai"\s+value="123"/);

  res = await phien
    .post('/mau-giao-dien')
    .type('form')
    .send({ ten: 'Bến xe Thử', tinhThanh: 'Hà Nội', soDienThoai: '0912345678' });
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, '/mau-giao-dien');

  res = await phien.get('/mau-giao-dien');
  assert.match(res.text, /Dữ liệu hợp lệ: Bến xe Thử/);
  res = await phien.get('/mau-giao-dien');
  assert.doesNotMatch(res.text, /Dữ liệu hợp lệ/);
});
