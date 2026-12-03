// JS riêng cho Q01 Tổng quan: vẽ biểu đồ doanh thu 7 ngày bằng Chart.js.
import '/vendor/chart.js/chart.umd.min.js';

const o = document.querySelector('#bieuDoDoanhThu');
if (o && window.Chart) {
  const duLieu = JSON.parse(o.dataset.duLieu || '[]');
  new window.Chart(o, {
    type: 'bar',
    data: {
      labels: duLieu.map((d) => d.ngay),
      datasets: [
        {
          label: 'Doanh thu (đồng)',
          data: duLieu.map((d) => d.doanhThu),
          backgroundColor: 'rgba(13, 110, 253, 0.7)',
          borderRadius: 4,
        },
      ],
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true } },
    },
  });
}
