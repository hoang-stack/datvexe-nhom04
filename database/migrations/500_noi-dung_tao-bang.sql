-- 500 Module noi-dung (Phúc): tin tức, khuyến mãi, câu hỏi thường gặp, chính sách.
-- Cột và ràng buộc theo ERD đề xuất trong docs/phan-tich-khung-du-an.md (mục 6).

-- Tin tức (Q08 quản trị, K09 khách xem). noi_dung là HTML đã lọc bằng sanitize-html trước khi lưu.
CREATE TABLE tin_tuc (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tieu_de      text        NOT NULL,
  slug         text        NOT NULL,
  tom_tat      text        NOT NULL DEFAULT '',
  noi_dung     text        NOT NULL DEFAULT '',
  anh          text,
  trang_thai   text        NOT NULL DEFAULT 'nhap',
  ngay_dang    timestamptz,
  tao_luc      timestamptz NOT NULL DEFAULT now(),
  cap_nhat_luc timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tin_tuc_slug_key UNIQUE (slug),
  CONSTRAINT tin_tuc_trang_thai_check CHECK (trang_thai IN ('nhap', 'da_dang')),
  CONSTRAINT tin_tuc_da_dang_co_ngay_check CHECK (trang_thai = 'nhap' OR ngay_dang IS NOT NULL)
);
CREATE INDEX tin_tuc_da_dang_idx ON tin_tuc (ngay_dang DESC) WHERE trang_thai = 'da_dang';
CREATE TRIGGER tin_tuc_cap_nhat_luc BEFORE UPDATE ON tin_tuc
  FOR EACH ROW EXECUTE FUNCTION dat_cap_nhat_luc();

-- Khuyến mãi (Q09 quản trị, K10 khách xem). Chỉ là bài giới thiệu, không phải mã giảm giá.
CREATE TABLE khuyen_mai (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tieu_de      text        NOT NULL,
  mo_ta        text        NOT NULL DEFAULT '',
  anh          text,
  tu_ngay      date        NOT NULL,
  den_ngay     date        NOT NULL,
  trang_thai   text        NOT NULL DEFAULT 'hien',
  tao_luc      timestamptz NOT NULL DEFAULT now(),
  cap_nhat_luc timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT khuyen_mai_ngay_check CHECK (tu_ngay <= den_ngay),
  CONSTRAINT khuyen_mai_trang_thai_check CHECK (trang_thai IN ('hien', 'an'))
);
CREATE TRIGGER khuyen_mai_cap_nhat_luc BEFORE UPDATE ON khuyen_mai
  FOR EACH ROW EXECUTE FUNCTION dat_cap_nhat_luc();

-- Câu hỏi thường gặp (Q10 quản trị, S03 khách xem, trợ lý ảo K11 của Hoàng tìm theo từ khóa)
CREATE TABLE cau_hoi (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cau_hoi      text        NOT NULL,
  tra_loi      text        NOT NULL,
  nhom         text        NOT NULL DEFAULT 'Chung',
  thu_tu       integer     NOT NULL DEFAULT 0,
  tao_luc      timestamptz NOT NULL DEFAULT now(),
  cap_nhat_luc timestamptz NOT NULL DEFAULT now()
);
CREATE TRIGGER cau_hoi_cap_nhat_luc BEFORE UPDATE ON cau_hoi
  FOR EACH ROW EXECUTE FUNCTION dat_cap_nhat_luc();

-- Chính sách (Q10 quản trị, S02 khách xem theo slug: huy-ve, hoan-tien, hanh-ly, bao-mat)
CREATE TABLE chinh_sach (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug         text        NOT NULL,
  tieu_de      text        NOT NULL,
  noi_dung     text        NOT NULL DEFAULT '',
  tao_luc      timestamptz NOT NULL DEFAULT now(),
  cap_nhat_luc timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chinh_sach_slug_key UNIQUE (slug)
);
CREATE TRIGGER chinh_sach_cap_nhat_luc BEFORE UPDATE ON chinh_sach
  FOR EACH ROW EXECUTE FUNCTION dat_cap_nhat_luc();
