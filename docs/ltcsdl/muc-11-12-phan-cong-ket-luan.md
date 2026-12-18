# Mục 11. Phân công và đóng góp

> Cập nhật ngày 17/12/2026, do Sơn soạn. Số endpoint, bảng, thủ tục và PR lấy từ lịch sử Git của nhánh `ltcsdl`. Tỷ lệ tự đánh giá chia đều cho năm thành viên, tổng 100%.

| Thành viên           | Phần việc đảm nhận                                                                                                                                       | Endpoint | Bảng   | Hàm, trigger, view                        | PR môn này    | Tỉ lệ  |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------ | ----------------------------------------- | ------------- | ------ |
| Trần Văn Hoàng       | API xác thực và người dùng; quy ước JSON, phân quyền, mã lỗi; ghép backend, kiểm thử hồi quy và đóng gói bản cuối                                                                               | 7        | 2      | Hàm tiện ích `bo_dau`, `dat_cap_nhat_luc` | #43           | 20%    |
| Huỳnh Hoàn Phúc      | API bến xe; dữ liệu mẫu danh mục, README; trigger đồng bộ tỉnh và mục 6.2.2, 6.4.2; nộp bài                                                                                                   | 5        | 7      | 1 trigger                                 | #41, #51      | 20%    |
| Nguyễn Ngọc Trúc Đào | API chuyến và báo cáo                                                                                                                                    | 8        | 2      | 2 view                                    | #42, #49, #53 | 20%    |
| Nguyễn Phú Thịnh     | API đặt chỗ                                                                                                                                              | 5        | 4      | 2 hàm, 1 trigger                          | #44           | 20%    |
| Trần Quang Sơn       | Sơ đồ ER/EER, lược đồ quan hệ, chuẩn hóa, từ điển dữ liệu; frontend 4 màn hình; chạy và tổng hợp 50 ca kiểm thử API; cài thử trên máy sạch; ghép báo cáo | 0        | 0      | 0                                         | #47, #48, #50, #52 | 20%    |
| **Tổng**             |                                                                                                                                                          | **25**   | **15** |                                           |               | 100%   |

Cột Bảng chỉ tính 15 bảng trình bày trong báo cáo. Các bảng được thiết kế từ đồ án môn Web và dùng lại ở môn này.

# Mục 12. Kết luận

> Cập nhật ngày 17/12/2026 theo góp ý của nhóm.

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

- Đặc tả yêu cầu đồ án môn Lập trình CSDL, mục 3.1–3.2.
- Migration, dữ liệu mẫu, mã backend và collection Postman trong gói bàn giao. [Kịch bản CSDL](../../database/README.md) · [Danh mục API](muc-7-backend-api.md) · [Kiểm thử](khung-bao-cao.md)

## 12.5. Khai báo công cụ hỗ trợ

| Thành viên           | Công cụ     | Dùng cho việc gì | Phần tự thực hiện hoặc kết quả kiểm thử đã ghi nhận |
| -------------------- | ----------- | ---------------- | --------------------------------------------------- |
| Trần Văn Hoàng       | Codex       | Hỗ trợ rà DDL, triển khai API quản trị người dùng, lấy ví dụ phản hồi đặt chỗ và kiểm tra bản bàn giao. Rà PR tài liệu, sửa và chạy lại ví dụ mục 6.2.1, kiểm tra gói nộp. | [PR #43](https://github.com/hoang-stack/datvexe-nhom04/pull/43) ghi nhận đối chiếu bản tích hợp và chạy bộ 7 API xác thực, người dùng bằng Newman, đạt 24/24 yêu cầu. |
| Huỳnh Hoàn Phúc      | Claude      | Hỗ trợ viết mã và tài liệu phần bến xe: 5 API, trigger đồng bộ tỉnh, bộ Postman, mục 6, README. | Tự chạy thử, kiểm tra kết quả và giải thích mã. |
| Nguyễn Ngọc Trúc Đào | Antigravity (Gemini theo PR #42, #53) | Hỗ trợ API chuyến và báo cáo, truy vấn, kiểm thử, bộ Postman, ví dụ SQL và tài liệu mục 6. | Tự rà yêu cầu, chuẩn bị môi trường Docker và kiểm tra đầu ra, đối chiếu khoảng ngày có dữ liệu của hai view báo cáo. [PR #42](https://github.com/hoang-stack/datvexe-nhom04/pull/42), [PR #53](https://github.com/hoang-stack/datvexe-nhom04/pull/53). |
| Nguyễn Phú Thịnh     | Codex       | Rà lược đồ, hỗ trợ triển khai, viết kiểm thử, soạn Postman, tài liệu và PR. | [PR #44](https://github.com/hoang-stack/datvexe-nhom04/pull/44) ghi nhận kiểm tra hai hàm SQL, trigger lịch sử, rollback và bộ 10 ca API đặt chỗ với Newman. |
| Trần Quang Sơn       | Claude Code | Hỗ trợ frontend, sơ đồ ER/EER và sơ đồ kiến trúc, từ điển dữ liệu, báo cáo mục 1–5 và 7–12, ví dụ chạy mục 6.1, 6.2.1, 6.4.1 và tổng hợp Postman. | [PR #50](https://github.com/hoang-stack/datvexe-nhom04/pull/50) ghi nhận chạy 5 bộ Postman trên CSDL mới, đạt 50/50 ca nghiệp vụ. [PR #55](https://github.com/hoang-stack/datvexe-nhom04/pull/55) đối chiếu dữ liệu mẫu với lược đồ 3NF đề xuất. |

Tên công cụ của Đào và Thịnh theo xác nhận cập nhật của nhóm ngày 18/12/2026. PR #44 ghi ChatGPT trong khai báo ban đầu của Thịnh. Các kết quả trích từ PR là bằng chứng kiểm thử trong bàn giao. Phần tự thực hiện được ghi riêng khi thành viên có khai báo cụ thể.
