<!-- File này chép tự động từ HUONG-DAN-AI.md (npm run ai:dong-bo). Sửa ở HUONG-DAN-AI.md. -->

# Hướng dẫn cho AI khi viết code dự án đặt vé xe khách (nhóm 04)

Đưa file này cho AI trước mỗi lần nhờ viết code (quy chế dùng AI, mục 1). Sửa file này xong thì chạy `npm run ai:dong-bo` để chép sang `.github/copilot-instructions.md` và `.cursor/rules/huong-dan-ai.mdc`.

## Công nghệ (không được đổi)

- Node.js 22, Express 5, PostgreSQL 18, thư viện `pg` (không dùng ORM). Code server viết CommonJS (`require`).
- Render phía server bằng `express-handlebars` (file `.hbs`). Không dùng React, Vue, jQuery.
- Trang ứng dụng dùng Bootstrap 5 + Bootstrap Icons; chỉ trang tĩnh S01–S04 (layout `tinh`) dùng Tailwind.
- AJAX viết bằng `fetch` thuần qua hàm `goiApi` trong `public/js/chung.js` (tự gửi CSRF token lấy từ thẻ meta).
- Kiểm tra dữ liệu bằng `zod` (v4); test bằng `node:test` + `supertest`.
- Thư viện đã có, không thêm thư viện khác: express, express-handlebars, pg, zod, multer, express-session, connect-pg-simple, bcryptjs, csrf-sync, helmet, express-rate-limit, nodemailer, qrcode, sanitize-html, morgan, bootstrap, bootstrap-icons, chart.js, tailwindcss.

## Cấu trúc

- Mỗi module nằm trong `backend/modules/<ten-module>/`: `routes.js`, `xu-ly.js`, `truy-van.js`, `dung-chung.js` (hàm cho module khác), `views/` (partial riêng trong `views/partials/`, gọi `{{> <ten-module>/<ten-partial>}}`).
- Module và người phụ trách: `tai-khoan`, `tro-ly` (Hoàng); `danh-muc`, `noi-dung` (Phúc); `chuyen`, `bao-cao` (Trúc Đào); `dat-ve`, `soat-ve` (Thịnh).
- Chỉ sửa file trong module được nêu trong yêu cầu. File chung (`backend/lib`, `backend/middlewares`, `backend/views`, `backend/app.js`) chỉ sửa khi yêu cầu nói rõ.
- View render theo đường dẫn tính từ `backend/modules`: `res.render('dat-ve/views/chon-ghe', { ... })`.
- Layout: `khach` (mặc định), `quan-tri` (`layout: 'quan-tri'`, trang Q và N), `tinh` (S01–S04).
- JS riêng của trang: `public/js/<ten>.js` (ES module, `import { goiApi } from '/js/chung.js'`), nạp bằng `res.render(view, { js: ['/js/<ten>.js'] })`. Không viết `<script>` trong `.hbs`, không dùng `onclick="..."`.
- Migration là file SQL đánh số trong `database/migrations/`, theo dải số của module (xem `database/README.md`). Không sửa file đã chạy, muốn đổi thì tạo file mới. Dữ liệu mẫu ở `database/seeds/`, ghi rõ là dữ liệu giả.
- Danh sách trang (mã, đường dẫn, người làm) ở `backend/lib/danh-sach-trang.js`.

## Quy ước đặt tên

- Bảng, cột: tiếng Việt không dấu, snake_case (`dat_cho`, `gio_khoi_hanh`). Trạng thái giữ tiếng Anh như Hình 1 trong đề (`draft`, `active`, `pending`, `paid`...).
- Hàm, biến JavaScript: tiếng Việt không dấu, camelCase (`timChuyen`). SQL trả về snake_case thì đổi tên cột bằng `AS "gioKhoiHanh"` khi cần trả cho module khác.
- Đường dẫn: tiếng Việt không dấu, gạch nối (`/tim-chuyen`, `/quan-tri/xe`). Đường dẫn AJAX trả JSON bắt đầu bằng `/api/`.
- Chữ hiển thị trên giao diện: tiếng Việt có dấu.
- Nhánh Git: `<mã trang>-<mô tả>` (ví dụ `K04-giu-ghe`).

## Bắt buộc

