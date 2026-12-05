const bat = document.getElementById('bat-camera');
const tat = document.getElementById('tat-camera');
const video = document.getElementById('camera-qr');
const thongBao = document.getElementById('camera-thong-bao');
const oNhap = document.getElementById('o-maVe');

if (bat && tat && video && thongBao && oNhap && window.BarcodeDetector && navigator.mediaDevices?.getUserMedia) {
  let stream;
  let phien = 0;
  function dung() {
    phien += 1;
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    video.srcObject = null;
    video.hidden = true;
    tat.hidden = true;
    bat.disabled = false;
  }
  bat.hidden = false;
  tat.addEventListener('click', dung);
  window.addEventListener('pagehide', dung);
  bat.addEventListener('click', async () => {
    dung();
    const lan = phien;
    bat.disabled = true;
    tat.hidden = false;
    try {
      const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      const moi = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (lan !== phien) { moi.getTracks().forEach((track) => track.stop()); return; }
      stream = moi;
      video.srcObject = stream;
      video.hidden = false;
      await video.play();
      thongBao.textContent = 'Đưa mã QR vào camera.';
      while (lan === phien) {
        const ds = await detector.detect(video);
        if (lan !== phien) return;
        if (ds.length) {
          oNhap.value = ds[0].rawValue;
          dung();
          thongBao.textContent = 'Đã đọc QR. Kiểm tra và bấm Soát vé.';
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    } catch {
      if (lan === phien) {
        dung();
        thongBao.textContent = 'Không mở hoặc đọc được camera. Vui lòng nhập mã vé thủ công.';
      }
    }
  });
}
