// K04, giai đoạn xem trước: chỉ chọn ghế trên trình duyệt, KHÔNG giữ ghế.
const khung = document.querySelector('#k04-chon-ghe');
if (khung) {
  const giaVe = Number(khung.dataset.giaVe);
  const gioiHan = Number(khung.dataset.gioiHan);
  const dangChon = new Set();
  const soGhe = document.querySelector('#k04-so-ghe');
  const danhSachGhe = document.querySelector('#k04-danh-sach-ghe');
  const tongTien = document.querySelector('#k04-tong-tien');
  const thongBao = document.querySelector('#k04-thong-bao');
  const dinhDangTien = new Intl.NumberFormat('vi-VN', {
    style: 'currency', currency: 'VND', maximumFractionDigits: 0,
  });

  function capNhat() {
    const maGhe = [...dangChon].sort();
    soGhe.textContent = String(maGhe.length);
    danhSachGhe.textContent = maGhe.length ? maGhe.join(', ') : 'Chưa chọn ghế';
    tongTien.textContent = dinhDangTien.format(maGhe.length * giaVe);
  }

  khung.addEventListener('click', (event) => {
    const nut = event.target.closest('button.k04-ghe');
    if (!nut || !khung.contains(nut)) return;
    const maGhe = nut.dataset.maGhe;
    if (!maGhe) return;
    thongBao.textContent = '';

    if (dangChon.has(maGhe)) {
      dangChon.delete(maGhe);
      nut.classList.remove('btn-primary');
      nut.classList.add('btn-outline-secondary');
      nut.setAttribute('aria-pressed', 'false');
    } else if (dangChon.size >= gioiHan) {
      thongBao.textContent = `Chỉ được chọn tối đa ${gioiHan} ghế.`;
      return;
    } else {
      dangChon.add(maGhe);
      nut.classList.remove('btn-outline-secondary');
      nut.classList.add('btn-primary');
      nut.setAttribute('aria-pressed', 'true');
    }
    capNhat();
  });
  capNhat();
}
