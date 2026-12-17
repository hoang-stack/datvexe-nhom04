# Cơ sở dữ liệu

- `migrations/`: file SQL tạo và đổi cấu trúc bảng. Chạy theo thứ tự tên file, mỗi file **một lần** (`npm run db:migrate`).
- `seeds/`: dữ liệu mẫu để demo, file `.sql` hoặc `.js` (`npm run db:seed`). Dữ liệu giả phải ghi rõ là dữ liệu giả.
- Docker tự chạy migrate + seed mỗi lần app khởi động; chỉ chạy file mới.
- Làm lại từ đầu (xóa sạch dữ liệu đang dev): `npm run db:reset`.

## Quy ước đánh số theo người phụ trách

Mỗi người dùng một dải số riêng, để 4 người thêm file cùng lúc không trùng tên. Thứ tự dải đi theo khóa ngoại: bảng được tham chiếu phải có số nhỏ hơn.

| Dải       | Module (người)     | Bảng                                                                                        |
| --------- | ------------------ | ------------------------------------------------------------------------------------------- |
| 000 – 099 | khung dự án        | tiện ích chung (`bo_dau`, `dat_cap_nhat_luc`), `phien`                                      |
| 100 – 199 | danh-muc (Phúc)    | `ben_xe`, `diem_don_tra`, `tuyen`, `tuyen_diem_dung`, `so_do_ghe`, `so_do_ghe_vi_tri`, `xe` |
| 200 – 299 | tai-khoan (Hoàng)  | `nguoi_dung` (tham chiếu `ben_xe`), `ma_xac_thuc`                                           |
| 300 – 399 | chuyen (Trúc Đào)  | `chuyen`, `chuyen_diem_dung`                                                                |
| 400 – 499 | dat-ve (Thịnh)     | `dat_cho`, `ve`, `thanh_toan`                                                               |
| 500 – 599 | noi-dung (Phúc)    | `tin_tuc`, `khuyen_mai`, `cau_hoi`, `chinh_sach`                                            |
| 600 – 699 | bao-cao (Trúc Đào) | view báo cáo (đọc `dat_cho`, `ve`, `chuyen`)                                                |

Tên file: `<số>_<module>_<mô-tả>.sql`, ví dụ `200_tai-khoan_tao-bang-nguoi-dung.sql`, `201_tai-khoan_them-cot-khoa-den.sql`. File seed dùng cùng số với migration của bảng đó.

## Quy tắc

1. Không sửa file migration đã lên `main`. Muốn đổi bảng thì tạo file mới (`ALTER TABLE ...`).
2. Chỉ tạo và sửa bảng của module mình. Đổi bảng của người khác phải qua Pull Request có trưởng nhóm duyệt.
3. Đặt tên ràng buộc rõ ràng (`CONSTRAINT ben_xe_ten_tinh_key UNIQUE (...)`) để đăng ký thông báo lỗi tiếng Việt bằng `dangKyThongBaoLoi` (`backend/lib/loi-csdl.js`).
4. Tên bảng, cột: tiếng Việt không dấu, snake_case. Trạng thái giữ tiếng Anh như Hình 1 trong đề (`pending`, `paid`, ...).
5. Thời gian dùng `timestamptz`; tiền dùng `numeric(12,0)` (đồng); mọi bảng nên có `tao_luc`, `cap_nhat_luc`.
