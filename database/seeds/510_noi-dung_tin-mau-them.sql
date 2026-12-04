-- DỮ LIỆU GIẢ: thêm tin cũ hơn để thử nút "Xem thêm" của K09 (mỗi lần hiện 6 tin).
INSERT INTO tin_tuc (tieu_de, slug, tom_tat, noi_dung, trang_thai, ngay_dang)
SELECT t.tieu_de, t.slug, t.tom_tat,
       '<p>' || t.tom_tat || '</p><p>Đây là tin mẫu để demo.</p>', 'da_dang',
       now() - make_interval(days => t.so_ngay)
FROM (VALUES
  ('Điểm đón mới tại Văn phòng Quận 1', 'diem-don-moi-tai-van-phong-quan-1', 'Khách các tuyến từ TP. Hồ Chí Minh có thể lên xe tại Văn phòng Quận 1.', 12),
  ('Thay xe Limousine tuyến Sài Gòn - Vũng Tàu', 'thay-xe-limousine-tuyen-sai-gon-vung-tau', 'Xe 9 chỗ, có cổng sạc USB ở mỗi ghế.', 16),
  ('Nhắc khách đến bến trước 30 phút', 'nhac-khach-den-ben-truoc-30-phut', 'Đến sớm để soát vé và gửi hành lý, xe chạy đúng giờ.', 21),
  ('Vé điện tử có mã QR', 've-dien-tu-co-ma-qr', 'Đưa mã QR trên điện thoại cho nhân viên soát vé, không cần in vé.', 27),
  ('Tuyến Hà Nội - Đà Nẵng chạy lại', 'tuyen-ha-noi-da-nang-chay-lai', 'Mỗi ngày một chuyến giường nằm, khởi hành buổi chiều.', 34),
  ('Cảnh báo website giả mạo', 'canh-bao-website-gia-mao', 'Chỉ đặt vé trên website chính thức, không chuyển khoản cho người lạ.', 41)
) AS t (tieu_de, slug, tom_tat, so_ngay);
