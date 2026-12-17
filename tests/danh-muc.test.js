// Test module danh-muc (Phúc): Q02–Q05 và các hàm dùng chung trong danh-muc/dung-chung.js.
// Chạy trên CSDL test đã có dữ liệu mẫu (database/seeds/100_danh-muc_du-lieu-mau.sql).
const crypto = require('node:crypto');
const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { api, db } = require('./tro-giup');
const cauHinh = require('../backend/cau-hinh');
const {
  laySoDoGheCuaXe,
  layDanhSachDiemDung,
  layXeHoatDong,
  layTuyenHoatDong,
  layTuyenTheoId,
  layXeTheoId,
  layDiemTheoIds,
  timDiaDiem,
} = require('../backend/modules/danh-muc/dung-chung');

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

// ---------- Q03 Tuyến ----------

const idTuyen = async (ma) =>
  (await db.query('SELECT id FROM tuyen WHERE ma_tuyen = $1', [ma])).rows[0]?.id;

test('Q03: danh sách tuyến, tìm không dấu theo tên bến, lọc trạng thái', async () => {
  const cookie = await cookieQuanTri();
  let res = await api.get('/quan-tri/tuyen').set('Cookie', cookie);
  assert.equal(res.status, 200);
  assert.match(res.text, /SG-DL/);
  assert.match(res.text, /7 giờ/);
  assert.match(res.text, /300\.000/);

  res = await api.get('/quan-tri/tuyen').query({ q: 'can tho' }).set('Cookie', cookie);
  assert.match(res.text, /SG-CT/);
  assert.doesNotMatch(res.text, /HN-DN/);

  res = await api.get('/quan-tri/tuyen').query({ trangThai: 'ngung' }).set('Cookie', cookie);
  assert.match(res.text, /Không tìm thấy tuyến nào/);
});

test('Q03: thêm tuyến kiểm tra dữ liệu, tự tạo điểm dừng đầu và cuối', async () => {
  const cookie = await cookieQuanTri();
  const idMienTay = await idBen('Bến xe Miền Tây');
  const idVungTau = await idBen('Bến xe Vũng Tàu');

  let res = await api.post('/quan-tri/tuyen').set('Cookie', cookie).type('form').send({
    maTuyen: 'mt vt',
    benDiId: idMienTay,
    benDenId: idMienTay,
    quangDuongKm: '0',
    thoiGianDuKienPhut: '150',
    giaCoBan: '500',
  });
  assert.equal(res.status, 400);
  assert.match(res.text, /Mã tuyến 2 đến 20 ký tự/);
  assert.match(res.text, /Bến đi và bến đến phải khác nhau/);
  assert.match(res.text, /Quãng đường phải từ 1 trở lên/);
  assert.match(res.text, /Giá cơ bản phải từ 1\.000 trở lên/);

  const tuyenMoi = {
    maTuyen: 'mt-vt',
    benDiId: idMienTay,
    benDenId: idVungTau,
    quangDuongKm: '110',
    thoiGianDuKienPhut: '150',
    giaCoBan: '150000',
  };
  res = await api.post('/quan-tri/tuyen').set('Cookie', cookie).type('form').send(tuyenMoi);
  assert.equal(res.status, 302);
  const id = await idTuyen('MT-VT'); // mã tự viết hoa
  assert.ok(id);
  const ds = await layDanhSachDiemDung(id);
  assert.deepEqual(
    ds.map((d) => [d.ten, d.phutTuLucDi, d.loai]),
    [
      ['Bến xe Miền Tây', 0, 'don'],
      ['Bến xe Vũng Tàu', 150, 'tra'],
    ],
  );

  res = await api.post('/quan-tri/tuyen').set('Cookie', cookie).type('form').send(tuyenMoi);
  assert.equal(res.status, 409);
  assert.match(res.text, /Mã tuyến này đã có/);
});

