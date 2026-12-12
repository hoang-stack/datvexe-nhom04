# DBP — API đặt chỗ (Nguyễn Phú Thịnh)

Nhánh đích: `ltcsdl`. 5 API quản trị, 10 ca nghiệp vụ Postman, 2 hàm SQL dùng trong API chi tiết và ví dụ trigger lịch sử đã có từ migration 410. Không mở thêm chức năng Web.

## 1. Hợp đồng API

| Mã | HTTP | Đường dẫn | Thành công | Ca lỗi chính |
|---|---|---|---|---|
| DC01–02 | GET | /api/v1/dat-cho | 200, danh sách và phân trang | 400, năm 0000 hoặc tham số sai |
| DC03–04 | GET | /api/v1/dat-cho/:maDatCho | 200, chi tiết | 404, mã không tồn tại |
| DC05–06 | POST | /api/v1/dat-cho | 201 + Location, đơn pending | 409, ghế đã giữ/bán |
| DC07–08 | PUT | /api/v1/dat-cho/:maDatCho | 200, đơn sau sửa | 400, số điện thoại sai |
| DC09–10 | POST | /api/v1/dat-cho/:maDatCho/huy | 200, đơn cancelled và tiền hoàn | 409, hủy lại |

Cả 5 API chỉ cho `quan_tri`. 401 CHUA_DANG_NHAP, 403 KHONG_CO_QUYEN; request ghi cần X-CSRF-Token (403 CSRF nếu sai/thiếu; middleware CSRF chạy trước phân quyền). Không trả token/hash hủy, mật khẩu hoặc thông tin phiên. Theo hợp đồng chung: thành công `{ duLieu, phanTrang? }`, lỗi `{ loi: { ma, thongBao, truong? } }`. Mã không tìm thấy đặt chỗ: KHONG_TIM_THAY_DAT_CHO; lỗi schema: DU_LIEU_KHONG_HOP_LE.

Danh sách: `q` (tìm chuỗi con mã, tối đa 8, ưu tiên khi có cả `ma` và `q`), `ma` (tương thích các bộ test đã bàn giao), `chuyenId` (integer 1–2147483647), `ngay` (ngày khởi hành Việt Nam YYYY-MM-DD, cấm năm 0000), `trangThai` (pending/paid/cancelled/expired/checked_in), `trang` mặc định 1, `moiTrang` mặc định 20, tối đa 100. Trang vượt cuối trả trang cuối. `sapXep=moi-nhat` mặc định, `sapXep=cu-nhat` xếp từ cũ đến mới. Dùng ID làm tiêu chí phụ khi cùng thời điểm tạo. Đơn chi tiết dùng mã đặt chỗ 8 ký tự A–Z/0–9 thay vì ID nội bộ, thống nhất Q07/K08. Danh sách trả maDatCho, hoTen, soDienThoai, chuyenId, gioKhoiHanh, soGhe, tongTien, trangThai, taoLuc. Chi tiết trả thêm id, nguoiDungId, email, diemDonId/diemTraId, giuDen, huyLuc, lyDoHuy, soTienHoan, tongTienVe, capNhatLuc và mảng ghe, thanhToan, lichSu; số tiền là số nguyên đồng.

POST JSON (thay ID theo dữ liệu demo):
```json
{"chuyenId":2,"ghe":["A02"],"hoTen":"Khach DBP","soDienThoai":"0900000441","email":"dbp-postman@example.invalid","diemDonId":4,"diemTraId":5}
```
Không dùng nguyên ID minh họa nếu chưa kiểm tra. Chọn 1–5 ghế có thật, không trùng, chuyến active chưa chạy. Hai điểm phải thuộc chuyến, đúng loại và thứ tự. Tạo đơn vãng lai (nguoiDungId=null), giữ 10 phút, chưa thanh toán; server sinh mã, giá, trạng thái. Không nhận trường tùy ý như tongTien hoặc nguoiDungId. Giữ ghế và ghi thông tin trong cùng transaction, rollback cả lịch sử nếu điểm sai. Khóa chuyến trước đơn/vé và giữ unique index chống đặt trùng.

