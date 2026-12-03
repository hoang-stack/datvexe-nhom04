// Module chuyen (Trúc Đào): handler cho từng trang.
// Handler đọc yêu cầu, gọi hàm trong truy-van.js (hoặc dung-chung.js của module khác),
// rồi res.render('chuyen/views/<ten-view>', { ... }) hoặc res.json(...).
// Express 5 tự bắt lỗi của hàm async, không cần try/catch chỉ để gọi next(loi).

const { z } = require('zod');
const db = require('../../db');
const AppError = require('../../lib/AppError');
const phanTrang = require('../../lib/phan-trang');
const { guiMail } = require('../../lib/mail');
const { ngayGio } = require('../../lib/dinh-dang');
const { TRANG_THAI, nhanTrangThai, mauTrangThai } = require('../../lib/trang-thai');
const {
  layTuyenHoatDong,
  layTuyenTheoId,
  layXeHoatDong,
  layDanhSachDiemDung,
  timDiaDiem,
} = require('../danh-muc/dung-chung');
const { demGheConTrong, huyMoiDatChoCuaChuyen } = require('../dat-ve/dung-chung');
const { layChinhSach, layKhuyenMaiDangChay, layTinMoi } = require('../noi-dung/dung-chung');
const truyVan = require('./truy-van');
const { timTuyenKhop, timChuyen, layChuyen, layDiemDungCuaChuyen } = require('./dung-chung');

const homNayVietNam = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());

// ---------- K01 Trang chủ & gợi ý địa điểm ----------

async function trangChu(req, res) {
  const homNay = homNayVietNam();
  const [dsTuyen, khuyenMai, tinMoi] = await Promise.all([
    layTuyenHoatDong(),
    layKhuyenMaiDangChay(),
    layTinMoi(3),
  ]);
  const tuyenPhoBien = dsTuyen.slice(0, 6).map((t) => ({
    ...t,
    url: `/tim-chuyen?diemDi=${encodeURIComponent(t.tinhDi)}&diemDen=${encodeURIComponent(t.tinhDen)}&ngay=${homNay}`,
  }));
  res.render('chuyen/views/trang-chu', {
    tieuDe: 'Trang chủ',
    homNay,
    tuyenPhoBien,
    khuyenMai,
    tinMoi,
    js: ['/js/trang-chu.js'],
  });
}

async function goiYDiaDiem(req, res) {
  const q = String(req.query.q ?? '').trim();
  if (q.length < 1) return res.json([]);
  return res.json(await timDiaDiem(q));
}

// ---------- K02 Tìm chuyến (bộ lọc, sắp xếp, AJAX, gợi ý ngày gần nhất) ----------

