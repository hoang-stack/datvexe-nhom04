-- Du lieu GIA LAP cho module dat-ve (Thinh).
-- Phu thuoc vao seed 100 (xe, so do ghe) va seed 300 (chuyen active).
-- Khong tao chuyen hoac nguoi dung thay cho module 2xx/3xx.
-- Neu khong co chuyen active voi ghe A01, seed se khong them ban ghi nao.

WITH chuyen_mau AS (
  SELECT c.id AS chuyen_id, c.gia_ve AS gia
  FROM chuyen c
  JOIN xe x ON x.id = c.xe_id
  JOIN so_do_ghe_vi_tri vi_tri ON vi_tri.so_do_id = x.so_do_ghe_id
    AND vi_tri.ma_ghe = 'A01'
  WHERE c.trang_thai = 'active'
    AND c.gia_ve > 0
    AND NOT EXISTS (
      SELECT 1 FROM ve v
      WHERE v.chuyen_id = c.id AND v.ma_ghe = 'A01'
        AND v.trang_thai IN ('pending', 'paid', 'checked_in')
    )
  ORDER BY c.id
  LIMIT 1
), dat_cho_mau AS (
  INSERT INTO dat_cho
    (ma_dat_cho, chuyen_id, ho_ten, so_dien_thoai, email,
     tong_tien, trang_thai, giu_den)
  SELECT 'DEMO4001', chuyen_id, 'Khach mau 400', '0900000400',
         'demo400@example.invalid', gia, 'paid', NULL
  FROM chuyen_mau
  ON CONFLICT (ma_dat_cho) DO NOTHING
  RETURNING id, chuyen_id, tong_tien
), ve_mau AS (
  INSERT INTO ve (dat_cho_id, chuyen_id, ma_ghe, gia, trang_thai)
  SELECT id, chuyen_id, 'A01', tong_tien, 'paid'
  FROM dat_cho_mau
  RETURNING dat_cho_id
)
INSERT INTO thanh_toan (dat_cho_id, so_tien, phuong_thuc, ma_giao_dich, ket_qua)
SELECT d.id, d.tong_tien, 'demo', 'DEMO-TT-4001', 'thanh_cong'
FROM dat_cho_mau d
JOIN ve_mau v ON v.dat_cho_id = d.id;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM dat_cho WHERE ma_dat_cho = 'DEMO4001') THEN
    RAISE NOTICE 'Seed 400: khong co chuyen active/ghe A01 phu hop; khong chen du lieu mau.';
  END IF;
END $$;
