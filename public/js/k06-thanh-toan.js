'use strict';

(() => {
  const dem = document.getElementById('k06-dem-nguoc');
  const form = document.getElementById('k06-form');
  const nut = document.getElementById('k06-xac-nhan');
  const thongBao = document.getElementById('k06-thong-bao');

  if (!dem || !form || !nut) return;

  const hetHan = Date.parse(dem.dataset.giuDen);
  let daGui = false;

  function capNhat() {
    const giayCon = Number.isFinite(hetHan)
      ? Math.max(0, Math.ceil((hetHan - Date.now()) / 1000))
      : 0;

    const phut = Math.floor(giayCon / 60);
    const giay = giayCon % 60;

    dem.textContent =
      String(phut).padStart(2, '0') + ':' +
      String(giay).padStart(2, '0');

    if (giayCon === 0) {
      nut.disabled = true;
      thongBao.classList.remove('d-none');
      thongBao.textContent =
        'Hết thời gian giữ ghế. Vui lòng chọn ghế lại.';
    }
  }

  form.addEventListener('submit', event => {
    if (daGui || nut.disabled) {
      event.preventDefault();
      return;
    }

    daGui = true;
    nut.disabled = true;
    nut.textContent = 'Đang xử lý thanh toán giả lập...';
  });

  capNhat();
  setInterval(capNhat, 1000);
})();
