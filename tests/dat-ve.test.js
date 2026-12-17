const test = require('node:test');
const assert = require('node:assert/strict');
const { taoLuoiGhe } = require('../backend/modules/dat-ve/so-do-ghe');

const soDo = {
  soTang: 2,
  soHang: 2,
  soCot: 3,
  viTri: [
    { maGhe: 'A01', tang: 1, hang: 1, cot: 1, loaiGhe: 'giuong_nam' },
    { maGhe: 'A02', tang: 1, hang: 1, cot: 3, loaiGhe: 'giuong_nam' },
    { maGhe: 'B01', tang: 2, hang: 1, cot: 1, loaiGhe: 'giuong_nam' },
  ],
};

test('K04: tạo đúng tầng, hàng, cột và ô trống', () => {
  const tang = taoLuoiGhe(soDo);
  assert.equal(tang.length, 2);
  assert.equal(tang[0].hang.length, 2);
  assert.equal(tang[0].hang[0].o.length, 3);
  assert.equal(tang[0].hang[0].o[0].maGhe, 'A01');
  assert.equal(tang[0].hang[0].o[1].coGhe, false);
  assert.equal(tang[0].hang[0].o[2].maGhe, 'A02');
  assert.equal(tang[1].hang[0].o[0].maGhe, 'B01');
});

test('K04: không chấp nhận vị trí ngoài sơ đồ', () => {
  assert.throws(() => taoLuoiGhe({ ...soDo, viTri: [
    { maGhe: 'A01', tang: 3, hang: 1, cot: 1 },
  ] }), /Vị trí ghế/);
});

test('K04: không chấp nhận trùng một ô ghế', () => {
  assert.throws(() => taoLuoiGhe({ ...soDo, viTri: [
    soDo.viTri[0], { ...soDo.viTri[0], maGhe: 'A99' },
  ] }), /Trùng vị trí/);
});

test('K04: không chấp nhận sơ đồ sai kích thước', () => {
  assert.throws(() => taoLuoiGhe({ ...soDo, soTang: 0 }), /Kích thước/);
});


test('K04: chuyển đúng sơ đồ 36 giường hai tầng thành lưới', () => {
  const viTri = [];

  for (let t = 1; t <= 2; t++) {
    for (let h = 1; h <= 6; h++) {
      for (let c = 1; c <= 3; c++) {
        const ma = (t === 1 ? 'A' : 'B') +
          String((h - 1) * 3 + c).padStart(2, '0');

        viTri.push({
          maGhe: ma,
          tang: t,
          hang: h,
          cot: c,
          loaiGhe: 'giuong_nam',
        });
      }
    }
  }

  const tang = taoLuoiGhe({
    soTang: 2,
    soHang: 6,
    soCot: 3,
    tongGhe: 36,
    viTri,
  });

  assert.equal(tang.length, 2);
  assert.equal(tang[0].hang.length, 6);
  assert.equal(tang[1].hang.length, 6);

  assert.equal(tang[0].hang[0].o[0].maGhe, 'A01');
  assert.equal(tang[0].hang[5].o[2].maGhe, 'A18');
  assert.equal(tang[1].hang[0].o[0].maGhe, 'B01');
  assert.equal(tang[1].hang[5].o[2].maGhe, 'B18');

  const tatCaGhe = tang.flatMap((t) =>
    t.hang.flatMap((h) => h.o.filter((o) => o.coGhe))
  );

  assert.equal(tatCaGhe.length, 36);
});
