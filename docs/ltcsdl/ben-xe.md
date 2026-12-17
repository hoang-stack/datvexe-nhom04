# API bến xe (Phúc), đồ án môn Cơ sở dữ liệu

5 API REST cho bảng `ben_xe`, dùng lại CSDL và quy tắc của trang Q02 trên web. Bàn giao gồm:

| Thành phần           | File                                                                                |
| -------------------- | ----------------------------------------------------------------------------------- |
| Mã nguồn API         | `backend/modules/danh-muc/api-ben-xe.js` (câu SQL ở `backend/modules/danh-muc/truy-van.js`) |
| Trigger đồng bộ tỉnh | `database/migrations/110_danh-muc_dong-bo-tinh-diem.sql`                            |
| Bộ Postman 10 ca     | `docs/ltcsdl/ben-xe.postman_collection.json`                                        |
| Test tự động         | `tests/api-ben-xe.test.js` (chạy cùng `npm test`)                                   |
| Dữ liệu mẫu          | `database/seeds/100_danh-muc_du-lieu-mau.sql` (dữ liệu giả)                         |

## 1. Danh sách API

| Mã   | Phương thức, đường dẫn      | Việc                                                               | Ai gọi được | Mã trạng thái                |
| ---- | --------------------------- | ------------------------------------------------------------------ | ----------- | ---------------------------- |
| BX-1 | `GET /api/v1/ben-xe`        | Danh sách, tìm, lọc, sắp xếp, phân trang                           | Quản trị    | 200, 400, 401, 403           |
| BX-2 | `GET /api/v1/ben-xe/:id`    | Chi tiết bến, số tuyến đi và đến, điểm đón/trả tại bến             | Quản trị    | 200, 400, 401, 403, 404      |
| BX-3 | `POST /api/v1/ben-xe`       | Thêm bến, tạo kèm một điểm đón/trả tại bến trong **một giao dịch** | Quản trị    | 201, 400, 401, 403, 409      |
| BX-4 | `PUT /api/v1/ben-xe/:id`    | Sửa bến; trigger tự đổi tỉnh của điểm đón/trả tại bến              | Quản trị    | 200, 400, 401, 403, 404, 409 |
| BX-5 | `DELETE /api/v1/ben-xe/:id` | Xóa bến cùng điểm đón/trả tại bến (một giao dịch)                  | Quản trị    | 204, 401, 403, 404, 409      |

Cả 5 API chỉ dành cho quản trị: chưa đăng nhập trả 401, tài khoản khách hoặc nhân viên trả 403.

`:id` là số nguyên từ 1 đến 2147483647 (miền `integer` của PostgreSQL). Ngoài khoảng này, hoặc không phải số, thì trả 400 ngay, không gửi xuống CSDL.

### Tham số của BX-1

| Tham số     | Kiểu                    | Mặc định | Ghi chú                                                                                                                      |
| ----------- | ----------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `q`         | chuỗi, tối đa 100 ký tự |          | Tìm theo tên, **không dấu** ("mien dong" ra "Miền Đông"), nhờ hàm `bo_dau()` và chỉ mục `ben_xe_ten_bo_dau_idx`              |
| `tinhThanh` | chuỗi, tối đa 60 ký tự  |          | Đúng tên tỉnh, ví dụ `Hà Nội`                                                                                                |
| `sapXep`    | `tinh` hoặc `ten`       | `tinh`   | `tinh`: theo tỉnh rồi tên; `ten`: theo tên rồi tỉnh                                                                          |
| `trang`     | số nguyên từ 1          | 1        | Lớn hơn `tongTrang` thì trả **trang cuối** (quy ước chung, helper `phanTrang`); `phanTrang.trang` cho biết trang thật đã trả |
| `moiTrang`  | số nguyên 1–100         | 20       |                                                                                                                              |

### Thân yêu cầu của BX-3 và BX-4 (JSON)

