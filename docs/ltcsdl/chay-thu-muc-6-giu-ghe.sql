-- Mục 6.4.1: hai người cùng giữ một ghế, chạy bằng hai phiên.
-- Mở hai cửa sổ truy vấn (pgAdmin: hai tab Query Tool; hoặc hai cửa sổ psql) cùng nối vào CSDL demo.
-- Chạy từng khối theo thứ tự A1, B1, A2, B2, B3, KIEM TRA, DON DEP. Không chạy cả file một lần.
-- Ghế thử là A01 của chuyến đang bán khởi hành muộn nhất, phải còn trống trước khi chạy.

-- === A1: phiên A khóa chuyến, ghi đơn và vé, chưa COMMIT
BEGIN;
SELECT id, gia_ve FROM chuyen
WHERE id = (SELECT id FROM chuyen WHERE trang_thai = 'active' ORDER BY gio_khoi_hanh DESC, id LIMIT 1)
FOR UPDATE;
INSERT INTO dat_cho (ma_dat_cho, chuyen_id, tong_tien, trang_thai, giu_den)
SELECT 'DEMOGHE1', id, gia_ve, 'pending', now() + interval '10 minutes' FROM chuyen
WHERE id = (SELECT id FROM chuyen WHERE trang_thai = 'active' ORDER BY gio_khoi_hanh DESC, id LIMIT 1);
INSERT INTO ve (dat_cho_id, chuyen_id, ma_ghe, gia, trang_thai)
SELECT id, chuyen_id, 'A01', tong_tien, 'pending' FROM dat_cho WHERE ma_dat_cho = 'DEMOGHE1';

-- === B1: phiên B muốn giữ cùng chuyến, câu SELECT đứng chờ vì A đang giữ khóa
BEGIN;
SELECT id, gia_ve FROM chuyen
WHERE id = (SELECT id FROM chuyen WHERE trang_thai = 'active' ORDER BY gio_khoi_hanh DESC, id LIMIT 1)
FOR UPDATE;

-- === A2: phiên A xác nhận, ngay lúc này câu SELECT của phiên B chạy tiếp
COMMIT;

-- === B2: phiên B kiểm tra ghế, thấy đã có người giữ (API dừng ở đây và trả 409)
SELECT ma_ghe, trang_thai FROM ve
WHERE chuyen_id = (SELECT id FROM chuyen WHERE trang_thai = 'active' ORDER BY gio_khoi_hanh DESC, id LIMIT 1)
  AND ma_ghe = 'A01' AND trang_thai IN ('pending', 'paid', 'checked_in');

-- === B3: giả sử ứng dụng quên kiểm tra, chỉ mục duy nhất vẫn chặn
INSERT INTO dat_cho (ma_dat_cho, chuyen_id, tong_tien, trang_thai, giu_den)
SELECT 'DEMOGHE2', id, gia_ve, 'pending', now() + interval '10 minutes' FROM chuyen
WHERE id = (SELECT id FROM chuyen WHERE trang_thai = 'active' ORDER BY gio_khoi_hanh DESC, id LIMIT 1);
INSERT INTO ve (dat_cho_id, chuyen_id, ma_ghe, gia, trang_thai)
SELECT id, chuyen_id, 'A01', tong_tien, 'pending' FROM dat_cho WHERE ma_dat_cho = 'DEMOGHE2';
ROLLBACK;

-- === KIEM TRA: chỉ còn đơn của phiên A
SELECT d.ma_dat_cho, v.ma_ghe, v.trang_thai
FROM dat_cho d JOIN ve v ON v.dat_cho_id = d.id
WHERE d.ma_dat_cho IN ('DEMOGHE1', 'DEMOGHE2');

-- === DON DEP: trả dữ liệu mẫu về như cũ
DELETE FROM ve WHERE dat_cho_id = (SELECT id FROM dat_cho WHERE ma_dat_cho = 'DEMOGHE1');
DELETE FROM dat_cho WHERE ma_dat_cho = 'DEMOGHE1';
