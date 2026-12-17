# Mục 7. Thiết kế backend và API

> Cập nhật ngày 17/12/2026 theo mã nguồn nhánh `ltcsdl`.

## 7.1. Kiến trúc

![Kiến trúc hệ thống](anh/kien-truc.png)

Backend là một ứng dụng Express phục vụ cả website và API REST, dùng chung một CSDL PostgreSQL. Frontend của môn này là ứng dụng riêng: trình duyệt chỉ gọi máy chủ frontend ở cổng 4000, máy chủ này chuyển tiếp `/api/*` sang backend. Cách này giữ giao diện và API trên cùng một địa chỉ, nên cookie phiên dùng được mà backend không phải mở CORS.

Mỗi yêu cầu gọi API quản trị đi qua các bước theo thứ tự:

1. Middleware chung gắn header bảo mật, đọc phiên đăng nhập, đọc lại tài khoản trong CSDL và kiểm tra mã CSRF với yêu cầu ghi.
2. Kiểm tra đăng nhập và vai trò.
3. Kiểm tra dữ liệu vào bằng Zod.
4. Hàm xử lý gọi truy vấn, đặt mã trạng thái và trả JSON.
5. Lỗi ở bất kỳ bước nào đều về một hàm xử lý lỗi chung. Hàm này đổi lỗi ràng buộc của PostgreSQL thành mã 409 hoặc 400 kèm thông báo tiếng Việt, không để lộ câu SQL.

Mã nguồn chia theo nghiệp vụ, mỗi module có tuyến đường, xử lý và truy vấn riêng:

| Module (`backend/modules/`) | Bảng chính                                                           | API trong môn này    |
| --------------------------- | -------------------------------------------------------------------- | -------------------- |
| `tai-khoan`                 | `nguoi_dung`, `ma_xac_thuc`                                          | Xác thực, người dùng |
| `danh-muc`                  | `ben_xe`, `diem_don_tra`, `tuyen`, `so_do_ghe`, `xe` và các bảng con | Bến xe               |
| `chuyen`                    | `chuyen`, `chuyen_diem_dung`                                         | Chuyến               |
| `dat-ve`                    | `dat_cho`, `ve`, `thanh_toan`, `dat_cho_lich_su`                     | Đặt chỗ              |
| `bao-cao`                   | Hai view `bc_doanh_thu`, `bc_lap_day`                                | Báo cáo              |

## 7.2. Công nghệ

| Thành phần       | Công nghệ                                       | Dùng để                                              |
| ---------------- | ----------------------------------------------- | ---------------------------------------------------- |
| Nền chạy         | Node.js 22, Express 5                           | Backend                                              |
| CSDL             | PostgreSQL 18, thư viện `pg`, không dùng ORM    | Viết SQL trực tiếp, dùng hàm, view, trigger          |
| Kiểm tra dữ liệu | Zod 4                                           | Kiểm tra tham số và thân yêu cầu                     |
| Phiên đăng nhập  | express-session, connect-pg-simple              | Lưu phiên trong bảng `phien`                         |
| Bảo mật          | bcryptjs, csrf-sync, helmet, express-rate-limit | Băm mật khẩu, chống CSRF, header, giới hạn đăng nhập |
| Frontend         | HTML, JavaScript thuần, Bootstrap 5, Chart.js   | 4 màn hình                                           |
| Chạy và kiểm thử | Docker Compose, node:test, supertest, Postman   | Cài đặt, kiểm thử tự động, kiểm thử API              |

## 7.3. Danh sách endpoint

Quy ước chung:

- Thành công trả `{ duLieu, phanTrang? }`; API báo cáo trả `{ boLoc, duLieu, tong }`; mã 204 không có nội dung.
- Lỗi trả `{ loi: { ma, thongBao, truong? } }`, trong đó `truong` chỉ rõ ô nào sai.
- Yêu cầu ghi dữ liệu gửi thêm header `X-CSRF-Token` lấy từ `GET /api/xac-thuc/csrf`. Endpoint này chỉ phục vụ xác thực nên không tính vào 25 API.

