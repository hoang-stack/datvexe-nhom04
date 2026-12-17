// Chuyển cấu trúc laySoDoGheCuaXe() thành lưới để render SSR cho trang K04.
// Không truy vấn bảng thuộc module khác ở đây.
function taoLuoiGhe(soDo) {
  if (!soDo || !Array.isArray(soDo.viTri)) {
    throw new TypeError('Sơ đồ ghế không hợp lệ');
  }

  const soTang = Number(soDo.soTang);
  const soHang = Number(soDo.soHang);
  const soCot = Number(soDo.soCot);
  if (![soTang, soHang, soCot].every(Number.isInteger) ||
      soTang < 1 || soTang > 2 || soHang < 1 || soHang > 20 ||
      soCot < 1 || soCot > 6) {
    throw new TypeError('Kích thước sơ đồ ghế không hợp lệ');
  }

  const viTri = new Map();
  for (const ghe of soDo.viTri) {
    const { tang, hang, cot, maGhe } = ghe;
    if (!Number.isInteger(tang) || !Number.isInteger(hang) ||
        !Number.isInteger(cot) || tang < 1 || tang > soTang ||
        hang < 1 || hang > soHang || cot < 1 || cot > soCot ||
        typeof maGhe !== 'string' || !maGhe.trim()) {
      throw new TypeError('Vị trí ghế không hợp lệ');
    }
    const khoa = `${tang}:${hang}:${cot}`;
    if (viTri.has(khoa)) throw new TypeError('Trùng vị trí ghế');
    viTri.set(khoa, { maGhe, loaiGhe: ghe.loaiGhe });
  }

  const tang = [];
  for (let t = 1; t <= soTang; t++) {
    const hang = [];
    for (let h = 1; h <= soHang; h++) {
      const o = [];
      for (let c = 1; c <= soCot; c++) {
        const ghe = viTri.get(`${t}:${h}:${c}`);
        o.push(ghe ? { coGhe: true, ...ghe } : { coGhe: false });
      }
      hang.push({ soHang: h, o });
    }
    tang.push({ soTang: t, tenTang: t === 1 ? 'Tầng dưới' : 'Tầng trên', hang });
  }
  return tang;
}

module.exports = { taoLuoiGhe };
