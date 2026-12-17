// Lọc HTML do quản trị viên soạn (tin tức Q08, chính sách Q10) trước khi lưu (QT18).
// Chỉ giữ đoạn văn, đậm, nghiêng, tiêu đề, danh sách, trích dẫn, liên kết; mọi thẻ và thuộc tính khác bị bỏ.
const sanitizeHtml = require('sanitize-html');

const THE_CHO_PHEP = [
  ...['p', 'br', 'strong', 'em', 'u', 'h2', 'h3'],
  ...['ul', 'ol', 'li', 'blockquote', 'a'],
];

const laLienKetNgoai = (href) => /^https?:\/\//i.test(href ?? '');

function locHtml(html) {
  return sanitizeHtml(String(html ?? ''), {
    allowedTags: THE_CHO_PHEP,
    allowedAttributes: { a: ['href', 'target', 'rel'] },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowProtocolRelative: false,
    transformTags: {
      b: 'strong',
      i: 'em',
      h1: 'h2',
      div: 'p', // trình duyệt có thể tạo <div> khi xuống dòng trong khung soạn
      // Liên kết ra ngoài mở tab mới và không để trang kia điều khiển lại tab này
      a: (tagName, { href }) => ({
        tagName,
        attribs: {
          ...(href && { href }),
          ...(laLienKetNgoai(href) && { target: '_blank', rel: 'noopener noreferrer' }),
        },
      }),
    },
  }).trim();
}

/** Chỉ lấy chữ, để biết nội dung có trống không ("<p><br></p>" là trống) */
const chuTrongHtml = (html) =>
  sanitizeHtml(String(html ?? ''), { allowedTags: [], allowedAttributes: {} })
    .replace(/&nbsp;/g, ' ')
    .trim();

/** Middleware đặt trước kiemTraForm: lọc một ô HTML của form, nên dữ liệu vẽ lại khi có lỗi cũng đã sạch */
const locO = (ten) => (req, res, next) => {
  if (req.body) req.body[ten] = locHtml(req.body[ten]);
  next();
};

module.exports = { locHtml, chuTrongHtml, locO };