const schemaTimChuyen = z.object({
  diemDi: z.string().trim().min(1),
  diemDen: z.string().trim().min(1),
  ngay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const KHUNG_GIO = ['sang', 'chieu', 'toi', 'dem'];
const SAP_XEP = ['gio_som', 'gia_thap', 'gia_cao', 'nhieu_ghe'];

const DS_KHUNG_GIO = [
  { giaTri: 'sang', nhan: 'Sáng (05:00–11:59)' },
  { giaTri: 'chieu', nhan: 'Chiều (12:00–17:59)' },
  { giaTri: 'toi', nhan: 'Tối (18:00–21:59)' },
  { giaTri: 'dem', nhan: 'Đêm (22:00–04:59)' },
];

const DS_SAP_XEP = [
  { giaTri: 'gio_som', nhan: 'Giờ chạy sớm nhất' },
  { giaTri: 'gia_thap', nhan: 'Giá thấp đến cao' },
  { giaTri: 'gia_cao', nhan: 'Giá cao đến thấp' },
  { giaTri: 'nhieu_ghe', nhan: 'Nhiều ghế trống nhất' },
];

function docBoLoc(query) {
  const soTien = (v) => (/^\d{1,9}$/.test(v ?? '') ? Number(v) : '');
  return {
    khungGio: KHUNG_GIO.includes(query.khungGio) ? query.khungGio : '',
    giaTu: soTien(query.giaTu),
    giaDen: soTien(query.giaDen),
    loaiXe: String(query.loaiXe ?? '')
      .trim()
      .slice(0, 40),
    sapXep: SAP_XEP.includes(query.sapXep) ? query.sapXep : 'gio_som',
  };
}

function taoUrlTimChuyen({ diemDi, diemDen, ngay }) {
  const p = new URLSearchParams({ diemDi, diemDen, ngay });
  return `/tim-chuyen?${p.toString()}`;
}

/** K02: form tìm chuyến + bộ lọc, sắp xếp, gợi ý ngày gần nhất; hỗ trợ AJAX */
async function timChuyenTrang(req, res) {
  const homNay = homNayVietNam();
  const duLieu = {
    diemDi: String(req.query.diemDi ?? '').trim(),
    diemDen: String(req.query.diemDen ?? '').trim(),
    ngay: String(req.query.ngay ?? '').trim(),
  };
  const loc = docBoLoc(req.query);
  const daTim = Boolean(duLieu.diemDi || duLieu.diemDen || duLieu.ngay);
  const hopLe = schemaTimChuyen.safeParse(duLieu).success;
  const ngayDaQua = /^\d{4}-\d{2}-\d{2}$/.test(duLieu.ngay) && duLieu.ngay < homNay;
  const loi = {};
  if (daTim && (!hopLe || ngayDaQua)) {
    if (!duLieu.diemDi) loi.diemDi = 'Vui lòng nhập điểm đi';
    if (!duLieu.diemDen) loi.diemDen = 'Vui lòng nhập điểm đến';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(duLieu.ngay)) loi.ngay = 'Vui lòng chọn ngày đi';
    else if (ngayDaQua) loi.ngay = 'Ngày đi không được ở quá khứ';
  }

  const duDieuKien = hopLe && !ngayDaQua;
  const coBoLoc = Boolean(loc.khungGio || loc.giaTu !== '' || loc.giaDen !== '' || loc.loaiXe);

  let danhSach = [];
  let ngayGoiY = null;
  let urlNgayGoiY = '';
  if (duDieuKien) {
    danhSach = await timChuyen({ ...duLieu, loc, sapXep: loc.sapXep });
    if (!danhSach.length && !coBoLoc) {
      const tuyenKhop = await timTuyenKhop(duLieu.diemDi, duLieu.diemDen);
      const ngayGan = await truyVan.timNgayGanNhatTheoTuyen(
        tuyenKhop.map((t) => t.id),
        duLieu.ngay,
      );
      if (ngayGan && ngayGan !== duLieu.ngay) {
        const chuyenNgayGan = await timChuyen({ ...duLieu, ngay: ngayGan });
        if (chuyenNgayGan.length > 0) {
          ngayGoiY = ngayGan;
          urlNgayGoiY = taoUrlTimChuyen({ ...duLieu, ngay: ngayGan });
        }
      }
    }
  }

  const duLieuKetQua = {
    daTim: duDieuKien,
    danhSach,
    coBoLoc,
    urlBoLoc: duDieuKien ? taoUrlTimChuyen(duLieu) : '/tim-chuyen',
    ngayGoiY,
    urlNgayGoiY,
  };

  res.vary('X-Requested-With');
  if (req.get('X-Requested-With') === 'XMLHttpRequest') {
    return res.render('chuyen/views/partials/ket-qua-tim', { layout: false, ...duLieuKetQua });
  }

  const dsLoaiXe = [...new Set((await layXeHoatDong()).map((x) => x.loaiXe).filter(Boolean))];
  return res.render('chuyen/views/tim-chuyen', {
    tieuDe: 'Tìm chuyến',
    homNay,
    duLieu,
    loc,
    loi,
    dsKhungGio: DS_KHUNG_GIO,
    dsSapXep: DS_SAP_XEP,
    dsLoaiXe,
    js: ['/js/tim-chuyen.js'],
    ...duLieuKetQua,
  });
}

// ---------- K03 Chi tiết chuyến ----------

const NHAN_DIEM_DUNG = {
  don: { nhanLoai: 'Đón', lopNhan: 'bg-primary-subtle text-primary-emphasis' },
  tra: { nhanLoai: 'Trả', lopNhan: 'bg-success-subtle text-success-emphasis' },
  ca_hai: { nhanLoai: 'Đón/Trả', lopNhan: 'bg-info-subtle text-info-emphasis' },
};

/** Rút gọn 1-2 câu văn bản thuần từ nội dung chính sách */
function tomTatNoiDung(noiDung) {
  const vanBan = String(noiDung ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!vanBan) {
    return 'Hành khách có thể hủy vé trước giờ khởi hành theo quy định của nhà xe.';
  }
  const cau = vanBan.split(/(?<=[.!?])\s+/).filter(Boolean);
  return cau.slice(0, 2).join(' ');
}

/** K03: Chi tiết chuyến cho khách */
async function chiTietChuyen(req, res) {
  const id = docId(req);
  const chuyen = await layChuyen(id);
  if (!chuyen || chuyen.trangThai === 'draft') {
    throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy chuyến');
  }

  const [diemDungRaw, soGheCon, chinhSach] = await Promise.all([
    layDiemDungCuaChuyen(id),
    demGheConTrong(id),
    layChinhSach('huy-ve'),
  ]);

  const diemDung = diemDungRaw.map((d) => ({
    ...d,
    ...(NHAN_DIEM_DUNG[d.loai] ?? NHAN_DIEM_DUNG.ca_hai),
  }));

  const daQuaGio = new Date(chuyen.gioKhoiHanh) <= new Date();
  let lyDoKhoa = '';
  if (chuyen.trangThai === 'cancelled') lyDoKhoa = 'Chuyến đã hủy';
  else if (chuyen.trangThai !== 'active' || daQuaGio) lyDoKhoa = 'Chuyến đã khởi hành';
  else if (soGheCon <= 0) lyDoKhoa = 'Đã hết ghế';

  res.render('chuyen/views/chi-tiet-chuyen', {
    tieuDe: chuyen.tuyen
      ? `${chuyen.tuyen.benDi.ten} → ${chuyen.tuyen.benDen.ten}`
      : `Chi tiết chuyến #${chuyen.id}`,
    chuyen,
    diemDung,
    soGheCon,
    coTheDat: !lyDoKhoa,
    lyDoKhoa,
    tomTatChinhSach: tomTatNoiDung(chinhSach?.noiDung),
  });
}

// ---------- Q06 Chuyến và lập lịch ----------

const DUONG_DAN = '/quan-tri/chuyen';
const DS_TRANG_THAI = Object.entries(TRANG_THAI.chuyen).map(([giaTri, { nhan }]) => ({
  giaTri,
  nhan,
}));

const docId = (req) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy chuyến');
  }
  return id;
};