| Trường        | Bắt buộc | Ràng buộc                                                                               |
| ------------- | -------- | --------------------------------------------------------------------------------------- |
| `ten`         | Có       | 2–100 ký tự; **không trùng tên với bến khác trong cùng tỉnh** (`ben_xe_ten_tinh_key`)   |
| `tinhThanh`   | Có       | 2–60 ký tự                                                                              |
| `diaChi`      | Có       | 5–200 ký tự                                                                             |
| `soDienThoai` | Không    | 10 số, bắt đầu bằng 0 (`ben_xe_so_dien_thoai_check`); bỏ trống hoặc `null` thì lưu NULL |

PUT thay **toàn bộ** thông tin bến, nên phải gửi đủ các trường bắt buộc.

## 2. Định dạng phản hồi

Thành công:

```json
GET /api/v1/ben-xe?tinhThanh=Hà Nội&sapXep=ten&moiTrang=1   → 200
{
  "duLieu": [
    { "id": 8, "ten": "Bến xe Giáp Bát", "tinhThanh": "Hà Nội",
      "diaChi": "Đường Giải Phóng, quận Hoàng Mai", "soDienThoai": "0240000001",
      "capNhatLuc": "2026-11-21T03:17:13.806Z", "soDiem": 1, "soTuyen": 1 }
  ],
  "phanTrang": { "trang": 1, "moiTrang": 1, "tong": 2, "tongTrang": 2 }
}
```

```json
GET /api/v1/ben-xe/1   → 200
{
  "duLieu": {
    "id": 1, "ten": "Bến xe Miền Đông mới", "tinhThanh": "TP. Hồ Chí Minh",
    "diaChi": "Quốc lộ 1A, TP. Thủ Đức", "soDienThoai": "0280000001",
    "capNhatLuc": "2026-11-21T03:17:13.806Z", "soTuyenDi": 3, "soTuyenDen": 1,
    "diemDonTra": [
      { "id": 1, "ten": "Bến xe Miền Đông mới", "diaChi": "Quốc lộ 1A, TP. Thủ Đức",
        "tinhThanh": "TP. Hồ Chí Minh", "loai": "ca_hai" }
    ]
  }
}
```

- POST trả **201**, header `Location: /api/v1/ben-xe/<id>` và bến vừa tạo, cùng dạng với chi tiết.
- PUT trả **200** và bến sau khi sửa.
- DELETE trả **204**, không có nội dung.

Lỗi luôn có dạng `{ "loi": { "ma", "thongBao", "truong"? } }`. `truong` chỉ có khi dữ liệu gửi lên sai, chỉ rõ từng ô:

```json
GET /api/v1/ben-xe?trang=0&sapXep=gia   → 400
{ "loi": { "ma": "DU_LIEU_KHONG_HOP_LE", "thongBao": "sapXep chỉ nhận tinh hoặc ten",
  "truong": { "sapXep": "sapXep chỉ nhận tinh hoặc ten", "trang": "trang phải là số nguyên từ 1" } } }
```

| HTTP | `ma`                   | Khi nào                                                                                                                    |
| ---- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 400  | `DU_LIEU_KHONG_HOP_LE` | Tham số, id hoặc thân yêu cầu sai kiểu, sai độ dài; id vượt 2147483647                                                     |
| 400  | `JSON_KHONG_HOP_LE`    | Thân yêu cầu không phải JSON hợp lệ                                                                                        |
| 401  | `CHUA_DANG_NHAP`       | Gọi bất kỳ API nào khi chưa đăng nhập                                                                                      |
| 403  | `KHONG_CO_QUYEN`       | Đăng nhập nhưng không phải quản trị (khách, nhân viên)                                                                     |
| 403  | `CSRF`                 | POST, PUT, DELETE thiếu hoặc sai header `x-csrf-token`                                                                     |
| 404  | `KHONG_TIM_THAY`       | Không có bến với id này                                                                                                    |
| 409  | `DU_LIEU_TRUNG`        | Trùng tên bến trong cùng tỉnh                                                                                              |
| 409  | `DANG_DUOC_DUNG`       | Xóa bến còn là bến đi hoặc bến đến của tuyến, điểm của bến còn nằm trong tuyến hay chuyến, hoặc bến còn nhân viên được gán |