test('Q03: lưu thứ tự điểm dừng bằng AJAX, sai quy tắc thì báo lỗi và không đổi gì', async () => {
  const cookie = await cookieQuanTri();
  const id = await idTuyen('MT-VT');
  const diem = async (ten) =>
    (await db.query('SELECT id FROM diem_don_tra WHERE ten = $1', [ten])).rows[0].id;
  const mienTay = await diem('Bến xe Miền Tây');
  const trungLuong = await diem('Ngã ba Trung Lương');
  const vungTau = await diem('Bến xe Vũng Tàu');
  const luu = (diemDung) =>
    api.post(`/api/quan-tri/tuyen/${id}/diem-dung`).set('Cookie', cookie).send({ diemDung });

  let res = await luu([
    { diemId: mienTay, phutTuLucDi: 0, loai: 'don' },
    { diemId: trungLuong, phutTuLucDi: 200, loai: 'ca_hai' },
    { diemId: vungTau, phutTuLucDi: 150, loai: 'tra' },
  ]);
  assert.equal(res.status, 400);
  assert.match(res.body.loi.thongBao, /tăng dần/);

  res = await luu([
    { diemId: mienTay, phutTuLucDi: 0, loai: 'don' },
    { diemId: mienTay, phutTuLucDi: 60, loai: 'tra' },
  ]);
  assert.equal(res.body.loi.thongBao, 'Một điểm chỉ được dừng một lần trong tuyến');

  res = await luu([{ diemId: mienTay, phutTuLucDi: 0, loai: 'don' }]);
  assert.match(res.body.loi.thongBao, /ít nhất 2 điểm/);
  assert.equal((await layDanhSachDiemDung(id)).length, 2, 'lưu sai thì không đổi gì');

  res = await luu([
    { diemId: mienTay, phutTuLucDi: 0, loai: 'don' },
    { diemId: trungLuong, phutTuLucDi: 60, loai: 'ca_hai' },
    { diemId: vungTau, phutTuLucDi: 150, loai: 'tra' },
  ]);
  assert.equal(res.status, 200);
  assert.deepEqual(
    res.body.diemDung.map((d) => [d.thuTu, d.ten]),
    [
      [1, 'Bến xe Miền Tây'],
      [2, 'Ngã ba Trung Lương'],
      [3, 'Bến xe Vũng Tàu'],
    ],
  );

  res = await api.get(`/quan-tri/tuyen/${id}/sua`).set('Cookie', cookie);
  assert.equal(res.status, 200);
  assert.match(res.text, /value="MT-VT"/);
  assert.match(res.text, /Ngã ba Trung Lương/);
});

test('Q03: ngừng khai thác rồi mở lại tuyến', async () => {
  const cookie = await cookieQuanTri();
  const id = await idTuyen('MT-VT');
  const trangThai = async () =>
    (await db.query('SELECT trang_thai FROM tuyen WHERE id = $1', [id])).rows[0].trang_thai;

  let res = await api.post(`/quan-tri/tuyen/${id}/trang-thai`).set('Cookie', cookie);
  assert.equal(res.status, 302);
  assert.equal(await trangThai(), 'ngung');
  res = await api.get('/quan-tri/tuyen').set('Cookie', cookie);
  assert.match(res.text, /Đã ngừng khai thác tuyến MT-VT/);

  await api.post(`/quan-tri/tuyen/${id}/trang-thai`).set('Cookie', cookie);
  assert.equal(await trangThai(), 'hoat_dong');

  res = await api.post('/quan-tri/tuyen/999999/trang-thai').set('Cookie', cookie);
  assert.equal(res.status, 404);
});

// ---------- Q04 Sơ đồ ghế ----------

const idSoDo = async (ten) =>
  (await db.query('SELECT id FROM so_do_ghe WHERE ten = $1', [ten])).rows[0]?.id;

