# API chuyến xe & báo cáo (Trúc Đào), đồ án môn Cơ sở dữ liệu

8 API REST thuộc 2 module `chuyen` (5 API CRUD chuyến) và `bao-cao` (3 API thống kê), dùng lại CSDL, view và quy tắc nghiệp vụ của Q06 và Q12 trên web. Bàn giao gồm:

| Thành phần            | File                                                                                                 |
| --------------------- | ---------------------------------------------------------------------------------------------------- |
| Mã nguồn API chuyến   | `backend/modules/chuyen/api-chuyen.js` (câu SQL ở `backend/modules/chuyen/truy-van.js`)                      |
| Mã nguồn API báo cáo  | `backend/modules/bao-cao/api-bao-cao.js` (câu SQL ở `backend/modules/bao-cao/truy-van.js`)                   |
| View báo cáo          | `database/migrations/600_bao-cao_view.sql` (`bc_doanh_thu`, `bc_lap_day`)                            |
| Bộ Postman 16 ca      | `docs/ltcsdl/chuyen-bao-cao.postman_collection.json`                                                 |
| Test tự động          | `tests/api-chuyen.test.js`, `tests/api-bao-cao.test.js` (chạy cùng `npm test`)                       |
| Dữ liệu mẫu (giả lập) | `database/seeds/300_chuyen_du-lieu-mau.sql`, `310_chuyen_da-chay.sql`, `420_dat-ve_lich-su-demo.sql` |

## 1. Danh sách 8 API

### Nhóm CRUD chuyến xe (`/api/v1/chuyen`)

| Mã   | Phương thức, đường dẫn      | Việc                                                                                  | Ai gọi được | Mã trạng thái                |
| ---- | --------------------------- | ------------------------------------------------------------------------------------- | ----------- | ---------------------------- |
| CH-1 | `GET /api/v1/chuyen`        | Danh sách chuyến, tìm kiếm (`q`), lọc theo tuyến/trạng thái/ngày, sắp xếp, phân trang | Quản trị    | 200, 400, 401, 403           |
| CH-2 | `GET /api/v1/chuyen/:id`    | Chi tiết chuyến kèm tuyến, xe và danh sách điểm dừng                                  | Quản trị    | 200, 400, 401, 403, 404      |
| CH-3 | `POST /api/v1/chuyen`       | Thêm chuyến nháp (`draft`) và chép điểm dừng từ tuyến trong **1 giao dịch**           | Quản trị    | 201, 400, 401, 403, 409      |
| CH-4 | `PUT /api/v1/chuyen/:id`    | Sửa chuyến nháp (`draft`), tính lại giờ đến và giờ ở các điểm dừng                    | Quản trị    | 200, 400, 401, 403, 404, 409 |
| CH-5 | `DELETE /api/v1/chuyen/:id` | Xóa chuyến nháp (`draft`); điểm dừng tự xóa theo `ON DELETE CASCADE`                  | Quản trị    | 204, 400, 401, 403, 404, 409 |

### Nhóm báo cáo thống kê (`/api/v1/bao-cao`)

| Mã   | Phương thức, đường dẫn                     | Việc                                                                   | Ai gọi được | Mã trạng thái      |
| ---- | ------------------------------------------ | ---------------------------------------------------------------------- | ----------- | ------------------ |
| BC-1 | `GET /api/v1/bao-cao/doanh-thu-theo-tuyen` | Doanh thu, số vé, số giao dịch theo từng tuyến (`bc_doanh_thu`)        | Quản trị    | 200, 400, 401, 403 |
| BC-2 | `GET /api/v1/bao-cao/ve-ban-theo-ngay`     | Số vé bán và doanh thu từng ngày liên tục (`generate_series` + view)   | Quản trị    | 200, 400, 401, 403 |
| BC-3 | `GET /api/v1/bao-cao/lap-day-theo-tuyen`   | Tỷ lệ lấp đầy (%) theo từng tuyến từ các chuyến đã chạy (`bc_lap_day`) | Quản trị    | 200, 400, 401, 403 |

