# API quản trị người dùng

Cả năm API dùng cookie quản trị. POST, PUT và DELETE gửi thêm `X-CSRF-Token` lấy sau khi đăng nhập. Xem [luồng xác thực REST](xac-thuc.md).

| Phương thức | Đường dẫn                      | Đầu vào                                                                                                                                           | Thành công                                |
| ----------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| GET         | `/api/quan-tri/nguoi-dung`     | `q` theo tên không dấu hoặc email, `vaiTro`, `trangThai`, `sapXep` (`moi-nhat` mặc định hoặc `cu-nhat`), `trang` (1), `moiTrang` (20, tối đa 100) | 200, danh sách và phân trang              |
| GET         | `/api/quan-tri/nguoi-dung/:id` | ID nguyên dương, tối đa 2147483647                                                                                                                | 200, hồ sơ                                |
| POST        | `/api/quan-tri/nguoi-dung`     | `hoTen`, `email`, `soDienThoai`, `benXeId`                                                                                                        | 201, hồ sơ nhân viên và header `Location` |
| PUT         | `/api/quan-tri/nguoi-dung/:id` | `vaiTro`, `trangThai`, `benXeId` (bắt buộc với nhân viên)                                                                                         | 200, hồ sơ đã cập nhật                    |
| DELETE      | `/api/quan-tri/nguoi-dung/:id` | ID tài khoản chưa có dữ liệu lịch sử tham chiếu                                                                                                   | 204, body rỗng                            |

`vaiTro` nhận `khach_hang`, `nhan_vien` hoặc `quan_tri`. `trangThai` nhận `hoat_dong` hoặc `khoa`. Tài khoản khách và quản trị có `benXeId: null`. Trang vượt quá tổng số trang trả về trang cuối.

Ví dụ phản hồi danh sách với dữ liệu giả. Ba API trả hồ sơ dùng cùng cấu trúc đối tượng trong `duLieu`.

```json
{
  "duLieu": [
    {
      "id": 42,
      "hoTen": "Nhân viên Demo",
      "email": "nhanvien-demo@datvexe.test",
      "soDienThoai": "0900000000",
      "vaiTro": "nhan_vien",
      "benXeId": 1,
      "trangThai": "hoat_dong",
      "daXacThucEmail": false
    }
  ],
  "phanTrang": { "trang": 1, "moiTrang": 20, "tong": 1, "tongTrang": 1 }
}
```

Mời nhân viên lưu tài khoản và mã đặt mật khẩu trong cùng giao dịch, rồi gửi thư. Nếu gửi thư thất bại, tài khoản đã được lưu và nhân viên có thể dùng chức năng Quên mật khẩu.

Lỗi trả về `{ loi: { ma, thongBao, truong? } }`. Dữ liệu sai trả 400, bến không tồn tại trả `400 BEN_XE_KHONG_HOP_LE`. Phiên thiếu hoặc sai quyền trả 401 hoặc 403. ID không tồn tại trả 404. Email trùng trả `409 EMAIL_DA_DUNG`. Tự cập nhật quyền hoặc trạng thái trả `403 KHONG_THE_TU_SUA`, tự xóa trả `403 KHONG_THE_TU_XOA`. Tài khoản còn đặt chỗ hoặc lịch sử soát vé tham chiếu trả `409 DANG_DUOC_DUNG`.

Import [bộ Postman 7 API](nguoi-dung.postman_collection.json) và chạy theo thứ tự trên CSDL demo đã seed. Điền `baseUrl`, `adminPassword`, `benXeId` và `khachPassword` nếu tài khoản khách có mật khẩu khác. Bật Cookie Jar. Bộ này có 14 ca chính và 10 bước chuẩn bị, đối chiếu hoặc kiểm tra bảo mật. Dùng Mailpit để xem thư mời thử.
