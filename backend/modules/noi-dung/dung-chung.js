// Module noi-dung (Phúc): hàm cung cấp cho module khác.
// GIỮ NGUYÊN tên hàm, tham số và định dạng trả về. Muốn đổi thì nhắn group và chờ người dùng hàm đồng ý.

const db = require('../../db');
const { boDau } = require('../../lib/dinh-dang');

// Từ quá phổ biến trong câu hỏi, bỏ ra để không làm câu nào cũng khớp
const TU_BO_QUA = new Set(
  'co khong la gi the nao toi minh ban duoc cho thi va cua bao nhieu lam sao de neu em anh chi a oi nhe vay'.split(
    ' ',
  ),
);

/** "Hủy vé có mất phí không?" -> ['huy', 've', 'mat', 'phi'] */
function tachTuKhoa(chuoi) {
  const tu = boDau(chuoi)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2 && !TU_BO_QUA.has(t));
  return [...new Set(tu)].slice(0, 10);
}

/**
 * Câu hỏi thường gặp khớp từ khóa (không phân biệt dấu), cho trợ lý ảo K11 (Hoàng).
 * Xếp theo số từ khóa khớp (khớp ở câu hỏi tính gấp đôi khớp ở câu trả lời).
 * @param {string} chuoi  câu người dùng gõ, ví dụ "hủy vé có mất phí không"
 * @returns {Promise<Array<{id:number, cauHoi:string, traLoi:string, nhom:string}>>} tối đa 3 câu
 */
async function timCauHoiTheoTuKhoa(chuoi) {
  const tuKhoa = tachTuKhoa(chuoi);
  if (!tuKhoa.length) return [];
  const { rows } = await db.query(
    `SELECT c.id, c.cau_hoi AS "cauHoi", c.tra_loi AS "traLoi", c.nhom
     FROM cau_hoi c
     CROSS JOIN LATERAL (
       SELECT sum(
                CASE WHEN ' ' || regexp_replace(bo_dau(c.cau_hoi), '[^a-z0-9]+', ' ', 'g') || ' '
                          LIKE '% ' || t || ' %' THEN 2 ELSE 0 END
              + CASE WHEN ' ' || regexp_replace(bo_dau(c.tra_loi), '[^a-z0-9]+', ' ', 'g') || ' '
                          LIKE '% ' || t || ' %' THEN 1 ELSE 0 END) AS diem
       FROM unnest($1::text[]) AS t
     ) k
     WHERE k.diem > 0
     ORDER BY k.diem DESC, c.thu_tu, c.id
     LIMIT 3`,
    [tuKhoa],
  );
  return rows;
}

/**
 * Một chính sách theo slug, cho trợ lý ảo (Hoàng) và S02.
 * @param {string} slug  ví dụ 'huy-ve', 'hoan-tien', 'hanh-ly'
 * @returns {Promise<{slug:string, tieuDe:string, noiDung:string} | null>}
 */
async function layChinhSach(slug) {
  if (!slug) return null;
  const {
    rows: [chinhSach],
  } = await db.query(
    'SELECT slug, tieu_de AS "tieuDe", noi_dung AS "noiDung" FROM chinh_sach WHERE slug = $1',
    [String(slug)],
  );
  return chinhSach ?? null;
}

/**
 * Khuyến mãi đang trong thời gian chạy, cho trang chủ K01 (Trúc Đào).
 * @returns {Promise<Array<{id:number, tieuDe:string, moTa:string, anh:string|null,
 *   tuNgay:string, denNgay:string}>>}  tuNgay, denNgay dạng 'YYYY-MM-DD'; anh dạng '/uploads/...'
 */
async function layKhuyenMaiDangChay() {
  const { rows } = await db.query(
    `SELECT id, tieu_de AS "tieuDe", mo_ta AS "moTa", '/uploads/' || anh AS anh, tu_ngay AS "tuNgay", den_ngay AS "denNgay"
     FROM khuyen_mai
     WHERE trang_thai = 'hien' AND current_date BETWEEN tu_ngay AND den_ngay
     ORDER BY thu_tu, den_ngay, id`,
  );
  return rows;
}

/**
 * Tin đã đăng mới nhất, cho trang chủ K01 (Trúc Đào).
 * @param {number} [soLuong=3]
 * @returns {Promise<Array<{id:number, tieuDe:string, slug:string, tomTat:string,
 *   anh:string|null, ngayDang:Date}>>}  anh dạng '/uploads/...'
 */
async function layTinMoi(soLuong = 3) {
  const gioiHan = Math.min(Math.max(Number.parseInt(soLuong, 10) || 3, 1), 20);
  const { rows } = await db.query(
    `SELECT id, tieu_de AS "tieuDe", slug, tom_tat AS "tomTat", '/uploads/' || anh AS anh, ngay_dang AS "ngayDang"
     FROM tin_tuc
     WHERE trang_thai = 'da_dang' AND ngay_dang <= now()
     ORDER BY ngay_dang DESC, id DESC
     LIMIT $1`,
    [gioiHan],
  );
  return rows;
}

module.exports = { timCauHoiTheoTuKhoa, layChinhSach, layKhuyenMaiDangChay, layTinMoi };
