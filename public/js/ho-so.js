import { goiApi, hienLoiForm } from '/js/chung.js';

for (const form of document.querySelectorAll('#form-ho-so, #form-doi-mat-khau')) {
  const thongBao = form.querySelector('[data-thong-bao]');
  const nut = form.querySelector('button[type="submit"]');
  form.addEventListener('submit', async (suKien) => {
    suKien.preventDefault();
    hienLoiForm(form);
    thongBao.textContent = '';
    nut.disabled = true;
    try {
      const duLieu = Object.fromEntries(new FormData(form));
      const ketQua = await goiApi(form.action, { method: 'POST', duLieu });
      if (ketQua.duongDan) {
        window.location.assign(ketQua.duongDan);
        return;
      }
      form.elements.hoTen.value = ketQua.hoTen;
      form.elements.soDienThoai.value = ketQua.soDienThoai;
      const ten = document.querySelector('#ten-tai-khoan');
      if (ten) ten.textContent = ketQua.hoTen;
      thongBao.className = 'small mb-0 mt-2 text-success';
      thongBao.textContent = ketQua.thongBao;
    } catch (loi) {
      hienLoiForm(form, loi.truong);
      thongBao.className = 'small mb-0 mt-2 text-danger';
      thongBao.textContent = loi.message;
    } finally {
      nut.disabled = false;
    }
  });
}