| #   | Phương thức | Đường dẫn                              | Mô tả                                                                | Vai trò được phép | Mã trạng thái                | Người viết |
| --- | ----------- | -------------------------------------- | -------------------------------------------------------------------- | ----------------- | ---------------------------- | ---------- |
| 1   | POST        | `/api/xac-thuc/dang-nhap`              | Đăng nhập                                                            | Mọi người         | 200, 400, 401, 403, 429      | Hoàng      |
| 2   | POST        | `/api/xac-thuc/dang-xuat`              | Đăng xuất                                                            | Đã đăng nhập      | 204, 401, 403                | Hoàng      |
| 3   | GET         | `/api/quan-tri/nguoi-dung`             | Danh sách người dùng: tìm, lọc, sắp xếp, phân trang                  | Quản trị          | 200, 400, 401, 403           | Hoàng      |
| 4   | GET         | `/api/quan-tri/nguoi-dung/:id`         | Chi tiết người dùng                                                  | Quản trị          | 200, 400, 401, 403, 404      | Hoàng      |
| 5   | POST        | `/api/quan-tri/nguoi-dung`             | Mời nhân viên                                                        | Quản trị          | 201, 400, 401, 403, 409      | Hoàng      |
| 6   | PUT         | `/api/quan-tri/nguoi-dung/:id`         | Đổi vai trò, trạng thái, bến                                         | Quản trị          | 200, 400, 401, 403, 404      | Hoàng      |
| 7   | DELETE      | `/api/quan-tri/nguoi-dung/:id`         | Xóa người dùng chưa có dữ liệu liên quan                             | Quản trị          | 204, 400, 401, 403, 404, 409 | Hoàng      |
| 8   | GET         | `/api/v1/ben-xe`                       | Danh sách bến: tìm không dấu, lọc tỉnh, sắp xếp, phân trang          | Quản trị          | 200, 400, 401, 403           | Phúc       |
| 9   | GET         | `/api/v1/ben-xe/:id`                   | Chi tiết bến, số tuyến đi và đến, điểm đón trả                       | Quản trị          | 200, 400, 401, 403, 404      | Phúc       |
| 10  | POST        | `/api/v1/ben-xe`                       | Thêm bến kèm một điểm đón trả                                        | Quản trị          | 201, 400, 401, 403, 409      | Phúc       |
| 11  | PUT         | `/api/v1/ben-xe/:id`                   | Sửa bến                                                              | Quản trị          | 200, 400, 401, 403, 404, 409 | Phúc       |
| 12  | DELETE      | `/api/v1/ben-xe/:id`                   | Xóa bến cùng điểm đón trả của bến                                    | Quản trị          | 204, 400, 401, 403, 404, 409 | Phúc       |
| 13  | GET         | `/api/v1/chuyen`                       | Danh sách chuyến: tìm không dấu bằng `q`, lọc, sắp xếp và phân trang | Quản trị          | 200, 400, 401, 403           | Trúc Đào   |
| 14  | GET         | `/api/v1/chuyen/:id`                   | Chi tiết chuyến, xe, điểm dừng                                       | Quản trị          | 200, 400, 401, 403, 404      | Trúc Đào   |
| 15  | POST        | `/api/v1/chuyen`                       | Thêm chuyến nháp, chép điểm dừng từ tuyến                            | Quản trị          | 201, 400, 401, 403, 409      | Trúc Đào   |
| 16  | PUT         | `/api/v1/chuyen/:id`                   | Sửa chuyến nháp                                                      | Quản trị          | 200, 400, 401, 403, 404, 409 | Trúc Đào   |
| 17  | DELETE      | `/api/v1/chuyen/:id`                   | Xóa chuyến nháp                                                      | Quản trị          | 204, 400, 401, 403, 404, 409 | Trúc Đào   |
| 18  | GET         | `/api/v1/bao-cao/doanh-thu-theo-tuyen` | Doanh thu, số vé, số giao dịch theo tuyến                            | Quản trị          | 200, 400, 401, 403           | Trúc Đào   |
| 19  | GET         | `/api/v1/bao-cao/ve-ban-theo-ngay`     | Số vé và doanh thu từng ngày                                         | Quản trị          | 200, 400, 401, 403           | Trúc Đào   |
| 20  | GET         | `/api/v1/bao-cao/lap-day-theo-tuyen`   | Tỉ lệ lấp đầy theo tuyến                                             | Quản trị          | 200, 400, 401, 403           | Trúc Đào   |
| 21  | GET         | `/api/v1/dat-cho`                      | Danh sách đặt chỗ: tìm mã, lọc chuyến, ngày, trạng thái              | Quản trị          | 200, 400, 401, 403           | Thịnh      |
| 22  | GET         | `/api/v1/dat-cho/:maDatCho`            | Chi tiết đặt chỗ, ghế, thanh toán, lịch sử                           | Quản trị          | 200, 400, 401, 403, 404      | Thịnh      |
| 23  | POST        | `/api/v1/dat-cho`                      | Giữ ghế và ghi thông tin liên hệ                                     | Quản trị          | 201, 400, 401, 403, 409      | Thịnh      |
| 24  | PUT         | `/api/v1/dat-cho/:maDatCho`            | Sửa thông tin đặt chỗ đang giữ                                       | Quản trị          | 200, 400, 401, 403, 404, 409 | Thịnh      |
| 25  | POST        | `/api/v1/dat-cho/:maDatCho/huy`        | Hủy đặt chỗ, tính tiền hoàn                                          | Quản trị          | 200, 400, 401, 403, 404, 409 | Thịnh      |

Đối chiếu với đặc tả (nhóm 5 người cần ít nhất 25 API): 2 API xác thực, 20 API cho 4 thực thể (người dùng, bến xe, chuyến, đặt chỗ) và 3 API báo cáo.

