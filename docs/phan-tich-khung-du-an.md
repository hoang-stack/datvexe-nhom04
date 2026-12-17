# Phân tích và dựng khung dự án (giai đoạn 2)

Người soạn: Trần Văn Hoàng (theo yêu cầu của trưởng nhóm), ngày 18/11/2026. Có dùng Claude Code, xem mục Khai báo AI trong Pull Request.
Nguồn: đề của thầy (`umt-fal26-project.pdf`), `1_Ke-hoach-do-an.pdf`, `2_Phan-cong-chi-tiet.pdf`, `3_Quy-che-dung-AI.pdf`.

## 1. Hiện trạng trước khi dựng khung (18/11)

- Nhóm từng tự chọn đề **đặt tour du lịch** (repo cũ `SonT23/WEB_TourWEB_2009_Project`, khung React + REST API). Sau đó thầy cố định đề **Bus Ticket Booking System**, nên nhóm làm lại trên repo mới `datvexe-nhom04`. Khung SSR theo đề mới (hạn 15/11 trong kế hoạch) chưa có.
- Drive `01_PhanTich` của cả 4 người đều trống: **chưa có ERD chung**, chưa có sơ đồ trạng thái, chưa có bảng quyền.
- Theo kế hoạch đã dời: 19/11 mỗi người chạy được `docker compose up`, 20/11 mỗi người có PR migration + seed bảng của mình, 21/11 có bản tạm của mọi hàm dùng chung.

Vì vậy khung này làm 3 việc: (1) đủ nền để 4 người code song song ngay, (2) chốt sẵn chỗ nối giữa các phần bằng bản tạm của 13 hàm dùng chung, (3) đề xuất ERD đầy đủ (mục 6) để mỗi người viết migration của mình cho khớp nhau.

## 2. Kiến trúc

```
Trình duyệt ──HTTP──> Express 5 ──> Handlebars (SSR) ──> HTML (Bootstrap / Tailwind)
     │                    │
     └─ fetch (AJAX) ─────┤  /api/... trả JSON
                          ├── pg Pool ──> PostgreSQL 18 (bảng nghiệp vụ + bảng phien)
                          └── nodemailer ──> Mailpit (hộp thư giả khi demo)
```

Thứ tự xử lý một yêu cầu (`backend/app.js`):

1. File tĩnh: `public/`, `/uploads`, `/vendor/bootstrap`, `/vendor/bootstrap-icons`, `/vendor/chart.js` (phục vụ thẳng từ `node_modules`, không cần CDN, demo không cần mạng).
2. `morgan` ghi log, đọc body form và JSON.
3. Phiên `express-session` lưu trong bảng `phien` (`connect-pg-simple`), cookie `httpOnly`, `sameSite=lax`.
4. `luu-phien`: lưu xong phiên rồi mới `res.redirect` (xem mục 5.1).
5. `thong-bao`: thông báo flash.
6. Biến chung cho view: `tenUngDung`, `duongDan`, `nguoiDung`, `csrfToken`.
7. Route chung: `/suc-khoe`, `/so-do-trang`, `/mau-giao-dien`.
8. Chặn quyền theo nhóm đường dẫn: `/quan-tri/*` chỉ `quan_tri`; `/nhan-vien/*` cho `nhan_vien` và `quan_tri`; `/tai-khoan/*` cần đăng nhập.
9. Route của 8 module.
10. 404, rồi middleware lỗi: trang lỗi tiếng Việt, hoặc JSON `{ loi: { ma, thongBao } }` cho `/api/...` và AJAX.

## 3. Module, người phụ trách, trang, bảng

