-- Q07 / PR #5: transactional booking status audit.
-- Runs after migration 400_dat-ve_tao-bang.sql.
CREATE TABLE IF NOT EXISTS dat_cho_lich_su (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  dat_cho_id integer NOT NULL REFERENCES dat_cho(id) ON DELETE CASCADE,
  trang_thai text NOT NULL CHECK (trang_thai IN
    ('pending', 'paid', 'cancelled', 'expired', 'checked_in')),
  trang_thai_cu text,
  ghi_chu text NOT NULL DEFAULT '',
  luc timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS dat_cho_lich_su_dat_cho_luc_idx
  ON dat_cho_lich_su(dat_cho_id, luc DESC, id DESC);

-- Trigger runs in SAME transaction as booking changes, including K04, K06,
-- expiration, user cancellation and trip cancellation. A rollback rolls back
-- the audit row as well. Do not add non-transactional logging in controllers.
CREATE OR REPLACE FUNCTION ghi_lich_su_trang_thai_dat_cho()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO dat_cho_lich_su(dat_cho_id, trang_thai, trang_thai_cu, ghi_chu)
    VALUES (NEW.id, NEW.trang_thai, NULL, 'Tạo đặt chỗ');
  ELSIF NEW.trang_thai IS DISTINCT FROM OLD.trang_thai THEN
    INSERT INTO dat_cho_lich_su(dat_cho_id, trang_thai, trang_thai_cu, ghi_chu)
    VALUES (
      NEW.id, NEW.trang_thai, OLD.trang_thai,
      CASE
        WHEN NEW.trang_thai = 'cancelled' THEN COALESCE(NULLIF(NEW.ly_do_huy, ''), 'Hủy đặt chỗ')
        WHEN NEW.trang_thai = 'expired' THEN 'Hết hạn giữ chỗ'
        WHEN NEW.trang_thai = 'paid' THEN 'Đã thanh toán'
        WHEN NEW.trang_thai = 'checked_in' THEN 'Đã check-in'
        ELSE 'Cập nhật trạng thái'
      END
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS dat_cho_ghi_lich_su_trang_thai ON dat_cho;
CREATE TRIGGER dat_cho_ghi_lich_su_trang_thai
AFTER INSERT OR UPDATE OF trang_thai ON dat_cho
FOR EACH ROW EXECUTE FUNCTION ghi_lich_su_trang_thai_dat_cho();
