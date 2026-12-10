-- Dữ liệu GIẢ bổ sung cho Q01/Q12, T06, N01/N02. Giữ nguyên DEMO4001.
-- Chạy sau seed 400; scripts/db.js bao toàn bộ file trong một transaction.
-- Không tạo chuyến, tài khoản hay ghi đè đặt chỗ hiện có.
DO $$
DECLARE
  c record;
  khach record;
  nv_id integer;
  don_id integer;
  don_diem integer;
  tra_diem integer;
  ghe text[];
  ma text;
  tt text;
  tien numeric;
  luc_mua timestamptz;
  luc_huy timestamptz;
  n integer := 0;
BEGIN
  SELECT id, ho_ten, email, so_dien_thoai INTO khach
  FROM nguoi_dung WHERE email = 'khach@datvexe.test' AND vai_tro = 'khach_hang';
  IF NOT FOUND THEN
    RAISE NOTICE 'Seed 420: thiếu tài khoản khách mẫu; bỏ qua.';
    RETURN;
  END IF;

  FOR c IN
    WITH lich_su AS (
      SELECT ch.id, ch.xe_id, ch.gia_ve, ch.gio_khoi_hanh, t.ben_di_id,
             false AS tuong_lai, 0 AS nhom
      FROM chuyen ch JOIN tuyen t ON t.id = ch.tuyen_id
      WHERE ch.trang_thai IN ('completed', 'departed')
        AND ch.gio_khoi_hanh < now()
        AND ch.gio_khoi_hanh >= now() - interval '61 days'
        AND ch.gia_ve > 0 AND ch.xe_id IS NOT NULL
    ), demo AS (
      SELECT ch.id, ch.xe_id, ch.gia_ve, ch.gio_khoi_hanh, t.ben_di_id,
             true AS tuong_lai, 1 AS nhom
      FROM chuyen ch JOIN tuyen t ON t.id = ch.tuyen_id
      WHERE ch.trang_thai = 'active' AND ch.gio_khoi_hanh > now()
        AND t.ma_tuyen = 'SG-NT' AND ch.gia_ve > 0 AND ch.xe_id IS NOT NULL
        AND t.ben_di_id = (SELECT ben_xe_id FROM nguoi_dung
                           WHERE email = 'nhanvien@datvexe.test')
      ORDER BY ch.gio_khoi_hanh, ch.id LIMIT 1
    ), huy_demo AS (
      SELECT ch.id, ch.xe_id, ch.gia_ve, ch.gio_khoi_hanh, t.ben_di_id,
             true AS tuong_lai, 2 AS nhom
      FROM chuyen ch JOIN tuyen t ON t.id = ch.tuyen_id
      WHERE ch.trang_thai = 'active' AND ch.gio_khoi_hanh >= now() + interval '25 hours'
        AND t.ma_tuyen = 'SG-NT' AND ch.gia_ve > 0 AND ch.xe_id IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM demo WHERE demo.id = ch.id)
      ORDER BY ch.gio_khoi_hanh, ch.id LIMIT 1
    )
    SELECT * FROM lich_su UNION ALL SELECT * FROM demo UNION ALL SELECT * FROM huy_demo
    ORDER BY tuong_lai, gio_khoi_hanh, id
  LOOP
    -- Mã ổn định theo chuyến, đủ 8 ký tự; không đụng DEMO4001.
    IF c.id > 9999999 THEN CONTINUE; END IF;
    ma := 'S' || lpad(c.id::text, 7, '0');
    IF EXISTS (SELECT 1 FROM dat_cho WHERE ma_dat_cho = ma) THEN CONTINUE; END IF;
    -- Cùng thứ tự khóa chuyến như luồng đặt ghế; kiểm tra lại trạng thái.
    PERFORM 1 FROM chuyen WHERE id = c.id AND xe_id = c.xe_id AND gia_ve = c.gia_ve
      AND ((c.tuong_lai AND trang_thai = 'active' AND gio_khoi_hanh > clock_timestamp())
           OR (NOT c.tuong_lai AND trang_thai IN ('completed', 'departed')))
      FOR UPDATE;
    IF NOT FOUND THEN CONTINUE; END IF;
    SELECT array_agg(s.ma_ghe ORDER BY s.ma_ghe) INTO ghe FROM (
      SELECT v.ma_ghe FROM xe x JOIN so_do_ghe_vi_tri v ON v.so_do_id = x.so_do_ghe_id
      WHERE x.id = c.xe_id AND NOT EXISTS (
        SELECT 1 FROM ve WHERE chuyen_id = c.id AND ma_ghe = v.ma_ghe
          AND trang_thai IN ('pending', 'paid', 'checked_in'))
      ORDER BY v.ma_ghe DESC LIMIT 2
    ) s;
    IF coalesce(cardinality(ghe), 0) < 2 THEN CONTINUE; END IF;
    SELECT d.id, t.id INTO don_diem, tra_diem
    FROM chuyen_diem_dung d JOIN chuyen_diem_dung t ON t.chuyen_id = d.chuyen_id
      AND t.thu_tu > d.thu_tu
    WHERE d.chuyen_id = c.id AND d.loai IN ('don', 'ca_hai') AND t.loai IN ('tra', 'ca_hai')
    ORDER BY d.thu_tu, t.thu_tu DESC LIMIT 1;
    IF NOT FOUND THEN CONTINUE; END IF;
    SELECT id INTO nv_id FROM nguoi_dung WHERE vai_tro = 'nhan_vien'
      AND ben_xe_id = c.ben_di_id AND trang_thai = 'hoat_dong' ORDER BY id LIMIT 1;
    tt := CASE WHEN c.tuong_lai THEN 'paid'
               WHEN c.id % 11 = 0 THEN 'cancelled'
               WHEN nv_id IS NOT NULL THEN 'checked_in' ELSE 'paid' END;
    luc_mua := least(now(), c.gio_khoi_hanh - interval '3 days');
    luc_huy := CASE WHEN tt = 'cancelled' THEN c.gio_khoi_hanh - interval '2 days' END;
    tien := c.gia_ve * cardinality(ghe);
    INSERT INTO dat_cho (ma_dat_cho, chuyen_id, nguoi_dung_id, ho_ten, so_dien_thoai, email,
      diem_don_id, diem_tra_id, tong_tien, trang_thai, huy_luc, ly_do_huy, so_tien_hoan,
      tao_luc, cap_nhat_luc)
    VALUES (ma, c.id,
      CASE WHEN c.tuong_lai OR c.id % 23 = 0 THEN khach.id END,
      CASE WHEN c.tuong_lai OR c.id % 23 = 0 THEN khach.ho_ten ELSE 'Khách giả lập ' || c.id END,
      CASE WHEN c.tuong_lai OR c.id % 23 = 0 THEN khach.so_dien_thoai ELSE '0900000420' END,
      CASE WHEN c.tuong_lai OR c.id % 23 = 0 THEN khach.email ELSE 'seed420@example.invalid' END,
      don_diem, tra_diem, tien, tt, luc_huy,
      CASE WHEN tt = 'cancelled' THEN 'Dữ liệu giả: khách hủy trước 24 giờ' END,
      CASE WHEN tt = 'cancelled' THEN round(tien * 0.9) ELSE 0 END,
      luc_mua, coalesce(luc_huy, CASE WHEN tt = 'checked_in' THEN c.gio_khoi_hanh - interval '15 minutes' ELSE luc_mua END))
    ON CONFLICT (ma_dat_cho) DO NOTHING RETURNING id INTO don_id;
    IF NOT FOUND THEN CONTINUE; END IF;
    INSERT INTO ve (dat_cho_id, chuyen_id, ma_ghe, gia, trang_thai, checkin_luc, checkin_boi, tao_luc, cap_nhat_luc)
    SELECT don_id, c.id, g, c.gia_ve, tt,
      CASE WHEN tt = 'checked_in' THEN c.gio_khoi_hanh - interval '15 minutes' END,
      CASE WHEN tt = 'checked_in' THEN nv_id END, luc_mua,
      coalesce(luc_huy, CASE WHEN tt = 'checked_in' THEN c.gio_khoi_hanh - interval '15 minutes' ELSE luc_mua END)
    FROM unnest(ghe) AS g;
    INSERT INTO thanh_toan (dat_cho_id, so_tien, phuong_thuc, ma_giao_dich, ket_qua, luc)
    VALUES (don_id, tien, 'demo', 'SEED420-' || ma, 'thanh_cong', luc_mua);
    n := n + 1;
  END LOOP;
  RAISE NOTICE 'Seed 420: tạo % đặt chỗ giả lập.', n;
END $$;