| Module      | Người    | Trang                               | Bảng                                                                                        | Dải migration |
| ----------- | -------- | ----------------------------------- | ------------------------------------------------------------------------------------------- | ------------- |
| (khung)     | khung    | sơ đồ trang, mẫu giao diện, 404/500 | `phien`; hàm `bo_dau`, `dat_cap_nhat_luc`; extension `unaccent`, `btree_gist`               | 000–099       |
| `danh-muc`  | Phúc     | Q02–Q05                             | `ben_xe`, `diem_don_tra`, `tuyen`, `tuyen_diem_dung`, `so_do_ghe`, `so_do_ghe_vi_tri`, `xe` | 100–199       |
| `tai-khoan` | Hoàng    | T01–T06, Q11                        | `nguoi_dung`, `ma_xac_thuc`                                                                 | 200–299       |
| `chuyen`    | Trúc Đào | K01–K03, Q06                        | `chuyen`, `chuyen_diem_dung`                                                                | 300–399       |
| `dat-ve`    | Thịnh    | K04–K08                             | `dat_cho`, `ve`, `thanh_toan`                                                               | 400–499       |
| `noi-dung`  | Phúc     | Q08–Q10, K09, K10, S01–S04          | `tin_tuc`, `khuyen_mai`, `cau_hoi`, `chinh_sach`                                            | 500–599       |
| `bao-cao`   | Trúc Đào | Q01, Q07, Q12                       | view báo cáo                                                                                | 600–699       |
| `tro-ly`    | Hoàng    | K11                                 | (không có bảng)                                                                             | 700–799       |
| `soat-ve`   | Thịnh    | N01, N02                            | (dùng bảng của `dat-ve`)                                                                    | (4xx)         |

Dải số đi theo khóa ngoại: `nguoi_dung.ben_xe_id` cần `ben_xe` (1xx) có trước; `chuyen` cần `tuyen`, `xe`; `dat_cho` cần `chuyen`, `nguoi_dung`. Mỗi người thêm file trong dải của mình nên không bao giờ trùng tên file khi 4 người làm song song.

32 trang (theo bảng "Danh sách trang đầy đủ") nằm trong `backend/lib/danh-sach-trang.js`; mỗi trang đã có route trả khung "chưa làm" (mã 501) ghi rõ người phụ trách. Test `khung.test.js` mở thử mọi trang, nên khi ai làm hỏng một trang khác thì CI báo ngay.

## 4. Những gì khung đã làm xong (đối chiếu mục "Khung dự án" trong file phân công)

| Yêu cầu trong file phân công                                                             | Trong khung                                                                                     |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `backend/modules/<module>/` gồm routes, xử lý, truy vấn, views riêng                         | 8 module, mỗi module `routes.js`, `xu-ly.js`, `truy-van.js`, `views/` (+ `dung-chung.js`)       |
| `backend/views/layouts/` (quan-tri, khach, tinh), `partials/`, `public/`                     | 3 layout + layout email; partial `bang`, `form/*`, `phan-trang`, `xac-nhan`, `the-chuyen`, ...  |
| Express 5 + express-handlebars, pool pg                                                  | `backend/app.js`, `backend/giao-dien.js`, `backend/db.js` (có `giaoDich`)                                   |
| Middleware lỗi chung, trang 404 và 500 tiếng Việt                                        | `backend/middlewares/xu-ly-loi.js`, `backend/lib/loi-csdl.js` (đổi lỗi PostgreSQL thành tiếng Việt)     |
| Thông báo flash sau mỗi thao tác                                                         | `req.thongBao(loai, noiDung)`, partial `thong-bao`                                              |
| Migration SQL đánh số, `db:migrate`, `db:seed`, `db:reset`                               | `scripts/db.js`, ghi lại file đã chạy trong `_migration`, `_seed`                               |
| Docker Compose: app (Node 22), db (PostgreSQL 18), Mailpit; tự migrate + seed            | `docker-compose.yml`, `Dockerfile`, `docker/khoi-dong.sh`                                       |
| `backend/lib/mail.js`, helper phân trang, định dạng tiền VND và ngày giờ                     | `mail.js` (+ gửi theo mẫu .hbs), `phan-trang.js`, `dinh-dang.js` + helper Handlebars            |
| ESLint, Prettier, test mẫu `node:test` + supertest, GitHub Actions                       | 21 test, CI chạy lint + test trên PostgreSQL 18 và build thử ảnh Docker                         |
| File ngữ cảnh AI `HUONG-DAN-AI.md`                                                       | Có, kèm `CLAUDE.md`, `.github/copilot-instructions.md`, `.cursor/rules/`, mẫu PR có Khai báo AI |
| Layout quản trị, partial bảng có phân trang và ô tìm, form hiện lỗi dưới ô, hộp xác nhận | Có; menu trái theo vai trò, breadcrumb, menu thu gọn trên điện thoại                            |

