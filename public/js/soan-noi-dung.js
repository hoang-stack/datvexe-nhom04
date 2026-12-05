// Khung soạn nội dung có định dạng (partial noi-dung/soan-noi-dung), dùng ở Q08 và Q10.
// Chữ nhập trong khung được chép sang ô textarea khi gửi form; server lọc lại bằng sanitize-html.

/** Chỉ nhận http(s), mailto, tel hoặc đường dẫn trong trang (/...); thiếu thì tự thêm https:// */
function chuanHoaLienKet(nhap) {
  const url = nhap.trim();
  if (/^(https?:\/\/.|mailto:.|tel:.|\/(?!\/))/i.test(url)) return url;
  return /^[\w-]+(\.[\w-]+)+/.test(url) ? `https://${url}` : '';
}

for (const khoi of document.querySelectorAll('[data-soan]')) {
  const khung = khoi.querySelector('[data-khung]');
  const oNhap = khoi.querySelector('[data-o]');
  const thanhNut = khoi.querySelector('[data-thanh-nut]');

  khung.innerHTML = oNhap.value; // server đã lọc trước khi đưa vào ô này
  khoi.classList.add('dang-soan');
  khoi.querySelector('label').addEventListener('click', () => khung.focus());
  document.execCommand('defaultParagraphSeparator', false, 'p');
  document.execCommand('styleWithCSS', false, false);

  // Bấm nút không làm mất phần chữ đang chọn
  thanhNut.addEventListener('mousedown', (e) => {
    if (e.target.closest('button')) e.preventDefault();
  });
  thanhNut.addEventListener('click', (e) => {
    const nut = e.target.closest('button');
    if (!nut) return;
    khung.focus();
    let giaTri = nut.dataset.giaTri ?? null;
    if (nut.dataset.lenh === 'createLink') {
      giaTri = chuanHoaLienKet(window.prompt('Địa chỉ liên kết', 'https://') ?? '');
      if (!giaTri) return;
    }
    document.execCommand(nut.dataset.lenh, false, giaTri);
  });

  // Dán: chỉ lấy chữ, không mang theo định dạng của Word hay trang khác
  khung.addEventListener('paste', (e) => {
    e.preventDefault();
    document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
  });

  oNhap.form.addEventListener('submit', () => {
    oNhap.value = khung.innerHTML;
  });
}