const nhanTuyen = (t) => (t ? `${t.maTuyen}: ${t.benDi} → ${t.benDen}` : '');

/** Gắn tên tuyến và biển số vào từng chuyến (tuyến, xe là bảng của Phúc nên lấy qua hàm dùng chung) */
async function ghepTen(dsChuyen) {
  const tuyen = new Map((await layTuyenHoatDong()).map((t) => [t.id, t]));
  for (const id of new Set(dsChuyen.map((c) => c.tuyenId))) {
    if (!tuyen.has(id)) tuyen.set(id, await layTuyenTheoId(id)); // tuyến đã ngừng khai thác
  }
  const xe = new Map((await layXeHoatDong()).map((x) => [x.id, x]));
  return dsChuyen.map((c) => ({
    ...c,
    tenTuyen: nhanTuyen(tuyen.get(c.tuyenId)),
    maTuyen: tuyen.get(c.tuyenId)?.maTuyen ?? `#${c.tuyenId}`,
    bienSo: c.xeId ? (xe.get(c.xeId)?.bienSo ?? `Xe #${c.xeId}`) : null,
  }));
}

async function danhSach(req, res) {
  const dsTuyen = await layTuyenHoatDong();
  const tuyenId = dsTuyen.some((t) => String(t.id) === req.query.tuyenId)
    ? Number(req.query.tuyenId)
    : 0;
  const trangThai = DS_TRANG_THAI.some((t) => t.giaTri === req.query.trangThai)
    ? req.query.trangThai
    : '';
  const ngayLoc = /^\d{4}-\d{2}-\d{2}$/.test(req.query.ngay ?? '') ? req.query.ngay : '';
  const loc = { tuyenId, trangThai, ngay: ngayLoc };
  const pt = phanTrang({
    tong: await truyVan.demChuyen(loc),
    trang: req.query.trang,
    moiTrang: 10,
    duongDan: req.path,
    query: req.query,
  });
  res.render('chuyen/views/chuyen-danh-sach', {
    layout: 'quan-tri',
    tieuDe: 'Chuyến và lịch chạy',
    tuyenId,
    ngayLoc,
    dsTuyen: dsTuyen.map((t) => ({ giaTri: t.id, nhan: nhanTuyen(t) })),
    dsTrangThai: DS_TRANG_THAI,
    danhSach: await ghepTen(await truyVan.danhSachChuyen(loc, pt)),
    phanTrang: pt,
  });
}