PUT JSON gửi đủ hoTen, soDienThoai, email, diemDonId, diemTraId. Chỉ sửa đơn pending còn hạn của chuyến active chưa chạy; không đổi ghế, chuyến, chủ đơn, giá, hạn giữ, trạng thái. Mã hủy email cũ được vô hiệu. Hủy dùng POST /huy với `{"lyDo":"Thay doi ke hoach"}` (1–500 ký tự), không DELETE vật lý: pending còn hạn hoàn 0, paid còn ít nhất 24 giờ và chuyến active hoàn 90%, đã soát/hết hạn/hủy rồi trả 409. Tiền hoàn ghi nhận, không chuyển khoản thật. Hủy cả chuyến Q06 vẫn dùng hàm hiện có hoàn 100%.

## 2. Postman 10 ca

Import `dat-cho.postman_collection.json`, chạy cả bộ theo thứ tự, Cookie Jar bật. Dùng CSDL demo/test đã migrate/seed và đã tích hợp PR #43 (API xác thực). Điền baseUrl, emailQuanTri, matKhauMau; mật khẩu không lưu trong collection. Chọn một chuyến mẫu bằng truy vấn trong `dat-cho-fixture.sql`, điền chuyenId, diemDonId, diemTraId. Bước 0.4 tự chọn ghế trống và đọc giá qua API K04. Ba bước đầu GET CSRF, POST đăng nhập JSON, GET CSRF phiên mới; không dùng token phiên cũ. 4 bước chuẩn bị không tính vào 10 ca. DC05 tạo đơn giả, DC09 hủy giải phóng ghế; lịch sử đơn hủy được giữ để demo. Chỉ chạy trên dữ liệu thử, nếu thất bại giữa chừng hủy đơn thử hoặc chờ hết hạn; không reset dữ liệu dev. Khi #43 chưa merge, test Node vẫn chạy bằng login form Web.

## 3. SQL: 2 hàm và trigger

Migration mới `database/migrations/440_dat-ve_ham-dat-cho.sql`:
- `dbp_tong_tien_ve(integer)`: SUM giá vé của đơn, giữ giá lịch sử khi hủy; trả 0 nếu không có vé. Dùng trong chi tiết để đối chiếu tongTien.
- `dbp_lich_su_dat_cho(integer)`: trả id, trạng thái mới/cũ, ghi chú, thời điểm, mới nhất trước. API chi tiết sử dụng trực tiếp.
- Trigger `dat_cho_ghi_lich_su_trang_thai` ở migration 410: AFTER INSERT hoặc UPDATE OF trang_thai, gọi `ghi_lich_su_trang_thai_dat_cho()`, chỉ ghi khi trạng thái đổi. Không tạo trigger trùng. Sửa liên hệ không sinh dòng trạng thái mới.

Chạy `docs/ltcsdl/dat-cho-minh-hoa.sql` bằng psql trên DB demo/test: tự chọn ghế trống, tạo đơn + vé, gọi hàm 1, hủy, gọi hàm 2 để thấy pending → cancelled, rồi ROLLBACK. Kỳ vọng còn 0 đơn thử. Không chạy trên dữ liệu sản xuất. Có thể xem kết quả thực tế của một đơn: SELECT dbp_tong_tien_ve(id) FROM dat_cho WHERE ma_dat_cho='DEMO4001'; và SELECT * FROM dbp_lich_su_dat_cho(<id>);.

## 4. Khóa, phụ thuộc hàm và chuẩn hóa (gửi Sơn)

Căn cứ migration 400/410/430; không khẳng định toàn bộ schema đạt 3NF tuyệt đối khi còn dư thừa vật lý.

| Quan hệ | Khóa ứng viên | Phụ thuộc hàm chính |
|---|---|---|
| dat_cho | id; ma_dat_cho | id → toàn bộ cột còn lại; ma_dat_cho → toàn bộ cột còn lại |
| ve | id; (dat_cho_id, ma_ghe) | id → mọi cột; (dat_cho_id, ma_ghe) → mọi cột; dat_cho_id → chuyen_id (FK kép) |
| thanh_toan | id | id → dat_cho_id, so_tien, phuong_thuc, ma_giao_dich, ket_qua, luc |
| dat_cho_lich_su | id | id → dat_cho_id, trang_thai, trang_thai_cu, ghi_chu, luc |

