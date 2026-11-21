// Test module danh-muc (Phúc): Q02 Bến xe, hàm dùng chung laySoDoGheCuaXe, layDanhSachDiemDung.
// Chạy trên CSDL test đã có dữ liệu mẫu (database/seeds/100_danh-muc_du-lieu-mau.sql).
const crypto = require('node:crypto');
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { api, db } = require('./tro-giup');
const cauHinh = require('../src/cau-hinh');
const { laySoDoGheCuaXe, layDanhSachDiemDung } = require('../src/modules/danh-muc/dung-chung');

after(() => db.pool.end());

/**
 * Tạo sẵn phiên quản trị trong bảng `phien` rồi trả cookie đã ký, vì trang đăng nhập (T03, Hoàng)
 * chưa có. Có T03 rồi thì đổi sang đăng nhập bằng tài khoản mẫu.
 */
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

const idBen = async (ten) =>
  (await db.query('SELECT id FROM ben_xe WHERE ten = $1', [ten])).rows[0]?.id;

test('Q02: chưa đăng nhập thì chuyển về trang đăng nhập', async () => {
  const res = await api.get('/quan-tri/ben-xe');
  assert.equal(res.status, 302);
  assert.match(res.headers.location, /^\/dang-nhap/);
});

test('Q02: danh sách bến, tìm không dấu và lọc theo tỉnh', async () => {
  const cookie = await cookieQuanTri();

  let res = await api.get('/quan-tri/ben-xe').set('Cookie', cookie);
  assert.equal(res.status, 200);
  assert.match(res.text, /Bến xe Miền Đông mới/);
  assert.match(res.text, /Bến xe Giáp Bát/);

  res = await api.get('/quan-tri/ben-xe').query({ q: 'da lat' }).set('Cookie', cookie);
  assert.match(res.text, /Bến xe Liên tỉnh Đà Lạt/);
  assert.doesNotMatch(res.text, /Bến xe Giáp Bát/);

  res = await api.get('/quan-tri/ben-xe').query({ tinh: 'Hà Nội' }).set('Cookie', cookie);
  assert.match(res.text, /Bến xe Mỹ Đình/);
  assert.doesNotMatch(res.text, /Bến xe Miền Tây/);
});

test('Q02: thêm bến sai thì báo lỗi dưới từng ô và giữ dữ liệu đã nhập', async () => {
  const cookie = await cookieQuanTri();
  const res = await api
    .post('/quan-tri/ben-xe')
    .set('Cookie', cookie)
    .type('form')
    .send({ ten: 'A', tinhThanh: '', diaChi: 'Số 1 Đường Thử', soDienThoai: '123' });
  assert.equal(res.status, 400);
  assert.match(res.text, /Tên bến phải có ít nhất 2 ký tự/);
  assert.match(res.text, /Vui lòng nhập tỉnh\/thành/);
  assert.match(res.text, /Số điện thoại gồm 10 số và bắt đầu bằng 0/);
  assert.match(res.text, /value="Số 1 Đường Thử"/);
});

test('Q02: thêm bến tạo luôn điểm đón/trả cùng tên; trùng tên trong tỉnh thì báo lỗi', async () => {
  const cookie = await cookieQuanTri();
  const benMoi = {
    ten: 'Bến xe Thử Nghiệm',
    tinhThanh: 'Bình Định',
    diaChi: 'Số 1 Đường Thử, TP. Quy Nhơn',
    soDienThoai: '',
  };

  let res = await api.post('/quan-tri/ben-xe').set('Cookie', cookie).type('form').send(benMoi);
  assert.equal(res.status, 302);
  assert.equal(res.headers.location, '/quan-tri/ben-xe');

  const id = await idBen(benMoi.ten);
  assert.ok(id, 'bến mới phải có trong CSDL');
  const { rows } = await db.query('SELECT ten, so_dien_thoai FROM ben_xe WHERE id = $1', [id]);
  assert.equal(rows[0].so_dien_thoai, null); // bỏ trống thì lưu NULL
  const diem = await db.query('SELECT ten FROM diem_don_tra WHERE ben_xe_id = $1', [id]);
  assert.deepEqual(
    diem.rows.map((d) => d.ten),
    [benMoi.ten],
  );

  // Thông báo flash hiện ở trang danh sách
  res = await api.get('/quan-tri/ben-xe').set('Cookie', cookie);
  assert.match(res.text, /Đã thêm Bến xe Thử Nghiệm/);

  res = await api.post('/quan-tri/ben-xe').set('Cookie', cookie).type('form').send(benMoi);
  assert.equal(res.status, 409);
  assert.match(res.text, /Tỉnh\/thành này đã có bến cùng tên/);
});

