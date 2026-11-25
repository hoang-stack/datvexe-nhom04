-- 300 Module chuyen (Trúc Đào): chuyen, chuyen_diem_dung.
-- Cần bảng tuyen, xe, diem_don_tra của Phúc (migration 100) nên chạy sau 100.
-- Khóa ngoại để mặc định (không ghi ON DELETE RESTRICT).

-- Chuyến xe: một lần chạy của một tuyến, bằng một xe, vào một giờ cụ thể.
-- Trạng thái: draft (đang soạn, chưa gán xe), active (đang bán vé), cancelled, departed, completed.
CREATE TABLE chuyen (
  id              integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tuyen_id        integer       NOT NULL CONSTRAINT chuyen_tuyen_fkey REFERENCES tuyen (id),
  xe_id           integer       CONSTRAINT chuyen_xe_fkey REFERENCES xe (id),
  gio_khoi_hanh   timestamptz   NOT NULL,
  gio_den_du_kien timestamptz   NOT NULL,
  gia_ve          numeric(12,0) NOT NULL,
  trang_thai      text          NOT NULL DEFAULT 'draft',
  ly_do_huy       text,
  tao_luc         timestamptz   NOT NULL DEFAULT now(),
  cap_nhat_luc    timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT chuyen_gio_check CHECK (gio_den_du_kien > gio_khoi_hanh),
  CONSTRAINT chuyen_gia_ve_check CHECK (gia_ve > 0),
  CONSTRAINT chuyen_trang_thai_check
    CHECK (trang_thai IN ('draft', 'active', 'cancelled', 'departed', 'completed')),
  CONSTRAINT chuyen_xe_bat_buoc_check CHECK (trang_thai IN ('draft', 'cancelled') OR xe_id IS NOT NULL),
  CONSTRAINT chuyen_ly_do_huy_check CHECK (trang_thai <> 'cancelled' OR ly_do_huy IS NOT NULL),
  -- Một xe không có hai chuyến chồng giờ (chuyến đã hủy không tính)
  CONSTRAINT chuyen_xe_khong_chong_gio EXCLUDE USING gist (
    xe_id WITH =,
    tstzrange(gio_khoi_hanh, gio_den_du_kien) WITH &&
  ) WHERE (trang_thai <> 'cancelled')
);
CREATE INDEX chuyen_tuyen_gio_idx ON chuyen (tuyen_id, gio_khoi_hanh);
CREATE INDEX chuyen_gio_khoi_hanh_idx ON chuyen (gio_khoi_hanh);
CREATE TRIGGER chuyen_cap_nhat_luc BEFORE UPDATE ON chuyen
  FOR EACH ROW EXECUTE FUNCTION dat_cap_nhat_luc();

-- Điểm dừng của chuyến, chép từ tuyen_diem_dung khi tạo chuyến; chỉ sửa khi chuyến còn draft.
CREATE TABLE chuyen_diem_dung (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  chuyen_id   integer     NOT NULL CONSTRAINT chuyen_diem_dung_chuyen_fkey REFERENCES chuyen (id) ON DELETE CASCADE,
  diem_id     integer     NOT NULL CONSTRAINT chuyen_diem_dung_diem_fkey REFERENCES diem_don_tra (id),
  thu_tu      integer     NOT NULL,
  gio_du_kien timestamptz NOT NULL,
  loai        text        NOT NULL DEFAULT 'ca_hai',
  CONSTRAINT chuyen_diem_dung_thu_tu_key UNIQUE (chuyen_id, thu_tu),
  CONSTRAINT chuyen_diem_dung_thu_tu_check CHECK (thu_tu > 0),
  CONSTRAINT chuyen_diem_dung_loai_check CHECK (loai IN ('don', 'tra', 'ca_hai'))
);
CREATE INDEX chuyen_diem_dung_diem_idx ON chuyen_diem_dung (diem_id);
