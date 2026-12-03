# Bus Ticket Booking System: website đặt vé xe khách liên tỉnh (nhóm 04)

Đồ án môn Công nghệ phát triển phần mềm Web. Node.js 22 + Express 5 render phía server bằng Handlebars, PostgreSQL 18, Bootstrap 5 (trang ứng dụng) và Tailwind CSS (trang tĩnh), chạy bằng Docker Compose.

- Đề và kế hoạch: Drive nhóm, thư mục `00_DeBai`.
- Phân tích khung dự án, ERD đề xuất, các điểm cần chốt: [docs/phan-tich-khung-du-an.md](docs/phan-tich-khung-du-an.md).
- Quy tắc viết code (cho người và cho AI): [HUONG-DAN-AI.md](HUONG-DAN-AI.md).

## Chạy nhanh bằng Docker (chỉ cần cài Docker)

```bash
docker compose up --build
```

- Website: http://localhost:3000. Danh sách mọi trang: http://localhost:3000/so-do-trang
- Mẫu dùng các partial chung (bảng, form, phân trang, hộp xác nhận): http://localhost:3000/mau-giao-dien
- Hộp thư giả Mailpit (xem mọi email app gửi): http://localhost:8025
- App tự chạy migration và dữ liệu mẫu khi khởi động. Xóa sạch làm lại: `docker compose down -v` rồi `up` lại.

## Chạy để code (app chạy trên máy, tự tải lại khi sửa)

Cần Node.js 22 (bản mới nhất), Docker, VS Code có ESLint + Prettier.

```bash
cp .env.example .env               # Windows: copy .env.example .env
npm install
docker compose up -d db mailpit    # CSDL ở cổng 5433, Mailpit ở 8025
npm run db:migrate
npm run db:seed
npm run dev                        # http://localhost:3000
```

| Lệnh                 | Việc                                                                       |
| -------------------- | -------------------------------------------------------------------------- |
| `npm run dev`        | Build CSS Tailwind rồi chạy app, tự tải lại khi sửa file `.js`             |
| `npm test`           | Xóa sạch CSDL test (`datvexe_test`), migrate + seed, rồi chạy toàn bộ test |
| `npm run lint`       | Kiểm tra code bằng ESLint (phải xanh trước khi mở PR)                      |
| `npm run format`     | Định dạng code bằng Prettier                                               |
| `npm run db:migrate` | Chạy migration mới                                                         |
| `npm run db:seed`    | Chạy file dữ liệu mẫu mới                                                  |
| `npm run db:reset`   | Xóa sạch CSDL dev, chạy lại migration và dữ liệu mẫu                       |
| `npm run build:css`  | Build `public/css/tinh.css` từ `src/styles/tinh.css` (Tailwind)            |
| `npm run ai:dong-bo` | Chép `HUONG-DAN-AI.md` sang file hướng dẫn của Copilot, Cursor             |

## Ai làm phần nào

| Người                | Module                 | Trang                               | Bảng (dải số migration)                                                                                                                                   |
| -------------------- | ---------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Huỳnh Hoàn Phúc      | `danh-muc`, `noi-dung` | Q02–Q05, Q08–Q10, K09, K10, S01–S04 | `ben_xe`, `diem_don_tra`, `tuyen`, `tuyen_diem_dung`, `so_do_ghe`, `so_do_ghe_vi_tri`, `xe` (1xx); `tin_tuc`, `khuyen_mai`, `cau_hoi`, `chinh_sach` (5xx) |
| Trần Văn Hoàng       | `tai-khoan`, `tro-ly`  | T01–T06, Q11, K11                   | `nguoi_dung`, `ma_xac_thuc` (2xx)                                                                                                                         |
| Nguyễn Ngọc Trúc Đào | `chuyen`, `bao-cao`    | K01–K03, Q06, Q01, Q07, Q12         | `chuyen`, `chuyen_diem_dung` (3xx); view báo cáo (6xx)                                                                                                    |
| Nguyễn Phú Thịnh     | `dat-ve`, `soat-ve`    | K04–K08, N01, N02                   | `dat_cho`, `ve`, `thanh_toan` (4xx)                                                                                                                       |

