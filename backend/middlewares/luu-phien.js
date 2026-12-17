// Lưu xong phiên rồi mới chuyển trang (res.redirect).
//
// Vì sao cần: express-session gửi header 302 cho trình duyệt TRƯỚC khi ghi xong phiên vào PostgreSQL.
// Trình duyệt chuyển trang ngay, yêu cầu kế tiếp đọc phiên cũ, nên:
//   - thông báo flash (req.thongBao) không hiện;
//   - đăng nhập xong chuyển sang /quan-tri lại bị coi là chưa đăng nhập.
// Test bằng supertest gửi tuần tự nên không thấy lỗi này, chỉ trình duyệt thật mới gặp.
//
// Phiên rỗng (khách chưa làm gì) thì chuyển trang luôn, không tạo phiên thừa trong CSDL.

module.exports = function luuPhienTruocKhiChuyenTrang(req, res, next) {
  const redirectGoc = res.redirect.bind(res);
  res.redirect = (...thamSo) => {
    const coDuLieu = req.session && Object.keys(req.session).some((khoa) => khoa !== 'cookie');
    if (!coDuLieu) return redirectGoc(...thamSo);
    req.session.save((loi) => {
      if (loi) return next(loi);
      return redirectGoc(...thamSo);
    });
  };
  next();
};
