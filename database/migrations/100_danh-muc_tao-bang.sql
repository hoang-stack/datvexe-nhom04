-- 100 Module danh-muc (Phúc): bến xe, điểm đón/trả, tuyến, sơ đồ ghế, xe.
-- Cột và ràng buộc theo ERD đề xuất trong docs/phan-tich-khung-du-an.md (mục 6).
-- Thứ tự tạo bảng đi theo khóa ngoại: bảng được tham chiếu tạo trước.
-- Khóa ngoại chặn xóa dùng mặc định NO ACTION (lỗi 23503, src/lib/loi-csdl.js đổi được sang tiếng Việt);
-- ON DELETE RESTRICT báo lỗi 23001 nên người dùng sẽ thấy lỗi 500.

-- Bến xe (Q02)
CREATE TABLE ben_xe (
  id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ten           text        NOT NULL,
  tinh_thanh    text        NOT NULL,
  dia_chi       text        NOT NULL,
  so_dien_thoai text,
  tao_luc       timestamptz NOT NULL DEFAULT now(),
  cap_nhat_luc  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ben_xe_ten_tinh_key UNIQUE (tinh_thanh, ten),
  CONSTRAINT ben_xe_so_dien_thoai_check CHECK (so_dien_thoai IS NULL OR so_dien_thoai ~ '^0[0-9]{9}$')
);
CREATE INDEX ben_xe_ten_bo_dau_idx ON ben_xe (bo_dau(ten));
CREATE TRIGGER ben_xe_cap_nhat_luc BEFORE UPDATE ON ben_xe
  FOR EACH ROW EXECUTE FUNCTION dat_cap_nhat_luc();

-- Điểm đón/trả (Q02). ben_xe_id để trống khi là điểm dọc đường (ngã tư, văn phòng).
CREATE TABLE diem_don_tra (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ten          text        NOT NULL,
  dia_chi      text        NOT NULL,
  tinh_thanh   text        NOT NULL,
  ben_xe_id    integer     CONSTRAINT diem_don_tra_ben_xe_fkey REFERENCES ben_xe (id),
  loai         text        NOT NULL DEFAULT 'ca_hai',
  tao_luc      timestamptz NOT NULL DEFAULT now(),
  cap_nhat_luc timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT diem_don_tra_loai_check CHECK (loai IN ('don', 'tra', 'ca_hai')),
  CONSTRAINT diem_don_tra_ten_tinh_key UNIQUE (tinh_thanh, ten)
);
CREATE INDEX diem_don_tra_ben_xe_idx ON diem_don_tra (ben_xe_id);
CREATE TRIGGER diem_don_tra_cap_nhat_luc BEFORE UPDATE ON diem_don_tra
  FOR EACH ROW EXECUTE FUNCTION dat_cap_nhat_luc();

-- Tuyến (Q03)
CREATE TABLE tuyen (
  id                     integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ma_tuyen               text          NOT NULL,
  ben_di_id              integer       NOT NULL CONSTRAINT tuyen_ben_di_fkey REFERENCES ben_xe (id),
  ben_den_id             integer       NOT NULL CONSTRAINT tuyen_ben_den_fkey REFERENCES ben_xe (id),
  quang_duong_km         integer       NOT NULL,
  thoi_gian_du_kien_phut integer       NOT NULL,
  gia_co_ban             numeric(12,0) NOT NULL,
  trang_thai             text          NOT NULL DEFAULT 'hoat_dong',
  tao_luc                timestamptz   NOT NULL DEFAULT now(),
  cap_nhat_luc           timestamptz   NOT NULL DEFAULT now(),
  CONSTRAINT tuyen_ma_tuyen_key UNIQUE (ma_tuyen),
  CONSTRAINT tuyen_hai_ben_khac_nhau_check CHECK (ben_di_id <> ben_den_id),
  CONSTRAINT tuyen_quang_duong_check CHECK (quang_duong_km > 0),
  CONSTRAINT tuyen_thoi_gian_check CHECK (thoi_gian_du_kien_phut > 0),
  CONSTRAINT tuyen_gia_co_ban_check CHECK (gia_co_ban > 0),
  CONSTRAINT tuyen_trang_thai_check CHECK (trang_thai IN ('hoat_dong', 'ngung'))
);
CREATE INDEX tuyen_ben_di_idx ON tuyen (ben_di_id);
CREATE INDEX tuyen_ben_den_idx ON tuyen (ben_den_id);
CREATE TRIGGER tuyen_cap_nhat_luc BEFORE UPDATE ON tuyen
  FOR EACH ROW EXECUTE FUNCTION dat_cap_nhat_luc();