Phần **không** làm trong khung vì thuộc PR riêng của từng người:

- Hoàng (T03, hạn 20/11): trang đăng nhập/đăng xuất, bảng `nguoi_dung`, 4 tài khoản mẫu, `helmet`, chống CSRF bằng `csrf-sync`, giới hạn số lần gọi. Khung đã chừa sẵn: `canDangNhap`/`canVaiTro` chạy được (đọc `req.session.nguoiDung`), thẻ meta và ô ẩn `_csrf` trong mọi layout và form, `goiApi` gửi header `x-csrf-token`.
- Trúc Đào (hạn 20/11): hoàn thiện layout khách và thẻ chuyến theo Figma (khung đã có bản chạy được).
- Mỗi người: migration + seed bảng của mình, trang thật thay cho khung "chưa làm".

## 5. Quyết định kỹ thuật trong khung và lý do

1. **Lưu phiên trước khi chuyển trang** (`backend/middlewares/luu-phien.js`). `express-session` gửi header 302 trước khi ghi xong phiên vào PostgreSQL, nên trình duyệt chuyển trang nhanh hơn thao tác lưu: thông báo flash mất, và **đăng nhập xong bị đẩy về trang đăng nhập**. Lỗi này chỉ thấy trên trình duyệt thật, supertest không thấy. Khung đã sửa chung cho mọi `res.redirect`.
2. **Flash chỉ lấy ra khi tải trang HTML**, để yêu cầu AJAX chạy ngầm (ví dụ K04 hỏi trạng thái ghế mỗi 5 giây) không làm mất thông báo.
3. **`bcryptjs` thay cho `bcrypt`**: cùng thuật toán bcrypt nhưng viết bằng JavaScript thuần, không cần trình biên dịch C++ khi `npm install` trên Windows.
4. **PostgreSQL ở cổng 5433** trên máy, tránh đụng PostgreSQL cài sẵn ở 5432 (README cũ của khung tour bảo cài). PostgreSQL 18 đổi chỗ lưu dữ liệu sang `/var/lib/postgresql`, volume trong `docker-compose.yml` đã theo đúng chỗ mới.
5. **CSDL test riêng** `datvexe_test`: `npm test` xóa sạch và tạo lại mỗi lần chạy, không bao giờ đụng dữ liệu đang dev. Thiếu `DATABASE_URL_TEST` thì dừng, không tự dùng CSDL dev.
6. **Bootstrap, Bootstrap Icons, Chart.js phục vụ từ `node_modules`** thay vì CDN: demo không cần mạng, đúng phiên bản trong `package-lock.json`.
7. **Tailwind v4 chỉ quét** layout `tinh`, `backend/views/chung/*-tinh.hbs` và `backend/modules/noi-dung/views/tinh/`, nên class Tailwind không lẫn vào trang Bootstrap. Phúc đặt view S01–S04 trong `noi-dung/views/tinh/`.
8. **JS trình duyệt là ES module**, nạp bằng biến `js` khi render; không viết `<script>` trong `.hbs`, không dùng `onclick`. Như vậy Hoàng bật được CSP của `helmet` mà không phải sửa trang của ai.
9. **Hàm ghi dữ liệu dùng chung nhận thêm `{ client }` (tùy chọn)** ở cuối: `huyDatCho`, `huyMoiDatChoCuaChuyen`. Q06 hủy chuyến cần đổi trạng thái chuyến và hủy mọi đặt chỗ trong **cùng một giao dịch**, nên phải truyền `client` vào. Đây là tham số thêm ở cuối, không đổi tham số cũ, nhưng vẫn cần Thịnh và Trúc Đào đồng ý.
10. **Thư viện được cài đủ ngay trong khung** (gồm `qrcode`, `sanitize-html`, `csrf-sync`, `helmet`, `express-rate-limit`, `chart.js`) vì quy chế cấm thêm thư viện về sau.

