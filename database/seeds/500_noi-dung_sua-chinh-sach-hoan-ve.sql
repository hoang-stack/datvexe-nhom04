-- Cập nhật nội dung mẫu cho demo. Giữ nội dung đã được sửa qua quản trị.
UPDATE cau_hoi
SET tra_loi = 'Vé đã thanh toán được hủy khi còn ít nhất 24 giờ trước giờ khởi hành. Khách được hoàn 90% giá vé và chịu phí hủy 10%. Còn dưới 24 giờ, khách không thể hủy vé. Nếu nhà xe hủy chuyến, khách được hoàn 100%.'
WHERE nhom = 'Hủy vé'
  AND cau_hoi = 'Hủy vé có mất phí không?'
  AND tra_loi = 'Vé đã thanh toán hủy được khi còn từ 24 giờ trở lên trước giờ chạy, tiền hoàn theo chính sách hủy vé (bản nháp, nhóm chưa chốt).';

UPDATE cau_hoi
SET tra_loi = 'Đăng nhập tài khoản đã đặt vé, vào Vé của tôi hoặc Tra cứu và hủy vé, rồi chọn Hủy vé nếu đơn còn đủ điều kiện. Khách đặt vé không cần tài khoản vui lòng liên hệ hỗ trợ để được hướng dẫn.'
WHERE nhom = 'Hủy vé'
  AND cau_hoi = 'Làm sao để hủy vé đã đặt?'
  AND tra_loi = 'Vào Tra cứu đặt chỗ, nhập mã đặt chỗ và số điện thoại, rồi bấm Hủy vé.';

UPDATE chinh_sach
SET noi_dung = '<p>Vé đã thanh toán được hủy khi còn ít nhất 24 giờ trước giờ khởi hành. Khách được hoàn 90% giá vé và chịu phí hủy 10%.</p><p>Còn dưới 24 giờ, khách không thể hủy vé. Nếu nhà xe hủy chuyến, khách được hoàn 100%.</p>'
WHERE slug = 'huy-ve'
  AND noi_dung = '<p>Vé đã thanh toán hủy được khi còn từ 24 giờ trở lên trước giờ chạy.</p><p>Bản nháp để demo, nhóm chưa chốt mức hoàn tiền.</p>';

UPDATE chinh_sach
SET noi_dung = '<p>Nếu nhà xe hủy chuyến, khách được hoàn 100% tiền vé.</p><p>Khách hủy vé đã thanh toán khi còn ít nhất 24 giờ trước giờ khởi hành được hoàn 90% và chịu phí hủy 10%. Còn dưới 24 giờ, khách không thể hủy vé.</p>'
WHERE slug = 'hoan-tien'
  AND noi_dung = '<p>Chuyến bị nhà xe hủy thì hoàn 100% tiền vé.</p><p>Bản nháp để demo, nhóm chưa chốt.</p>';
