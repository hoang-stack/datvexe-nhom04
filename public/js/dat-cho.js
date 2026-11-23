// JS riêng cho Q07 Danh sách đặt chỗ: lọc và phân trang bằng AJAX, cập nhật URL trình duyệt.
const khung = document.getElementById('khungBangDatCho');
const nutXuatCsv = document.getElementById('nutXuatCsv');

if (khung) {
  const capNhatLinkCsv = (searchParams) => {
    if (!nutXuatCsv) return;
    const p = new URLSearchParams(searchParams);
    p.delete('trang');
    const qs = p.toString();
    nutXuatCsv.href = `/quan-tri/dat-cho/xuat-csv${qs ? `?${qs}` : ''}`;
  };

  const taiLaiBang = async (url) => {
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
      capNhatLinkCsv(new URL(url, window.location.origin).searchParams);
    } catch {
      window.location.href = url;
    } finally {
      khung.removeAttribute('aria-busy');
    }
  };

  khung.addEventListener('submit', (suKien) => {
    const form = suKien.target.closest('form[method="get"]');
    if (!form) return;
    suKien.preventDefault();
    const thamSo = new URLSearchParams(new FormData(form));
    for (const [k, v] of [...thamSo.entries()]) {
      if (!String(v).trim()) thamSo.delete(k);
    }
    const qs = thamSo.toString();
    taiLaiBang(`/quan-tri/dat-cho${qs ? `?${qs}` : ''}`);
  });

  khung.addEventListener('click', (suKien) => {
    const link = suKien.target.closest('.pagination a.page-link');
    if (!link) return;
    suKien.preventDefault();
    taiLaiBang(link.getAttribute('href'));
  });
}
