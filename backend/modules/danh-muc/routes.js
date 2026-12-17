const { Router } = require('express');
const { z } = require('zod');
const { kiemTraForm, kiemTraJson } = require('../../middlewares/kiem-tra');
const { canVaiTro } = require('../tai-khoan/phan-quyen');
const xuLy = require('./xu-ly');

// Module danh-muc (Phúc): Q02-Q05
// Mọi đường dẫn /quan-tri/* đã được chặn chỉ cho quan_tri trong backend/app.js.

const router = Router();

// ---------- Q02 Bến xe ----------

const schemaBenXe = z.object({
  ten: z
    .string()
    .trim()
    .min(2, 'Tên bến phải có ít nhất 2 ký tự')
    .max(100, 'Tên bến tối đa 100 ký tự'),
  tinhThanh: z
    .string()
    .trim()
    .min(2, 'Vui lòng nhập tỉnh/thành')
    .max(60, 'Tỉnh/thành tối đa 60 ký tự'),
  diaChi: z
    .string()
    .trim()
    .min(5, 'Địa chỉ phải có ít nhất 5 ký tự')
    .max(200, 'Địa chỉ tối đa 200 ký tự'),
  // Không bắt buộc: bỏ trống thì lưu NULL
  soDienThoai: z
    .string()
    .trim()
    .regex(/^(0\d{9})?$/, 'Số điện thoại gồm 10 số và bắt đầu bằng 0')
    .transform((s) => s || null),
});

const kiemTraBenXe = kiemTraForm(schemaBenXe, 'danh-muc/views/ben-xe-form', xuLy.duLieuFormBenXe);

router.get('/quan-tri/ben-xe', xuLy.danhSachBenXe);
router.get('/quan-tri/ben-xe/them', xuLy.formThemBenXe);
router.post('/quan-tri/ben-xe', kiemTraBenXe, xuLy.themBenXe);
router.get('/quan-tri/ben-xe/:id/sua', xuLy.formSuaBenXe);
router.post('/quan-tri/ben-xe/:id', kiemTraBenXe, xuLy.suaBenXe);
router.post('/quan-tri/ben-xe/:id/xoa', xuLy.xoaBenXe);

// ---------- Q02 Điểm đón/trả (AJAX) ----------
// /api/* không nằm trong nhóm /quan-tri nên tự gắn canVaiTro('quan_tri')

const chiQuanTri = canVaiTro('quan_tri');

const schemaDiem = z.object({
  // Có benXeId: điểm của bến (tỉnh lấy theo bến, địa chỉ mặc định là địa chỉ bến); không có: điểm dọc đường
  benXeId: z.coerce.number().int().positive().nullish(),
  ten: z
    .string()
    .trim()
    .min(2, 'Tên điểm phải có ít nhất 2 ký tự')
    .max(100, 'Tên điểm tối đa 100 ký tự'),
  diaChi: z.string().trim().max(200, 'Địa chỉ tối đa 200 ký tự').optional().default(''),
  tinhThanh: z.string().trim().max(60, 'Tỉnh/thành tối đa 60 ký tự').optional().default(''),
  loai: z.enum(['don', 'tra', 'ca_hai'], { error: 'Loại điểm không hợp lệ' }).default('ca_hai'),
});

router.post('/api/quan-tri/diem-don-tra', chiQuanTri, kiemTraJson(schemaDiem), xuLy.themDiemApi);
router.post('/api/quan-tri/diem-don-tra/:id/xoa', chiQuanTri, xuLy.xoaDiemApi);

// ---------- Q03 Tuyến ----------

const soNguyen = (ten, nho, lon) =>
  z.coerce
    .number({ error: `${ten} phải là số` })
    .int(`${ten} phải là số nguyên`)
    .min(nho, `${ten} phải từ ${nho.toLocaleString('vi-VN')} trở lên`)
    .max(lon, `${ten} tối đa ${lon.toLocaleString('vi-VN')}`);