ma_giao_dich UNIQUE nhưng nullable, không phải khóa ứng viên toàn phần. Unique partial (chuyen_id, ma_ghe) của ve chỉ áp dụng pending/paid/checked_in; không phải khóa toàn quan hệ. Unique partial thanh_toan(dat_cho_id) chỉ áp dụng ket_qua=thanh_cong; không cấm giao dịch thất bại nhiều lần. UNIQUE(id,chuyen_id) ở dat_cho là siêu khóa không tối thiểu dùng cho FK kép, không phải khóa ứng viên.

FK: dat_cho.chuyen_id → chuyen.id; nguoi_dung_id → nguoi_dung.id (nullable); diem_don_id/diem_tra_id → chuyen_diem_dung.id; ve(dat_cho_id,chuyen_id) → dat_cho(id,chuyen_id), checkin_boi → nguoi_dung.id; thanh_toan.dat_cho_id và dat_cho_lich_su.dat_cho_id → dat_cho.id. Bội số dat_cho 1–N ve, 1–N thanh_toan, 1–N lich_su; mỗi vé thuộc một đơn, mỗi đơn một chuyến. Ứng dụng yêu cầu ít nhất 1 vé khi tạo, FK tự nó không ép số lượng tối thiểu.

1NF: mỗi cột là giá trị đơn, ghế/giao dịch/lịch sử tách thành hàng riêng. 2NF/3NF: theo các FD nghiệp vụ chính ở dat_cho, thanh_toan, lich_su, thuộc tính không khóa phụ thuộc đầy đủ vào khóa và không có FD bắc cầu đã xác định giữa thuộc tính không khóa (mã đặt chỗ là khóa thay thế). Họ tên/email/điện thoại là snapshot của người đi, không giả định nguoi_dung_id → thông tin snapshot; tong_tien là tổng lưu theo thời điểm tạo, cần đối chiếu sum ve.gia (dữ liệu dẫn xuất có chủ đích, không phải chứng minh 3NF giữa hai bảng). Thông tin tuyến/xe/tên bến không lặp vào đơn. Điểm đón/trả có FD ngữ nghĩa đến chuyến; nếu xác định một điểm dừng cụ thể thì chuyen_id suy ra được, đây là dư thừa ràng buộc nghiệp vụ, FK đơn không bảo đảm cùng chuyến; API kiểm tra đúng chuyến và thứ tự. Không tuyên bố dat_cho vật lý luôn 3NF nếu xét các FD bổ sung này.

Riêng ve: dat_cho_id → chuyen_id; dat_cho_id không là siêu khóa của ve và chuyen_id không thuộc khóa ứng viên toàn phần, vi phạm 3NF (và phụ thuộc bộ phận của khóa ghép). Lý do giữ dư thừa: FK kép chống lệch chuyến và unique partial chống hai vé hiệu lực cùng ghế. Mô hình logic 3NF có thể bỏ ve.chuyen_id, lấy qua dat_cho, nhưng cần cơ chế riêng chống đặt trùng (bảng chiếm ghế hoặc trigger/transaction). Không thay schema Web sát hạn. Sơn nên nêu ngoại lệ này và phân biệt ER/EER logic với hiện thực PostgreSQL.

## 5. Kiểm thử

`tests/api-dat-cho.test.js`: 7 nhóm kiểm thử bao phủ 10 ca, phân quyền cả 5 API, CSRF, ngày 0000, tràn integer, rollback khi sai điểm, tạo/hủy đồng thời, sửa bị chặn khi hết hạn hoặc paid, hoàn 90%, chặn vé đã soát và trigger. Chạy npm run lint; npm test (chỉ reset DATABASE_URL_TEST). Không reset DATABASE_URL dev.
