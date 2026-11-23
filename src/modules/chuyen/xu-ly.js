// Module chuyen (Trúc Đào): handler cho từng trang.
// Handler đọc yêu cầu, gọi hàm trong truy-van.js (hoặc dung-chung.js của module khác),
// rồi res.render('chuyen/views/<ten-view>', { ... }) hoặc res.json(...).
// Express 5 tự bắt lỗi của hàm async, không cần try/catch chỉ để gọi next(loi).

const { z } = require('zod');
const { timChuyen } = require('./dung-chung');

const schemaTimChuyen = z.object({
  diemDi: z.string().trim().min(1),
  diemDen: z.string().trim().min(1),
  ngay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

/** K02 (khung): form tìm chuyến + danh sách thẻ chuyến. Chưa tìm thì chỉ hiện form. */
async function timChuyenTrang(req, res) {
  const duLieu = {
    diemDi: String(req.query.diemDi ?? '').trim(),
    diemDen: String(req.query.diemDen ?? '').trim(),
    ngay: String(req.query.ngay ?? '').trim(),
  };
  const daTim = Boolean(duLieu.diemDi || duLieu.diemDen || duLieu.ngay);
  const hopLe = schemaTimChuyen.safeParse(duLieu).success;
  const loi = {};
  if (daTim && !hopLe) {
    if (!duLieu.diemDi) loi.diemDi = 'Vui lòng nhập điểm đi';
    if (!duLieu.diemDen) loi.diemDen = 'Vui lòng nhập điểm đến';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(duLieu.ngay)) loi.ngay = 'Vui lòng chọn ngày đi';
  }
  const danhSach = hopLe ? await timChuyen(duLieu) : [];
  res.render('chuyen/views/tim-chuyen', {
    tieuDe: 'Tìm chuyến',
    duLieu,
    loi,
    daTim: hopLe,
    danhSach,
  });
}

module.exports = { timChuyenTrang };
