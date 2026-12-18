# Mục 4. Lược đồ quan hệ và chuẩn hóa

> Cập nhật ngày 17/12/2026. Trúc Đào đã xác nhận `chuyen`, `chuyen_diem_dung`. Cột và khóa lấy từ CSDL đã chạy đến migration 600 trên nhánh `ltcsdl`. Phần phụ thuộc hàm của `dat_cho`, `ve`, `thanh_toan`, `dat_cho_lich_su` dựa trên phân tích của Thịnh (`dat-cho.md`, mục 4). Các bảng khác do Sơn viết từ migration và mã nguồn. Phúc đã xác nhận khóa của `ben_xe`, cách hiểu `xe.loai_xe` và việc không tách `xe.tien_ich`. Phần tài khoản được đối chiếu với migration 200. Thịnh đã rà lược đồ đặt chỗ và vé ở mục 4.5.

## 4.1. Lược đồ quan hệ

Quy ước: **in đậm** là khóa chính, _in nghiêng_ là khóa ngoại. Khóa ngoại trỏ tới bảng nào ghi ngay dưới mỗi quan hệ.

**Danh mục**

BEN_XE(**id**, ten, tinh_thanh, dia_chi, so_dien_thoai, tao_luc, cap_nhat_luc)

DIEM_DON_TRA(**id**, ten, dia_chi, tinh_thanh, _ben_xe_id_, loai, tao_luc, cap_nhat_luc)

- ben_xe_id → BEN_XE, được trống

TUYEN(**id**, ma_tuyen, _ben_di_id_, _ben_den_id_, quang_duong_km, thoi_gian_du_kien_phut, gia_co_ban, trang_thai, tao_luc, cap_nhat_luc)

- ben_di_id, ben_den_id → BEN_XE

TUYEN_DIEM_DUNG(**id**, _tuyen_id_, _diem_id_, thu_tu, phut_tu_luc_di, loai)

- tuyen_id → TUYEN, xóa theo tuyến
- diem_id → DIEM_DON_TRA

SO_DO_GHE(**id**, ten, so_tang, so_hang, so_cot, tong_ghe, tao_luc, cap_nhat_luc)

SO_DO_GHE_VI_TRI(**id**, _so_do_id_, ma_ghe, tang, hang, cot, loai_ghe)

- so_do_id → SO_DO_GHE, xóa theo sơ đồ

XE(**id**, bien_so, _so_do_ghe_id_, loai_xe, tien_ich, trang_thai, tao_luc, cap_nhat_luc)

- so_do_ghe_id → SO_DO_GHE

**Tài khoản**

NGUOI_DUNG(**id**, ho_ten, email, so_dien_thoai, mat_khau_bam, vai_tro, _ben_xe_id_, da_xac_thuc_email, trang_thai, so_lan_sai, khoa_den, phien_ban_mat_khau, tao_luc, cap_nhat_luc)

- ben_xe_id → BEN_XE, chỉ bắt buộc với nhân viên

MA_XAC_THUC(**id**, _nguoi_dung_id_, loai, token_bam, het_han, dung_luc, tao_luc)

- nguoi_dung_id → NGUOI_DUNG, xóa theo người dùng

**Chuyến xe**

CHUYEN(**id**, _tuyen_id_, _xe_id_, gio_khoi_hanh, gio_den_du_kien, gia_ve, trang_thai, ly_do_huy, tao_luc, cap_nhat_luc)

- tuyen_id → TUYEN
- xe_id → XE, chỉ được trống khi chuyến ở `draft` hoặc `cancelled`

CHUYEN_DIEM_DUNG(**id**, _chuyen_id_, _diem_id_, thu_tu, gio_du_kien, loai)

- chuyen_id → CHUYEN, xóa theo chuyến
- diem_id → DIEM_DON_TRA

**Đặt vé**

