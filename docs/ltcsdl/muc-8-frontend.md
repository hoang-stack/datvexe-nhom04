# Mục 8. Frontend

> Bản nháp ngày 15/12/2026, do Sơn soạn.

Frontend nằm ở thư mục `frontend/`, viết bằng HTML và JavaScript thuần. Nó không truy cập CSDL và không dùng mã của website, mọi dữ liệu lấy qua API.

## 8.1. Màn hình và API đã gọi

| Màn hình         | Đường dẫn                                | API đã gọi (số thứ tự ở mục 7.3)                                                                    |
| ---------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Đăng nhập        | `/dang-nhap.html`                        | `POST /api/xac-thuc/dang-nhap` (1)                                                                  |
| Danh sách bến xe | `/ben-xe.html`                           | `GET /api/v1/ben-xe` (8)                                                                            |
| Thêm, sửa bến xe | `/ben-xe-form.html`, sửa thì thêm `?id=` | `GET /api/v1/ben-xe/:id` (9), `POST /api/v1/ben-xe` (10), `PUT /api/v1/ben-xe/:id` (11)             |
| Báo cáo          | `/bao-cao.html`                          | `GET /api/v1/bao-cao/doanh-thu-theo-tuyen` (18), `ve-ban-theo-ngay` (19), `lap-day-theo-tuyen` (20) |

Nút đăng xuất có ở mọi màn hình sau khi đăng nhập, gọi `POST /api/xac-thuc/dang-xuat` (2). Trước mỗi yêu cầu ghi, frontend lấy mã CSRF từ `GET /api/xac-thuc/csrf`.

## 8.2. Ảnh chụp

Ảnh chụp trên dữ liệu mẫu.

![Đăng nhập, báo lỗi khi sai mật khẩu](anh/1-dang-nhap.png)

![Danh sách bến xe](anh/2-danh-sach.png)

![Thêm bến xe, báo lỗi dưới từng ô](anh/3a-them-loi.png)

![Sửa bến xe](anh/3b-sua.png)

![Báo cáo](anh/4-bao-cao.png)

## 8.3. Hiển thị lỗi

| Tình huống                                           | Cách hiển thị                                                             |
| ---------------------------------------------------- | ------------------------------------------------------------------------- |
| Dữ liệu sai, API trả 400 kèm `truong`                | Ô sai viền đỏ, thông báo nằm ngay dưới ô, con trỏ nhảy về ô sai đầu tiên  |
| Lỗi chung, ví dụ 401 sai mật khẩu, 409 trùng tên bến | Khung thông báo đỏ ở đầu trang, dùng câu tiếng Việt từ API                |
| Chưa đăng nhập hoặc phiên hết hạn (401)              | Chuyển về màn hình đăng nhập, đăng nhập xong quay lại đúng trang đang xem |
| Khách hàng hoặc nhân viên đăng nhập                  | Báo tài khoản không có quyền quản trị và đăng xuất ngay                   |
| Backend không chạy                                   | Máy chủ frontend trả 502, giao diện báo không kết nối được máy chủ API    |

## Chạy thử

Đã kiểm tra trên dữ liệu mẫu việc đăng nhập, tìm bến, hiển thị lỗi biểu mẫu, thêm/sửa bến, tải báo cáo và đăng xuất. [Video demo](demo-nhom04.mp4)