/** Dữ liệu chung cho form tạo và sửa chuyến */
async function duLieuForm(req) {
  const laSua = Boolean(req.params.id);
  const chuyen = laSua ? await truyVan.layChuyenQuanTri(docId(req)) : null;
  if (laSua && !chuyen) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy chuyến');
  const dsXe = await layXeHoatDong();
  return {
    layout: 'quan-tri',
    tieuDe: laSua ? 'Sửa chuyến' : 'Tạo chuyến',
    duongDanCha: [{ ten: 'Chuyến và lịch chạy', url: DUONG_DAN }],
    laSua,
    chuyen,
    tenTuyen: chuyen ? nhanTuyen(await layTuyenTheoId(chuyen.tuyenId)) : '',
    hanhDong: laSua ? `${DUONG_DAN}/${req.params.id}` : DUONG_DAN,
    dsTuyen: (await layTuyenHoatDong()).map((t) => ({ giaTri: t.id, nhan: nhanTuyen(t) })),
    dsXe: dsXe.map((x) => ({
      giaTri: x.id,
      nhan: `${x.bienSo} - ${x.loaiXe} (${x.tongGhe} chỗ)`,
    })),
  };
}

async function formThem(req, res) {
  res.render('chuyen/views/chuyen-form', await duLieuForm(req));
}

async function duLieuFormHangLoat() {
  return {
    layout: 'quan-tri',
    tieuDe: 'Lập lịch hàng loạt',
    duongDanCha: [{ ten: 'Chuyến và lịch chạy', url: DUONG_DAN }],
    dsTuyen: (await layTuyenHoatDong()).map((t) => ({ giaTri: t.id, nhan: nhanTuyen(t) })),
  };
}

async function formHangLoat(req, res) {
  res.render('chuyen/views/chuyen-hang-loat', await duLieuFormHangLoat());
}

async function themHangLoat(req, res) {
  const { tuyenId, tuNgay, denNgay, cacGio, giaVe } = req.duLieu;
  const tuyen = await layTuyenTheoId(tuyenId);
  if (!tuyen || tuyen.trangThai !== 'hoat_dong') {
    return res.status(400).render('chuyen/views/chuyen-hang-loat', {
      ...(await duLieuFormHangLoat()),
      loi: { tuyenId: 'Tuyến này đã ngừng khai thác hoặc không tồn tại' },
      duLieu: req.body,
    });
  }

  const soNgay =
    Math.round((new Date(`${denNgay}T00:00:00Z`) - new Date(`${tuNgay}T00:00:00Z`)) / 86400000) + 1;
  const tongDuKien = soNgay * cacGio.length;
  const ids = await truyVan.themChuyenHangLoat({
    tuyenId,
    tuNgay,
    denNgay,
    thoiGianPhut: tuyen.thoiGianDuKienPhut,
    giaVe: giaVe ?? tuyen.giaCoBan,
    cacGio,
    diemDung: await layDanhSachDiemDung(tuyenId),
  });
  const daTao = ids.length;
  const boQua = Math.max(tongDuKien - daTao, 0);
  req.thongBao(
    'thanh-cong',
    `Đã tạo ${daTao} chuyến nháp, bỏ qua ${boQua} chuyến trùng hoặc đã qua giờ`,
  );
  return res.redirect(DUONG_DAN);
}

