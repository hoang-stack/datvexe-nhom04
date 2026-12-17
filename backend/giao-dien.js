// Cấu hình Handlebars: layout, partial dùng chung, partial riêng của module và helper.

const fs = require('node:fs');
const path = require('node:path');
const { create } = require('express-handlebars');
const dinhDang = require('./lib/dinh-dang');
const { nhanTrangThai, mauTrangThai } = require('./lib/trang-thai');

const THU_MUC_VIEWS = path.join(__dirname, 'views');
const THU_MUC_MODULES = path.join(__dirname, 'modules');

// Partial dùng chung: {{> bang}}, {{> form/o-nhap}}...
// Partial riêng của module đặt ở backend/modules/<module>/views/partials/, gọi kèm tên module:
//   {{> dat-ve/so-do-ghe}}  (= backend/modules/dat-ve/views/partials/so-do-ghe.hbs)
const partialsDir = [{ dir: path.join(THU_MUC_VIEWS, 'partials') }];
for (const muc of fs.readdirSync(THU_MUC_MODULES, { withFileTypes: true })) {
  const dir = path.join(THU_MUC_MODULES, muc.name, 'views', 'partials');
  if (muc.isDirectory() && fs.existsSync(dir)) partialsDir.push({ dir, namespace: muc.name });
}

// Handlebars truyền thêm 1 tham số `options` vào cuối mỗi helper; bỏ nó đi khi cần lấy hết tham số.
const boOptions = (thamSo) => thamSo.slice(0, -1);

const helpers = {
  // Định dạng: {{tien 350000}} {{ngay gioKhoiHanh}} {{gio gioKhoiHanh}} {{ngayGio taoLuc}} {{thu ngay}}
  tien: dinhDang.tien,
  ngay: dinhDang.ngay,
  gio: dinhDang.gio,
  ngayGio: dinhDang.ngayGio,
  thu: dinhDang.thu,

  // {{nhanTrangThai "dat_cho" trangThai}} -> "Đã thanh toán"; {{mauTrangThai "chuyen" trangThai}} -> "success"
  nhanTrangThai,
  mauTrangThai,

  // So sánh trong {{#if}}: {{#if (giong trangThai "paid")}} {{#if (va a b)}} {{#if (lonHon soGhe 0)}}
  giong: (a, b) => String(a) === String(b),
  khac: (a, b) => String(a) !== String(b),
  va: (...thamSo) => boOptions(thamSo).every(Boolean),
  hoac: (...thamSo) => boOptions(thamSo).some(Boolean),
  khong: (a) => !a,
  lonHon: (a, b) => Number(a) > Number(b),
  nhoHon: (a, b) => Number(a) < Number(b),
  cong: (a, b) => Number(a) + Number(b),

  // Ô chọn giữ lựa chọn cũ: <option value="{{id}}" {{chon id ../duLieu.tinh}}>
  chon: (a, b) => (String(a) === String(b) ? 'selected' : ''),
  danhDau: (giaTri) => (giaTri === true || giaTri === 'on' || giaTri === 'true' ? 'checked' : ''),

  // Menu: <a class="nav-link {{dangO duongDan '/quan-tri/xe'}}">  (đánh dấu cả trang con /quan-tri/xe/5)
  //       {{dangO duongDan '/quan-tri' chinhXac=true}}            (chỉ đúng đường dẫn đó)
  dangO: (duongDanHienTai, tienTo, options) => {
    const hienTai = String(duongDanHienTai);
    if (hienTai === tienTo) return 'active';
    return !options?.hash?.chinhXac && hienTai.startsWith(`${tienTo}/`) ? 'active' : '';
  },

  // {{#if (coVaiTro nguoiDung "quan_tri" "nhan_vien")}}
  coVaiTro: (nguoiDung, ...thamSo) =>
    Boolean(nguoiDung) && boOptions(thamSo).includes(nguoiDung.vaiTro),

  nam: () => new Date().getFullYear(),
};

const hbs = create({
  extname: '.hbs',
  defaultLayout: 'khach',
  layoutsDir: path.join(THU_MUC_VIEWS, 'layouts'),
  partialsDir,
  helpers,
});

/** Gắn Handlebars vào app. Tên view tính từ backend/views hoặc backend/modules:
 *  res.render('chung/404')  res.render('dat-ve/views/chon-ghe') */
function caiGiaoDien(app) {
  app.engine('.hbs', hbs.engine);
  app.set('view engine', '.hbs');
  app.set('views', [THU_MUC_VIEWS, THU_MUC_MODULES]);
}

module.exports = { hbs, caiGiaoDien, helpers };
