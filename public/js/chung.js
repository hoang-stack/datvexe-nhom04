// JS dùng chung cho mọi trang Bootstrap (layout khách, layout quản trị nạp sẵn bằng <script type="module">).
// Trang cần JS riêng: tạo file public/js/<ten>.js rồi res.render(view, { js: ['/js/<ten>.js'] }),
// trong file đó: import { goiApi } from '/js/chung.js';
// Không viết <script> trong file .hbs và không dùng onclick="..." (để sau này bật được CSP).

const layCsrfToken = () => document.querySelector('meta[name="csrf-token"]')?.content ?? '';

/**
 * Gọi AJAX, tự gửi kèm CSRF token, trả về JSON.
 *   const ghe = await goiApi(`/api/chuyen/${chuyenId}/ghe`);
 *   const traLoi = await goiApi('/tro-ly', { method: 'POST', duLieu: { cauHoi } });
 * Lỗi (status 4xx, 5xx) thì ném Error có: message (tiếng Việt), status, ma, truong (lỗi từng ô).
 */
export async function goiApi(url, { method = 'GET', duLieu } = {}) {
  const coBody = duLieu !== undefined;
  const phanHoi = await fetch(url, {
    method,
    credentials: 'same-origin',
    headers: {
      Accept: 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
      'x-csrf-token': layCsrfToken(),
      ...(coBody && { 'Content-Type': 'application/json' }),
    },
    body: coBody ? JSON.stringify(duLieu) : undefined,
  });

  const laJson = phanHoi.headers.get('content-type')?.includes('application/json');
  const noiDung = laJson ? await phanHoi.json() : null;
  if (!phanHoi.ok) {
    const loi = new Error(noiDung?.loi?.thongBao ?? 'Có lỗi xảy ra, vui lòng thử lại');
    loi.status = phanHoi.status;
    loi.ma = noiDung?.loi?.ma;
    loi.truong = noiDung?.loi?.truong ?? {};
    throw loi;
  }
  return noiDung;
}

/**
 * Hiện lỗi từng ô (từ loi.truong của goiApi) theo đúng kiểu Bootstrap như form tải lại trang.
 *   try { await goiApi(...) } catch (loi) { hienLoiForm(form, loi.truong) }
 */
export function hienLoiForm(form, truong = {}) {
  for (const o of form.querySelectorAll('.is-invalid')) o.classList.remove('is-invalid');
  for (const cu of form.querySelectorAll('.invalid-feedback[data-tu-js]')) cu.remove();
  for (const [ten, thongBao] of Object.entries(truong)) {
    const o = form.elements.namedItem(ten);
    if (!o || !o.classList) continue;
    o.classList.add('is-invalid');
    const dong = document.createElement('div');
    dong.className = 'invalid-feedback';
    dong.dataset.tuJs = '1';
    dong.textContent = thongBao;
    o.insertAdjacentElement('afterend', dong);
  }
}

// Hộp xác nhận cho mọi <form data-xac-nhan="..."> (partial xac-nhan có sẵn trong layout)
function caiHopXacNhan() {
  const hop = document.getElementById('hopXacNhan');
  if (!hop || !window.bootstrap) return;
  const modal = window.bootstrap.Modal.getOrCreateInstance(hop);
  let formDangCho = null;

  document.addEventListener('submit', (suKien) => {
    const form = suKien.target.closest('form[data-xac-nhan]');
    if (!form || form.dataset.daXacNhan) return;
    suKien.preventDefault();
    formDangCho = form;
    hop.querySelector('[data-noi-dung]').textContent = form.dataset.xacNhan;
    modal.show();
  });

  hop.querySelector('[data-dong-y]').addEventListener('click', () => {
    if (!formDangCho) return;
    formDangCho.dataset.daXacNhan = '1';
    modal.hide();
    formDangCho.requestSubmit();
  });
}

caiHopXacNhan();