test('Q04: danh sách và xem trước sơ đồ', async () => {
  const cookie = await cookieQuanTri();
  let res = await api.get('/quan-tri/so-do-ghe').set('Cookie', cookie);
  assert.equal(res.status, 200);
  assert.match(res.text, /Giường nằm 36 chỗ/);
  assert.match(res.text, /Limousine 9 chỗ/);

  res = await api
    .get(`/quan-tri/so-do-ghe/${await idSoDo('Giường nằm 36 chỗ')}`)
    .set('Cookie', cookie);
  assert.equal(res.status, 200);
  assert.match(res.text, /Tầng dưới/);
  assert.match(res.text, /A01/);
  assert.match(res.text, /B18/);
  assert.match(res.text, /51B-000\.01/);

  res = await api.get('/quan-tri/so-do-ghe/them').set('Cookie', cookie);
  assert.equal(res.status, 200);
  assert.match(res.text, /data-moi/);
  assert.match(res.text, /\/js\/so-do-ghe\.js/);
});

test('Q04: tạo sơ đồ, server tự đánh mã ghế và tổng ghế; dữ liệu sai thì báo lỗi', async () => {
  const cookie = await cookieQuanTri();
  const gui = (duLieu, duongDan = '/quan-tri/so-do-ghe') =>
    api.post(duongDan).set('Cookie', cookie).type('form').send(duLieu);
  const khung = { ten: 'Sơ đồ thử', soTang: '2', soHang: '2', soCot: '2' };
  const ghe = (tang, hang, cot) => ({ tang, hang, cot, loaiGhe: 'giuong_nam' });

  let res = await gui({ ...khung, viTri: JSON.stringify([ghe(1, 3, 1)]) });
  assert.equal(res.status, 400);
  assert.match(res.text, /Có ghế nằm ngoài số tầng, hàng, cột đã chọn/);

  res = await gui({ ...khung, viTri: '[]' });
  assert.match(res.text, /Sơ đồ phải có ít nhất 1 ghế/);

  res = await gui({ ...khung, viTri: 'khong-phai-json' });
  assert.match(res.text, /Sơ đồ ghế không hợp lệ/);

  res = await gui({ ...khung, viTri: JSON.stringify([ghe(1, 1, 1), ghe(1, 1, 1)]) });
  assert.match(res.text, /Có hai ghế trùng một ô/);

  // Gửi lộn thứ tự, server vẫn đánh A01, A02 theo hàng/cột ở tầng dưới, B01 ở tầng trên
  res = await gui({
    ...khung,
    viTri: JSON.stringify([ghe(2, 1, 2), ghe(1, 2, 1), ghe(1, 1, 2)]),
  });
  assert.equal(res.status, 302);
  const id = await idSoDo('Sơ đồ thử');
  assert.equal(res.headers.location, `/quan-tri/so-do-ghe/${id}`);
  const { rows } = await db.query(
    `SELECT s.tong_ghe, string_agg(v.ma_ghe || '@' || v.tang || v.hang || v.cot, ' ' ORDER BY v.ma_ghe) AS ghe
     FROM so_do_ghe s JOIN so_do_ghe_vi_tri v ON v.so_do_id = s.id WHERE s.id = $1 GROUP BY s.tong_ghe`,
    [id],
  );
  assert.deepEqual(rows[0], { tong_ghe: 3, ghe: 'A01@112 A02@121 B01@212' });

  res = await gui({ ...khung, viTri: JSON.stringify([ghe(1, 1, 1)]) });
  assert.equal(res.status, 409);
  assert.match(res.text, /Đã có sơ đồ cùng tên/);
});

