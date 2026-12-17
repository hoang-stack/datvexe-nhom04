# Mục 5. Từ điển dữ liệu, ràng buộc và chỉ mục

> Bản nháp ngày 15/12/2026, chờ chủ bảng soát. Tên cột, kiểu, ràng buộc và chỉ mục lấy thẳng từ CSDL đã chạy đến migration 600. Ý nghĩa cột lấy từ chú thích trong migration và mã nguồn nhánh `ltcsdl`.

## 5.1. Hệ quản trị CSDL và cách chọn kiểu dữ liệu

Hệ quản trị: **PostgreSQL 18.7** (chạy bằng Docker, image `postgres:18-alpine`). Hai extension được bật trong migration 000: `unaccent` (tìm kiếm không dấu qua hàm `bo_dau`) và `btree_gist` (cho ràng buộc EXCLUDE chống xe chạy chồng giờ).

| Loại dữ liệu      | Kiểu                                   | Lý do                                                                                                                                                            |
| ----------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Khóa chính        | `integer GENERATED ALWAYS AS IDENTITY` | Chuẩn SQL, CSDL tự cấp số; `ALWAYS` chặn chèn tay giá trị id, tránh lệch bộ đếm                                                                                  |
| Tiền              | `numeric(12,0)`                        | Tính bằng đồng, số nguyên chính xác, không sai số làm tròn như `real`/`double`; tối đa 999 tỉ                                                                    |
| Thời điểm         | `timestamptz`                          | Lưu một thời điểm xác định (quy về UTC), đọc ra theo múi giờ của phiên làm việc (`Asia/Ho_Chi_Minh`); so sánh với `now()` luôn đúng dù máy chủ đặt ở múi giờ nào |
| Chuỗi             | `text` (bảng của Hoàng dùng `varchar`) | PostgreSQL xử lý `text` và `varchar` như nhau; độ dài kiểm bằng CHECK khi cần                                                                                    |
| Mã cố định độ dài | `char(8)`, `char(64)`                  | Mã đặt chỗ 8 ký tự, băm SHA-256 64 ký tự hex                                                                                                                     |
| Trạng thái        | `text` + CHECK danh sách giá trị       | Dễ thêm giá trị hơn kiểu ENUM; giá trị giữ tiếng Anh theo Hình 1 của đề (`pending`, `paid`, ...)                                                                 |
| Danh sách nhỏ     | `text[]`                               | Chỉ có `xe.tien_ich`; không đạt 1NF, xem mục 4.4                                                                                                                 |

Quy ước chung: tên bảng, cột viết tiếng Việt không dấu, snake_case; các bảng chính có `tao_luc`, `cap_nhat_luc`; ràng buộc có tên rõ ràng để ứng dụng đổi lỗi CSDL thành thông báo tiếng Việt (`backend/lib/loi-csdl.js`).

## 5.2. Từ điển dữ liệu theo bảng

15 bảng nghiệp vụ, 134 cột. Bản CSV để mở bằng Excel: [tu-dien-du-lieu.csv](tu-dien-du-lieu.csv).

### 5.2.1. `ben_xe` (danh-muc, Phúc)

Bến xe khách, nơi tuyến bắt đầu và kết thúc.

| Cột             | Kiểu        | Khóa | Bắt buộc | Mặc định           | Ý nghĩa                                                          |
| --------------- | ----------- | ---- | -------- | ------------------ | ---------------------------------------------------------------- |
| `id`            | integer     | PK   | NOT NULL | tự tăng (IDENTITY) | Mã bến xe.                                                       |
| `ten`           | text        |      | NOT NULL |                    | Tên bến, ví dụ Bến xe Miền Đông.                                 |
| `tinh_thanh`    | text        |      | NOT NULL |                    | Tỉnh/thành phố của bến.                                          |
| `dia_chi`       | text        |      | NOT NULL |                    | Địa chỉ bến.                                                     |
| `so_dien_thoai` | text        |      |          |                    | Số điện thoại của bến, 10 chữ số bắt đầu bằng 0. Không bắt buộc. |
| `tao_luc`       | timestamptz |      | NOT NULL | now()              | Thời điểm tạo dòng.                                              |
| `cap_nhat_luc`  | timestamptz |      | NOT NULL | now()              | Thời điểm sửa gần nhất, trigger tự cập nhật trước mỗi UPDATE.    |

Ràng buộc:

| Tên                          | Loại        | Định nghĩa                                                           | Ý nghĩa                                                 |
| ---------------------------- | ----------- | -------------------------------------------------------------------- | ------------------------------------------------------- |
| `ben_xe_pkey`                | PRIMARY KEY | `PRIMARY KEY (id)`                                                   | Khóa chính.                                             |
| `ben_xe_ten_tinh_key`        | UNIQUE      | `UNIQUE (tinh_thanh, ten)`                                           | Trong một tỉnh không có hai bến trùng tên.              |
| `ben_xe_so_dien_thoai_check` | CHECK       | `CHECK ((so_dien_thoai IS NULL) OR (so_dien_thoai ~ '^0[0-9]{9}$'))` | Số điện thoại trống hoặc đúng 10 chữ số bắt đầu bằng 0. |

### 5.2.2. `diem_don_tra` (danh-muc, Phúc)

Điểm đón/trả khách: trong bến hoặc dọc đường.

| Cột            | Kiểu        | Khóa | Bắt buộc | Mặc định           | Ý nghĩa                                                       |
| -------------- | ----------- | ---- | -------- | ------------------ | ------------------------------------------------------------- |
| `id`           | integer     | PK   | NOT NULL | tự tăng (IDENTITY) | Mã điểm đón/trả.                                              |
| `ten`          | text        |      | NOT NULL |                    | Tên điểm.                                                     |
| `dia_chi`      | text        |      | NOT NULL |                    | Địa chỉ điểm.                                                 |
| `tinh_thanh`   | text        |      | NOT NULL |                    | Tỉnh/thành của điểm. Điểm thuộc bến thì trùng tỉnh của bến.   |
| `ben_xe_id`    | integer     | FK   |          |                    | Bến chứa điểm này. Trống với điểm dọc đường.                  |
| `loai`         | text        |      | NOT NULL | 'ca_hai'           | Điểm dùng để đón (don), trả (tra) hay cả hai (ca_hai).        |
| `tao_luc`      | timestamptz |      | NOT NULL | now()              | Thời điểm tạo dòng.                                           |
| `cap_nhat_luc` | timestamptz |      | NOT NULL | now()              | Thời điểm sửa gần nhất, trigger tự cập nhật trước mỗi UPDATE. |

Ràng buộc:

| Tên                         | Loại        | Định nghĩa                                      | Ý nghĩa                                                         |
| --------------------------- | ----------- | ----------------------------------------------- | --------------------------------------------------------------- |
| `diem_don_tra_pkey`         | PRIMARY KEY | `PRIMARY KEY (id)`                              | Khóa chính.                                                     |
| `diem_don_tra_ten_tinh_key` | UNIQUE      | `UNIQUE (tinh_thanh, ten)`                      | Trong một tỉnh không có hai điểm trùng tên.                     |
| `diem_don_tra_ben_xe_fkey`  | FOREIGN KEY | `FOREIGN KEY (ben_xe_id) REFERENCES ben_xe(id)` | Tham chiếu `ben_xe`. Cột ben_xe_id được trống (điểm dọc đường). |
| `diem_don_tra_loai_check`   | CHECK       | `CHECK (loai IN ('don', 'tra', 'ca_hai'))`      | loai chỉ nhận don, tra, ca_hai.                                 |

### 5.2.3. `tuyen` (danh-muc, Phúc)

Tuyến cố định giữa hai bến.

| Cột                      | Kiểu          | Khóa | Bắt buộc | Mặc định           | Ý nghĩa                                                          |
| ------------------------ | ------------- | ---- | -------- | ------------------ | ---------------------------------------------------------------- |
| `id`                     | integer       | PK   | NOT NULL | tự tăng (IDENTITY) | Mã tuyến.                                                        |
| `ma_tuyen`               | text          |      | NOT NULL |                    | Mã tuyến do quản trị đặt, ví dụ SG-DL.                           |
| `ben_di_id`              | integer       | FK   | NOT NULL |                    | Bến đi.                                                          |
| `ben_den_id`             | integer       | FK   | NOT NULL |                    | Bến đến, khác bến đi.                                            |
| `quang_duong_km`         | integer       |      | NOT NULL |                    | Quãng đường (km).                                                |
| `thoi_gian_du_kien_phut` | integer       |      | NOT NULL |                    | Thời gian chạy dự kiến (phút), dùng tính giờ đến khi tạo chuyến. |
| `gia_co_ban`             | numeric(12,0) |      | NOT NULL |                    | Giá vé gợi ý (đồng). Mỗi chuyến có thể đặt giá riêng.            |
| `trang_thai`             | text          |      | NOT NULL | 'hoat_dong'        | hoat_dong hoặc ngung.                                            |
| `tao_luc`                | timestamptz   |      | NOT NULL | now()              | Thời điểm tạo dòng.                                              |
| `cap_nhat_luc`           | timestamptz   |      | NOT NULL | now()              | Thời điểm sửa gần nhất, trigger tự cập nhật trước mỗi UPDATE.    |