const schemaTuyen = z
  .object({
    maTuyen: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9-]{2,20}$/, 'Mã tuyến 2 đến 20 ký tự, chỉ gồm chữ không dấu, số và dấu gạch'),
    benDiId: z.coerce.number().int().positive('Vui lòng chọn bến đi'),
    benDenId: z.coerce.number().int().positive('Vui lòng chọn bến đến'),
    quangDuongKm: soNguyen('Quãng đường', 1, 3000),
    thoiGianDuKienPhut: soNguyen('Thời gian', 1, 3000),
    giaCoBan: soNguyen('Giá cơ bản', 1000, 10000000),
  })
  .refine((t) => t.benDiId !== t.benDenId, {
    message: 'Bến đi và bến đến phải khác nhau',
    path: ['benDenId'],
  });

const kiemTraTuyen = kiemTraForm(schemaTuyen, 'danh-muc/views/tuyen-form', xuLy.duLieuFormTuyen);

router.get('/quan-tri/tuyen', xuLy.danhSachTuyen);
router.get('/quan-tri/tuyen/them', xuLy.formThemTuyen);
router.post('/quan-tri/tuyen', kiemTraTuyen, xuLy.themTuyen);
router.get('/quan-tri/tuyen/:id/sua', xuLy.formSuaTuyen);
router.post('/quan-tri/tuyen/:id', kiemTraTuyen, xuLy.suaTuyen);
router.post('/quan-tri/tuyen/:id/trang-thai', xuLy.doiTrangThaiTuyen);

// Danh sách điểm dừng theo thứ tự mới, gửi bằng AJAX khi bấm "Lưu thứ tự"
const schemaDiemDung = z.object({
  diemDung: z
    .array(
      z.object({
        diemId: z.coerce.number().int().positive(),
        phutTuLucDi: soNguyen('Số phút', 0, 3000),
        loai: z.enum(['don', 'tra', 'ca_hai'], { error: 'Loại điểm không hợp lệ' }),
      }),
    )
    .min(2, 'Tuyến cần ít nhất 2 điểm dừng (điểm đầu và điểm cuối)')
    .max(30, 'Tối đa 30 điểm dừng')
    .superRefine((ds, ctx) => {
      const loi = (message) => ctx.addIssue({ code: 'custom', message });
      if (new Set(ds.map((d) => d.diemId)).size !== ds.length)
        return loi('Một điểm chỉ được dừng một lần trong tuyến');
      if (ds[0].phutTuLucDi !== 0) return loi('Điểm đầu phải có số phút là 0');
      for (let i = 1; i < ds.length; i += 1) {
        if (ds[i].phutTuLucDi <= ds[i - 1].phutTuLucDi)
          return loi(`Số phút phải tăng dần theo thứ tự (điểm thứ ${i + 1})`);
      }
      if (ds[0].loai === 'tra') return loi('Điểm đầu phải là điểm đón');
      if (ds.at(-1).loai === 'don') return loi('Điểm cuối phải là điểm trả');
    }),
});

router.post(
  '/api/quan-tri/tuyen/:id/diem-dung',
  chiQuanTri,
  kiemTraJson(schemaDiemDung),
  xuLy.luuDiemDungApi,
);

// ---------- Q04 Sơ đồ ghế ----------

