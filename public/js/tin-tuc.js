// K09: nút Xem thêm tải trang tin kế tiếp bằng AJAX, không tải lại trang.
import { goiApi } from '/js/chung.js';

const nut = document.querySelector('[data-xem-them]');
const ds = document.querySelector('[data-ds-tin]');
const oLoi = document.querySelector('[data-loi]');

nut?.addEventListener('click', async (e) => {
  e.preventDefault();
  if (nut.classList.contains('disabled')) return;
  nut.classList.add('disabled');
  oLoi.hidden = true;
  try {
    const { html, trangSau } = await goiApi(`/api/tin-tuc?trang=${nut.dataset.xemThem}`);
    ds.insertAdjacentHTML('beforeend', html); // HTML do server vẽ, chữ đã được Handlebars mã hóa
    if (trangSau) {
      nut.dataset.xemThem = trangSau;
      nut.href = `/tin-tuc?trang=${trangSau}`;
    } else nut.remove();
  } catch (loi) {
    oLoi.textContent = loi.message;
    oLoi.hidden = false;
  } finally {
    nut.classList.remove('disabled');
  }
});
