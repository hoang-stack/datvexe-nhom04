# Khung báo cáo đồ án Lập trình CSDL (nhóm 04)

> Bản nháp ngày 13/12/2026, do Sơn dựng để cả nhóm điền. Chỗ trong ngoặc vuông là chỗ cần điền.
>
> **Cần Phúc gửi mục 3.2 của đặc tả.** Sơn chưa có bản đặc tả, chỉ biết nội dung các mục 1–6, 9, 10 qua file hướng dẫn. Tên mục 7, 8, 11, 12 dưới đây để trống, không đoán. Bảng endpoint, phần frontend và bảng phân công đã soạn sẵn ở phần B, có đặc tả thì chuyển vào đúng mục.

# Phần A. 12 mục theo đặc tả

| Mục | Nội dung                                           | Người viết                     | Tình trạng                         | File                                                 |
| --- | -------------------------------------------------- | ------------------------------ | ---------------------------------- | ---------------------------------------------------- |
| 1   | Thông tin chung                                    | Sơn                            | Nháp, thiếu MSSV, giảng viên       | [muc-1-2-gioi-thieu.md](muc-1-2-gioi-thieu.md)       |
| 2   | Giới thiệu và yêu cầu                              | Sơn                            | Nháp, chờ soát                     | [muc-1-2-gioi-thieu.md](muc-1-2-gioi-thieu.md)       |
| 3   | Sơ đồ ER/EER                                       | Sơn                            | Nháp, chờ soát                     | [er.png](er.png), [er-ghi-chu.md](er-ghi-chu.md)     |
| 4   | Lược đồ quan hệ, ánh xạ, chuẩn hóa                 | Sơn ghép, chủ bảng xác nhận    | Nháp, có 7 câu hỏi                 | [muc-4-luoc-do-quan-he.md](muc-4-luoc-do-quan-he.md) |
| 5   | Từ điển dữ liệu, ràng buộc, chỉ mục                | Sơn, chủ bảng xác nhận         | Nháp, chờ soát                     | [muc-5-tu-dien-du-lieu.md](muc-5-tu-dien-du-lieu.md) |
| 6   | Lập trình phía CSDL: hàm, trigger, view, giao dịch | Thịnh, Phúc, Trúc Đào          | Có tư liệu, chưa viết              | Xem dưới                                             |
| 7   | [tên mục theo đặc tả]                              | [ai]                           | Chưa rõ                            |                                                      |
| 8   | [tên mục theo đặc tả]                              | [ai]                           | Chưa rõ                            |                                                      |
| 9   | Kiểm thử API                                       | Sơn tổng hợp, chủ API xác nhận | Có 50 ca, chưa chạy chung          | Xem dưới                                             |
| 10  | Cài đặt và chạy                                    | Sơn                            | Viết sau khi cài thử ngày 17–18/12 | Xem dưới                                             |
| 11  | [tên mục theo đặc tả]                              | [ai]                           | Chưa rõ                            |                                                      |
| 12  | [tên mục theo đặc tả]                              | [ai]                           | Chưa rõ                            |                                                      |

## Mục 6. Lập trình phía CSDL

Mỗi đối tượng trình bày theo cùng một mẫu: mục đích, tham số, mã nguồn, câu lệnh chạy thử và kết quả, lý do đặt ở CSDL.

| Đối tượng                           | Loại            | Migration | Người viết            | Tư liệu                                      |
| ----------------------------------- | --------------- | --------- | --------------------- | -------------------------------------------- |
| `dbp_tong_tien_ve(p_dat_cho_id)`    | Hàm             | 440       | Thịnh                 | [dat-cho.md](dat-cho.md) mục 3               |
| `dbp_lich_su_dat_cho(p_dat_cho_id)` | Hàm trả về bảng | 440       | Thịnh                 | [dat-cho.md](dat-cho.md) mục 3               |
| `dat_cho_ghi_lich_su_trang_thai`    | Trigger         | 410       | Thịnh                 | [dat-cho-minh-hoa.sql](dat-cho-minh-hoa.sql) |
| `ben_xe_dong_bo_tinh_diem`          | Trigger         | 110       | Phúc                  | [ben-xe.md](ben-xe.md) mục 5                 |
| `bc_doanh_thu`, `bc_lap_day`        | View            | 600       | Trúc Đào              | [chuyen-bao-cao.md](chuyen-bao-cao.md) mục 5 |
| Giữ ghế, thêm bến, thêm chuyến      | Giao dịch       |           | Thịnh, Phúc, Trúc Đào | Tài liệu API của từng người                  |

