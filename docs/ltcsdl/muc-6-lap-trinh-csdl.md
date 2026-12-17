# Mục 6. Lập trình phía CSDL

> Bản ghép ngày 15/12/2026 từ migration và ví dụ của Thịnh, phần bến xe của Phúc, cùng phần view và giao dịch của Trúc Đào.

Đặc tả yêu cầu ít nhất 2 hàm hoặc thủ tục và 1 trigger. Nhóm có 2 hàm nghiệp vụ và 2 trigger nghiệp vụ, ngoài ra trình bày thêm view và giao dịch.

| Mục   | Đối tượng                           | Loại            | Migration | Người viết |
| ----- | ----------------------------------- | --------------- | --------- | ---------- |
| 6.1.1 | `dbp_tong_tien_ve(p_dat_cho_id)`    | Hàm             | 440       | Thịnh      |
| 6.1.2 | `dbp_lich_su_dat_cho(p_dat_cho_id)` | Hàm trả về bảng | 440       | Thịnh      |
| 6.2.1 | `dat_cho_ghi_lich_su_trang_thai`    | Trigger         | 410       | Thịnh      |
| 6.2.2 | `ben_xe_dong_bo_tinh_diem`          | Trigger         | 110       | Phúc       |
| 6.3   | `bc_doanh_thu`, `bc_lap_day`        | View            | 600       | Trúc Đào   |
| 6.4.1 | Giữ ghế                             | Giao dịch       |           | Thịnh      |
| 6.4.2 | Thêm bến xe                         | Giao dịch       |           | Phúc       |
| 6.4.3 | Thêm chuyến                         | Giao dịch       |           | Trúc Đào   |

Giao dịch nằm ở mã backend nên không phải là đối tượng trong CSDL. Nhóm trình bày ở đây vì đề tài phải có ít nhất một quy trình cần giao dịch, và giữ ghế là quy trình đó.

CSDL còn có hàm tiện ích `bo_dau` (tìm kiếm không dấu) và trigger `<tên bảng>_cap_nhat_luc` (ghi giờ sửa gần nhất), liệt kê ở mục 5.3.

## 6.1. Hàm

### 6.1.1. Hàm `dbp_tong_tien_ve`

Hàm nhận `p_dat_cho_id integer`, trả `numeric` bằng tổng giá vé của đơn. Hàm cộng cả vé đã hủy để giữ nguyên giá lịch sử và trả 0 nếu đơn chưa có vé. Phép tổng hợp ở PostgreSQL giúp các luồng đọc dùng cùng một cách tính. Kịch bản tạo một đơn một vé, gọi `dbp_tong_tien_ve(id)` và nhận **380.000 đồng**. [Mã nguồn hàm](../../database/migrations/440_dat-ve_ham-dat-cho.sql) · [Kịch bản SQL](dat-cho-minh-hoa.sql)

### 6.1.2. Hàm `dbp_lich_su_dat_cho`

Hàm nhận `p_dat_cho_id integer`, trả bảng gồm ID, trạng thái mới, trạng thái cũ, ghi chú và thời điểm. Hàm sắp xếp mới nhất trước theo thời điểm và ID để API đọc theo cùng một thứ tự. Kịch bản tạo rồi hủy một đơn và đọc được hai dòng `cancelled` và `pending`. [Mã nguồn hàm](../../database/migrations/440_dat-ve_ham-dat-cho.sql) · [Kịch bản SQL](dat-cho-minh-hoa.sql)

## 6.2. Trigger

### 6.2.1. Trigger `dat_cho_ghi_lich_su_trang_thai`

Trigger chạy sau mỗi `INSERT` hoặc `UPDATE OF trang_thai` trên `dat_cho`, dùng `OLD` và `NEW` để ghi lần tạo hoặc lần trạng thái thực sự thay đổi. Lịch sử nằm trong cùng giao dịch nên mọi luồng ghi đều được ghi nhận và các dòng thử biến mất khi rollback. Kịch bản in hai mốc trạng thái và cho kết quả **0 đơn thử** sau rollback. [Mã nguồn trigger](../../database/migrations/410_dat_cho_lich_su.sql) · [Kịch bản SQL](dat-cho-minh-hoa.sql)

### 6.2.2. Trigger `ben_xe_dong_bo_tinh_diem`

