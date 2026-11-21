-- DỮ LIỆU GIẢ để demo module noi-dung (Phúc). Nội dung chính sách hủy vé, hoàn tiền là bản nháp
-- cho demo, nhóm chưa chốt (docs/phan-tich-khung-du-an.md mục 7.5); chốt xong thì sửa ở trang Q10.
-- Ngày đăng, ngày khuyến mãi tính theo ngày chạy seed để lúc demo luôn có tin mới và khuyến mãi đang chạy.

INSERT INTO tin_tuc (tieu_de, slug, tom_tat, noi_dung, trang_thai, ngay_dang) VALUES
  ('Mở bán vé Tết 2027', 'mo-ban-ve-tet-2027',
   'Vé các tuyến đi miền Tây, Đà Lạt, Nha Trang dịp Tết mở bán từ hôm nay.',
   '<p>Vé dịp Tết 2027 đã mở bán trên website. Khách nên đặt sớm để chọn được ghế mong muốn.</p><p>Đây là tin mẫu để demo.</p>',
   'da_dang', now() - interval '1 day'),
  ('Thêm chuyến tối tuyến Sài Gòn - Đà Lạt', 'them-chuyen-toi-sai-gon-da-lat',
   'Bổ sung chuyến khởi hành 22 giờ hằng ngày bằng xe giường nằm.',
   '<p>Từ tuần sau, tuyến Sài Gòn - Đà Lạt có thêm chuyến 22 giờ.</p><p>Đây là tin mẫu để demo.</p>',
   'da_dang', now() - interval '3 days'),
  ('Hướng dẫn đặt vé trực tuyến', 'huong-dan-dat-ve-truc-tuyen',
   'Bốn bước tìm chuyến, chọn ghế, nhập thông tin và thanh toán.',
   '<ol><li>Tìm chuyến</li><li>Chọn ghế</li><li>Nhập thông tin</li><li>Thanh toán</li></ol><p>Đây là tin mẫu để demo.</p>',
   'da_dang', now() - interval '7 days'),
  ('Lịch nghỉ lễ của văn phòng', 'lich-nghi-le-van-phong',
   'Bản nháp, chưa đăng.',
   '<p>Bản nháp.</p>',
   'nhap', NULL);

INSERT INTO khuyen_mai (tieu_de, mo_ta, tu_ngay, den_ngay, trang_thai) VALUES
  ('Giảm 10% tuyến Sài Gòn - Đà Lạt', 'Áp dụng cho vé đặt trên website (khuyến mãi mẫu để demo).',
   current_date - 5, current_date + 30, 'hien'),
  ('Đi nhóm 4 người tặng nước uống', 'Áp dụng mọi tuyến (khuyến mãi mẫu để demo).',
   current_date, current_date + 14, 'hien'),
  ('Khuyến mãi tháng trước', 'Đã hết hạn, không hiện ở trang chủ.',
   current_date - 40, current_date - 10, 'hien'),
  ('Khuyến mãi đang ẩn', 'Đang ẩn, không hiện ở trang chủ.',
   current_date - 1, current_date + 10, 'an');

INSERT INTO cau_hoi (cau_hoi, tra_loi, nhom, thu_tu) VALUES
  ('Hủy vé có mất phí không?',
   'Vé đã thanh toán hủy được khi còn từ 24 giờ trở lên trước giờ chạy, tiền hoàn theo chính sách hủy vé (bản nháp, nhóm chưa chốt).',
   'Hủy vé', 1),
  ('Làm sao để hủy vé đã đặt?',
   'Vào Tra cứu đặt chỗ, nhập mã đặt chỗ và số điện thoại, rồi bấm Hủy vé.',
   'Hủy vé', 2),
  ('Tôi có cần in vé giấy không?',
   'Không cần. Đưa mã QR trong email vé điện tử cho nhân viên soát vé là được.',
   'Lên xe', 1),
  ('Nên có mặt ở bến trước giờ chạy bao lâu?',
   'Nên có mặt trước 30 phút để soát vé và gửi hành lý.',
   'Lên xe', 2),
  ('Được mang bao nhiêu hành lý?',
   'Mỗi khách mang theo tối đa 20 kg hành lý ký gửi và 1 túi xách tay (số liệu mẫu).',
   'Hành lý', 1),
  ('Thanh toán bằng cách nào?',
   'Thanh toán trực tuyến khi đặt vé. Ghế được giữ 10 phút, quá thời gian chưa thanh toán thì ghế được mở lại.',
   'Thanh toán', 1);

INSERT INTO chinh_sach (slug, tieu_de, noi_dung) VALUES
  ('huy-ve', 'Chính sách hủy vé',
   '<p>Vé đã thanh toán hủy được khi còn từ 24 giờ trở lên trước giờ chạy.</p><p>Bản nháp để demo, nhóm chưa chốt mức hoàn tiền.</p>'),
  ('hoan-tien', 'Chính sách hoàn tiền',
   '<p>Chuyến bị nhà xe hủy thì hoàn 100% tiền vé.</p><p>Bản nháp để demo, nhóm chưa chốt.</p>'),
  ('hanh-ly', 'Quy định hành lý',
   '<p>Mỗi khách mang tối đa 20 kg hành lý ký gửi và 1 túi xách tay (số liệu mẫu).</p>'),
  ('bao-mat', 'Chính sách bảo mật',
   '<p>Thông tin khách hàng chỉ dùng để đặt vé và liên hệ về chuyến đi.</p>');
