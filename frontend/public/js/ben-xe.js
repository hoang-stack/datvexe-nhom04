// Màn 2. Danh sách bến xe: GET /api/v1/ben-xe (q, tinhThanh, sapXep, trang, moiTrang)
// Bộ lọc nằm trên đường dẫn của trang, nên tải lại hoặc bấm Quay lại vẫn giữ đúng kết quả.
import { goiApi, hang, hangTrong, hienThongBao, tao, veDauTrang } from '/js/chung.js';

const MOI_TRANG = 10;
const form = document.getElementById('formLoc');
const thanBang = document.getElementById('danhSach');
const tomTat = document.getElementById('tomTat');
const nutTruoc = document.getElementById('trangTruoc');
const nutSau = document.getElementById('trangSau');

let trangHienTai = 1;
let lanTai = 0;

veDauTrang();
await napTinhThanh();
docDuongDan();
taiDanhSach();

form.addEventListener('submit', (e) => {
  e.preventDefault();
  chuyenDen(1);
});
form.tinhThanh.addEventListener('change', () => chuyenDen(1));
form.sapXep.addEventListener('change', () => chuyenDen(1));
nutTruoc.addEventListener('click', () => chuyenDen(trangHienTai - 1));
nutSau.addEventListener('click', () => chuyenDen(trangHienTai + 1));
window.addEventListener('popstate', () => {
  docDuongDan();
  taiDanhSach();
});

/** API lọc theo đúng tên tỉnh, nên lấy các tỉnh đang có bến làm danh sách chọn */
async function napTinhThanh() {
  try {
    const { duLieu } = await goiApi('/api/v1/ben-xe?sapXep=tinh&moiTrang=100');
    for (const tinh of new Set(duLieu.map((b) => b.tinhThanh))) {
      form.tinhThanh.append(tao('option', { value: tinh }, tinh));
    }
  } catch {
    // Không có danh sách tỉnh thì vẫn tìm theo tên được; lỗi chung do taiDanhSach báo
  }
}

function docDuongDan() {
  const p = new URLSearchParams(location.search);
  form.q.value = p.get('q') ?? '';
  form.tinhThanh.value = p.get('tinhThanh') ?? '';
  form.sapXep.value = p.get('sapXep') === 'ten' ? 'ten' : 'tinh';
  trangHienTai = Math.max(1, Number.parseInt(p.get('trang'), 10) || 1);
}

function thamSo() {
  const p = new URLSearchParams();
  if (form.q.value.trim()) p.set('q', form.q.value.trim());
  if (form.tinhThanh.value) p.set('tinhThanh', form.tinhThanh.value);
  if (form.sapXep.value !== 'tinh') p.set('sapXep', form.sapXep.value);
  if (trangHienTai > 1) p.set('trang', trangHienTai);
  return p;
}

function chuyenDen(trang) {
  trangHienTai = trang;
  const p = thamSo().toString();
  history.pushState(null, '', p ? `?${p}` : location.pathname);
  hienThongBao('');
  taiDanhSach();
}

async function taiDanhSach() {
  const lan = ++lanTai;
  const p = thamSo();
  p.set('moiTrang', MOI_TRANG);
  try {
    const { duLieu, phanTrang } = await goiApi(`/api/v1/ben-xe?${p}`);
    if (lan !== lanTai) return; // đã có lần tìm mới hơn
    trangHienTai = phanTrang.trang;
    thanBang.replaceChildren(
      ...(duLieu.length ? duLieu.map(hangBen) : [hangTrong(7, 'Không có bến xe nào khớp bộ lọc')]),
    );
    tomTat.textContent = `${phanTrang.tong} bến xe, trang ${phanTrang.trang}/${Math.max(1, phanTrang.tongTrang)}`;
    nutTruoc.disabled = phanTrang.trang <= 1;
    nutSau.disabled = phanTrang.trang >= phanTrang.tongTrang;
  } catch (loi) {
    if (lan !== lanTai) return;
    thanBang.replaceChildren(hangTrong(7, 'Không tải được danh sách'));
    tomTat.textContent = '';
    nutTruoc.disabled = true;
    nutSau.disabled = true;
    hienThongBao(loi.message, 'danger');
  }
}

function hangBen(ben) {
  const sua = tao(
    'a',
    { href: `/ben-xe-form.html?id=${ben.id}`, className: 'btn btn-sm btn-outline-primary' },
    'Sửa',
  );
  sua.setAttribute('aria-label', `Sửa ${ben.ten}`);
  return hang(
    ben.ten,
    ben.tinhThanh,
    ben.diaChi,
    ben.soDienThoai ?? 'Chưa có',
    { so: ben.soDiem },
    { so: ben.soTuyen },
    sua,
  );
}
