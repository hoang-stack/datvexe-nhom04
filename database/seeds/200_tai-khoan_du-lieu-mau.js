// DỮ LIỆU GIẢ để demo (module tai-khoan, Hoàng): 4 tài khoản mẫu, mỗi vai trò một tài khoản,
// thêm một khách hàng chưa xác thực email để demo trường hợp đăng nhập khi chưa xác thực.
// Email đuôi .test (tên miền dành riêng cho thử nghiệm, không có thật). Mật khẩu ghi trong README.
//
// Viết bằng JS (không phải SQL) để băm mật khẩu bằng bcrypt ngay lúc chạy, không chép sẵn bản băm.
// Quản trị viên phải được thêm ĐẦU TIÊN để có id = 1 (test của danh-muc tạo phiên với id 1).

const bcrypt = require('bcryptjs');

const MAT_KHAU_MAU = 'Matkhau123';

module.exports = async (client) => {
  // Bến của nhân viên: lấy từ dữ liệu mẫu của Phúc (seed 100 chạy trước seed 200)
  const { rows } = await client.query('SELECT id FROM ben_xe WHERE ten = $1', [
    'Bến xe Miền Đông mới',
  ]);
  if (!rows[0]) throw new Error('Thiếu bến "Bến xe Miền Đông mới" (seed 100 của danh-muc)');
  const benMienDong = rows[0].id;

  const matKhauBam = await bcrypt.hash(MAT_KHAU_MAU, 10);
  const taiKhoan = [
    ['Quản trị viên (dữ liệu giả)', 'quantri@datvexe.test', '0900000001', 'quan_tri', null, true],
    [
      'Nhân viên Miền Đông (dữ liệu giả)',
      'nhanvien@datvexe.test',
      '0900000002',
      'nhan_vien',
      benMienDong,
      true,
    ],
    ['Khách hàng (dữ liệu giả)', 'khach@datvexe.test', '0900000003', 'khach_hang', null, true],
    [
      'Khách chưa xác thực (dữ liệu giả)',
      'chuaxacthuc@datvexe.test',
      '0900000004',
      'khach_hang',
      null,
      false,
    ],
  ];

  for (const [hoTen, email, soDienThoai, vaiTro, benXeId, daXacThuc] of taiKhoan) {
    await client.query(
      `INSERT INTO nguoi_dung (ho_ten, email, so_dien_thoai, mat_khau_bam, vai_tro, ben_xe_id, da_xac_thuc_email)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [hoTen, email, soDienThoai, matKhauBam, vaiTro, benXeId, daXacThuc],
    );
  }
};
