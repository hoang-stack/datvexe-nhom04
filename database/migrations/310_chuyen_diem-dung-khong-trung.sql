ALTER TABLE chuyen_diem_dung
  ADD CONSTRAINT chuyen_diem_dung_diem_key UNIQUE (chuyen_id, diem_id);