async function formSua(req, res) {
  const du = await duLieuForm(req);
  if (du.chuyen.trangThai !== 'draft') {
    req.thongBao('loi', 'Chỉ sửa được chuyến nháp. Chuyến đã mở bán thì hủy rồi tạo chuyến mới.');
    return res.redirect(`${DUONG_DAN}/${du.chuyen.id}`);
  }
  res.render('chuyen/views/chuyen-form', du);
}

async function baoLoiForm(req, res, loi) {
  res
    .status(400)
    .render('chuyen/views/chuyen-form', { ...(await duLieuForm(req)), loi, duLieu: req.body });
}

/** Kiểm tra xe có đang hoạt động không; trả thông báo lỗi hoặc null */
async function loiXe(xeId) {
  if (!xeId) return null;
  const dsXe = await layXeHoatDong();
  return dsXe.some((x) => x.id === xeId) ? null : 'Xe này đang bảo trì hoặc không tồn tại';
}

const loiTrungGio = (loi) =>
  loi.constraint === 'chuyen_xe_khong_chong_gio' ? 'Xe này đã có chuyến khác trùng giờ' : null;

async function them(req, res) {
  const { tuyenId, xeId = null, gioKhoiHanh } = req.duLieu;
  const tuyen = await layTuyenTheoId(tuyenId);
  if (!tuyen || tuyen.trangThai !== 'hoat_dong') {
    return baoLoiForm(req, res, { tuyenId: 'Tuyến này đã ngừng khai thác hoặc không tồn tại' });
  }
  const loiChonXe = await loiXe(xeId);
  if (loiChonXe) return baoLoiForm(req, res, { xeId: loiChonXe });

  let id;
  try {
    id = await truyVan.themChuyen({
      tuyenId,
      xeId,
      gioKhoiHanhNhap: gioKhoiHanh,
      giaVe: req.duLieu.giaVe ?? tuyen.giaCoBan,
      thoiGianPhut: tuyen.thoiGianDuKienPhut,
      diemDung: await layDanhSachDiemDung(tuyenId),
    });
  } catch (loi) {
    const thongBao = loiTrungGio(loi);
    if (!thongBao) throw loi;
    return baoLoiForm(req, res, { xeId: thongBao });
  }
  req.thongBao('thanh-cong', 'Đã tạo chuyến nháp. Kiểm tra xe, điểm dừng rồi bấm Mở bán.');
  res.redirect(`${DUONG_DAN}/${id}`);
}

async function sua(req, res) {
  const id = docId(req);
  const cu = await truyVan.layChuyenQuanTri(id);
  if (!cu) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy chuyến');
  if (cu.trangThai !== 'draft') {
    req.thongBao('loi', 'Chỉ sửa được chuyến nháp');
    return res.redirect(`${DUONG_DAN}/${id}`);
  }
  const { xeId = null, gioKhoiHanh } = req.duLieu;
  const tuyen = await layTuyenTheoId(cu.tuyenId);
  const loiChonXe = await loiXe(xeId);
  if (loiChonXe) return baoLoiForm(req, res, { xeId: loiChonXe });
  try {
    await truyVan.suaChuyenNhap(id, {
      xeId,
      gioKhoiHanhNhap: gioKhoiHanh,
      giaVe: req.duLieu.giaVe ?? tuyen.giaCoBan,
      thoiGianPhut: tuyen.thoiGianDuKienPhut,
      diemDung: await layDanhSachDiemDung(cu.tuyenId),
    });
  } catch (loi) {
    const thongBao = loiTrungGio(loi);
    if (!thongBao) throw loi;
    return baoLoiForm(req, res, { xeId: thongBao });
  }
  req.thongBao('thanh-cong', 'Đã lưu chuyến. Giờ đến và giờ ở các điểm dừng đã tính lại.');
  res.redirect(`${DUONG_DAN}/${id}`);
}