DAT_CHO(**id**, ma_dat_cho, _chuyen_id_, _nguoi_dung_id_, ho_ten, so_dien_thoai, email, _diem_don_id_, _diem_tra_id_, tong_tien, trang_thai, giu_den, huy_luc, ly_do_huy, so_tien_hoan, ma_huy_vang_lai_bam, ma_huy_vang_lai_het_han, ma_huy_vang_lai_ly_do, tao_luc, cap_nhat_luc)

- chuyen_id → CHUYEN
- nguoi_dung_id → NGUOI_DUNG, trống khi khách không đăng nhập
- diem_don_id, diem_tra_id → CHUYEN_DIEM_DUNG, trống khi khách mới giữ ghế

VE(**id**, _dat_cho_id_, _chuyen_id_, ma_ghe, gia, trang_thai, checkin_luc, _checkin_boi_, tao_luc, cap_nhat_luc)

- (dat_cho_id, chuyen_id) → DAT_CHO(id, chuyen_id), khóa ngoại kép
- checkin_boi → NGUOI_DUNG, trống khi vé chưa soát

THANH_TOAN(**id**, _dat_cho_id_, so_tien, phuong_thuc, ma_giao_dich, ket_qua, luc)

- dat_cho_id → DAT_CHO

DAT_CHO_LICH_SU(**id**, _dat_cho_id_, trang_thai, trang_thai_cu, ghi_chu, luc)

- dat_cho_id → DAT_CHO, xóa theo đặt chỗ

## 4.2. Ánh xạ từ ER/EER sang quan hệ

| Thành phần ER                                                                                                                       | Quy tắc ánh xạ                                                                                                                                                              | Kết quả                                                                                                                                                                                                                                                                              |
| ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Thực thể mạnh: BẾN XE, ĐIỂM ĐÓN TRẢ, TUYẾN, SƠ ĐỒ GHẾ, XE, CHUYẾN, NGƯỜI DÙNG, MÃ XÁC THỰC, ĐẶT CHỖ, VÉ, THANH TOÁN                 | Mỗi thực thể thành một bảng, khóa chính `id` tự tăng                                                                                                                        | `ben_xe`, `diem_don_tra`, `tuyen`, `so_do_ghe`, `xe`, `chuyen`, `nguoi_dung`, `ma_xac_thuc`, `dat_cho`, `ve`, `thanh_toan`                                                                                                                                                           |
| Thực thể yếu GHẾ, khóa riêng phần `ma_ghe`                                                                                          | Bảng riêng có khóa ngoại tới thực thể chủ, xóa theo chủ. Khóa lý thuyết là (khóa của chủ, khóa riêng phần); nhóm dùng `id` làm khóa chính và giữ khóa lý thuyết bằng UNIQUE | `so_do_ghe_vi_tri`, UNIQUE (so_do_id, ma_ghe)                                                                                                                                                                                                                                        |
| Thực thể yếu LỊCH SỬ ĐẶT CHỖ, khóa riêng phần `id`                                                                                  | Như trên. `id` đã không trùng trong cả bảng nên dùng thẳng làm khóa chính                                                                                                   | `dat_cho_lich_su`                                                                                                                                                                                                                                                                    |
| Mối kết hợp 1–N: thuộc bến, đi từ, đến, dùng, chạy, dùng xe, đặt cho, đặt, gồm vé, check-in, thanh toán cho, được cấp, làm việc tại | Khóa ngoại đặt ở bảng phía N. Phía N tham gia bắt buộc (min = 1) thì cột NOT NULL, không bắt buộc thì cho trống                                                             | `diem_don_tra.ben_xe_id`, `tuyen.ben_di_id`, `tuyen.ben_den_id`, `xe.so_do_ghe_id`, `chuyen.tuyen_id`, `chuyen.xe_id`, `dat_cho.chuyen_id`, `dat_cho.nguoi_dung_id`, `ve.dat_cho_id`, `ve.checkin_boi`, `thanh_toan.dat_cho_id`, `ma_xac_thuc.nguoi_dung_id`, `nguoi_dung.ben_xe_id` |
| Mối kết hợp N–N "dừng tại", có thuộc tính                                                                                           | Bảng riêng gồm hai khóa ngoại và các thuộc tính của mối kết hợp                                                                                                             | `tuyen_diem_dung`, UNIQUE (tuyen_id, diem_id)                                                                                                                                                                                                                                        |
| Thực thể kết hợp ĐIỂM DỪNG CHUYẾN (N–N giữa CHUYẾN và ĐIỂM ĐÓN TRẢ)                                                                 | Bảng riêng, có khóa chính `id` để bảng khác trỏ tới được                                                                                                                    | `chuyen_diem_dung`, UNIQUE (chuyen_id, diem_id)                                                                                                                                                                                                                                      |
| Mối kết hợp "đón tại", "trả tại"                                                                                                    | Hai khóa ngoại ở ĐẶT CHỖ trỏ vào bảng của thực thể kết hợp                                                                                                                  | `dat_cho.diem_don_id`, `dat_cho.diem_tra_id`                                                                                                                                                                                                                                         |
| Chuyên biệt hóa NGƯỜI DÙNG → KHÁCH HÀNG, NHÂN VIÊN, QUẢN TRỊ (rời nhau, toàn phần)                                                  | Một bảng cho cả lớp cha và lớp con, cột `vai_tro` phân loại                                                                                                                 | `nguoi_dung`; CHECK `vai_tro` nhận đúng 3 giá trị; CHECK nhân viên phải có `ben_xe_id`                                                                                                                                                                                               |
| Thuộc tính phức hợp `lien_he`, `ma_huy_vang_lai`                                                                                    | Mỗi thành phần thành một cột                                                                                                                                                | `dat_cho.ho_ten`, `so_dien_thoai`, `email`; `dat_cho.ma_huy_vang_lai_bam`, `_het_han`, `_ly_do`                                                                                                                                                                                      |
| Thuộc tính đa trị `tien_ich`                                                                                                        | Quy tắc chuẩn là tách bảng riêng. CSDL hiện lưu bằng mảng `text[]`, xem 4.4                                                                                                 | `xe.tien_ich`                                                                                                                                                                                                                                                                        |
| Thuộc tính dẫn xuất `tong_ghe`, `tong_tien`                                                                                         | Quy tắc chuẩn là không lưu. Nhóm chọn lưu, xem 4.4                                                                                                                          | `so_do_ghe.tong_ghe`, `dat_cho.tong_tien`                                                                                                                                                                                                                                            |