test('Q02: sửa bến', async () => {
  const cookie = await cookieQuanTri();
  const id = await idBen('Bến xe Thử Nghiệm');

  let res = await api.get(`/quan-tri/ben-xe/${id}/sua`).set('Cookie', cookie);
  assert.equal(res.status, 200);
  assert.match(res.text, /value="Bến xe Thử Nghiệm"/);

  res = await api.post(`/quan-tri/ben-xe/${id}`).set('Cookie', cookie).type('form').send({
    ten: 'Bến xe Thử Nghiệm Mới',
    tinhThanh: 'Bình Định',
    diaChi: 'Số 2 Đường Thử, TP. Quy Nhơn',
    soDienThoai: '0256000001',
  });
  assert.equal(res.status, 302);
  const { rows } = await db.query('SELECT ten, so_dien_thoai FROM ben_xe WHERE id = $1', [id]);
  assert.deepEqual(rows[0], { ten: 'Bến xe Thử Nghiệm Mới', so_dien_thoai: '0256000001' });

  res = await api.get('/quan-tri/ben-xe/999999/sua').set('Cookie', cookie);
  assert.equal(res.status, 404);
  res = await api.get('/quan-tri/ben-xe/abc/sua').set('Cookie', cookie);
  assert.equal(res.status, 404);
});

test('Q02: bến đang có tuyến thì không xóa được; bến chưa dùng thì xóa cả điểm đón/trả', async () => {
  const cookie = await cookieQuanTri();

  const idMienDong = await idBen('Bến xe Miền Đông mới');
  let res = await api.post(`/quan-tri/ben-xe/${idMienDong}/xoa`).set('Cookie', cookie);
  assert.equal(res.status, 302);
  assert.ok(await idBen('Bến xe Miền Đông mới'), 'bến đang có tuyến phải còn');
  res = await api.get('/quan-tri/ben-xe').set('Cookie', cookie);
  assert.match(res.text, /không xóa được/);

  const id = await idBen('Bến xe Thử Nghiệm Mới');
  res = await api.post(`/quan-tri/ben-xe/${id}/xoa`).set('Cookie', cookie);
  assert.equal(res.status, 302);
  assert.equal(await idBen('Bến xe Thử Nghiệm Mới'), undefined);
  const diem = await db.query('SELECT count(*) AS n FROM diem_don_tra WHERE ben_xe_id = $1', [id]);
  assert.equal(diem.rows[0].n, 0);
});

test('laySoDoGheCuaXe: trả đủ vị trí ghế đúng định dạng, xe không có thì null', async () => {
  const {
    rows: [xe],
  } = await db.query("SELECT id FROM xe WHERE bien_so = '51B-000.01'");
  const soDo = await laySoDoGheCuaXe(xe.id);
  assert.equal(soDo.ten, 'Giường nằm 36 chỗ');
  assert.equal(soDo.soTang, 2);
  assert.equal(soDo.tongGhe, 36);
  assert.equal(soDo.viTri.length, 36);
  assert.deepEqual(soDo.viTri[0], {
    maGhe: 'A01',
    tang: 1,
    hang: 1,
    cot: 1,
    loaiGhe: 'giuong_nam',
  });
  assert.equal(soDo.viTri.at(-1).maGhe, 'B18');

  assert.equal(await laySoDoGheCuaXe(999999), null);
  assert.equal(await laySoDoGheCuaXe(undefined), null);
});

