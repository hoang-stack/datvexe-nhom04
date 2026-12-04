import { goiApi, hienLoiForm } from '/js/chung.js';

for (const form of document.querySelectorAll('[data-sua-nguoi-dung]')) {
  const thongBao = form.querySelector('[data-thong-bao]');
  const nut = form.querySelector('button[type="submit"]');
  const vaiTro = form.elements.namedItem('vaiTro');
  const ben = form.elements.namedItem('benXeId');
  if (vaiTro && ben) {
    const capNhatBen = () => {
      const laNhanVien = vaiTro.value === 'nhan_vien';
      form.querySelector('[data-chon-ben]').hidden = !laNhanVien;
      ben.disabled = !laNhanVien;
      ben.required = laNhanVien;
    };
    vaiTro.addEventListener('change', capNhatBen);
    capNhatBen();
  }
  // Hộp xác nhận chung phát lại sự kiện gửi form sau khi người dùng đồng ý.
  document.addEventListener('submit', async (suKien) => {
    if (suKien.target !== form || suKien.defaultPrevented) return;
    suKien.preventDefault();
    delete form.dataset.daXacNhan;
    hienLoiForm(form);
    thongBao.textContent = '';
    nut.disabled = true;
    try {
      const duLieu = Object.fromEntries(new FormData(form));
      await goiApi(form.action, { method: 'POST', duLieu });
      window.location.reload();
    } catch (loi) {
      hienLoiForm(form, loi.truong);
      thongBao.textContent = loi.message;
    } finally {
      nut.disabled = false;
    }
  });
}
