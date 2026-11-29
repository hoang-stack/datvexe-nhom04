// Module tai-khoan (Hoàng): câu SQL cho bảng của module này: nguoi_dung, ma_xac_thuc (bảng phien do khung tạo).
// Luôn dùng tham số $1, $2; thao tác nhiều bảng dùng db.giaoDich(...).
// Cần dữ liệu bảng của người khác thì gọi hàm trong dung-chung.js của module đó.

const crypto = require('node:crypto');
const db = require('../../db');
const { dangKyThongBaoLoi } = require('../../lib/loi-csdl');

dangKyThongBaoLoi({
  nguoi_dung_email_key: 'Email này đã được dùng để đăng ký',
  nguoi_dung_nhan_vien_co_ben_check: 'Nhân viên phải được gán một bến xe',
});

// Số lần sai liên tiếp thì khóa tạm, và khóa bao lâu (QT09)
const SO_LAN_SAI_TOI_DA = 5;
const PHUT_KHOA_TAM = 15;

// Link xác thực email hết hạn sau 24 giờ (QT07); gửi lại tối đa 1 lần mỗi phút (QT08)
const GIO_HET_HAN_XAC_THUC = 24;
const GIAY_CHO_GUI_LAI = 60;

// Số phút còn khóa tạm, tính bằng đồng hồ của PostgreSQL (khoa_den cũng do now() của CSDL đặt).
// Không tính bằng Date.now() của Node: đồng hồ CSDL chạy nhanh hơn Node dù 1 ms thì 15 phút làm tròn
// lên thành 16 (lỗi Thịnh gặp khi chạy test trên máy riêng, 26/11).
const PHUT_KHOA_CON_LAI = `CASE WHEN khoa_den > now()
         THEN GREATEST(1, ceil(extract(epoch FROM khoa_den - now()) / 60))::int END`;

const COT_PHIEN = `id, ho_ten AS "hoTen", email, vai_tro AS "vaiTro", ben_xe_id AS "benXeId"`;

