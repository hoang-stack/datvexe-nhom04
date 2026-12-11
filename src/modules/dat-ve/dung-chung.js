// Module dat-ve (Thịnh): hàm cung cấp cho module khác.
//
// BẢN TẠM: trả dữ liệu mẫu đúng định dạng để người gọi làm trước (hạn bản tạm: 21/11).
// Thịnh thay phần thân hàm bằng truy vấn thật, GIỮ NGUYÊN tên hàm, tham số và định dạng trả về.
//
// Hàm có ghi dữ liệu nhận thêm tham số cuối `{ client }` (tùy chọn): khi người gọi đang ở trong
// db.giaoDich(...) thì truyền client vào để cùng một giao dịch (ví dụ Trúc Đào hủy chuyến).

/**
 * Số ghế còn trống của chuyến (ghế pending quá hạn giữ tính là trống), cho K02, K03 (Trúc Đào).
 *
 *
 * */

function khoaChuyen(client, id) {
  return require('../chuyen/dung-chung').khoaChuyen(client, id);
}

function danhSachDatCho(...args) {
  return require('./q07').danhSachDatCho(...args);
}

function layChiTietDatCho(...args) {
  return require('./q07').layChiTietDatCho(...args);
}

const crypto = require('node:crypto');
const db = require('../../db');

const { laySoDoGheCuaXe } = require('../danh-muc/dung-chung');
const AppError = require('../../lib/AppError');
/**
 *
 * @param {number} chuyenId
 * @returns {Promise<number>}
 */

async function demGheConTrong(chuyenId) {
  const id = Number(chuyenId);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return 0;
  }

  // Lấy thông tin chuyến qua module của Trúc Đào.
  const chuyen = await require('../chuyen/dung-chung').layChuyen(id);

  if (!chuyen || !chuyen.xe?.id) {
    return 0;
  }

  // Lấy sơ đồ ghế qua module của Phúc.
  const soDo = await laySoDoGheCuaXe(chuyen.xe.id);

  if (!soDo) {
    return 0;
  }

  const danhSachGhe = new Set(
    soDo.viTri.map((ghe) => ghe.maGhe)
  );

  // Chỉ truy vấn các bảng thuộc module dat-ve.
  const { rows } = await db.query(
    `
      SELECT v.ma_ghe
      FROM ve v
      JOIN dat_cho d ON d.id = v.dat_cho_id
      WHERE v.chuyen_id = $1
        AND (
          (
            v.trang_thai = 'pending'
            AND d.trang_thai = 'pending'
            AND d.giu_den > NOW()
          )
          OR (
            v.trang_thai IN ('paid', 'checked_in')
            AND d.trang_thai IN ('paid', 'checked_in')
          )
        )
    `,
    [id]
  );

  const gheDaChiếm = new Set(
    rows
      .map((row) => row.ma_ghe)
      .filter((maGhe) => danhSachGhe.has(maGhe))
  );

  return danhSachGhe.size - gheDaChiếm.size;
}


/**
 * Hủy một đặt chỗ theo quy tắc: pending hủy lúc nào cũng được; paid chỉ hủy khi còn từ 24 giờ
 * trở lên trước giờ chạy. Dùng cho T06 (Hoàng) và Q07 (Trúc Đào). Sai quy tắc thì ném AppError.
 * @param {string} maDatCho
 * @param {{id:number|null, vaiTro:string}} nguoiHuy  khách vãng lai: { id: null, vaiTro: 'khach' }
 * @param {string} lyDo
 * @param {{client?: import('pg').PoolClient}} [tuyChon]
 * @returns {Promise<{maDatCho:string, trangThai:'cancelled', soTienHoan:number}>}
 */

// Mã chỉ có hiệu lực với đúng đơn, email, trạng thái và số tiền lúc yêu cầu.
function bamMaHuyVangLai(ma, token, email, trangThai, tongTien) {
  return crypto.createHash('sha256')
    .update(JSON.stringify([ma, token, email, trangThai, Number(tongTien)]))
    .digest('hex');
}

