// REST DBP: nghiệp vụ đặt chỗ của quản trị. Không đổi quyền của Web.
const db = require('../../db');
const AppError = require('../../lib/AppError');
const { khoaChuyen } = require('../chuyen/dung-chung');
const { giuGheTrongGiaoDich } = require('./truy-van');
const { capNhatThongTinK05 } = require('./k05');
const { huyDatCho } = require('./dung-chung');

// Một câu SELECT: các phần chi tiết cùng snapshot; không trả hash/token xác nhận.
async function chiTiet(ma, client = db) {
  const { rows: [d] } = await client.query(
    `SELECT d.id, trim(d.ma_dat_cho) AS "maDatCho", d.chuyen_id AS "chuyenId",
       d.nguoi_dung_id AS "nguoiDungId", d.ho_ten AS "hoTen", d.so_dien_thoai AS "soDienThoai",
       d.email, d.diem_don_id AS "diemDonId", d.diem_tra_id AS "diemTraId",
       d.tong_tien AS "tongTien", dbp_tong_tien_ve(d.id) AS "tongTienVe",
       d.trang_thai AS "trangThai", d.giu_den AS "giuDen", d.huy_luc AS "huyLuc",
       d.ly_do_huy AS "lyDoHuy", d.so_tien_hoan AS "soTienHoan",
       d.tao_luc AS "taoLuc", d.cap_nhat_luc AS "capNhatLuc",
       COALESCE((SELECT jsonb_agg(jsonb_build_object('id', v.id, 'maGhe', v.ma_ghe,
         'gia', v.gia, 'trangThai', v.trang_thai, 'checkinLuc', v.checkin_luc)
         ORDER BY v.ma_ghe) FROM ve v WHERE v.dat_cho_id=d.id), '[]'::jsonb) AS ghe,
       COALESCE((SELECT jsonb_agg(jsonb_build_object('id', t.id, 'soTien', t.so_tien,
         'phuongThuc', t.phuong_thuc, 'ketQua', t.ket_qua, 'luc', t.luc)
         ORDER BY t.luc DESC,t.id DESC) FROM thanh_toan t WHERE t.dat_cho_id=d.id), '[]'::jsonb) AS "thanhToan",
       COALESCE((SELECT jsonb_agg(jsonb_build_object('id', l.id, 'trangThai', l.trang_thai,
         'trangThaiCu', l.trang_thai_cu, 'ghiChu', l.ghi_chu, 'luc', l.luc)
         ORDER BY l.luc DESC,l.id DESC) FROM dbp_lich_su_dat_cho(d.id) l), '[]'::jsonb) AS "lichSu"
     FROM dat_cho d WHERE d.ma_dat_cho = $1`, [ma],
  );
  if (!d) throw new AppError(404, 'KHONG_TIM_THAY_DAT_CHO', 'Không tìm thấy đặt chỗ.');
  return d;
}

async function tao(duLieu) {
  return db.giaoDich(async client => {
    // Đơn vãng lai do quản trị tạo; không gán chủ đơn tùy ý.
    const giu = await giuGheTrongGiaoDich(client, duLieu.chuyenId, duLieu.ghe);
    const don = await chiTiet(giu.maDatCho, client);
    await capNhatThongTinK05(client, don, duLieu);
    return chiTiet(giu.maDatCho, client);
  });
}

async function sua(ma, duLieu) {
  return db.giaoDich(async client => {
    const { rows: [thamChieu] } = await client.query(
      'SELECT chuyen_id FROM dat_cho WHERE ma_dat_cho=$1', [ma],
    );
    if (!thamChieu) throw new AppError(404, 'KHONG_TIM_THAY_DAT_CHO', 'Không tìm thấy đặt chỗ.');
    const chuyen = await khoaChuyen(client, thamChieu.chuyen_id);
    const { rows: [don] } = await client.query(
      `SELECT id, chuyen_id AS "chuyenId", trang_thai AS "trangThai", giu_den AS "giuDen"
       FROM dat_cho WHERE ma_dat_cho=$1 FOR UPDATE`, [ma],
    );
    if (!don || don.chuyenId !== thamChieu.chuyen_id || !chuyen ||
        chuyen.trangThai !== 'active' || new Date(chuyen.gioKhoiHanh).getTime() <= Date.now() ||
        don.trangThai !== 'pending' || new Date(don.giuDen).getTime() <= Date.now()) {
      throw new AppError(409, 'DAT_CHO_KHONG_THE_SUA', 'Chỉ sửa đặt chỗ đang giữ ghế còn hạn của chuyến đang mở bán.');
    }
    await capNhatThongTinK05(client, don, duLieu);
    // Nếu đã gửi link xác nhận hủy, thay đổi thông tin phải vô hiệu mã cũ.
    await client.query(`UPDATE dat_cho SET ma_huy_vang_lai_bam=NULL,
      ma_huy_vang_lai_het_han=NULL, ma_huy_vang_lai_ly_do=NULL WHERE id=$1`, [don.id]);
    return chiTiet(ma, client);
  });
}

async function huy(ma, nguoiHuy, lyDo) {
  return db.giaoDich(async client => {
    await huyDatCho(ma, nguoiHuy, lyDo, { client });
    return chiTiet(ma, client);
  });
}

module.exports = { chiTiet, tao, sua, huy };