test('Q04: sửa sơ đồ thì xe dùng sơ đồ đổi theo; sơ đồ còn xe dùng không xóa được', async () => {
  const cookie = await cookieQuanTri();
  const id = await idSoDo('Sơ đồ thử');
  let res = await api.get(`/quan-tri/so-do-ghe/${id}/sua`).set('Cookie', cookie);
  assert.equal(res.status, 200);
  assert.match(res.text, /data-bat/);

  res = await api
    .post(`/quan-tri/so-do-ghe/${id}`)
    .set('Cookie', cookie)
    .type('form')
    .send({
      ten: 'Sơ đồ thử',
      soTang: '1',
      soHang: '1',
      soCot: '1',
      viTri: JSON.stringify([{ tang: 1, hang: 1, cot: 1, loaiGhe: 'ghe_ngoi' }]),
    });
  assert.equal(res.status, 302);
  const { rows } = await db.query('SELECT so_tang, tong_ghe FROM so_do_ghe WHERE id = $1', [id]);
  assert.deepEqual(rows[0], { so_tang: 1, tong_ghe: 1 });

  const idGiuong = await idSoDo('Giường nằm 36 chỗ');
  res = await api.post(`/quan-tri/so-do-ghe/${idGiuong}/xoa`).set('Cookie', cookie);
  assert.equal(res.status, 302);
  assert.ok(await idSoDo('Giường nằm 36 chỗ'));
  res = await api.get('/quan-tri/so-do-ghe').set('Cookie', cookie);
  assert.match(res.text, /Sơ đồ đang được xe sử dụng, không xóa được/);

  res = await api.post(`/quan-tri/so-do-ghe/${id}/xoa`).set('Cookie', cookie);
  assert.equal(res.status, 302);
  assert.equal(await idSoDo('Sơ đồ thử'), undefined);
});

// ---------- Q05 Xe ----------

const idXe = async (bienSo) =>
  (await db.query('SELECT id FROM xe WHERE bien_so = $1', [bienSo])).rows[0]?.id;

test('Q05: danh sách xe, tìm biển số, lọc trạng thái', async () => {
  const cookie = await cookieQuanTri();
  let res = await api.get('/quan-tri/xe').set('Cookie', cookie);
  assert.equal(res.status, 200);
  assert.match(res.text, /51B-000\.01/);
  assert.match(res.text, /Wifi, Nước uống, Chăn đắp/);

  res = await api.get('/quan-tri/xe').query({ trangThai: 'bao_tri' }).set('Cookie', cookie);
  assert.match(res.text, /51B-000\.03/);
  assert.doesNotMatch(res.text, /51B-000\.01/);

  res = await api.get('/quan-tri/xe').query({ q: 'limousine' }).set('Cookie', cookie);
  assert.match(res.text, /51F-000\.06/);
  assert.doesNotMatch(res.text, /51B-000\.04/);
});

test('Q05: thêm xe kiểm tra biển số, tiện ích; biển số trùng thì báo lỗi', async () => {
  const cookie = await cookieQuanTri();
  const idLimo = (await db.query("SELECT id FROM so_do_ghe WHERE ten = 'Limousine 9 chỗ'")).rows[0]
    .id;
  const gui = (duLieu) => api.post('/quan-tri/xe').set('Cookie', cookie).type('form').send(duLieu);

  let res = await gui({ bienSo: 'abc', loaiXe: '', soDoGheId: '', trangThai: 'hoat_dong' });
  assert.equal(res.status, 400);
  assert.match(res.text, /Biển số dạng 51B-123\.45 hoặc 51B-1234/);
  assert.match(res.text, /Vui lòng nhập loại xe/);
  assert.match(res.text, /Vui lòng chọn sơ đồ ghế/);

  res = await gui({
    bienSo: '51f 999.99',
    loaiXe: 'Limousine',
    soDoGheId: idLimo,
    tienIch: ['Wifi', 'Tivi'],
    trangThai: 'hoat_dong',
  });
  assert.equal(res.status, 302);
  const { rows } = await db.query('SELECT tien_ich, trang_thai FROM xe WHERE bien_so = $1', [
    '51F-999.99',
  ]);
  assert.deepEqual(rows[0], { tien_ich: ['Wifi', 'Tivi'], trang_thai: 'hoat_dong' });

  res = await gui({
    bienSo: '51F-999.99',
    loaiXe: 'Limousine',
    soDoGheId: idLimo,
    trangThai: 'hoat_dong',
  });
  assert.equal(res.status, 409);
  assert.match(res.text, /Biển số này đã có/);

  res = await gui({
    bienSo: '51F-888.88',
    loaiXe: 'Limousine',
    soDoGheId: idLimo,
    tienIch: 'Máy bay',
    trangThai: 'hoat_dong',
  });
  assert.equal(res.status, 400);
});

