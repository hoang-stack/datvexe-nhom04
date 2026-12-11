-- Module danh-muc (Phúc), môn Cơ sở dữ liệu: xử lý dị thường cập nhật của diem_don_tra.tinh_thanh.
--
-- diem_don_tra.tinh_thanh phụ thuộc bắc cầu qua ben_xe_id (id → ben_xe_id → ben_xe.tinh_thanh) với các
-- điểm thuộc một bến. Cột này được giữ vì điểm dọc đường (ben_xe_id NULL) vẫn cần tỉnh, và ràng buộc
-- diem_don_tra_ten_tinh_key cần tỉnh nằm trên cùng bảng. Trước đây sửa tỉnh của bến thì tỉnh của các
-- điểm thuộc bến không đổi theo, dữ liệu sẽ lệch. Trigger dưới đây đồng bộ trong cùng giao dịch.

-- Bước 1: CSDL web cũ có thể đã lệch (sửa tỉnh của bến trước khi có trigger). Đồng bộ một lần
-- các điểm thuộc bến đang khác tỉnh với bến. Trùng tên điểm trong tỉnh mới thì ràng buộc
-- diem_don_tra_ten_tinh_key báo lỗi và cả migration hủy, không để dữ liệu nửa vời.
UPDATE diem_don_tra d
SET tinh_thanh = b.tinh_thanh
FROM ben_xe b
WHERE d.ben_xe_id = b.id
  AND d.tinh_thanh IS DISTINCT FROM b.tinh_thanh;

-- Bước 2: từ nay mỗi lần đổi tỉnh của bến, trigger cập nhật luôn các điểm thuộc bến.
CREATE FUNCTION dong_bo_tinh_diem_cua_ben() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE diem_don_tra SET tinh_thanh = NEW.tinh_thanh WHERE ben_xe_id = NEW.id;
  RETURN NEW;
END $$;

CREATE TRIGGER ben_xe_dong_bo_tinh_diem
  AFTER UPDATE OF tinh_thanh ON ben_xe
  FOR EACH ROW
  WHEN (OLD.tinh_thanh IS DISTINCT FROM NEW.tinh_thanh)
  EXECUTE FUNCTION dong_bo_tinh_diem_cua_ben();
