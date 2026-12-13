// Phần dùng chung cho bốn màn: gọi API, thanh điều hướng, thông báo, hiện lỗi từng ô, định dạng số.

/**
 * Gọi API của backend, trả về JSON (204 thì trả null).
 * Lỗi 4xx/5xx thì ném Error có: message (tiếng Việt từ API), status, ma, truong (lỗi từng ô).
 * Chưa đăng nhập hoặc phiên hết hạn (401 CHUA_DANG_NHAP) thì tự chuyển về màn đăng nhập.
 */
export async function goiApi(url, { method = 'GET', duLieu } = {}) {
  const headers = { Accept: 'application/json' };
  if (duLieu !== undefined) headers['Content-Type'] = 'application/json';
  // Token CSRF gắn với phiên và phiên đổi sau khi đăng nhập, nên lấy token ngay trước mỗi lần ghi
  if (method !== 'GET') headers['X-CSRF-Token'] = await layToken();

  let phanHoi;
  try {
    phanHoi = await fetch(url, {
      method,
      headers,
      body: duLieu === undefined ? undefined : JSON.stringify(duLieu),
    });
  } catch {
    throw taoLoi(0, {
      ma: 'MAT_KET_NOI',
      thongBao: 'Không kết nối được máy chủ, vui lòng thử lại',
    });
  }

  const laJson = phanHoi.headers.get('content-type')?.includes('application/json');
  const noiDung = laJson ? await phanHoi.json() : null;
  if (phanHoi.ok) return noiDung;

  const loi = taoLoi(phanHoi.status, noiDung?.loi);
  if (loi.ma === 'CHUA_DANG_NHAP') veDangNhap();
  throw loi;
}

function taoLoi(
  status,
  { ma = '', thongBao = 'Có lỗi xảy ra, vui lòng thử lại', truong = {} } = {},
) {
  return Object.assign(new Error(thongBao), { status, ma, truong });
}

async function layToken() {
  return (await goiApi('/api/xac-thuc/csrf')).duLieu.csrfToken;
}

/** Về màn đăng nhập, nhớ trang đang xem để quay lại */
function veDangNhap() {
  const tiep = location.pathname.slice(1) + location.search;
  location.replace(`/dang-nhap.html?tiep=${encodeURIComponent(tiep)}`);
}

/** Trang sẽ mở sau khi đăng nhập. Chỉ nhận ba trang của frontend, tránh bị dẫn sang trang lạ. */
export function trangTiepTheo() {
  const tiep = new URLSearchParams(location.search).get('tiep') ?? '';
  return /^(ben-xe|ben-xe-form|bao-cao)\.html(\?|$)/.test(tiep) ? `/${tiep}` : '/ben-xe.html';
}

// Cookie phiên là HttpOnly và chưa có API "tôi là ai", nên giữ họ tên để hiện trên thanh điều hướng
export const luuHoTen = (hoTen) => sessionStorage.setItem('hoTen', hoTen);

/** Vẽ thanh điều hướng vào <header id="dauTrang" data-trang="ben-xe|bao-cao"> */
export function veDauTrang() {
  const khung = document.getElementById('dauTrang');
  const muc = [
    ['ben-xe', 'Bến xe'],
    ['bao-cao', 'Báo cáo'],
  ].map(([ma, ten]) => {
    const dangXem = khung.dataset.trang === ma;
    const a = tao(
      'a',
      { href: `/${ma}.html`, className: `nav-link px-2 ${dangXem ? 'active' : ''}` },
      ten,
    );
    if (dangXem) a.setAttribute('aria-current', 'page');
    return a;
  });
  const nut = tao(
    'button',
    { type: 'button', className: 'btn btn-sm btn-outline-light' },
    'Đăng xuất',
  );
  nut.addEventListener('click', () => dangXuat(nut));

  khung.className = 'navbar navbar-dark bg-dark';
  khung.replaceChildren(
    tao(
      'div',
      { className: 'container gap-2' },
      tao('span', { className: 'navbar-brand mb-0 d-none d-sm-inline' }, 'Quản trị vé xe'),
      tao('nav', { className: 'navbar-nav flex-row me-auto' }, ...muc),
      tao(
        'span',
        { className: 'small text-white-50 d-none d-md-inline' },
        sessionStorage.getItem('hoTen') ?? '',
      ),
      nut,
    ),
  );
  hienThongBaoDaHen();
}

async function dangXuat(nut) {
  nut.disabled = true;
  try {
    await goiApi('/api/xac-thuc/dang-xuat', { method: 'POST' });
    sessionStorage.clear();
    location.replace('/dang-nhap.html');
  } catch (loi) {
    nut.disabled = false;
    hienThongBao(loi.message, 'danger');
  }
}

/** Hiện thông báo trong <div id="thongBao">. Gọi không có nội dung thì xóa thông báo cũ. */
export function hienThongBao(noiDung, kieu = 'success') {
  const khung = document.getElementById('thongBao');
  khung.replaceChildren();
  if (!noiDung) return;
  khung.append(
    tao(
      'div',
      { className: `alert alert-${kieu}`, role: kieu === 'danger' ? 'alert' : 'status' },
      noiDung,
    ),
  );
}

/** Hẹn thông báo hiện ở trang kế tiếp (sau khi lưu xong và quay về danh sách) */
export const henThongBao = (noiDung) => sessionStorage.setItem('thongBao', noiDung);

function hienThongBaoDaHen() {
  const noiDung = sessionStorage.getItem('thongBao');
  if (!noiDung) return;
  sessionStorage.removeItem('thongBao');
  hienThongBao(noiDung);
}

/** Hiện loi.truong của API dưới từng ô (ô có name trùng tên trường) và đưa con trỏ về ô sai đầu tiên */
export function hienLoiForm(form, truong = {}) {
  for (const o of form.elements) {
    if (!o.name) continue;
    const thongBao = truong[o.name];
    const dong = document.getElementById(`loi-${o.name}`);
    o.classList.toggle('is-invalid', Boolean(thongBao));
    o.setAttribute('aria-invalid', String(Boolean(thongBao)));
    if (dong) dong.textContent = thongBao ?? '';
  }
  form.querySelector('.is-invalid')?.focus();
}

/** Tạo phần tử; chữ đi qua text node nên dữ liệu từ API không chạy được như HTML */
export function tao(the, thuocTinh = {}, ...con) {
  const o = Object.assign(document.createElement(the), thuocTinh);
  o.append(...con);
  return o;
}

/** Một hàng của bảng. Ô là chuỗi/phần tử, hoặc { so: '...' } cho cột số canh phải. */
export const hang = (...o) =>
  tao(
    'tr',
    {},
    ...o.map((x) =>
      x?.so === undefined ? tao('td', {}, x) : tao('td', { className: 'so' }, String(x.so)),
    ),
  );

export const hangTrong = (soCot, noiDung) =>
  tao(
    'tr',
    {},
    tao('td', { colSpan: soCot, className: 'text-center text-body-secondary py-4' }, noiDung),
  );

export const tien = (n) =>
  new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(n);
/** Nhãn trục biểu đồ: 5000000 -> '5 Tr' */
export const soGon = (n) => new Intl.NumberFormat('vi-VN', { notation: 'compact' }).format(n);
export const so = (n) => new Intl.NumberFormat('vi-VN').format(n);
export const phanTram = (n) => (n === null ? 'Chưa có' : `${so(n)}%`);
/** '2026-12-13' -> '13/12/2026' */
export const ngay = (chuoi) => chuoi.split('-').reverse().join('/');
