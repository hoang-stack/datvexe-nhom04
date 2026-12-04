// Xem trước ảnh vừa chọn và báo sớm ảnh sai (partial noi-dung/o-anh). Server vẫn kiểm tra lại.
const TOI_DA = 2 * 1024 * 1024;

function loiCuaAnh(file) {
  if (!file) return '';
  if (!['image/jpeg', 'image/png'].includes(file.type)) return 'Chỉ nhận ảnh JPG hoặc PNG';
  return file.size > TOI_DA ? 'Ảnh tối đa 2 MB' : '';
}

for (const khoi of document.querySelectorAll('[data-o-anh]')) {
  const oChon = khoi.querySelector('input[type="file"]');
  const anh = khoi.querySelector('[data-xem-truoc]');
  const chuaCo = khoi.querySelector('[data-chua-co]');
  const oLoi = khoi.querySelector('[data-loi-anh]');
  const anhCu = anh.getAttribute('src');

  const hien = (src) => {
    if (src) anh.src = src;
    anh.classList.toggle('d-none', !src);
    chuaCo.classList.toggle('d-none', Boolean(src));
  };

  oChon.addEventListener('change', () => {
    const file = oChon.files[0];
    const loi = loiCuaAnh(file);
    oLoi.textContent = loi;
    oChon.classList.toggle('is-invalid', Boolean(loi));
    if (loi) oChon.value = '';
    if (!file || loi) {
      hien(anhCu);
      return;
    }
    const docFile = new FileReader();
    docFile.addEventListener('load', () => hien(docFile.result));
    docFile.readAsDataURL(file);
  });
}
