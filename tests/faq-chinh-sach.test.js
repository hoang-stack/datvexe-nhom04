// Test Q10 FAQ và chính sách (quản trị), S02 Chính sách, S03 Hỏi đáp (khách), module noi-dung (Phúc).
const { test, after, before } = require('node:test');
const assert = require('node:assert/strict');
const { api, db, dangNhap } = require('./tro-giup');
const { layChinhSach, timCauHoiTheoTuKhoa } = require('../backend/modules/noi-dung/dung-chung');

let phien;
before(async () => {
  phien = await dangNhap('quan_tri');
});
after(async () => {
  await db.query("DELETE FROM cau_hoi WHERE cau_hoi LIKE 'Thử %'");
  await db.query("DELETE FROM chinh_sach WHERE tieu_de LIKE 'Thử %'");
  await db.pool.end();
});

const gui = (duongDan, duLieu = {}) => phien.post(duongDan).type('form').send(duLieu);
const cauHoi = async (noiDung) =>
  (await db.query('SELECT * FROM cau_hoi WHERE cau_hoi = $1', [noiDung])).rows[0];
const idCauHoi = async () =>
  (
    await db.query('SELECT id FROM cau_hoi ORDER BY min(id) OVER (PARTITION BY nhom), thu_tu, id')
  ).rows.map((r) => r.id);

test('Q10: chưa đăng nhập chuyển về đăng nhập, khách hàng bị 403, AJAX trả 401/403', async () => {
  assert.equal((await api.get('/quan-tri/noi-dung')).status, 302);
  assert.equal((await api.post('/api/quan-tri/cau-hoi/thu-tu').send({ ids: [1] })).status, 401);
  const khach = await dangNhap('khach_hang');
  assert.equal((await khach.get('/quan-tri/noi-dung')).status, 403);
  assert.equal((await khach.post('/api/quan-tri/cau-hoi/thu-tu').send({ ids: [1] })).status, 403);
});

test('Q10: câu hỏi gom theo nhóm; thêm vào cuối nhóm, S03 và trợ lý ảo thấy ngay', async () => {
  const ds = await phien.get('/quan-tri/noi-dung');
  assert.equal(ds.status, 200);
  for (const chu of ['Hủy vé', 'Lên xe', 'Hành lý', 'Hủy vé có mất phí không?'])
    assert.ok(ds.text.includes(chu), chu);

  const res = await gui('/quan-tri/noi-dung/cau-hoi', {
    cauHoi: 'Thử mang thú cưng được không?',
    traLoi: 'Không.\nXem quy định hành lý.',
    nhom: 'Hành lý',
  });
  assert.equal(res.status, 302);
  assert.equal((await cauHoi('Thử mang thú cưng được không?')).thu_tu, 2);
  assert.match((await api.get('/hoi-dap')).text, /Thử mang thú cưng được không\?/);
  assert.equal(
    (await timCauHoiTheoTuKhoa('mang thú cưng'))[0].cauHoi,
    'Thử mang thú cưng được không?',
  );
});

test('Q10: để trống báo lỗi từng ô và giữ chữ; sửa đổi nhóm thì về cuối nhóm mới; xóa', async () => {
  let res = await gui('/quan-tri/noi-dung/cau-hoi', { cauHoi: '', traLoi: 'Giữ lại', nhom: '' });
  assert.equal(res.status, 400);
  assert.match(res.text, /Vui lòng nhập câu hỏi/);
  assert.match(res.text, /Vui lòng nhập nhóm/);
  assert.match(res.text, /Giữ lại/);

  const { id } = await cauHoi('Thử mang thú cưng được không?');
  assert.match((await phien.get(`/quan-tri/noi-dung/cau-hoi/${id}/sua`)).text, /thú cưng/);
  res = await gui(`/quan-tri/noi-dung/cau-hoi/${id}`, {
    cauHoi: 'Thử đã sửa',
    traLoi: 'x',
    nhom: 'Lên xe',
  });
  assert.equal(res.status, 302);
  const sau = await cauHoi('Thử đã sửa');
  assert.equal(sau.nhom, 'Lên xe');
  assert.equal(sau.thu_tu, 3);

  assert.equal((await gui(`/quan-tri/noi-dung/cau-hoi/${id}/xoa`)).status, 302);
  assert.equal(await cauHoi('Thử đã sửa'), undefined);
  assert.equal((await gui('/quan-tri/noi-dung/cau-hoi/999999/xoa')).status, 404);
  assert.equal(
    (
      await gui('/quan-tri/noi-dung/cau-hoi/999999', {
        cauHoi: 'abc',
        traLoi: 'x',
        nhom: 'y',
      })
    ).status,
    404,
  );
  assert.equal((await phien.get('/quan-tri/noi-dung/cau-hoi/abc/sua')).status, 404);
});

