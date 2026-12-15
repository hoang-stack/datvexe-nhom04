# Khung báo cáo đồ án Lập trình CSDL (nhóm 04)

> Cập nhật ngày 15/12/2026 theo mục 3.2 của đặc tả. Chỗ trong ngoặc vuông là chỗ cần điền.

## 12 mục theo đặc tả

| Mục | Nội dung                    | Người viết                     | Tình trạng                                                      | File                                                               |
| --- | --------------------------- | ------------------------------ | --------------------------------------------------------------- | ------------------------------------------------------------------ |
| 1   | Thông tin chung             | Sơn                            | Nháp, thiếu MSSV                                                | [muc-1-2-gioi-thieu.md](muc-1-2-gioi-thieu.md)                     |
| 2   | Giới thiệu và yêu cầu       | Sơn                            | Nháp, chờ soát                                                  | [muc-1-2-gioi-thieu.md](muc-1-2-gioi-thieu.md)                     |
| 3   | Thiết kế CSDL mức quan niệm | Sơn                            | Nháp, chờ soát                                                  | [er.png](er.png), [er-ghi-chu.md](er-ghi-chu.md)                   |
| 4   | Thiết kế CSDL mức luận lý   | Sơn ghép, chủ bảng xác nhận    | Nháp, Phúc và Trúc Đào đã trả lời, còn câu hỏi cho Hoàng, Thịnh | [muc-4-luoc-do-quan-he.md](muc-4-luoc-do-quan-he.md)               |
| 5   | Thiết kế CSDL mức vật lý    | Sơn, chủ bảng xác nhận         | Nháp, Trúc Đào đã soát phần của mình                            | [muc-5-tu-dien-du-lieu.md](muc-5-tu-dien-du-lieu.md)               |
| 6   | Lập trình phía CSDL         | Thịnh, Phúc, Trúc Đào          | Xong phần Phúc, còn thiếu 2 hàm và 1 trigger của Thịnh          | [muc-6-lap-trinh-csdl.md](muc-6-lap-trinh-csdl.md)                 |
| 7   | Thiết kế backend và API     | Sơn soạn nháp, Hoàng soát      | Nháp, chờ soát                                                  | [muc-7-backend-api.md](muc-7-backend-api.md)                       |
| 8   | Frontend                    | Sơn                            | Nháp, chờ soát                                                  | [muc-8-frontend.md](muc-8-frontend.md)                             |
| 9   | Kiểm thử                    | Sơn tổng hợp, chủ API xác nhận | Đã chạy, 50/50 ca đạt                                           | Xem dưới                                                           |
| 10  | Cài đặt và chạy             | Sơn                            | Viết sau khi cài thử ngày 17–18/12                              | Xem dưới                                                           |
| 11  | Phân công và đóng góp       | Sơn soạn nháp, cả nhóm điền    | Thiếu tỉ lệ đóng góp                                            | [muc-11-12-phan-cong-ket-luan.md](muc-11-12-phan-cong-ket-luan.md) |
| 12  | Kết luận                    | Sơn soạn nháp, cả nhóm góp ý   | Thiếu tài liệu tham khảo, khai báo công cụ                      | [muc-11-12-phan-cong-ket-luan.md](muc-11-12-phan-cong-ket-luan.md) |

## Việc còn thiếu so với đặc tả

Đối chiếu ngày 15/12/2026 trên nhánh `ltcsdl`. Gỡ phần này trước khi ghép báo cáo.

| Yêu cầu của đặc tả                                                                | Hiện trạng                                                                                                                                                                        | Người xử lý      |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Endpoint phải có ví dụ phản hồi trong Swagger hoặc Postman mới tính là hoàn thiện | Đã có ở bộ `nguoi-dung`, `xac-thuc`, `chuyen-bao-cao`, `ben-xe`. Bộ `dat-cho` chưa có, ảnh hưởng 5 API                                                                            | Thịnh, Sơn       |
| Danh sách của mỗi thực thể có tìm kiếm, lọc, sắp xếp, phân trang                  | `GET /api/v1/chuyen` có lọc, sắp xếp, phân trang nhưng chưa có ô tìm kiếm; gửi `q` thì bị bỏ qua                                                                                  | Trúc Đào         |
| Gói nộp có `README.md`, `docs/`, `database/`, `backend/`, `frontend/`             | Mã backend đang ở `src/`. Phúc đề xuất đổi tên thành `backend/`, phần còn lại để nguyên ở gốc. Sơn đã thử trên bản sao: lint, 208/208 test và Docker đều chạy. Chờ chốt người làm | Hoàng, Phúc      |
| `README.md` ghi cách chạy, tài khoản demo                                         | Phúc đã sửa ở PR #51. Còn thiếu: lệnh tải đúng nhánh `ltcsdl` và các biến phải điền trước khi chạy Postman                                                                        | Phúc             |
| Mỗi thực thể có API xóa                                                           | Đặt chỗ dùng `POST .../huy` thay cho `DELETE`, đã giải thích ở mục 7.3                                                                                                            | Thịnh xác nhận   |
| Lược đồ quan hệ đạt tối thiểu 3NF                                                 | 12/15 bảng đạt. Mục 4.5 đưa lược đồ 3NF của 3 bảng còn lại, mục 4.4 nêu lý do bản cài đặt khác đi                                                                                 | Phúc, Thịnh soát |