Chuyên biệt hóa dùng một bảng chứ không tách thành bốn bảng, vì chỉ lớp NHÂN VIÊN có thêm một mối kết hợp (làm việc tại bến), còn lại ba lớp có cùng thuộc tính và đăng nhập cùng một cách. Đổi lại, cột `ben_xe_id` trống với khách hàng và quản trị, và CSDL không chặn được việc `dat_cho.nguoi_dung_id` hay `ve.checkin_boi` trỏ tới người sai vai trò. Hai điều này do ứng dụng kiểm tra.

## 4.3. Phụ thuộc hàm và dạng chuẩn

Cách xét: với mỗi bảng, liệt kê **mọi** khóa ứng viên chứ không chỉ `id`, rồi xét

- 2NF: thuộc tính không khóa không phụ thuộc vào một phần của khóa ứng viên nào;
- 3NF: với mỗi phụ thuộc hàm X → A, hoặc X là siêu khóa, hoặc A thuộc một khóa ứng viên;
- BCNF: với mỗi phụ thuộc hàm X → A, X phải là siêu khóa.

Mọi bảng đều có `id` nên mọi thuộc tính phụ thuộc vào `id`. Phần dưới chỉ nêu các phụ thuộc hàm khác.

| Bảng               | Khóa ứng viên                                       | Phụ thuộc hàm ngoài `id` → mọi cột                                                                      | Dạng chuẩn                              |
| ------------------ | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| `ben_xe`           | id; (tinh_thanh, ten)                               | (tinh_thanh, ten) → mọi cột                                                                             | BCNF                                    |
| `diem_don_tra`     | id; (tinh_thanh, ten)                               | (tinh_thanh, ten) → mọi cột; **ben_xe_id → tinh_thanh** khi có bến                                      | 3NF, không đạt BCNF                     |
| `tuyen`            | id; ma_tuyen                                        | ma_tuyen → mọi cột                                                                                      | BCNF                                    |
| `tuyen_diem_dung`  | id; (tuyen_id, diem_id); (tuyen_id, thu_tu)         | Mỗi khóa → mọi cột                                                                                      | BCNF                                    |
| `so_do_ghe`        | id; ten                                             | ten → mọi cột                                                                                           | BCNF                                    |
| `so_do_ghe_vi_tri` | id; (so_do_id, ma_ghe); (so_do_id, tang, hang, cot) | Mỗi khóa → mọi cột; **ma_ghe → tang**                                                                   | 3NF, không đạt BCNF                     |
| `xe`               | id; bien_so                                         | bien_so → mọi cột                                                                                       | **Không đạt 1NF** (cột mảng `tien_ich`) |
| `nguoi_dung`       | id; email                                           | email → mọi cột                                                                                         | BCNF                                    |
| `ma_xac_thuc`      | id; token_bam                                       | token_bam → mọi cột                                                                                     | BCNF                                    |
| `chuyen`           | id                                                  | Không có                                                                                                | BCNF                                    |
| `chuyen_diem_dung` | id; (chuyen_id, thu_tu); (chuyen_id, diem_id)       | Mỗi khóa → mọi cột                                                                                      | BCNF                                    |
| `dat_cho`          | id; ma_dat_cho                                      | ma_dat_cho → mọi cột; **diem_don_id → chuyen_id**, **diem_tra_id → chuyen_id** khi đã chọn điểm         | 2NF, **không đạt 3NF**                  |
| `ve`               | id; (dat_cho_id, ma_ghe)                            | (dat_cho_id, ma_ghe) → mọi cột; **dat_cho_id → chuyen_id**; **chuyen_id → gia** (theo quy tắc hiện tại) | 1NF, **không đạt 2NF**                  |
| `thanh_toan`       | id                                                  | Không có                                                                                                | BCNF                                    |
| `dat_cho_lich_su`  | id                                                  | Không có                                                                                                | BCNF                                    |

