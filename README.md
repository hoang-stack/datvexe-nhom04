# Bus Ticket Booking System: hệ thống đặt vé xe khách liên tỉnh (nhóm 04)

Đồ án môn **Lập trình cơ sở dữ liệu (LTCSDL)**. Nhóm dùng lại website đặt vé xe khách của môn Công nghệ phát triển phần mềm Web, bổ sung 25 API REST, một frontend riêng chỉ gọi API và phần lập trình phía CSDL (hàm, trigger, view, giao dịch). Node.js 22 + Express 5, PostgreSQL 18, chạy bằng Docker Compose.

| Phần                       | Ở đâu                                                                                                      |
| -------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Báo cáo 12 mục theo đặc tả | [docs/ltcsdl/khung-bao-cao.md](docs/ltcsdl/khung-bao-cao.md) và các file trong `docs/ltcsdl/`              |
| Sơ đồ ER                   | [docs/ltcsdl/er.png](docs/ltcsdl/er.png)                                                                   |
| Script CSDL                | `database/migrations/` (bảng, ràng buộc, chỉ mục, trigger, hàm, view), `database/seeds/` (dữ liệu mẫu giả) |
| Backend và API             | `backend/` (xem [Cấu trúc thư mục](#cấu-trúc-thư-mục)); tài liệu API: `docs/ltcsdl/*.md`                   |
| Bộ Postman                 | `docs/ltcsdl/*.postman_collection.json`                                                                    |
| Frontend gọi API           | `frontend/` (xem [Chạy frontend](#chạy-frontend-môn-ltcsdl))                                               |
| Tài khoản demo             | [Tài khoản mẫu](#tài-khoản-mẫu)                                                                            |

Tài liệu từ môn Web vẫn giữ: [docs/phan-tich-khung-du-an.md](docs/phan-tich-khung-du-an.md) (phân tích khung, ERD ban đầu), [HUONG-DAN-AI.md](HUONG-DAN-AI.md) (quy tắc viết code).

## Cài trên máy sạch (chỉ cần Git và Docker)

Backend, PostgreSQL và Mailpit chạy trong Docker. Phần frontend có hướng dẫn riêng bên dưới. Bản bàn giao đã được cài thử ngày 15/12/2026 với Docker Compose và một CSDL PostgreSQL 18 tạo mới.

**1. Cài phần mềm**

- Git: https://git-scm.com/downloads
- Docker Desktop: https://www.docker.com/products/docker-desktop/
  - Windows: cài xong khởi động lại máy. Nếu Docker báo thiếu WSL 2, mở PowerShell bằng quyền quản trị, chạy `wsl --install` rồi khởi động lại.
  - Mở Docker Desktop và chờ đến khi góc dưới báo **Engine running** rồi mới làm bước 3.

**2. Tải mã nguồn**

```bash
git clone -b ltcsdl https://github.com/hoang-stack/datvexe-nhom04.git
cd datvexe-nhom04
```

Mã của môn LTCSDL (25 API, frontend, báo cáo) nằm ở nhánh `ltcsdl`; nhánh `main` là bản của môn Web, không có các phần này.

**3. Chạy**

```bash
docker compose up --build
```

- Chờ đến khi log có dòng `Đặt vé xe khách chạy tại http://localhost:3000`.
- Ở lần chạy đầu, app tự tạo bảng (migration) và nạp dữ liệu mẫu.
- Cách chạy này **không cần file `.env`**, vì `docker-compose.yml` đã có sẵn giá trị dùng để demo.
- Muốn chạy ngầm: thêm `-d` (`docker compose up --build -d`), rồi xem log bằng `docker compose logs -f app`.

**4. Kiểm tra**

- Website: http://localhost:3000. Danh sách mọi trang: http://localhost:3000/so-do-trang
- Hộp thư giả Mailpit (xem mọi email app gửi): http://localhost:8025
- Mẫu dùng các partial chung (bảng, form, phân trang, hộp xác nhận): http://localhost:3000/mau-giao-dien
- Đăng nhập bằng một [tài khoản mẫu](#tài-khoản-mẫu), ví dụ `quantri@datvexe.test`. Đăng nhập được là cài xong.

**5. Dừng, chạy lại, xóa sạch**

| Việc                                         | Lệnh                                                     |
| -------------------------------------------- | -------------------------------------------------------- |
| Dừng (giữ dữ liệu)                           | `Ctrl+C`, hoặc `docker compose down` nếu chạy ngầm       |
| Chạy lại                                     | `docker compose up`                                      |
| Sau khi `git pull` có code mới               | `docker compose up --build`                              |
| Xóa sạch dữ liệu, nạp lại dữ liệu mẫu từ đầu | `docker compose down -v` rồi `docker compose up --build` |

**Trước khi demo:** dữ liệu mẫu không có chuyến nào khởi hành **trong hôm nay**, nên N01 (chuyến hôm nay của nhân viên) và ô "Chuyến hôm nay" ở Q01 hiện 0. Hãy đăng nhập quản trị, vào Q06, tạo một chuyến khởi hành sau giờ hiện tại vài chục phút rồi mở bán.

**Lỗi thường gặp**

| Hiện tượng                                                                              | Cách xử lý                                                                                                                                                                                           |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `error during connect` hoặc `Cannot connect to the Docker daemon`                       | Docker Desktop chưa mở hoặc chưa chạy xong. Mở lên, chờ **Engine running** rồi chạy lại.                                                                                                             |
| `port is already allocated` hoặc `address already in use` (cổng 3000, 5433, 8025, 1025) | Có chương trình khác đang chiếm cổng: app đang chạy bằng `npm run dev`, một PostgreSQL cài sẵn ở cổng 5433, hoặc container cũ. Windows: `netstat -ano \| findstr :5433` để tìm, tắt nó rồi chạy lại. |
| Trang báo lỗi CSDL sau khi đổi nhánh hoặc `git pull`                                    | Dữ liệu cũ không khớp migration mới: `docker compose down -v` rồi `docker compose up --build`.                                                                                                       |
| Đăng nhập báo tài khoản bị khóa                                                         | Sai mật khẩu 5 lần thì bị khóa 15 phút. Chờ hết thời gian, hoặc xóa sạch dữ liệu như dòng trên.                                                                                                      |

## Chạy frontend (môn LTCSDL)

[Video demo bốn màn hình](docs/ltcsdl/demo-nhom04.mp4)

Frontend nằm ở `frontend/`, là HTML và JavaScript thuần, chỉ lấy dữ liệu qua API. Cần Node.js 22 trở lên trên máy, không phải cài thêm thư viện.

1. Chạy backend như mục trên (`docker compose up --build`), chờ http://localhost:3000 mở được.
2. Mở một cửa sổ dòng lệnh khác, ở thư mục gốc của repo chạy:

   ```bash
   node frontend/may-chu.js
   ```

3. Mở http://localhost:4000 và đăng nhập bằng tài khoản quản trị mẫu `quantri@datvexe.test`. Khách hàng và nhân viên bị từ chối vì các API này chỉ dành cho quản trị.

Màn hình, API mỗi màn hình gọi và biến môi trường của frontend: [frontend/README.md](frontend/README.md).

## Chạy bộ Postman (môn LTCSDL)

1. Khởi động trên CSDL demo mới để có các chuyến đang bán. Có thể dùng dự án Compose riêng với `docker compose -p datvexe-demo up --build` khi các cổng mặc định đang trống. Dữ liệu mẫu chỉ có chuyến đang bán trong khoảng một tuần sau ngày nạp.
2. Trong Postman, Import các file `docs/ltcsdl/*.postman_collection.json`.
3. Điền biến của từng bộ (tab **Variables** của collection) trước khi chạy. Mật khẩu là mật khẩu chung của [tài khoản mẫu](#tài-khoản-mẫu).

   | Bộ               | Biến cần điền                                      |
   | ---------------- | -------------------------------------------------- |
   | `nguoi-dung`     | `adminPassword`                                    |
   | `xac-thuc`       | `matKhauMau`                                       |
   | `dat-cho`        | `matKhauMau`, `chuyenId`, `diemDonId`, `diemTraId` |
   | `ben-xe`         | Không cần, đã điền sẵn                             |
   | `chuyen-bao-cao` | Không cần, đã điền sẵn                             |

   Nếu chạy ở cổng khác, điền `baseUrl` theo địa chỉ backend. Khi dùng dự án Compose riêng, thêm cùng tham số `-p` vào lệnh `exec`. Ba mã `chuyenId`, `diemDonId`, `diemTraId` của bộ `dat-cho` lấy bằng câu truy vấn có sẵn, chạy khi app đang chạy:

   ```bash
   # Git Bash, macOS, Linux
   docker compose exec -T db psql -U datvexe -d datvexe < docs/ltcsdl/dat-cho-fixture.sql
   ```

   ```powershell
   # PowerShell (không dùng được dấu <)
   Get-Content docs/ltcsdl/dat-cho-fixture.sql | docker compose exec -T db psql -U datvexe -d datvexe
   ```

   Kết quả là một dòng gồm ba cột `chuyenId`, `diemDonId`, `diemTraId`; chép ba số này vào biến cùng tên.

4. Chạy từng bộ bằng Collection Runner, bật Cookie Jar.
5. Backend chỉ cho 10 lần đăng nhập trong 15 phút: chạy lại app (`docker compose restart app`) trước bộ cuối.

Bảng ca kiểm thử và kết quả: mục 9 trong [docs/ltcsdl/khung-bao-cao.md](docs/ltcsdl/khung-bao-cao.md).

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
| `npm run build:css`  | Build `public/css/tinh.css` từ `backend/styles/tinh.css` (Tailwind)        |
| `npm run ai:dong-bo` | Chép `HUONG-DAN-AI.md` sang file hướng dẫn của Copilot, Cursor             |

## Ai làm phần nào

| Người                | Module                 | Trang                               | Bảng (dải số migration)                                                                                                                                   |
| -------------------- | ---------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Huỳnh Hoàn Phúc      | `danh-muc`, `noi-dung` | Q02–Q05, Q08–Q10, K09, K10, S01–S04 | `ben_xe`, `diem_don_tra`, `tuyen`, `tuyen_diem_dung`, `so_do_ghe`, `so_do_ghe_vi_tri`, `xe` (1xx); `tin_tuc`, `khuyen_mai`, `cau_hoi`, `chinh_sach` (5xx) |
| Trần Văn Hoàng       | `tai-khoan`, `tro-ly`  | T01–T06, Q11, K11                   | `nguoi_dung`, `ma_xac_thuc` (2xx)                                                                                                                         |
| Nguyễn Ngọc Trúc Đào | `chuyen`, `bao-cao`    | K01–K03, Q06, Q01, Q07, Q12         | `chuyen`, `chuyen_diem_dung` (3xx); view báo cáo (6xx)                                                                                                    |
| Nguyễn Phú Thịnh     | `dat-ve`, `soat-ve`    | K04–K08, N01, N02                   | `dat_cho`, `ve`, `thanh_toan` (4xx)                                                                                                                       |

Trang chưa làm hiện khung "Trang này chưa làm" kèm mã trang và người phụ trách. Hàm dùng chung đã có bản tạm trả dữ liệu mẫu trong `backend/modules/*/dung-chung.js`.

## Cấu trúc thư mục

```
backend/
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
