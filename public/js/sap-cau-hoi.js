// Q10: sắp thứ tự câu hỏi trong từng nhóm (kéo thả hoặc nút lên/xuống), lưu bằng AJAX.
import { goiApi } from '/js/chung.js';

const khung = document.querySelector('[data-faq]');
const nutLuu = khung?.querySelector('[data-luu]');

if (nutLuu) {
  const oKetQua = khung.querySelector('[data-ket-qua]');
  let dongDangKeo = null;

  const baoKetQua = (loai, noiDung) => {
    oKetQua.className = `alert py-2 mt-2 mb-0 alert-${loai}`;
    oKetQua.textContent = noiDung;
    oKetQua.hidden = false;
  };
  const daDoi = () => {
    nutLuu.disabled = false;
    oKetQua.hidden = true;
  };

  khung.addEventListener('dragstart', (e) => {
    dongDangKeo = e.target.closest('[data-id]');
    dongDangKeo?.classList.add('opacity-50');
    e.dataTransfer.effectAllowed = 'move';
  });
  khung.addEventListener('dragend', () => {
    dongDangKeo?.classList.remove('opacity-50');
    dongDangKeo = null;
  });
  khung.addEventListener('dragover', (e) => {
    const dich = e.target.closest('[data-id]');
    // Chỉ đổi chỗ trong cùng nhóm
    if (!dongDangKeo || !dich || dich.parentNode !== dongDangKeo.parentNode) return;
    e.preventDefault();
    if (dich === dongDangKeo) return;
    const { top, height } = dich.getBoundingClientRect();
    dich.parentNode.insertBefore(
      dongDangKeo,
      e.clientY < top + height / 2 ? dich : dich.nextSibling,
    );
    daDoi();
  });

  khung.addEventListener('click', (e) => {
    const nut = e.target.closest('[data-len], [data-xuong]');
    if (!nut) return;
    const dong = nut.closest('[data-id]');
    if (nut.hasAttribute('data-len') && dong.previousElementSibling)
      dong.previousElementSibling.before(dong);
    else if (nut.hasAttribute('data-xuong') && dong.nextElementSibling)
      dong.nextElementSibling.after(dong);
    else return;
    nut.focus();
    daDoi();
  });

  nutLuu.addEventListener('click', async () => {
    nutLuu.disabled = true;
    const ids = [...khung.querySelectorAll('[data-id]')].map((d) => Number(d.dataset.id));
    try {
      const { thongBao } = await goiApi('/api/quan-tri/cau-hoi/thu-tu', {
        method: 'POST',
        duLieu: { ids },
      });
      baoKetQua('success', thongBao);
    } catch (loi) {
      nutLuu.disabled = false;
      baoKetQua('danger', loi.message);
    }
  });
}