Tóm lại, 12 trong 15 bảng đạt 3NF. Ba bảng còn lại là `xe`, `dat_cho` và `ve`: lý do giữ ở 4.4, lược đồ đạt 3NF tương ứng ở 4.5.

Năm bảng không trình bày chi tiết (mục 2.5) cũng chỉ có phụ thuộc hàm vào khóa: `tin_tuc` và `chinh_sach` có hai khóa `id`, `slug`; `khuyen_mai` và `cau_hoi` có khóa `id`; `phien` có khóa `sid`, cột `sess` là một khối JSON do thư viện đọc ghi trọn vẹn.

### Giải thích từng bảng

**`ben_xe`.** Khóa (tinh_thanh, ten) có hai thuộc tính nên phải xét 2NF: địa chỉ và số điện thoại không suy ra được chỉ từ tỉnh hay chỉ từ tên bến. Không có phụ thuộc giữa các thuộc tính không khóa.

**`diem_don_tra`.** Điểm nằm trong bến thì có cùng tỉnh với bến, tức ben_xe_id → tinh_thanh. Bảng vẫn đạt 3NF vì `tinh_thanh` thuộc khóa (tinh_thanh, ten), nhưng không đạt BCNF vì `ben_xe_id` không phải siêu khóa: một bến có thể có nhiều điểm. Đây là chỗ dư thừa có thật và từng gây dị thường cập nhật: đổi tỉnh của bến mà tỉnh của các điểm không đổi theo. Trigger `ben_xe_dong_bo_tinh_diem` (migration 110) xử lý việc này.

**`tuyen`.** Không coi (ben_di_id, ben_den_id) là khóa, vì CSDL cho phép hai tuyến khác nhau giữa cùng hai bến, ví dụ đi đường khác. Vì vậy cũng không có phụ thuộc (ben_di_id, ben_den_id) → quang_duong_km.

