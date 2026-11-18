-- 000 Khung dự án: tiện ích dùng chung cho mọi module.
-- KHÔNG sửa file này sau khi đã đẩy lên main; muốn đổi thì tạo migration mới.

-- Tìm kiếm không dấu: bo_dau('Đà Lạt') = 'da lat'
CREATE EXTENSION IF NOT EXISTS unaccent;

-- Cho ràng buộc "một xe không có hai chuyến chồng giờ" (module chuyen), ví dụ:
--   EXCLUDE USING gist (xe_id WITH =, tstzrange(gio_khoi_hanh, gio_den_du_kien) WITH &&)
--     WHERE (trang_thai <> 'cancelled')
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- unaccent() không IMMUTABLE nên không dùng được trong chỉ mục; bọc lại để tạo được chỉ mục:
--   CREATE INDEX ben_xe_ten_bo_dau_idx ON ben_xe (bo_dau(ten));
--   SELECT ... WHERE bo_dau(ten) LIKE '%' || bo_dau($1) || '%'
CREATE OR REPLACE FUNCTION bo_dau(chuoi text) RETURNS text
LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
AS $$ SELECT lower(public.unaccent('public.unaccent'::regdictionary, chuoi)) $$;

-- Tự cập nhật cột cap_nhat_luc khi sửa dòng. Bảng nào có cột cap_nhat_luc thì gắn:
--   CREATE TRIGGER ben_xe_cap_nhat_luc BEFORE UPDATE ON ben_xe
--     FOR EACH ROW EXECUTE FUNCTION dat_cap_nhat_luc();
CREATE OR REPLACE FUNCTION dat_cap_nhat_luc() RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.cap_nhat_luc := now();
  RETURN NEW;
END $$;

-- Phiên đăng nhập (express-session + connect-pg-simple), cấu trúc theo tài liệu của connect-pg-simple.
-- Module tai-khoan (Hoàng) dùng bảng này; thông báo flash cũng lưu trong phiên.
CREATE TABLE phien (
  sid    varchar      NOT NULL PRIMARY KEY,
  sess   json         NOT NULL,
  expire timestamp(6) NOT NULL
);
CREATE INDEX phien_expire_idx ON phien (expire);