test('layDanhSachDiemDung: điểm dừng theo thứ tự, tuyến không có thì mảng rỗng', async () => {
  const {
    rows: [tuyen],
  } = await db.query("SELECT id FROM tuyen WHERE ma_tuyen = 'SG-DL'");
  const ds = await layDanhSachDiemDung(tuyen.id);
  assert.deepEqual(
    ds.map((d) => [d.thuTu, d.ten, d.phutTuLucDi, d.loai]),
    [
      [1, 'Bến xe Miền Đông mới', 0, 'don'],
      [2, 'Ngã tư Dầu Giây', 90, 'ca_hai'],
      [3, 'Trạm dừng Bảo Lộc', 270, 'ca_hai'],
      [4, 'Bến xe Liên tỉnh Đà Lạt', 420, 'tra'],
    ],
  );
  assert.deepEqual(Object.keys(ds[0]).sort(), [
    'diaChi',
    'diemId',
    'loai',
    'phutTuLucDi',
    'ten',
    'thuTu',
    'tinhThanh',
  ]);
  assert.deepEqual(await layDanhSachDiemDung(999999), []);
});

test('Q02 điểm đón/trả: chưa đăng nhập thì API trả 401', async () => {
  const res = await api.post('/api/quan-tri/diem-don-tra').send({ ten: 'Điểm thử' });
  assert.equal(res.status, 401);
  assert.equal(res.body.loi.ma, 'CHUA_DANG_NHAP');
});

test('Q02 điểm đón/trả: thêm cho bến (lấy tỉnh, địa chỉ của bến), điểm dọc đường phải có tỉnh', async () => {
  const cookie = await cookieQuanTri();
  const idMyDinh = await idBen('Bến xe Mỹ Đình');

  let res = await api
    .post('/api/quan-tri/diem-don-tra')
    .set('Cookie', cookie)
    .send({ benXeId: idMyDinh, ten: 'Cổng phụ Mỹ Đình', loai: 'don' });
  assert.equal(res.status, 201);
  assert.equal(res.body.diem.tinhThanh, 'Hà Nội');
  assert.equal(res.body.diem.diaChi, 'Đường Phạm Hùng, quận Nam Từ Liêm');
  assert.equal(res.body.diem.loai, 'don');
  assert.equal(res.body.diem.soTuyen, 0);

  res = await api
    .post('/api/quan-tri/diem-don-tra')
    .set('Cookie', cookie)
    .send({ ten: 'Ngã ba thử', loai: 'xyz' });
  assert.equal(res.status, 400);
  assert.ok(res.body.loi.truong.loai);

  res = await api
    .post('/api/quan-tri/diem-don-tra')
    .set('Cookie', cookie)
    .send({ ten: 'Ngã ba thử' });
  assert.equal(res.status, 400);
  assert.equal(res.body.loi.truong.tinhThanh, 'Vui lòng nhập tỉnh/thành');

  res = await api.get(`/quan-tri/ben-xe/${idMyDinh}/sua`).set('Cookie', cookie);
  assert.match(res.text, /Cổng phụ Mỹ Đình/);
  assert.match(res.text, /\/js\/diem-don-tra\.js/);
});

test('Q02 điểm đón/trả: điểm đang nằm trong tuyến không xóa được, điểm chưa dùng thì xóa', async () => {
  const cookie = await cookieQuanTri();
  const idDiem = async (ten) =>
    (await db.query('SELECT id FROM diem_don_tra WHERE ten = $1', [ten])).rows[0]?.id;

  let res = await api
    .post(`/api/quan-tri/diem-don-tra/${await idDiem('Ngã tư Dầu Giây')}/xoa`)
    .set('Cookie', cookie);
  assert.equal(res.status, 409);
  assert.equal(res.body.loi.thongBao, 'Điểm đón/trả đang nằm trong một tuyến, không xóa được');

  res = await api.get('/quan-tri/ben-xe').set('Cookie', cookie);
  assert.match(res.text, /Điểm dọc đường/);
  assert.match(res.text, /Ngã tư Dầu Giây/);

  const id = await idDiem('Cổng phụ Mỹ Đình');
  res = await api.post(`/api/quan-tri/diem-don-tra/${id}/xoa`).set('Cookie', cookie);
  assert.equal(res.status, 200);
  assert.equal(await idDiem('Cổng phụ Mỹ Đình'), undefined);

  res = await api.post(`/api/quan-tri/diem-don-tra/${id}/xoa`).set('Cookie', cookie);
  assert.equal(res.status, 404);
});
