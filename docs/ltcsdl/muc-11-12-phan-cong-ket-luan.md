# Mục 11. Phân công và đóng góp

> Bản nháp ngày 15/12/2026, do Sơn soạn. Số endpoint, bảng, thủ tục và PR lấy từ lịch sử Git của nhánh `ltcsdl`. Mỗi người soát dòng của mình; tỉ lệ do cả nhóm thống nhất, tổng 100%.

| Thành viên           | Phần việc đảm nhận                                                                                                                                       | Endpoint | Bảng   | Hàm, trigger, view                        | PR môn này    | Tỉ lệ  |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------ | ----------------------------------------- | ------------- | ------ |
| Trần Văn Hoàng       | API xác thực và người dùng; quy ước JSON, phân quyền, mã lỗi; ghép backend                                                                               | 7        | 2      | Hàm tiện ích `bo_dau`, `dat_cap_nhat_luc` | #43, #46      | [điền] |
| Huỳnh Hoàn Phúc      | API bến xe; dữ liệu mẫu danh mục, README, đóng gói nộp                                                                                                   | 5        | 7      | 1 trigger                                 | #41           | [điền] |
| Nguyễn Ngọc Trúc Đào | API chuyến và báo cáo                                                                                                                                    | 8        | 2      | 2 view                                    | #42, #49      | [điền] |
| Nguyễn Phú Thịnh     | API đặt chỗ                                                                                                                                              | 5        | 4      | 2 hàm, 1 trigger                          | #44           | [điền] |
| Trần Quang Sơn       | Sơ đồ ER/EER, lược đồ quan hệ, chuẩn hóa, từ điển dữ liệu; frontend 4 màn hình; chạy và tổng hợp 50 ca kiểm thử API; cài thử trên máy sạch; ghép báo cáo | 0        | 0      | 0                                         | #47, #48, #50 | [điền] |
| **Tổng**             |                                                                                                                                                          | **25**   | **15** |                                           |               | 100%   |

Cột Bảng chỉ tính 15 bảng trình bày trong báo cáo. Các bảng được thiết kế từ đồ án môn Web và dùng lại ở môn này.

# Mục 12. Kết luận

> Bản nháp ngày 15/12/2026, do Sơn soạn, cả nhóm góp ý.

## 12.1. Kết quả đạt được

- CSDL PostgreSQL có 15 bảng nghiệp vụ, 2 hàm, 2 trigger nghiệp vụ và 2 view báo cáo, tạo được từ đầu bằng các file trong `database/`.
- 25 API REST, gồm 2 API xác thực, 20 API cho 4 thực thể và 3 báo cáo thống kê; 50/50 ca kiểm thử đạt.
- Frontend riêng 4 màn hình, chỉ lấy dữ liệu qua API.
- Các tình huống nhiều người thao tác cùng lúc được chặn ngay trong CSDL: hai người không giữ được cùng một ghế, một xe không chạy hai chuyến chồng giờ, một đặt chỗ chỉ có một lần thanh toán thành công.

## 12.2. Hạn chế

- Ba bảng `xe`, `dat_cho`, `ve` được cài đặt ở dạng phi chuẩn hóa có chủ đích, lý do ở mục 4.4.
- CSDL chưa tự chặn hai trường hợp dữ liệu lệch, hiện do ứng dụng kiểm tra: điểm đón, trả không thuộc chuyến đang đặt; tỉnh của điểm khác tỉnh của bến khi ghi thẳng vào `diem_don_tra`.
- Chỉ mục trên `bo_dau(ten)` của bến xe không giúp được tìm kiếm chứa từ khóa ở giữa tên.
- 23 API nghiệp vụ chỉ dành cho quản trị; khách hàng và nhân viên vẫn dùng website.
- Frontend mới có màn hình cho bến xe và báo cáo, chưa có nút xóa và chưa quản lý người dùng, chuyến, đặt chỗ.
- Thanh toán là giả lập; tiền hoàn chỉ được ghi nhận, chưa chuyển khoản thật.

## 12.3. Hướng phát triển

- Thêm khóa ngoại kép (chuyen_id, diem_id) cho điểm đón, trả của `dat_cho` và trigger kiểm tra tỉnh trên `diem_don_tra`.
- Dùng chỉ mục GIN với extension `pg_trgm` cho tìm kiếm tên bến.
- Mở API cho khách hàng và nhân viên để làm ứng dụng di động, soát vé bằng điện thoại.
- Bổ sung màn hình còn thiếu cho frontend và nối cổng thanh toán thật.

## 12.4. Tài liệu tham khảo

[Cả nhóm điền, chỉ ghi tài liệu thật sự đã dùng: bài giảng, tài liệu PostgreSQL, Express, Zod, Postman...]

## 12.5. Khai báo công cụ hỗ trợ

| Thành viên           | Công cụ     | Dùng cho việc gì                                                                                                                        | Phần tự viết, tự kiểm tra                                           |
| -------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Trần Văn Hoàng       | [điền]      | [điền]                                                                                                                                  | [điền]                                                              |
| Huỳnh Hoàn Phúc      | Claude      | Hỗ trợ viết mã và tài liệu phần bến xe: 5 API, trigger đồng bộ tỉnh, bộ Postman, mục 6, README                                          | Tự chạy thử, kiểm tra kết quả và giải thích được mã [Phúc xác nhận] |
| Nguyễn Ngọc Trúc Đào | [điền]      | [điền]                                                                                                                                  | [điền]                                                              |
| Nguyễn Phú Thịnh     | [điền]      | [điền]                                                                                                                                  | [điền]                                                              |
| Trần Quang Sơn       | Claude Code | Viết mã frontend; vẽ sơ đồ ER và sơ đồ kiến trúc; tạo từ điển dữ liệu; soạn nháp báo cáo mục 1–5, 7–12; chạy và tổng hợp các bộ Postman | [điền]                                                              |