## Mục 9. Kiểm thử API

Cách chạy: nạp lại dữ liệu mẫu, rồi chạy lần lượt 5 bộ Postman bằng Collection Runner với Cookie Jar bật. Backend chỉ cho 10 lần đăng nhập trong 15 phút, nên khởi động lại app trước bộ cuối. Cột "Thực tế" lấy từ phản hồi nhận được khi chạy.

> Dữ liệu mẫu chỉ có chuyến đang bán trong khoảng một tuần sau ngày nạp. Trước khi chạy phải nạp lại (`docker compose down -v` rồi `docker compose up --build`), nếu không các ca CH03, CH08, CH09, DC05–DC10 sẽ trượt vì không còn chuyến đang bán. Lệnh này xóa mọi dữ liệu đang có trên máy.

| Ca    | API | Endpoint                                   | Dữ liệu vào                            | Mong đợi                        | Thực tế                                             | Đạt |
| ----- | --- | ------------------------------------------ | -------------------------------------- | ------------------------------- | --------------------------------------------------- | --- |
| ND01a | 1   | `POST /api/xac-thuc/dang-nhap`             | Tài khoản quản trị đúng                | 200, có cookie phiên            | 200, vai trò `quan_tri`, có cookie phiên            | Đạt |
| ND01b | 1   | `POST /api/xac-thuc/dang-nhap`             | Mật khẩu sai                           | 401 `SAI_THONG_TIN_DANG_NHAP`   | 401 `SAI_THONG_TIN_DANG_NHAP`                       | Đạt |
| ND02a | 2   | `POST /api/xac-thuc/dang-xuat`             | Phiên đang đăng nhập                   | 204                             | 204, không có nội dung                              | Đạt |
| ND02b | 2   | `POST /api/xac-thuc/dang-xuat`             | Chưa đăng nhập                         | 401 `CHUA_DANG_NHAP`            | 401 `CHUA_DANG_NHAP`                                | Đạt |
| ND03a | 3   | `GET /api/quan-tri/nguoi-dung`             | Tìm theo email, lọc `vaiTro=nhan_vien` | 200, có phân trang              | 200, tổng 1 dòng                                    | Đạt |
| ND03b | 3   | `GET /api/quan-tri/nguoi-dung`             | `trang=0`                              | 400                             | 400 `DU_LIEU_KHONG_HOP_LE`: `trang`                 | Đạt |
| ND04a | 4   | `GET /api/quan-tri/nguoi-dung/:id`         | id nhân viên vừa mời                   | 200                             | 200, `hoat_dong`                                    | Đạt |
| ND04b | 4   | `GET /api/quan-tri/nguoi-dung/:id`         | id không có                            | 404                             | 404 `KHONG_TIM_THAY`                                | Đạt |
| ND05a | 5   | `POST /api/quan-tri/nguoi-dung`            | Thông tin nhân viên mới                | 201                             | 201, `hoat_dong`, có `Location`                     | Đạt |
| ND05b | 5   | `POST /api/quan-tri/nguoi-dung`            | Email trùng, khác chữ hoa thường       | 409 `EMAIL_DA_DUNG`             | 409 `EMAIL_DA_DUNG`: `email`                        | Đạt |
| ND06a | 6   | `PUT /api/quan-tri/nguoi-dung/:id`         | Khóa nhân viên vừa mời                 | 200                             | 200, `khoa`                                         | Đạt |
| ND06b | 6   | `PUT /api/quan-tri/nguoi-dung/:id`         | Quản trị tự khóa mình                  | 403 `KHONG_THE_TU_SUA`          | 403 `KHONG_THE_TU_SUA`                              | Đạt |
| ND07a | 7   | `DELETE /api/quan-tri/nguoi-dung/:id`      | Nhân viên vừa mời                      | 204                             | 204, không có nội dung                              | Đạt |
| ND07b | 7   | `DELETE /api/quan-tri/nguoi-dung/:id`      | Quản trị tự xóa mình                   | 403 `KHONG_THE_TU_XOA`          | 403 `KHONG_THE_TU_XOA`                              | Đạt |
| BX01  | 8   | `GET /api/v1/ben-xe`                       | `q=mien dong&sapXep=ten`               | 200, đúng 1 bến                 | 200, tổng 1 dòng                                    | Đạt |
| BX02  | 8   | `GET /api/v1/ben-xe`                       | `trang=abc`                            | 400                             | 400 `DU_LIEU_KHONG_HOP_LE`: `trang`                 | Đạt |
| BX03  | 9   | `GET /api/v1/ben-xe/:id`                   | id Bến xe Miền Đông mới                | 200, có điểm đón trả            | 200, 1 điểm đón trả                                 | Đạt |
| BX04  | 9   | `GET /api/v1/ben-xe/:id`                   | id 999999                              | 404 `KHONG_TIM_THAY`            | 404 `KHONG_TIM_THAY`                                | Đạt |
| BX05  | 10  | `POST /api/v1/ben-xe`                      | Bến mới ở Bình Dương                   | 201, có header `Location`       | 201, 1 điểm đón trả, có `Location`                  | Đạt |
| BX06  | 10  | `POST /api/v1/ben-xe`                      | Gửi lại đúng BX05                      | 409 `DU_LIEU_TRUNG`             | 409 `DU_LIEU_TRUNG`                                 | Đạt |
| BX07  | 11  | `PUT /api/v1/ben-xe/:id`                   | Đổi tỉnh sang Đồng Nai                 | 200, điểm đón trả đổi tỉnh theo | 200, 1 điểm đón trả ở Đồng Nai                      | Đạt |
| BX08  | 11  | `PUT /api/v1/ben-xe/:id`                   | Địa chỉ "QL1", điện thoại "12345"      | 400, lỗi ở 2 trường             | 400 `DU_LIEU_KHONG_HOP_LE`: `diaChi`, `soDienThoai` | Đạt |
| BX10  | 12  | `DELETE /api/v1/ben-xe/:id`                | Bến vừa thêm                           | 204                             | 204, không có nội dung                              | Đạt |
| BX09  | 12  | `DELETE /api/v1/ben-xe/:id`                | Bến còn tuyến                          | 409 `DANG_DUOC_DUNG`            | 409 `DANG_DUOC_DUNG`                                | Đạt |
| CH01  | 13  | `GET /api/v1/chuyen`                       | `trangThai=active&sapXep=gio_moi`      | 200, có phân trang              | 200, tổng 44 dòng                                   | Đạt |
| CH02  | 13  | `GET /api/v1/chuyen`                       | `trang=abc&trangThai=sai`              | 400, lỗi ở 2 trường             | 400 `DU_LIEU_KHONG_HOP_LE`: `trangThai`, `trang`    | Đạt |
| CH03  | 14  | `GET /api/v1/chuyen/:id`                   | id chuyến đang bán                     | 200, có ít nhất 2 điểm dừng     | 200, 5 điểm dừng                                    | Đạt |
| CH04  | 14  | `GET /api/v1/chuyen/:id`                   | id 999999                              | 404 `KHONG_TIM_THAY`            | 404 `KHONG_TIM_THAY`                                | Đạt |
| CH05  | 15  | `POST /api/v1/chuyen`                      | Chuyến mới ở tương lai                 | 201, trạng thái `draft`         | 201, `draft`, có `Location`                         | Đạt |
| CH06  | 15  | `POST /api/v1/chuyen`                      | Giờ quá khứ, giá 500                   | 400, lỗi ở 2 trường             | 400 `DU_LIEU_KHONG_HOP_LE`: `gioKhoiHanh`, `giaVe`  | Đạt |
| CH07  | 16  | `PUT /api/v1/chuyen/:id`                   | Gán xe, đổi giá cho chuyến nháp        | 200                             | 200, `draft`                                        | Đạt |
| CH08  | 16  | `PUT /api/v1/chuyen/:id`                   | Chuyến đang bán                        | 409 `CHUYEN_KHONG_SUA_DUOC`     | 409 `CHUYEN_KHONG_SUA_DUOC`                         | Đạt |
| CH10  | 17  | `DELETE /api/v1/chuyen/:id`                | Chuyến nháp vừa tạo                    | 204                             | 204, không có nội dung                              | Đạt |
| CH09  | 17  | `DELETE /api/v1/chuyen/:id`                | Chuyến đang bán                        | 409 `CHUYEN_KHONG_XOA_DUOC`     | 409 `CHUYEN_KHONG_XOA_DUOC`                         | Đạt |
| BC01  | 18  | `GET /api/v1/bao-cao/doanh-thu-theo-tuyen` | 30 ngày gần nhất                       | 200, tổng khớp các dòng         | 200, 5 dòng                                         | Đạt |
| BC02  | 18  | `GET /api/v1/bao-cao/doanh-thu-theo-tuyen` | Đến ngày trước từ ngày                 | 400                             | 400 `DU_LIEU_KHONG_HOP_LE`: `denNgay`               | Đạt |
| BC03  | 19  | `GET /api/v1/bao-cao/ve-ban-theo-ngay`     | 30 ngày gần nhất                       | 200, đủ 30 ngày                 | 200, 30 dòng                                        | Đạt |
| BC04  | 19  | `GET /api/v1/bao-cao/ve-ban-theo-ngay`     | `tuNgay=2026-02-30`                    | 400                             | 400 `DU_LIEU_KHONG_HOP_LE`: `tuNgay`                | Đạt |
| BC05  | 20  | `GET /api/v1/bao-cao/lap-day-theo-tuyen`   | 30 ngày gần nhất                       | 200, tỉ lệ từ 0 đến 100         | 200, 5 dòng, lấp đầy 6,3%                           | Đạt |
| BC06  | 20  | `GET /api/v1/bao-cao/lap-day-theo-tuyen`   | `sapXep=sai`                           | 400                             | 400 `DU_LIEU_KHONG_HOP_LE`: `sapXep`                | Đạt |
| DC01  | 21  | `GET /api/v1/dat-cho`                      | `ma=DEMO4001`                          | 200                             | 200, tổng 1 dòng                                    | Đạt |
| DC02  | 21  | `GET /api/v1/dat-cho`                      | `ngay=0000-01-01`                      | 400                             | 400 `DU_LIEU_KHONG_HOP_LE`: `ngay`                  | Đạt |
| DC03  | 22  | `GET /api/v1/dat-cho/:maDatCho`            | `DEMO4001`                             | 200                             | 200, `paid`                                         | Đạt |
| DC04  | 22  | `GET /api/v1/dat-cho/:maDatCho`            | `ZZZZZZZZ`                             | 404 `KHONG_TIM_THAY_DAT_CHO`    | 404 `KHONG_TIM_THAY_DAT_CHO`                        | Đạt |
| DC05  | 23  | `POST /api/v1/dat-cho`                     | 1 ghế trống của chuyến mẫu             | 201, trạng thái `pending`       | 201, `pending`, có `Location`                       | Đạt |
| DC06  | 23  | `POST /api/v1/dat-cho`                     | Gửi lại đúng ghế đó                    | 409 `GHE_DA_DUOC_GIU`           | 409 `GHE_DA_DUOC_GIU`                               | Đạt |
| DC07  | 24  | `PUT /api/v1/dat-cho/:maDatCho`            | Đổi họ tên                             | 200                             | 200, `pending`                                      | Đạt |
| DC08  | 24  | `PUT /api/v1/dat-cho/:maDatCho`            | Điện thoại `abc`                       | 400                             | 400 `DU_LIEU_KHONG_HOP_LE`: `soDienThoai`           | Đạt |
| DC09  | 25  | `POST /api/v1/dat-cho/:maDatCho/huy`       | Đặt chỗ vừa tạo                        | 200, trạng thái `cancelled`     | 200, `cancelled`                                    | Đạt |
| DC10  | 25  | `POST /api/v1/dat-cho/:maDatCho/huy`       | Hủy lại lần nữa                        | 409 `DAT_CHO_KHONG_THE_HUY`     | 409 `DAT_CHO_KHONG_THE_HUY`                         | Đạt |