Ràng buộc:

| Tên                             | Loại        | Định nghĩa                                       | Ý nghĩa                               |
| ------------------------------- | ----------- | ------------------------------------------------ | ------------------------------------- |
| `tuyen_pkey`                    | PRIMARY KEY | `PRIMARY KEY (id)`                               | Khóa chính.                           |
| `tuyen_ma_tuyen_key`            | UNIQUE      | `UNIQUE (ma_tuyen)`                              | Mã tuyến không trùng.                 |
| `tuyen_ben_den_fkey`            | FOREIGN KEY | `FOREIGN KEY (ben_den_id) REFERENCES ben_xe(id)` | Tham chiếu `ben_xe`.                  |
| `tuyen_ben_di_fkey`             | FOREIGN KEY | `FOREIGN KEY (ben_di_id) REFERENCES ben_xe(id)`  | Tham chiếu `ben_xe`.                  |
| `tuyen_gia_co_ban_check`        | CHECK       | `CHECK (gia_co_ban > 0)`                         | Giá cơ bản dương.                     |
| `tuyen_hai_ben_khac_nhau_check` | CHECK       | `CHECK (ben_di_id <> ben_den_id)`                | Bến đi khác bến đến.                  |
| `tuyen_quang_duong_check`       | CHECK       | `CHECK (quang_duong_km > 0)`                     | Quãng đường dương.                    |
| `tuyen_thoi_gian_check`         | CHECK       | `CHECK (thoi_gian_du_kien_phut > 0)`             | Thời gian dự kiến dương.              |
| `tuyen_trang_thai_check`        | CHECK       | `CHECK (trang_thai IN ('hoat_dong', 'ngung'))`   | trang_thai chỉ nhận hoat_dong, ngung. |

### 5.2.4. `tuyen_diem_dung` (danh-muc, Phúc)

Các điểm dừng mặc định của một tuyến, theo thứ tự.

| Cột              | Kiểu    | Khóa | Bắt buộc | Mặc định           | Ý nghĩa                                                           |
| ---------------- | ------- | ---- | -------- | ------------------ | ----------------------------------------------------------------- |
| `id`             | integer | PK   | NOT NULL | tự tăng (IDENTITY) | Mã dòng điểm dừng.                                                |
| `tuyen_id`       | integer | FK   | NOT NULL |                    | Tuyến. Xóa tuyến thì xóa luôn các điểm dừng.                      |
| `diem_id`        | integer | FK   | NOT NULL |                    | Điểm đón/trả.                                                     |
| `thu_tu`         | integer |      | NOT NULL |                    | Thứ tự điểm trên tuyến, bắt đầu từ 1.                             |
| `phut_tu_luc_di` | integer |      | NOT NULL | 0                  | Số phút từ lúc xe khởi hành đến điểm này.                         |
| `loai`           | text    |      | NOT NULL | 'ca_hai'           | Tại điểm này của tuyến: đón (don), trả (tra) hay cả hai (ca_hai). |

Ràng buộc:

| Tên                            | Loại        | Định nghĩa                                                      | Ý nghĩa                                                 |
| ------------------------------ | ----------- | --------------------------------------------------------------- | ------------------------------------------------------- |
| `tuyen_diem_dung_pkey`         | PRIMARY KEY | `PRIMARY KEY (id)`                                              | Khóa chính.                                             |
| `tuyen_diem_dung_diem_key`     | UNIQUE      | `UNIQUE (tuyen_id, diem_id)`                                    | Một điểm chỉ xuất hiện một lần trên một tuyến.          |
| `tuyen_diem_dung_thu_tu_key`   | UNIQUE      | `UNIQUE (tuyen_id, thu_tu)`                                     | Không có hai điểm cùng thứ tự trên một tuyến.           |
| `tuyen_diem_dung_diem_fkey`    | FOREIGN KEY | `FOREIGN KEY (diem_id) REFERENCES diem_don_tra(id)`             | Tham chiếu `diem_don_tra`.                              |
| `tuyen_diem_dung_tuyen_fkey`   | FOREIGN KEY | `FOREIGN KEY (tuyen_id) REFERENCES tuyen(id) ON DELETE CASCADE` | Tham chiếu `tuyen`. Xóa dòng cha thì xóa luôn dòng này. |
| `tuyen_diem_dung_loai_check`   | CHECK       | `CHECK (loai IN ('don', 'tra', 'ca_hai'))`                      | loai chỉ nhận don, tra, ca_hai.                         |
| `tuyen_diem_dung_phut_check`   | CHECK       | `CHECK (phut_tu_luc_di >= 0)`                                   | Số phút không âm.                                       |
| `tuyen_diem_dung_thu_tu_check` | CHECK       | `CHECK (thu_tu > 0)`                                            | Thứ tự từ 1.                                            |

### 5.2.5. `so_do_ghe` (danh-muc, Phúc)

Mẫu sơ đồ ghế, dùng chung cho nhiều xe.

| Cột            | Kiểu        | Khóa | Bắt buộc | Mặc định           | Ý nghĩa                                                                            |
| -------------- | ----------- | ---- | -------- | ------------------ | ---------------------------------------------------------------------------------- |
| `id`           | integer     | PK   | NOT NULL | tự tăng (IDENTITY) | Mã sơ đồ.                                                                          |
| `ten`          | text        |      | NOT NULL |                    | Tên sơ đồ, ví dụ Giường nằm 36 chỗ.                                                |
| `so_tang`      | integer     |      | NOT NULL | 1                  | Số tầng, 1 hoặc 2.                                                                 |
| `so_hang`      | integer     |      | NOT NULL |                    | Số hàng của lưới, 1 đến 20.                                                        |
| `so_cot`       | integer     |      | NOT NULL |                    | Số cột của lưới, 1 đến 6.                                                          |
| `tong_ghe`     | integer     |      | NOT NULL | 0                  | Tổng số ghế. Phải bằng số dòng so_do_ghe_vi_tri của sơ đồ; lưu cùng một giao dịch. |
| `tao_luc`      | timestamptz |      | NOT NULL | now()              | Thời điểm tạo dòng.                                                                |
| `cap_nhat_luc` | timestamptz |      | NOT NULL | now()              | Thời điểm sửa gần nhất, trigger tự cập nhật trước mỗi UPDATE.                      |

Ràng buộc:

| Tên                          | Loại        | Định nghĩa                                                                           | Ý nghĩa                      |
| ---------------------------- | ----------- | ------------------------------------------------------------------------------------ | ---------------------------- |
| `so_do_ghe_pkey`             | PRIMARY KEY | `PRIMARY KEY (id)`                                                                   | Khóa chính.                  |
| `so_do_ghe_ten_key`          | UNIQUE      | `UNIQUE (ten)`                                                                       | Tên sơ đồ không trùng.       |
| `so_do_ghe_kich_thuoc_check` | CHECK       | `CHECK (((so_hang >= 1) AND (so_hang <= 20)) AND ((so_cot >= 1) AND (so_cot <= 6)))` | Lưới tối đa 20 hàng × 6 cột. |
| `so_do_ghe_so_tang_check`    | CHECK       | `CHECK ((so_tang >= 1) AND (so_tang <= 2))`                                          | 1 hoặc 2 tầng.               |
| `so_do_ghe_tong_ghe_check`   | CHECK       | `CHECK (tong_ghe >= 0)`                                                              | Tổng ghế không âm.           |

### 5.2.6. `so_do_ghe_vi_tri` (danh-muc, Phúc)

Từng ghế trong một sơ đồ: mã ghế và vị trí trên lưới.

