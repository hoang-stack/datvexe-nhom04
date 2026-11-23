// JS riêng cho K01 Trang chủ: đảo chiều điểm đi/đến và gợi ý địa điểm khi gõ (debounce 250ms).
import { goiApi } from '/js/chung.js';

const oDiemDi = document.getElementById('oDiemDi');
const oDiemDen = document.getElementById('oDiemDen');
const nutDaoChieu = document.getElementById('nutDaoChieu');
const danhSachGoiY = document.getElementById('goiYDiaDiem');

if (nutDaoChieu && oDiemDi && oDiemDen) {
  nutDaoChieu.addEventListener('click', () => {
    const tam = oDiemDi.value;
    oDiemDi.value = oDiemDen.value;
    oDiemDen.value = tam;
    oDiemDi.focus();
  });
}

if (danhSachGoiY && oDiemDi && oDiemDen) {
  let henGio = null;
  let tuKhoaGanNhat = '';

  const capNhatGoiY = async (tuKhoa) => {
    const q = tuKhoa.trim();
    if (q.length < 1) {
      danhSachGoiY.replaceChildren();
      return;
    }
    if (q === tuKhoaGanNhat) return;
    tuKhoaGanNhat = q;
    try {
      const ds = await goiApi(`/api/goi-y-dia-diem?q=${encodeURIComponent(q)}`);
      if (q !== tuKhoaGanNhat) return;
      danhSachGoiY.replaceChildren(
        ...ds.map((muc) => {
          const opt = document.createElement('option');
          opt.value = muc.ten;
          opt.label = muc.loai === 'tinh' ? muc.tinhThanh : `${muc.ten} (${muc.tinhThanh})`;
          return opt;
        }),
      );
    } catch {
      // Lỗi mạng khi gợi ý: giữ nguyên, người dùng vẫn gõ và gửi form bình thường
    }
  };

  const khiGo = (suKien) => {
    clearTimeout(henGio);
    const giaTri = suKien.target.value;
    henGio = setTimeout(() => capNhatGoiY(giaTri), 250);
  };

  oDiemDi.addEventListener('input', khiGo);
  oDiemDen.addEventListener('input', khiGo);
}