Mã ND đánh theo số API trong bộ `nguoi-dung.postman_collection.json`: a là ca thành công, b là ca lỗi. Cột API là số thứ tự ở mục 7.3.

Tổng kết: 50/50 ca đạt.

| Bộ Postman                                               | Yêu cầu | Phép kiểm tra | Trượt |
| -------------------------------------------------------- | ------- | ------------- | ----- |
| `nguoi-dung`, gồm đăng nhập, đăng xuất                   | 24      | 52            | 0     |
| `ben-xe`                                                 | 14      | 14            | 0     |
| `chuyen-bao-cao`                                         | 20      | 20            | 0     |
| `dat-cho`                                                | 14      | 14            | 0     |
| `xac-thuc`, bộ riêng cho đăng nhập, không tính vào 50 ca | 12      | 32            | 0     |

Số yêu cầu nhiều hơn số ca vì có các bước chuẩn bị (lấy mã CSRF, đăng nhập) và ca kiểm tra thêm về bảo mật.

Điều kiện chạy: ngày 15/12/2026, nhánh `ltcsdl` đã có migration 310 (PR #49), CSDL tạo mới và nạp dữ liệu mẫu ngay trước khi chạy, công cụ Newman 6.2.3 (bản dòng lệnh của Postman). Lần chạy trước ngày 13/12/2026 cũng đạt 50/50. Nếu API hoặc CSDL thay đổi thì phải chạy lại.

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