**`tuyen_diem_dung`.** `phut_tu_luc_di` và `loai` là của một điểm trên một tuyến, cần cả `tuyen_id` và `diem_id` mới xác định. `loai` ở đây khác `diem_don_tra.loai`: cùng một điểm có thể chỉ đón ở tuyến này và chỉ trả ở tuyến khác.

**`so_do_ghe_vi_tri`.** Ứng dụng sinh mã ghế theo tầng: tầng 1 là A01, A02..., tầng 2 là B01, B02... Vì vậy ma_ghe → tang. `tang` thuộc khóa (so_do_id, tang, hang, cot) nên vẫn đạt 3NF. `loai_ghe` chọn riêng cho từng ô nên cần cả khóa.

**`xe`.** Cột mảng `tien_ich` làm bảng không đạt 1NF, xem 4.4. Không có phụ thuộc so_do_ghe_id → loai_xe: loại xe là tên nhập tự do cho từng xe, sơ đồ ghế chọn riêng, CSDL không ràng buộc hai cột này với nhau. Trong 6 xe mẫu, các xe cùng sơ đồ có cùng loại xe chỉ do cách tạo dữ liệu mẫu.

**`nguoi_dung`.** Email không trùng, không phân biệt hoa thường, nhờ chỉ mục UNIQUE trên lower(email). Số điện thoại không phải khóa vì CSDL cho phép hai tài khoản cùng số. `ben_xe_id` chỉ cho biết nơi làm việc, không suy ra được `vai_tro`.

**`ma_xac_thuc`.** Khóa là `token_bam`. Bộ (nguoi_dung_id, loai) không phải khóa, vì một người có thể được cấp nhiều mã cùng loại theo thời gian.

**`chuyen`.** Chỉ có khóa `id`. Hai chuyến cùng tuyến, cùng giờ được phép tồn tại nếu chạy bằng hai xe khác nhau, nên (tuyen_id, gio_khoi_hanh) không phải khóa. CSDL chỉ chặn một xe chạy hai chuyến chồng giờ, bằng ràng buộc `chuyen_xe_khong_chong_gio`. Cặp (xe_id, gio_khoi_hanh) cũng không phải khóa, vì chuyến nháp được để trống xe và chuyến đã hủy không bị ràng buộc này xét tới. `gia_ve` không suy ra từ tuyến: trong dữ liệu mẫu có 66 trên 401 chuyến giá khác `tuyen.gia_co_ban`. `gio_den_du_kien` xem 4.4.

**`chuyen_diem_dung`.** Theo nghiệp vụ, một chuyến không dừng hai lần ở cùng một điểm, nên (chuyen_id, diem_id) cũng là khóa ứng viên. CSDL giữ quy tắc này bằng ràng buộc `chuyen_diem_dung_diem_key` (migration 310), giống `tuyen_diem_dung_diem_key` ở bảng `tuyen_diem_dung`.

**`dat_cho`.** `ho_ten`, `so_dien_thoai`, `email` là thông tin liên hệ của lần đặt. Khách không đăng nhập vẫn đặt được và người có tài khoản có thể đặt hộ người khác, nên không có phụ thuộc nguoi_dung_id → ho_ten. Điểm đón và điểm trả là điểm dừng của một chuyến cụ thể, nên khi đã chọn điểm thì diem_don_id → chuyen_id và diem_tra_id → chuyen_id. Lúc mới giữ ghế, hai cột này có thể còn trống, khi đó không suy ra được chuyến từ chúng. `chuyen_id` không thuộc khóa nào, do đó bảng đạt 2NF nhưng không đạt 3NF.

