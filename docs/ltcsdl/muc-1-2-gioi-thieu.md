# Mục 1. Thông tin chung

> Bản nháp ngày 13/12/2026, do Sơn soạn. Chỗ trong ngoặc vuông cần nhóm điền.

- **Tên đề tài:** Hệ thống đặt vé xe khách liên tỉnh
- **Môn học:** Lập trình khai thác cơ sở dữ liệu (BIT117)
- **Giảng viên:** TS. Vũ Thị Mỹ Hằng
- **Nhóm:** 04
- **Mã nguồn:** https://github.com/hoang-stack/datvexe-nhom04 (nhánh `ltcsdl`)
- **Video demo:** [Chạy thử bốn màn hình](demo-nhom04.mp4)

| Họ tên               | MSSV       | Phần phụ trách trong môn này                                                                      |
| -------------------- | ---------- | ------------------------------------------------------------------------------------------------- |
| Trần Văn Hoàng       | Xem bản nộp | 7 API đăng nhập, đăng xuất, người dùng; quy ước JSON, phân quyền, mã lỗi; ghép backend            |
| Huỳnh Hoàn Phúc      | Xem bản nộp | 5 API bến xe; trigger đồng bộ tỉnh; dữ liệu mẫu, README, đóng gói nộp                             |
| Nguyễn Ngọc Trúc Đào | Xem bản nộp | 5 API chuyến xe, 3 API báo cáo; view báo cáo                                                      |
| Nguyễn Phú Thịnh     | Xem bản nộp | 5 API đặt chỗ; 2 hàm SQL; minh họa trigger ghi lịch sử                                            |
| Trần Quang Sơn       | Xem bản nộp | Sơ đồ ER/EER, mục 1–5, khung báo cáo; frontend gọi API; tổng hợp Postman, kiểm thử chung, cài thử |

# Mục 2. Giới thiệu và yêu cầu

## 2.1. Bài toán

Nhà xe khách liên tỉnh bán vé theo chuyến: mỗi chuyến chạy trên một tuyến cố định, vào một giờ cụ thể, bằng một xe có sơ đồ ghế riêng. Khách cần biết còn chuyến nào, còn ghế nào, và giữ được ghế trong lúc thanh toán. Nhà xe cần lập lịch chuyến, theo dõi đặt chỗ, soát vé tại bến và xem doanh thu.

Vấn đề khó nhất về dữ liệu là nhiều người thao tác cùng lúc: hai khách cùng chọn một ghế, một xe bị xếp hai chuyến chồng giờ, khách bấm thanh toán hai lần. Nhóm xử lý các tình huống này bằng ràng buộc và giao dịch trong CSDL, không chỉ kiểm tra ở ứng dụng.

Hệ thống gồm ba phần dùng chung một CSDL PostgreSQL:

- **Website** đặt vé và quản trị, dựng trang ở máy chủ, làm từ đồ án môn Công nghệ phát triển phần mềm Web.
- **25 API REST** trả JSON, viết thêm cho môn này.
- **Frontend riêng** chỉ dùng API, gồm 4 màn hình: đăng nhập, danh sách bến xe, thêm/sửa bến xe, báo cáo.

## 2.2. Vai trò và chức năng

| Vai trò              | Chức năng trên website                                                                                                                                                             | Quyền gọi API        |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------- |
| Khách chưa đăng nhập | Tìm chuyến, xem chi tiết chuyến, chọn ghế, nhập điểm đón trả, thanh toán giả lập, nhận vé điện tử có mã QR; tra cứu và hủy vé bằng mã đặt chỗ; xem tin tức, khuyến mãi, chính sách | Đăng nhập            |
| Khách hàng           | Như trên, thêm sửa hồ sơ, đổi mật khẩu, xem lịch sử đặt vé, hủy vé của mình                                                                                                        | Đăng nhập, đăng xuất |
| Nhân viên bến xe     | Xem các chuyến trong ngày xuất phát từ bến của mình, danh sách hành khách, soát vé                                                                                                 | Đăng nhập, đăng xuất |
| Quản trị             | Quản lý bến xe, điểm đón trả, tuyến, sơ đồ ghế, xe, chuyến, đặt chỗ, nội dung, người dùng; soát vé ở mọi bến; xem báo cáo                                                          | Cả 25 API            |

Khách hàng và nhân viên gọi các API quản trị thì nhận lỗi 403.

