// Q02: thêm, xóa điểm đón/trả bằng AJAX (partial danh-muc/bang-diem).
// Xóa dùng hộp xác nhận chung: chung.js hỏi trước, bấm Đồng ý thì form được gửi lại kèm data-da-xac-nhan,
// lúc đó file này chặn lại và gọi AJAX thay vì tải lại trang.
import { goiApi, hienLoiForm } from '/js/chung.js';

const NHAN_LOAI = { don: 'Đón', tra: 'Trả', ca_hai: 'Cả hai' };

function capNhatDongTrong(bang) {
  const conDong = bang.querySelector('[data-diem-id]:not([data-diem-id=""])');
  bang.querySelector('[data-dong-trong]').hidden = Boolean(conDong);
}

function baoLoi(bang, thongBao) {
  const o = bang.querySelector('[data-loi-diem]');
  o.textContent = thongBao;
  o.hidden = !thongBao;
}

/** Chép khuôn dòng, điền dữ liệu bằng textContent (không chèn HTML từ dữ liệu) */
function taoDong(bang, diem) {
  const dong = bang.querySelector('[data-khuon-dong]').content.firstElementChild.cloneNode(true);
  dong.dataset.diemId = diem.id;
  for (const o of dong.querySelectorAll('[data-o]')) {
    const truong = o.dataset.o;
    o.textContent = truong === 'loai' ? NHAN_LOAI[diem.loai] : (diem[truong] ?? '');
  }
  const form = dong.querySelector('form[data-xoa-diem]');
  form.action = `/api/quan-tri/diem-don-tra/${diem.id}/xoa`;
  form.dataset.xacNhan = `Xóa điểm ${diem.ten}?`;
  return dong;
}

for (const bang of document.querySelectorAll('[data-bang-diem]')) {
  const formThem = bang.querySelector('form[data-them-diem]');

  formThem.addEventListener('submit', async (suKien) => {
    suKien.preventDefault();
    baoLoi(bang, '');
    hienLoiForm(formThem, {});
    const duLieu = Object.fromEntries(new FormData(formThem));
    const nut = formThem.querySelector('button[type="submit"]');
    nut.disabled = true;
    try {
      const { diem } = await goiApi('/api/quan-tri/diem-don-tra', { method: 'POST', duLieu });
      bang.querySelector('[data-dong-diem]').prepend(taoDong(bang, diem));
      formThem.reset();
      capNhatDongTrong(bang);
    } catch (loi) {
      hienLoiForm(formThem, loi.truong);
      if (!Object.keys(loi.truong ?? {}).length) baoLoi(bang, loi.message);
    } finally {
      nut.disabled = false;
    }
  });

  bang.addEventListener('submit', async (suKien) => {
    const form = suKien.target.closest('form[data-xoa-diem]');
    if (!form || !form.dataset.daXacNhan) return; // chưa xác nhận: để chung.js hiện hộp hỏi
    suKien.preventDefault();
    suKien.stopPropagation(); // không để chung.js thấy lần gửi này (cờ đã bị xóa ngay dưới)
    delete form.dataset.daXacNhan;
    baoLoi(bang, '');
    try {
      await goiApi(form.action, { method: 'POST' });
      form.closest('tr').remove();
      capNhatDongTrong(bang);
    } catch (loi) {
      baoLoi(bang, loi.message);
    }
  });
}
