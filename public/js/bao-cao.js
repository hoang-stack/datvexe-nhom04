// JS riêng cho Q12 Báo cáo: vẽ biểu đồ Chart.js, lọc bằng AJAX qua /api/quan-tri/bao-cao và cập nhật CSV/URL.
import '/vendor/chart.js/chart.umd.min.js';
import { goiApi } from '/js/chung.js';

const form = document.getElementById('formBaoCao');
const canvas = document.getElementById('bieuDoBaoCao');
const thanBang = document.getElementById('thanBangBaoCao');
const nutCsv = document.getElementById('nutXuatCsvBaoCao');
const hopLoi = document.getElementById('loiBaoCao');
const oTongDoanhThu = document.getElementById('tongDoanhThuBaoCao');
const oTongVe = document.getElementById('tongVeBaoCao');

const dinhDangTien = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' });
let bieuDo = null;

function veBieuDo(ketQua) {
  if (!canvas || !window.Chart) return;
  const labels = ketQua.map((d) => d.ky);
  const doanhThu = ketQua.map((d) => d.doanhThu);

  if (bieuDo) {
    bieuDo.data.labels = labels;
    bieuDo.data.datasets[0].data = doanhThu;
    bieuDo.update();
    return;
  }

  bieuDo = new window.Chart(canvas, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Doanh thu (đồng)',
          data: doanhThu,
          backgroundColor: 'rgba(13, 110, 253, 0.7)',
          borderRadius: 4,
        },
      ],
    },
    options: {
      responsive: true,
      scales: { y: { beginAtZero: true } },
    },
  });
}

function veBang(ketQua) {
  if (!thanBang) return;
  thanBang.replaceChildren();
  if (!ketQua.length) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = 4;
    td.className = 'text-center text-body-secondary py-4';
    td.textContent = 'Không có dữ liệu trong khoảng thời gian đã chọn';
    tr.appendChild(td);
    thanBang.appendChild(tr);
    return;
  }

  for (const d of ketQua) {
    const tr = document.createElement('tr');
    const oKy = document.createElement('td');
    oKy.className = 'text-nowrap';
    oKy.textContent = d.ky;

    const oDt = document.createElement('td');
    oDt.className = 'text-end';
    oDt.textContent = dinhDangTien.format(Number(d.doanhThu));

    const oVe = document.createElement('td');
    oVe.className = 'text-end';
    oVe.textContent = String(d.soVe);

    const oLd = document.createElement('td');
    oLd.className = 'text-end';
    oLd.textContent = d.lapDay === null || d.lapDay === undefined ? 'Chưa có' : `${d.lapDay}%`;

    tr.append(oKy, oDt, oVe, oLd);
    thanBang.appendChild(tr);
  }
}

if (canvas) {
  veBieuDo(JSON.parse(canvas.dataset.duLieu || '[]'));
}

if (form) {
  const taiBaoCao = async () => {
    if (hopLoi) hopLoi.className = 'd-none alert alert-danger';
    const thamSo = new URLSearchParams(new FormData(form));
    for (const [k, v] of [...thamSo.entries()]) {
      if (!String(v).trim()) thamSo.delete(k);
    }
    const qs = thamSo.toString();
    try {
      const { ketQua, tong } = await goiApi(`/api/quan-tri/bao-cao${qs ? `?${qs}` : ''}`);
      veBieuDo(ketQua);
      veBang(ketQua);
      if (oTongDoanhThu) oTongDoanhThu.textContent = dinhDangTien.format(Number(tong.tongDoanhThu));
      if (oTongVe) oTongVe.textContent = String(tong.tongVe);
      if (nutCsv) nutCsv.href = `/quan-tri/bao-cao/xuat-csv${qs ? `?${qs}` : ''}`;
      window.history.replaceState(null, '', `/quan-tri/bao-cao${qs ? `?${qs}` : ''}`);
    } catch (loi) {
      if (hopLoi) {
        hopLoi.className = 'alert alert-danger';
        hopLoi.textContent = loi.message;
      }
    }
  };

  form.addEventListener('change', taiBaoCao);
  form.addEventListener('submit', (suKien) => {
    suKien.preventDefault();
    taiBaoCao();
  });
}