/** Dữ liệu trang chi tiết; cũng dùng khi form hủy chuyến báo lỗi */
async function duLieuChiTiet(req) {
  const chuyen = await truyVan.layChuyenQuanTri(docId(req));
  if (!chuyen) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy chuyến');
  const [tuyen, dsXe, diemTuyen, diemChuyen] = await Promise.all([
    layTuyenTheoId(chuyen.tuyenId),
    layXeHoatDong(),
    layDanhSachDiemDung(chuyen.tuyenId),
    truyVan.layDiemDungCuaChuyen(chuyen.id),
  ]);
  const tenDiem = new Map(diemTuyen.map((d) => [d.diemId, d]));
  const xe = dsXe.find((x) => x.id === chuyen.xeId);
  const gioDiMs = new Date(chuyen.gioKhoiHanh).getTime();
  return {
    layout: 'quan-tri',
    tieuDe: `Chuyến ${tuyen?.maTuyen ?? ''} #${chuyen.id}`,
    duongDanCha: [{ ten: 'Chuyến và lịch chạy', url: DUONG_DAN }],
    chuyen,
    tuyen,
    tenTuyen: nhanTuyen(tuyen),
    xe: chuyen.xeId ? (xe ?? { bienSo: `Xe #${chuyen.xeId}` }) : null,
    diemDung: diemChuyen.map((d, idx) => ({
      ...d,
      ten: tenDiem.get(d.diemId)?.ten ?? `Điểm #${d.diemId}`,
      diaChi: tenDiem.get(d.diemId)?.diaChi ?? '',
      phutTuLucDi: Math.max(0, Math.round((new Date(d.gioDuKien).getTime() - gioDiMs) / 60000)),
      laDauCuoi: idx === 0 || idx === diemChuyen.length - 1,
    })),
    laNhap: chuyen.trangThai === 'draft',
    laDangChay: chuyen.trangThai === 'departed',
    coTheHuy: ['draft', 'active'].includes(chuyen.trangThai),
    js: ['/js/chuyen-chi-tiet.js'],
  };
}

async function chiTiet(req, res) {
  res.render('chuyen/views/chuyen-chi-tiet', await duLieuChiTiet(req));
}

/** Chép lại điểm dừng mặc định của tuyến (khi Phúc đổi điểm dừng của tuyến sau lúc tạo chuyến) */
async function datLaiDiemDung(req, res) {
  const id = docId(req);
  const chuyen = await truyVan.layChuyenQuanTri(id);
  if (!chuyen) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy chuyến');
  const ok = await truyVan.datLaiDiemDung(id, await layDanhSachDiemDung(chuyen.tuyenId));
  if (ok) req.thongBao('thanh-cong', 'Đã chép lại điểm dừng từ tuyến');
  else req.thongBao('loi', 'Chỉ đổi được điểm dừng khi chuyến còn là nháp');
  res.redirect(`${DUONG_DAN}/${id}`);
}

const mangChuoi = (v) => (Array.isArray(v) ? v : v !== undefined && v !== null ? [v] : []);