Lỗi 409 sinh **từ chính CSDL**: ràng buộc `UNIQUE` và khóa ngoại báo lỗi, server đổi tên ràng buộc thành thông báo tiếng Việt (`backend/lib/loi-csdl.js`). Vì vậy không gọi được API nào làm hỏng dữ liệu, kể cả khi hai người thao tác cùng lúc.

## 3. Đăng nhập và CSRF

API dùng chung phiên đăng nhập (cookie `datvexe.sid`) và chống CSRF với web. Đây là cách tạm thời cho đến khi Hoàng chốt API đăng nhập của nhóm.

1. `GET /dang-nhap` lấy token trong thẻ `<meta name="csrf-token" content="...">`.
2. `POST /dang-nhap` dạng form: `email`, `matKhau`, `_csrf`. Đúng thì trả 302 về `/quan-tri`.
3. Phiên đổi sau khi đăng nhập, nên `GET /quan-tri` lấy **token mới**.
4. Mọi POST, PUT, DELETE gửi header `x-csrf-token: <token>` kèm cookie phiên.

Bộ Postman làm sẵn 3 bước này (thư mục **0. Chuẩn bị**).

## 4. Chạy bộ Postman

1. Chạy web: `docker compose up --build`, hoặc `npm run dev` (xem README).
2. Postman → **Import** → chọn `docs/ltcsdl/ben-xe.postman_collection.json`.
3. Nếu web không chạy ở cổng 3000, sửa biến `baseUrl` của collection.
4. Bấm vào collection → **Run** → giữ đúng thứ tự → **Run**. Các ca sau dùng id mà ca trước lưu lại.

Bộ test tự dọn dữ liệu: BX05 thêm một bến tên có thời điểm chạy, BX10 xóa đúng bến đó, nên chạy lại bao nhiêu lần cũng được.

| Ca          | Yêu cầu                                      | Kết quả mong đợi                                         | Kiểm tra điều gì                       |
| ----------- | -------------------------------------------- | -------------------------------------------------------- | -------------------------------------- |
| BX01        | `GET /api/v1/ben-xe?q=mien dong&sapXep=ten`  | 200, đúng 1 bến "Bến xe Miền Đông mới"                   | Tìm không dấu, phân trang              |
| BX02        | `GET /api/v1/ben-xe?trang=abc`               | 400, `truong.trang`                                      | Kiểm tra tham số                       |
| BX03        | `GET /api/v1/ben-xe/{id Miền Đông}`          | 200, `soTuyenDi` > 0, có `diemDonTra`                    | Đếm tuyến bằng truy vấn con            |
| BX04        | `GET /api/v1/ben-xe/999999`                  | 404 `KHONG_TIM_THAY`                                     |                                        |
| BX05        | `POST /api/v1/ben-xe` (bến mới ở Bình Dương) | 201, có `Location`, 1 điểm đón/trả cùng tỉnh             | Giao dịch ghi hai bảng                 |
| BX06        | Gửi lại đúng BX05                            | 409 `DU_LIEU_TRUNG`, "Tỉnh/thành này đã có bến cùng tên" | Ràng buộc `ben_xe_ten_tinh_key`        |
| BX07        | `PUT` bến vừa thêm, đổi tỉnh sang Đồng Nai   | 200, **cả bến lẫn điểm đón/trả** thành Đồng Nai          | Trigger `ben_xe_dong_bo_tinh_diem`     |
| BX08        | `PUT` với địa chỉ "QL1", điện thoại "12345"  | 400, `truong.diaChi`, `truong.soDienThoai`               | Kiểm tra dữ liệu                       |
| BX09        | `DELETE` bến Miền Đông mới                   | 409 `DANG_DUOC_DUNG`, bến vẫn còn                        | Khóa ngoại `tuyen_diem_dung_diem_fkey` |
| BX10        | `DELETE` bến vừa thêm                        | 204                                                      | Giao dịch xóa hai bảng                 |
| BX11 (thêm) | `POST` không gửi `x-csrf-token`              | 403 `CSRF`                                               | Chống CSRF                             |

