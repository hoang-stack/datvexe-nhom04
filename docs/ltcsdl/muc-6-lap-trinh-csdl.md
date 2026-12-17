# Mục 6. Lập trình phía CSDL

> Bản ghép ngày 15/12/2026. Đã có phần của Phúc (6.2.2, 6.4.2). Phần của Thịnh và Trúc Đào để chỗ trống trong ngoặc vuông, gỡ khi ghép vào báo cáo.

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

[Thịnh viết: mục đích, tham số, mã nguồn, ví dụ chạy kèm kết quả, lý do đặt ở CSDL]

### 6.1.2. Hàm `dbp_lich_su_dat_cho`

[Thịnh viết, cùng mẫu]

## 6.2. Trigger

### 6.2.1. Trigger `dat_cho_ghi_lich_su_trang_thai`

[Thịnh viết, cùng mẫu]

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

[Trúc Đào viết: `bc_doanh_thu`, `bc_lap_day`. Đặc tả không bắt buộc phần này]

## 6.4. Giao dịch

### 6.4.1. Giao dịch giữ ghế

[Thịnh viết: mục đích, mã nguồn, ví dụ hai người giữ cùng một ghế]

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

**Mã nguồn** (`src/modules/danh-muc/truy-van.js`, hàm `themBenXe`):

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

[Trúc Đào viết. Đặc tả không bắt buộc phần này]