test('Q05: sửa xe, chuyển bảo trì thì không còn trong layXeHoatDong', async () => {
  const cookie = await cookieQuanTri();
  const id = await idXe('51F-999.99');
  let res = await api.get(`/quan-tri/xe/${id}/sua`).set('Cookie', cookie);
  assert.equal(res.status, 200);
  assert.match(res.text, /value="51F-999\.99"/);
  assert.match(res.text, /value="Tivi" id="tien-ich-5" checked/);

  assert.ok((await layXeHoatDong()).some((x) => x.id === id));
  res = await api.post(`/quan-tri/xe/${id}/trang-thai`).set('Cookie', cookie);
  assert.equal(res.status, 302);
  const ds = await layXeHoatDong();
  assert.ok(!ds.some((x) => x.id === id));
  assert.ok(!ds.some((x) => x.bienSo === '51B-000.03'), 'xe bảo trì trong dữ liệu mẫu');
  assert.deepEqual(Object.keys(ds[0]).sort(), ['bienSo', 'id', 'loaiXe', 'soDo', 'tongGhe']);

  res = await api
    .post(`/quan-tri/xe/${id}`)
    .set('Cookie', cookie)
    .type('form')
    .send({
      bienSo: '51F-999.99',
      loaiXe: 'Limousine VIP',
      soDoGheId: (await db.query('SELECT so_do_ghe_id FROM xe WHERE id = $1', [id])).rows[0]
        .so_do_ghe_id,
      trangThai: 'hoat_dong',
    });
  assert.equal(res.status, 302);
  const { rows } = await db.query('SELECT loai_xe, tien_ich, trang_thai FROM xe WHERE id = $1', [
    id,
  ]);
  assert.deepEqual(rows[0], { loai_xe: 'Limousine VIP', tien_ich: [], trang_thai: 'hoat_dong' });
});

test('layTuyenHoatDong, layTuyenTheoId: tuyến cho Q06, tuyến ngừng không có trong danh sách', async () => {
  const ds = await layTuyenHoatDong();
  const ma = ds.map((t) => t.maTuyen);
  assert.deepEqual(ma, [...ma].sort(), 'sắp theo mã tuyến');
  assert.ok(ma.includes('SG-DL') && ma.includes('HN-DN'));
  const sgDl = ds.find((t) => t.maTuyen === 'SG-DL');
  assert.deepEqual(sgDl, {
    id: sgDl.id,
    maTuyen: 'SG-DL',
    benDiId: await idBen('Bến xe Miền Đông mới'),
    benDenId: await idBen('Bến xe Liên tỉnh Đà Lạt'),
    benDi: 'Bến xe Miền Đông mới',
    benDen: 'Bến xe Liên tỉnh Đà Lạt',
    tinhDi: 'TP. Hồ Chí Minh',
    tinhDen: 'Lâm Đồng',
    quangDuongKm: 300,
    thoiGianDuKienPhut: 420,
    giaCoBan: 300000,
    trangThai: 'hoat_dong',
  });

  // Ngừng một tuyến: không còn trong danh sách nhưng vẫn lấy được theo id
  await db.query("UPDATE tuyen SET trang_thai = 'ngung' WHERE id = $1", [sgDl.id]);
  assert.ok(!(await layTuyenHoatDong()).some((t) => t.id === sgDl.id));
  assert.equal((await layTuyenTheoId(sgDl.id)).trangThai, 'ngung');
  await db.query("UPDATE tuyen SET trang_thai = 'hoat_dong' WHERE id = $1", [sgDl.id]);

  assert.equal(await layTuyenTheoId(999999), null);
  assert.equal(await layTuyenTheoId('abc'), null);
});