## 6. ERD đề xuất

Nhóm chưa có ERD chung. Dưới đây là bản đề xuất dựa trên cột gợi ý trong file phân công, để 4 người viết migration cho khớp khóa ngoại. **Chủ bảng có quyền sửa**; đổi thì cập nhật file này trong PR của mình.

```mermaid
erDiagram
    ben_xe ||--o{ diem_don_tra : "có"
    ben_xe ||--o{ tuyen : "bến đi"
    ben_xe ||--o{ tuyen : "bến đến"
    ben_xe ||--o{ nguoi_dung : "nhân viên thuộc"
    tuyen ||--o{ tuyen_diem_dung : "điểm dừng mặc định"
    diem_don_tra ||--o{ tuyen_diem_dung : ""
    so_do_ghe ||--o{ so_do_ghe_vi_tri : "vị trí ghế"
    so_do_ghe ||--o{ xe : "dùng sơ đồ"
    tuyen ||--o{ chuyen : ""
    xe ||--o{ chuyen : "chạy"
    chuyen ||--o{ chuyen_diem_dung : "chép từ tuyến"
    diem_don_tra ||--o{ chuyen_diem_dung : ""
    nguoi_dung ||--o{ ma_xac_thuc : ""
    nguoi_dung ||--o{ dat_cho : "đặt (trống nếu khách vãng lai)"
    chuyen ||--o{ dat_cho : ""
    chuyen_diem_dung ||--o{ dat_cho : "điểm đón / điểm trả"
    dat_cho ||--|{ ve : "mỗi ghế một vé"
    dat_cho ||--o{ thanh_toan : ""
```

### Phúc: `danh-muc` (1xx)

| Bảng               | Cột                                                                                                                                                      | Ràng buộc                                                                                                                 |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `ben_xe`           | `id`, `ten`, `tinh_thanh`, `dia_chi`, `so_dien_thoai`, `tao_luc`, `cap_nhat_luc`                                                                         | `UNIQUE (tinh_thanh, ten)`                                                                                                |
| `diem_don_tra`     | `id`, `ten`, `dia_chi`, `tinh_thanh`, `ben_xe_id` (NULL được), `loai` (`don`, `tra`, `ca_hai`)                                                           | FK `ben_xe` (mặc định NO ACTION, không dùng RESTRICT vì lỗi 23001 chưa đổi sang tiếng Việt); tuyến còn dùng thì không xóa |
| `tuyen`            | `id`, `ma_tuyen`, `ben_di_id`, `ben_den_id`, `quang_duong_km`, `thoi_gian_du_kien_phut`, `gia_co_ban numeric(12,0)`, `trang_thai` (`hoat_dong`, `ngung`) | `UNIQUE (ma_tuyen)`, `CHECK (ben_di_id <> ben_den_id)`, `CHECK (gia_co_ban > 0)`                                          |
| `tuyen_diem_dung`  | `id`, `tuyen_id`, `diem_id`, `thu_tu`, `phut_tu_luc_di`, `loai`                                                                                          | `UNIQUE (tuyen_id, thu_tu)`                                                                                               |
| `so_do_ghe`        | `id`, `ten`, `so_tang` (1–2), `so_hang`, `so_cot`, `tong_ghe`                                                                                            | `tong_ghe` khớp số vị trí: kiểm tra trong giao dịch lưu sơ đồ                                                             |
| `so_do_ghe_vi_tri` | `id`, `so_do_id`, `ma_ghe`, `tang`, `hang`, `cot`, `loai_ghe` (`ghe_ngoi`, `giuong_nam`)                                                                 | `UNIQUE (so_do_id, ma_ghe)`, `UNIQUE (so_do_id, tang, hang, cot)`                                                         |
| `xe`               | `id`, `bien_so`, `so_do_ghe_id`, `loai_xe`, `tien_ich text[]`, `trang_thai` (`hoat_dong`, `bao_tri`)                                                     | `UNIQUE (bien_so)`                                                                                                        |

