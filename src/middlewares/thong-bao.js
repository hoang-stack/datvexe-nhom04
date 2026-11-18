// Thông báo flash: hiện một lần ở trang kế tiếp sau mỗi thao tác (thêm, sửa, xóa...).
//
//   req.thongBao('thanh-cong', 'Đã thêm bến xe Miền Đông');
//   res.redirect('/quan-tri/ben-xe');
//
// Loại: 'thanh-cong' | 'loi' | 'canh-bao' | 'thong-tin'. Layout tự hiện qua partial thong-bao.

const LOP_BOOTSTRAP = {
  'thanh-cong': 'success',
  loi: 'danger',
  'canh-bao': 'warning',
  'thong-tin': 'info',
};

function thongBao(req, res, next) {
  req.thongBao = (loai, noiDung) => {
    if (!req.session) return;
    req.session.thongBao ??= [];
    req.session.thongBao.push({ loai: LOP_BOOTSTRAP[loai] ?? 'info', noiDung });
  };

  // Chỉ lấy ra (và xóa) khi tải một trang HTML, để yêu cầu AJAX chạy ngầm không "ăn" mất thông báo
  const laTrangHtml = req.method === 'GET' && !req.xhr && req.accepts(['html', 'json']) === 'html';
  res.locals.thongBao = [];
  if (laTrangHtml && req.session?.thongBao) {
    res.locals.thongBao = req.session.thongBao;
    delete req.session.thongBao;
  }
  next();
}

module.exports = thongBao;
