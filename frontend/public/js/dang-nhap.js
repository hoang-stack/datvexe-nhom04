// Màn 1. Đăng nhập: GET /api/xac-thuc/csrf, POST /api/xac-thuc/dang-nhap
import { goiApi, hienLoiForm, hienThongBao, luuHoTen, trangTiepTheo } from '/js/chung.js';

const form = document.getElementById('formDangNhap');
const nut = form.querySelector('button');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  nut.disabled = true;
  hienThongBao('');
  hienLoiForm(form);
  try {
    const { duLieu } = await goiApi('/api/xac-thuc/dang-nhap', {
      method: 'POST',
      duLieu: { email: form.email.value, matKhau: form.matKhau.value },
    });
    if (duLieu.vaiTro !== 'quan_tri') {
      // Khách và nhân viên đăng nhập được, nhưng mọi API của frontend này đều trả 403 cho họ
      await goiApi('/api/xac-thuc/dang-xuat', { method: 'POST' });
      hienThongBao('Tài khoản này không có quyền quản trị.', 'danger');
      return;
    }
    luuHoTen(duLieu.hoTen);
    location.replace(trangTiepTheo());
  } catch (loi) {
    hienLoiForm(form, loi.truong);
    // Lỗi theo ô đã hiện dưới ô đó, không lặp lại ở trên
    if (!Object.keys(loi.truong).length) hienThongBao(loi.message, 'danger');
  } finally {
    nut.disabled = false;
  }
});