Các ví dụ dưới đây chạy ngày 15/12/2026 trên CSDL PostgreSQL 18 tạo mới từ nhánh `ltcsdl` (migration 000, 100, 110 và dữ liệu mẫu 100). Câu lệnh đầy đủ nằm ở [chay-thu-muc-6-phuc.sql](chay-thu-muc-6-phuc.sql); chạy xong dữ liệu mẫu không đổi.

**Mục đích.**

- Mỗi bến xe có một điểm đón trả nằm trong bến. Bảng `diem_don_tra` lưu cột `tinh_thanh`, nên với các điểm thuộc bến, tỉnh của điểm luôn phải bằng tỉnh của bến (phụ thuộc `ben_xe_id → tinh_thanh`, xem mục 4).
- Khi chưa có trigger, sửa tỉnh của bến thì tỉnh của điểm không đổi theo. Đây là dị thường cập nhật.
- Trigger tự cập nhật tỉnh của các điểm thuộc bến mỗi khi tỉnh của bến đổi.

**Tham số.**

- Trigger không có tham số gọi.
- Hàm `dong_bo_tinh_diem_cua_ben()` dùng hai bản ghi PostgreSQL cấp sẵn: `OLD` (dòng `ben_xe` trước khi sửa) và `NEW` (sau khi sửa); đọc `NEW.id` và `NEW.tinh_thanh`.

**Thời điểm chạy.**

- `AFTER UPDATE OF tinh_thanh ON ben_xe`, `FOR EACH ROW`.
- Chỉ khi tỉnh thật sự đổi: `WHEN (OLD.tinh_thanh IS DISTINCT FROM NEW.tinh_thanh)`. Sửa tên, địa chỉ, số điện thoại thì trigger không chạy.

**Mã nguồn** (`database/migrations/110_danh-muc_dong-bo-tinh-diem.sql`):

```sql
-- Bước 1: đồng bộ một lần các điểm đã lệch tỉnh từ trước khi có trigger
UPDATE diem_don_tra d
SET tinh_thanh = b.tinh_thanh
FROM ben_xe b
WHERE d.ben_xe_id = b.id
  AND d.tinh_thanh IS DISTINCT FROM b.tinh_thanh;

-- Bước 2: từ nay mỗi lần đổi tỉnh của bến, cập nhật luôn các điểm thuộc bến
CREATE FUNCTION dong_bo_tinh_diem_cua_ben() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE diem_don_tra SET tinh_thanh = NEW.tinh_thanh WHERE ben_xe_id = NEW.id;
  RETURN NEW;
END $$;

CREATE TRIGGER ben_xe_dong_bo_tinh_diem
  AFTER UPDATE OF tinh_thanh ON ben_xe
  FOR EACH ROW
  WHEN (OLD.tinh_thanh IS DISTINCT FROM NEW.tinh_thanh)
  EXECUTE FUNCTION dong_bo_tinh_diem_cua_ben();
```

**Ví dụ chạy.**

Ca 1, đổi tỉnh của bến thì điểm của bến đổi theo. Chạy trong giao dịch rồi `ROLLBACK` để không làm đổi dữ liệu mẫu.

```sql
BEGIN;
INSERT INTO ben_xe (ten, tinh_thanh, dia_chi, so_dien_thoai)
VALUES ('Bến xe Thử Nghiệm', 'Bình Dương', 'Đại lộ Bình Dương, TP. Thủ Dầu Một', '0274000001');
INSERT INTO diem_don_tra (ten, dia_chi, tinh_thanh, ben_xe_id, loai)
SELECT ten, dia_chi, tinh_thanh, id, 'ca_hai' FROM ben_xe WHERE ten = 'Bến xe Thử Nghiệm';

SELECT b.ten AS ben, b.tinh_thanh AS tinh_cua_ben, d.tinh_thanh AS tinh_cua_diem
FROM ben_xe b JOIN diem_don_tra d ON d.ben_xe_id = b.id WHERE b.ten = 'Bến xe Thử Nghiệm';

UPDATE ben_xe SET tinh_thanh = 'Đồng Nai' WHERE ten = 'Bến xe Thử Nghiệm';

SELECT b.ten AS ben, b.tinh_thanh AS tinh_cua_ben, d.tinh_thanh AS tinh_cua_diem
FROM ben_xe b JOIN diem_don_tra d ON d.ben_xe_id = b.id WHERE b.ten = 'Bến xe Thử Nghiệm';
ROLLBACK;
```

Kết quả:

```
-- trước khi đổi
        ben        | tinh_cua_ben | tinh_cua_diem
 Bến xe Thử Nghiệm | Bình Dương   | Bình Dương
UPDATE 1
-- sau khi đổi: câu UPDATE chỉ sửa ben_xe, tỉnh của điểm do trigger cập nhật
        ben        | tinh_cua_ben | tinh_cua_diem
 Bến xe Thử Nghiệm | Đồng Nai     | Đồng Nai
```

Ca 2, tỉnh mới đã có điểm cùng tên thì cả câu lệnh bị hủy. Tạo bến "Trạm dừng Bảo Lộc" ở Bình Dương rồi đổi sang Lâm Đồng, nơi dữ liệu mẫu đã có điểm dọc đường cùng tên.

```sql
BEGIN;
INSERT INTO ben_xe (ten, tinh_thanh, dia_chi, so_dien_thoai)
VALUES ('Trạm dừng Bảo Lộc', 'Bình Dương', 'Đường thử, TP. Thủ Dầu Một', '0274000002');
INSERT INTO diem_don_tra (ten, dia_chi, tinh_thanh, ben_xe_id, loai)
SELECT ten, dia_chi, tinh_thanh, id, 'ca_hai' FROM ben_xe WHERE ten = 'Trạm dừng Bảo Lộc';
SAVEPOINT truoc_khi_doi;
UPDATE ben_xe SET tinh_thanh = 'Lâm Đồng' WHERE ten = 'Trạm dừng Bảo Lộc';
ROLLBACK TO SAVEPOINT truoc_khi_doi;
SELECT b.ten AS ben, b.tinh_thanh AS tinh_cua_ben, d.tinh_thanh AS tinh_cua_diem
FROM ben_xe b JOIN diem_don_tra d ON d.ben_xe_id = b.id WHERE b.ten = 'Trạm dừng Bảo Lộc';
ROLLBACK;
```

Kết quả:

```
ERROR:  duplicate key value violates unique constraint "diem_don_tra_ten_tinh_key"
DETAIL:  Key (tinh_thanh, ten)=(Lâm Đồng, Trạm dừng Bảo Lộc) already exists.
CONTEXT:  SQL statement "UPDATE diem_don_tra SET tinh_thanh = NEW.tinh_thanh WHERE ben_xe_id = NEW.id"
PL/pgSQL function dong_bo_tinh_diem_cua_ben() line 3 at SQL statement

        ben        | tinh_cua_ben | tinh_cua_diem
 Trạm dừng Bảo Lộc | Bình Dương   | Bình Dương
```

- Lỗi xảy ra **bên trong trigger** (dòng `CONTEXT`), nhưng câu `UPDATE ben_xe` cũng bị hủy theo: bến vẫn ở Bình Dương.
- Không bao giờ có trạng thái bến đã sang tỉnh mới mà điểm còn ở tỉnh cũ.

Qua API, ca BX07 trong mục 9 cho cùng kết quả: `PUT /api/v1/ben-xe/:id` đổi tỉnh sang Đồng Nai, phản hồi 200 và điểm đón trả của bến ở Đồng Nai.

**Giới hạn.** Trigger chỉ bắt việc sửa tỉnh trên bảng `ben_xe`. Ghi thẳng vào `diem_don_tra` bằng SQL, ví dụ thêm một điểm thuộc bến ở TP. Hồ Chí Minh nhưng ghi tỉnh là Huế, thì CSDL vẫn nhận. Trên website, máy chủ lấy tỉnh của bến khi thêm điểm và bỏ qua tỉnh nhập tay, nên không tạo được dữ liệu lệch. Muốn chặn cả trong CSDL thì thêm trigger BEFORE INSERT OR UPDATE trên `diem_don_tra`.

**Lý do đặt ở CSDL.**

1. **Không phụ thuộc đường sửa.** Tỉnh của bến có thể bị sửa từ trang quản trị web, từ API bến xe, hoặc bằng SQL trực tiếp. Trigger đặt ở CSDL chạy với mọi đường; đặt ở ứng dụng thì đường nào quên gọi là dữ liệu lệch.
2. **Cùng giao dịch với câu UPDATE.** Ca 2 cho thấy bước đồng bộ lỗi thì việc đổi tỉnh cũng bị hủy. Ứng dụng muốn làm vậy phải tự mở giao dịch ở mọi chỗ sửa bến.
3. **Giữ được thiết kế đã chọn ở mục 4.** Cột `diem_don_tra.tinh_thanh` được giữ vì điểm dọc đường không thuộc bến vẫn cần tỉnh, và ràng buộc `UNIQUE (tinh_thanh, ten)` cần tỉnh nằm cùng bảng. Trigger là cách bù cho chỗ dư thừa có chủ đích này.

