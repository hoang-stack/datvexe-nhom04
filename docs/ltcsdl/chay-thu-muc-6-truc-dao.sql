-- Chạy thử Mục 6 phần của Trúc Đào (View bc_doanh_thu, bc_lap_day và Giao dịch thêm chuyến).
-- Mọi câu lệnh thay đổi dữ liệu đều nằm trong giao dịch kết thúc bằng ROLLBACK nên không đổi dữ liệu mẫu.

-- ===== 6.3. View bc_doanh_thu và bc_lap_day =====

-- 1) Tổng hợp doanh thu và số vé theo tuyến trong 30 ngày gần nhất từ view bc_doanh_thu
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

-- 2) Tổng hợp tỷ lệ lấp đầy theo tuyến trong 30 ngày gần nhất từ view bc_lap_day
SELECT t.ma_tuyen,
       count(*)                                           AS so_chuyen,
       sum(b.so_ve)                                       AS so_ve,
       sum(b.tong_ghe)                                    AS tong_ghe,
       round(100.0 * sum(b.so_ve) / nullif(sum(b.tong_ghe), 0), 1) AS ty_le_lap_day
FROM bc_lap_day b
JOIN tuyen t ON t.id = b.tuyen_id
WHERE b.ngay BETWEEN (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - 29
                 AND (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
GROUP BY t.ma_tuyen
ORDER BY ty_le_lap_day DESC NULLS LAST, t.ma_tuyen;

-- ===== 6.4.3. Giao dịch thêm chuyến =====

-- Ca 1: Thành công — tạo chuyến nháp và chép điểm dừng từ tuyến trong cùng giao dịch (ROLLBACK để giữ sạch dữ liệu mẫu)
BEGIN;
WITH tuyen_chon AS (
  SELECT id, thoi_gian_du_kien_phut, gia_co_ban
  FROM tuyen
  WHERE ma_tuyen = 'SG-DL'
), gio AS (
  SELECT ('2027-06-01T08:00'::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') AS di
), chuyen_moi AS (
  INSERT INTO chuyen (tuyen_id, xe_id, gio_khoi_hanh, gio_den_du_kien, gia_ve, trang_thai)
  SELECT t.id, NULL, g.di, g.di + make_interval(mins => t.thoi_gian_du_kien_phut), t.gia_co_ban, 'draft'
  FROM tuyen_chon t, gio g
  RETURNING id, tuyen_id, gio_khoi_hanh
)
INSERT INTO chuyen_diem_dung (chuyen_id, diem_id, thu_tu, gio_du_kien, loai)
SELECT cm.id, td.diem_id, td.thu_tu, cm.gio_khoi_hanh + make_interval(mins => td.phut_tu_luc_di), td.loai
FROM chuyen_moi cm
JOIN tuyen_diem_dung td ON td.tuyen_id = cm.tuyen_id;

SELECT c.id, c.trang_thai, count(cdd.id) AS so_diem_dung
FROM chuyen c
JOIN chuyen_diem_dung cdd ON cdd.chuyen_id = c.id
WHERE c.gio_khoi_hanh = ('2027-06-01T08:00'::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')
GROUP BY c.id, c.trang_thai;
ROLLBACK;

-- Ca 2: Bước 2 lỗi (trùng diem_id vi phạm chuyen_diem_dung_diem_key) -> ROLLBACK hủy luôn chuyến vừa chèn ở bước 1
BEGIN;
WITH tuyen_chon AS (
  SELECT id, thoi_gian_du_kien_phut, gia_co_ban FROM tuyen WHERE ma_tuyen = 'SG-DL'
), gio AS (
  SELECT ('2027-06-02T08:00'::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh') AS di
)
INSERT INTO chuyen (tuyen_id, xe_id, gio_khoi_hanh, gio_den_du_kien, gia_ve, trang_thai)
SELECT t.id, NULL, g.di, g.di + make_interval(mins => t.thoi_gian_du_kien_phut), t.gia_co_ban, 'draft'
FROM tuyen_chon t, gio g
RETURNING id;

-- Cố tình chèn hai dòng trùng diem_id cho chuyến vừa tạo -> lỗi 23505 (chuyen_diem_dung_diem_key)
INSERT INTO chuyen_diem_dung (chuyen_id, diem_id, thu_tu, gio_du_kien, loai)
SELECT c.id, td.diem_id, v.thu_tu, c.gio_khoi_hanh, td.loai
FROM chuyen c
JOIN tuyen_diem_dung td ON td.tuyen_id = c.tuyen_id AND td.thu_tu = 1
CROSS JOIN (VALUES (1), (2)) AS v (thu_tu)
WHERE c.gio_khoi_hanh = ('2027-06-02T08:00'::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh');
ROLLBACK;

SELECT count(*) AS so_chuyen_sau_rollback
FROM chuyen
WHERE gio_khoi_hanh = ('2027-06-02T08:00'::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh');
