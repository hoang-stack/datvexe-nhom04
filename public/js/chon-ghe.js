const khung = document.querySelector('#k04-chon-ghe');

if (khung) {
  const chuyenId = Number(khung.dataset.chuyenId);
  const giaVe = Number(khung.dataset.giaVe);
  const gioiHan = Number(khung.dataset.gioiHan);
  const sanSang = khung.dataset.sanSang === 'true';

  const dangChon = new Set();
  const cacNut = [...khung.querySelectorAll('button.k04-ghe')];
  const nutTiepTuc = document.querySelector('#k04-tiep-tuc');
  const soGhe = document.querySelector('#k04-so-ghe');
  const danhSachGhe = document.querySelector('#k04-danh-sach-ghe');
  const tongTien = document.querySelector('#k04-tong-tien');
  const thongBao = document.querySelector('#k04-thong-bao');
  const canhBao = document.querySelector('#k04-canh-bao');

  const tien = new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  });

  let dangGui = false;
  let dangTai = true;
  let chuyenHopLe = false;

  function capNhatTong() {
    const danhSach = [...dangChon].sort();
    soGhe.textContent = String(danhSach.length);
    danhSachGhe.textContent = danhSach.length
      ? danhSach.join(', ')
      : 'Chưa chọn ghế';
    tongTien.textContent = tien.format(danhSach.length * giaVe);

    nutTiepTuc.disabled =
      !sanSang || !chuyenHopLe || dangTai ||
      dangGui || danhSach.length === 0;
  }

  function baoLoi(noiDung) {
    thongBao.textContent = noiDung;
  }

  async function taiTrangThai() {
    dangTai = true;
    capNhatTong();

    try {
      const res = await fetch(
        `/api/chuyen/${encodeURIComponent(chuyenId)}/ghe`,
        { headers: { Accept: 'application/json' }, cache: 'no-store' }
      );

      if (!res.ok) throw new Error('Không thể tải trạng thái ghế.');

      const data = await res.json();

      chuyenHopLe = data.trangThaiChuyen === 'active' &&
        Number(data.giaVe) === giaVe;

      const trangThaiTheoMa = new Map(
        data.ghe.map(ghe => [ghe.maGhe, ghe.trangThai])
      );

      for (const nut of cacNut) {
        const ma = nut.dataset.maGhe;
        const trangThai = trangThaiTheoMa.get(ma);
        const trong = trangThai === 'trong';

        if (!trong) dangChon.delete(ma);

        nut.disabled = !trong;
        nut.classList.remove(
          'btn-primary', 'btn-outline-secondary',
          'btn-warning', 'btn-secondary'
        );

        if (!trong) {
          nut.classList.add(
            trangThai === 'dang_giu' ? 'btn-warning' : 'btn-secondary'
          );
          nut.setAttribute('aria-pressed', 'false');
        } else if (dangChon.has(ma)) {
          nut.classList.add('btn-primary');
          nut.setAttribute('aria-pressed', 'true');
        } else {
          nut.classList.add('btn-outline-secondary');
          nut.setAttribute('aria-pressed', 'false');
        }
      }

      if (!sanSang) {
        canhBao.textContent =
          'Trạng thái ghế đã được cập nhật từ PostgreSQL. ' +
          'Chức năng đặt vé sẽ mở khi thông tin chuyến xe thật được tích hợp.';
      } else if (!chuyenHopLe) {
        canhBao.textContent =
          'Thông tin chuyến hoặc giá vé chưa đồng bộ. Vui lòng thử lại.';
      } else {
        canhBao.textContent =
          `Còn ${data.soGheTrong} ghế trống. ` +
          'Trạng thái ghế có thể thay đổi khi người khác đặt vé.';
      }
    } catch (err) {
      chuyenHopLe = false;
      baoLoi(err.message);
      cacNut.forEach(nut => { nut.disabled = true; });
    } finally {
      dangTai = false;
      capNhatTong();
    }
  }

  khung.addEventListener('click', event => {
    const nut = event.target.closest('button.k04-ghe');
    if (!nut || nut.disabled || dangGui || dangTai) return;

    const ma = nut.dataset.maGhe;
    if (!ma) return;

    baoLoi('');

    if (dangChon.has(ma)) {
      dangChon.delete(ma);
      nut.classList.replace('btn-primary', 'btn-outline-secondary');
      nut.setAttribute('aria-pressed', 'false');
    } else {
      if (dangChon.size >= gioiHan) {
        baoLoi(`Chỉ được chọn tối đa ${gioiHan} ghế.`);
        return;
      }
      dangChon.add(ma);
      nut.classList.replace('btn-outline-secondary', 'btn-primary');
      nut.setAttribute('aria-pressed', 'true');
    }

    capNhatTong();
  });

  nutTiepTuc.addEventListener('click', async () => {
    if (!sanSang || !chuyenHopLe || dangGui || dangTai || !dangChon.size) {
      return;
    }

    dangGui = true;
    baoLoi('');
    capNhatTong();

    try {
      const csrf = document.querySelector(
        'meta[name="csrf-token"]'
      )?.content;

      const headers = { 'Content-Type': 'application/json' };
      if (csrf) headers['X-CSRF-Token'] = csrf;

      const res = await fetch('/api/dat-ve/giu-ghe', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({
          chuyenId,
          ghe: [...dangChon].sort(),
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (res.status === 409) {
          throw new Error('Có ghế vừa được người khác đặt. Vui lòng chọn lại.');
        }
        throw new Error(
          data.thongBao || data.message || 'Không thể giữ ghế.'
        );
      }

      if (!/^[A-Z0-9]{8}$/.test(data.maDatCho || '')) {
        throw new Error('Máy chủ trả về mã đặt chỗ không hợp lệ.');
      }

      window.location.assign(
        `/dat-ve/${encodeURIComponent(data.maDatCho)}/thong-tin`
      );
    } catch (err) {
      baoLoi(err.message);
      await taiTrangThai();
    } finally {
      dangGui = false;
      capNhatTong();
    }
  });

  capNhatTong();
  taiTrangThai();
}