async function huyDatCho(maDatCho, nguoiHuy, lyDo, tuyChon = {}) {
  const ma = String(maDatCho || '').trim().toUpperCase();
  let lyDoHopLe = String(lyDo || '').trim();
  const maXacNhan = tuyChon.maXacNhan;
  const laKhachVangLai = typeof maXacNhan === 'string' && /^[A-Za-z0-9_-]{43}$/.test(maXacNhan);

  if (!/^[A-Z0-9]{8}$/.test(ma)) {
    throw new AppError(
      400,
      'MA_DAT_CHO_KHONG_HOP_LE',
      'Mã đặt chỗ không hợp lệ.'
    );
  }

  if (!laKhachVangLai && !lyDoHopLe) {
    throw new AppError(
      400,
      'THIEU_LY_DO_HUY',
      'Vui lòng nhập lý do hủy.'
    );
  }

  const nguoiDungId = Number(nguoiHuy?.id);
  const laNguoiDungHopLe =
    Number.isSafeInteger(nguoiDungId) && nguoiDungId > 0;

  // Tài khoản lấy từ phiên; khách vãng lai phải có mã email được kiểm tra dưới khóa đơn.
  if (!laNguoiDungHopLe && !laKhachVangLai) {
    throw new AppError(
      403,
      'CHUA_XAC_MINH_NGUOI_HUY',
      'Cần xác minh danh tính trước khi hủy đặt chỗ.'
    );
  }

  async function thucHien(client) {
    // Lấy chuyến của đặt chỗ trước, không khóa booking
    // để giữ thứ tự khóa thống nhất: chuyen -> dat_cho -> ve.
    const { rows: thamChieu } = await client.query(
      `
      SELECT chuyen_id
      FROM dat_cho
      WHERE ma_dat_cho = $1
      `,
      [ma]
    );

    if (!thamChieu.length) {
      throw new AppError(
        404,
        'KHONG_TIM_THAY_DAT_CHO',
        'Không tìm thấy đặt chỗ.'
      );
    }

    const chuyenId = thamChieu[0].chuyen_id;

    const chuyen = await khoaChuyen(client, chuyenId);

    if (!chuyen) {
      throw new AppError(
        404,
        'KHONG_TIM_THAY_CHUYEN',
        'Không tìm thấy chuyến xe.'
      );
    }

    const { rows } = await client.query(
      `
      SELECT
        id,
        chuyen_id AS "chuyenId",
        nguoi_dung_id AS "nguoiDungId",
        trang_thai AS "trangThai",
        giu_den AS "giuDen",
        tong_tien AS "tongTien",
        email,
        ma_huy_vang_lai_bam AS "maHuyBam",
        ma_huy_vang_lai_het_han AS "maHuyHetHan",
        ma_huy_vang_lai_ly_do AS "maHuyLyDo"
      FROM dat_cho
      WHERE ma_dat_cho = $1
      FOR UPDATE
      `,
      [ma]
    );

    const datCho = rows[0];

    if (!datCho || datCho.chuyenId !== chuyenId) {
      throw new AppError(
        409,
        'DAT_CHO_DA_THAY_DOI',
        'Đặt chỗ đã thay đổi, vui lòng thử lại.'
      );
    }

    const laQuanTri = laNguoiDungHopLe && nguoiHuy?.vaiTro === 'quan_tri';
    const laChuDon =
      datCho.nguoiDungId !== null &&
      datCho.nguoiDungId === nguoiDungId;

    if (laKhachVangLai) {
      const bam = bamMaHuyVangLai(ma, maXacNhan, datCho.email, datCho.trangThai, datCho.tongTien);
      if (datCho.nguoiDungId !== null || !datCho.maHuyBam ||
          new Date(datCho.maHuyHetHan).getTime() <= Date.now() ||
          datCho.maHuyBam !== bam || !datCho.maHuyLyDo) {
        throw new AppError(403, 'MA_HUY_KHONG_HOP_LE', 'Mã xác nhận hủy không hợp lệ hoặc đã hết hạn.');
      }
      lyDoHopLe = datCho.maHuyLyDo;
    } else if (!laQuanTri && !laChuDon) {
      throw new AppError(
        403,
        'KHONG_CO_QUYEN_HUY',
        'Bạn không có quyền hủy đặt chỗ này.'
      );
    }

    if (!['pending', 'paid'].includes(datCho.trangThai)) {
      throw new AppError(
        409,
        'DAT_CHO_KHONG_THE_HUY',
        'Đặt chỗ không còn ở trạng thái được phép hủy.'
      );
    }

    const hienTai = Date.now();
    if (datCho.trangThai === 'pending' && new Date(datCho.giuDen).getTime() <= hienTai) {
      throw new AppError(409, 'DAT_CHO_KHONG_THE_HUY', 'Đặt chỗ đã hết hạn giữ ghế.');
    }
    let soTienHoan = 0;
    if (datCho.trangThai === 'paid') {
      if (!conHanHuyVe(chuyen.gioKhoiHanh, hienTai)) {
        throw new AppError(409, 'QUA_HAN_HUY_VE',
          'Vé đã thanh toán chỉ được hủy trước giờ chạy ít nhất 24 giờ.');
      }
      if (chuyen.trangThai !== 'active') {
        throw new AppError(409, 'DAT_CHO_KHONG_THE_HUY', 'Chuyến xe không còn mở bán.');
      }
      soTienHoan = tinhTienHoanKhiHuy(datCho.tongTien);
    }

    // Khóa vé cùng thứ tự với đặt chỗ; không hủy đơn có vé đã soát.
    const { rows: danhSachVe } = await client.query(
      'SELECT trang_thai FROM ve WHERE dat_cho_id = $1 ORDER BY id FOR UPDATE',
      [datCho.id],
    );
    if (danhSachVe.some((ve) => ve.trang_thai === 'checked_in')) {
      throw new AppError(409, 'DAT_CHO_KHONG_THE_HUY', 'Đặt chỗ có vé đã soát.');
    }

    await client.query(
      `
      UPDATE ve
      SET trang_thai = 'cancelled'
      WHERE dat_cho_id = $1
        AND trang_thai = $2
      `,
      [datCho.id, datCho.trangThai]
    );

    await client.query(
      `
      UPDATE dat_cho
      SET
        trang_thai = 'cancelled',
        huy_luc = NOW(),
        ly_do_huy = $2,
        so_tien_hoan = $3,
        ma_huy_vang_lai_bam = NULL,
        ma_huy_vang_lai_het_han = NULL,
        ma_huy_vang_lai_ly_do = NULL
      WHERE id = $1
      `,
      [datCho.id, lyDoHopLe, soTienHoan]
    );

    return {
      maDatCho: ma,
      trangThai: 'cancelled',
      soTienHoan,
    };
  }

  if (tuyChon.client) {
    return thucHien(tuyChon.client);
  }

  return db.giaoDich(thucHien);
}


