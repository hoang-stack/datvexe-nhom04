const { Router } = require('express');
const { chuaLamApi } = require('../../lib/chua-lam');
// const xuLy = require('./xu-ly');

// Module tro-ly (Hoàng): K11
// Thay chuaLam(...) bằng handler thật trong xu-ly.js khi làm xong từng trang.

const router = Router();

router.post('/tro-ly', chuaLamApi('Trợ lý ảo', 'Hoàng'));

module.exports = router;
