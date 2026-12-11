-- K08: lưu hash mã xác nhận hủy, không lưu mã gốc.
ALTER TABLE dat_cho
  ADD COLUMN ma_huy_vang_lai_bam char(64),
  ADD COLUMN ma_huy_vang_lai_het_han timestamptz,
  ADD COLUMN ma_huy_vang_lai_ly_do text,
  ADD CONSTRAINT dat_cho_ma_huy_vang_lai_check CHECK (
    (ma_huy_vang_lai_bam IS NULL AND ma_huy_vang_lai_het_han IS NULL AND ma_huy_vang_lai_ly_do IS NULL)
    OR (ma_huy_vang_lai_bam IS NOT NULL AND ma_huy_vang_lai_bam ~ '^[0-9a-f]{64}$'
        AND ma_huy_vang_lai_het_han IS NOT NULL AND ma_huy_vang_lai_ly_do IS NOT NULL
        AND length(ma_huy_vang_lai_ly_do) BETWEEN 1 AND 500)
  );