/**
 * Hủy mọi đặt chỗ còn hiệu lực của một chuyến, hoàn 100%. Trúc Đào gọi khi hủy chuyến (Q06),
 * rồi dùng danh sách trả về để gửi email báo khách.
 * @param {number} chuyenId
 * @param {{client?: import('pg').PoolClient}} [tuyChon]
 * @returns {Promise<Array<{maDatCho:string, hoTen:string, email:string, soTienHoan:number}>>}
 */

async function huyMoiDatChoCuaChuyen(chuyenId, tuyChon = {}) {
  const id = Number(chuyenId);

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new AppError(
      400,
      'CHUYEN_ID_KHONG_HOP_LE',
      'Mã chuyến không hợp lệ.'
    );
  }

  async function thucHien(client) {
    const chuyenDaKhoa = await khoaChuyen(client, id);
    if (!chuyenDaKhoa) {
      throw new AppError(404, 'KHONG_TIM_THAY_CHUYEN', 'Không tìm thấy chuyến xe.');
    }
    // Khóa các đặt chỗ hiện còn hiệu lực.
    const { rows: danhSach } = await client.query(
      `
      SELECT
        id,
        ma_dat_cho AS "maDatCho",
        ho_ten AS "hoTen",
        email,
        tong_tien AS "tongTien",
        trang_thai AS "trangThai"
      FROM dat_cho
      WHERE chuyen_id = $1
        AND trang_thai IN ('pending', 'paid', 'checked_in')
      ORDER BY id
      FOR UPDATE
      `,
      [id]
    );

    if (danhSach.length === 0) {
      return [];
    }

    const ids = danhSach.map((d) => d.id);

    // Hủy cả vé đã soát, giữ lại thời điểm và nhân viên đã soát vé.
    await client.query(
      `
      UPDATE ve
      SET trang_thai = 'cancelled'
      WHERE dat_cho_id = ANY($1::integer[])
        AND trang_thai IN ('pending', 'paid', 'checked_in')
      `,
      [ids]
    );

    // Đặt chỗ đã thanh toán được hoàn 100%.
    // Đặt chỗ pending chưa thanh toán: hoàn 0 đồng.
    await client.query(
      `
      UPDATE dat_cho
      SET
        trang_thai = 'cancelled',
        huy_luc = NOW(),
        ly_do_huy = 'Chuyến xe bị hủy',
        so_tien_hoan = CASE
          WHEN trang_thai = 'pending' THEN 0
          ELSE tong_tien
        END
      WHERE id = ANY($1::integer[])
      `,
      [ids]
    );

    return danhSach.map((d) => ({
      maDatCho: d.maDatCho.trim(),
      hoTen: d.hoTen,
      email: d.email,
      soTienHoan: d.trangThai === 'pending' ? 0 : Number(d.tongTien),
    }));
  }

  // Nếu module chuyến đã mở transaction,
  // sử dụng chính client đó.
  if (tuyChon.client) {
    return thucHien(tuyChon.client);
  }

  // Nếu gọi độc lập, mở transaction mới.
  return db.giaoDich(thucHien);
}


/**
 * Tra cứu đặt chỗ bằng mã kèm số điện thoại hoặc email (không chỉ mã, tránh đoán mã).
 * Dùng cho trợ lý ảo (Hoàng).
 * @param {string} ma
 * @param {string} soDienThoaiHoacEmail
 * @returns {Promise<{maDatCho:string, trangThai:string, hoTen:string, chuyenId:number,
 *   tuyen:string, gioKhoiHanh:Date, ghe:string[], tongTien:number} | null>} null nếu không khớp
 */

