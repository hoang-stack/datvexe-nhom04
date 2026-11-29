// T01 Đăng ký (Hoàng): rời ô email thì hỏi server email đã được dùng chưa (QT02), báo ngay dưới ô.
// Chỉ để báo sớm cho người dùng: server vẫn kiểm tra lại khi gửi form (không tin trình duyệt).
import { goiApi } from '/js/chung.js';

const form = document.getElementById('form-dang-ky');
const oEmail = form?.elements.namedItem('email');

// Email trông hợp lệ thì mới hỏi server (sai dạng thì để server báo khi gửi form)
const giongEmail = (chuoi) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(chuoi);

/** Bỏ lỗi đang hiện dưới ô email (cả lỗi server vẽ sẵn lẫn lỗi do file này thêm) */
function xoaLoi() {
  oEmail.classList.remove('is-invalid');
  oEmail.removeAttribute('aria-describedby');
  for (const dong of oEmail.parentElement.querySelectorAll('.invalid-feedback')) dong.remove();
}

/** Hiện lỗi dưới ô email; coLinkDangNhap thì thêm link "Đăng nhập?" như bản Figma */
function hienLoi(thongBao, coLinkDangNhap) {
  xoaLoi();
  const dong = document.createElement('div');
  dong.className = 'invalid-feedback';
  dong.id = 'loi-email';
  dong.textContent = coLinkDangNhap ? `${thongBao}. ` : thongBao;
  if (coLinkDangNhap) {
    const link = document.createElement('a');
    link.href = '/dang-nhap';
    link.textContent = 'Đăng nhập?';
    dong.append(link);
  }
  oEmail.classList.add('is-invalid');
  oEmail.setAttribute('aria-describedby', 'loi-email');
  oEmail.insertAdjacentElement('afterend', dong);
}

let daKiemTra = ''; // email vừa hỏi, để rời ô nhiều lần không hỏi lại

async function kiemTraEmail() {
  const email = oEmail.value.trim();
  if (!giongEmail(email) || email.toLowerCase() === daKiemTra) return;
  daKiemTra = email.toLowerCase();

  try {
    const { daDung } = await goiApi('/api/dang-ky/kiem-tra-email', {
      method: 'POST',
      duLieu: { email },
    });
    if (oEmail.value.trim() !== email) return; // người dùng đã sửa ô trong lúc chờ trả lời
    if (daDung) hienLoi('Email này đã được dùng để đăng ký', true);
    else xoaLoi();
  } catch (loi) {
    daKiemTra = ''; // lần sau rời ô thì hỏi lại
    if (loi.truong?.email) hienLoi(loi.truong.email, false);
    // Lỗi khác (mất mạng, gọi quá nhiều lần): bỏ qua, server vẫn kiểm tra khi gửi form
  }
}

if (oEmail) {
  oEmail.addEventListener('blur', kiemTraEmail);
  // Đang sửa email thì bỏ lỗi cũ, rời ô sẽ kiểm tra lại
  oEmail.addEventListener('input', () => {
    daKiemTra = '';
    if (oEmail.classList.contains('is-invalid')) xoaLoi();
  });
}