// viTri: chuỗi JSON [{ tang, hang, cot, loaiGhe }] do public/js/so-do-ghe.js ghi vào ô ẩn khi bấm Lưu.
// Mã ghế không nhận từ trình duyệt, server tự đánh lại (xu-ly.danhMaGhe).
const schemaSoDo = z
  .object({
    ten: z
      .string()
      .trim()
      .min(2, 'Tên sơ đồ phải có ít nhất 2 ký tự')
      .max(60, 'Tên sơ đồ tối đa 60 ký tự'),
    soTang: soNguyen('Số tầng', 1, 2),
    soHang: soNguyen('Số hàng', 1, 20),
    soCot: soNguyen('Số cột', 1, 6),
    viTri: z
      .string()
      .transform((chuoi, ctx) => {
        try {
          return JSON.parse(chuoi);
        } catch {
          ctx.addIssue({
            code: 'custom',
            message: 'Sơ đồ ghế không hợp lệ, vui lòng tải lại trang',
          });
          return z.NEVER;
        }
      })
      .pipe(
        z
          .array(
            z.object({
              tang: z.number().int().min(1).max(2),
              hang: z.number().int().min(1).max(20),
              cot: z.number().int().min(1).max(6),
              loaiGhe: z.enum(['ghe_ngoi', 'giuong_nam']),
            }),
            { error: 'Sơ đồ ghế không hợp lệ, vui lòng tải lại trang' },
          )
          .min(1, 'Sơ đồ phải có ít nhất 1 ghế'),
      ),
  })
  .superRefine((s, ctx) => {
    const loi = (message) => ctx.addIssue({ code: 'custom', message, path: ['viTri'] });
    const daCo = new Set();
    for (const v of s.viTri) {
      if (v.tang > s.soTang || v.hang > s.soHang || v.cot > s.soCot)
        return loi('Có ghế nằm ngoài số tầng, hàng, cột đã chọn');
      const khoa = `${v.tang}-${v.hang}-${v.cot}`;
      if (daCo.has(khoa)) return loi('Có hai ghế trùng một ô');
      daCo.add(khoa);
    }
  });

const kiemTraSoDo = kiemTraForm(schemaSoDo, 'danh-muc/views/so-do-form', (req) =>
  xuLy.duLieuFormSoDo(req),
);

router.get('/quan-tri/so-do-ghe', xuLy.danhSachSoDo);
router.get('/quan-tri/so-do-ghe/them', xuLy.formThemSoDo);
router.post('/quan-tri/so-do-ghe', kiemTraSoDo, xuLy.luuSoDo);
router.get('/quan-tri/so-do-ghe/:id', xuLy.xemSoDo);
router.get('/quan-tri/so-do-ghe/:id/sua', xuLy.formSuaSoDo);
router.post('/quan-tri/so-do-ghe/:id', kiemTraSoDo, xuLy.luuSoDo);
router.post('/quan-tri/so-do-ghe/:id/xoa', xuLy.xoaSoDo);

// ---------- Q05 Xe ----------

const schemaXe = z.object({
  // 51B-123.45, 51B-1234, 29B1-123.45 (tự viết hoa, khoảng trắng đổi thành dấu gạch)
  bienSo: z
    .string()
    .trim()
    .toUpperCase()
    .transform((s) => s.replace(/\s*-\s*|\s+/g, '-'))
    .pipe(
      z
        .string()
        .regex(
          /^\d{2}[A-Z][A-Z0-9]?-\d{3}(\.\d{2}|\d{1,2})$/,
          'Biển số dạng 51B-123.45 hoặc 51B-1234',
        ),
    ),
  loaiXe: z.string().trim().min(2, 'Vui lòng nhập loại xe').max(40, 'Loại xe tối đa 40 ký tự'),
  soDoGheId: z.coerce.number().int().positive('Vui lòng chọn sơ đồ ghế'),
  // Ô tích: không tích gì thì không gửi, tích 1 ô thì là chuỗi, nhiều ô thì là mảng
  tienIch: z.preprocess(
    (v) => (v === undefined ? [] : [v].flat()),
    z.array(z.enum(xuLy.TIEN_ICH, { error: 'Tiện ích không hợp lệ' })),
  ),
  trangThai: z.enum(['hoat_dong', 'bao_tri'], { error: 'Trạng thái không hợp lệ' }),
});

const kiemTraXe = kiemTraForm(schemaXe, 'danh-muc/views/xe-form', (req) => xuLy.duLieuFormXe(req));

router.get('/quan-tri/xe', xuLy.danhSachXe);
router.get('/quan-tri/xe/them', xuLy.formThemXe);
router.post('/quan-tri/xe', kiemTraXe, xuLy.themXe);
router.get('/quan-tri/xe/:id/sua', xuLy.formSuaXe);
router.post('/quan-tri/xe/:id', kiemTraXe, xuLy.suaXe);
router.post('/quan-tri/xe/:id/trang-thai', xuLy.doiTrangThaiXe);

// ---------- API REST bến xe (môn Cơ sở dữ liệu) ----------
router.use(require('./api-ben-xe'));

module.exports = router;