/** Tìm tài khoản để đăng nhập, email không phân biệt hoa thường. Không có thì trả undefined. */
async function timTheoEmail(email) {
  const { rows } = await db.query(
    `SELECT ${COT_PHIEN}, mat_khau_bam AS "matKhauBam", da_xac_thuc_email AS "daXacThucEmail",
            trang_thai AS "trangThai", ${PHUT_KHOA_CON_LAI} AS "phutKhoaConLai"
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
 * Trả { phutKhoaConLai } (khác null nghĩa là vừa bị khóa).
 */
async function ghiSaiMatKhau(id) {
  const { rows } = await db.query(
    `UPDATE nguoi_dung
        SET so_lan_sai = CASE WHEN so_lan_sai + 1 >= $2 THEN 0 ELSE so_lan_sai + 1 END,
            khoa_den   = CASE WHEN so_lan_sai + 1 >= $2 THEN now() + make_interval(mins => $3)
                              ELSE khoa_den END
      WHERE id = $1
      RETURNING ${PHUT_KHOA_CON_LAI} AS "phutKhoaConLai"`,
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

// ---------- T01 Đăng ký, T02 Xác thực email ----------

/** Băm token trong link bằng SHA-256: CSDL chỉ lưu bản băm, lộ CSDL cũng không dùng được link */
const bamToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

/**
 * Tạo mã xác thực email mới cho tài khoản (trong giao dịch `client` của nơi gọi).
 * Mã cũ chưa dùng bị xóa, nên link trong email cũ hết dùng được. Trả token gốc để gửi trong link.
 */
async function taoMaXacThuc(client, nguoiDungId) {
  const token = crypto.randomBytes(32).toString('base64url'); // 43 ký tự, đoán không nổi
  await client.query(
    `DELETE FROM ma_xac_thuc WHERE nguoi_dung_id = $1 AND loai = 'xac_thuc_email' AND dung_luc IS NULL`,
    [nguoiDungId],
  );
  await client.query(
    `INSERT INTO ma_xac_thuc (nguoi_dung_id, loai, token_bam, het_han)
     VALUES ($1, 'xac_thuc_email', $2, now() + make_interval(hours => $3))`,
    [nguoiDungId, bamToken(token), GIO_HET_HAN_XAC_THUC],
  );
  return token;
}

/** QT02: email đã có tài khoản chưa (không phân biệt hoa thường, dùng chỉ mục nguoi_dung_email_key) */
async function emailDaDung(email) {
  const { rows } = await db.query(
    'SELECT EXISTS (SELECT 1 FROM nguoi_dung WHERE lower(email) = lower($1)) AS "daDung"',
    [email],
  );
  return rows[0].daDung;
}

/**
 * T01: tạo tài khoản khách hàng CHƯA xác thực email và mã xác thực, cùng một giao dịch
 * (lỗi giữa chừng thì không còn tài khoản nào thiếu mã). Trả { id, token }.
 * Hai người đăng ký cùng email cùng lúc: chỉ mục duy nhất chặn người thứ hai (lỗi 23505).
 */
const taoTaiKhoanKhach = ({ hoTen, email, soDienThoai, matKhauBam }) =>
  db.giaoDich(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO nguoi_dung (ho_ten, email, so_dien_thoai, mat_khau_bam)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [hoTen, email, soDienThoai, matKhauBam],
    );
    const { id } = rows[0];
    return { id, token: await taoMaXacThuc(client, id) };
  });

/**
 * T01 "Gửi lại email xác thực". Khóa dòng tài khoản (FOR UPDATE) để hai lần bấm cùng lúc
 * không cùng lọt qua kiểm tra 1 phút. Trả một trong:
 *   null                       tài khoản không còn
 *   { daXacThuc: true }        đã xác thực rồi, không gửi nữa
 *   { giayCho }                vừa gửi chưa đủ 1 phút (QT08)
 *   { email, hoTen, token }    mã mới để gửi email
 */
const taoLaiMaXacThuc = (nguoiDungId) =>
  db.giaoDich(async (client) => {
    const { rows } = await client.query(
      `SELECT email, ho_ten AS "hoTen", da_xac_thuc_email AS "daXacThuc"
         FROM nguoi_dung WHERE id = $1 FOR UPDATE`,
      [nguoiDungId],
    );
    const taiKhoan = rows[0];
    if (!taiKhoan) return null;
    if (taiKhoan.daXacThuc) return { daXacThuc: true };

    const { rows: lanGui } = await client.query(
      `SELECT ceil(extract(epoch FROM max(tao_luc) + make_interval(secs => $2) - now()))::int AS "giayCho"
         FROM ma_xac_thuc WHERE nguoi_dung_id = $1 AND loai = 'xac_thuc_email'`,
      [nguoiDungId, GIAY_CHO_GUI_LAI],
    );
    if (lanGui[0].giayCho > 0) return { giayCho: lanGui[0].giayCho };

    const token = await taoMaXacThuc(client, nguoiDungId);
    return { email: taiKhoan.email, hoTen: taiKhoan.hoTen, token };
  });

/**
 * T02: dùng link xác thực. Khóa dòng mã (FOR UPDATE) để bấm link hai lần cùng lúc chỉ được tính một.
 * Trả { ketQua, nguoiDungId, email } với ketQua là:
 *   'thanh_cong'   đánh dấu đã xác thực (mã thành đã dùng)
 *   'da_xac_thuc'  link đã dùng trước đó, tài khoản đã xác thực
 *   'het_han'      quá 24 giờ (QT07), cho gửi lại
 *   'khong_hop_le' không có mã này (sai, hoặc đã bị thay bằng mã gửi lại sau)
 */
const xacThucEmail = (token) =>
  db.giaoDich(async (client) => {
    const { rows } = await client.query(
      `SELECT m.id, m.nguoi_dung_id AS "nguoiDungId", m.dung_luc IS NOT NULL AS "daDung",
              m.het_han <= now() AS "hetHan", n.email, n.da_xac_thuc_email AS "daXacThuc"
         FROM ma_xac_thuc m JOIN nguoi_dung n ON n.id = m.nguoi_dung_id
        WHERE m.token_bam = $1 AND m.loai = 'xac_thuc_email'
          FOR UPDATE OF m`,
      [bamToken(token)],
    );
    const ma = rows[0];
    if (!ma) return { ketQua: 'khong_hop_le' };
    const { nguoiDungId, email } = ma;
    if (ma.daXacThuc) return { ketQua: 'da_xac_thuc' };
    if (ma.daDung) return { ketQua: 'khong_hop_le' };
    if (ma.hetHan) return { ketQua: 'het_han', nguoiDungId, email };

    await client.query('UPDATE ma_xac_thuc SET dung_luc = now() WHERE id = $1', [ma.id]);
    await client.query('UPDATE nguoi_dung SET da_xac_thuc_email = true WHERE id = $1', [
      nguoiDungId,
    ]);
    return { ketQua: 'thanh_cong', nguoiDungId, email };
  });

module.exports = {
  SO_LAN_SAI_TOI_DA,
  PHUT_KHOA_TAM,
  GIO_HET_HAN_XAC_THUC,
  GIAY_CHO_GUI_LAI,
  timTheoEmail,
  layTheoId,
  ghiSaiMatKhau,
  xoaDemSai,
  bamToken,
  emailDaDung,
  taoTaiKhoanKhach,
  taoLaiMaXacThuc,
  xacThucEmail,
};
