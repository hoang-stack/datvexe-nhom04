# Xác thực REST

Dùng chung tài khoản và cookie phiên `datvexe.sid` (HttpOnly) với Web. Frontend phục vụ cùng origin với backend. Các thao tác POST gửi `X-CSRF-Token` của phiên hiện tại. Token và phản hồi đăng nhập dùng `Cache-Control: no-store`.

| Đường dẫn                      | Đầu vào                                    | Thành công                                                                                                  |
| ------------------------------ | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `GET /api/xac-thuc/csrf`       | Không cần đăng nhập                        | `200`, `{"duLieu":{"csrfToken":"…"}}`                                                                       |
| `POST /api/xac-thuc/dang-nhap` | JSON có `email`, `matKhau` và header CSRF  | `200`, cookie phiên mới và `{"duLieu":{"id":1,"hoTen":"Quản trị viên","vaiTro":"quan_tri","benXeId":null}}` |
| `POST /api/xac-thuc/dang-xuat` | Phiên đã đăng nhập, header CSRF, body rỗng | `204` body rỗng, hủy phiên đã đăng nhập                                                                     |

Luồng frontend:

1. Gọi GET CSRF và giữ cookie tự động qua các lần gọi cùng origin.
2. Gửi POST đăng nhập với token vừa lấy. Tài khoản quản trị, nhân viên và khách hàng đều có thể đăng nhập. Các API quản trị chỉ cho phép vai trò `quan_tri`.
3. Gọi lại GET CSRF lấy token cho phiên vừa đăng nhập trước thao tác ghi tiếp theo (gồm đăng xuất).
4. Sau đăng xuất, gọi GET CSRF lại nếu cần đăng nhập lần nữa.

Lỗi có dạng `{"loi":{"ma":"…","thongBao":"…"}}`. Kiểm tra body sai có thêm `loi.truong`.

| HTTP | Mã                                          | Khi nào                                                                                       |
| ---- | ------------------------------------------- | --------------------------------------------------------------------------------------------- |
| 400  | `JSON_KHONG_HOP_LE`, `DU_LIEU_KHONG_HOP_LE` | JSON sai cú pháp hoặc trường thiếu/sai kiểu                                                   |
| 401  | `SAI_THONG_TIN_DANG_NHAP`                   | Email hoặc mật khẩu sai                                                                       |
| 401  | `CHUA_DANG_NHAP`                            | Đăng xuất từ phiên khách, có token hợp lệ                                                     |
| 403  | `CSRF`                                      | Thiếu token hoặc token thuộc phiên cũ                                                         |
| 403  | `TAI_KHOAN_BI_KHOA`, `EMAIL_CHUA_XAC_THUC`  | Đúng mật khẩu nhưng tài khoản đang bị khóa hoặc email chưa xác thực                           |
| 429  | `TAI_KHOAN_TAM_KHOA`, `QUA_NHIEU_YEU_CAU`   | Khóa tạm theo tài khoản hoặc vượt 10 lượt đăng nhập trong 15 phút theo IP, dùng chung với Web |

Import [bộ Postman](xac-thuc.postman_collection.json). Đặt `baseUrl`, `emailQuanTri` và mật khẩu tài khoản mẫu vào `matKhauMau`, rồi chạy 12 request theo thứ tự với Cookie Jar bật. Bộ ca dùng backend chạy ở chế độ development và CSDL đã seed. Hai API đăng nhập và đăng xuất được tính vào 25 API nghiệp vụ. Route CSRF hỗ trợ khởi tạo phiên.
