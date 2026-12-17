const { traLoi, anLienHe } = require('./hoi-dap');

const SO_TIN_NHAN = 20;
const hoiThoai = (req) => req.session.troLy ?? { tinNhan: [] };

function lichSu(req, res) {
  return res.set('Cache-Control', 'no-store').json({ tinNhan: hoiThoai(req).tinNhan });
}

async function nhanCauHoi(req, res) {
  const { cauHoi } = req.duLieu;
  const { tinNhan, traCuu } = hoiThoai(req);
  const { noiDung, lienKet, goiY, choTraCuu } = await traLoi(cauHoi, traCuu);
  req.session.troLy = {
    tinNhan: [
      ...tinNhan,
      { vai: 'khach', noiDung: anLienHe(cauHoi) },
      { vai: 'tro-ly', noiDung, lienKet, goiY },
    ].slice(-SO_TIN_NHAN),
    traCuu: choTraCuu,
  };
  return lichSu(req, res);
}

module.exports = { lichSu, nhanCauHoi };
