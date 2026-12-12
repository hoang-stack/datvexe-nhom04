-- Chạy trên CSDL demo/test sau db:migrate. Không chạy trên dữ liệu thật.
-- Hai hàm đọc và trigger 410: tạo đơn thử, hủy, kiểm tra, rollback toàn bộ.
BEGIN;
DO $$
DECLARE
  f record;
  don_id integer;
  ma char(8) := 'DBP44001';
  tong numeric;
  n integer;
BEGIN
  SELECT c.id AS chuyen_id, c.gia_ve, s.ma_ghe INTO f
  FROM chuyen c JOIN xe x ON x.id=c.xe_id
  JOIN so_do_ghe_vi_tri s ON s.so_do_id=x.so_do_ghe_id
  WHERE c.trang_thai='active' AND c.gio_khoi_hanh>now()+interval '24 hours'
    AND NOT EXISTS (SELECT 1 FROM ve v WHERE v.chuyen_id=c.id AND v.ma_ghe=s.ma_ghe
      AND v.trang_thai IN ('pending','paid','checked_in'))
  ORDER BY c.id,s.ma_ghe LIMIT 1 FOR UPDATE OF c;
  IF NOT FOUND THEN RAISE EXCEPTION 'Khong co ghe mau phu hop'; END IF;
  INSERT INTO dat_cho(ma_dat_cho,chuyen_id,ho_ten,email,tong_tien,trang_thai,giu_den)
  VALUES(ma,f.chuyen_id,'DBP SQL demo','dbp-sql@example.invalid',f.gia_ve,'pending',now()+interval '10 minutes')
  RETURNING id INTO don_id;
  INSERT INTO ve(dat_cho_id,chuyen_id,ma_ghe,gia,trang_thai)
  VALUES(don_id,f.chuyen_id,f.ma_ghe,f.gia_ve,'pending');
  SELECT dbp_tong_tien_ve(don_id) INTO tong;
  IF tong<>f.gia_ve THEN RAISE EXCEPTION 'Tong tien sai'; END IF;
  RAISE NOTICE 'Ham 1: tong tien ve = %',tong;
  UPDATE ve SET trang_thai='cancelled' WHERE dat_cho_id=don_id;
  UPDATE dat_cho SET trang_thai='cancelled',huy_luc=now(),ly_do_huy='Minh hoa trigger',so_tien_hoan=0 WHERE id=don_id;
  SELECT count(*) INTO n FROM dbp_lich_su_dat_cho(don_id);
  IF n<>2 OR NOT EXISTS(SELECT 1 FROM dbp_lich_su_dat_cho(don_id) WHERE trang_thai_cu='pending' AND trang_thai='cancelled')
  THEN RAISE EXCEPTION 'Trigger lich su sai'; END IF;
  RAISE NOTICE 'Ham 2 + trigger: % dong lich su, pending -> cancelled',n;
END $$;
SELECT dbp_tong_tien_ve(id) AS tong_tien_ve FROM dat_cho WHERE ma_dat_cho='DBP44001';
SELECT l.* FROM dat_cho d CROSS JOIN LATERAL dbp_lich_su_dat_cho(d.id) l WHERE d.ma_dat_cho='DBP44001' ORDER BY l.luc,l.id;
ROLLBACK;
-- Kỳ vọng 0: cả đơn, vé, lịch sử do trigger ghi đã rollback.
SELECT count(*) AS so_don_con_lai FROM dat_cho WHERE ma_dat_cho='DBP44001';
