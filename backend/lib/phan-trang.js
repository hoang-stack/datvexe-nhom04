/**
 * Tính phân trang và tạo sẵn link cho partial phan-trang.
 *
 *   const { rows: [{ tong }] } = await db.query('SELECT COUNT(*) AS tong FROM ben_xe WHERE ...', [...]);
 *   const pt = phanTrang({ tong, trang: req.query.trang, duongDan: req.path, query: req.query });
 *   const { rows } = await db.query('SELECT ... LIMIT $1 OFFSET $2', [pt.limit, pt.offset]);
 *   res.render('...', { danhSach: rows, phanTrang: pt });
 *
 * `query` giữ lại các bộ lọc đang chọn (q, tinh, trang_thai...) khi chuyển trang.
 */
function phanTrang({ tong, trang, moiTrang = 20, duongDan = '', query = {}, soNutHaiBen = 2 }) {
  const tongSo = Number(tong) || 0;
  const tongTrang = Math.max(1, Math.ceil(tongSo / moiTrang));
  const hienTai = Math.min(Math.max(1, Number.parseInt(trang, 10) || 1), tongTrang);

  const url = (so) => {
    const thamSo = new URLSearchParams();
    for (const [khoa, giaTri] of Object.entries(query)) {
      if (khoa !== 'trang' && giaTri !== undefined && giaTri !== '') thamSo.set(khoa, giaTri);
    }
    if (so > 1) thamSo.set('trang', so);
    const chuoi = thamSo.toString();
    return chuoi ? `${duongDan}?${chuoi}` : duongDan;
  };

  const cacTrang = [];
  const tu = Math.max(1, hienTai - soNutHaiBen);
  const den = Math.min(tongTrang, hienTai + soNutHaiBen);
  for (let so = tu; so <= den; so += 1)
    cacTrang.push({ so, url: url(so), dangXem: so === hienTai });

  return {
    tong: tongSo,
    moiTrang,
    trang: hienTai,
    tongTrang,
    limit: moiTrang,
    offset: (hienTai - 1) * moiTrang,
    truoc: hienTai > 1 ? url(hienTai - 1) : null,
    sau: hienTai < tongTrang ? url(hienTai + 1) : null,
    cacTrang,
  };
}

module.exports = phanTrang;