## Mục 9. Kiểm thử API

Cách chạy: nạp lại dữ liệu mẫu, chạy lần lượt 5 bộ Postman bằng Collection Runner với Cookie Jar bật, ghi kết quả vào cột "Thực tế".

> Dữ liệu mẫu chỉ có chuyến đang bán trong khoảng một tuần sau ngày nạp. Trước khi chạy phải nạp lại (`docker compose down -v` rồi `docker compose up --build`), nếu không các ca CH03, CH08, CH09, DC05–DC10 sẽ trượt vì không còn chuyến đang bán. Lệnh này xóa mọi dữ liệu đang có trên máy.

| Ca    | API | Endpoint                                   | Dữ liệu vào                            | Mong đợi                        | Thực tế | Đạt |
| ----- | --- | ------------------------------------------ | -------------------------------------- | ------------------------------- | ------- | --- |
| ND01a | 1   | `POST /api/xac-thuc/dang-nhap`             | Tài khoản quản trị đúng                | 200, có cookie phiên            |         |     |
| ND01b | 1   | `POST /api/xac-thuc/dang-nhap`             | Mật khẩu sai                           | 401 `SAI_THONG_TIN_DANG_NHAP`   |         |     |
| ND02a | 2   | `POST /api/xac-thuc/dang-xuat`             | Phiên đang đăng nhập                   | 204                             |         |     |
| ND02b | 2   | `POST /api/xac-thuc/dang-xuat`             | Chưa đăng nhập                         | 401 `CHUA_DANG_NHAP`            |         |     |
| ND03a | 3   | `GET /api/quan-tri/nguoi-dung`             | Tìm theo email, lọc `vaiTro=nhan_vien` | 200, có phân trang              |         |     |
| ND03b | 3   | `GET /api/quan-tri/nguoi-dung`             | `trang=0`                              | 400                             |         |     |
| ND04a | 4   | `GET /api/quan-tri/nguoi-dung/:id`         | id nhân viên vừa mời                   | 200                             |         |     |
| ND04b | 4   | `GET /api/quan-tri/nguoi-dung/:id`         | id không có                            | 404                             |         |     |
| ND05a | 5   | `POST /api/quan-tri/nguoi-dung`            | Thông tin nhân viên mới                | 201                             |         |     |
| ND05b | 5   | `POST /api/quan-tri/nguoi-dung`            | Email trùng, khác chữ hoa thường       | 409 `EMAIL_DA_DUNG`             |         |     |
| ND06a | 6   | `PUT /api/quan-tri/nguoi-dung/:id`         | Khóa nhân viên vừa mời                 | 200                             |         |     |
| ND06b | 6   | `PUT /api/quan-tri/nguoi-dung/:id`         | Quản trị tự khóa mình                  | 403 `KHONG_THE_TU_SUA`          |         |     |
| ND07a | 7   | `DELETE /api/quan-tri/nguoi-dung/:id`      | Nhân viên vừa mời                      | 204                             |         |     |
| ND07b | 7   | `DELETE /api/quan-tri/nguoi-dung/:id`      | Quản trị tự xóa mình                   | 403 `KHONG_THE_TU_XOA`          |         |     |
| BX01  | 8   | `GET /api/v1/ben-xe`                       | `q=mien dong&sapXep=ten`               | 200, đúng 1 bến                 |         |     |
| BX02  | 8   | `GET /api/v1/ben-xe`                       | `trang=abc`                            | 400                             |         |     |
| BX03  | 9   | `GET /api/v1/ben-xe/:id`                   | id Bến xe Miền Đông mới                | 200, có điểm đón trả            |         |     |
| BX04  | 9   | `GET /api/v1/ben-xe/:id`                   | id 999999                              | 404 `KHONG_TIM_THAY`            |         |     |
| BX05  | 10  | `POST /api/v1/ben-xe`                      | Bến mới ở Bình Dương                   | 201, có header `Location`       |         |     |
| BX06  | 10  | `POST /api/v1/ben-xe`                      | Gửi lại đúng BX05                      | 409 `DU_LIEU_TRUNG`             |         |     |
| BX07  | 11  | `PUT /api/v1/ben-xe/:id`                   | Đổi tỉnh sang Đồng Nai                 | 200, điểm đón trả đổi tỉnh theo |         |     |
| BX08  | 11  | `PUT /api/v1/ben-xe/:id`                   | Địa chỉ "QL1", điện thoại "12345"      | 400, lỗi ở 2 trường             |         |     |
| BX10  | 12  | `DELETE /api/v1/ben-xe/:id`                | Bến vừa thêm                           | 204                             |         |     |
| BX09  | 12  | `DELETE /api/v1/ben-xe/:id`                | Bến còn tuyến                          | 409 `DANG_DUOC_DUNG`            |         |     |
| CH01  | 13  | `GET /api/v1/chuyen`                       | `trangThai=active&sapXep=gio_moi`      | 200, có phân trang              |         |     |
| CH02  | 13  | `GET /api/v1/chuyen`                       | `trang=abc&trangThai=sai`              | 400, lỗi ở 2 trường             |         |     |
| CH03  | 14  | `GET /api/v1/chuyen/:id`                   | id chuyến đang bán                     | 200, có ít nhất 2 điểm dừng     |         |     |
| CH04  | 14  | `GET /api/v1/chuyen/:id`                   | id 999999                              | 404 `KHONG_TIM_THAY`            |         |     |
| CH05  | 15  | `POST /api/v1/chuyen`                      | Chuyến mới ở tương lai                 | 201, trạng thái `draft`         |         |     |
| CH06  | 15  | `POST /api/v1/chuyen`                      | Giờ quá khứ, giá 500                   | 400, lỗi ở 2 trường             |         |     |
| CH07  | 16  | `PUT /api/v1/chuyen/:id`                   | Gán xe, đổi giá cho chuyến nháp        | 200                             |         |     |
| CH08  | 16  | `PUT /api/v1/chuyen/:id`                   | Chuyến đang bán                        | 409 `CHUYEN_KHONG_SUA_DUOC`     |         |     |
| CH10  | 17  | `DELETE /api/v1/chuyen/:id`                | Chuyến nháp vừa tạo                    | 204                             |         |     |
| CH09  | 17  | `DELETE /api/v1/chuyen/:id`                | Chuyến đang bán                        | 409 `CHUYEN_KHONG_XOA_DUOC`     |         |     |
| BC01  | 18  | `GET /api/v1/bao-cao/doanh-thu-theo-tuyen` | 30 ngày gần nhất                       | 200, tổng khớp các dòng         |         |     |
| BC02  | 18  | `GET /api/v1/bao-cao/doanh-thu-theo-tuyen` | Đến ngày trước từ ngày                 | 400                             |         |     |
| BC03  | 19  | `GET /api/v1/bao-cao/ve-ban-theo-ngay`     | 30 ngày gần nhất                       | 200, đủ 30 ngày                 |         |     |
| BC04  | 19  | `GET /api/v1/bao-cao/ve-ban-theo-ngay`     | `tuNgay=2026-02-30`                    | 400                             |         |     |
| BC05  | 20  | `GET /api/v1/bao-cao/lap-day-theo-tuyen`   | 30 ngày gần nhất                       | 200, tỉ lệ từ 0 đến 100         |         |     |
| BC06  | 20  | `GET /api/v1/bao-cao/lap-day-theo-tuyen`   | `sapXep=sai`                           | 400                             |         |     |
| DC01  | 21  | `GET /api/v1/dat-cho`                      | `ma=DEMO4001`                          | 200                             |         |     |
| DC02  | 21  | `GET /api/v1/dat-cho`                      | `ngay=0000-01-01`                      | 400                             |         |     |
| DC03  | 22  | `GET /api/v1/dat-cho/:maDatCho`            | `DEMO4001`                             | 200                             |         |     |
| DC04  | 22  | `GET /api/v1/dat-cho/:maDatCho`            | `ZZZZZZZZ`                             | 404 `KHONG_TIM_THAY_DAT_CHO`    |         |     |
| DC05  | 23  | `POST /api/v1/dat-cho`                     | 1 ghế trống của chuyến mẫu             | 201, trạng thái `pending`       |         |     |
| DC06  | 23  | `POST /api/v1/dat-cho`                     | Gửi lại đúng ghế đó                    | 409 `GHE_DA_DUOC_GIU`           |         |     |
| DC07  | 24  | `PUT /api/v1/dat-cho/:maDatCho`            | Đổi họ tên                             | 200                             |         |     |
| DC08  | 24  | `PUT /api/v1/dat-cho/:maDatCho`            | Điện thoại `abc`                       | 400                             |         |     |
| DC09  | 25  | `POST /api/v1/dat-cho/:maDatCho/huy`       | Đặt chỗ vừa tạo                        | 200, trạng thái `cancelled`     |         |     |
| DC10  | 25  | `POST /api/v1/dat-cho/:maDatCho/huy`       | Hủy lại lần nữa                        | 409 `DAT_CHO_KHONG_THE_HUY`     |         |     |

