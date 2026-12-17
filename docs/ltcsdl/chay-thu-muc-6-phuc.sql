-- Chạy thử mục 6 phần của Phúc: trigger ben_xe_dong_bo_tinh_diem và giao dịch thêm bến.
-- Cần CSDL đã chạy migration 000, 100, 110 và dữ liệu mẫu 100 của nhánh ltcsdl.
-- Cách chạy: psql -U <user> -d <csdl> -e -f chay-thu-muc-6-phuc.sql
-- Mọi ca đều ROLLBACK hoặc tự xóa dữ liệu thử, không làm đổi dữ liệu mẫu.

-- ===== A. Trigger ben_xe_dong_bo_tinh_diem =====
-- A1. Đổi tỉnh của bến: điểm đón trả tại bến đổi theo
BEGIN;
INSERT INTO ben_xe (ten, tinh_thanh, dia_chi, so_dien_thoai)
VALUES ('Bến xe Thử Nghiệm', 'Bình Dương', 'Đại lộ Bình Dương, TP. Thủ Dầu Một', '0274000001');
INSERT INTO diem_don_tra (ten, dia_chi, tinh_thanh, ben_xe_id, loai)
SELECT ten, dia_chi, tinh_thanh, id, 'ca_hai' FROM ben_xe WHERE ten = 'Bến xe Thử Nghiệm';
SELECT b.ten AS ben, b.tinh_thanh AS tinh_cua_ben, d.tinh_thanh AS tinh_cua_diem
FROM ben_xe b JOIN diem_don_tra d ON d.ben_xe_id = b.id WHERE b.ten = 'Bến xe Thử Nghiệm';
UPDATE ben_xe SET tinh_thanh = 'Đồng Nai' WHERE ten = 'Bến xe Thử Nghiệm';
SELECT b.ten AS ben, b.tinh_thanh AS tinh_cua_ben, d.tinh_thanh AS tinh_cua_diem
FROM ben_xe b JOIN diem_don_tra d ON d.ben_xe_id = b.id WHERE b.ten = 'Bến xe Thử Nghiệm';
ROLLBACK;

-- A2. Đổi tỉnh mà tỉnh mới đã có điểm cùng tên: trigger lỗi, cả câu UPDATE bị hủy
BEGIN;
INSERT INTO ben_xe (ten, tinh_thanh, dia_chi, so_dien_thoai)
VALUES ('Trạm dừng Bảo Lộc', 'Bình Dương', 'Đường thử, TP. Thủ Dầu Một', '0274000002');
INSERT INTO diem_don_tra (ten, dia_chi, tinh_thanh, ben_xe_id, loai)
SELECT ten, dia_chi, tinh_thanh, id, 'ca_hai' FROM ben_xe WHERE ten = 'Trạm dừng Bảo Lộc';
SAVEPOINT truoc_khi_doi;
UPDATE ben_xe SET tinh_thanh = 'Lâm Đồng' WHERE ten = 'Trạm dừng Bảo Lộc';
ROLLBACK TO SAVEPOINT truoc_khi_doi;
SELECT b.ten AS ben, b.tinh_thanh AS tinh_cua_ben, d.tinh_thanh AS tinh_cua_diem
FROM ben_xe b JOIN diem_don_tra d ON d.ben_xe_id = b.id WHERE b.ten = 'Trạm dừng Bảo Lộc';
ROLLBACK;

-- ===== B. Giao dịch thêm bến (giống hàm themBenXe) =====
-- B1. Thành công: có cả bến và điểm đón trả
BEGIN;
INSERT INTO ben_xe (ten, tinh_thanh, dia_chi, so_dien_thoai)
VALUES ('Bến xe Thử Nghiệm', 'Bình Dương', 'Đại lộ Bình Dương, TP. Thủ Dầu Một', '0274000001')
RETURNING id;
INSERT INTO diem_don_tra (ten, dia_chi, tinh_thanh, ben_xe_id, loai)
SELECT ten, dia_chi, tinh_thanh, id, 'ca_hai' FROM ben_xe WHERE ten = 'Bến xe Thử Nghiệm';
COMMIT;
SELECT b.ten AS ben, d.ten AS diem, d.loai
FROM ben_xe b JOIN diem_don_tra d ON d.ben_xe_id = b.id WHERE b.ten = 'Bến xe Thử Nghiệm';
-- dọn ca B1
DELETE FROM diem_don_tra WHERE ten = 'Bến xe Thử Nghiệm';
DELETE FROM ben_xe WHERE ten = 'Bến xe Thử Nghiệm';

-- B2. Bước 2 lỗi (Đồng Nai đã có điểm dọc đường "Ngã tư Dầu Giây"): bến ở bước 1 cũng không được lưu
BEGIN;
INSERT INTO ben_xe (ten, tinh_thanh, dia_chi, so_dien_thoai)
VALUES ('Ngã tư Dầu Giây', 'Đồng Nai', 'Quốc lộ 1A, huyện Thống Nhất', '0251000001')
RETURNING id;
INSERT INTO diem_don_tra (ten, dia_chi, tinh_thanh, ben_xe_id, loai)
SELECT ten, dia_chi, tinh_thanh, id, 'ca_hai' FROM ben_xe WHERE ten = 'Ngã tư Dầu Giây';
ROLLBACK;
SELECT count(*) AS so_ben_ten_nga_tu_dau_giay FROM ben_xe WHERE ten = 'Ngã tư Dầu Giây';