Trang chưa làm hiện khung "Trang này chưa làm" kèm mã trang và người phụ trách. Hàm dùng chung đã có bản tạm trả dữ liệu mẫu trong `src/modules/*/dung-chung.js`.

## Cấu trúc thư mục

```
src/
  app.js, server.js        tạo app Express, khởi động server + tác vụ định kỳ
  cau-hinh.js, db.js       đọc biến môi trường; pool pg, db.query, db.giaoDich
  giao-dien.js             Handlebars: layout, partial, helper
  trang-chung.js           /suc-khoe, /so-do-trang, /mau-giao-dien
  lib/                     AppError, loi-csdl, dinh-dang, phan-trang, trang-thai, mail, tac-vu-dinh-ky, chua-lam, danh-sach-trang
  middlewares/             kiem-tra (zod), tai-anh (multer), thong-bao (flash), luu-phien, xu-ly-loi
  modules/<module>/        routes.js, xu-ly.js, truy-van.js, dung-chung.js, views/
  views/layouts/           khach, quan-tri, tinh (Tailwind), email
  views/partials/          bang, form/*, phan-trang, xac-nhan, the-chuyen, trang-thai, ...
  views/chung/             404, 500, lỗi, chưa làm, sơ đồ trang, mẫu giao diện
  styles/tinh.css          nguồn Tailwind cho trang tĩnh
public/                    css, js (ES module), img
database/migrations/       SQL đánh số theo dải của từng người (xem database/README.md)
database/seeds/            dữ liệu mẫu (.sql hoặc .js)
tests/                     node:test + supertest
docker/                    script khởi động, tạo CSDL test
```

## Quy trình làm việc

1. `git checkout main && git pull`, tạo nhánh `<mã trang>-<mô tả>` (ví dụ `T03-dang-nhap`).
2. Chỉ sửa file trong module của mình; cần dữ liệu của người khác thì gọi hàm trong `dung-chung.js` của họ.
3. `npm run lint` và `npm test` xanh, thử cả trường hợp sai.
4. Mở Pull Request vào `main`, điền mẫu (có mục Khai báo AI). Không đẩy thẳng lên `main`.

## Tài khoản mẫu

Đăng nhập tại `/dang-nhap`. Cả 4 tài khoản dùng chung mật khẩu **`Matkhau123`** (dữ liệu giả, chỉ dùng để demo).

| Vai trò                   | Email                      | Đăng nhập xong vào                        |
| ------------------------- | -------------------------- | ----------------------------------------- |
| Quản trị viên             | `quantri@datvexe.test`     | `/quan-tri` (Q01)                         |
| Nhân viên (Bến Miền Đông) | `nhanvien@datvexe.test`    | `/nhan-vien` (N01)                        |
| Khách hàng                | `khach@datvexe.test`       | trang chủ                                 |
| Khách hàng chưa xác thực  | `chuaxacthuc@datvexe.test` | không vào được, báo "chưa xác thực email" |

- Sai mật khẩu 5 lần liên tiếp thì tài khoản bị khóa tạm 15 phút. Khi demo lỡ bị khóa: `npm run db:reset`, hoặc chạy `UPDATE nguoi_dung SET khoa_den = NULL, so_lan_sai = 0;` trong psql.
- Viết test cần đăng nhập: `const phien = await dangNhap('quan_tri');` (`tests/tro-giup.js`).

Mọi dữ liệu mẫu trong `database/seeds/` là dữ liệu giả lập để demo.

### Mã QR vé điện tử (K07)

K07 yêu cầu biến môi trường `VE_QR_SECRET` dài ít nhất 32 ký tự để ký/xác minh mã QR. Khi chạy local, sao chép `.env.example` thành `.env` rồi **thay khóa mẫu công khai bằng khóa ngẫu nhiên riêng**. Có thể tạo bằng Node: `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` (không commit giá trị vừa tạo). Khi triển khai qua Docker Compose, truyền `VE_QR_SECRET` vào container app qua `${VE_QR_SECRET}` và khai báo giá trị riêng trong `.env`. Không dùng khóa mẫu ở production.
