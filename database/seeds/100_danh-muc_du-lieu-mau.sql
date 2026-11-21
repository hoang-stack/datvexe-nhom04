-- DỮ LIỆU GIẢ để demo module danh-muc (Phúc). Địa chỉ, số điện thoại, biển số đều là giả lập,
-- quãng đường, thời gian, giá vé chỉ ước lượng cho demo, không phải số liệu của nhà xe nào.

-- Bến xe
INSERT INTO ben_xe (ten, tinh_thanh, dia_chi, so_dien_thoai) VALUES
  ('Bến xe Miền Đông mới', 'TP. Hồ Chí Minh', 'Quốc lộ 1A, TP. Thủ Đức', '0280000001'),
  ('Bến xe Miền Tây', 'TP. Hồ Chí Minh', 'Đường Kinh Dương Vương, quận Bình Tân', '0280000002'),
  ('Bến xe Liên tỉnh Đà Lạt', 'Lâm Đồng', 'Đường Tô Hiến Thành, TP. Đà Lạt', '0263000001'),
  ('Bến xe phía Nam Nha Trang', 'Khánh Hòa', 'Đường 23 Tháng 10, TP. Nha Trang', '0258000001'),
  ('Bến xe Trung tâm Cần Thơ', 'Cần Thơ', 'Quốc lộ 1A, quận Cái Răng', '0292000001'),
  ('Bến xe Vũng Tàu', 'Bà Rịa - Vũng Tàu', 'Đường Nam Kỳ Khởi Nghĩa, TP. Vũng Tàu', '0254000001'),
  ('Bến xe Trung tâm Đà Nẵng', 'Đà Nẵng', 'Đường Tôn Đức Thắng, quận Liên Chiểu', '0236000001'),
  ('Bến xe Giáp Bát', 'Hà Nội', 'Đường Giải Phóng, quận Hoàng Mai', '0240000001'),
  ('Bến xe Mỹ Đình', 'Hà Nội', 'Đường Phạm Hùng, quận Nam Từ Liêm', '0240000002');

-- Điểm đón/trả: mỗi bến là một điểm, thêm vài điểm dọc đường (ben_xe_id để trống)
INSERT INTO diem_don_tra (ten, dia_chi, tinh_thanh, ben_xe_id, loai)
SELECT ten, dia_chi, tinh_thanh, id, 'ca_hai' FROM ben_xe;

INSERT INTO diem_don_tra (ten, dia_chi, tinh_thanh, ben_xe_id, loai) VALUES
  ('Văn phòng Quận 1', 'Đường Phạm Ngũ Lão, Quận 1', 'TP. Hồ Chí Minh', NULL, 'don'),
  ('Ngã tư Dầu Giây', 'Quốc lộ 1A, huyện Thống Nhất', 'Đồng Nai', NULL, 'ca_hai'),
  ('Trạm dừng Bảo Lộc', 'Quốc lộ 20, TP. Bảo Lộc', 'Lâm Đồng', NULL, 'ca_hai'),
  ('Ngã ba Cam Ranh', 'Quốc lộ 1A, TP. Cam Ranh', 'Khánh Hòa', NULL, 'tra'),
  ('Ngã ba Trung Lương', 'Quốc lộ 1A, TP. Mỹ Tho', 'Tiền Giang', NULL, 'ca_hai');

-- Sơ đồ ghế: tạo khung trước, vị trí ghế sinh bằng generate_series bên dưới
INSERT INTO so_do_ghe (ten, so_tang, so_hang, so_cot) VALUES
  ('Giường nằm 36 chỗ', 2, 6, 3),
  ('Ghế ngồi 28 chỗ', 1, 7, 5),
  ('Limousine 9 chỗ', 1, 3, 3);

-- Giường nằm 36 chỗ: 2 tầng x 6 hàng x 3 dãy. Tầng dưới A01-A18, tầng trên B01-B18.
INSERT INTO so_do_ghe_vi_tri (so_do_id, ma_ghe, tang, hang, cot, loai_ghe)
SELECT s.id,
       (CASE t WHEN 1 THEN 'A' ELSE 'B' END) || lpad(((h - 1) * 3 + c)::text, 2, '0'),
       t, h, c, 'giuong_nam'
FROM so_do_ghe s, generate_series(1, 2) t, generate_series(1, 6) h, generate_series(1, 3) c
WHERE s.ten = 'Giường nằm 36 chỗ';

-- Ghế ngồi 28 chỗ: 7 hàng, mỗi hàng 2 ghế + lối đi (cột 3) + 2 ghế. A01-A28.
INSERT INTO so_do_ghe_vi_tri (so_do_id, ma_ghe, tang, hang, cot, loai_ghe)
SELECT s.id,
       'A' || lpad(((h - 1) * 4 + row_number() OVER (PARTITION BY h ORDER BY c))::text, 2, '0'),
       1, h, c, 'ghe_ngoi'
FROM so_do_ghe s, generate_series(1, 7) h, unnest(ARRAY[1, 2, 4, 5]) c
WHERE s.ten = 'Ghế ngồi 28 chỗ';

-- Limousine 9 chỗ: 3 hàng x 3 ghế. A01-A09.
INSERT INTO so_do_ghe_vi_tri (so_do_id, ma_ghe, tang, hang, cot, loai_ghe)
SELECT s.id, 'A' || lpad(((h - 1) * 3 + c)::text, 2, '0'), 1, h, c, 'ghe_ngoi'
FROM so_do_ghe s, generate_series(1, 3) h, generate_series(1, 3) c
WHERE s.ten = 'Limousine 9 chỗ';

UPDATE so_do_ghe s
SET tong_ghe = (SELECT count(*) FROM so_do_ghe_vi_tri v WHERE v.so_do_id = s.id);

