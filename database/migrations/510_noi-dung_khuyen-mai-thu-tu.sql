-- 510 Module noi-dung (Phúc): thứ tự hiển thị khuyến mãi (Q09 sắp thứ tự, K10 và trang chủ hiện theo thứ tự này).
ALTER TABLE khuyen_mai ADD COLUMN thu_tu integer NOT NULL DEFAULT 0;

-- Khuyến mãi đã có (nếu nâng cấp CSDL đang dùng): giữ thứ tự cũ là theo ngày kết thúc
UPDATE khuyen_mai k SET thu_tu = t.so
FROM (SELECT id, row_number() OVER (ORDER BY den_ngay, id) AS so FROM khuyen_mai) t
WHERE t.id = k.id;