## 2.3. Danh sách trang của website

Các mục sau dùng mã trang ở cột đầu.

| Mã  | Trang                                | Đường dẫn                     | Ai vào được         |
| --- | ------------------------------------ | ----------------------------- | ------------------- |
| K01 | Trang chủ                            | `/`                           | Mọi người           |
| K02 | Kết quả tìm chuyến                   | `/tim-chuyen`                 | Mọi người           |
| K03 | Chi tiết chuyến                      | `/chuyen/:id`                 | Mọi người           |
| K04 | Chọn ghế                             | `/dat-ve/:chuyenId/chon-ghe`  | Mọi người           |
| K05 | Điểm đón/trả và thông tin hành khách | `/dat-ve/:maDatCho/thong-tin` | Mọi người           |
| K06 | Cổng thanh toán giả lập              | `/thanh-toan/:maDatCho`       | Mọi người           |
| K07 | Vé điện tử                           | `/ve/:maDatCho`               | Mọi người           |
| K08 | Tra cứu và hủy vé                    | `/tra-cuu`                    | Mọi người           |
| K09 | Tin tức                              | `/tin-tuc`                    | Mọi người           |
| K09 | Chi tiết tin tức                     | `/tin-tuc/:slug`              | Mọi người           |
| K10 | Khuyến mãi                           | `/khuyen-mai`                 | Mọi người           |
| T01 | Đăng ký                              | `/dang-ky`                    | Mọi người           |
| T02 | Xác thực email                       | `/xac-thuc/:token`            | Mọi người           |
| T03 | Đăng nhập                            | `/dang-nhap`                  | Mọi người           |
| T04 | Quên mật khẩu                        | `/quen-mat-khau`              | Mọi người           |
| T04 | Đặt lại mật khẩu                     | `/dat-lai-mat-khau/:token`    | Mọi người           |
| T05 | Hồ sơ, đổi mật khẩu                  | `/tai-khoan`                  | Đã đăng nhập        |
| T06 | Lịch sử đặt vé                       | `/tai-khoan/ve-cua-toi`       | Đã đăng nhập        |
| Q01 | Tổng quan                            | `/quan-tri`                   | Quản trị            |
| Q02 | Bến xe và điểm đón/trả               | `/quan-tri/ben-xe`            | Quản trị            |
| Q03 | Tuyến và điểm dừng                   | `/quan-tri/tuyen`             | Quản trị            |
| Q04 | Sơ đồ ghế                            | `/quan-tri/so-do-ghe`         | Quản trị            |
| Q05 | Xe                                   | `/quan-tri/xe`                | Quản trị            |
| Q06 | Chuyến và lập lịch                   | `/quan-tri/chuyen`            | Quản trị            |
| Q07 | Đặt chỗ                              | `/quan-tri/dat-cho`           | Quản trị            |
| Q08 | Tin tức                              | `/quan-tri/tin-tuc`           | Quản trị            |
| Q09 | Khuyến mãi                           | `/quan-tri/khuyen-mai`        | Quản trị            |
| Q10 | FAQ và chính sách                    | `/quan-tri/noi-dung`          | Quản trị            |
| Q11 | Người dùng                           | `/quan-tri/nguoi-dung`        | Quản trị            |
| Q12 | Báo cáo                              | `/quan-tri/bao-cao`           | Quản trị            |
| N01 | Chuyến hôm nay của bến               | `/nhan-vien`                  | Nhân viên, quản trị |
| N02 | Danh sách hành khách và soát vé      | `/nhan-vien/chuyen/:id`       | Nhân viên, quản trị |
| S01 | Giới thiệu                           | `/gioi-thieu`                 | Mọi người           |
| S02 | Chính sách                           | `/chinh-sach/:slug`           | Mọi người           |
| S03 | Câu hỏi thường gặp                   | `/hoi-dap`                    | Mọi người           |
| S04 | Liên hệ                              | `/lien-he`                    | Mọi người           |

Ngoài các trang trên, website có hộp trợ lý ảo (mã K11) trả lời câu hỏi thường gặp và tìm chuyến.

## 2.4. Quy tắc nghiệp vụ

**Chuyến xe**

