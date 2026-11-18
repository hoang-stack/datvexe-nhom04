// JS riêng của trang /mau-giao-dien: ví dụ gọi AJAX bằng goiApi.
import { goiApi } from '/js/chung.js';

const oKetQua = document.querySelector('[data-ket-qua-api]');

for (const nut of document.querySelectorAll('[data-thu-api]')) {
  nut.addEventListener('click', async () => {
    oKetQua.textContent = 'Đang gọi...';
    try {
      const duLieu = await goiApi(nut.dataset.thuApi);
      oKetQua.textContent = JSON.stringify(duLieu, null, 2);
    } catch (loi) {
      oKetQua.textContent = `Lỗi ${loi.status} (${loi.ma}): ${loi.message}`;
    }
  });
}
