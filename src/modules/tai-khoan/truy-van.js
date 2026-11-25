// Module tai-khoan (Hoàng): câu SQL cho bảng của module này: nguoi_dung, ma_xac_thuc (bảng phien do khung tạo).
// Luôn dùng tham số $1, $2; thao tác nhiều bảng dùng db.giaoDich(...).
// Cần dữ liệu bảng của người khác thì gọi hàm trong dung-chung.js của module đó.

const db = require('../../db');
const { dangKyThongBaoLoi } = require('../../lib/loi-csdl');

dangKyThongBaoLoi({
  nguoi_dung_email_key: 'Email này đã được dùng để đăng ký',
  nguoi_dung_nhan_vien_co_ben_check: 'Nhân viên phải được gán một bến xe',
});

// Số lần sai liên tiếp thì khóa tạm, và khóa bao lâu (QT09)
const SO_LAN_SAI_TOI_DA = 5;
const PHUT_KHOA_TAM = 15;

const COT_PHIEN = `id, ho_ten AS "hoTen", email, vai_tro AS "vaiTro", ben_xe_id AS "benXeId"`;

/** Tìm tài khoản để đăng nhập, email không phân biệt hoa thường. Không có thì trả undefined. */
async function timTheoEmail(email) {
  const { rows } = await db.query(
    `SELECT ${COT_PHIEN}, mat_khau_bam AS "matKhauBam", da_xac_thuc_email AS "daXacThucEmail",
            trang_thai AS "trangThai", khoa_den AS "khoaDen",
            khoa_den IS NOT NULL AND khoa_den > now() AS "dangKhoaTam"
       FROM nguoi_dung
      WHERE lower(email) = lower($1)`,
    [email],
  );
  return rows[0];
}

/** Dữ liệu để kiểm tra lại phiên ở mỗi yêu cầu (tài khoản còn hoạt động, vai trò mới nhất). */
async function layTheoId(id) {
  const { rows } = await db.query(
    `SELECT ${COT_PHIEN}, trang_thai AS "trangThai" FROM nguoi_dung WHERE id = $1`,
    [id],
  );
  return rows[0];
}

/**
 * Ghi nhận một lần sai mật khẩu, tính trong một câu UPDATE để hai lần sai gửi cùng lúc không đếm thiếu.
 * Đủ 5 lần thì khóa tạm 15 phút và đếm lại từ 0 (hết khóa thì có lại 5 lần thử).
 * Trả { khoaDen } (khoaDen khác null nghĩa là vừa bị khóa).
 */
async function ghiSaiMatKhau(id) {
  const { rows } = await db.query(
    `UPDATE nguoi_dung
        SET so_lan_sai = CASE WHEN so_lan_sai + 1 >= $2 THEN 0 ELSE so_lan_sai + 1 END,
            khoa_den   = CASE WHEN so_lan_sai + 1 >= $2 THEN now() + make_interval(mins => $3)
                              ELSE khoa_den END
      WHERE id = $1
      RETURNING CASE WHEN khoa_den > now() THEN khoa_den END AS "khoaDen"`,
    [id, SO_LAN_SAI_TOI_DA, PHUT_KHOA_TAM],
  );
  return rows[0];
}

/** Đăng nhập đúng mật khẩu: số lần sai về 0, bỏ khóa tạm đã hết hạn. */
const xoaDemSai = (id) =>
  db.query(
    'UPDATE nguoi_dung SET so_lan_sai = 0, khoa_den = NULL WHERE id = $1 AND (so_lan_sai <> 0 OR khoa_den IS NOT NULL)',
    [id],
  );

module.exports = {
  SO_LAN_SAI_TOI_DA,
  PHUT_KHOA_TAM,
  timTheoEmail,
  layTheoId,
  ghiSaiMatKhau,
  xoaDemSai,
};
