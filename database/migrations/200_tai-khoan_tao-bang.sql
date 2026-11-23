-- 200 Module tai-khoan (Hoàng): bảng nguoi_dung, ma_xac_thuc.
-- Cột và ràng buộc theo bản phân tích PhanTich_Hoang (mục 2) và ERD trong docs/phan-tich-khung-du-an.md.
-- Cần bảng ben_xe (migration 100 của Phúc) có trước vì nhân viên phải thuộc một bến.

CREATE TABLE nguoi_dung (
  id                integer      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ho_ten            varchar(100) NOT NULL,
  email             varchar(254) NOT NULL,
  so_dien_thoai     varchar(10)  NOT NULL,
  mat_khau_bam      varchar(60)  NOT NULL,          -- bcrypt, không bao giờ lưu mật khẩu gốc
  vai_tro           varchar(20)  NOT NULL DEFAULT 'khach_hang',
  ben_xe_id         integer      REFERENCES ben_xe (id),
  da_xac_thuc_email boolean      NOT NULL DEFAULT false,
  trang_thai        varchar(20)  NOT NULL DEFAULT 'hoat_dong',  -- quản trị viên khóa/mở (Q11)
  so_lan_sai        smallint     NOT NULL DEFAULT 0,            -- sai mật khẩu liên tiếp (T03)
  khoa_den          timestamptz,                                -- khóa tạm đến lúc này (sai 5 lần)
  tao_luc           timestamptz  NOT NULL DEFAULT now(),
  cap_nhat_luc      timestamptz  NOT NULL DEFAULT now(),

  CONSTRAINT nguoi_dung_ho_ten_check CHECK (char_length(ho_ten) BETWEEN 2 AND 100),
  CONSTRAINT nguoi_dung_so_dien_thoai_check CHECK (so_dien_thoai ~ '^0[0-9]{9}$'),
  CONSTRAINT nguoi_dung_vai_tro_check CHECK (vai_tro IN ('khach_hang', 'nhan_vien', 'quan_tri')),
  CONSTRAINT nguoi_dung_trang_thai_check CHECK (trang_thai IN ('hoat_dong', 'khoa')),
  CONSTRAINT nguoi_dung_so_lan_sai_check CHECK (so_lan_sai >= 0),
  -- Nhân viên bắt buộc thuộc một bến (N01, N02 chỉ soát vé chuyến của bến mình)
  CONSTRAINT nguoi_dung_nhan_vien_co_ben_check CHECK (vai_tro <> 'nhan_vien' OR ben_xe_id IS NOT NULL)
);

-- Email không trùng, không phân biệt hoa thường: An@Gmail.com và an@gmail.com là một
CREATE UNIQUE INDEX nguoi_dung_email_key ON nguoi_dung (lower(email));
CREATE INDEX nguoi_dung_ben_xe_id_idx ON nguoi_dung (ben_xe_id);

CREATE TRIGGER nguoi_dung_cap_nhat_luc BEFORE UPDATE ON nguoi_dung
  FOR EACH ROW EXECUTE FUNCTION dat_cap_nhat_luc();

-- Mã dùng một lần trong link xác thực email (T01, T02) và link đặt lại mật khẩu (T04).
-- Token gốc chỉ nằm trong link gửi qua email; CSDL chỉ lưu bản băm SHA-256 (64 ký tự hex),
-- nên lộ CSDL cũng không dùng được link.
CREATE TABLE ma_xac_thuc (
  id            integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nguoi_dung_id integer     NOT NULL REFERENCES nguoi_dung (id) ON DELETE CASCADE,
  loai          varchar(30) NOT NULL,
  token_bam     char(64)    NOT NULL,
  het_han       timestamptz NOT NULL,   -- 24 giờ (xác thực email), 30 phút (đặt lại mật khẩu)
  dung_luc      timestamptz,            -- khác NULL là đã dùng, không dùng lại được
  tao_luc       timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT ma_xac_thuc_token_bam_key UNIQUE (token_bam),
  CONSTRAINT ma_xac_thuc_loai_check CHECK (loai IN ('xac_thuc_email', 'dat_lai_mat_khau'))
);
CREATE INDEX ma_xac_thuc_nguoi_dung_id_idx ON ma_xac_thuc (nguoi_dung_id, loai);
