const db = require('../../db');
const AppError = require('../../lib/AppError');

function maHopLe(ma) {
  return /^[A-Z0-9]{8}$/.test(String(ma || ''));
}

function kiemTraQuyen(datCho, phien) {
  const idChuDon = datCho.nguoiDungId;
  const idDangNhap = phien?.nguoiDung?.id;

  if (idChuDon !== null) {
    if (Number(idDangNhap) !== Number(idChuDon)) {
      throw new AppError(403, 'KHONG_CO_QUYEN', 'Bạn không có quyền truy cập đơn này.');
    }
  } else if (!phien?.donK04?.includes(datCho.maDatCho)) {
    throw new AppError(403, 'KHONG_CO_QUYEN', 'Phiên này không sở hữu đơn đặt chỗ.');
  }
}

async function layDon(client, ma) {
  const { rows } = await client.query(
    `SELECT id, ma_dat_cho AS "maDatCho",
            chuyen_id AS "chuyenId",
            nguoi_dung_id AS "nguoiDungId",
            ho_ten AS "hoTen",
            so_dien_thoai AS "soDienThoai",
            email,
            diem_don_id AS "diemDonId",
            diem_tra_id AS "diemTraId",
            tong_tien AS "tongTien",
            trang_thai AS "trangThai",
            giu_den AS "giuDen"
     FROM dat_cho
     WHERE ma_dat_cho = $1`,
    [ma]
  );

  if (!rows.length) {
    throw new AppError(404, 'KHONG_TIM_THAY_DAT_CHO', 'Không tìm thấy đặt chỗ.');
  }

  return rows[0];
}

function kiemTraConHan(datCho) {
  if (
    datCho.trangThai !== 'pending' ||
    !datCho.giuDen ||
    new Date(datCho.giuDen).getTime() <= Date.now()
  ) {
    throw new AppError(
      409, 'DAT_CHO_HET_HAN',
      'Đặt chỗ không còn hiệu lực. Vui lòng chọn ghế lại.'
    );
  }
}

async function layThongTinK05(ma, phien) {
  if (!maHopLe(ma)) {
    throw new AppError(400, 'MA_KHONG_HOP_LE', 'Mã đặt chỗ không hợp lệ.');
  }

  const datCho = await layDon(db, ma);
  kiemTraQuyen(datCho, phien);
  kiemTraConHan(datCho);

  const [ve, diemDung] = await Promise.all([
    db.query(
      `SELECT ma_ghe AS "maGhe", gia
       FROM ve WHERE dat_cho_id = $1
       ORDER BY ma_ghe`,
      [datCho.id]
    ),
    db.query(
      `SELECT cd.id,
                cd.diem_id AS "diemId",
                cd.thu_tu AS "thuTu",
                cd.loai,
                cd.gio_du_kien AS "gioDuKien",
                dd.ten,
                dd.dia_chi AS "diaChi",
                dd.tinh_thanh AS "tinhThanh"
         FROM chuyen_diem_dung cd
         JOIN diem_don_tra dd ON dd.id = cd.diem_id
         WHERE cd.chuyen_id = $1
         ORDER BY cd.thu_tu`,
      [datCho.chuyenId]
    ),
  ]);

  return {
    ...datCho,
    ghe: ve.rows,
    diemDung: diemDung.rows,
  };
}

function kiemTraDuLieu(body) {
  const hoTen = String(body?.hoTen ?? '').trim();
  const soDienThoai = String(body?.soDienThoai ?? '').trim();
  const email = String(body?.email ?? '').trim().toLowerCase();
  const diemDonId = Number(body?.diemDonId);
  const diemTraId = Number(body?.diemTraId);

  if (hoTen.length < 2 || hoTen.length > 100) {
    throw new AppError(400, 'HO_TEN_KHONG_HOP_LE', 'Họ tên phải có từ 2 đến 100 ký tự.');
  }

  if (!/^0[0-9]{9}$/.test(soDienThoai)) {
    throw new AppError(400, 'SDT_KHONG_HOP_LE', 'Số điện thoại phải có 10 chữ số.');
  }

  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError(400, 'EMAIL_KHONG_HOP_LE', 'Email không hợp lệ.');
  }

  if (
    !Number.isSafeInteger(diemDonId) ||
    !Number.isSafeInteger(diemTraId) ||
    diemDonId <= 0 ||
    diemTraId <= 0 ||
    diemDonId === diemTraId
  ) {
    throw new AppError(400, 'DIEM_DUNG_KHONG_HOP_LE', 'Điểm đón/trả không hợp lệ.');
  }

  return { hoTen, soDienThoai, email, diemDonId, diemTraId };
}

