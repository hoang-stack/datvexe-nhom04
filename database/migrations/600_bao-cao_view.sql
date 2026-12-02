-- View báo cáo cho Q01 Tổng quan và Q12 Báo cáo (module bao-cao, Trúc Đào).
-- Đọc dat_cho, ve, thanh_toan (Thịnh), chuyen (Trúc Đào), xe và so_do_ghe (Phúc).

-- Mỗi đặt chỗ đã thanh toán: doanh thu = tiền đã thanh toán trừ tiền hoàn, ghi vào ngày thanh toán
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

-- Mỗi chuyến đã chạy: số vé đã bán và tổng ghế của xe, để tính tỉ lệ lấp đầy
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