Cả 8 API chỉ dành cho quản trị: chưa đăng nhập trả `401 CHUA_DANG_NHAP`, tài khoản khách hoặc nhân viên trả `403 KHONG_CO_QUYEN`.
Mọi `:id` và `tuyenId` / `xeId` đều là số nguyên từ `1` đến `2147483647` (miền `integer` của PostgreSQL); ngoài khoảng hoặc sai kiểu trả `400` ngay.

### Tham số truy vấn

**CH-1 (`GET /api/v1/chuyen`)**:

| Tham số     | Kiểu                                                    | Mặc định  | Ghi chú                                                                             |
| ----------- | ------------------------------------------------------- | --------- | ----------------------------------------------------------------------------------- |
| `q`         | chuỗi, tối đa 100 ký tự                                 |           | Tìm không dấu theo mã tuyến, tên bến đi/đến hoặc tỉnh đi/đến (`mien dong`, `SG-DL`) |
| `tuyenId`   | số nguyên `1..2147483647`                               |           | Lọc theo tuyến                                                                      |
| `trangThai` | `draft`, `active`, `cancelled`, `departed`, `completed` |           | Lọc theo trạng thái chuyến                                                          |
| `ngay`      | `YYYY-MM-DD` (ngày lịch hợp lệ, giờ Việt Nam)           |           | Lọc theo ngày khởi hành                                                             |
| `sapXep`    | `gio_moi`, `gio_cu`, `gia_tang`, `gia_giam`             | `gio_moi` | Mặc định chuyến mới nhất lên đầu                                                    |
| `trang`     | số nguyên từ `1`                                        | `1`       | Vượt `tongTrang` thì về trang cuối (`phanTrang`)                                    |
| `moiTrang`  | số nguyên `1..100`                                      | `20`      |                                                                                     |

**Thân yêu cầu JSON của CH-3 (`POST`) và CH-4 (`PUT`)**:

| Trường        | Bắt buộc        | Ràng buộc                                                                 |
| ------------- | --------------- | ------------------------------------------------------------------------- |
| `tuyenId`     | Có (chỉ `POST`) | Số nguyên `1..2147483647`, tuyến phải tồn tại và đang `hoat_dong`         |
| `xeId`        | Không           | Số nguyên `1..2147483647` hoặc `null`, xe phải đang `hoat_dong`           |
| `gioKhoiHanh` | Có              | `YYYY-MM-DDTHH:mm` (giờ Việt Nam UTC+7), phải ở tương lai                 |
| `giaVe`       | Không           | Số nguyên `1000..10000000` hoặc `null`; bỏ trống lấy `giaCoBan` của tuyến |

**BC-1, BC-2, BC-3**:

| Tham số   | Áp dụng          | Kiểu                               | Mặc định          | Ghi chú                                  |
| --------- | ---------------- | ---------------------------------- | ----------------- | ---------------------------------------- |
| `tuNgay`  | BC-1, BC-2, BC-3 | `YYYY-MM-DD` (ngày lịch hợp lệ)    | Hôm nay − 29 ngày |                                          |
| `denNgay` | BC-1, BC-2, BC-3 | `YYYY-MM-DD` (ngày lịch hợp lệ)    | Hôm nay           | Phải `>= tuNgay`, khoảng tối đa 366 ngày |
| `tuyenId` | BC-2             | số nguyên `1..2147483647`          |                   | Lọc vé bán theo một tuyến cụ thể         |
| `sapXep`  | BC-1             | `doanh_thu`, `so_ve`, `ma_tuyen`   | `doanh_thu`       |                                          |
| `sapXep`  | BC-3             | `lap_day`, `so_chuyen`, `ma_tuyen` | `lap_day`         |                                          |

## 2. Khoảng ngày có dữ liệu mẫu (gửi Sơn)

Dữ liệu mẫu sinh động theo mốc **ngày chạy `npm run db:seed`** (gọi là ngày `T`, múi giờ `Asia/Ho_Chi_Minh`):