/** Sửa điểm dừng của chuyến khi còn draft: bỏ bớt điểm giữa và chỉnh số phút từ lúc đi */
async function suaDiemDung(req, res) {
  const id = docId(req);
  const chuyen = await truyVan.layChuyenQuanTri(id);
  if (!chuyen) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy chuyến');
  if (chuyen.trangThai !== 'draft') {
    req.thongBao('loi', 'Chỉ sửa được điểm dừng khi chuyến còn là nháp');
    return res.redirect(`${DUONG_DAN}/${id}`);
  }

  const diemHienTai = await truyVan.layDiemDungCuaChuyen(id);
  if (diemHienTai.length < 2) {
    req.thongBao('loi', 'Chuyến chưa đủ điểm dừng, hãy chép lại từ tuyến');
    return res.redirect(`${DUONG_DAN}/${id}`);
  }

  const diemIds = mangChuoi(req.body.diemId).map(Number);
  const phuts = mangChuoi(req.body.phutTuLucDi).map(Number);
  const giuSet = new Set(mangChuoi(req.body.giu).map(Number));

  const idDau = diemHienTai[0].diemId;
  const idCuoi = diemHienTai[diemHienTai.length - 1].diemId;
  if (!giuSet.has(idDau) || !giuSet.has(idCuoi)) {
    req.thongBao('loi', 'Không thể bỏ bến đầu và bến cuối');
    return res.redirect(`${DUONG_DAN}/${id}`);
  }

  const phutTheoDiem = new Map();
  for (let i = 0; i < diemIds.length; i += 1) {
    const phut = phuts[i];
    if (!Number.isInteger(phut) || phut < 0 || phut > 2880) {
      req.thongBao('loi', 'Số phút từ lúc đi phải là số nguyên từ 0 đến 2880');
      return res.redirect(`${DUONG_DAN}/${id}`);
    }
    phutTheoDiem.set(diemIds[i], phut);
  }

  const diemMoi = diemHienTai
    .filter((d) => giuSet.has(d.diemId))
    .map((d, idx) => ({
      diemId: d.diemId,
      thuTu: idx + 1,
      phutTuLucDi: phutTheoDiem.get(d.diemId) ?? 0,
      loai: d.loai,
    }));

  if (diemMoi.length < 2) {
    req.thongBao('loi', 'Chuyến cần ít nhất 2 điểm dừng (bến đầu và bến cuối)');
    return res.redirect(`${DUONG_DAN}/${id}`);
  }

  const ok = await truyVan.datLaiDiemDung(id, diemMoi);
  if (ok) req.thongBao('thanh-cong', 'Đã cập nhật điểm dừng và tính lại giờ dự kiến');
  else req.thongBao('loi', 'Chỉ sửa được điểm dừng khi chuyến còn là nháp');
  return res.redirect(`${DUONG_DAN}/${id}`);
}

/** Kiểm tra và mở bán chuyến; trả thông báo lỗi nếu không hợp lệ, hoặc null nếu thành công */
async function thucHienMoBan(id) {
  const chuyen = await truyVan.layChuyenQuanTri(id);
  if (!chuyen) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy chuyến');
  if (chuyen.trangThai !== 'draft') return 'Chỉ chuyến nháp mới mở bán được';
  if (!chuyen.xeId) return 'Chưa gán xe, chọn xe ở bước Sửa rồi mở bán';
  if (await loiXe(chuyen.xeId)) return 'Xe của chuyến đang bảo trì, hãy chọn xe khác';
  if (new Date(chuyen.gioKhoiHanh) <= new Date()) {
    return 'Giờ khởi hành đã qua, sửa giờ rồi mở bán';
  }
  if ((await truyVan.layDiemDungCuaChuyen(id)).length < 2) {
    return 'Chuyến cần ít nhất 2 điểm dừng (điểm đầu và điểm cuối)';
  }
  if (!(await truyVan.moBan(id))) return 'Không mở bán được, vui lòng tải lại trang';
  return null;
}

async function moBan(req, res) {
  const id = docId(req);
  const loi = await thucHienMoBan(id);
  if (loi) {
    req.thongBao('loi', loi);
    return res.redirect(`${DUONG_DAN}/${id}`);
  }
  req.thongBao('thanh-cong', 'Đã mở bán chuyến');
  return res.redirect(`${DUONG_DAN}/${id}`);
}

async function apiMoBan(req, res) {
  const id = docId(req);
  const loi = await thucHienMoBan(id);
  if (loi) throw new AppError(409, 'KHONG_MO_BAN_DUOC', loi);
  return res.json({
    id,
    trangThai: 'active',
    nhan: nhanTrangThai('chuyen', 'active'),
    mau: mauTrangThai('chuyen', 'active'),
    thongBao: 'Đã mở bán chuyến',
  });
}

