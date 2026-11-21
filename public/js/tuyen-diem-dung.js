// Q03: sắp thứ tự điểm dừng mặc định của tuyến (kéo thả hoặc nút lên/xuống), lưu bằng AJAX.
import { goiApi } from '/js/chung.js';

const khung = document.querySelector('[data-diem-dung]');

if (khung) {
  const tbody = khung.querySelector('[data-ds-diem-dung]');
  const oKetQua = khung.querySelector('[data-ket-qua]');
  const chonDiem = khung.querySelector('[data-chon-diem]');
  let dongDangKeo = null;

  const baoKetQua = (loai, noiDung) => {
    oKetQua.className = `alert py-2 mt-2 mb-0 alert-${loai}`;
    oKetQua.textContent = noiDung;
    oKetQua.hidden = !noiDung;
  };

  const danhSo = () => {
    tbody.querySelectorAll('tr').forEach((dong, i) => {
      dong.querySelector('[data-so-thu-tu]').textContent = i + 1;
    });
  };

  // Kéo thả: kéo cả dòng, thả lên dòng khác thì chèn trước/sau tùy nửa trên/nửa dưới
  tbody.addEventListener('dragstart', (e) => {
    dongDangKeo = e.target.closest('tr');
    dongDangKeo.classList.add('opacity-50');
    e.dataTransfer.effectAllowed = 'move';
  });
  tbody.addEventListener('dragend', () => {
    dongDangKeo?.classList.remove('opacity-50');
    dongDangKeo = null;
    danhSo();
  });
  tbody.addEventListener('dragover', (e) => {
    e.preventDefault();
    const dich = e.target.closest('tr');
    if (!dongDangKeo || !dich || dich === dongDangKeo) return;
    const { top, height } = dich.getBoundingClientRect();
    dich.parentNode.insertBefore(
      dongDangKeo,
      e.clientY < top + height / 2 ? dich : dich.nextSibling,
    );
  });

  // Nút lên, xuống, bỏ
  tbody.addEventListener('click', (e) => {
    const nut = e.target.closest('button');
    if (!nut) return;
    const dong = nut.closest('tr');
    if (nut.hasAttribute('data-len') && dong.previousElementSibling)
      tbody.insertBefore(dong, dong.previousElementSibling);
    if (nut.hasAttribute('data-xuong') && dong.nextElementSibling)
      tbody.insertBefore(dong.nextElementSibling, dong);
    if (nut.hasAttribute('data-bo')) dong.remove();
    danhSo();
  });

  // Thêm điểm: chèn trước điểm cuối, số phút gợi ý nằm giữa điểm áp chót và điểm cuối
  khung.querySelector('[data-them-diem-dung]').addEventListener('click', () => {
    const chon = chonDiem.selectedOptions[0];
    if (!chon?.value) return baoKetQua('warning', 'Chọn một điểm đón/trả để thêm');
    if (tbody.querySelector(`tr[data-diem-id="${chon.value}"]`))
      return baoKetQua('warning', 'Điểm này đã có trong tuyến');
    const dong = khung.querySelector('[data-khuon-dong]').content.firstElementChild.cloneNode(true);
    dong.dataset.diemId = chon.value;
    dong.querySelector('[data-o="ten"]').textContent = chon.dataset.ten;
    dong.querySelector('[data-o="tinhThanh"]').textContent = chon.dataset.tinh;
    const cuoi = tbody.lastElementChild;
    if (cuoi) {
      const truoc = cuoi.previousElementSibling;
      const phutCuoi = Number(cuoi.querySelector('[name="phutTuLucDi"]').value);
      const phutTruoc = truoc ? Number(truoc.querySelector('[name="phutTuLucDi"]').value) : 0;
      dong.querySelector('[name="phutTuLucDi"]').value = Math.round((phutTruoc + phutCuoi) / 2);
      tbody.insertBefore(dong, cuoi);
    } else {
      tbody.append(dong);
    }
    chonDiem.value = '';
    baoKetQua('info', 'Đã thêm vào danh sách, bấm Lưu thứ tự để lưu');
    danhSo();
  });

  khung.querySelector('[data-luu-thu-tu]').addEventListener('click', async (e) => {
    const nut = e.currentTarget; // currentTarget mất sau await nên giữ lại trước
    const diemDung = [...tbody.querySelectorAll('tr')].map((dong) => ({
      diemId: Number(dong.dataset.diemId),
      phutTuLucDi: dong.querySelector('[name="phutTuLucDi"]').value,
      loai: dong.querySelector('[name="loai"]').value,
    }));
    nut.disabled = true;
    try {
      await goiApi(`/api/quan-tri/tuyen/${khung.dataset.tuyenId}/diem-dung`, {
        method: 'POST',
        duLieu: { diemDung },
      });
      baoKetQua('success', `Đã lưu ${diemDung.length} điểm dừng`);
    } catch (loi) {
      baoKetQua('danger', loi.message);
    } finally {
      nut.disabled = false;
    }
  });

  danhSo();
}
