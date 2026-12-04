// Ảnh đại diện của tin tức (Q08) và khuyến mãi (Q09): nhận file, kiểm tra, xóa file không còn dùng.
// CSDL chỉ lưu tên file; ảnh xem tại /uploads/<tên file>.
const fs = require('node:fs/promises');
const path = require('node:path');
const taiAnh = require('../../middlewares/tai-anh');

const THU_MUC = path.join(__dirname, '..', '..', '..', 'uploads');
const CHI_NHAN = 'Chỉ nhận ảnh JPG hoặc PNG';

/** Kiểm tra vài byte đầu của file: trình duyệt khai là ảnh chưa chắc đã đúng là ảnh */
async function laAnhThat(duongDan) {
  const file = await fs.open(duongDan);
  try {
    const { buffer } = await file.read(Buffer.alloc(4), 0, 4, 0);
    const dau = buffer.toString('hex');
    return dau.startsWith('ffd8ff') || dau === '89504e47';
  } finally {
    await file.close();
  }
}

/** Xóa một file ảnh. File không còn thì thôi; lỗi khác chỉ ghi log, không làm hỏng thao tác chính. */
async function xoaAnh(tenFile) {
  if (!tenFile) return;
  try {
    await fs.unlink(path.join(THU_MUC, path.basename(tenFile)));
  } catch (loi) {
    if (loi.code !== 'ENOENT') console.error('Không xóa được ảnh', tenFile, loi.message);
  }
}

/** Form sai thì bỏ ảnh vừa tải lên, không để file thừa trong uploads/ */
const boAnhVuaTai = (req) => xoaAnh(req.file?.filename);

/**
 * Nhận ảnh ở ô `anh`. Ảnh sai (quá 2 MB, không phải JPG/PNG) thì ghi vào req.loiAnh để form hiện lỗi
 * cạnh ô ảnh và giữ lại chữ đã nhập, thay vì chuyển sang trang lỗi.
 * Ô ảnh phải nằm SAU các ô khác trong form: multer dừng đọc khi gặp ảnh lỗi.
 */
function nhanAnh(req, res, next) {
  taiAnh.single('anh')(req, res, async (loi) => {
    try {
      req.body ??= {};
      if (loi?.code === 'LIMIT_FILE_SIZE') req.loiAnh = 'Ảnh tối đa 2 MB';
      else if (loi?.ma === 'SAI_LOAI_ANH') req.loiAnh = CHI_NHAN;
      else if (loi) return next(loi);
      else if (req.file && !(await laAnhThat(req.file.path))) {
        await boAnhVuaTai(req);
        req.file = undefined;
        req.loiAnh = CHI_NHAN;
      }
      return next();
    } catch (loiDoc) {
      return next(loiDoc);
    }
  });
}

module.exports = { nhanAnh, xoaAnh, boAnhVuaTai };
