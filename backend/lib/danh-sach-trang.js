// Danh sách đầy đủ các trang theo file "2_Phan-cong-chi-tiet" (mã trang, đường dẫn, người làm).
// Dùng cho: trang "chưa làm", trang /so-do-trang và test kiểm tra mọi trang đều mở được.
// Thêm hoặc đổi đường dẫn trang thì sửa ở đây và báo group.

const TRANG = [
  // Khách (Bootstrap, layout khách)
  { ma: 'K01', ten: 'Trang chủ', duongDan: '/', nguoi: 'Trúc Đào', module: 'chuyen' },
  {
    ma: 'K02',
    ten: 'Kết quả tìm chuyến',
    duongDan: '/tim-chuyen',
    nguoi: 'Trúc Đào',
    module: 'chuyen',
  },
  {
    ma: 'K03',
    ten: 'Chi tiết chuyến',
    duongDan: '/chuyen/:id',
    nguoi: 'Trúc Đào',
    module: 'chuyen',
  },
  {
    ma: 'K04',
    ten: 'Chọn ghế',
    duongDan: '/dat-ve/:chuyenId/chon-ghe',
    nguoi: 'Thịnh',
    module: 'dat-ve',
  },
  {
    ma: 'K05',
    ten: 'Điểm đón/trả và thông tin hành khách',
    duongDan: '/dat-ve/:maDatCho/thong-tin',
    nguoi: 'Thịnh',
    module: 'dat-ve',
  },
  {
    ma: 'K06',
    ten: 'Cổng thanh toán giả lập',
    duongDan: '/thanh-toan/:maDatCho',
    nguoi: 'Thịnh',
    module: 'dat-ve',
  },
  { ma: 'K07', ten: 'Vé điện tử', duongDan: '/ve/:maDatCho', nguoi: 'Thịnh', module: 'dat-ve' },
  { ma: 'K08', ten: 'Tra cứu và hủy vé', duongDan: '/tra-cuu', nguoi: 'Thịnh', module: 'dat-ve' },
  { ma: 'K09', ten: 'Tin tức', duongDan: '/tin-tuc', nguoi: 'Phúc', module: 'noi-dung' },
  {
    ma: 'K09',
    ten: 'Chi tiết tin tức',
    duongDan: '/tin-tuc/:slug',
    nguoi: 'Phúc',
    module: 'noi-dung',
  },
  { ma: 'K10', ten: 'Khuyến mãi', duongDan: '/khuyen-mai', nguoi: 'Phúc', module: 'noi-dung' },

  // Tài khoản (Bootstrap, layout khách)
  { ma: 'T01', ten: 'Đăng ký', duongDan: '/dang-ky', nguoi: 'Hoàng', module: 'tai-khoan' },
  {
    ma: 'T02',
    ten: 'Xác thực email',
    duongDan: '/xac-thuc/:token',
    nguoi: 'Hoàng',
    module: 'tai-khoan',
  },
  { ma: 'T03', ten: 'Đăng nhập', duongDan: '/dang-nhap', nguoi: 'Hoàng', module: 'tai-khoan' },
  {
    ma: 'T04',
    ten: 'Quên mật khẩu',
    duongDan: '/quen-mat-khau',
    nguoi: 'Hoàng',
    module: 'tai-khoan',
  },
  {
    ma: 'T04',
    ten: 'Đặt lại mật khẩu',
    duongDan: '/dat-lai-mat-khau/:token',
    nguoi: 'Hoàng',
    module: 'tai-khoan',
  },
  {
    ma: 'T05',
    ten: 'Hồ sơ, đổi mật khẩu',
    duongDan: '/tai-khoan',
    nguoi: 'Hoàng',
    module: 'tai-khoan',
    vaiTro: 'dang_nhap',
  },
  {
    ma: 'T06',
    ten: 'Lịch sử đặt vé',
    duongDan: '/tai-khoan/ve-cua-toi',
    nguoi: 'Hoàng',
    module: 'tai-khoan',
    vaiTro: 'dang_nhap',
  },

  // Quản trị (Bootstrap, layout quản trị, chỉ quan_tri)
  {
    ma: 'Q01',
    ten: 'Tổng quan',
    duongDan: '/quan-tri',
    nguoi: 'Trúc Đào',
    module: 'bao-cao',
    vaiTro: 'quan_tri',
  },
  {
    ma: 'Q02',
    ten: 'Bến xe và điểm đón/trả',
    duongDan: '/quan-tri/ben-xe',
    nguoi: 'Phúc',
    module: 'danh-muc',
    vaiTro: 'quan_tri',
  },
  {
    ma: 'Q03',
    ten: 'Tuyến và điểm dừng',
    duongDan: '/quan-tri/tuyen',
    nguoi: 'Phúc',
    module: 'danh-muc',
    vaiTro: 'quan_tri',
  },
  {
    ma: 'Q04',
    ten: 'Sơ đồ ghế',
    duongDan: '/quan-tri/so-do-ghe',
    nguoi: 'Phúc',
    module: 'danh-muc',
    vaiTro: 'quan_tri',
  },
  {
    ma: 'Q05',
    ten: 'Xe',
    duongDan: '/quan-tri/xe',
    nguoi: 'Phúc',
    module: 'danh-muc',
    vaiTro: 'quan_tri',
  },
  {
    ma: 'Q06',
    ten: 'Chuyến và lập lịch',
    duongDan: '/quan-tri/chuyen',
    nguoi: 'Trúc Đào',
    module: 'chuyen',
    vaiTro: 'quan_tri',
  },
  {
    ma: 'Q07',
    ten: 'Đặt chỗ',
    duongDan: '/quan-tri/dat-cho',
    nguoi: 'Trúc Đào',
    module: 'bao-cao',
    vaiTro: 'quan_tri',
  },
  {
    ma: 'Q08',
    ten: 'Tin tức',
    duongDan: '/quan-tri/tin-tuc',
    nguoi: 'Phúc',
    module: 'noi-dung',
    vaiTro: 'quan_tri',
  },
  {
    ma: 'Q09',
    ten: 'Khuyến mãi',
    duongDan: '/quan-tri/khuyen-mai',
    nguoi: 'Phúc',
    module: 'noi-dung',
    vaiTro: 'quan_tri',
  },
  {
    ma: 'Q10',
    ten: 'FAQ và chính sách',
    duongDan: '/quan-tri/noi-dung',
    nguoi: 'Phúc',
    module: 'noi-dung',
    vaiTro: 'quan_tri',
  },
  {
    ma: 'Q11',
    ten: 'Người dùng',
    duongDan: '/quan-tri/nguoi-dung',
    nguoi: 'Hoàng',
    module: 'tai-khoan',
    vaiTro: 'quan_tri',
  },
  {
    ma: 'Q12',
    ten: 'Báo cáo',
    duongDan: '/quan-tri/bao-cao',
    nguoi: 'Trúc Đào',
    module: 'bao-cao',
    vaiTro: 'quan_tri',
  },

  // Nhân viên soát vé (layout quản trị, nhan_vien hoặc quan_tri)
  {
    ma: 'N01',
    ten: 'Chuyến hôm nay của bến',
    duongDan: '/nhan-vien',
    nguoi: 'Thịnh',
    module: 'soat-ve',
    vaiTro: 'nhan_vien',
  },
  {
    ma: 'N02',
    ten: 'Danh sách hành khách và soát vé',
    duongDan: '/nhan-vien/chuyen/:id',
    nguoi: 'Thịnh',
    module: 'soat-ve',
    vaiTro: 'nhan_vien',
  },

  // Trang tĩnh (Tailwind, layout tĩnh)
  {
    ma: 'S01',
    ten: 'Giới thiệu',
    duongDan: '/gioi-thieu',
    nguoi: 'Phúc',
    module: 'noi-dung',
    layout: 'tinh',
  },
  {
    ma: 'S02',
    ten: 'Chính sách',
    duongDan: '/chinh-sach/:slug',
    nguoi: 'Phúc',
    module: 'noi-dung',
    layout: 'tinh',
  },
  {
    ma: 'S03',
    ten: 'Câu hỏi thường gặp',
    duongDan: '/hoi-dap',
    nguoi: 'Phúc',
    module: 'noi-dung',
    layout: 'tinh',
  },
  {
    ma: 'S04',
    ten: 'Liên hệ',
    duongDan: '/lien-he',
    nguoi: 'Phúc',
    module: 'noi-dung',
    layout: 'tinh',
  },
];

// Giá trị mẫu cho tham số đường dẫn, để mở thử trang (sơ đồ trang, test)
const THAM_SO_MAU = {
  id: '1',
  chuyenId: '1',
  maDatCho: 'AB12CD34',
  slug: 'huy-ve',
  token: 'ma-mau',
};

for (const trang of TRANG) {
  trang.layout ??=
    trang.vaiTro === 'quan_tri' || trang.vaiTro === 'nhan_vien' ? 'quan-tri' : 'khach';
  trang.lienKet = trang.duongDan.replace(/:(\w+)/g, (_, ten) => THAM_SO_MAU[ten] ?? '1');
}

/** Tìm trang theo mã và đường dẫn (K09, T04 có 2 đường dẫn) */
function timTrang(ma, duongDan) {
  return TRANG.find((t) => t.ma === ma && (!duongDan || t.duongDan === duongDan));
}

module.exports = { TRANG, timTrang };