async function traCuuDatCho(ma, soDienThoaiHoacEmail) {
  if (!ma || !soDienThoaiHoacEmail) return null;

  const { rows } = await db.query(
    `
    SELECT
      d.ma_dat_cho AS "maDatCho",
      d.trang_thai AS "trangThai",
      d.ho_ten AS "hoTen",
      d.chuyen_id AS "chuyenId",
      d.tong_tien AS "tongTien",
      ARRAY(
        SELECT v.ma_ghe
        FROM ve v
        WHERE v.dat_cho_id = d.id
        ORDER BY v.ma_ghe
      ) AS ghe
    FROM dat_cho d
    WHERE d.ma_dat_cho = $1
      AND (
        d.so_dien_thoai = $2
        OR lower(d.email) = lower($2)
      )
    LIMIT 1
    `,
    [ma.trim().toUpperCase(), soDienThoaiHoacEmail.trim()]
  );

  if (!rows.length) return null;

  const datCho = rows[0];

  // Thông tin chuyến phải lấy qua hàm dùng chung của Trúc Đào.
  const chuyen = await require('../chuyen/dung-chung').layChuyen(datCho.chuyenId);
  if (!chuyen) return null;

  return {
    ...datCho,
    tuyen: `${chuyen.tuyen.benDi.ten} → ${chuyen.tuyen.benDen.ten}`,
    gioKhoiHanh: chuyen.gioKhoiHanh,
  };
}


/**
 * Mọi đặt chỗ của một tài khoản, mới nhất trước, cho T06 Lịch sử đặt vé (Hoàng).
 * `coTheHuy` đã tính sẵn theo quy tắc 24 giờ để Hoàng không phải viết lại quy tắc.
 * @param {number} nguoiDungId
 * @returns {Promise<Array<{maDatCho:string, trangThai:string, chuyenId:number, tuyen:string,
 *   gioKhoiHanh:Date, ghe:string[], tongTien:number, coTheHuy:boolean}>>}
 */

async function layDatChoCuaNguoiDung(nguoiDungId) {
  const id = Number(nguoiDungId);

  if (!Number.isSafeInteger(id) || id <= 0) return [];

  const { rows } = await db.query(
    `
    SELECT
      d.ma_dat_cho AS "maDatCho",
      d.trang_thai AS "trangThai",
      d.chuyen_id AS "chuyenId",
      d.tong_tien AS "tongTien",
      d.giu_den AS "giuDen",
      EXISTS (SELECT 1 FROM ve WHERE dat_cho_id = d.id
        AND trang_thai = 'checked_in') AS "daSoat",
      ARRAY(
        SELECT v.ma_ghe
        FROM ve v
        WHERE v.dat_cho_id = d.id
        ORDER BY v.ma_ghe
      ) AS ghe
    FROM dat_cho d
    WHERE d.nguoi_dung_id = $1
    ORDER BY d.tao_luc DESC, d.id DESC
    `,
    [id]
  );

  const ketQua = [];

  for (const { giuDen, daSoat, ...datCho } of rows) {
    const chuyen = await require('../chuyen/dung-chung').layChuyen(datCho.chuyenId);

    if (!chuyen) continue;

    const con24Gio = conHanHuyVe(chuyen.gioKhoiHanh);

    ketQua.push({
      ...datCho,
      tuyen: `${chuyen.tuyen.benDi.ten} → ${chuyen.tuyen.benDen.ten}`,
      gioKhoiHanh: chuyen.gioKhoiHanh,
      coTheHuy:
        !daSoat && ((datCho.trangThai === 'pending' && new Date(giuDen).getTime() > Date.now()) ||
        (datCho.trangThai === 'paid' && chuyen.trangThai === 'active' && con24Gio)),
    });
  }

  return ketQua;
}


// Chính sách nhóm chốt 04/12: đủ 24 giờ, hoàn 90%, làm tròn đến đồng.
function conHanHuyVe(gioKhoiHanh, hienTai = Date.now()) {
  return new Date(gioKhoiHanh).getTime() - hienTai >= 24 * 60 * 60 * 1000;
}

function tinhTienHoanKhiHuy(tongTien) {
  return Math.round(Number(tongTien) * 9 / 10);
}

module.exports = {
  conHanHuyVe,
  tinhTienHoanKhiHuy,
  demGheConTrong,
  huyDatCho,
  bamMaHuyVangLai,
  huyMoiDatChoCuaChuyen,
  traCuuDatCho,
  layDatChoCuaNguoiDung,
  danhSachDatCho,
  layChiTietDatCho,
};
