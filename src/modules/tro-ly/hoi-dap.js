const locHtml = require('sanitize-html');
const { boDau, ngay, ngayGio, tien } = require('../../lib/dinh-dang');
const { nhanTrangThai } = require('../../lib/trang-thai');
const { timDiaDiem } = require('../danh-muc/dung-chung');
const { timChuyen } = require('../chuyen/dung-chung');
const { traCuuDatCho } = require('../dat-ve/dung-chung');
const { timCauHoiTheoTuKhoa, layChinhSach } = require('../noi-dung/dung-chung');

const GOI_Y = ['Tìm chuyến', 'Tra cứu vé', 'Chính sách hủy'];
const DINH_DANG_NGAY = /\b(?:hom nay|ngay mai|(?:ngay )?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?)\b/;
const ALIAS_DIA_DIEM = new Map([
  ['sai gon', 'ho chi minh'],
  ['tphcm', 'ho chi minh'],
  ['tp hcm', 'ho chi minh'],
  ['hcm', 'ho chi minh'],
]);
const chuan = (chuoi) => boDau(chuoi).toLowerCase().trim().replace(/\s+/g, ' ');
const AN_EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/g;
const AN_DIEN_THOAI = /(?<!\d)(?:\+?84|0)(?:[ .-]?\d){9}(?!\d)/g;
const anLienHe = (cauHoi) =>
  cauHoi.replace(AN_EMAIL, '[email]').replace(AN_DIEN_THOAI, '[số điện thoại]');
const chuoiNgay = (moc) => moc.toISOString().slice(0, 10);

function ngayTimChuyen(moTa) {
  const [homNay, thangNay, namNay] = ngay(new Date()).split('/').map(Number);
  const mocHienTai = new Date(Date.UTC(namNay, thangNay - 1, homNay));
  if (!moTa || moTa[0] === 'hom nay') return chuoiNgay(mocHienTai);
  if (moTa[0] === 'ngay mai')
    return chuoiNgay(new Date(Date.UTC(namNay, thangNay - 1, homNay + 1)));

  const ngayNhap = Number(moTa[1]);
  const thangNhap = Number(moTa[2]);
  const daQua = thangNhap < thangNay || (thangNhap === thangNay && ngayNhap < homNay);
  const namNhap = moTa[3] ? Number(moTa[3]) : namNay + Number(daQua);
  const moc = new Date(Date.UTC(namNhap, thangNhap - 1, ngayNhap));
  if (
    moc.getUTCFullYear() !== namNhap ||
    moc.getUTCDate() !== ngayNhap ||
    moc.getUTCMonth() !== thangNhap - 1 ||
    moc < mocHienTai
  )
    return null;
  return chuoiNgay(moc);
}

async function diaDiem(tuKhoa) {
  const ten = ALIAS_DIA_DIEM.get(tuKhoa) ?? tuKhoa;
  const goiY = await timDiaDiem(ten);
  const khop = goiY.find((diaDiem) => chuan(diaDiem.ten) === ten) ?? goiY[0];
  return khop?.loai === 'diem' ? khop.tinhThanh : khop?.ten;
}

async function timTheoCau(chuoi) {
  const moTa = chuoi.match(DINH_DANG_NGAY);
  const tuyen = chuoi
    .slice(0, moTa?.index ?? chuoi.length)
    .replace(/^(?:tim (?:chuyen(?: xe)?|ve)(?: di)? )?(?:tu )?/, '')
    .replace(/\s+vao\s*$/, '')
    .trim();
  const cap = tuyen.match(/^(.+?)\s+(?:di|den|toi|→|->)\s+(.+)$/);
  if (!cap) return null;

  const ngay = ngayTimChuyen(moTa);
  if (!ngay)
    return { noiDung: 'Ngày đi không hợp lệ. Bạn thử nhập hôm nay, ngày mai hoặc ngày/tháng.' };
  const [diemDi, diemDen] = await Promise.all([diaDiem(cap[1].trim()), diaDiem(cap[2].trim())]);
  if (!diemDi || !diemDen) {
    return {
      noiDung: 'Mình chưa tìm thấy điểm đi hoặc điểm đến. Bạn thử gõ tên tỉnh hoặc tên bến xe.',
    };
  }
  const cacChuyen = await timChuyen({ diemDi, diemDen, ngay });
  if (!cacChuyen.length)
    return {
      noiDung: `Chưa có chuyến còn ghế từ ${diemDi} đến ${diemDen} vào ${ngay.split('-').reverse().join('/')}.`,
    };
  return {
    noiDung: `Chuyến từ ${diemDi} đến ${diemDen} còn ghế:`,
    lienKet: cacChuyen.slice(0, 3).map((chuyen) => ({
      url: `/dat-ve/${chuyen.id}/chon-ghe`,
      nhan: `${ngayGio(chuyen.gioKhoiHanh)} · ${tien(chuyen.giaVe)} · ${chuyen.soGheCon} ghế`,
    })),
  };
}