- **Doanh thu (`bc_doanh_thu`, dùng cho BC-1 và BC-2)**: có dữ liệu từ **`T - 63 ngày` đến `T`** (do `310_chuyen_da-chay.sql` tạo chuyến đã chạy từ `T - 60` đến `T - 2`, `300` tạo chuyến `T - 1`, `420` ghi ngày thanh toán `gio_khoi_hanh - 3 ngày`, cộng thêm đặt chỗ mới ở `T`).
- **Tỷ lệ lấp đầy (`bc_lap_day`, dùng cho BC-3)**: có dữ liệu từ **`T - 60 ngày` đến `T - 1 ngày`** (các chuyến `completed`).
- **Ví dụ nếu seed chạy ngày `12/12/2026`**:
  - Khoảng ngày có dữ liệu đầy đủ cho `doanh-thu-theo-tuyen` và `ve-ban-theo-ngay`: **`2026-10-10` đến `2026-12-12`**.
  - Khoảng ngày có dữ liệu cho `lap-day-theo-tuyen`: **`2026-10-13` đến `2026-12-11`**.
  - Khoảng mặc định 30 ngày gần nhất (`tuNgay = T - 29`, `denNgay = T`, ví dụ `2026-11-13` đến `2026-12-12`) luôn có đủ dữ liệu cho cả 3 API báo cáo.

## 3. Định dạng phản hồi mẫu

```json
GET /api/v1/bao-cao/doanh-thu-theo-tuyen?tuNgay=2026-11-13&denNgay=2026-12-12  → 200
{
  "boLoc": { "tuNgay": "2026-11-13", "denNgay": "2026-12-12", "sapXep": "doanh_thu" },
  "duLieu": [
    {
      "tuyenId": 1,
      "maTuyen": "SG-DL",
      "tenTuyen": "SG-DL: Bến xe Miền Đông mới → Bến xe Liên tỉnh Đà Lạt",
      "benDi": "Bến xe Miền Đông mới",
      "benDen": "Bến xe Liên tỉnh Đà Lạt",
      "doanhThu": 36000000,
      "soVe": 110,
      "soGiaoDich": 58
    }
  ],
  "tong": { "doanhThu": 89000000, "soVe": 340, "soGiaoDich": 175 }
}
```

Lỗi luôn có dạng `{ "loi": { "ma", "thongBao", "truong"? } }`:

| HTTP | `ma`                      | Khi nào                                                             |
| ---- | ------------------------- | ------------------------------------------------------------------- |
| 400  | `DU_LIEU_KHONG_HOP_LE`    | Tham số, `:id`, ngày hoặc thân JSON sai định dạng / sai miền        |
| 401  | `CHUA_DANG_NHAP`          | Chưa đăng nhập                                                      |
| 403  | `KHONG_CO_QUYEN` / `CSRF` | Không phải quản trị, hoặc thiếu/sai `x-csrf-token`                  |
| 404  | `KHONG_TIM_THAY`          | Không tìm thấy chuyến với `:id`                                     |
| 409  | `TRUNG_THOI_GIAN`         | Xe bị trùng khung giờ với chuyến khác (`chuyen_xe_khong_chong_gio`) |
| 409  | `CHUYEN_KHONG_SUA_DUOC`   | Sửa chuyến không còn ở trạng thái `draft`                           |
| 409  | `CHUYEN_KHONG_XOA_DUOC`   | Xóa chuyến không còn ở trạng thái `draft`                           |
| 409  | `DANG_DUOC_DUNG`          | Chuyến còn đặt chỗ tham chiếu (`dat_cho_chuyen_id_fkey`)            |

## 4. Chạy bộ Postman (16 ca)

1. Chạy app (`docker compose up --build` hoặc `npm run dev`).
2. Postman → **Import** → chọn `docs/ltcsdl/chuyen-bao-cao.postman_collection.json`.
3. Bấm vào collection → **Run** → giữ đúng thứ tự → **Run**. Bộ test tự tạo chuyến nháp ở `CH05` và xóa lại ở `CH10` nên chạy lặp lại được nhiều lần.