- Truy vấn luôn dùng tham số `$1, $2`; không nối chuỗi SQL.
- Kiểm tra dữ liệu vào ở server bằng zod: form dùng `kiemTraForm(schema, view, duLieuThem)`, AJAX dùng `kiemTraJson(schema)` (`backend/middlewares/kiem-tra.js`); dữ liệu đã kiểm tra nằm ở `req.duLieu`. Báo lỗi tiếng Việt dưới từng ô (partial `form/*` tự hiện).
- Trang cần đăng nhập dùng `canDangNhap`, `canVaiTro('quan_tri', 'nhan_vien')` (`backend/modules/tai-khoan/phan-quyen.js`). `/quan-tri/*`, `/nhan-vien/*`, `/tai-khoan/*` đã được chặn sẵn trong `backend/app.js`. Kiểm tra quyền ở server, không chỉ ẩn nút; khách không được xem đặt chỗ của người khác.
- Dùng lại partial có sẵn (`bang`, `form/o-nhap`, `form/o-chon`, `form/o-van-ban`, `form/loi-chung`, `form/csrf`, `phan-trang`, `dong-trong`, `trang-thai`, `the-chuyen`; hộp xác nhận bằng `data-xac-nhan` trên form), không tự tạo bản khác. Mẫu cách dùng: trang `/mau-giao-dien`.
- Mọi form `method="post"` có `{{> form/csrf}}`.
- Thao tác nhiều bảng cùng lúc phải nằm trong một giao dịch: `db.giaoDich(async (client) => { ... })`, mọi câu trong đó dùng `client.query`. Gửi email sau khi giao dịch thành công, không gửi bên trong giao dịch.
- Lỗi cho người dùng: `throw new AppError(status, 'MA_LOI', 'Thông báo tiếng Việt')`. Lỗi ràng buộc CSDL: đăng ký thông báo bằng `dangKyThongBaoLoi({ ten_rang_buoc: '...' })` (`backend/lib/loi-csdl.js`), không để lộ lỗi SQL.
- Sau thao tác thêm/sửa/xóa: `req.thongBao('thanh-cong', '...')` rồi `res.redirect(...)`.
- Handlebars chỉ dùng `{{ }}`; cấm `{{{ }}}` trừ nội dung tin tức đã lọc bằng sanitize-html (và `{{{body}}}` trong layout).
- Thời gian lưu `timestamptz`, hiển thị bằng helper `{{ngay}}`, `{{gio}}`, `{{ngayGio}}` (giờ Việt Nam); tiền lưu `numeric(12,0)`, hiển thị bằng `{{tien}}`.
- Mỗi chức năng có test trong `tests/<ten-module>.test.js`; `npm run lint` và `npm test` phải xanh.

## Cấm

- Không thêm thư viện npm mới.
- Không truy vấn bảng của module khác; gọi hàm dùng chung trong bảng dưới đây.
- Không đổi tên hoặc tham số hàm dùng chung.
- Không sửa migration đã chạy; không sửa file ngoài module được giao.
- Không đưa file `.env`, mật khẩu, khóa API, dữ liệu thật của người khác vào code hay vào AI.

## Có sẵn trong khung (dùng lại, không viết lại)

| Cần                     | Dùng                                                                                 | File                                 |
| ----------------------- | ------------------------------------------------------------------------------------ | ------------------------------------ |
| Truy vấn, giao dịch     | `db.query(sql, [..])`, `db.giaoDich(async (client) => ...)`                          | `backend/db.js`                          |
| Lỗi tiếng Việt          | `AppError`, `dangKyThongBaoLoi`                                                      | `backend/lib/AppError.js`, `loi-csdl.js` |
| Phân trang              | `phanTrang({ tong, trang, duongDan, query })` + `{{> phan-trang}}`                   | `backend/lib/phan-trang.js`              |
| Định dạng               | `tien`, `ngay`, `gio`, `ngayGio`, `thu`, `boDau`, `taoSlug`                          | `backend/lib/dinh-dang.js`               |
| Tìm không dấu trong SQL | `bo_dau(cot) LIKE '%' \|\| bo_dau($1) \|\| '%'`                                      | migration `000_khung.sql`            |
| Nhãn trạng thái         | `{{> trang-thai loai="dat_cho" ma=trangThai}}`, `nhanTrangThai`                      | `backend/lib/trang-thai.js`              |
| Gửi email               | `guiMail({ den, tieuDe, html })`, `guiMailTheoMau({ den, tieuDe, mau, duLieu })`     | `backend/lib/mail.js`                    |
| Tác vụ mỗi phút         | `dangKyTacVu(ten, asyncHam)` trong `backend/modules/<module>/tac-vu.js`                  | `backend/lib/tac-vu-dinh-ky.js`          |
| Tải ảnh JPG/PNG ≤ 2MB   | `taiAnh.single('anh')`                                                               | `backend/middlewares/tai-anh.js`         |
| Trang chưa làm          | `chuaLam('K04')`, `chuaLamApi(moTa, nguoi)`                                          | `backend/lib/chua-lam.js`                |
| Người đang đăng nhập    | `req.session.nguoiDung` = `{ id, hoTen, email, vaiTro, benXeId }`; view: `nguoiDung` | `phan-quyen.js`                      |
| Giới hạn số lần gọi     | `taoGioiHan({ phut, soLan, thongBao })` đặt trước handler                            | `backend/modules/tai-khoan/bao-mat.js`   |
| Test cần đăng nhập      | `const phien = await dangNhap('quan_tri')` (tài khoản mẫu, giữ cookie)               | `tests/tro-giup.js`                  |

