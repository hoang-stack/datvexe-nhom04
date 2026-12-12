-- DBP: hai hàm SQL đọc dữ liệu của module đặt vé, dùng trong API chi tiết.
-- Tổng giá của các vé thuộc đơn (kể cả đã hủy: giữ giá lịch sử).
CREATE FUNCTION dbp_tong_tien_ve(p_dat_cho_id integer)
RETURNS numeric LANGUAGE sql STABLE AS $$
  SELECT COALESCE(SUM(v.gia), 0) FROM ve v WHERE v.dat_cho_id = p_dat_cho_id;
$$;

-- Lịch sử do trigger migration 410 ghi, sắp mới nhất trước.
CREATE FUNCTION dbp_lich_su_dat_cho(p_dat_cho_id integer)
RETURNS TABLE (id integer, trang_thai text, trang_thai_cu text, ghi_chu text, luc timestamptz)
LANGUAGE sql STABLE AS $$
  SELECT l.id, l.trang_thai, l.trang_thai_cu, l.ghi_chu, l.luc
  FROM dat_cho_lich_su l WHERE l.dat_cho_id = p_dat_cho_id
  ORDER BY l.luc DESC, l.id DESC;
$$;