async function luuThongTinK05(ma, phien, body) {
  if (!maHopLe(ma)) {
    throw new AppError(400, 'MA_KHONG_HOP_LE', 'Mã đặt chỗ không hợp lệ.');
  }

  const duLieu = kiemTraDuLieu(body);

  return db.giaoDich(async (client) => {
    // Tuân thủ thứ tự khóa: chuyến -> đặt chỗ.
    const { rows: thamChieu } = await client.query(
      'SELECT chuyen_id FROM dat_cho WHERE ma_dat_cho = $1',
      [ma]
    );

    if (!thamChieu.length) {
      throw new AppError(404, 'KHONG_TIM_THAY_DAT_CHO', 'Không tìm thấy đặt chỗ.');
    }

    const { rows: chuyenRows } = await client.query(
      `SELECT id, trang_thai, gio_khoi_hanh
       FROM chuyen WHERE id = $1 FOR UPDATE`,
      [thamChieu[0].chuyen_id]
    );

    if (
      !chuyenRows.length ||
      chuyenRows[0].trang_thai !== 'active' ||
      new Date(chuyenRows[0].gio_khoi_hanh).getTime() <= Date.now()
    ) {
      throw new AppError(409, 'CHUYEN_KHONG_HOP_LE', 'Chuyến không còn nhận đặt vé.');
    }

    const { rows } = await client.query(
      `SELECT id, ma_dat_cho AS "maDatCho",
              chuyen_id AS "chuyenId",
              nguoi_dung_id AS "nguoiDungId",
              trang_thai AS "trangThai",
              giu_den AS "giuDen"
       FROM dat_cho WHERE ma_dat_cho = $1 FOR UPDATE`,
      [ma]
    );

    const datCho = rows[0];

    if (!datCho) {
      throw new AppError(404, 'KHONG_TIM_THAY_DAT_CHO', 'Không tìm thấy đặt chỗ.');
    }

    kiemTraQuyen(datCho, phien);
    kiemTraConHan(datCho);

    const { rows: diemRows } = await client.query(
      `SELECT id, thu_tu AS "thuTu", loai
       FROM chuyen_diem_dung
       WHERE chuyen_id = $1 AND id = ANY($2::integer[])`,
      [datCho.chuyenId, [duLieu.diemDonId, duLieu.diemTraId]]
    );

    const don = diemRows.find(x => x.id === duLieu.diemDonId);
    const tra = diemRows.find(x => x.id === duLieu.diemTraId);

    if (
      !don || !tra ||
      !['don', 'ca_hai'].includes(don.loai) ||
      !['tra', 'ca_hai'].includes(tra.loai) ||
      don.thuTu >= tra.thuTu
    ) {
      throw new AppError(
        400, 'DIEM_DUNG_KHONG_HOP_LE',
        'Điểm đón/trả phải thuộc chuyến và đúng thứ tự.'
      );
    }

    await client.query(
      `UPDATE dat_cho
       SET ho_ten = $2,
           so_dien_thoai = $3,
           email = $4,
           diem_don_id = $5,
           diem_tra_id = $6
       WHERE id = $1`,
      [
        datCho.id,
        duLieu.hoTen,
        duLieu.soDienThoai,
        duLieu.email,
        duLieu.diemDonId,
        duLieu.diemTraId,
      ]
    );

    return {
      maDatCho: ma,
      trangThai: 'pending',
      daLuuThongTin: true,
      duongDanTiepTheo: `/thanh-toan/${ma}`,
    };
  });
}

module.exports = { layThongTinK05, luuThongTinK05 };
