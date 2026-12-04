-- Dùng để thu hồi phiên cũ ngay cả khi yêu cầu đang chạy lưu lại phiên sau lúc đổi mật khẩu.
ALTER TABLE nguoi_dung ADD COLUMN phien_ban_mat_khau integer NOT NULL DEFAULT 0;