| Cột        | Kiểu    | Khóa | Bắt buộc | Mặc định           | Ý nghĩa                                              |
| ---------- | ------- | ---- | -------- | ------------------ | ---------------------------------------------------- |
| `id`       | integer | PK   | NOT NULL | tự tăng (IDENTITY) | Mã vị trí.                                           |
| `so_do_id` | integer | FK   | NOT NULL |                    | Sơ đồ chứa ghế. Xóa sơ đồ thì xóa luôn các ghế.      |
| `ma_ghe`   | text    |      | NOT NULL |                    | Mã ghế in trên vé: A01 ở tầng dưới, B01 ở tầng trên. |
| `tang`     | integer |      | NOT NULL | 1                  | Tầng, 1 hoặc 2.                                      |
| `hang`     | integer |      | NOT NULL |                    | Hàng trên lưới, từ 1.                                |
| `cot`      | integer |      | NOT NULL |                    | Cột trên lưới, từ 1.                                 |
| `loai_ghe` | text    |      | NOT NULL | 'ghe_ngoi'         | ghe_ngoi hoặc giuong_nam.                            |

Ràng buộc:

| Tên                           | Loại        | Định nghĩa                                                          | Ý nghĩa                                                     |
| ----------------------------- | ----------- | ------------------------------------------------------------------- | ----------------------------------------------------------- |
| `so_do_ghe_vi_tri_pkey`       | PRIMARY KEY | `PRIMARY KEY (id)`                                                  | Khóa chính.                                                 |
| `so_do_ghe_vi_tri_ma_ghe_key` | UNIQUE      | `UNIQUE (so_do_id, ma_ghe)`                                         | Mã ghế không trùng trong một sơ đồ.                         |
| `so_do_ghe_vi_tri_o_key`      | UNIQUE      | `UNIQUE (so_do_id, tang, hang, cot)`                                | Một ô của lưới chỉ có một ghế.                              |
| `so_do_ghe_vi_tri_so_do_fkey` | FOREIGN KEY | `FOREIGN KEY (so_do_id) REFERENCES so_do_ghe(id) ON DELETE CASCADE` | Tham chiếu `so_do_ghe`. Xóa dòng cha thì xóa luôn dòng này. |
| `so_do_ghe_vi_tri_loai_check` | CHECK       | `CHECK (loai_ghe IN ('ghe_ngoi', 'giuong_nam'))`                    | loai_ghe chỉ nhận ghe_ngoi, giuong_nam.                     |
| `so_do_ghe_vi_tri_o_check`    | CHECK       | `CHECK ((hang >= 1) AND (cot >= 1))`                                | Hàng, cột từ 1.                                             |
| `so_do_ghe_vi_tri_tang_check` | CHECK       | `CHECK ((tang >= 1) AND (tang <= 2))`                               | Tầng 1 hoặc 2.                                              |

### 5.2.7. `xe` (danh-muc, Phúc)

Xe khách của nhà xe.

| Cột            | Kiểu        | Khóa | Bắt buộc | Mặc định           | Ý nghĩa                                                       |
| -------------- | ----------- | ---- | -------- | ------------------ | ------------------------------------------------------------- |
| `id`           | integer     | PK   | NOT NULL | tự tăng (IDENTITY) | Mã xe.                                                        |
| `bien_so`      | text        |      | NOT NULL |                    | Biển số xe, không trùng.                                      |
| `so_do_ghe_id` | integer     | FK   | NOT NULL |                    | Sơ đồ ghế của xe.                                             |
| `loai_xe`      | text        |      | NOT NULL |                    | Tên loại xe hiện cho khách, ví dụ Giường nằm.                 |
| `tien_ich`     | text[]      |      | NOT NULL | '{}'               | Danh sách tiện ích (mảng), ví dụ Wifi, Nước uống.             |
| `trang_thai`   | text        |      | NOT NULL | 'hoat_dong'        | hoat_dong hoặc bao_tri.                                       |
| `tao_luc`      | timestamptz |      | NOT NULL | now()              | Thời điểm tạo dòng.                                           |
| `cap_nhat_luc` | timestamptz |      | NOT NULL | now()              | Thời điểm sửa gần nhất, trigger tự cập nhật trước mỗi UPDATE. |

Ràng buộc:

| Tên                   | Loại        | Định nghĩa                                            | Ý nghĩa                                 |
| --------------------- | ----------- | ----------------------------------------------------- | --------------------------------------- |
| `xe_pkey`             | PRIMARY KEY | `PRIMARY KEY (id)`                                    | Khóa chính.                             |
| `xe_bien_so_key`      | UNIQUE      | `UNIQUE (bien_so)`                                    | Biển số không trùng.                    |
| `xe_so_do_ghe_fkey`   | FOREIGN KEY | `FOREIGN KEY (so_do_ghe_id) REFERENCES so_do_ghe(id)` | Tham chiếu `so_do_ghe`.                 |
| `xe_trang_thai_check` | CHECK       | `CHECK (trang_thai IN ('hoat_dong', 'bao_tri'))`      | trang_thai chỉ nhận hoat_dong, bao_tri. |

### 5.2.8. `nguoi_dung` (tai-khoan, Hoàng)

Tài khoản đăng nhập của khách hàng, nhân viên bến và quản trị.

| Cột                  | Kiểu         | Khóa | Bắt buộc | Mặc định           | Ý nghĩa                                                              |
| -------------------- | ------------ | ---- | -------- | ------------------ | -------------------------------------------------------------------- |
| `id`                 | integer      | PK   | NOT NULL | tự tăng (IDENTITY) | Mã người dùng.                                                       |
| `ho_ten`             | varchar(100) |      | NOT NULL |                    | Họ tên, 2 đến 100 ký tự.                                             |
| `email`              | varchar(254) |      | NOT NULL |                    | Email đăng nhập. Không trùng, không phân biệt hoa thường.            |
| `so_dien_thoai`      | varchar(10)  |      | NOT NULL |                    | Số điện thoại, 10 chữ số bắt đầu bằng 0.                             |
| `mat_khau_bam`       | varchar(60)  |      | NOT NULL |                    | Mật khẩu đã băm bằng bcrypt. Không lưu mật khẩu gốc.                 |
| `vai_tro`            | varchar(20)  |      | NOT NULL | 'khach_hang'       | khach_hang, nhan_vien hoặc quan_tri.                                 |
| `ben_xe_id`          | integer      | FK   |          |                    | Bến làm việc. Bắt buộc với nhân viên.                                |
| `da_xac_thuc_email`  | boolean      |      | NOT NULL | false              | Đã bấm link xác thực email chưa.                                     |
| `trang_thai`         | varchar(20)  |      | NOT NULL | 'hoat_dong'        | hoat_dong hoặc khoa (quản trị khóa ở trang Q11).                     |
| `so_lan_sai`         | smallint     |      | NOT NULL | 0                  | Số lần nhập sai mật khẩu liên tiếp.                                  |
| `khoa_den`           | timestamptz  |      |          |                    | Khóa đăng nhập tạm đến thời điểm này (15 phút sau 5 lần sai).        |
| `tao_luc`            | timestamptz  |      | NOT NULL | now()              | Thời điểm tạo dòng.                                                  |
| `cap_nhat_luc`       | timestamptz  |      | NOT NULL | now()              | Thời điểm sửa gần nhất, trigger tự cập nhật trước mỗi UPDATE.        |
| `phien_ban_mat_khau` | integer      |      | NOT NULL | 0                  | Tăng lên mỗi lần đổi mật khẩu, để các phiên đăng nhập cũ bị từ chối. |

Ràng buộc:

| Tên                                 | Loại         | Định nghĩa                                                            | Ý nghĩa                                                                                                 |
| ----------------------------------- | ------------ | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `nguoi_dung_pkey`                   | PRIMARY KEY  | `PRIMARY KEY (id)`                                                    | Khóa chính.                                                                                             |
| `nguoi_dung_ben_xe_id_fkey`         | FOREIGN KEY  | `FOREIGN KEY (ben_xe_id) REFERENCES ben_xe(id)`                       | Tham chiếu `ben_xe`. Được trống, trừ nhân viên.                                                         |
| `nguoi_dung_ho_ten_check`           | CHECK        | `CHECK ((char_length(ho_ten) >= 2) AND (char_length(ho_ten) <= 100))` | Họ tên 2 đến 100 ký tự.                                                                                 |
| `nguoi_dung_nhan_vien_co_ben_check` | CHECK        | `CHECK ((vai_tro <> 'nhan_vien') OR (ben_xe_id IS NOT NULL))`         | Nhân viên phải có bến làm việc.                                                                         |
| `nguoi_dung_so_dien_thoai_check`    | CHECK        | `CHECK (so_dien_thoai ~ '^0[0-9]{9}$')`                               | Số điện thoại đúng 10 chữ số bắt đầu bằng 0.                                                            |
| `nguoi_dung_so_lan_sai_check`       | CHECK        | `CHECK (so_lan_sai >= 0)`                                             | Số lần sai không âm.                                                                                    |
| `nguoi_dung_trang_thai_check`       | CHECK        | `CHECK (trang_thai IN ('hoat_dong', 'khoa'))`                         | trang_thai chỉ nhận hoat_dong, khoa.                                                                    |
| `nguoi_dung_vai_tro_check`          | CHECK        | `CHECK (vai_tro IN ('khach_hang', 'nhan_vien', 'quan_tri'))`          | Ràng buộc toàn phần, rời nhau của chuyên biệt hóa: mỗi người đúng một trong ba vai trò.                 |
| `nguoi_dung_email_key`              | UNIQUE INDEX | `UNIQUE (lower(email))`                                               | Email không trùng, không phân biệt hoa thường. Viết bằng chỉ mục vì UNIQUE thường không nhận biểu thức. |

