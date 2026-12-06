-- DỮ LIỆU GIẢ: chuyến đã chạy trong 60 ngày trước, để Q01, Q12 có số liệu. Giờ và giá như seed 300.
-- Bắt đầu từ 2 ngày trước vì seed 300 đã có một chuyến của hôm qua.
WITH moi AS (
  INSERT INTO chuyen (tuyen_id, xe_id, gio_khoi_hanh, gio_den_du_kien, gia_ve, trang_thai)
  SELECT t.id, x.id, g.gio, g.gio + make_interval(mins => t.thoi_gian_du_kien_phut), c.gia, 'completed'
  FROM generate_series(2, 60) AS d,
       (VALUES
         ('SG-DL', '51B-000.01', time '07:30', 300000),
         ('DL-SG', '51B-000.01', time '18:00', 300000),
         ('SG-NT', '51B-000.02', time '20:00', 280000),
         ('SG-CT', '51B-000.04', time '06:00', 165000),
         ('SG-VT', '51B-000.05', time '08:00', 160000),
         ('SG-DL', '51F-000.06', time '09:00', 380000)
       ) AS c (ma_tuyen, bien_so, gio, gia)
  JOIN tuyen t ON t.ma_tuyen = c.ma_tuyen
  JOIN xe x ON x.bien_so = c.bien_so
  CROSS JOIN LATERAL (
    SELECT ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date - d + c.gio) AT TIME ZONE 'Asia/Ho_Chi_Minh' AS gio
  ) AS g
  ON CONFLICT ON CONSTRAINT chuyen_xe_khong_chong_gio
  DO NOTHING
  RETURNING id, tuyen_id, gio_khoi_hanh
)
INSERT INTO chuyen_diem_dung (chuyen_id, diem_id, thu_tu, gio_du_kien, loai)
SELECT m.id, td.diem_id, td.thu_tu, m.gio_khoi_hanh + make_interval(mins => td.phut_tu_luc_di), td.loai
FROM moi m JOIN tuyen_diem_dung td ON td.tuyen_id = m.tuyen_id;
