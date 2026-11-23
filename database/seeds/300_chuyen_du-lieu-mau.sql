-- DỮ LIỆU GIẢ để demo module chuyen (Trúc Đào). Giờ chạy, giá vé là số tự đặt cho demo,
-- không phải lịch chạy của nhà xe nào. Dùng tuyến 1-6 và xe 1-6 trong dữ liệu mẫu của Phúc (100).
-- Mốc ngày tính từ lúc chạy seed: chuyến active nằm trong 7 ngày tới.

-- 7 ngày tới, mỗi ngày 6 chuyến active, giờ chạy của cùng một xe không chồng nhau.
INSERT INTO chuyen (tuyen_id, xe_id, gio_khoi_hanh, gio_den_du_kien, gia_ve, trang_thai)
SELECT t.id,
       x.id,
       ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + d + c.gio) AT TIME ZONE 'Asia/Ho_Chi_Minh',
       ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + d + c.gio) AT TIME ZONE 'Asia/Ho_Chi_Minh'
         + make_interval(mins => t.thoi_gian_du_kien_phut),
       c.gia,
       'active'
FROM generate_series(1, 7) d,
     (VALUES
       ('SG-DL', '51B-000.01', time '07:30', 300000),
       ('DL-SG', '51B-000.01', time '18:00', 300000),
       ('SG-NT', '51B-000.02', time '20:00', 280000),
       ('SG-CT', '51B-000.04', time '06:00', 165000),
       ('SG-VT', '51B-000.05', time '08:00', 160000),
       ('SG-DL', '51F-000.06', time '09:00', 380000)
     ) AS c (ma_tuyen, bien_so, gio, gia)
JOIN tuyen t ON t.ma_tuyen = c.ma_tuyen
JOIN xe x ON x.bien_so = c.bien_so;

-- Một chuyến dài (Hà Nội - Đà Nẵng, 15 giờ) cách vài ngày
INSERT INTO chuyen (tuyen_id, xe_id, gio_khoi_hanh, gio_den_du_kien, gia_ve, trang_thai)
SELECT t.id, x.id,
       ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + d + time '14:00') AT TIME ZONE 'Asia/Ho_Chi_Minh',
       ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + d + time '14:00') AT TIME ZONE 'Asia/Ho_Chi_Minh'
         + make_interval(mins => t.thoi_gian_du_kien_phut),
       450000, 'active'
FROM tuyen t, xe x, (VALUES (2), (5)) AS v (d)
WHERE t.ma_tuyen = 'HN-DN' AND x.bien_so = '51B-000.05';

-- Một chuyến đã hoàn thành (hôm qua), một chuyến đã hủy, một chuyến nháp chưa gán xe
INSERT INTO chuyen (tuyen_id, xe_id, gio_khoi_hanh, gio_den_du_kien, gia_ve, trang_thai, ly_do_huy)
SELECT t.id, x.id,
       ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + v.d + v.gio) AT TIME ZONE 'Asia/Ho_Chi_Minh',
       ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + v.d + v.gio) AT TIME ZONE 'Asia/Ho_Chi_Minh'
         + make_interval(mins => t.thoi_gian_du_kien_phut),
       t.gia_co_ban, v.trang_thai, v.ly_do
FROM (VALUES
  ('SG-DL', '51B-000.01', -1, time '07:30', 'completed', NULL),
  ('SG-VT', '51B-000.05', 3,  time '13:00', 'cancelled', 'Xe hỏng, đã báo hoàn tiền cho khách (dữ liệu giả)'),
  ('SG-CT', NULL,         10, time '06:00', 'draft',     NULL)
) AS v (ma_tuyen, bien_so, d, gio, trang_thai, ly_do)
JOIN tuyen t ON t.ma_tuyen = v.ma_tuyen
LEFT JOIN xe x ON x.bien_so = v.bien_so;

-- Điểm dừng: chép từ điểm dừng mặc định của tuyến (tuyen_diem_dung)
INSERT INTO chuyen_diem_dung (chuyen_id, diem_id, thu_tu, gio_du_kien, loai)
SELECT c.id, td.diem_id, td.thu_tu, c.gio_khoi_hanh + make_interval(mins => td.phut_tu_luc_di), td.loai
FROM chuyen c
JOIN tuyen_diem_dung td ON td.tuyen_id = c.tuyen_id;
