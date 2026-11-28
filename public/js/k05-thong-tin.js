'use strict';

(() => {
  const dem = document.getElementById('k05-dem-nguoc');
  const form = document.getElementById('k05-form');
  const nut = document.getElementById('k05-tiep-tuc');
  const thongBao = document.getElementById('k05-thong-bao');
  const don = document.getElementById('k05-diem-don');
  const tra = document.getElementById('k05-diem-tra');

  if (!dem || !form || !nut) return;

  const hetHan = Date.parse(dem.dataset.giuDen);

  function capNhatGio() {
    const con = Math.max(0, Math.ceil((hetHan - Date.now()) / 1000));
    const phut = String(Math.floor(con / 60)).padStart(2, '0');
    const giay = String(con % 60).padStart(2, '0');

    dem.textContent = phut + ':' + giay;

    if (!con || !Number.isFinite(hetHan)) {
      nut.disabled = true;
      thongBao.classList.remove('d-none');
      thongBao.textContent =
        '?? h?t th?i gian gi? gh?. Vui l?ng ch?n gh? l?i.';
    }
  }

  function locDiemTra() {
    const thuTuDon = Number(
      don.selectedOptions[0]?.dataset.thuTu ?? 0
    );

    for (const option of tra.options) {
      if (!option.value) continue;
      option.disabled = Number(option.dataset.thuTu) <= thuTuDon;
    }

    if (tra.selectedOptions[0]?.disabled) {
      tra.value = '';
    }
  }

  don?.addEventListener('change', locDiemTra);
  locDiemTra();
  capNhatGio();
  setInterval(capNhatGio, 1000);
})();