API số 25 dùng `POST .../huy` thay cho `DELETE`. Đặt chỗ đã hủy vẫn phải giữ lại để đối chiếu tiền hoàn và lịch sử trạng thái, nên hệ thống đổi trạng thái sang `cancelled` và trả ghế về bán, không xóa dòng dữ liệu.

Tham số và ví dụ phản hồi của từng API: [xac-thuc.md](xac-thuc.md), [nguoi-dung.md](nguoi-dung.md), [ben-xe.md](ben-xe.md), [chuyen-bao-cao.md](chuyen-bao-cao.md), [dat-cho.md](dat-cho.md) và các bộ Postman cùng thư mục.

## 7.4. Xác thực và phân quyền

**Đăng nhập**

- Mật khẩu chỉ lưu bản băm bcrypt (độ khó 10).
- Đăng nhập đúng thì tạo mã phiên mới. Trình duyệt giữ cookie `datvexe.sid` có `HttpOnly` và `SameSite=Lax`; dữ liệu phiên nằm trong bảng `phien`.
- Sai mật khẩu 5 lần liên tiếp thì khóa đăng nhập 15 phút. Mỗi địa chỉ IP được đăng nhập tối đa 10 lần trong 15 phút, quá thì trả 429.
- Mỗi yêu cầu đều đọc lại tài khoản trong CSDL. Tài khoản bị khóa, bị xóa hoặc vừa đổi mật khẩu thì phiên cũ mất hiệu lực ngay; đổi vai trò thì quyền đổi theo.

**Phân quyền**

Hệ thống có 3 vai trò: khách hàng, nhân viên, quản trị. Quyền được kiểm tra ở máy chủ bằng `canDangNhap` và `canVaiTro`, không dựa vào việc ẩn nút trên giao diện.

Nhóm đã gọi thử 23 API quản trị (số 3 đến 25) bằng 4 loại phiên, ngày 15/12/2026:

| Phiên          | Kết quả                                                       |
| -------------- | ------------------------------------------------------------- |
| Chưa đăng nhập | 23/23 trả 401                                                 |
| Khách hàng     | 23/23 trả 403                                                 |
| Nhân viên      | 23/23 trả 403                                                 |
| Quản trị       | Đi qua bước phân quyền: 200, hoặc 400, 404 do dữ liệu gửi thử |

**Chống CSRF.** Yêu cầu POST, PUT, DELETE thiếu hoặc sai mã CSRF của phiên thì trả 403 `CSRF`, kể cả khi đã đăng nhập đúng vai trò.

## 7.5. Chống SQL injection

1. **Truy vấn có tham số.** Giá trị người dùng nhập luôn truyền qua `$1, $2...` của thư viện `pg`. Câu SQL và giá trị gửi riêng, nên PostgreSQL coi giá trị là dữ liệu, không phải một phần của câu lệnh.
2. **Danh sách cho phép với phần không truyền được bằng tham số.** Thứ tự sắp xếp không thể là tham số, nên `sapXep` chỉ nhận vài giá trị định trước và được đổi sang mệnh đề `ORDER BY` viết sẵn trong mã.
3. **Kiểm tra kiểu trước khi truy vấn.** Zod chặn id không phải số nguyên, ngày sai dạng, chuỗi quá dài.

Ví dụ ở danh sách bến xe (`backend/modules/danh-muc/truy-van.js`):

```js
if (q) {
  thamSo.push(q);
  dieuKien.push(`bo_dau(b.ten) LIKE '%' || bo_dau($${thamSo.length}) || '%'`);
}
```

Chuỗi ghép vào câu SQL chỉ là `$1`, `$2`; nội dung người dùng nhập nằm trong mảng `thamSo`.

Kết quả thử ngày 15/12/2026, đăng nhập bằng tài khoản quản trị:

| API                            | Giá trị gửi                     | Kết quả                                  |
| ------------------------------ | ------------------------------- | ---------------------------------------- |
| `GET /api/v1/ben-xe`           | `q=' OR '1'='1`                 | 200, 0 bến (không trả về toàn bộ)        |
| `GET /api/v1/ben-xe`           | `q='; DROP TABLE ben_xe; --`    | 200, 0 bến; bảng vẫn còn đủ 9 bến        |
| `GET /api/v1/ben-xe`           | `sapXep=ten; DROP TABLE ben_xe` | 400, `sapXep` chỉ nhận `tinh` hoặc `ten` |
| `GET /api/v1/ben-xe/:id`       | `1 OR 1=1`                      | 400, id phải là số nguyên dương          |
| `GET /api/v1/chuyen`           | `sapXep=id; DELETE FROM chuyen` | 400; vẫn còn đủ 401 chuyến               |
| `POST /api/xac-thuc/dang-nhap` | `matKhau=' OR '1'='1`           | 401 `SAI_THONG_TIN_DANG_NHAP`            |