### 5.2.9. `ma_xac_thuc` (tai-khoan, Hoàng)

Mã một lần gửi qua email để xác thực email hoặc đặt lại mật khẩu.

| Cột             | Kiểu        | Khóa | Bắt buộc | Mặc định           | Ý nghĩa                                                                   |
| --------------- | ----------- | ---- | -------- | ------------------ | ------------------------------------------------------------------------- |
| `id`            | integer     | PK   | NOT NULL | tự tăng (IDENTITY) | Mã dòng.                                                                  |
| `nguoi_dung_id` | integer     | FK   | NOT NULL |                    | Người được cấp mã. Xóa người dùng thì xóa luôn mã.                        |
| `loai`          | varchar(30) |      | NOT NULL |                    | xac_thuc_email hoặc dat_lai_mat_khau.                                     |
| `token_bam`     | char(64)    |      | NOT NULL |                    | Băm SHA-256 (64 ký tự hex) của mã gửi trong email. CSDL không lưu mã gốc. |
| `het_han`       | timestamptz |      | NOT NULL |                    | Hạn dùng: 24 giờ với xác thực email, 30 phút với đặt lại mật khẩu.        |
| `dung_luc`      | timestamptz |      |          |                    | Thời điểm đã dùng mã. Trống là chưa dùng.                                 |
| `tao_luc`       | timestamptz |      | NOT NULL | now()              | Thời điểm tạo dòng.                                                       |

Ràng buộc:

| Tên                              | Loại        | Định nghĩa                                                                | Ý nghĩa                                                       |
| -------------------------------- | ----------- | ------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `ma_xac_thuc_pkey`               | PRIMARY KEY | `PRIMARY KEY (id)`                                                        | Khóa chính.                                                   |
| `ma_xac_thuc_token_bam_key`      | UNIQUE      | `UNIQUE (token_bam)`                                                      | Không có hai mã trùng băm; tra mã từ link email theo cột này. |
| `ma_xac_thuc_nguoi_dung_id_fkey` | FOREIGN KEY | `FOREIGN KEY (nguoi_dung_id) REFERENCES nguoi_dung(id) ON DELETE CASCADE` | Tham chiếu `nguoi_dung`. Xóa dòng cha thì xóa luôn dòng này.  |
| `ma_xac_thuc_loai_check`         | CHECK       | `CHECK (loai IN ('xac_thuc_email', 'dat_lai_mat_khau'))`                  | loai chỉ nhận xac_thuc_email, dat_lai_mat_khau.               |

### 5.2.10. `chuyen` (chuyen, Trúc Đào)

Một lần xe chạy trên một tuyến vào một giờ cụ thể.

| Cột               | Kiểu          | Khóa | Bắt buộc | Mặc định           | Ý nghĩa                                                                                    |
| ----------------- | ------------- | ---- | -------- | ------------------ | ------------------------------------------------------------------------------------------ |
| `id`              | integer       | PK   | NOT NULL | tự tăng (IDENTITY) | Mã chuyến.                                                                                 |
| `tuyen_id`        | integer       | FK   | NOT NULL |                    | Tuyến của chuyến.                                                                          |
| `xe_id`           | integer       | FK   |          |                    | Xe chạy chuyến. Chỉ được trống khi chuyến ở draft hoặc cancelled.                          |
| `gio_khoi_hanh`   | timestamptz   |      | NOT NULL |                    | Giờ khởi hành.                                                                             |
| `gio_den_du_kien` | timestamptz   |      | NOT NULL |                    | Giờ đến dự kiến, bằng giờ khởi hành cộng thời gian dự kiến của tuyến, chốt khi tạo chuyến. |
| `gia_ve`          | numeric(12,0) |      | NOT NULL |                    | Giá vé của chuyến (đồng), lớn hơn 0.                                                       |
| `trang_thai`      | text          |      | NOT NULL | 'draft'            | draft, active, cancelled, departed hoặc completed.                                         |
| `ly_do_huy`       | text          |      |          |                    | Lý do hủy. Bắt buộc khi chuyến bị hủy.                                                     |
| `tao_luc`         | timestamptz   |      | NOT NULL | now()              | Thời điểm tạo dòng.                                                                        |
| `cap_nhat_luc`    | timestamptz   |      | NOT NULL | now()              | Thời điểm sửa gần nhất, trigger tự cập nhật trước mỗi UPDATE.                              |

Ràng buộc:

| Tên                         | Loại        | Định nghĩa                                                                                                                 | Ý nghĩa                                                                                       |
| --------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `chuyen_pkey`               | PRIMARY KEY | `PRIMARY KEY (id)`                                                                                                         | Khóa chính.                                                                                   |
| `chuyen_tuyen_fkey`         | FOREIGN KEY | `FOREIGN KEY (tuyen_id) REFERENCES tuyen(id)`                                                                              | Tham chiếu `tuyen`.                                                                           |
| `chuyen_xe_fkey`            | FOREIGN KEY | `FOREIGN KEY (xe_id) REFERENCES xe(id)`                                                                                    | Tham chiếu `xe`. Cột xe_id được trống (chuyến nháp, chuyến hủy).                              |
| `chuyen_xe_khong_chong_gio` | EXCLUDE     | `EXCLUDE USING gist (xe_id WITH =, tstzrange(gio_khoi_hanh, gio_den_du_kien) WITH &&) WHERE ((trang_thai <> 'cancelled'))` | Một xe không có hai chuyến (chưa hủy) trùng khoảng thời gian chạy. Dùng extension btree_gist. |
| `chuyen_gia_ve_check`       | CHECK       | `CHECK (gia_ve > 0)`                                                                                                       | Giá vé dương.                                                                                 |
| `chuyen_gio_check`          | CHECK       | `CHECK (gio_den_du_kien > gio_khoi_hanh)`                                                                                  | Giờ đến sau giờ khởi hành.                                                                    |
| `chuyen_ly_do_huy_check`    | CHECK       | `CHECK ((trang_thai <> 'cancelled') OR (ly_do_huy IS NOT NULL))`                                                           | Chuyến bị hủy phải có lý do.                                                                  |
| `chuyen_trang_thai_check`   | CHECK       | `CHECK (trang_thai IN ('draft', 'active', 'cancelled', 'departed', 'completed'))`                                          | trang_thai chỉ nhận 5 giá trị của vòng đời chuyến.                                            |
| `chuyen_xe_bat_buoc_check`  | CHECK       | `CHECK ((trang_thai IN ('draft', 'cancelled')) OR (xe_id IS NOT NULL))`                                                    | Chuyến đã mở bán, đã chạy hay đã xong phải có xe.                                             |

### 5.2.11. `chuyen_diem_dung` (chuyen, Trúc Đào)

Điểm dừng của một chuyến, chép từ điểm dừng của tuyến khi tạo chuyến.

| Cột           | Kiểu        | Khóa | Bắt buộc | Mặc định           | Ý nghĩa                                                                     |
| ------------- | ----------- | ---- | -------- | ------------------ | --------------------------------------------------------------------------- |
| `id`          | integer     | PK   | NOT NULL | tự tăng (IDENTITY) | Mã điểm dừng của chuyến. Đặt chỗ trỏ vào cột này làm điểm đón/trả.          |
| `chuyen_id`   | integer     | FK   | NOT NULL |                    | Chuyến. Xóa chuyến thì xóa luôn các điểm dừng.                              |
| `diem_id`     | integer     | FK   | NOT NULL |                    | Điểm đón/trả.                                                               |
| `thu_tu`      | integer     |      | NOT NULL |                    | Thứ tự điểm trên chuyến, từ 1.                                              |
| `gio_du_kien` | timestamptz |      | NOT NULL |                    | Giờ xe dự kiến tới điểm, tính từ giờ khởi hành và phut_tu_luc_di của tuyến. |
| `loai`        | text        |      | NOT NULL | 'ca_hai'           | Tại điểm này: đón (don), trả (tra) hay cả hai (ca_hai).                     |

Ràng buộc:

