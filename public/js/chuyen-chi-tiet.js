// JS riêng cho Q06 Chi tiết chuyến: đổi trạng thái (Mở bán / Đã đến nơi) bằng AJAX không tải lại trang.
import { goiApi } from '/js/chung.js';

const khuVucNut = document.getElementById('khuVucNutTrangThai');
const khungNhan = document.getElementById('nhanTrangThaiChuyen');
const khungThongBao = document.getElementById('thongBaoChuyen');

function hienThongBao(loai, noiDung) {
  if (!khungThongBao) return;
  khungThongBao.className = `alert alert-${loai}`;
  khungThongBao.textContent = noiDung;
}

if (khuVucNut) {
  khuVucNut.addEventListener('submit', async (suKien) => {
    const form = suKien.target.closest('form[data-api-trang-thai]');
    if (!form) return;
    suKien.preventDefault();
    const nut = form.querySelector('button[type="submit"]');
    if (nut) nut.disabled = true;

    try {
      const kq = await goiApi(form.dataset.apiTrangThai, { method: 'POST' });
      if (khungNhan) {
        const nhan = document.createElement('span');
        nhan.className = `badge text-bg-${kq.mau}`;
        nhan.textContent = kq.nhan;
        khungNhan.replaceChildren(nhan);
      }
      if (kq.trangThai === 'active') {
        for (const el of document.querySelectorAll('[data-chi-nhap]')) el.remove();
        for (const inp of document.querySelectorAll('#formSuaDiemDung input')) inp.disabled = true;
      } else if (kq.trangThai === 'completed') {
        for (const el of document.querySelectorAll('[data-chi-dang-chay]')) el.remove();
      }
      hienThongBao('success', kq.thongBao);
    } catch (loi) {
      hienThongBao('danger', loi.message);
      if (nut) nut.disabled = false;
    }
  });
}
