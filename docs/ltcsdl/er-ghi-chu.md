# Ghi chú sơ đồ ER/EER (bản nháp cho mục 3)

Sơ đồ: [er.png](er.png), file chỉnh sửa: [er.drawio](er.drawio) (mở bằng https://app.diagrams.net).

Sơ đồ có 17 tập thực thể (14 thực thể và 3 lớp con của NGƯỜI DÙNG), 18 mối kết hợp, 2 quan hệ N–N và 1 chuyên biệt hóa. Như vậy đủ cả ba yêu cầu của đặc tả: ít nhất 6 tập thực thể, có quan hệ N–N, có tổng quát/chuyên biệt.

## Mối kết hợp và bản số

Bản số (min,max) ghi ở phía thực thể: một thực thể tham gia mối kết hợp ít nhất min, nhiều nhất max lần.

| Mối kết hợp                                                   | Thực thể 1            | Thực thể 2             | Trong CSDL                                                |
| ------------------------------------------------------------- | --------------------- | ---------------------- | --------------------------------------------------------- |
| thuộc bến                                                     | ĐIỂM ĐÓN TRẢ (0,1)    | BẾN XE (0,n)           | `diem_don_tra.ben_xe_id` (có thể trống)                   |
| đi từ                                                         | TUYẾN (1,1)           | BẾN XE (0,n)           | `tuyen.ben_di_id`                                         |
| đến                                                           | TUYẾN (1,1)           | BẾN XE (0,n)           | `tuyen.ben_den_id`                                        |
| dừng tại (N–N, thuộc tính `thu_tu`, `phut_tu_luc_di`, `loai`) | TUYẾN (0,n)           | ĐIỂM ĐÓN TRẢ (0,n)     | bảng `tuyen_diem_dung`                                    |
| có ghế (xác định)                                             | SƠ ĐỒ GHẾ (1,n)       | GHẾ (1,1)              | `so_do_ghe_vi_tri.so_do_id`, xóa theo sơ đồ               |
| dùng                                                          | XE (1,1)              | SƠ ĐỒ GHẾ (0,n)        | `xe.so_do_ghe_id`                                         |
| chạy                                                          | CHUYẾN (1,1)          | TUYẾN (0,n)            | `chuyen.tuyen_id`                                         |
| dùng xe                                                       | CHUYẾN (0,1)          | XE (0,n)               | `chuyen.xe_id`, trống khi chuyến `draft` hoặc `cancelled` |
| ĐIỂM DỪNG CHUYẾN (thực thể kết hợp, N–N)                      | CHUYẾN (0,n)          | ĐIỂM ĐÓN TRẢ (0,n)     | bảng `chuyen_diem_dung`                                   |
| đặt cho                                                       | ĐẶT CHỖ (1,1)         | CHUYẾN (0,n)           | `dat_cho.chuyen_id`                                       |
| đặt                                                           | ĐẶT CHỖ (0,1)         | KHÁCH HÀNG (0,n)       | `dat_cho.nguoi_dung_id` (khách không đăng nhập thì trống) |
| đón tại, trả tại                                              | ĐẶT CHỖ (0,1)         | ĐIỂM DỪNG CHUYẾN (0,n) | `dat_cho.diem_don_id`, `diem_tra_id`                      |
| gồm vé                                                        | VÉ (1,1)              | ĐẶT CHỖ (1,n)          | `ve.dat_cho_id`                                           |
| check-in                                                      | VÉ (0,1)              | NGƯỜI DÙNG (0,n)       | `ve.checkin_boi`; chỉ nhân viên và quản trị soát được vé  |
| thanh toán cho                                                | THANH TOÁN (1,1)      | ĐẶT CHỖ (0,n)          | `thanh_toan.dat_cho_id`                                   |
| ghi nhận (xác định)                                           | LỊCH SỬ ĐẶT CHỖ (1,1) | ĐẶT CHỖ (1,n)          | `dat_cho_lich_su.dat_cho_id`, trigger ghi                 |
| được cấp                                                      | MÃ XÁC THỰC (1,1)     | NGƯỜI DÙNG (0,n)       | `ma_xac_thuc.nguoi_dung_id`                               |
| làm việc tại                                                  | NHÂN VIÊN (1,1)       | BẾN XE (0,n)           | `nguoi_dung.ben_xe_id`, CHECK nhân viên phải có bến       |

Chuyên biệt hóa: NGƯỜI DÙNG chia thành KHÁCH HÀNG, NHÂN VIÊN, QUẢN TRỊ theo `vai_tro`. Ràng buộc là rời nhau (mỗi người một vai trò) và toàn phần (`vai_tro` NOT NULL, CHECK 3 giá trị).

## Quyết định khi vẽ

- Không vẽ cột khóa ngoại, vì chúng đã thể hiện bằng mối kết hợp. Cũng không vẽ `tao_luc`, `cap_nhat_luc`, là các cột kỹ thuật.
- GHẾ là thực thể yếu với khóa riêng phần `ma_ghe`, vì mã ghế chỉ không trùng trong một sơ đồ (UNIQUE `so_do_id, ma_ghe`).
- LỊCH SỬ ĐẶT CHỖ là thực thể yếu với khóa riêng phần `id`. Không dùng `luc` làm khóa riêng phần được, vì hai lần đổi trạng thái trong cùng một giao dịch có cùng `now()`.
- ĐIỂM DỪNG CHUYẾN vẽ thành thực thể kết hợp chứ không phải hình thoi, vì ĐẶT CHỖ trỏ thẳng vào nó.
- `tien_ich` là thuộc tính đa trị. `tong_ghe` và `tong_tien` là thuộc tính dẫn xuất; hai thuộc tính này khớp với các chỗ phi chuẩn hóa có chủ đích ở mục 4.
- `lien_he` của ĐẶT CHỖ là thuộc tính phức hợp (`ho_ten`, `so_dien_thoai`, `email`). Đây là thông tin liên hệ của lần đặt, không phải bản sao của NGƯỜI DÙNG.
- "check-in" nối với NGƯỜI DÙNG chứ không phải NHÂN VIÊN, vì trang soát vé N02 cho cả nhân viên và quản trị soát vé (`src/modules/soat-ve/n02.js`). Khách hàng không soát được; điều này do ứng dụng kiểm tra, khóa ngoại trong CSDL không chặn.
- `ma_huy_vang_lai` của ĐẶT CHỖ là thuộc tính phức hợp (`bam`, `het_han`, `ly_do`), chỉ có giá trị khi khách không đăng nhập đang chờ xác nhận hủy qua email (migration 430).
- `phien_ban_mat_khau` của NGƯỜI DÙNG là thuộc tính thường, tăng mỗi lần đổi mật khẩu (migration 210).
- Không có mối kết hợp VÉ–GHẾ: `ve.ma_ghe` chỉ là thuộc tính, CSDL không có khóa ngoại tới `so_do_ghe_vi_tri`.
- Bản số vẽ theo nghiệp vụ nên chặt hơn CSDL ở 3 chỗ: sơ đồ ghế có ít nhất 1 ghế, đặt chỗ có ít nhất 1 vé, đặt chỗ có ít nhất 1 dòng lịch sử (trigger ghi ngay khi tạo). CSDL không có ràng buộc buộc 3 điều này.

## Cần nhóm xác nhận khi soát

1. Cả nhóm: giữ bản số (1,n) theo nghiệp vụ ở 3 chỗ trên, hay đổi về (0,n) cho khớp CSDL?
2. Phúc: thầy có đồng ý bỏ `phien` và 4 bảng nội dung khỏi phạm vi không? Nếu không, cần thêm 4 thực thể rời (không có mối kết hợp nào).
3. Phúc: `xe.tien_ich` có tách thành bảng riêng trước khi nộp không? Sơ đồ ER không đổi (vẫn là thuộc tính đa trị), chỉ mục 4 và mục 5 phải sửa theo.

File `er.png` được xuất từ cùng bố cục với `er.drawio`. Sau khi sửa trong draw.io, xuất lại ảnh bằng File → Export as → PNG.