1. Chuyến đi qua các trạng thái `draft` (nháp), `active` (đang bán), `departed` (đã chạy), `completed` (đã đến); chuyến nháp hoặc đang bán có thể chuyển sang `cancelled` (hủy) và phải ghi lý do.
2. Chỉ sửa, xóa được chuyến nháp. Muốn mở bán thì chuyến phải có xe.
3. Một xe không chạy hai chuyến có khoảng thời gian chồng nhau.
4. Khi tạo chuyến, hệ thống chép các điểm dừng từ tuyến. Sửa tuyến sau đó không làm đổi chuyến đã tạo.

**Đặt vé**

5. Mỗi lần đặt từ 1 đến 5 ghế trên một chuyến đang bán và chưa khởi hành.
6. Ghế được giữ 10 phút. Quá hạn mà chưa thanh toán thì đặt chỗ chuyển sang `expired` và ghế bán lại được.
7. Hai người không giữ được cùng một ghế trên cùng chuyến.
8. Điểm đón và điểm trả phải thuộc chuyến đang đặt, đúng loại (đón hoặc trả), và điểm đón nằm trước điểm trả.
9. Một đặt chỗ chỉ có một lần thanh toán thành công.

**Hủy vé và hoàn tiền**

10. Đặt chỗ đang giữ ghế hủy được bất kỳ lúc nào trước khi hết hạn giữ.
11. Vé đã thanh toán chỉ hủy được khi còn ít nhất 24 giờ trước giờ chạy, hoàn 90%.
12. Nhà xe hủy chuyến thì mọi đặt chỗ của chuyến bị hủy và vé đã thanh toán được hoàn 100%.
13. Khách không đăng nhập phải xác nhận hủy bằng mã gửi qua email, có hạn 15 phút.

**Soát vé**

14. Nhân viên chỉ thấy và soát được chuyến xuất phát từ bến của mình. Quản trị soát được ở mọi bến.
15. Chỉ soát vé đã thanh toán, của chuyến trong ngày và chưa khởi hành. Mỗi vé soát một lần. Đặt chỗ chuyển sang `checked_in` khi mọi vé của nó đã soát.

**Tài khoản**

16. Email không trùng, không phân biệt hoa thường. Phải xác thực email mới đăng nhập được.
17. Sai mật khẩu 5 lần liên tiếp thì khóa đăng nhập 15 phút.
18. Quản trị không tự khóa, tự đổi vai trò hay tự xóa tài khoản của mình.

## 2.5. Phạm vi dữ liệu

CSDL có 20 bảng. Báo cáo trình bày chi tiết 15 bảng nghiệp vụ và 2 view báo cáo:

| Nhóm      | Bảng                                                                                        | Người phụ trách |
| --------- | ------------------------------------------------------------------------------------------- | --------------- |
| Danh mục  | `ben_xe`, `diem_don_tra`, `tuyen`, `tuyen_diem_dung`, `so_do_ghe`, `so_do_ghe_vi_tri`, `xe` | Phúc            |
| Tài khoản | `nguoi_dung`, `ma_xac_thuc`                                                                 | Hoàng           |
| Chuyến xe | `chuyen`, `chuyen_diem_dung`, view `bc_doanh_thu`, `bc_lap_day`                             | Trúc Đào        |
| Đặt vé    | `dat_cho`, `ve`, `thanh_toan`, `dat_cho_lich_su`                                            | Thịnh           |

Năm bảng còn lại không có khóa ngoại tới bảng nào. `phien` do thư viện quản lý; bốn bảng nội dung chỉ phục vụ website, không API nào trong 25 API dùng tới. Vì vậy báo cáo chỉ nêu ngắn gọn:

| Bảng         | Công dụng                                                      | Vì sao không trình bày chi tiết                            |
| ------------ | -------------------------------------------------------------- | ---------------------------------------------------------- |
| `phien`      | Lưu phiên đăng nhập của website và API                         | Cấu trúc do thư viện connect-pg-simple quy định và quản lý |
| `tin_tuc`    | Bài viết ở trang tin tức                                       | Nội dung hiển thị, không tham gia nghiệp vụ bán vé         |
| `khuyen_mai` | Thông tin khuyến mãi để giới thiệu, không dùng để tính giá vé  | Như trên                                                   |
| `cau_hoi`    | Câu hỏi thường gặp, trợ lý ảo của website cũng dùng để trả lời | Như trên                                                   |
| `chinh_sach` | Nội dung các trang chính sách                                  | Như trên                                                   |