### Hoàng: `tai-khoan` (2xx)

| Bảng          | Cột                                                                                                                                                                                                         | Ràng buộc                                                                                   |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `nguoi_dung`  | `id`, `ho_ten`, `email`, `so_dien_thoai`, `mat_khau_bam`, `vai_tro` (`khach_hang`, `nhan_vien`, `quan_tri`), `ben_xe_id`, `da_xac_thuc_email`, `trang_thai` (`hoat_dong`, `khoa`), `so_lan_sai`, `khoa_den` | `UNIQUE INDEX ON (lower(email))`; `CHECK (vai_tro <> 'nhan_vien' OR ben_xe_id IS NOT NULL)` |
| `ma_xac_thuc` | `id`, `nguoi_dung_id`, `loai` (`xac_thuc_email`, `dat_lai_mat_khau`), `token_bam`, `het_han`, `dung_luc`                                                                                                    | `UNIQUE (token_bam)`; token gốc chỉ có trong link email, CSDL chỉ lưu bản băm               |

### Trúc Đào: `chuyen` (3xx), `bao-cao` (6xx)

| Bảng               | Cột                                                                                                                                                                                 | Ràng buộc                                                                                                                                                                                                                                 |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `chuyen`           | `id`, `tuyen_id`, `xe_id` (NULL khi còn `draft`), `gio_khoi_hanh`, `gio_den_du_kien`, `gia_ve`, `trang_thai` (`draft`, `active`, `cancelled`, `departed`, `completed`), `ly_do_huy` | `CHECK (gio_den_du_kien > gio_khoi_hanh)`; một xe không có hai chuyến chồng giờ: `EXCLUDE USING gist (xe_id WITH =, tstzrange(gio_khoi_hanh, gio_den_du_kien) WITH &&) WHERE (trang_thai <> 'cancelled')` (đã bật `btree_gist` trong 000) |
| `chuyen_diem_dung` | `id`, `chuyen_id`, `diem_id`, `thu_tu`, `gio_du_kien`, `loai`                                                                                                                       | `UNIQUE (chuyen_id, thu_tu)`; chỉ sửa khi chuyến còn `draft`                                                                                                                                                                              |
| view báo cáo       | doanh thu theo ngày và tuyến, số vé bán, tỉ lệ lấp đầy                                                                                                                              | doanh thu = tiền `thanh_toan` thành công trừ `so_tien_hoan`; lấp đầy = vé `paid` + `checked_in` / tổng ghế                                                                                                                                |

### Thịnh: `dat-ve` (4xx)

| Bảng         | Cột                                                                                                                                                                                                                                | Ràng buộc                                                                                                               |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `dat_cho`    | `id`, `ma_dat_cho char(8)`, `chuyen_id`, `nguoi_dung_id` (NULL nếu khách vãng lai), `ho_ten`, `so_dien_thoai`, `email`, `diem_don_id`, `diem_tra_id`, `tong_tien`, `trang_thai`, `giu_den`, `huy_luc`, `ly_do_huy`, `so_tien_hoan` | `UNIQUE (ma_dat_cho)`; `CHECK (trang_thai IN ('pending','paid','cancelled','expired','checked_in'))`                    |
| `ve`         | `id`, `dat_cho_id`, `chuyen_id`, `ma_ghe`, `gia`, `trang_thai`, `checkin_luc`, `checkin_boi`                                                                                                                                       | `UNIQUE INDEX (chuyen_id, ma_ghe) WHERE` vé còn hiệu lực                                                                |
| `thanh_toan` | `id`, `dat_cho_id`, `so_tien`, `phuong_thuc`, `ma_giao_dich`, `ket_qua` (`thanh_cong`, `that_bai`), `luc`                                                                                                                          | `UNIQUE INDEX (dat_cho_id) WHERE ket_qua = 'thanh_cong'`; `UNIQUE (ma_giao_dich)` để bấm hai lần không trừ tiền hai lần |

