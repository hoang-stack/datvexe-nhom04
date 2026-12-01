// JS riêng cho K02 Tìm chuyến: lọc và sắp xếp bằng AJAX, cập nhật URL trình duyệt.
const form = document.getElementById('formLocChuyen');
const khung = document.getElementById('khungKetQuaTim');

if (form && khung) {
  const taoUrl = () => {
    const thamSo = new URLSearchParams(new FormData(form));
    for (const [k, v] of [...thamSo.entries()]) {
      if (!String(v).trim()) thamSo.delete(k);
    }
    const qs = thamSo.toString();
    return `/tim-chuyen${qs ? `?${qs}` : ''}`;
  };

  const taiKetQua = async () => {
    const url = taoUrl();
    khung.setAttribute('aria-busy', 'true');
    try {
      const phanHoi = await fetch(url, {
        credentials: 'same-origin',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
      if (!phanHoi.ok) {
        window.location.href = url;
        return;
      }
      khung.innerHTML = await phanHoi.text();
      window.history.replaceState(null, '', url);
    } catch {
      window.location.href = url;
    } finally {
      khung.removeAttribute('aria-busy');
    }
  };

  form.addEventListener('change', () => {
    taiKetQua();
  });

  form.addEventListener('submit', (suKien) => {
    suKien.preventDefault();
    taiKetQua();
  });
}