-- Điểm dừng mặc định của tuyến; Trúc Đào chép sang chuyen_diem_dung khi tạo chuyến
CREATE TABLE tuyen_diem_dung (
  id             integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tuyen_id       integer NOT NULL CONSTRAINT tuyen_diem_dung_tuyen_fkey REFERENCES tuyen (id) ON DELETE CASCADE,
  diem_id        integer NOT NULL CONSTRAINT tuyen_diem_dung_diem_fkey REFERENCES diem_don_tra (id),
  thu_tu         integer NOT NULL,
  phut_tu_luc_di integer NOT NULL DEFAULT 0,
  loai           text    NOT NULL DEFAULT 'ca_hai',
  CONSTRAINT tuyen_diem_dung_thu_tu_key UNIQUE (tuyen_id, thu_tu),
  CONSTRAINT tuyen_diem_dung_diem_key UNIQUE (tuyen_id, diem_id),
  CONSTRAINT tuyen_diem_dung_thu_tu_check CHECK (thu_tu > 0),
  CONSTRAINT tuyen_diem_dung_phut_check CHECK (phut_tu_luc_di >= 0),
  CONSTRAINT tuyen_diem_dung_loai_check CHECK (loai IN ('don', 'tra', 'ca_hai'))
);
CREATE INDEX tuyen_diem_dung_diem_idx ON tuyen_diem_dung (diem_id);

-- Sơ đồ ghế (Q04). Mã ghế: tầng dưới A01, A02...; tầng trên B01, B02...
CREATE TABLE so_do_ghe (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ten          text        NOT NULL,
  so_tang      integer     NOT NULL DEFAULT 1,
  so_hang      integer     NOT NULL,
  so_cot       integer     NOT NULL,
  tong_ghe     integer     NOT NULL DEFAULT 0,
  tao_luc      timestamptz NOT NULL DEFAULT now(),
  cap_nhat_luc timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT so_do_ghe_ten_key UNIQUE (ten),
  CONSTRAINT so_do_ghe_so_tang_check CHECK (so_tang BETWEEN 1 AND 2),
  CONSTRAINT so_do_ghe_kich_thuoc_check CHECK (so_hang BETWEEN 1 AND 20 AND so_cot BETWEEN 1 AND 6),
  CONSTRAINT so_do_ghe_tong_ghe_check CHECK (tong_ghe >= 0)
);
CREATE TRIGGER so_do_ghe_cap_nhat_luc BEFORE UPDATE ON so_do_ghe
  FOR EACH ROW EXECUTE FUNCTION dat_cap_nhat_luc();

-- Vị trí từng ghế trong sơ đồ. tong_ghe của so_do_ghe phải khớp số dòng ở đây:
-- lưu sơ đồ bằng một giao dịch (xóa vị trí cũ, thêm vị trí mới, cập nhật tong_ghe).
CREATE TABLE so_do_ghe_vi_tri (
  id       integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  so_do_id integer NOT NULL CONSTRAINT so_do_ghe_vi_tri_so_do_fkey REFERENCES so_do_ghe (id) ON DELETE CASCADE,
  ma_ghe   text    NOT NULL,
  tang     integer NOT NULL DEFAULT 1,
  hang     integer NOT NULL,
  cot      integer NOT NULL,
  loai_ghe text    NOT NULL DEFAULT 'ghe_ngoi',
  CONSTRAINT so_do_ghe_vi_tri_ma_ghe_key UNIQUE (so_do_id, ma_ghe),
  CONSTRAINT so_do_ghe_vi_tri_o_key UNIQUE (so_do_id, tang, hang, cot),
  CONSTRAINT so_do_ghe_vi_tri_tang_check CHECK (tang BETWEEN 1 AND 2),
  CONSTRAINT so_do_ghe_vi_tri_o_check CHECK (hang >= 1 AND cot >= 1),
  CONSTRAINT so_do_ghe_vi_tri_loai_check CHECK (loai_ghe IN ('ghe_ngoi', 'giuong_nam'))
);

-- Xe (Q05)
CREATE TABLE xe (
  id           integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  bien_so      text        NOT NULL,
  so_do_ghe_id integer     NOT NULL CONSTRAINT xe_so_do_ghe_fkey REFERENCES so_do_ghe (id),
  loai_xe      text        NOT NULL,
  tien_ich     text[]      NOT NULL DEFAULT '{}',
  trang_thai   text        NOT NULL DEFAULT 'hoat_dong',
  tao_luc      timestamptz NOT NULL DEFAULT now(),
  cap_nhat_luc timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT xe_bien_so_key UNIQUE (bien_so),
  CONSTRAINT xe_trang_thai_check CHECK (trang_thai IN ('hoat_dong', 'bao_tri'))
);
CREATE INDEX xe_so_do_ghe_idx ON xe (so_do_ghe_id);
CREATE TRIGGER xe_cap_nhat_luc BEFORE UPDATE ON xe
  FOR EACH ROW EXECUTE FUNCTION dat_cap_nhat_luc();