| Tên                             | Loại        | Định nghĩa                                                        | Ý nghĩa                                                  |
| ------------------------------- | ----------- | ----------------------------------------------------------------- | -------------------------------------------------------- |
| `chuyen_diem_dung_pkey`         | PRIMARY KEY | `PRIMARY KEY (id)`                                                | Khóa chính.                                              |
| `chuyen_diem_dung_diem_key`     | UNIQUE      | `UNIQUE (chuyen_id, diem_id)`                                     | Một chuyến không dừng hai lần ở cùng một điểm.           |
| `chuyen_diem_dung_thu_tu_key`   | UNIQUE      | `UNIQUE (chuyen_id, thu_tu)`                                      | Không có hai điểm cùng thứ tự trên một chuyến.           |
| `chuyen_diem_dung_chuyen_fkey`  | FOREIGN KEY | `FOREIGN KEY (chuyen_id) REFERENCES chuyen(id) ON DELETE CASCADE` | Tham chiếu `chuyen`. Xóa dòng cha thì xóa luôn dòng này. |
| `chuyen_diem_dung_diem_fkey`    | FOREIGN KEY | `FOREIGN KEY (diem_id) REFERENCES diem_don_tra(id)`               | Tham chiếu `diem_don_tra`.                               |
| `chuyen_diem_dung_loai_check`   | CHECK       | `CHECK (loai IN ('don', 'tra', 'ca_hai'))`                        | loai chỉ nhận don, tra, ca_hai.                          |
| `chuyen_diem_dung_thu_tu_check` | CHECK       | `CHECK (thu_tu > 0)`                                              | Thứ tự từ 1.                                             |

### 5.2.12. `dat_cho` (dat-ve, Thịnh)

Một lần đặt vé: giữ ghế, thanh toán, hủy.

| Cột                       | Kiểu          | Khóa | Bắt buộc | Mặc định           | Ý nghĩa                                                                                         |
| ------------------------- | ------------- | ---- | -------- | ------------------ | ----------------------------------------------------------------------------------------------- |
| `id`                      | integer       | PK   | NOT NULL | tự tăng (IDENTITY) | Mã đặt chỗ (nội bộ).                                                                            |
| `ma_dat_cho`              | char(8)       |      | NOT NULL |                    | Mã đặt chỗ đưa cho khách để tra cứu: 8 ký tự A–Z, 0–9.                                          |
| `chuyen_id`               | integer       | FK   | NOT NULL |                    | Chuyến được đặt.                                                                                |
| `nguoi_dung_id`           | integer       | FK   |          |                    | Người đặt nếu đã đăng nhập. Trống với khách không đăng nhập.                                    |
| `ho_ten`                  | text          |      |          |                    | Họ tên người liên hệ của lần đặt.                                                               |
| `so_dien_thoai`           | text          |      |          |                    | Số điện thoại liên hệ của lần đặt.                                                              |
| `email`                   | text          |      |          |                    | Email nhận vé của lần đặt.                                                                      |
| `diem_don_id`             | integer       | FK   |          |                    | Điểm đón, là một điểm dừng của chính chuyến này.                                                |
| `diem_tra_id`             | integer       | FK   |          |                    | Điểm trả, khác điểm đón.                                                                        |
| `tong_tien`               | numeric(12,0) |      | NOT NULL | 0                  | Tổng tiền (đồng), bằng tổng giá các vé.                                                         |
| `trang_thai`              | text          |      | NOT NULL | 'pending'          | pending, paid, cancelled, expired hoặc checked_in.                                              |
| `giu_den`                 | timestamptz   |      |          |                    | Hạn giữ ghế, 10 phút sau khi giữ. Bắt buộc khi pending.                                         |
| `huy_luc`                 | timestamptz   |      |          |                    | Thời điểm hủy.                                                                                  |
| `ly_do_huy`               | text          |      |          |                    | Lý do hủy.                                                                                      |
| `so_tien_hoan`            | numeric(12,0) |      | NOT NULL | 0                  | Số tiền hoàn khi hủy, từ 0 đến tong_tien.                                                       |
| `tao_luc`                 | timestamptz   |      | NOT NULL | now()              | Thời điểm tạo dòng.                                                                             |
| `cap_nhat_luc`            | timestamptz   |      | NOT NULL | now()              | Thời điểm sửa gần nhất, trigger tự cập nhật trước mỗi UPDATE.                                   |
| `ma_huy_vang_lai_bam`     | char(64)      |      |          |                    | Băm SHA-256 của mã xác nhận hủy gửi qua email cho khách không đăng nhập. CSDL không lưu mã gốc. |
| `ma_huy_vang_lai_het_han` | timestamptz   |      |          |                    | Hạn dùng của mã xác nhận hủy.                                                                   |
| `ma_huy_vang_lai_ly_do`   | text          |      |          |                    | Lý do hủy khách đã nhập, chờ xác nhận.                                                          |

Ràng buộc:

| Tên                             | Loại        | Định nghĩa                                                                                                                                                                                                                                                                                                                                                                      | Ý nghĩa                                                                                      |
| ------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `dat_cho_pkey`                  | PRIMARY KEY | `PRIMARY KEY (id)`                                                                                                                                                                                                                                                                                                                                                              | Khóa chính.                                                                                  |
| `dat_cho_id_chuyen_key`         | UNIQUE      | `UNIQUE (id, chuyen_id)`                                                                                                                                                                                                                                                                                                                                                        | Không thêm ràng buộc mới (id đã là khóa chính), chỉ để làm đích cho khóa ngoại kép từ ve.    |
| `dat_cho_ma_dat_cho_key`        | UNIQUE      | `UNIQUE (ma_dat_cho)`                                                                                                                                                                                                                                                                                                                                                           | Mã đặt chỗ không trùng; trang tra cứu vé tìm theo cột này.                                   |
| `dat_cho_chuyen_id_fkey`        | FOREIGN KEY | `FOREIGN KEY (chuyen_id) REFERENCES chuyen(id)`                                                                                                                                                                                                                                                                                                                                 | Tham chiếu `chuyen`.                                                                         |
| `dat_cho_diem_don_id_fkey`      | FOREIGN KEY | `FOREIGN KEY (diem_don_id) REFERENCES chuyen_diem_dung(id)`                                                                                                                                                                                                                                                                                                                     | Tham chiếu `chuyen_diem_dung`.                                                               |
| `dat_cho_diem_tra_id_fkey`      | FOREIGN KEY | `FOREIGN KEY (diem_tra_id) REFERENCES chuyen_diem_dung(id)`                                                                                                                                                                                                                                                                                                                     | Tham chiếu `chuyen_diem_dung`.                                                               |
| `dat_cho_nguoi_dung_id_fkey`    | FOREIGN KEY | `FOREIGN KEY (nguoi_dung_id) REFERENCES nguoi_dung(id)`                                                                                                                                                                                                                                                                                                                         | Tham chiếu `nguoi_dung`. Được trống (khách không đăng nhập).                                 |
| `dat_cho_diem_khac_nhau_check`  | CHECK       | `CHECK ((diem_don_id IS NULL) OR (diem_tra_id IS NULL) OR (diem_don_id <> diem_tra_id))`                                                                                                                                                                                                                                                                                        | Điểm đón khác điểm trả.                                                                      |
| `dat_cho_giu_den_check`         | CHECK       | `CHECK ((trang_thai <> 'pending') OR (giu_den IS NOT NULL))`                                                                                                                                                                                                                                                                                                                    | Đặt chỗ đang giữ ghế phải có hạn giữ.                                                        |
| `dat_cho_hoan_tien_check`       | CHECK       | `CHECK ((so_tien_hoan >= 0) AND (so_tien_hoan <= tong_tien))`                                                                                                                                                                                                                                                                                                                   | Tiền hoàn không âm và không vượt tổng tiền.                                                  |
| `dat_cho_ma_hop_le_check`       | CHECK       | `CHECK (ma_dat_cho ~ '^[A-Z0-9]{8}$')`                                                                                                                                                                                                                                                                                                                                          | Mã đặt chỗ đúng 8 ký tự A–Z, 0–9.                                                            |
| `dat_cho_ma_huy_vang_lai_check` | CHECK       | `CHECK (((ma_huy_vang_lai_bam IS NULL) AND (ma_huy_vang_lai_het_han IS NULL) AND (ma_huy_vang_lai_ly_do IS NULL)) OR ((ma_huy_vang_lai_bam IS NOT NULL) AND (ma_huy_vang_lai_bam ~ '^[0-9a-f]{64}$') AND (ma_huy_vang_lai_het_han IS NOT NULL) AND (ma_huy_vang_lai_ly_do IS NOT NULL) AND ((length(ma_huy_vang_lai_ly_do) >= 1) AND (length(ma_huy_vang_lai_ly_do) <= 500))))` | Ba cột mã hủy cùng trống hoặc cùng có giá trị; băm đúng 64 ký tự hex, lý do 1 đến 500 ký tự. |
| `dat_cho_tong_tien_check`       | CHECK       | `CHECK (tong_tien >= 0)`                                                                                                                                                                                                                                                                                                                                                        | Tổng tiền không âm.                                                                          |
| `dat_cho_trang_thai_check`      | CHECK       | `CHECK (trang_thai IN ('pending', 'paid', 'cancelled', 'expired', 'checked_in'))`                                                                                                                                                                                                                                                                                               | trang_thai chỉ nhận 5 giá trị của vòng đời đặt chỗ.                                          |