## Hàm dùng chung (bảng "Chỗ nối giữa các phần")

Hàm chưa xong thì trả dữ liệu mẫu đúng định dạng (bản tạm). Định dạng trả về chi tiết xem JSDoc trong từng file `dung-chung.js`. Muốn đổi tên, tham số hay dữ liệu trả về thì nhắn group và chờ người dùng hàm đồng ý.

| Hàm                                                                            | File                                                     | Người viết | Người dùng             |
| ------------------------------------------------------------------------------ | -------------------------------------------------------- | ---------- | ---------------------- |
| Layout quản trị, partial bảng, form, phân trang, hộp xác nhận                  | `backend/views/`                                             | Phúc       | Cả nhóm                |
| Layout khách, partial thẻ chuyến                                               | `backend/views/layouts/khach.hbs`, `partials/the-chuyen.hbs` | Trúc Đào   | Cả nhóm                |
| `guiMail`, `guiMailTheoMau`                                                    | `backend/lib/mail.js`                                        | Phúc       | Hoàng, Thịnh, Trúc Đào |
| `canDangNhap`, `canVaiTro`, CSRF                                               | `backend/modules/tai-khoan/phan-quyen.js`                    | Hoàng      | Cả nhóm                |
| `laySoDoGheCuaXe(xeId)`                                                        | `backend/modules/danh-muc/dung-chung.js`                     | Phúc       | Thịnh                  |
| `layDanhSachDiemDung(tuyenId)`                                                 | `backend/modules/danh-muc/dung-chung.js`                     | Phúc       | Trúc Đào               |
| `timCauHoiTheoTuKhoa(chuoi)`, `layChinhSach(slug)`                             | `backend/modules/noi-dung/dung-chung.js`                     | Phúc       | Hoàng                  |
| `layKhuyenMaiDangChay()`, `layTinMoi(soLuong)`                                 | `backend/modules/noi-dung/dung-chung.js`                     | Phúc       | Trúc Đào               |
| `timChuyen({ diemDi, diemDen, ngay, loc, sapXep })`                            | `backend/modules/chuyen/dung-chung.js`                       | Trúc Đào   | Hoàng                  |
| `layChuyen(chuyenId)`, `layDiemDungCuaChuyen(chuyenId)`                        | `backend/modules/chuyen/dung-chung.js`                       | Trúc Đào   | Thịnh                  |
| `demGheConTrong(chuyenId)`                                                     | `backend/modules/dat-ve/dung-chung.js`                       | Thịnh      | Trúc Đào               |
| `huyDatCho(maDatCho, nguoiHuy, lyDo, { client })`                              | `backend/modules/dat-ve/dung-chung.js`                       | Thịnh      | Hoàng, Trúc Đào        |
| `huyMoiDatChoCuaChuyen(chuyenId, { client })`                                  | `backend/modules/dat-ve/dung-chung.js`                       | Thịnh      | Trúc Đào               |
| `traCuuDatCho(ma, soDienThoaiHoacEmail)`, `layDatChoCuaNguoiDung(nguoiDungId)` | `backend/modules/dat-ve/dung-chung.js`                       | Thịnh      | Hoàng                  |

Gọi hàm của module khác: `const { layChuyen } = require('../chuyen/dung-chung');`

## Mẫu một trang thêm/sửa/xóa

```js
// routes.js
const { z } = require('zod');
const { kiemTraForm } = require('../../middlewares/kiem-tra');
const xuLy = require('./xu-ly');

const schemaXe = z.object({
  bienSo: z.string().trim().min(1, 'Vui lòng nhập biển số'),
  soDoGheId: z.coerce.number().int().positive('Vui lòng chọn sơ đồ ghế'),
});

router.get('/quan-tri/xe', xuLy.danhSach);
router.get('/quan-tri/xe/them', xuLy.formThem);
router.post(
  '/quan-tri/xe',
  kiemTraForm(schemaXe, 'danh-muc/views/xe-form', xuLy.duLieuForm),
  xuLy.them,
);

// xu-ly.js
async function them(req, res) {
  await truyVan.themXe(req.duLieu);
  req.thongBao('thanh-cong', `Đã thêm xe ${req.duLieu.bienSo}`);
  res.redirect('/quan-tri/xe');
}

// truy-van.js
const db = require('../../db');
const { dangKyThongBaoLoi } = require('../../lib/loi-csdl');
dangKyThongBaoLoi({ xe_bien_so_key: 'Biển số này đã có' });
const themXe = ({ bienSo, soDoGheId }) =>
  db.query('INSERT INTO xe (bien_so, so_do_ghe_id) VALUES ($1, $2)', [bienSo, soDoGheId]);
```
