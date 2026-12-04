import { goiApi } from '/js/chung.js';

const chat = document.querySelector('#tro-ly-chat');
if (chat) {
  const khung = chat.querySelector('#tro-ly-khung');
  const nutMo = chat.querySelector('[data-mo]');
  const nutDong = chat.querySelector('[data-dong]');
  const lichSu = chat.querySelector('[data-tin-nhan]');
  const loi = chat.querySelector('[data-loi]');
  const form = chat.querySelector('[data-form]');
  const oNhap = form.elements.cauHoi;
  const nutGui = form.querySelector('button[type="submit"]');
  let daTai = false;
  let dangGui = false;

  function hienLoi(noiDung = '') {
    loi.textContent = noiDung;
    loi.hidden = !noiDung;
  }

  function veTinNhan(tinNhan) {
    const tin = document.createElement('div');
    tin.className = tinNhan.vai === 'khach' ? 'tro-ly-tin-khach' : 'tro-ly-tin-tra-loi';
    const noiDung = document.createElement('p');
    noiDung.textContent = tinNhan.noiDung;
    tin.append(noiDung);
    for (const { url, nhan } of tinNhan.lienKet ?? []) {
      if (!/^\/dat-ve\/\d+\/chon-ghe$/.test(url)) continue;
      const link = document.createElement('a');
      link.href = url;
      link.textContent = nhan;
      tin.append(link);
    }
    for (const goiY of tinNhan.goiY ?? []) {
      const nut = document.createElement('button');
      nut.type = 'button';
      nut.textContent = goiY;
      nut.addEventListener('click', () => {
        if (dangGui) return;
        oNhap.value = goiY;
        form.requestSubmit();
      });
      tin.append(nut);
    }
    return tin;
  }

  function veLichSu(dsTin) {
    const tin = dsTin.length
      ? dsTin
      : [
          {
            noiDung: 'Mình có thể giúp bạn tìm chuyến, tra cứu vé và xem chính sách.',
            goiY: ['Tìm chuyến', 'Tra cứu vé', 'Chính sách hủy'],
          },
        ];
    lichSu.replaceChildren(...tin.map(veTinNhan));
    lichSu.scrollTop = lichSu.scrollHeight;
  }

  async function moChat() {
    nutMo.setAttribute('aria-expanded', 'true');
    khung.hidden = false;
    if (!daTai && !dangGui) {
      dangGui = true;
      nutGui.disabled = true;
      hienLoi();
      try {
        const { tinNhan } = await goiApi('/tro-ly');
        veLichSu(tinNhan);
        daTai = true;
      } catch (loiGui) {
        hienLoi(loiGui.message);
      } finally {
        dangGui = false;
        nutGui.disabled = false;
      }
    }
    if (!khung.hidden) oNhap.focus();
  }

  function dongChat() {
    nutMo.setAttribute('aria-expanded', 'false');
    khung.hidden = true;
    nutMo.focus();
  }

  nutMo.addEventListener('click', () => (khung.hidden ? moChat() : dongChat()));
  nutDong.addEventListener('click', dongChat);
  khung.addEventListener('keydown', (suKien) => {
    if (suKien.key === 'Escape') dongChat();
  });
  form.addEventListener('submit', async (suKien) => {
    suKien.preventDefault();
    const cauHoi = oNhap.value.trim();
    if (!cauHoi || dangGui) return;
    dangGui = true;
    nutGui.disabled = true;
    oNhap.readOnly = true;
    hienLoi();
    try {
      const { tinNhan } = await goiApi('/tro-ly', { method: 'POST', duLieu: { cauHoi } });
      veLichSu(tinNhan);
      daTai = true;
      oNhap.value = '';
    } catch (loiGui) {
      hienLoi(loiGui.message);
    } finally {
      nutGui.disabled = false;
      oNhap.readOnly = false;
      dangGui = false;
      if (!khung.hidden) oNhap.focus();
    }
  });

  chat.hidden = false;
}