## 6.3. View báo cáo

### 6.3.1. View `bc_doanh_thu`

**Mục đích.**

- Gom chung công thức tính doanh thu thực và số vé đã bán cho mỗi giao dịch thanh toán thành công (`thanh_toan.ket_qua = 'thanh_cong'`), quy đổi thời điểm thanh toán sang ngày theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`).
- Doanh thu thực bằng `thanh_toan.so_tien - dat_cho.so_tien_hoan`; số vé đếm các vé ở trạng thái `paid` hoặc `checked_in` (không tính vé đã hủy hoặc hết hạn).
- Dùng thống nhất cho trang tổng quan Q01, báo cáo Q12 và 2 API báo cáo LTCSDL (`GET /api/v1/bao-cao/doanh-thu-theo-tuyen`, `GET /api/v1/bao-cao/ve-ban-theo-ngay`).

**Cột trả về.**

| Cột         | Kiểu    | Ý nghĩa                                                    |
| ----------- | ------- | ---------------------------------------------------------- |
| `ngay`      | date    | Ngày thanh toán theo múi giờ `Asia/Ho_Chi_Minh`            |
| `tuyen_id`  | integer | Mã tuyến của chuyến được đặt                               |
| `doanh_thu` | numeric | Tiền thực thu (`tt.so_tien - d.so_tien_hoan`, đơn vị đồng) |
| `so_ve`     | bigint  | Số vé còn hiệu lực (`paid`, `checked_in`) thuộc đặt chỗ đó |

**Mã nguồn** (`database/migrations/600_bao-cao_view.sql`):

```sql
CREATE VIEW bc_doanh_thu AS
SELECT (tt.luc AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS ngay,
       c.tuyen_id,
       tt.so_tien - d.so_tien_hoan AS doanh_thu,
       (SELECT count(*) FROM ve v
         WHERE v.dat_cho_id = d.id AND v.trang_thai IN ('paid', 'checked_in')) AS so_ve
FROM thanh_toan tt
JOIN dat_cho d ON d.id = tt.dat_cho_id
JOIN chuyen c ON c.id = d.chuyen_id
WHERE tt.ket_qua = 'thanh_cong';
```

**Ví dụ chạy.**

```sql
SELECT t.ma_tuyen,
       sum(b.doanh_thu) AS doanh_thu,
       sum(b.so_ve)     AS so_ve,
       count(*)         AS so_giao_dich
FROM bc_doanh_thu b
JOIN tuyen t ON t.id = b.tuyen_id
WHERE b.ngay BETWEEN (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - 29
                 AND (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
GROUP BY t.ma_tuyen
ORDER BY doanh_thu DESC, t.ma_tuyen;
```

Qua API (mục 9):

- Ca `BC01` (`GET /api/v1/bao-cao/doanh-thu-theo-tuyen`, 30 ngày gần nhất): 200, trả 5 tuyến có doanh thu, tổng khớp các dòng.
- Ca `BC03` (`GET /api/v1/bao-cao/ve-ban-theo-ngay`, 30 ngày gần nhất): 200, trả đủ 30 ngày liên tục (ngày không có giao dịch ghi `0` nhờ `LEFT JOIN` với `generate_series`).

### 6.3.2. View `bc_lap_day`

**Mục đích.**

- Tổng hợp số ghế và số vé đã bán trên từng chuyến đã khởi hành hoặc hoàn thành (`trang_thai IN ('departed', 'completed')`), làm nguồn chung để tính tỷ lệ lấp đầy (`100.0 * sum(so_ve) / nullif(sum(tong_ghe), 0)`).
- Dùng thống nhất cho Q01, Q12 và API `GET /api/v1/bao-cao/lap-day-theo-tuyen`.

**Cột trả về.**

| Cột         | Kiểu    | Ý nghĩa                                                    |
| ----------- | ------- | ---------------------------------------------------------- |
| `ngay`      | date    | Ngày khởi hành của chuyến theo múi giờ `Asia/Ho_Chi_Minh`  |
| `tuyen_id`  | integer | Mã tuyến của chuyến                                        |
| `chuyen_id` | integer | Mã chuyến                                                  |
| `tong_ghe`  | integer | Tổng số ghế theo sơ đồ ghế của xe chạy chuyến              |
| `so_ve`     | bigint  | Số vé ở trạng thái `paid` hoặc `checked_in` trên chuyến đó |

**Mã nguồn** (`database/migrations/600_bao-cao_view.sql`):

```sql
CREATE VIEW bc_lap_day AS
SELECT (c.gio_khoi_hanh AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS ngay,
       c.tuyen_id,
       c.id AS chuyen_id,
       s.tong_ghe,
       (SELECT count(*) FROM ve v
         WHERE v.chuyen_id = c.id AND v.trang_thai IN ('paid', 'checked_in')) AS so_ve
FROM chuyen c
JOIN xe x ON x.id = c.xe_id
JOIN so_do_ghe s ON s.id = x.so_do_ghe_id
WHERE c.trang_thai IN ('departed', 'completed');
```

**Ví dụ chạy.**

```sql
SELECT t.ma_tuyen,
       count(*)                                                     AS so_chuyen,
       sum(b.so_ve)                                                 AS so_ve,
       sum(b.tong_ghe)                                              AS tong_ghe,
       round(100.0 * sum(b.so_ve) / nullif(sum(b.tong_ghe), 0), 1) AS ty_le_lap_day
FROM bc_lap_day b
JOIN tuyen t ON t.id = b.tuyen_id
WHERE b.ngay BETWEEN (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - 29
                 AND (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
GROUP BY t.ma_tuyen
ORDER BY ty_le_lap_day DESC NULLS LAST, t.ma_tuyen;
```

Qua API (mục 9): ca `BC05` (`GET /api/v1/bao-cao/lap-day-theo-tuyen`, 30 ngày gần nhất) trả 200, gồm 5 tuyến với `tyLeLapDay` nằm trong `[0, 100]` và tỷ lệ chung `6,3%`.

**Lý do đặt ở CSDL.**

- Cả Q01, Q12 và 3 API báo cáo đều cần cùng định nghĩa doanh thu thực (đã trừ hoàn tiền, tính theo ngày Việt Nam) và cùng cách đếm vé hợp lệ. Đặt công thức vào view giúp tránh viết lặp lại phép `JOIN` 3–4 bảng ở nhiều nơi và tránh lệch số liệu giữa web với API.
- Module `bao-cao` chỉ cần `SELECT` trên hai view thay vì tự ghép trực tiếp các bảng giao dịch của module khác (`thanh_toan`, `dat_cho`, `ve`, `xe`, `so_do_ghe`).

---

## 6.4. Giao dịch

### 6.4.1. Giao dịch giữ ghế

API nhận chuyến, danh sách ghế và thông tin liên hệ. Backend mở giao dịch, khóa dòng chuyến, kiểm tra ghế trống, ghi đơn và vé, rồi ghi liên hệ trước khi commit. Giao dịch thứ hai cho cùng chuyến chờ khóa và kiểm tra lại khi tiếp tục. Chỉ mục duy nhất riêng phần trên `(chuyen_id, ma_ghe)` bảo vệ ghế còn hiệu lực ở tầng CSDL. [Kiểm thử tích hợp DC05/DC06](../../tests/api-dat-cho.test.js#L90) dùng hai phiên quản trị gửi đồng thời yêu cầu giữ cùng một ghế và xác nhận đúng một phản hồi `201` và một `409 GHE_DA_DUOC_GIU`. Hai ca Postman DC05 và DC06 chạy lần lượt để minh họa luồng API. Nếu ghi liên hệ lỗi, cả đơn, vé và lịch sử do trigger ghi được rollback. [Luồng tạo đơn](../../backend/modules/dat-ve/dbp-dat-cho.js) · [Giữ ghế](../../backend/modules/dat-ve/truy-van.js) · [Postman DC05–DC06](dat-cho.postman_collection.json)

### 6.4.2. Giao dịch thêm bến xe

**Mục đích.**

- Thêm một bến xe mới và tạo luôn một điểm đón trả cùng tên tại bến, để bến dùng được ngay khi xếp điểm dừng cho tuyến.
- Hai lệnh ghi vào hai bảng phải **cùng thành công hoặc cùng không có gì**. Không được để bến mới mà không có điểm, cũng không được có điểm trỏ tới bến không tồn tại.

**Tham số** (thân yêu cầu `POST /api/v1/ben-xe`, đã kiểm tra bằng zod trước khi vào CSDL):

| Tham số       | Kiểu | Ràng buộc                                                                           |
| ------------- | ---- | ----------------------------------------------------------------------------------- |
| `ten`         | text | Bắt buộc; không trùng tên bến trong cùng tỉnh                                       |
| `tinhThanh`   | text | Bắt buộc                                                                            |
| `diaChi`      | text | Bắt buộc                                                                            |
| `soDienThoai` | text | Không bắt buộc; nếu có thì dạng `0` + 9 chữ số (CHECK `ben_xe_so_dien_thoai_check`) |

Trả về: `id` của bến mới. API trả 201 kèm header `Location`.

**Mã nguồn** (`backend/modules/danh-muc/truy-van.js`, hàm `themBenXe`):

```js
const themBenXe = ({ ten, tinhThanh, diaChi, soDienThoai }) =>
  db.giaoDich(async (client) => {
    const {
      rows: [{ id }],
    } = await client.query(
      `INSERT INTO ben_xe (ten, tinh_thanh, dia_chi, so_dien_thoai)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [ten, tinhThanh, diaChi, soDienThoai],
    );
    await client.query(
      `INSERT INTO diem_don_tra (ten, dia_chi, tinh_thanh, ben_xe_id, loai)
       VALUES ($1, $2, $3, $4, 'ca_hai')`,
      [ten, diaChi, tinhThanh, id],
    );
    return id;
  });
```

- `db.giaoDich` lấy một kết nối riêng, chạy `BEGIN`, gọi hàm bên trong. Không có lỗi thì `COMMIT`; có lỗi thì `ROLLBACK` và ném lỗi ra cho API.
- API đổi lỗi `23505` (trùng khóa) thành 409 `DU_LIEU_TRUNG`.
- Giá trị truyền bằng tham số `$1…$4`, không ghép chuỗi, nên không bị SQL injection.

**Ví dụ chạy.** Hai câu lệnh giống hệt hàm trên, chạy bằng psql.

Ca 1, thành công:

```sql
BEGIN;
INSERT INTO ben_xe (ten, tinh_thanh, dia_chi, so_dien_thoai)
VALUES ('Bến xe Thử Nghiệm', 'Bình Dương', 'Đại lộ Bình Dương, TP. Thủ Dầu Một', '0274000001')
RETURNING id;
INSERT INTO diem_don_tra (ten, dia_chi, tinh_thanh, ben_xe_id, loai)
SELECT ten, dia_chi, tinh_thanh, id, 'ca_hai' FROM ben_xe WHERE ten = 'Bến xe Thử Nghiệm';
COMMIT;
SELECT b.ten AS ben, d.ten AS diem, d.loai
FROM ben_xe b JOIN diem_don_tra d ON d.ben_xe_id = b.id WHERE b.ten = 'Bến xe Thử Nghiệm';
```

Kết quả:

```
 id
 12
INSERT 0 1
COMMIT
        ben        |       diem        |  loai
 Bến xe Thử Nghiệm | Bến xe Thử Nghiệm | ca_hai
```

`id` có thể khác khi chạy lại vì chuỗi số tự tăng không lùi khi giao dịch bị hủy.

Ca 2, bước 2 lỗi thì bước 1 cũng bị hủy. Thêm bến tên "Ngã tư Dầu Giây" ở Đồng Nai. Bến này chưa có, nên bước 1 chạy được. Nhưng Đồng Nai đã có điểm dọc đường cùng tên, nên bước 2 vi phạm `diem_don_tra_ten_tinh_key`.

```sql
BEGIN;
INSERT INTO ben_xe (ten, tinh_thanh, dia_chi, so_dien_thoai)
VALUES ('Ngã tư Dầu Giây', 'Đồng Nai', 'Quốc lộ 1A, huyện Thống Nhất', '0251000001')
RETURNING id;
INSERT INTO diem_don_tra (ten, dia_chi, tinh_thanh, ben_xe_id, loai)
SELECT ten, dia_chi, tinh_thanh, id, 'ca_hai' FROM ben_xe WHERE ten = 'Ngã tư Dầu Giây';
ROLLBACK;
SELECT count(*) AS so_ben_ten_nga_tu_dau_giay FROM ben_xe WHERE ten = 'Ngã tư Dầu Giây';
```

Kết quả:

```
 id
 13
INSERT 0 1
ERROR:  duplicate key value violates unique constraint "diem_don_tra_ten_tinh_key"
DETAIL:  Key (tinh_thanh, ten)=(Đồng Nai, Ngã tư Dầu Giây) already exists.
ROLLBACK
 so_ben_ten_nga_tu_dau_giay
                          0
```

Bến ở bước 1 đã ghi (`INSERT 0 1`) nhưng không còn sau `ROLLBACK`.

Qua API:

- Ca BX05 thêm bến mới ở Bình Dương: 201, có 1 điểm đón trả, có `Location`.
- Ca BX06 gửi lại đúng dữ liệu đó: 409 `DU_LIEU_TRUNG`.

**Lý do đặt ở CSDL.**

- Phần gọi lệnh nằm ở backend, nhưng **tính nguyên tử do giao dịch của PostgreSQL bảo đảm**: `BEGIN … COMMIT/ROLLBACK` trên cùng một kết nối.
- Chặn trùng dùng ràng buộc của CSDL (`ben_xe_ten_tinh_key`, `diem_don_tra_ten_tinh_key`), không kiểm tra bằng `SELECT` trước. Hai người thêm cùng lúc thì vẫn chỉ một người thành công, không có khoảng hở giữa lúc kiểm tra và lúc ghi.
- Cùng cách làm này dùng cho **xóa bến** (`xoaBenXe`): xóa các điểm của bến rồi xóa bến trong một giao dịch. Lệnh nào bị khóa ngoại chặn thì cả giao dịch hủy. Ca BX09 trong mục 9: điểm của bến Miền Đông mới đang nằm trong một tuyến, nên lệnh xóa điểm bị `tuyen_diem_dung_diem_fkey` chặn, bến và điểm đều còn.

### 6.4.3. Giao dịch thêm chuyến

**Mục đích.**

- Khi tạo một chuyến mới (trang Q06 và `POST /api/v1/chuyen`), hệ thống phải thực hiện hai bước gắn chặt với nhau:
  1. Chèn dòng mới vào bảng `chuyen` ở trạng thái `draft` (tính `gio_den_du_kien = gio_khoi_hanh + thoi_gian_du_kien_phut`).
  2. Chép toàn bộ điểm dừng mặc định của tuyến sang bảng `chuyen_diem_dung` với `gio_du_kien = gio_khoi_hanh + phut_tu_luc_di`.
- Nếu bước 2 lỗi mà bước 1 không hủy thì sẽ sinh ra chuyến "rỗng" không có điểm đón/trả. Bọc cả hai bước trong một giao dịch bảo đảm hoặc cả chuyến lẫn điểm dừng cùng được lưu, hoặc không lưu gì cả.

**Tham số** (đã kiểm tra bằng `zod` và nghiệp vụ tuyến/xe hoạt động ở tầng API trước khi vào CSDL):

| Tham số           | Kiểu      | Ràng buộc                                                                  |
| ----------------- | --------- | -------------------------------------------------------------------------- |
| `tuyenId`         | integer   | Bắt buộc; tuyến tồn tại và đang `hoat_dong` (`chuyen_tuyen_fkey`)          |
| `xeId`            | integer   | Không bắt buộc (`null` khi tạo nháp chưa gán xe); không chồng giờ xe       |
| `gioKhoiHanhNhap` | timestamp | Bắt buộc (`YYYY-MM-DDTHH:mm` giờ Việt Nam), phải ở tương lai               |
| `giaVe`           | numeric   | Lớn hơn 0 (`chuyen_gia_ve_check`), mặc định lấy `gia_co_ban` của tuyến     |
| `thoiGianPhut`    | integer   | Thời gian dự kiến của tuyến để tính `gio_den_du_kien`                      |
| `diemDung`        | array     | Danh sách điểm dừng mặc định của tuyến (`diemId`, `thuTu`, `phut`, `loai`) |

Trả về: `id` của chuyến mới. API trả `201` kèm header `Location: /api/v1/chuyen/<id>`.

**Mã nguồn** (`backend/modules/chuyen/truy-van.js`, hàm `themChuyen` và `ghiDiemDung`):

```js
async function ghiDiemDung(client, chuyenId, diemDung) {
  await client.query('DELETE FROM chuyen_diem_dung WHERE chuyen_id = $1', [chuyenId]);
  if (!diemDung.length) return;
  await client.query(
    `INSERT INTO chuyen_diem_dung (chuyen_id, diem_id, thu_tu, gio_du_kien, loai)
     SELECT c.id, d.diem_id, d.thu_tu, c.gio_khoi_hanh + make_interval(mins => d.phut), d.loai
     FROM chuyen c,
          unnest($2::int[], $3::int[], $4::int[], $5::text[]) AS d (diem_id, thu_tu, phut, loai)
     WHERE c.id = $1`,
    [
      chuyenId,
      diemDung.map((d) => d.diemId),
      diemDung.map((d) => d.thuTu),
      diemDung.map((d) => d.phutTuLucDi),
      diemDung.map((d) => d.loai),
    ],
  );
}

function themChuyen({ tuyenId, xeId, gioKhoiHanhNhap, giaVe, thoiGianPhut, diemDung }) {
  return db.giaoDich(async (client) => {
    const {
      rows: [{ id }],
    } = await client.query(
      `WITH gio AS (SELECT ($4::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') AS di)
       INSERT INTO chuyen (tuyen_id, xe_id, gio_khoi_hanh, gio_den_du_kien, gia_ve, trang_thai)
       SELECT $1::int, $2::int, gio.di, gio.di + make_interval(mins => $3::int), $5::numeric, 'draft'
       FROM gio
       RETURNING id`,
      [tuyenId, xeId, thoiGianPhut, gioKhoiHanhNhap, giaVe],
    );
    await ghiDiemDung(client, id, diemDung);
    return id;
  });
}
```

- Mọi câu lệnh bên trong `db.giaoDich` đều chạy trên cùng một `client` với `BEGIN … COMMIT/ROLLBACK`.
- Nếu `xeId` bị trùng khung giờ với chuyến khác chưa hủy, PostgreSQL ném lỗi `23P01` từ ràng buộc `chuyen_xe_khong_chong_gio` → `loi-csdl.js` đổi thành `409 TRUNG_THOI_GIAN` và giao dịch tự `ROLLBACK`.
- Nếu chèn điểm dừng vi phạm `chuyen_diem_dung_diem_key` (trùng điểm trong cùng chuyến, migration 310) hoặc khóa ngoại `chuyen_diem_dung_diem_fkey`, dòng `chuyen` ở bước 1 cũng bị hủy.

**Ví dụ chạy.**

- **Ca 1 (thành công)**: Chạy phần Ca 1 trong [chay-thu-muc-6-truc-dao.sql](chay-thu-muc-6-truc-dao.sql) tạo chuyến `draft` tuyến `SG-DL` và chép đủ các điểm dừng tương ứng trong cùng một giao dịch. Qua API, ca `CH05` (`POST /api/v1/chuyen`) trả `201`, trạng thái `draft`, có header `Location` và đầy đủ `diemDung`.
- **Ca 2 (lỗi bước 2 → rollback bước 1)**: Chạy phần Ca 2 trong [chay-thu-muc-6-truc-dao.sql](chay-thu-muc-6-truc-dao.sql), bước 1 chèn được dòng `chuyen`, nhưng bước 2 cố tình chèn 2 dòng trùng `diem_id` nên bị ràng buộc `chuyen_diem_dung_diem_key` chặn (`ERROR: duplicate key value violates unique constraint "chuyen_diem_dung_diem_key"`). Sau `ROLLBACK`, truy vấn kiểm tra `so_chuyen_sau_rollback = 0`.
- **Ca 3 (trùng lịch xe)**: Trong `tests/api-chuyen.test.js`, gửi 2 yêu cầu `POST /api/v1/chuyen` cùng `xeId` và trùng khung giờ: yêu cầu thứ 2 bị `chuyen_xe_khong_chong_gio` chặn và trả `409 TRUNG_THOI_GIAN`.

**Lý do đặt ở CSDL.**

- Tính nguyên tử giữa `chuyen` và `chuyen_diem_dung` do cơ chế giao dịch của PostgreSQL bảo đảm, tránh dữ liệu dở dang khi lỗi mạng hoặc lỗi ràng buộc giữa chừng.
- Ràng buộc `EXCLUDE USING gist` (`chuyen_xe_khong_chong_gio`) và `UNIQUE (chuyen_id, diem_id)` (`chuyen_diem_dung_diem_key`) được kiểm tra ngay trong CSDL nên kể cả hai quản trị viên tạo chuyến trùng xe cùng lúc vẫn không thể tạo lịch chồng giờ.
- Cách tổ chức tương tự cũng được áp dụng cho sửa chuyến (`suaChuyenNhap`) và xóa chuyến nháp (`xoaChuyenNhap`, khóa dòng bằng `SELECT ... FOR UPDATE` rồi xóa `chuyen` kèm `ON DELETE CASCADE` sang `chuyen_diem_dung`).