**`ve`.** Một đặt chỗ chỉ cho một chuyến nên dat_cho_id → chuyen_id. `dat_cho_id` là một phần của khóa ứng viên (dat_cho_id, ma_ghe), do đó đây là phụ thuộc bộ phận và bảng không đạt 2NF (kéo theo không đạt 3NF). `trang_thai` của vé không suy ra từ đặt chỗ: đặt chỗ 3 ghế mà mới soát 1 vé thì vé đó là `checked_in`, hai vé kia và đặt chỗ vẫn là `paid`. Hiện giá chuyến chỉ sửa được khi chuyến còn nháp, nên các vé cùng chuyến luôn cùng giá, tức chuyen_id → gia cũng đúng. Đây là thêm một chỗ dư thừa có chủ đích, xem 4.4.

**`thanh_toan`.** `ma_giao_dich` có UNIQUE nhưng được trống nên không phải khóa ứng viên. Một đặt chỗ có thể có nhiều lần thanh toán thất bại, nên `dat_cho_id` cũng không phải khóa. `so_tien` là số tiền của từng lần giao dịch; cổng giả lập hiện luôn thu đủ một lần, nhưng nhóm không coi dat_cho_id → so_tien là quy tắc.

**`dat_cho_lich_su`.** `ghi_chu` gần như suy ra được từ `trang_thai`, trừ trạng thái `cancelled`: khi đó trigger ghi lý do hủy thật của từng đặt chỗ. Vì vậy không có phụ thuộc trang_thai → ghi_chu.

## 4.4. Các chỗ phi chuẩn hóa có chủ đích

### Vi phạm dạng chuẩn trong cùng một bảng