test('Q10: lưu thứ tự bằng AJAX, đánh số lại trong từng nhóm; danh sách thiếu hoặc lạ thì báo 409', async () => {
  const truoc = await idCauHoi();
  const doi = [truoc[1], truoc[0], ...truoc.slice(2)]; // đổi hai câu đầu của nhóm Hủy vé
  let res = await phien.post('/api/quan-tri/cau-hoi/thu-tu').send({ ids: doi });
  assert.equal(res.status, 200);
  assert.deepEqual(await idCauHoi(), doi);
  const s03 = (await api.get('/hoi-dap')).text;
  assert.ok(s03.indexOf('Làm sao để hủy vé') < s03.indexOf('Hủy vé có mất phí'));

  for (const ids of [doi.slice(1), [...doi, 999999], [...doi.slice(1), doi[1]]]) {
    res = await phien.post('/api/quan-tri/cau-hoi/thu-tu').send({ ids });
    assert.equal(res.status, 409);
  }
  assert.equal((await phien.post('/api/quan-tri/cau-hoi/thu-tu').send({ ids: 'x' })).status, 400);
  assert.deepEqual(await idCauHoi(), doi, 'lỗi thì không đổi gì');
  await phien.post('/api/quan-tri/cau-hoi/thu-tu').send({ ids: truoc });
});

test('Q10: sửa chính sách, nội dung được lọc, S02 và hàm dùng chung thấy ngay', async () => {
  const cu = await layChinhSach('bao-mat');
  assert.match(
    (await phien.get('/quan-tri/noi-dung/chinh-sach/bao-mat')).text,
    /Chính sách bảo mật/,
  );
  let res = await gui('/quan-tri/noi-dung/chinh-sach/bao-mat', {
    tieuDe: 'Chính sách bảo mật',
    noiDung: '<h2>Mục 1</h2><script>alert(1)</script><p onclick="x()">Nội dung mới</p>',
  });
  assert.equal(res.status, 302);
  assert.equal((await layChinhSach('bao-mat')).noiDung, '<h2>Mục 1</h2><p>Nội dung mới</p>');
  assert.match((await api.get('/chinh-sach/bao-mat')).text, /<h2>Mục 1<\/h2><p>Nội dung mới<\/p>/);

  res = await gui('/quan-tri/noi-dung/chinh-sach/bao-mat', { tieuDe: 'x', noiDung: '<p></p>' });
  assert.equal(res.status, 400);
  assert.match(res.text, /Vui lòng nhập nội dung/);
  await gui('/quan-tri/noi-dung/chinh-sach/bao-mat', cu);
  assert.equal((await gui('/quan-tri/noi-dung/chinh-sach/khong-co', cu)).status, 404);
  assert.equal((await phien.get('/quan-tri/noi-dung/chinh-sach/khong-co')).status, 404);
});

test('Q10: thêm chính sách, trùng đường dẫn báo lỗi (QT22); chính sách gốc không xóa được', async () => {
  const moi = { tieuDe: 'Thử quy định trẻ em', noiDung: '<p>Dưới 5 tuổi miễn vé.</p>' };
  assert.equal((await gui('/quan-tri/noi-dung/chinh-sach', moi)).status, 302);
  assert.equal((await api.get('/chinh-sach/thu-quy-dinh-tre-em')).status, 200);
  const trung = await gui('/quan-tri/noi-dung/chinh-sach', moi);
  assert.equal(trung.status, 409);
  assert.match(trung.text, /Đường dẫn chính sách này đã có/);
  const tenCam = await gui('/quan-tri/noi-dung/chinh-sach', {
    tieuDe: 'Thêm',
    noiDung: '<p>x</p>',
  });
  assert.equal(tenCam.status, 400, '/chinh-sach/them là trang thêm mới');

  assert.equal((await gui('/quan-tri/noi-dung/chinh-sach/thu-quy-dinh-tre-em/xoa')).status, 302);
  assert.equal(await layChinhSach('thu-quy-dinh-tre-em'), null);
  assert.equal((await gui('/quan-tri/noi-dung/chinh-sach/huy-ve/xoa')).status, 409);
  assert.ok(await layChinhSach('huy-ve'));
});

test('S02, S03: layout Tailwind, không nạp Bootstrap; chính sách không có thì 404', async () => {
  for (const duongDan of ['/chinh-sach/huy-ve', '/hoi-dap']) {
    const res = await api.get(duongDan);
    assert.equal(res.status, 200);
    assert.match(res.text, /\/css\/tinh\.css/);
    assert.doesNotMatch(res.text, /bootstrap/);
  }
  assert.equal((await api.get('/chinh-sach/khong-co')).status, 404);
});
