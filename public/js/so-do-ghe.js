// Q04 Trình dựng sơ đồ ghế: bấm ô để bật/tắt ghế, đổi số tầng/hàng/cột thì vẽ lại lưới (giữ các ô
// còn nằm trong lưới), mã ghế đánh lại sau mỗi thay đổi. Bấm Lưu: ghi các ô đang bật vào ô ẩn viTri.
// Server vẫn kiểm tra lại và tự đánh mã ghế, JS chỉ để người dùng thấy trước.

const form = document.querySelector('form[data-dung-so-do]');

if (form) {
  const khungLuoi = form.querySelector('[data-luoi]');
  const oTongGhe = form.querySelector('[data-tong-ghe]');
  const chonLoai = form.querySelector('[data-loai-ghe]');
  const so = (ten, nho, lon) =>
    Math.min(Math.max(Number.parseInt(form.elements[ten].value, 10) || nho, nho), lon);
  const khoa = (tang, hang, cot) => `${tang}-${hang}-${cot}`;

  // Các ô đang bật: khóa "tầng-hàng-cột"
  const dangBat = new Set(
    [...khungLuoi.querySelectorAll('[data-o][data-bat]')].map((o) =>
      khoa(o.dataset.tang, o.dataset.hang, o.dataset.cot),
    ),
  );

  // Sơ đồ mới: bật sẵn mọi ô, chừa cột giữa làm lối đi nếu số cột lẻ và từ 3 trở lên
  if (form.hasAttribute('data-moi')) {
    const soCot = so('soCot', 1, 6);
    const loiDi = soCot >= 3 && soCot % 2 === 1 ? (soCot + 1) / 2 : 0;
    for (let t = 1; t <= so('soTang', 1, 2); t += 1)
      for (let h = 1; h <= so('soHang', 1, 20); h += 1)
        for (let c = 1; c <= soCot; c += 1) if (c !== loiDi) dangBat.add(khoa(t, h, c));
  }

  function veLai() {
    const soTang = so('soTang', 1, 2);
    const soHang = so('soHang', 1, 20);
    const soCot = so('soCot', 1, 6);
    const giuong = chonLoai.value === 'giuong_nam';

    // Bỏ các ô nằm ngoài lưới mới
    for (const k of [...dangBat]) {
      const [t, h, c] = k.split('-').map(Number);
      if (t > soTang || h > soHang || c > soCot) dangBat.delete(k);
    }

    khungLuoi.replaceChildren();
    for (let t = 1; t <= soTang; t += 1) {
      let dem = 0;
      const cotTang = document.createElement('div');
      const tieuDe = document.createElement('div');
      tieuDe.className = 'fw-semibold mb-2';
      tieuDe.textContent = soTang === 1 ? 'Một tầng' : t === 1 ? 'Tầng dưới' : 'Tầng trên';
      const khung = document.createElement('div');
      khung.className = 'border rounded-4 bg-body-tertiary p-3';
      if (t === 1) {
        const taiXe = document.createElement('div');
        taiXe.className = 'd-flex justify-content-end mb-2';
        taiXe.innerHTML =
          '<span class="badge text-bg-secondary"><i class="bi bi-person-badge"></i> Tài xế</span>';
        khung.append(taiXe);
      }
      for (let h = 1; h <= soHang; h += 1) {
        const hang = document.createElement('div');
        hang.className = 'd-flex gap-2 mb-2';
        for (let c = 1; c <= soCot; c += 1) {
          const bat = dangBat.has(khoa(t, h, c));
          const nut = document.createElement('button');
          nut.type = 'button';
          nut.dataset.o = khoa(t, h, c);
          nut.className = `btn btn-sm ${bat ? 'btn-primary' : 'btn-outline-secondary'}`;
          nut.style.width = '3.5rem';
          nut.style.height = bat && giuong ? '3.5rem' : '2.5rem';
          if (!bat) nut.style.borderStyle = 'dashed';
          nut.setAttribute('aria-pressed', String(bat));
          if (bat) {
            dem += 1;
            nut.textContent = `${t === 1 ? 'A' : 'B'}${String(dem).padStart(2, '0')}`;
          } else {
            nut.innerHTML = '<span class="small text-body-secondary">trống</span>';
          }
          hang.append(nut);
        }
        khung.append(hang);
      }
      cotTang.append(tieuDe, khung);
      khungLuoi.append(cotTang);
    }
    oTongGhe.textContent = dangBat.size;
  }

  khungLuoi.addEventListener('click', (e) => {
    const nut = e.target.closest('button[data-o]');
    if (!nut) return;
    const k = nut.dataset.o;
    if (dangBat.has(k)) dangBat.delete(k);
    else dangBat.add(k);
    veLai();
  });

  for (const ten of ['soHang', 'soCot']) form.elements[ten].addEventListener('change', veLai);

  // Thêm tầng trên: chép cách xếp ghế của tầng dưới để khỏi bấm lại từng ô
  form.elements.soTang.addEventListener('change', () => {
    if (so('soTang', 1, 2) === 2 && ![...dangBat].some((k) => k.startsWith('2-'))) {
      for (const k of [...dangBat]) if (k.startsWith('1-')) dangBat.add(`2-${k.slice(2)}`);
    }
    veLai();
  });
  chonLoai.addEventListener('change', veLai);

  form.addEventListener('submit', () => {
    form.elements.viTri.value = JSON.stringify(
      [...dangBat].map((k) => {
        const [tang, hang, cot] = k.split('-').map(Number);
        return { tang, hang, cot, loaiGhe: chonLoai.value };
      }),
    );
  });

  veLai();
}