| Chỗ                       | Vi phạm                                                                | Vì sao giữ                                                                                                                                                                  | Cách giữ dữ liệu khớp nhau                                                                                                                                                               |
| ------------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ve.chuyen_id`            | 2NF: dat_cho_id → chuyen_id                                            | Chỉ mục duy nhất (chuyen_id, ma_ghe) cần `chuyen_id` nằm ngay trong bảng `ve` để chặn hai người giữ cùng ghế trong CSDL. Bỏ cột này thì phải tự viết trigger hoặc khóa bảng | Khóa ngoại kép (dat_cho_id, chuyen_id) → dat_cho(id, chuyen_id): vé không thể ghi khác chuyến của đặt chỗ                                                                                |
| `ve.gia`                  | 3NF: chuyen_id → gia                                                   | Giá đã bán là dữ kiện của vé. Sau này cho giảm giá hoặc đổi giá khi đang bán thì vé cũ vẫn giữ đúng giá đã trả                                                              | Máy chủ chép `chuyen.gia_ve` vào vé lúc giữ ghế, không nhận giá từ phía khách                                                                                                            |
| `dat_cho.chuyen_id`       | 3NF: diem_don_id → chuyen_id, diem_tra_id → chuyen_id khi đã chọn điểm | Khi mới giữ ghế khách chưa chọn điểm đón, trả, hai cột đó còn trống, nên `chuyen_id` phải có riêng                                                                          | Trang K05 và API đặt chỗ chỉ nhận điểm thuộc chuyến đang đặt. **CSDL chưa chặn.** Có thể chặn bằng UNIQUE (id, chuyen_id) trên `chuyen_diem_dung` và khóa ngoại kép, như đã làm với `ve` |
| `diem_don_tra.tinh_thanh` | BCNF: ben_xe_id → tinh_thanh                                           | Điểm dọc đường không thuộc bến nào vẫn cần tỉnh; UNIQUE (tinh_thanh, ten) cần tỉnh nằm cùng bảng                                                                            | Đổi tỉnh của bến: trigger `ben_xe_dong_bo_tinh_diem`. Thêm điểm thuộc bến: ứng dụng lấy tỉnh của bến, bỏ qua tỉnh nhập tay                                                               |
| `so_do_ghe_vi_tri.tang`   | BCNF: ma_ghe → tang                                                    | Vẽ sơ đồ và UNIQUE theo ô cần tầng dạng số. Quy tắc A/B chỉ là cách đặt tên, có thể đổi sau này                                                                             | Mã ghế do máy chủ sinh từ tầng, người dùng không nhập tay                                                                                                                                |
| `xe.tien_ich` (mảng)      | 1NF: một ô chứa nhiều giá trị                                          | Danh sách ngắn, chỉ để hiện cho khách và luôn đọc cả mảng cùng với xe                                                                                                       | Nếu cần đạt 1NF thì tách thành `tien_ich(id, ten)` và `xe_tien_ich(xe_id, tien_ich_id)`                                                                                                  |

### Giá trị tính được từ bảng khác hoặc dòng khác

Các cột này không làm bảng sai dạng chuẩn, vì dạng chuẩn chỉ xét trong một bảng. Chúng vẫn là dư thừa nên cần nêu lý do.

| Cột                                      | Tính từ đâu                                                  | Vì sao lưu                                                                                                                                |
| ---------------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `dat_cho.tong_tien`                      | Tổng `ve.gia` của đặt chỗ                                    | Chốt số tiền khách phải trả lúc đặt; danh sách đặt chỗ không phải cộng lại. Hàm `dbp_tong_tien_ve` dùng để đối chiếu                      |
| `thanh_toan.so_tien`                     | `dat_cho.tong_tien` lúc thanh toán                           | Ghi đúng số tiền cổng thanh toán báo                                                                                                      |
| `so_do_ghe.tong_ghe`                     | Số dòng `so_do_ghe_vi_tri`                                   | Đọc nhanh khi tính tỉ lệ lấp đầy. Ghi cùng giao dịch với các ghế                                                                          |
| `chuyen.gio_den_du_kien`                 | gio_khoi_hanh + `tuyen.thoi_gian_du_kien_phut` lúc tạo       | Ràng buộc EXCLUDE chống một xe chạy hai chuyến chồng giờ cần cột này trong bảng. Đổi thời gian của tuyến không được làm đổi chuyến đã lập |
| Các dòng `chuyen_diem_dung`              | Chép từ `tuyen_diem_dung` lúc tạo chuyến                     | Sửa tuyến không được làm đổi điểm đón của khách đã đặt                                                                                    |
| `ma_xac_thuc.het_han`, `dat_cho.giu_den` | Thời điểm tạo + thời hạn quy định (24 giờ, 30 phút, 10 phút) | Thời hạn là quy định của ứng dụng, có thể thay đổi; mã đã cấp giữ hạn cũ. `giu_den` còn cần cho chỉ mục tìm chỗ quá hạn                   |
| `dat_cho_lich_su.trang_thai_cu`          | `trang_thai` của dòng lịch sử liền trước                     | Đọc một dòng là biết đổi từ đâu sang đâu                                                                                                  |

### Đã đối chiếu trên dữ liệu mẫu

Chạy truy vấn kiểm tra trên CSDL mẫu (401 chuyến, 302 đặt chỗ, 603 vé), không có dòng nào lệch. CSDL mẫu đổi theo ngày nạp dữ liệu nên các con số này có thể khác khi chạy lại:

- `dat_cho.tong_tien` bằng tổng `ve.gia`; `ve.gia` bằng `chuyen.gia_ve`; `thanh_toan.so_tien` bằng `dat_cho.tong_tien`
- điểm đón, điểm trả của mọi đặt chỗ thuộc đúng chuyến
- `gio_den_du_kien` bằng giờ khởi hành cộng thời gian của tuyến
- tỉnh của điểm bằng tỉnh của bến; `tong_ghe` bằng số ghế
- `trang_thai_cu` bằng trạng thái của dòng lịch sử trước

Kết quả này chỉ cho thấy dữ liệu mẫu không trái với các quy tắc trên. Phụ thuộc hàm được rút ra từ nghiệp vụ và mã nguồn, không phải từ dữ liệu.

## 4.5. Lược đồ 3NF của ba bảng phi chuẩn hóa

Nếu chuẩn hóa hết, ba bảng `xe`, `dat_cho`, `ve` có lược đồ như sau. 12 bảng còn lại giữ nguyên như 4.1.

XE(**id**, bien_so, _so_do_ghe_id_, loai_xe, trang_thai, tao_luc, cap_nhat_luc)

TIEN_ICH(**id**, ten)

XE_TIEN_ICH(**_xe_id_**, **_tien_ich_id_**)

- xe_id → XE; tien_ich_id → TIEN_ICH

DAT_CHO(**id**, ma_dat_cho, _chuyen_id_, _nguoi_dung_id_, ho_ten, so_dien_thoai, email, _diem_don_, _diem_tra_, tong_tien, trang_thai, giu_den, huy_luc, ly_do_huy, so_tien_hoan, ma_huy_vang_lai_bam, ma_huy_vang_lai_het_han, ma_huy_vang_lai_ly_do, tao_luc, cap_nhat_luc)

- (chuyen_id, diem_don), (chuyen_id, diem_tra) → CHUYEN_DIEM_DUNG(chuyen_id, diem_id), được trống khi khách chưa chọn điểm

VE(**id**, _dat_cho_id_, ma_ghe, trang_thai, checkin_luc, _checkin_boi_, tao_luc, cap_nhat_luc)

- dat_cho_id → DAT_CHO

Chứng minh:

- **XE, TIEN_ICH, XE_TIEN_ICH.** Mỗi ô chỉ còn một giá trị nên đạt 1NF. Ở XE, vế trái của mọi phụ thuộc hàm là `id` hoặc `bien_so`; ở TIEN_ICH là `id` hoặc `ten`, đều là khóa. XE_TIEN_ICH chỉ có thuộc tính khóa. Cả ba đạt BCNF.
- **DAT_CHO.** `diem_don`, `diem_tra` giờ là mã điểm trong `diem_don_tra`. Một điểm được nhiều chuyến dùng nên không suy ra được `chuyen_id`, hai phụ thuộc vi phạm 3NF không còn. Vế trái còn lại là `id` và `ma_dat_cho`, đều là khóa, nên bảng đạt BCNF.
- **VE.** Bỏ `chuyen_id` và `gia` thì không còn phụ thuộc vào riêng `dat_cho_id`. Vế trái còn lại là `id` và (dat_cho_id, ma_ghe), đều là khóa, nên bảng đạt BCNF.

Cách tách này không làm mất thông tin: chuyến của vé lấy qua DAT_CHO, giá vé lấy qua CHUYEN. Nhóm đã nối lại trên CSDL mẫu ngày 18/12/2026, 603 vé và 302 đặt chỗ đều khớp với dữ liệu đang lưu. DAT_CHO không có cột giá vé, vì theo quy tắc hiện tại chuyen_id → gia: cột đó sẽ phụ thuộc vào `chuyen_id` và bảng lại vi phạm 3NF.

Nếu quy tắc giá thay đổi thì chỗ đặt `gia` cũng thay đổi:

- Được đổi giá chuyến khi đang bán, các vé trong một đặt chỗ vẫn cùng giá: chuyen_id → gia không còn đúng, dat_cho_id → gia vẫn đúng. Khi đó đặt giá đã chốt ở DAT_CHO.
- Các vé trong một đặt chỗ có thể khác giá, ví dụ giá theo ghế hoặc giảm giá từng vé: giá phụ thuộc vào khóa của vé, nên đặt `gia` ở VE.

Bản cài đặt khác lược đồ trên vì:

- `ve.chuyen_id` cần có trong bảng `ve` để chỉ mục duy nhất (chuyen_id, ma_ghe) chặn hai người giữ cùng một ghế. Đây là yêu cầu quan trọng nhất của đề tài nên nhóm chấp nhận dư thừa.
- `ve.gia` giữ giá tại thời điểm bán.
- `dat_cho.diem_don_id`, `diem_tra_id` trỏ tới `chuyen_diem_dung.id` từ lúc làm website. Khi đó chưa có khóa (chuyen_id, diem_id) để khóa ngoại kép trỏ tới; khóa này mới thêm ở migration 310.
- `xe.tien_ich` là danh sách ngắn, chỉ để hiển thị.