-- Xe (biển số giả)
INSERT INTO xe (bien_so, so_do_ghe_id, loai_xe, tien_ich, trang_thai)
SELECT x.bien_so, s.id, x.loai_xe, x.tien_ich, x.trang_thai
FROM (VALUES
  ('51B-000.01', 'Giường nằm 36 chỗ', 'Giường nằm', ARRAY['Wifi', 'Nước uống', 'Chăn đắp'], 'hoat_dong'),
  ('51B-000.02', 'Giường nằm 36 chỗ', 'Giường nằm', ARRAY['Wifi', 'Nước uống', 'Chăn đắp'], 'hoat_dong'),
  ('51B-000.03', 'Giường nằm 36 chỗ', 'Giường nằm', ARRAY['Wifi', 'Nước uống'], 'bao_tri'),
  ('51B-000.04', 'Ghế ngồi 28 chỗ', 'Ghế ngồi', ARRAY['Nước uống'], 'hoat_dong'),
  ('51B-000.05', 'Ghế ngồi 28 chỗ', 'Ghế ngồi', ARRAY['Nước uống'], 'hoat_dong'),
  ('51F-000.06', 'Limousine 9 chỗ', 'Limousine', ARRAY['Wifi', 'Nước uống', 'Cổng sạc USB'], 'hoat_dong')
) AS x (bien_so, so_do, loai_xe, tien_ich, trang_thai)
JOIN so_do_ghe s ON s.ten = x.so_do
ORDER BY x.bien_so; -- giữ id theo thứ tự biển số: xe 1 là 51B-000.01

-- Tuyến
INSERT INTO tuyen (ma_tuyen, ben_di_id, ben_den_id, quang_duong_km, thoi_gian_du_kien_phut, gia_co_ban)
SELECT t.ma, di.id, den.id, t.km, t.phut, t.gia
FROM (VALUES
  ('SG-DL', 'Bến xe Miền Đông mới', 'Bến xe Liên tỉnh Đà Lạt', 300, 420, 300000),
  ('DL-SG', 'Bến xe Liên tỉnh Đà Lạt', 'Bến xe Miền Đông mới', 300, 420, 300000),
  ('SG-NT', 'Bến xe Miền Đông mới', 'Bến xe phía Nam Nha Trang', 430, 540, 280000),
  ('SG-CT', 'Bến xe Miền Tây', 'Bến xe Trung tâm Cần Thơ', 170, 210, 165000),
  ('SG-VT', 'Bến xe Miền Đông mới', 'Bến xe Vũng Tàu', 100, 150, 160000),
  ('HN-DN', 'Bến xe Giáp Bát', 'Bến xe Trung tâm Đà Nẵng', 760, 900, 450000)
) AS t (ma, ben_di, ben_den, km, phut, gia)
JOIN ben_xe di ON di.ten = t.ben_di
JOIN ben_xe den ON den.ten = t.ben_den
-- giữ id theo đúng thứ tự liệt kê: tuyến 1 là SG-DL
ORDER BY array_position(ARRAY['SG-DL', 'DL-SG', 'SG-NT', 'SG-CT', 'SG-VT', 'HN-DN'], t.ma);

-- Điểm dừng mặc định của từng tuyến (thứ tự, số phút tính từ lúc xe rời điểm đầu)
INSERT INTO tuyen_diem_dung (tuyen_id, diem_id, thu_tu, phut_tu_luc_di, loai)
SELECT t.id, d.id, x.thu_tu, x.phut, x.loai
FROM (VALUES
  ('SG-DL', 'Bến xe Miền Đông mới', 1, 0, 'don'),
  ('SG-DL', 'Ngã tư Dầu Giây', 2, 90, 'ca_hai'),
  ('SG-DL', 'Trạm dừng Bảo Lộc', 3, 270, 'ca_hai'),
  ('SG-DL', 'Bến xe Liên tỉnh Đà Lạt', 4, 420, 'tra'),
  ('DL-SG', 'Bến xe Liên tỉnh Đà Lạt', 1, 0, 'don'),
  ('DL-SG', 'Trạm dừng Bảo Lộc', 2, 150, 'ca_hai'),
  ('DL-SG', 'Ngã tư Dầu Giây', 3, 330, 'ca_hai'),
  ('DL-SG', 'Bến xe Miền Đông mới', 4, 420, 'tra'),
  ('SG-NT', 'Văn phòng Quận 1', 1, 0, 'don'),
  ('SG-NT', 'Bến xe Miền Đông mới', 2, 45, 'don'),
  ('SG-NT', 'Ngã tư Dầu Giây', 3, 135, 'ca_hai'),
  ('SG-NT', 'Ngã ba Cam Ranh', 4, 480, 'tra'),
  ('SG-NT', 'Bến xe phía Nam Nha Trang', 5, 540, 'tra'),
  ('SG-CT', 'Bến xe Miền Tây', 1, 0, 'don'),
  ('SG-CT', 'Ngã ba Trung Lương', 2, 60, 'ca_hai'),
  ('SG-CT', 'Bến xe Trung tâm Cần Thơ', 3, 210, 'tra'),
  ('SG-VT', 'Bến xe Miền Đông mới', 1, 0, 'don'),
  ('SG-VT', 'Bến xe Vũng Tàu', 2, 150, 'tra'),
  ('HN-DN', 'Bến xe Giáp Bát', 1, 0, 'don'),
  ('HN-DN', 'Bến xe Trung tâm Đà Nẵng', 2, 900, 'tra')
) AS x (ma_tuyen, ten_diem, thu_tu, phut, loai)
JOIN tuyen t ON t.ma_tuyen = x.ma_tuyen
JOIN diem_don_tra d ON d.ten = x.ten_diem;
