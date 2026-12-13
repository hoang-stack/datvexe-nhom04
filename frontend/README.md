# Frontend gọi API (môn Lập trình CSDL)

Bốn màn hình quản trị viết bằng HTML và JavaScript thuần. Mọi dữ liệu lấy qua API REST của backend, không dùng mã nguồn hay CSDL của website.

## Chạy

Cần Node.js 22 trở lên, không phải cài thêm thư viện.

1. Chạy backend trước: `docker compose up --build`, chờ http://localhost:3000 mở được.
2. Ở thư mục gốc của repo, chạy `node frontend/may-chu.js`.
3. Mở http://localhost:4000 và đăng nhập bằng tài khoản quản trị mẫu (xem `README.md` ở gốc repo).

Khách hàng và nhân viên đăng nhập sẽ bị từ chối, vì các API ở đây chỉ dành cho quản trị.

## Màn hình và API

| Màn hình         | Đường dẫn                                | API                                                                                                                          |
| ---------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Đăng nhập        | `/dang-nhap.html`                        | `GET /api/xac-thuc/csrf`, `POST /api/xac-thuc/dang-nhap`, `POST /api/xac-thuc/dang-xuat`                                     |
| Danh sách bến xe | `/ben-xe.html`                           | `GET /api/v1/ben-xe`                                                                                                         |
| Thêm, sửa bến xe | `/ben-xe-form.html`, sửa thì thêm `?id=` | `GET /api/v1/ben-xe/:id`, `POST /api/v1/ben-xe`, `PUT /api/v1/ben-xe/:id`                                                    |
| Báo cáo          | `/bao-cao.html`                          | `GET /api/v1/bao-cao/doanh-thu-theo-tuyen`, `GET /api/v1/bao-cao/ve-ban-theo-ngay`, `GET /api/v1/bao-cao/lap-day-theo-tuyen` |

## Vì sao có máy chủ riêng

Backend đăng nhập bằng cookie phiên và không bật CORS, nên trình duyệt phải thấy giao diện và API ở cùng một địa chỉ (xem `docs/ltcsdl/xac-thuc.md`). `may-chu.js` phục vụ các file trong `public/` và chuyển tiếp `/api/*`, `/vendor/*` (Bootstrap, Chart.js) sang backend.

| Biến môi trường | Mặc định                | Ý nghĩa                                            |
| --------------- | ----------------------- | -------------------------------------------------- |
| `BACKEND_URL`   | `http://localhost:3000` | Địa chỉ backend                                    |
| `FRONTEND_PORT` | `4000`                  | Cổng của frontend                                  |
| `FRONTEND_HOST` | `127.0.0.1`             | Địa chỉ lắng nghe; trong Docker phải đặt `0.0.0.0` |

Muốn chạy chung bằng Docker Compose, thêm dịch vụ sau vào `docker-compose.yml` (đã chạy thử với ảnh hiện tại của app):

```yaml
frontend:
  build: .
  command: node frontend/may-chu.js
  environment:
    BACKEND_URL: http://app:3000
    FRONTEND_HOST: 0.0.0.0
  ports:
    - '4000:4000'
  depends_on:
    - app
```

## Cần biết khi chạy thử

- Cookie không phân biệt cổng, nên website (cổng 3000) và frontend (cổng 4000) dùng chung phiên đăng nhập trên cùng trình duyệt. Đăng xuất ở bên này thì bên kia cũng đăng xuất.
- Backend giới hạn 10 lần đăng nhập trong 15 phút theo địa chỉ IP. Mọi người dùng qua frontend có chung một địa chỉ IP nên dùng chung giới hạn này. Bị chặn thì chạy `docker compose restart app`.
- Sai mật khẩu 5 lần thì tài khoản bị khóa 15 phút.
