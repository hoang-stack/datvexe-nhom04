// Màn 3. Thêm và sửa bến xe.
//   /ben-xe-form.html        thêm: POST /api/v1/ben-xe
//   /ben-xe-form.html?id=3   sửa:  GET rồi PUT /api/v1/ben-xe/3
// Dữ liệu do API kiểm tra; form chỉ hiện lại loi.truong dưới từng ô.
import { goiApi, henThongBao, hienLoiForm, hienThongBao, tao, veDauTrang } from '/js/chung.js';

const form = document.getElementById('formBenXe');
const cacO = document.getElementById('cacO');
const id = new URLSearchParams(location.search).get('id');
const duongDanApi = id ? `/api/v1/ben-xe/${encodeURIComponent(id)}` : '/api/v1/ben-xe';

veDauTrang();
if (id) napBenXe();

async function napBenXe() {
  document.getElementById('tieuDe').textContent = 'Sửa bến xe';
  document.title = 'Sửa bến xe | Quản trị vé xe';
  cacO.disabled = true;
  try {
    const { duLieu: ben } = await goiApi(duongDanApi);
    for (const ten of ['ten', 'tinhThanh', 'diaChi', 'soDienThoai'])
      form[ten].value = ben[ten] ?? '';
    document.getElementById('soTuyen').textContent =
      `${ben.soTuyenDi} tuyến xuất phát, ${ben.soTuyenDen} tuyến đến.`;
    document
      .getElementById('diemDonTra')
      .replaceChildren(...ben.diemDonTra.map((d) => tao('li', {}, `${d.ten}, ${d.tinhThanh}`)));
    document.getElementById('khungChiTiet').hidden = false;
    cacO.disabled = false;
  } catch (loi) {
    // Không có bến hoặc id sai: giữ form khóa để không gửi nhầm
    hienThongBao(loi.message, 'danger');
  }
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const duLieu = Object.fromEntries(new FormData(form));
  cacO.disabled = true;
  hienThongBao('');
  hienLoiForm(form);
  try {
    const { duLieu: ben } = await goiApi(duongDanApi, { method: id ? 'PUT' : 'POST', duLieu });
    henThongBao(`Đã ${id ? 'lưu' : 'thêm'} ${ben.ten}.`);
    location.assign('/ben-xe.html');
  } catch (loi) {
    cacO.disabled = false; // mở lại trước, để con trỏ vào được ô sai
    hienLoiForm(form, loi.truong);
    if (!Object.keys(loi.truong).length) hienThongBao(loi.message, 'danger');
  }
});