### 5.2.13. `ve` (dat-ve, Thịnh)

Mỗi ghế của một lần đặt là một vé.

| Cột            | Kiểu          | Khóa | Bắt buộc | Mặc định           | Ý nghĩa                                                        |
| -------------- | ------------- | ---- | -------- | ------------------ | -------------------------------------------------------------- |
| `id`           | integer       | PK   | NOT NULL | tự tăng (IDENTITY) | Mã vé.                                                         |
| `dat_cho_id`   | integer       | FK   | NOT NULL |                    | Đặt chỗ chứa vé.                                               |
| `chuyen_id`    | integer       | FK   | NOT NULL |                    | Chuyến của vé, luôn trùng chuyến của đặt chỗ (khóa ngoại kép). |
| `ma_ghe`       | text          |      | NOT NULL |                    | Mã ghế trong sơ đồ của xe chạy chuyến.                         |
| `gia`          | numeric(12,0) |      | NOT NULL |                    | Giá vé tại lúc đặt (đồng).                                     |
| `trang_thai`   | text          |      | NOT NULL | 'pending'          | pending, paid, cancelled, expired hoặc checked_in.             |
| `checkin_luc`  | timestamptz   |      |          |                    | Thời điểm soát vé.                                             |
| `checkin_boi`  | integer       | FK   |          |                    | Người soát vé.                                                 |
| `tao_luc`      | timestamptz   |      | NOT NULL | now()              | Thời điểm tạo dòng.                                            |
| `cap_nhat_luc` | timestamptz   |      | NOT NULL | now()              | Thời điểm sửa gần nhất, trigger tự cập nhật trước mỗi UPDATE.  |

Ràng buộc:

| Tên                                  | Loại                      | Định nghĩa                                                                         | Ý nghĩa                                                                      |
| ------------------------------------ | ------------------------- | ---------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `ve_pkey`                            | PRIMARY KEY               | `PRIMARY KEY (id)`                                                                 | Khóa chính.                                                                  |
| `ve_dat_cho_ma_ghe_key`              | UNIQUE                    | `UNIQUE (dat_cho_id, ma_ghe)`                                                      | Một ghế chỉ có một vé trong một đặt chỗ.                                     |
| `ve_checkin_boi_fkey`                | FOREIGN KEY               | `FOREIGN KEY (checkin_boi) REFERENCES nguoi_dung(id)`                              | Tham chiếu `nguoi_dung`. Được trống khi vé chưa soát.                        |
| `ve_dat_cho_chuyen_fkey`             | FOREIGN KEY               | `FOREIGN KEY (dat_cho_id, chuyen_id) REFERENCES dat_cho(id, chuyen_id)`            | Tham chiếu `dat_cho`. Khóa ngoại kép: vé luôn thuộc đúng chuyến của đặt chỗ. |
| `ve_gia_check`                       | CHECK                     | `CHECK (gia >= 0)`                                                                 | Giá vé không âm.                                                             |
| `ve_ma_ghe_check`                    | CHECK                     | `CHECK (length(trim(ma_ghe)) > 0)`                                                 | Mã ghế không rỗng.                                                           |
| `ve_trang_thai_check`                | CHECK                     | `CHECK (trang_thai IN ('pending', 'paid', 'cancelled', 'expired', 'checked_in'))`  | trang_thai chỉ nhận 5 giá trị, giống đặt chỗ.                                |
| `ve_chuyen_ma_ghe_dang_hieu_luc_idx` | UNIQUE INDEX có điều kiện | `UNIQUE (chuyen_id, ma_ghe) WHERE trang_thai IN ('pending', 'paid', 'checked_in')` | Hai vé còn hiệu lực không trùng ghế trên một chuyến.                         |

### 5.2.14. `thanh_toan` (dat-ve, Thịnh)

Các lần thanh toán (thành công hoặc thất bại) của một đặt chỗ.

| Cột            | Kiểu          | Khóa | Bắt buộc | Mặc định           | Ý nghĩa                                           |
| -------------- | ------------- | ---- | -------- | ------------------ | ------------------------------------------------- |
| `id`           | integer       | PK   | NOT NULL | tự tăng (IDENTITY) | Mã lần thanh toán.                                |
| `dat_cho_id`   | integer       | FK   | NOT NULL |                    | Đặt chỗ được thanh toán.                          |
| `so_tien`      | numeric(12,0) |      | NOT NULL |                    | Số tiền (đồng), lớn hơn 0.                        |
| `phuong_thuc`  | text          |      | NOT NULL |                    | Phương thức thanh toán. Cổng giả lập ghi gia_lap. |
| `ma_giao_dich` | text          |      |          |                    | Mã giao dịch của cổng thanh toán, không trùng.    |
| `ket_qua`      | text          |      | NOT NULL |                    | thanh_cong hoặc that_bai.                         |
| `luc`          | timestamptz   |      | NOT NULL | now()              | Thời điểm thanh toán.                             |

Ràng buộc:

| Tên                                 | Loại                      | Định nghĩa                                         | Ý nghĩa                                        |
| ----------------------------------- | ------------------------- | -------------------------------------------------- | ---------------------------------------------- |
| `thanh_toan_pkey`                   | PRIMARY KEY               | `PRIMARY KEY (id)`                                 | Khóa chính.                                    |
| `thanh_toan_ma_giao_dich_key`       | UNIQUE                    | `UNIQUE (ma_giao_dich)`                            | Một giao dịch của cổng chỉ ghi một lần.        |
| `thanh_toan_dat_cho_id_fkey`        | FOREIGN KEY               | `FOREIGN KEY (dat_cho_id) REFERENCES dat_cho(id)`  | Tham chiếu `dat_cho`.                          |
| `thanh_toan_ket_qua_check`          | CHECK                     | `CHECK (ket_qua IN ('thanh_cong', 'that_bai'))`    | ket_qua chỉ nhận thanh_cong, that_bai.         |
| `thanh_toan_phuong_thuc_check`      | CHECK                     | `CHECK (length(trim(phuong_thuc)) > 0)`            | Phương thức không rỗng.                        |
| `thanh_toan_so_tien_check`          | CHECK                     | `CHECK (so_tien > 0)`                              | Số tiền dương.                                 |
| `thanh_toan_mot_lan_thanh_cong_idx` | UNIQUE INDEX có điều kiện | `UNIQUE (dat_cho_id) WHERE ket_qua = 'thanh_cong'` | Mỗi đặt chỗ chỉ một lần thanh toán thành công. |

### 5.2.15. `dat_cho_lich_su` (dat-ve, Thịnh)

Nhật ký đổi trạng thái của đặt chỗ, do trigger ghi.

| Cột             | Kiểu        | Khóa | Bắt buộc | Mặc định           | Ý nghĩa                                                     |
| --------------- | ----------- | ---- | -------- | ------------------ | ----------------------------------------------------------- |
| `id`            | integer     | PK   | NOT NULL | tự tăng (IDENTITY) | Mã dòng lịch sử.                                            |
| `dat_cho_id`    | integer     | FK   | NOT NULL |                    | Đặt chỗ. Xóa đặt chỗ thì xóa luôn lịch sử.                  |
| `trang_thai`    | text        |      | NOT NULL |                    | Trạng thái mới.                                             |
| `trang_thai_cu` | text        |      |          |                    | Trạng thái trước đó. Trống ở dòng tạo đặt chỗ.              |
| `ghi_chu`       | text        |      | NOT NULL | ''                 | Mô tả do trigger ghi, ví dụ Đã thanh toán, Hết hạn giữ chỗ. |
| `luc`           | timestamptz |      | NOT NULL | now()              | Thời điểm đổi trạng thái.                                   |

Ràng buộc:

| Tên                                | Loại        | Định nghĩa                                                                        | Ý nghĩa                                                   |
| ---------------------------------- | ----------- | --------------------------------------------------------------------------------- | --------------------------------------------------------- |
| `dat_cho_lich_su_pkey`             | PRIMARY KEY | `PRIMARY KEY (id)`                                                                | Khóa chính.                                               |
| `dat_cho_lich_su_dat_cho_id_fkey`  | FOREIGN KEY | `FOREIGN KEY (dat_cho_id) REFERENCES dat_cho(id) ON DELETE CASCADE`               | Tham chiếu `dat_cho`. Xóa dòng cha thì xóa luôn dòng này. |
| `dat_cho_lich_su_trang_thai_check` | CHECK       | `CHECK (trang_thai IN ('pending', 'paid', 'cancelled', 'expired', 'checked_in'))` | trang_thai chỉ nhận 5 giá trị, giống đặt chỗ.             |

## 5.3. Trigger và hàm

| Trigger                          | Bảng                                                                                                  | Khi nào                                          | Việc                                                                                                                                                                          |
| -------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ben_xe_dong_bo_tinh_diem`       | `ben_xe`                                                                                              | AFTER UPDATE OF tinh_thanh, khi tỉnh thật sự đổi | Gọi `dong_bo_tinh_diem_cua_ben()`: đổi tỉnh của bến thì đổi luôn tỉnh của các điểm đón/trả thuộc bến.                                                                         |
| `dat_cho_ghi_lich_su_trang_thai` | `dat_cho`                                                                                             | AFTER INSERT OR UPDATE OF trang_thai             | Gọi `ghi_lich_su_trang_thai_dat_cho()`: ghi một dòng vào `dat_cho_lich_su` khi tạo đặt chỗ và mỗi lần trạng thái đổi. Cùng giao dịch, nên ROLLBACK thì dòng lịch sử cũng mất. |
| `<tên bảng>_cap_nhat_luc`        | 9 bảng: `ben_xe`, `chuyen`, `dat_cho`, `diem_don_tra`, `nguoi_dung`, `so_do_ghe`, `tuyen`, `ve`, `xe` | BEFORE UPDATE                                    | Gọi `dat_cap_nhat_luc()`: gán `cap_nhat_luc = now()`.                                                                                                                         |

| Hàm                                 | Trả về    | Việc                                                                    |
| ----------------------------------- | --------- | ----------------------------------------------------------------------- |
| `dbp_tong_tien_ve(p_dat_cho_id)`    | `numeric` | Tổng giá các vé của một đặt chỗ, dùng đối chiếu với `dat_cho.tong_tien` |
| `dbp_lich_su_dat_cho(p_dat_cho_id)` | bảng      | Lịch sử trạng thái của một đặt chỗ, mới nhất trước                      |
| `bo_dau(chuoi)`                     | `text`    | Bỏ dấu tiếng Việt và đổi về chữ thường để tìm kiếm không dấu            |

Hai hàm `dbp_` và trigger ghi lịch sử được trình bày chi tiết ở mục 6.

## 5.4. Chỉ mục

PostgreSQL tự tạo chỉ mục cho mỗi PRIMARY KEY và UNIQUE, nhưng **không** tự tạo cho khóa ngoại. Thiếu chỉ mục ở cột khóa ngoại thì mỗi lần xóa dòng cha, CSDL phải quét cả bảng con để kiểm tra. Vì vậy phần lớn chỉ mục dưới đây nằm trên cột khóa ngoại. Mã trang (K02, Q07...) xem bảng ở mục 2.3.

### 5.4.1. Chỉ mục tạo thêm bằng CREATE INDEX

| Chỉ mục                              | Bảng               | Định nghĩa                                                                    | Lý do                                                                                                                                              | Truy vấn được lợi                                                                                                                       | Nơi có truy vấn                             |
| ------------------------------------ | ------------------ | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| `ben_xe_ten_bo_dau_idx`              | `ben_xe`           | `(bo_dau(ten))`                                                               | Dự định để tìm bến theo tên không dấu.                                                                                                             | **Chưa truy vấn nào dùng được**, xem nhận xét 1.                                                                                        | `danh-muc/truy-van.js`                      |
| `chuyen_gio_khoi_hanh_idx`           | `chuyen`           | `(gio_khoi_hanh)`                                                             | Lọc theo giờ khởi hành, không cần tuyến.                                                                                                           | Tác vụ mỗi phút chuyển chuyến đã đến giờ sang departed (`trang_thai = 'active' AND gio_khoi_hanh <= now()`); các chuyến sắp chạy ở Q01. | `chuyen/truy-van.js`, `bao-cao/truy-van.js` |
| `chuyen_tuyen_gio_idx`               | `chuyen`           | `(tuyen_id, gio_khoi_hanh)`                                                   | Tìm chuyến của một tuyến theo giờ chạy.                                                                                                            | Trang tìm chuyến K02; kiểm tra chuyến trùng tuyến, trùng giờ khi lập lịch hàng loạt (Q06). Xem nhận xét 3.                              | `chuyen/truy-van.js`                        |
| `chuyen_diem_dung_diem_idx`          | `chuyen_diem_dung` | `(diem_id)`                                                                   | Cột khóa ngoại tới diem_don_tra.                                                                                                                   | Chỉ phục vụ kiểm tra khóa ngoại khi xóa điểm đón/trả.                                                                                   | `DELETE FROM diem_don_tra`                  |
| `dat_cho_chuyen_trang_thai_idx`      | `dat_cho`          | `(chuyen_id, trang_thai)`                                                     | Cột khóa ngoại tới chuyen, thêm trang_thai.                                                                                                        | Lấy các đặt chỗ còn hiệu lực của một chuyến khi hủy chuyến; lọc đặt chỗ theo chuyến ở Q07.                                              | `dat-ve/dung-chung.js`, `dat-ve/q07.js`     |
| `dat_cho_nguoi_dung_idx`             | `dat_cho`          | `(nguoi_dung_id)`                                                             | Cột khóa ngoại tới nguoi_dung.                                                                                                                     | Lịch sử đặt vé của một khách (T06).                                                                                                     | `dat-ve/dung-chung.js`                      |
| `dat_cho_pending_het_han_idx`        | `dat_cho`          | `(giu_den) WHERE (trang_thai = 'pending')`                                    | Chỉ mục có điều kiện, chỉ chứa đặt chỗ đang pending nên rất nhỏ.                                                                                   | Tác vụ mỗi phút tìm đặt chỗ giữ ghế quá hạn (`trang_thai = 'pending' AND giu_den <= now()`).                                            | `dat-ve/tac-vu.js`                          |
| `dat_cho_lich_su_dat_cho_luc_idx`    | `dat_cho_lich_su`  | `(dat_cho_id, luc DESC, id DESC)`                                             | Cột khóa ngoại tới dat_cho, kèm thứ tự mới nhất trước (luc DESC, id DESC).                                                                         | Hàm `dbp_lich_su_dat_cho` và chi tiết đặt chỗ Q07: đọc ra đã đúng thứ tự, không phải sắp xếp.                                           | `dat-ve/q07.js`, migration 440              |
| `diem_don_tra_ben_xe_idx`            | `diem_don_tra`     | `(ben_xe_id)`                                                                 | Cột khóa ngoại tới ben_xe.                                                                                                                         | Lấy và đếm các điểm của một bến (Q02, API bến xe); kiểm tra khóa ngoại khi xóa bến.                                                     | `danh-muc/truy-van.js`                      |
| `ma_xac_thuc_nguoi_dung_id_idx`      | `ma_xac_thuc`      | `(nguoi_dung_id, loai)`                                                       | Cột khóa ngoại tới nguoi_dung, thêm cột loai.                                                                                                      | Xóa mã cũ cùng loại trước khi cấp mã mới (T02, T04); xóa theo người dùng (ON DELETE CASCADE).                                           | `tai-khoan/truy-van.js`                     |
| `nguoi_dung_ben_xe_id_idx`           | `nguoi_dung`       | `(ben_xe_id)`                                                                 | Cột khóa ngoại tới ben_xe.                                                                                                                         | Chỉ phục vụ kiểm tra khóa ngoại khi xóa bến: bến còn nhân viên thì không xóa được.                                                      | `DELETE FROM ben_xe`                        |
| `nguoi_dung_email_key`               | `nguoi_dung`       | `(lower(email))`                                                              | UNIQUE trên biểu thức lower(email): không trùng email, không phân biệt hoa thường.                                                                 | Đăng nhập, quên mật khẩu, kiểm tra email đã dùng khi đăng ký (`WHERE lower(email) = lower($1)`).                                        | `tai-khoan/truy-van.js`                     |
| `thanh_toan_dat_cho_idx`             | `thanh_toan`       | `(dat_cho_id)`                                                                | Cột khóa ngoại tới dat_cho.                                                                                                                        | Lấy mọi lần thanh toán, kể cả thất bại, của một đặt chỗ (Q07, API chi tiết đặt chỗ).                                                    | `dat-ve/q07.js`                             |
| `thanh_toan_mot_lan_thanh_cong_idx`  | `thanh_toan`       | `(dat_cho_id) WHERE (ket_qua = 'thanh_cong')`                                 | UNIQUE có điều kiện: một đặt chỗ chỉ có một lần thanh toán thành công.                                                                             | Là ràng buộc nhiều hơn là tăng tốc: bấm thanh toán hai lần (K06) thì lần sau bị CSDL chặn.                                              | `dat-ve/k06.js`                             |
| `tuyen_ben_den_idx`                  | `tuyen`            | `(ben_den_id)`                                                                | Cột khóa ngoại tới ben_xe.                                                                                                                         | Đếm tuyến đến một bến (`GET /api/v1/ben-xe/:id`); kiểm tra khóa ngoại khi xóa bến.                                                      | `danh-muc/truy-van.js`                      |
| `tuyen_ben_di_idx`                   | `tuyen`            | `(ben_di_id)`                                                                 | Cột khóa ngoại tới ben_xe.                                                                                                                         | Đếm tuyến xuất phát từ một bến (`GET /api/v1/ben-xe/:id`); kiểm tra khóa ngoại khi xóa bến.                                             | `danh-muc/truy-van.js`                      |
| `tuyen_diem_dung_diem_idx`           | `tuyen_diem_dung`  | `(diem_id)`                                                                   | Cột khóa ngoại tới diem_don_tra.                                                                                                                   | Đếm số tuyến đi qua một điểm (Q02); kiểm tra khóa ngoại khi xóa điểm.                                                                   | `danh-muc/truy-van.js`                      |
| `ve_chuyen_ma_ghe_dang_hieu_luc_idx` | `ve`               | `(chuyen_id, ma_ghe) WHERE (trang_thai IN ('pending', 'paid', 'checked_in'))` | UNIQUE có điều kiện: mỗi ghế trên một chuyến chỉ có một vé pending, paid hoặc checked_in. Vé đã hủy hoặc hết hạn không tính, nên ghế bán lại được. | Chặn hai người giữ cùng ghế ngay trong CSDL (K04); tra các ghế đã có người của một chuyến.                                              | `dat-ve/truy-van.js`                        |
| `ve_chuyen_trang_thai_idx`           | `ve`               | `(chuyen_id, trang_thai)`                                                     | Đếm vé theo chuyến và trạng thái.                                                                                                                  | View bc_lap_day; đếm vé đã bán, đã soát của các chuyến trong ngày (N01, N02).                                                           | `soat-ve/truy-van.js`, view `bc_lap_day`    |
| `ve_dat_cho_idx`                     | `ve`               | `(dat_cho_id)`                                                                | Cột đầu của khóa ngoại kép tới dat_cho.                                                                                                            | Lấy các vé của một đặt chỗ (K05, K06, K07, Q07). Xem nhận xét 2.                                                                        | `dat-ve/*.js`                               |
| `xe_so_do_ghe_idx`                   | `xe`               | `(so_do_ghe_id)`                                                              | Cột khóa ngoại tới so_do_ghe.                                                                                                                      | Đếm và liệt kê xe đang dùng một sơ đồ (Q04); kiểm tra khóa ngoại khi xóa sơ đồ.                                                         | `danh-muc/truy-van.js`                      |

### 5.4.2. Chỉ mục do ràng buộc tạo ra, có truy vấn dùng tới

| Tên ràng buộc                 | Bảng               | Cấu trúc                                                     | Truy vấn được lợi                                                                                          |
| ----------------------------- | ------------------ | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `chuyen_xe_khong_chong_gio`   | `chuyen`           | GiST trên (xe_id, tstzrange(gio_khoi_hanh, gio_den_du_kien)) | Chặn một xe chạy hai chuyến chồng giờ. Cột khóa ngoại xe_id không có chỉ mục riêng.                        |
| `dat_cho_ma_dat_cho_key`      | `dat_cho`          | B-tree trên ma_dat_cho                                       | Mọi trang mở theo mã đặt chỗ: K05, K06, K07, K08 và API đặt chỗ (`WHERE ma_dat_cho = $1`). Xem nhận xét 4. |
| `ma_xac_thuc_token_bam_key`   | `ma_xac_thuc`      | B-tree trên token_bam                                        | Mở link xác thực email (T02) và đặt lại mật khẩu (T04): băm mã trong link rồi tìm.                         |
| `tuyen_diem_dung_thu_tu_key`  | `tuyen_diem_dung`  | B-tree trên (tuyen_id, thu_tu)                               | Lấy điểm dừng của một tuyến theo thứ tự (Q03, khi tạo chuyến); kiêm chỉ mục cho khóa ngoại tuyen_id.       |
| `chuyen_diem_dung_thu_tu_key` | `chuyen_diem_dung` | B-tree trên (chuyen_id, thu_tu)                              | Lấy điểm đón/trả của một chuyến theo thứ tự (K03, K05); kiêm chỉ mục cho khóa ngoại chuyen_id.             |
| `so_do_ghe_vi_tri_ma_ghe_key` | `so_do_ghe_vi_tri` | B-tree trên (so_do_id, ma_ghe)                               | Vẽ sơ đồ ghế của một xe (K04); kiêm chỉ mục cho khóa ngoại so_do_id.                                       |
| `ve_dat_cho_ma_ghe_key`       | `ve`               | B-tree trên (dat_cho_id, ma_ghe)                             | Lấy các vé của một đặt chỗ, sắp theo mã ghế.                                                               |

### 5.4.3. Nhận xét

Mỗi chỉ mục ở 5.4.1 đã được đối chiếu với truy vấn trong `backend/` và thử bằng `EXPLAIN` (tắt Seq Scan vì dữ liệu mẫu nhỏ: 401 chuyến, 302 đặt chỗ).

1. `ben_xe_ten_bo_dau_idx` không được dùng. Truy vấn tìm bến viết `bo_dau(ten) LIKE '%' || ... || '%'`; mẫu bắt đầu bằng `%` thì B-tree không dùng được, `EXPLAIN` vẫn ra Seq Scan. Với vài chục bến thì tốc độ không đáng lo. Có thể bỏ chỉ mục, hoặc đổi sang GIN với extension `pg_trgm`.
2. `ve_dat_cho_idx` trùng vai trò với UNIQUE `ve_dat_cho_ma_ghe_key (dat_cho_id, ma_ghe)`, vì cột đầu của chỉ mục đó đã là `dat_cho_id`. Bỏ đi thì ghi vé nhanh hơn một chút.
3. Trang tìm chuyến lọc ngày bằng `(gio_khoi_hanh AT TIME ZONE ...)::date = $2`. Điều kiện này tính trên biểu thức nên không dùng được cột giờ của `chuyen_tuyen_gio_idx`. Viết thành khoảng `gio_khoi_hanh >= đầu ngày AND gio_khoi_hanh < đầu ngày hôm sau` thì dùng được cả hai cột.
4. Chi tiết đặt chỗ ở Q07 tìm bằng `UPPER(TRIM(ma_dat_cho)) = $1`, nên không dùng được UNIQUE của `ma_dat_cho` và phải quét cả bảng. Chuẩn hóa mã ở ứng dụng rồi so sánh thẳng `ma_dat_cho = $1` thì dùng được.
5. `dat_cho.diem_don_id`, `dat_cho.diem_tra_id`, `ve.checkin_boi` và `chuyen.xe_id` là khóa ngoại chưa có chỉ mục B-tree. Chấp nhận được vì hiếm khi xóa dòng cha và không trang nào tìm theo ba cột đầu.

## 5.5. View báo cáo

| View           | Cột                                                  | Ý nghĩa                                                                                                                         | Nơi dùng                                                                                     |
| -------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `bc_doanh_thu` | `ngay`, `tuyen_id`, `doanh_thu`, `so_ve`             | Mỗi lần thanh toán thành công một dòng: ngày thanh toán (giờ Việt Nam), tuyến, tiền đã trả trừ tiền hoàn, số vé paid/checked_in | Q01, Q12; `GET /api/v1/bao-cao/doanh-thu-theo-tuyen`, `GET /api/v1/bao-cao/ve-ban-theo-ngay` |
| `bc_lap_day`   | `ngay`, `tuyen_id`, `chuyen_id`, `tong_ghe`, `so_ve` | Mỗi chuyến departed/completed một dòng: tổng ghế theo sơ đồ của xe và số vé đã bán, để tính tỉ lệ lấp đầy                       | Q01, Q12; `GET /api/v1/bao-cao/lap-day-theo-tuyen`                                           |