| Ca          | Yêu cầu                                                  | Kết quả mong đợi                                      |
| ----------- | -------------------------------------------------------- | ----------------------------------------------------- |
| CH01        | `GET /api/v1/chuyen?trangThai=active&sapXep=gio_moi`     | 200, danh sách chuyến `active`, có `phanTrang`        |
| CH02        | `GET /api/v1/chuyen?trang=abc&trangThai=sai`             | 400, `truong.trang`, `truong.trangThai`               |
| CH03        | `GET /api/v1/chuyen/{idChuyenActive}`                    | 200, có `tuyen`, `xe`, `diemDung` (>= 2 điểm)         |
| CH04        | `GET /api/v1/chuyen/999999`                              | 404 `KHONG_TIM_THAY`                                  |
| CH05        | `POST /api/v1/chuyen` (chuyến mới ở tương lai)           | 201, có `Location`, `draft`, tự chép điểm dừng        |
| CH06        | `POST /api/v1/chuyen` (giờ quá khứ, giá 500)             | 400, `truong.gioKhoiHanh`, `truong.giaVe`             |
| CH07        | `PUT /api/v1/chuyen/{idChuyenMoi}` (gán xe, đổi giá)     | 200, cập nhật xe, giá vé và tính lại điểm dừng        |
| CH08        | `PUT /api/v1/chuyen/{idChuyenActive}`                    | 409 `CHUYEN_KHONG_SUA_DUOC`                           |
| CH09        | `DELETE /api/v1/chuyen/{idChuyenActive}`                 | 409 `CHUYEN_KHONG_XOA_DUOC`                           |
| CH10        | `DELETE /api/v1/chuyen/{idChuyenMoi}`                    | 204, tự dọn dữ liệu test                              |
| BC01        | `GET /api/v1/bao-cao/doanh-thu-theo-tuyen` (30 ngày)     | 200, doanh thu theo tuyến, tổng khớp                  |
| BC02        | `GET /api/v1/bao-cao/doanh-thu-theo-tuyen?tuNgay>...`    | 400, `truong.denNgay`                                 |
| BC03        | `GET /api/v1/bao-cao/ve-ban-theo-ngay` (30 ngày)         | 200, đủ 30 ngày liên tục, tổng số vé khớp             |
| BC04        | `GET /api/v1/bao-cao/ve-ban-theo-ngay?tuNgay=2026-02-30` | 400, `truong.tuNgay`                                  |
| BC05        | `GET /api/v1/bao-cao/lap-day-theo-tuyen` (30 ngày)       | 200, tỷ lệ lấp đầy từng tuyến và tổng trong `[0,100]` |
| BC06        | `GET /api/v1/bao-cao/lap-day-theo-tuyen?sapXep=sai`      | 400, `truong.sapXep`                                  |
| CH11 (thêm) | `POST /api/v1/chuyen` thiếu `x-csrf-token`               | 403 `CSRF`                                            |

## 5. Phần CSDL dùng để viết báo cáo

- **Ràng buộc chống trùng lịch xe (`chuyen_xe_khong_chong_gio`)**: `EXCLUDE USING gist (xe_id WITH =, tstzrange(gio_khoi_hanh, gio_den_du_kien) WITH &&) WHERE (trang_thai <> 'cancelled')` chặn ở tầng CSDL hai chuyến cùng xe chạy chồng giờ, kể cả khi hai người thao tác đồng thời.
- **Giao dịch (`db.giaoDich`)**:
  - `POST` và `PUT` ghi `chuyen` và `chuyen_diem_dung` trong cùng giao dịch.
  - `DELETE` khóa dòng bằng `SELECT ... FOR UPDATE`, kiểm tra trạng thái `draft` rồi xóa `chuyen` (`chuyen_diem_dung` tự xóa nhờ `ON DELETE CASCADE`).
- **View báo cáo (`600_bao-cao_view.sql`)**:
  - `bc_doanh_thu`: tính doanh thu thực (`so_tien - so_tien_hoan`) theo ngày thanh toán (múi giờ `Asia/Ho_Chi_Minh`).
  - `bc_lap_day`: tổng hợp `so_ve` và `tong_ghe` cho các chuyến đã chạy (`departed`, `completed`).
- **Chỉ mục được dùng**: `chuyen_tuyen_gio_idx`, `chuyen_gio_khoi_hanh_idx`, `chuyen_diem_dung_diem_idx`, `ve_chuyen_trang_thai_idx`, `thanh_toan_dat_cho_idx`.

## 6. Test tự động

```bash
npm test
```

`tests/api-chuyen.test.js` và `tests/api-bao-cao.test.js` phủ toàn bộ 8 API, quyền 401/403, kiểm tra tràn `integer` (2147483648), trùng lịch xe 409, gom lỗi PUT, CSRF 403 và độ chính xác số liệu báo cáo.
