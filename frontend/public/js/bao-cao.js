// Màn 4. Báo cáo, gọi ba API cùng một khoảng ngày:
//   GET /api/v1/bao-cao/doanh-thu-theo-tuyen, ve-ban-theo-ngay, lap-day-theo-tuyen
// Lần đầu không gửi ngày: API tự lấy 30 ngày gần nhất và trả lại khoảng ngày trong boLoc.
import '/vendor/chart.js/chart.umd.min.js';
import {
  goiApi,
  hang,
  hangTrong,
  hienLoiForm,
  hienThongBao,
  ngay,
  phanTram,
  so,
  soGon,
  tien,
  veDauTrang,
} from '/js/chung.js';

const MAU = '#0d6efd';
const form = document.getElementById('formBaoCao');
const nut = form.querySelector('button');
const o = (id) => document.getElementById(id);
const bieuDo = {};

veDauTrang();
xemBaoCao(new URLSearchParams(location.search));

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const p = new URLSearchParams({ tuNgay: form.tuNgay.value, denNgay: form.denNgay.value });
  history.replaceState(null, '', `?${p}`);
  xemBaoCao(p);
});

async function xemBaoCao(tham) {
  const p = new URLSearchParams();
  for (const ten of ['tuNgay', 'denNgay']) if (tham.get(ten)) p.set(ten, tham.get(ten));
  nut.disabled = true;
  hienThongBao('');
  hienLoiForm(form);
  try {
    const [doanhThu, ve, lapDay] = await Promise.all(
      ['doanh-thu-theo-tuyen', 've-ban-theo-ngay', 'lap-day-theo-tuyen'].map((ten) =>
        goiApi(`/api/v1/bao-cao/${ten}?${p}`),
      ),
    );
    form.tuNgay.value = doanhThu.boLoc.tuNgay;
    form.denNgay.value = doanhThu.boLoc.denNgay;
    o('ketQua').hidden = false; // hiện trước để Chart.js đo được khung
    veDoanhThu(doanhThu);
    veVeBan(ve);
    veLapDay(lapDay);
  } catch (loi) {
    o('ketQua').hidden = true; // không để số liệu của khoảng ngày cũ dưới bộ lọc mới
    for (const ten of ['tuNgay', 'denNgay']) form[ten].value = p.get(ten) ?? '';
    hienLoiForm(form, loi.truong);
    if (!Object.keys(loi.truong).length) hienThongBao(loi.message, 'danger');
  } finally {
    nut.disabled = false;
  }
}

const KHONG_CO = 'Không có dữ liệu trong khoảng ngày này';
const doBang = (id, soCot, cacHang) =>
  o(id).replaceChildren(...(cacHang.length ? cacHang : [hangTrong(soCot, KHONG_CO)]));

function veDoanhThu({ duLieu, tong }) {
  o('tongDoanhThu').textContent = tien(tong.doanhThu);
  o('tongVe').textContent = so(tong.soVe);
  doBang(
    'bangDoanhThu',
    4,
    duLieu.map((d) =>
      hang(
        d.tenTuyen || d.maTuyen,
        { so: tien(d.doanhThu) },
        { so: so(d.soVe) },
        { so: so(d.soGiaoDich) },
      ),
    ),
  );
  veCot('bieuDoDoanhThu', {
    nhan: duLieu.map((d) => d.maTuyen),
    giaTri: duLieu.map((d) => d.doanhThu),
    dinhDang: tien,
    nhanTruc: soGon,
    ngang: true,
  });
}

function veVeBan({ duLieu }) {
  doBang(
    'bangVe',
    4,
    duLieu.map((d) =>
      hang(ngay(d.ngay), { so: so(d.soVe) }, { so: tien(d.doanhThu) }, { so: so(d.soGiaoDich) }),
    ),
  );
  veCot('bieuDoVe', {
    nhan: duLieu.map((d) => ngay(d.ngay)),
    giaTri: duLieu.map((d) => d.soVe),
    dinhDang: (n) => `${so(n)} vé`,
  });
}

function veLapDay({ duLieu, tong }) {
  o('tongChuyen').textContent = so(tong.soChuyen);
  o('tongLapDay').textContent = phanTram(tong.tyLeLapDay);
  doBang(
    'bangLapDay',
    5,
    duLieu.map((d) =>
      hang(
        d.tenTuyen || d.maTuyen,
        { so: phanTram(d.tyLeLapDay) },
        { so: so(d.soChuyen) },
        { so: so(d.soVe) },
        { so: so(d.tongGhe) },
      ),
    ),
  );
  veCot('bieuDoLapDay', {
    nhan: duLieu.map((d) => d.maTuyen),
    giaTri: duLieu.map((d) => d.tyLeLapDay),
    dinhDang: phanTram,
    ngang: true,
  });
}

/** Biểu đồ cột một chuỗi số liệu. ngang: true thì cột nằm ngang (so sánh giữa các tuyến). */
function veCot(id, { nhan, giaTri, dinhDang, nhanTruc = dinhDang, ngang = false }) {
  bieuDo[id]?.destroy();
  const trucSo = {
    beginAtZero: true,
    ticks: { precision: 0, maxTicksLimit: 6, maxRotation: 0, callback: (n) => nhanTruc(n) },
    border: { display: false },
  };
  const trucNhan = { grid: { display: false }, ticks: { maxRotation: 0, autoSkipPadding: 12 } };
  bieuDo[id] = new Chart(o(id), {
    type: 'bar',
    data: {
      labels: nhan,
      datasets: [{ data: giaTri, backgroundColor: MAU, borderRadius: 4, maxBarThickness: 28 }],
    },
    options: {
      indexAxis: ngang ? 'y' : 'x',
      maintainAspectRatio: false,
      animation: false,
      interaction: { mode: 'index', axis: ngang ? 'y' : 'x', intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          displayColors: false,
          callbacks: { label: (c) => dinhDang(ngang ? c.parsed.x : c.parsed.y) },
        },
      },
      scales: ngang ? { x: trucSo, y: trucNhan } : { x: trucNhan, y: trucSo },
    },
  });
}
