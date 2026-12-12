SELECT c.id AS "chuyenId", a.id AS "diemDonId", b.id AS "diemTraId"
FROM chuyen c
JOIN chuyen_diem_dung a ON a.chuyen_id=c.id AND a.loai IN ('don','ca_hai')
JOIN chuyen_diem_dung b ON b.chuyen_id=c.id AND b.loai IN ('tra','ca_hai') AND b.thu_tu>a.thu_tu
JOIN xe x ON x.id=c.xe_id
WHERE c.trang_thai='active' AND c.gio_khoi_hanh>now()+interval '25 hours'
  AND EXISTS (SELECT 1 FROM so_do_ghe_vi_tri s WHERE s.so_do_id=x.so_do_ghe_id
    AND NOT EXISTS (SELECT 1 FROM ve v JOIN dat_cho d ON d.id=v.dat_cho_id
      WHERE v.chuyen_id=c.id AND v.ma_ghe=s.ma_ghe AND
        (v.trang_thai IN ('paid','checked_in') OR (v.trang_thai='pending' AND d.giu_den>now()))))
ORDER BY c.gio_khoi_hanh DESC,c.id,a.thu_tu,b.thu_tu LIMIT 1;