async function denNoi(req, res) {
  const id = docId(req);
  const ok = await truyVan.danhDauDenNoi(id);
  if (!ok) {
    throw new AppError(
      409,
      'CHUYEN_CHUA_KHOI_HANH',
      'Chỉ chuyến đang chạy mới đánh dấu đã đến nơi được',
    );
  }
  req.thongBao('thanh-cong', 'Đã đánh dấu chuyến hoàn thành');
  return res.redirect(`${DUONG_DAN}/${id}`);
}

async function apiDenNoi(req, res) {
  const id = docId(req);
  const ok = await truyVan.danhDauDenNoi(id);
  if (!ok) {
    throw new AppError(
      409,
      'CHUYEN_CHUA_KHOI_HANH',
      'Chỉ chuyến đang chạy mới đánh dấu đã đến nơi được',
    );
  }
  return res.json({
    id,
    trangThai: 'completed',
    nhan: nhanTrangThai('chuyen', 'completed'),
    mau: mauTrangThai('chuyen', 'completed'),
    thongBao: 'Đã đánh dấu chuyến hoàn thành',
  });
}

const thoatHtml = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

/** Hủy chuyến: đổi trạng thái và hủy mọi đặt chỗ trong CÙNG một giao dịch, rồi mới gửi email */
async function huy(req, res) {
  const id = docId(req);
  const { lyDo } = req.duLieu;
  let chuyen;
  let khachBiHuy = [];
  await db.giaoDich(async (client) => {
    chuyen = await truyVan.khoaChuyen(client, id);
    if (!chuyen) throw new AppError(404, 'KHONG_TIM_THAY', 'Không tìm thấy chuyến');
    if (!['draft', 'active'].includes(chuyen.trangThai)) {
      throw new AppError(
        409,
        'CHUYEN_KHONG_HUY_DUOC',
        'Chuyến đã xuất bến, hoàn thành hoặc đã hủy nên không hủy được',
      );
    }
    await truyVan.datDaHuy(client, id, lyDo);
    if (chuyen.trangThai === 'active') {
      khachBiHuy = await huyMoiDatChoCuaChuyen(id, { client });
    }
  });

  // Email gửi sau khi giao dịch thành công; lỗi gửi một email không làm hỏng việc hủy
  const tenTuyen = nhanTuyen(await layTuyenTheoId(chuyen.tuyenId));
  let daBao = 0;
  for (const khach of khachBiHuy) {
    try {
      await guiMail({
        den: khach.email,
        tieuDe: `Chuyến xe ngày ${ngayGio(chuyen.gioKhoiHanh)} đã bị hủy (mã ${khach.maDatCho})`,
        html: `<p>Chào ${thoatHtml(khach.hoTen)},</p>
          <p>Chuyến ${thoatHtml(tenTuyen)} khởi hành lúc ${thoatHtml(ngayGio(chuyen.gioKhoiHanh))}
          đã bị hủy. Lý do: ${thoatHtml(lyDo)}.</p>
          <p>Đặt chỗ <strong>${thoatHtml(khach.maDatCho)}</strong> được hoàn 100%
          (${thoatHtml(Number(khach.soTienHoan).toLocaleString('vi-VN'))} ₫).
          Chúng tôi xin lỗi vì sự bất tiện này.</p>`,
      });
      daBao += 1;
    } catch {
      // bỏ qua: khách vẫn thấy đặt chỗ đã hủy trong tài khoản
    }
  }
  req.thongBao(
    'thanh-cong',
    khachBiHuy.length
      ? `Đã hủy chuyến, hủy ${khachBiHuy.length} đặt chỗ và gửi email cho ${daBao} khách`
      : 'Đã hủy chuyến',
  );
  res.redirect(`${DUONG_DAN}/${id}`);
}

module.exports = {
  trangChu,
  goiYDiaDiem,
  timChuyenTrang,
  chiTietChuyen,
  danhSach,
  duLieuForm,
  duLieuFormHangLoat,
  duLieuChiTiet,
  formThem,
  formHangLoat,
  formSua,
  them,
  themHangLoat,
  sua,
  chiTiet,
  suaDiemDung,
  datLaiDiemDung,
  moBan,
  apiMoBan,
  denNoi,
  apiDenNoi,
  huy,
};
