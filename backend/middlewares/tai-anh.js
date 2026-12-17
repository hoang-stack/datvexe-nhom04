const path = require('node:path');
const crypto = require('node:crypto');
const multer = require('multer');
const AppError = require('../lib/AppError');

const THU_MUC = path.join(__dirname, '..', '..', 'uploads');
const DUOI_FILE = { 'image/jpeg': '.jpg', 'image/png': '.png' };

// Ảnh lưu ở thư mục uploads/, xem được tại /uploads/<tên file>. Trong CSDL chỉ lưu tên file.
// Dùng: router.post('/quan-tri/tin-tuc', taiAnh.single('anh'), kiemTraForm(...), xuLy.luuTin)
// (taiAnh phải đứng trước kiemTraForm vì form có ảnh gửi dạng multipart)
const taiAnh = multer({
  storage: multer.diskStorage({
    destination: THU_MUC,
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + DUOI_FILE[file.mimetype]),
  }),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (DUOI_FILE[file.mimetype]) return cb(null, true);
    return cb(new AppError(400, 'SAI_LOAI_ANH', 'Chỉ nhận ảnh JPG hoặc PNG'));
  },
});

module.exports = taiAnh;