function docMa(cauHoi, choMa) {
  const dsMa = cauHoi.match(/(?<![\p{L}\p{N}])[A-Z0-9]{8}(?![\p{L}\p{N}])/giu) ?? [];
  return dsMa
    .find((ma) => choMa || /\d/.test(ma) || /^[A-F]{8}$/i.test(ma) || ma === ma.toUpperCase())
    ?.toUpperCase();
}

const choMa = () => ({
  noiDung: 'Bạn cho mình mã đặt chỗ gồm 8 chữ cái hoặc chữ số nhé.',
  choTraCuu: { hetHan: Date.now() + 5 * 60_000 },
});

function soDienThoaiHoacEmail(cauHoi) {
  const dienThoai = cauHoi.replace(/[ .-]/g, '').replace(/^\+84/, '0');
  if (/^0\d{9}$/.test(dienThoai)) return dienThoai;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cauHoi) ? cauHoi : null;
}

async function traLoi(cauHoi, trangThai) {
  const chuoi = chuan(cauHoi).replace(/[!?.,]+$/, '');
  if (chuoi === 'tim chuyen' || chuoi === 'tim ve') {
    return { noiDung: 'Bạn nhập điểm đi, điểm đến và ngày. Ví dụ: Sài Gòn đi Đà Lạt ngày mai.' };
  }
  if (/^tra cuu(?: ve| dat cho| don)?$/.test(chuoi)) return choMa();

  const dangTraCuu = trangThai?.hetHan > Date.now() ? trangThai : null;
  const lienHe = dangTraCuu?.ma ? soDienThoaiHoacEmail(cauHoi) : null;
  if (lienHe) {
    const datCho = await traCuuDatCho(dangTraCuu.ma, lienHe);
    if (!datCho) {
      return {
        noiDung:
          'Không tìm thấy đặt chỗ hoặc thông tin liên hệ không khớp. Bạn có thể kiểm tra lại thông tin.',
        choTraCuu: dangTraCuu,
      };
    }
    return {
      noiDung: `${datCho.tuyen} · ${ngayGio(datCho.gioKhoiHanh)} · ${nhanTrangThai('dat_cho', datCho.trangThai)}`,
    };
  }

  const chuyen = await timTheoCau(chuoi);
  if (chuyen) return chuyen;

  const ma = docMa(anLienHe(cauHoi), Boolean(dangTraCuu && !dangTraCuu.ma));
  if (ma) {
    return {
      noiDung: 'Bạn nhập số điện thoại hoặc email đã dùng khi đặt chỗ để xác minh.',
      choTraCuu: { ma, hetHan: Date.now() + 5 * 60_000 },
    };
  }
  if (dangTraCuu?.ma && !/\b(?:chinh sach|hanh ly|hoan tien|huy ve)\b/.test(chuoi)) {
    return {
      noiDung: 'Bạn chỉ cần nhập số điện thoại hoặc email đã dùng khi đặt chỗ.',
      choTraCuu: dangTraCuu,
    };
  }
  if (/\btra cuu\b/.test(chuoi)) return choMa();

  const slug = /\bhoan tien\b/.test(chuoi)
    ? 'hoan-tien'
    : /\b(?:huy ve|chinh sach huy)\b/.test(chuoi)
      ? 'huy-ve'
      : /\bhanh ly\b/.test(chuoi)
        ? 'hanh-ly'
        : null;
  const chinhSach = slug ? await layChinhSach(slug) : null;
  if (chinhSach) {
    const noiDung = locHtml(chinhSach.noiDung.replace(/<\/(?:p|li|div)>/gi, '$& '), {
      allowedTags: [],
      allowedAttributes: {},
    })
      .replace(/\s+/g, ' ')
      .trim();
    if (noiDung) return { noiDung };
  }
  const [cauThuongGap] = await timCauHoiTheoTuKhoa(cauHoi);
  if (cauThuongGap) return { noiDung: cauThuongGap.traLoi };
  return { noiDung: 'Mình chưa hiểu câu hỏi. Bạn có thể chọn một mục bên dưới.', goiY: GOI_Y };
}

module.exports = { traLoi, anLienHe };
