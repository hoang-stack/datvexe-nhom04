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
  let dangTai = false;
  let chuyenHopLe = false;
  let roiTrang = false;
  let boDem = null;
  let yeuCau = null;
  const CHU_KY = 5000;
  const HAN_TAI = 10000;

  function capNhatChu(phanTu, noiDung) {
    if (phanTu.textContent !== noiDung) phanTu.textContent = noiDung;
  }

  function capNhatTong() {
    const danhSach = [...dangChon].sort();
    capNhatChu(soGhe, String(danhSach.length));
    capNhatChu(danhSachGhe, danhSach.length ? danhSach.join(', ') : 'Chưa chọn ghế');
    capNhatChu(tongTien, tien.format(danhSach.length * giaVe));

    nutTiepTuc.disabled =
      !sanSang || !chuyenHopLe || dangTai ||
      dangGui || danhSach.length === 0;
  }

  function baoLoi(noiDung) {
    thongBao.textContent = noiDung;
  }

  async function taiTrangThai({ sauGiuGhe = false } = {}) {
    if (roiTrang || document.hidden || dangTai || (dangGui && !sauGiuGhe)) return;
    dangTai = true;
    capNhatTong();
    const controller = new AbortController();
    yeuCau = controller;
    const hetHan = setTimeout(() => controller.abort(), HAN_TAI);

    try {
      const res = await fetch(
        `/api/chuyen/${encodeURIComponent(chuyenId)}/ghe`,
        { headers: { Accept: 'application/json' }, cache: 'no-store', signal: controller.signal }
      );

      if (!res.ok) throw new Error('Không thể tải trạng thái ghế.');

      const data = await res.json();

      if (roiTrang) return;
      if (controller.signal.aborted) throw new Error('Yêu cầu cập nhật đã bị hủy.');
      const trangThaiTheoMa = new Map(
        data.ghe.map(ghe => [ghe.maGhe, ghe.trangThai])
      );
      const soDoKhop = trangThaiTheoMa.size === cacNut.length &&
        cacNut.every(nut => trangThaiTheoMa.has(nut.dataset.maGhe));
      chuyenHopLe = sanSang && data.coTheDat === true && data.trangThaiChuyen === 'active' &&
        Number(data.giaVe) === giaVe && soDoKhop;
      const biBo = [];

      for (const nut of cacNut) {
        const ma = nut.dataset.maGhe;
        const trangThai = trangThaiTheoMa.get(ma);
        const trong = trangThai === 'trong';

        if ((!trong || !chuyenHopLe) && dangChon.delete(ma)) biBo.push(ma);

        nut.disabled = !trong || !chuyenHopLe;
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

      if (biBo.length) {
        baoLoi(chuyenHopLe
          ? `Ghế ${biBo.sort().join(', ')} không còn trống, đã bỏ khỏi lựa chọn. Vui lòng chọn lại.`
          : 'Thông tin chuyến đã thay đổi, các ghế đã chọn được bỏ. Vui lòng tải lại trang.');
      }

      let noiDung;
      if (!sanSang) {
        noiDung =
          'Trạng thái ghế đã được cập nhật từ PostgreSQL. ' +
          'Chức năng đặt vé sẽ mở khi thông tin chuyến xe thật được tích hợp.';
      } else if (!chuyenHopLe) {
        noiDung =
          'Chuyến không còn nhận đặt vé hoặc thông tin giá/sơ đồ đã thay đổi. Vui lòng tải lại trang.';
      } else {
        noiDung =
          `Còn ${data.soGheTrong} ghế trống. ` +
          'Tự cập nhật mỗi 5 giây.';
      }
      capNhatChu(canhBao, noiDung);
    } catch {
      if (!roiTrang) {
        chuyenHopLe = false;
        capNhatChu(canhBao, 'Không thể cập nhật ghế. Hệ thống sẽ tự thử lại khi có kết nối.');
        cacNut.forEach(nut => { nut.disabled = true; });
      }
    } finally {
      clearTimeout(hetHan);
      yeuCau = null;
      dangTai = false;
      capNhatTong();
    }
  }

  function dungPolling() {
    if (boDem !== null) clearInterval(boDem);
    boDem = null;
  }

  function batDauPolling() {
    if (roiTrang || document.hidden || boDem !== null) return;
    void taiTrangThai();
    boDem = setInterval(() => void taiTrangThai(), CHU_KY);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) dungPolling();
    else batDauPolling();
  });

  window.addEventListener('pagehide', () => {
    roiTrang = true;
    dungPolling();
    yeuCau?.abort();
    chuyenHopLe = false;
    cacNut.forEach(nut => { nut.disabled = true; });
    capNhatTong();
  });

  // Quay lại bằng Back/Forward cache cũng phải lấy trạng thái mới.
  window.addEventListener('pageshow', () => {
    roiTrang = false;
    batDauPolling();
  });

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

      roiTrang = true;
      dungPolling();
      chuyenHopLe = false;
      cacNut.forEach(nut => { nut.disabled = true; });
      window.location.assign(
        `/dat-ve/${encodeURIComponent(data.maDatCho)}/thong-tin`
      );
    } catch (err) {
      baoLoi(err.message);
      chuyenHopLe = false;
      cacNut.forEach(nut => { nut.disabled = true; });
      await taiTrangThai({ sauGiuGhe: true });
    } finally {
      dangGui = false;
      capNhatTong();
    }
  });

  capNhatTong();
  batDauPolling();
}
