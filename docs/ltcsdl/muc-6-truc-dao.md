# Mục 6 (phần của Trúc Đào): View báo cáo và giao dịch thêm chuyến

> Soạn theo đúng mẫu của `docs/ltcsdl/muc-6-lap-trinh-csdl.md` để ghép vào mục **6.3** và **6.4.3**. Câu lệnh chạy thử đầy đủ nằm ở [chay-thu-muc-6-truc-dao.sql](chay-thu-muc-6-truc-dao.sql).

## 6.3. View `bc_doanh_thu` và `bc_lap_day`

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

## 6.4.3. Giao dịch thêm chuyến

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