Kết quả chạy ngày 11/12/2026 trên nhánh `ltcsdl`: **14/14 bước đạt** (3 bước chuẩn bị, BX01–BX10 và BX11).

## 5. Phần CSDL dùng để viết báo cáo

**Trigger đồng bộ tỉnh** (`110_danh-muc_dong-bo-tinh-diem.sql`), dùng cho mục lập trình phía CSDL:

- Cột `diem_don_tra.tinh_thanh` phụ thuộc bắc cầu qua `ben_xe_id` với các điểm thuộc một bến.
- Cột này được giữ vì điểm dọc đường (không thuộc bến) vẫn cần tỉnh, và ràng buộc trùng tên điểm trong tỉnh cần tỉnh nằm trên cùng bảng.
- Trước đây sửa tỉnh của bến thì tỉnh của điểm tại bến không đổi theo. Đây là **dị thường cập nhật**.
- Trigger `AFTER UPDATE OF tinh_thanh ON ben_xe` cập nhật tỉnh các điểm thuộc bến trong **cùng giao dịch**, chỉ chạy khi tỉnh thật sự đổi (`WHEN OLD.tinh_thanh IS DISTINCT FROM NEW.tinh_thanh`). Ca BX07 chứng minh trigger hoạt động.
- Migration còn có **bước đồng bộ một lần**: chạy trên CSDL web cũ thì sửa luôn các điểm tại bến đã lệch tỉnh từ trước (trigger chỉ bắt các lần đổi tỉnh về sau). Đã thử trên CSDL có 1 điểm lệch: sau migration còn 0.

**Giao dịch:**

- BX-3 ghi `ben_xe` rồi `diem_don_tra`.
- BX-5 xóa `diem_don_tra` rồi `ben_xe`.

Cả hai chạy trong `db.giaoDich`: một bước lỗi thì cả giao dịch hủy. Ví dụ ở BX09: BX-5 xóa điểm của bến trước, mà điểm này đang nằm trong điểm dừng của tuyến, nên khóa ngoại `tuyen_diem_dung_diem_fkey` báo lỗi ngay ở bước đầu (chưa tới `tuyen_ben_di_fkey` của bảng `tuyen`). Cả giao dịch hủy, bến và điểm của bến vẫn còn.

**Chỉ mục được dùng:**

- `ben_xe_ten_tinh_key` (UNIQUE, chặn trùng tên trong tỉnh).
- `ben_xe_ten_bo_dau_idx` (tìm không dấu).
- `diem_don_tra_ben_xe_idx` (lấy điểm của bến).
- `tuyen_ben_di_idx`, `tuyen_ben_den_idx` (đếm tuyến, kiểm tra trước khi xóa).

**Dữ liệu mẫu** (`100_danh-muc_du-lieu-mau.sql`, dữ liệu giả): 9 bến ở 7 tỉnh, 14 điểm đón/trả (9 điểm tại bến, 5 điểm dọc đường), 6 tuyến. 8/9 bến đang có tuyến; riêng Bến xe Mỹ Đình chưa có tuyến nào. Muốn thử xóa thành công thì nên thêm bến mới rồi xóa (như BX05 → BX10), để không làm mất dữ liệu mẫu.

## 6. Test tự động

```bash
npm test
```

`tests/api-ben-xe.test.js` có 9 nhóm test, phủ cả 10 ca trên. Ngoài ra còn kiểm tra:

- 401 khi chưa đăng nhập, 403 khi khách hoặc nhân viên gọi, ở cả 5 API.
- id vượt miền integer (2147483648) trả 400.
- Trang vượt `tongTrang` thì về trang cuối.
- Lỗi của PUT gom cả id lẫn thân yêu cầu.
- Bước đồng bộ một lần của migration 110 trên dữ liệu đã lệch.

Kết quả ngày 11/12/2026: toàn bộ **184/184 test đạt**.
