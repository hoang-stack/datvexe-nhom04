const AppError = require('./AppError');
const { timTrang } = require('./danh-sach-trang');

/**
 * Handler tạm cho trang chưa làm: hiện khung "Trang này chưa làm" kèm mã trang và người phụ trách.
 * Người phụ trách thay bằng handler thật trong xu-ly.js của module.
 *   router.get('/dat-ve/:chuyenId/chon-ghe', chuaLam('K04'));
 */
const chuaLam = (ma, duongDan) => {
  const trang = timTrang(ma, duongDan);
  if (!trang) throw new Error(`Không có trang ${ma} trong backend/lib/danh-sach-trang.js`);
  const view = trang.layout === 'tinh' ? 'chung/chua-lam-tinh' : 'chung/chua-lam';
  return (req, res) =>
    res.status(501).render(view, {
      layout: trang.layout,
      tieuDe: `${trang.ma} ${trang.ten}`,
      trang,
    });
};

/** Như chuaLam nhưng cho đường dẫn AJAX trả JSON */
const chuaLamApi = (moTa, nguoi) => () => {
  throw new AppError(501, 'CHUA_LAM', `Chức năng "${moTa}" chưa làm (${nguoi})`);
};

module.exports = { chuaLam, chuaLamApi };
