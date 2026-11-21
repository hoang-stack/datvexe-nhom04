-- Module dat-ve (Thinh), migration 400.
-- PHU THUOC: 200 (nguoi_dung), 300 (chuyen, chuyen_diem_dung).
-- Can xac nhan schema 200/300 truoc khi chay migration nay.
-- Muc 6 docs/phan-tich-khung-du-an.md la ERD DE XUAT, khong phai migration da duoc duyet.

CREATE TABLE dat_cho (
  id             integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ma_dat_cho     char(8)       NOT NULL UNIQUE,
  chuyen_id      integer       NOT NULL REFERENCES chuyen (id),
  nguoi_dung_id  integer       REFERENCES nguoi_dung (id),
  ho_ten         text,
  so_dien_thoai  text,
  email          text,
  diem_don_id    integer       REFERENCES chuyen_diem_dung (id),
  diem_tra_id    integer       REFERENCES chuyen_diem_dung (id),
  tong_tien      numeric(12,0) NOT NULL DEFAULT 0,
  trang_thai     text          NOT NULL DEFAULT 'pending',
  giu_den        timestamptz,
  huy_luc        timestamptz,
  ly_do_huy      text,
  so_tien_hoan   numeric(12,0) NOT NULL DEFAULT 0,
  tao_luc        timestamptz   NOT NULL DEFAULT now(),
  cap_nhat_luc   timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT dat_cho_ma_hop_le_check CHECK (ma_dat_cho ~ '^[A-Z0-9]{8}$'),
  CONSTRAINT dat_cho_trang_thai_check CHECK
    (trang_thai IN ('pending', 'paid', 'cancelled', 'expired', 'checked_in')),
  CONSTRAINT dat_cho_tong_tien_check CHECK (tong_tien >= 0),
  CONSTRAINT dat_cho_hoan_tien_check CHECK
    (so_tien_hoan >= 0 AND so_tien_hoan <= tong_tien),
  CONSTRAINT dat_cho_giu_den_check CHECK (trang_thai <> 'pending' OR giu_den IS NOT NULL),
  CONSTRAINT dat_cho_diem_khac_nhau_check CHECK
    (diem_don_id IS NULL OR diem_tra_id IS NULL OR diem_don_id <> diem_tra_id),
  -- Ho tro FK kep o ve, dam bao ve.chuyen_id trung voi chuyen cua dat_cho.
  CONSTRAINT dat_cho_id_chuyen_key UNIQUE (id, chuyen_id)
);

CREATE INDEX dat_cho_chuyen_trang_thai_idx ON dat_cho (chuyen_id, trang_thai);
CREATE INDEX dat_cho_nguoi_dung_idx ON dat_cho (nguoi_dung_id);
CREATE INDEX dat_cho_pending_het_han_idx ON dat_cho (giu_den)
  WHERE trang_thai = 'pending';
CREATE TRIGGER dat_cho_cap_nhat_luc BEFORE UPDATE ON dat_cho
  FOR EACH ROW EXECUTE FUNCTION dat_cap_nhat_luc();

CREATE TABLE ve (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  dat_cho_id   integer       NOT NULL,
  chuyen_id    integer       NOT NULL,
  ma_ghe       text          NOT NULL,
  gia          numeric(12,0) NOT NULL,
  trang_thai   text          NOT NULL DEFAULT 'pending',
  checkin_luc  timestamptz,
  checkin_boi  integer       REFERENCES nguoi_dung (id),
  tao_luc      timestamptz   NOT NULL DEFAULT now(),
  cap_nhat_luc timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT ve_dat_cho_chuyen_fkey FOREIGN KEY (dat_cho_id, chuyen_id)
    REFERENCES dat_cho (id, chuyen_id),
  CONSTRAINT ve_ma_ghe_check CHECK (length(trim(ma_ghe)) > 0),
  CONSTRAINT ve_gia_check CHECK (gia >= 0),
  CONSTRAINT ve_trang_thai_check CHECK
    (trang_thai IN ('pending', 'paid', 'cancelled', 'expired', 'checked_in')),
  CONSTRAINT ve_dat_cho_ma_ghe_key UNIQUE (dat_cho_id, ma_ghe)
);

-- Chi cho mot ve dang giu / da ban cho moi ghe tren moi chuyen.
-- Quan trong: het 10 phut KHONG tu dong loai khoi chi muc. Service phai
-- UPDATE dat_cho + ve pending het han thanh expired TRONG CUNG TRANSACTION
-- truoc khi INSERT ve moi; khoa dong chuyen (SELECT ... FOR UPDATE) de
-- serialize cac yeu cau dat ghe cung mot chuyen.
CREATE UNIQUE INDEX ve_chuyen_ma_ghe_dang_hieu_luc_idx ON ve (chuyen_id, ma_ghe)
  WHERE trang_thai IN ('pending', 'paid', 'checked_in');
CREATE INDEX ve_dat_cho_idx ON ve (dat_cho_id);
CREATE INDEX ve_chuyen_trang_thai_idx ON ve (chuyen_id, trang_thai);
CREATE TRIGGER ve_cap_nhat_luc BEFORE UPDATE ON ve
  FOR EACH ROW EXECUTE FUNCTION dat_cap_nhat_luc();

CREATE TABLE thanh_toan (
  id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  dat_cho_id    integer       NOT NULL REFERENCES dat_cho (id),
  so_tien       numeric(12,0) NOT NULL,
  phuong_thuc   text          NOT NULL,
  ma_giao_dich  text          UNIQUE,
  ket_qua       text          NOT NULL,
  luc           timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT thanh_toan_so_tien_check CHECK (so_tien > 0),
  CONSTRAINT thanh_toan_phuong_thuc_check CHECK (length(trim(phuong_thuc)) > 0),
  CONSTRAINT thanh_toan_ket_qua_check CHECK (ket_qua IN ('thanh_cong', 'that_bai'))
);

-- Mot dat cho chi duoc co mot giao dich thanh cong.
CREATE UNIQUE INDEX thanh_toan_mot_lan_thanh_cong_idx ON thanh_toan (dat_cho_id)
  WHERE ket_qua = 'thanh_cong';
CREATE INDEX thanh_toan_dat_cho_idx ON thanh_toan (dat_cho_id);