// ---------- Hàm thêm 23/11 cho Trúc Đào (K01, K03, layChuyen, layDiemDungCuaChuyen) ----------

test('layXeTheoId: có tiện ích, lấy được cả xe bảo trì, id sai thì null', async () => {
  const id = await idXe('51B-000.01');
  assert.deepEqual(await layXeTheoId(id), {
    id,
    bienSo: '51B-000.01',
    loaiXe: 'Giường nằm',
    tienIch: ['Wifi', 'Nước uống', 'Chăn đắp'],
    tongGhe: 36,
    trangThai: 'hoat_dong',
  });
  assert.equal((await layXeTheoId(await idXe('51B-000.03'))).trangThai, 'bao_tri');
  assert.equal(await layXeTheoId(999999), null);
  assert.equal(await layXeTheoId('abc'), null);
});

test('layDiemTheoIds: tên, địa chỉ nhiều điểm một lần, bỏ id trùng và id sai', async () => {
  const { rows } = await db.query(
    "SELECT id FROM diem_don_tra WHERE ten IN ('Văn phòng Quận 1', 'Trạm dừng Bảo Lộc') ORDER BY id",
  );
  const [q1, baoLoc] = rows.map((r) => r.id);
  const ds = await layDiemTheoIds([baoLoc, q1, q1, 'abc', -1, 999999]);
  assert.deepEqual(
    ds.map((d) => d.id),
    [q1, baoLoc],
  );
  assert.deepEqual(ds[0], {
    id: q1,
    ten: 'Văn phòng Quận 1',
    diaChi: 'Đường Phạm Ngũ Lão, Quận 1',
    tinhThanh: 'TP. Hồ Chí Minh',
    loai: 'don',
  });
  assert.deepEqual(await layDiemTheoIds([]), []);
  assert.deepEqual(await layDiemTheoIds('abc'), []);
});

test('timDiaDiem: gõ không dấu ra địa điểm có dấu, tỉnh trước rồi bến rồi điểm', async () => {
  const daLat = await timDiaDiem('da lat');
  assert.ok(daLat.some((d) => d.loai === 'ben' && d.ten === 'Bến xe Liên tỉnh Đà Lạt'));

  const lamDong = await timDiaDiem('  LAM DONG ');
  assert.deepEqual(lamDong[0], { loai: 'tinh', ten: 'Lâm Đồng', tinhThanh: 'Lâm Đồng' });

  // Tỉnh có 2 bến chỉ hiện 1 lần; bến xe không lặp lại ở dạng điểm đón/trả
  const hcm = await timDiaDiem('ho chi minh');
  assert.equal(hcm.filter((d) => d.loai === 'tinh').length, 1);
  const thuTu = { tinh: 1, ben: 2, diem: 3 };
  assert.deepEqual(
    hcm.map((d) => thuTu[d.loai]),
    hcm.map((d) => thuTu[d.loai]).sort(),
  );
  const ben = await timDiaDiem('mien dong');
  assert.deepEqual(
    ben.map((d) => d.loai),
    ['ben'],
  );

  const baoLoc = await timDiaDiem('bao loc');
  assert.deepEqual(baoLoc, [{ loai: 'diem', ten: 'Trạm dừng Bảo Lộc', tinhThanh: 'Lâm Đồng' }]);

  assert.ok((await timDiaDiem('a')).length <= 8, 'tối đa 8 gợi ý');
  assert.deepEqual(await timDiaDiem('%'), [], '% không khớp mọi thứ');
  assert.deepEqual(await timDiaDiem('   '), []);
  assert.deepEqual(await timDiaDiem(undefined), []);
});