### Phúc: `noi-dung` (5xx)

| Bảng         | Cột                                                                                                                | Ràng buộc                     |
| ------------ | ------------------------------------------------------------------------------------------------------------------ | ----------------------------- |
| `tin_tuc`    | `id`, `tieu_de`, `slug`, `tom_tat`, `noi_dung` (HTML đã lọc), `anh`, `trang_thai` (`nhap`, `da_dang`), `ngay_dang` | `UNIQUE (slug)`               |
| `khuyen_mai` | `id`, `tieu_de`, `mo_ta`, `anh`, `tu_ngay date`, `den_ngay date`, `trang_thai`                                     | `CHECK (tu_ngay <= den_ngay)` |
| `cau_hoi`    | `id`, `cau_hoi`, `tra_loi`, `nhom`, `thu_tu`                                                                       |                               |
| `chinh_sach` | `id`, `slug`, `tieu_de`, `noi_dung`                                                                                | `UNIQUE (slug)`               |

## 7. Điểm phát hiện khi phân tích, cần nhóm chốt

Xếp theo mức ảnh hưởng. Mục nào chưa chốt thì người phụ trách dễ phải làm lại.

1. **Thiếu hàm dùng chung cho Q07 (Trúc Đào đọc dữ liệu của Thịnh).** Q07 cần lọc đặt chỗ theo mã, chuyến, ngày, trạng thái, xem ghế, thanh toán, lịch sử trạng thái, nhưng bảng "Chỗ nối" không có hàm nào như vậy. Đề xuất Thịnh cung cấp thêm `danhSachDatCho(loc, phanTrang)` và `layChiTietDatCho(maDatCho)`. "Lịch sử trạng thái" cần thêm bảng `dat_cho_lich_su` (Thịnh), hiện chưa có trong danh sách bảng.
2. **Thiếu hàm cho gợi ý điểm đi/đến (K01) và trợ lý ảo (K11).** Gợi ý cần đọc `ben_xe`, `diem_don_tra` của Phúc. Đề xuất Phúc cung cấp `timDiaDiem(tuKhoa)` trả về tỉnh, bến, điểm đón/trả khớp không dấu. Trợ lý ảo của Hoàng cũng cần hàm này để tách điểm đi, điểm đến trong câu chat.
3. **Tìm chuyến (K02) phải nối bảng của 3 người**: `chuyen` (Trúc Đào) với `tuyen`, `ben_xe`, `xe` (Phúc) và số ghế còn (Thịnh). Quy tắc "không truy vấn bảng module khác" làm truy vấn này rất chậm nếu phải gọi hàm từng chuyến. Đề xuất cho phép **chỉ đọc** (`SELECT ... JOIN`) bảng của người khác trong `truy-van.js`, vẫn cấm `INSERT/UPDATE/DELETE`; và `demGheConTrong` nhận thêm dạng mảng `demGheConTrong([id1, id2, ...])` để K02 gọi một lần.
4. **N01 cần danh sách chuyến hôm nay của một bến** (bảng của Trúc Đào). Đề xuất Trúc Đào thêm `layChuyenTrongNgayCuaBen(benXeId, ngay)`.
5. **Chưa chốt số tiền hoàn khi hủy vé.** File phân công ghi "số tiền hoàn theo chính sách chốt ở giai đoạn 1" nhưng giai đoạn 1 chưa chốt. Cần một quy tắc cụ thể (ví dụ: còn từ 24 giờ trở lên hoàn 90%, chuyến bị hủy hoàn 100%) trước khi Thịnh viết `huyDatCho`, Phúc viết S02 và Hoàng viết trợ lý ảo.
6. **Giữ ghế: chỉ mục duy nhất và đặt chỗ hết hạn.** Ghế `pending` quá 10 phút vẫn còn vé trong chỉ mục duy nhất cho đến khi tác vụ mỗi phút chuyển nó sang `expired`, nên trong khoảng đó người khác giữ ghế sẽ bị báo trùng. Trong giao dịch giữ ghế, Thịnh cần chuyển các vé quá hạn của đúng những ghế đó sang hết hạn **trước** khi thêm vé mới.
7. **`diem_don_id`, `diem_tra_id` trỏ tới bảng nào.** Đề xuất trỏ tới `chuyen_diem_dung` (điểm dừng của chính chuyến đó, có giờ dự kiến) thay vì `diem_don_tra`, để K05 và K07 hiện đúng giờ đón. `tuyen_diem_dung.loai` có `ca_hai` nhưng `chuyen_diem_dung.loai` chỉ có `don`, `tra`: nên thống nhất cùng 3 giá trị.
8. **Soát vé theo vé hay theo đặt chỗ.** Một đặt chỗ có nhiều ghế; soát vé đánh dấu từng vé (`ve.checkin_luc`). Cần chốt khi nào `dat_cho` chuyển `checked_in`: khi vé đầu tiên hay khi mọi vé đã soát.
9. **Quét QR bằng camera ở N02.** Không có thư viện quét QR trong danh sách. API `BarcodeDetector` có sẵn trên Chrome Android nhưng không có trên Safari iPhone. Cần chốt **trước khi khóa danh sách thư viện**: thêm một thư viện quét QR, hoặc chỉ hỗ trợ nhập mã tay + `BarcodeDetector`.
10. **Gửi email sau khi giao dịch thành công.** Gửi bên trong giao dịch thì nếu giao dịch lỗi và ROLLBACK, khách vẫn nhận email vé. Đã ghi vào `HUONG-DAN-AI.md`.
11. **Đăng nhập phải tạo phiên mới** (`req.session.regenerate`) để chống chiếm phiên; đặt lại mật khẩu thì xóa mọi phiên cũ của người đó trong bảng `phien` (T04 yêu cầu). Hai việc này thuộc PR của Hoàng.
12. **Phiên bản Node.js.** `express-handlebars` 9 yêu cầu Node.js 22 bản mới (≥ 22.23). Ai đang dùng Node 22 bản cũ thì cài lại bản 22 mới nhất. Docker luôn dùng bản mới nên không bị.

## 8. Việc tiếp theo

| Hạn      | Ai        | Việc                                                                                                                   |
| -------- | --------- | ---------------------------------------------------------------------------------------------------------------------- |
| 18/11    | Hoàng     | Tạo repo `datvexe-nhom04`, mời 3 bạn (quyền Write); bật bảo vệ nhánh `main`: chỉ vào qua Pull Request có 1 người duyệt |
| T5 19/11 | Mỗi người | `git pull`, `docker compose up --build`, chụp màn hình `/so-do-trang` nộp Drive `03_TienDo/<tên>`                      |
| T6 20/11 | Hoàng     | PR T03: đăng nhập bằng phiên, bảng `nguoi_dung`, 4 tài khoản mẫu, CSRF, helmet                                         |
| T6 20/11 | Trúc Đào  | PR layout khách và thẻ chuyến theo Figma                                                                               |
| T6 20/11 | Mỗi người | PR migration + seed bảng của mình (theo mục 6), 1 trang khung, 1 test                                                  |
| T7 21/11 | Cả nhóm   | Họp: chốt các điểm ở mục 7; người viết hàm dùng chung thay bản tạm nếu đổi định dạng                                   |