Mã ND đánh theo số API trong bộ `nguoi-dung.postman_collection.json`: a là ca thành công, b là ca lỗi. Cột API là số thứ tự ở bảng B1.

Tổng kết: [số ca đạt]/50. Ngày chạy: [điền]. Phiên bản: [mã commit].

## Mục 10. Cài đặt và chạy

- Yêu cầu phần mềm: Git, Docker Desktop. [bổ sung sau khi cài thử]
- Các bước cài: theo `README.md`. [ghi chỗ vướng khi cài trên máy sạch]
- Thứ tự script CSDL: các file trong `database/migrations/` theo số từ 000 đến 600, rồi `database/seeds/` từ 100 đến 510. App tự chạy cả hai khi khởi động; chạy tay bằng `npm run db:reset`.
- Frontend: `node frontend/may-chu.js`, mở http://localhost:4000. Xem `frontend/README.md`.

| Biến môi trường                                    | Ý nghĩa                                                                                                      |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL`                                     | Chuỗi kết nối CSDL chính                                                                                     |
| `DATABASE_URL_TEST`                                | CSDL riêng cho `npm test`, bị xóa và tạo lại mỗi lần chạy                                                    |
| `SESSION_SECRET`                                   | Khóa ký cookie phiên đăng nhập                                                                               |
| `PORT`                                             | Cổng của app, mặc định 3000                                                                                  |
| `APP_URL`                                          | Địa chỉ app, dùng trong link gửi qua email                                                                   |
| `TZ`                                               | Múi giờ, `Asia/Ho_Chi_Minh`                                                                                  |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Máy chủ gửi thư; khi chạy thử là hộp thư giả Mailpit                                                         |
| `MAIL_FROM`                                        | Tên và địa chỉ người gửi                                                                                     |
| `VE_QR_SECRET`                                     | Khóa ký mã QR trên vé, ít nhất 32 ký tự                                                                      |
| `BACKEND_URL`, `FRONTEND_PORT`, `FRONTEND_HOST`    | Của frontend: địa chỉ backend (mặc định http://localhost:3000), cổng (4000) và địa chỉ lắng nghe (127.0.0.1) |

| Vai trò                     | Tài khoản mẫu              |
| --------------------------- | -------------------------- |
| Quản trị                    | `quantri@datvexe.test`     |
| Nhân viên bến Miền Đông mới | `nhanvien@datvexe.test`    |
| Khách hàng                  | `khach@datvexe.test`       |
| Khách chưa xác thực email   | `chuaxacthuc@datvexe.test` |

Mật khẩu chung của tài khoản mẫu ghi trong `README.md`. Đây là dữ liệu giả để chạy thử.

# Phần B. Nội dung soạn sẵn, chưa rõ thuộc mục nào

## B1. Danh sách 25 API

Quy ước chung:

- Đăng nhập bằng phiên, cookie `datvexe.sid`. Yêu cầu ghi dữ liệu (POST, PUT, DELETE) gửi thêm header `X-CSRF-Token` lấy từ `GET /api/xac-thuc/csrf`; mã này đổi sau khi đăng nhập.
- Thành công trả `{ duLieu, phanTrang? }`; API báo cáo trả `{ boLoc, duLieu, tong }`; xóa và đăng xuất trả 204, không có nội dung.
- Lỗi trả `{ loi: { ma, thongBao, truong? } }`.
- Trừ đăng nhập và đăng xuất, mọi API chỉ cho quản trị: chưa đăng nhập trả 401, sai vai trò trả 403.

| #   | Phương thức | Đường dẫn                              | Việc                                                        | Thành công | Lỗi riêng          | Người viết |
| --- | ----------- | -------------------------------------- | ----------------------------------------------------------- | ---------- | ------------------ | ---------- |
| 1   | POST        | `/api/xac-thuc/dang-nhap`              | Đăng nhập                                                   | 200        | 400, 401, 403, 429 | Hoàng      |
| 2   | POST        | `/api/xac-thuc/dang-xuat`              | Đăng xuất                                                   | 204        | 401, 403           | Hoàng      |
| 3   | GET         | `/api/quan-tri/nguoi-dung`             | Danh sách người dùng: tìm, lọc, sắp xếp, phân trang         | 200        | 400                | Hoàng      |
| 4   | GET         | `/api/quan-tri/nguoi-dung/:id`         | Chi tiết người dùng                                         | 200        | 400, 404           | Hoàng      |
| 5   | POST        | `/api/quan-tri/nguoi-dung`             | Mời nhân viên                                               | 201        | 400, 409           | Hoàng      |
| 6   | PUT         | `/api/quan-tri/nguoi-dung/:id`         | Đổi vai trò, trạng thái, bến                                | 200        | 400, 403, 404      | Hoàng      |
| 7   | DELETE      | `/api/quan-tri/nguoi-dung/:id`         | Xóa người dùng chưa có dữ liệu liên quan                    | 204        | 400, 403, 404, 409 | Hoàng      |
| 8   | GET         | `/api/v1/ben-xe`                       | Danh sách bến: tìm không dấu, lọc tỉnh, sắp xếp, phân trang | 200        | 400                | Phúc       |
| 9   | GET         | `/api/v1/ben-xe/:id`                   | Chi tiết bến, số tuyến đi và đến, điểm đón trả              | 200        | 400, 404           | Phúc       |
| 10  | POST        | `/api/v1/ben-xe`                       | Thêm bến kèm một điểm đón trả                               | 201        | 400, 409           | Phúc       |
| 11  | PUT         | `/api/v1/ben-xe/:id`                   | Sửa bến                                                     | 200        | 400, 404, 409      | Phúc       |
| 12  | DELETE      | `/api/v1/ben-xe/:id`                   | Xóa bến cùng điểm đón trả của bến                           | 204        | 400, 404, 409      | Phúc       |
| 13  | GET         | `/api/v1/chuyen`                       | Danh sách chuyến: lọc tuyến, trạng thái, ngày               | 200        | 400                | Trúc Đào   |
| 14  | GET         | `/api/v1/chuyen/:id`                   | Chi tiết chuyến, xe, điểm dừng                              | 200        | 400, 404           | Trúc Đào   |
| 15  | POST        | `/api/v1/chuyen`                       | Thêm chuyến nháp, chép điểm dừng từ tuyến                   | 201        | 400, 409           | Trúc Đào   |
| 16  | PUT         | `/api/v1/chuyen/:id`                   | Sửa chuyến nháp                                             | 200        | 400, 404, 409      | Trúc Đào   |
| 17  | DELETE      | `/api/v1/chuyen/:id`                   | Xóa chuyến nháp                                             | 204        | 400, 404, 409      | Trúc Đào   |
| 18  | GET         | `/api/v1/bao-cao/doanh-thu-theo-tuyen` | Doanh thu, số vé, số giao dịch theo tuyến                   | 200        | 400                | Trúc Đào   |
| 19  | GET         | `/api/v1/bao-cao/ve-ban-theo-ngay`     | Số vé và doanh thu từng ngày                                | 200        | 400                | Trúc Đào   |
| 20  | GET         | `/api/v1/bao-cao/lap-day-theo-tuyen`   | Tỉ lệ lấp đầy theo tuyến                                    | 200        | 400                | Trúc Đào   |
| 21  | GET         | `/api/v1/dat-cho`                      | Danh sách đặt chỗ: tìm mã, lọc chuyến, ngày, trạng thái     | 200        | 400                | Thịnh      |
| 22  | GET         | `/api/v1/dat-cho/:maDatCho`            | Chi tiết đặt chỗ, ghế, thanh toán, lịch sử                  | 200        | 400, 404           | Thịnh      |
| 23  | POST        | `/api/v1/dat-cho`                      | Giữ ghế và ghi thông tin liên hệ                            | 201        | 400, 409           | Thịnh      |
| 24  | PUT         | `/api/v1/dat-cho/:maDatCho`            | Sửa thông tin đặt chỗ đang giữ                              | 200        | 400, 404, 409      | Thịnh      |
| 25  | POST        | `/api/v1/dat-cho/:maDatCho/huy`        | Hủy đặt chỗ, tính tiền hoàn                                 | 200        | 400, 404, 409      | Thịnh      |

Tham số và ví dụ phản hồi của từng API: [xac-thuc.md](xac-thuc.md), [nguoi-dung.md](nguoi-dung.md), [ben-xe.md](ben-xe.md), [chuyen-bao-cao.md](chuyen-bao-cao.md), [dat-cho.md](dat-cho.md).

## B2. Frontend gọi API

Frontend nằm ở thư mục `frontend/`, là HTML và JavaScript thuần. Nó không truy cập CSDL và không dùng mã của website, chỉ gọi API.

| Màn hình         | Đường dẫn           | API sử dụng |
| ---------------- | ------------------- | ----------- |
| Đăng nhập        | `/dang-nhap.html`   | 1, 2        |
| Danh sách bến xe | `/ben-xe.html`      | 8           |
| Thêm, sửa bến xe | `/ben-xe-form.html` | 9, 10, 11   |
| Báo cáo          | `/bao-cao.html`     | 18, 19, 20  |

Ảnh chụp trên dữ liệu mẫu:

![Đăng nhập, báo lỗi khi sai mật khẩu](anh/1-dang-nhap.png)

![Danh sách bến xe](anh/2-danh-sach.png)

![Thêm bến xe, báo lỗi dưới từng ô](anh/3a-them-loi.png)

![Sửa bến xe](anh/3b-sua.png)

![Báo cáo](anh/4-bao-cao.png)

## B3. Phân công và đóng góp

Phần "Việc" lấy từ tin phân công của nhóm. Mỗi người tự xác nhận việc đã làm và điền link PR; tỉ lệ đóng góp do cả nhóm thống nhất.

| Thành viên           | Việc                                                                                | PR     | Tỉ lệ đóng góp |
| -------------------- | ----------------------------------------------------------------------------------- | ------ | -------------- |
| Trần Văn Hoàng       | 7 API đăng nhập và người dùng; quy ước JSON, phân quyền, mã lỗi; ghép backend       | [điền] | [điền]         |
| Huỳnh Hoàn Phúc      | 5 API bến xe; trigger đồng bộ tỉnh; dữ liệu mẫu, README, đóng gói                   | [điền] | [điền]         |
| Nguyễn Ngọc Trúc Đào | 5 API chuyến, 3 API báo cáo; view báo cáo                                           | [điền] | [điền]         |
| Nguyễn Phú Thịnh     | 5 API đặt chỗ; 2 hàm SQL; minh họa trigger                                          | [điền] | [điền]         |
| Trần Quang Sơn       | ER/EER, mục 1–5, khung báo cáo; frontend; tổng hợp Postman, kiểm thử chung, cài thử | [điền] | [điền]         |

## B4. Khai báo dùng AI

Nhóm dùng AI trong quá trình làm và đã khai báo trong từng Pull Request. [Cả nhóm thống nhất cách trình bày theo yêu cầu của giảng viên]
