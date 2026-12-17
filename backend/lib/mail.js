// Gửi email dùng chung cho cả nhóm (xác thực tài khoản, vé điện tử, báo hủy chuyến, liên hệ).
// Khi chạy Docker, mọi email đi vào hộp thư giả Mailpit: mở http://localhost:8025 để xem.
// Khi chạy test, email không gửi đi mà lưu vào mảng `thuDaGui` để test kiểm tra.

const path = require('node:path');
const nodemailer = require('nodemailer');
const cauHinh = require('../cau-hinh');

const transporter = cauHinh.laTest
  ? nodemailer.createTransport({ jsonTransport: true })
  : nodemailer.createTransport({
      host: cauHinh.mail.host,
      port: cauHinh.mail.port,
      secure: cauHinh.mail.port === 465,
      auth: cauHinh.mail.user ? { user: cauHinh.mail.user, pass: cauHinh.mail.pass } : undefined,
    });

const thuDaGui = [];

/**
 * guiMail({ den: 'khach@vd.com', tieuDe: 'Vé điện tử ABCD1234', html: '<p>...</p>' })
 * Lỗi gửi mail sẽ ném ra; nơi gọi tự quyết định có chặn thao tác chính hay chỉ ghi log.
 */
async function guiMail({ den, tieuDe, html, text, attachments }) {
  const thu = { from: cauHinh.mail.tu, to: den, subject: tieuDe, html, text };
  if (attachments?.length) thu.attachments = attachments;
  const ketQua = await transporter.sendMail(thu);
  if (cauHinh.laTest) thuDaGui.push(thu);
  return ketQua;
}

/**
 * Gửi email có nội dung vẽ từ một file .hbs trong module (dùng layout email chung).
 *   await guiMailTheoMau({
 *     den: datCho.email,
 *     tieuDe: `Vé điện tử ${datCho.maDatCho}`,
 *     mau: 'dat-ve/views/email-ve',          // = backend/modules/dat-ve/views/email-ve.hbs
 *     duLieu: { datCho, linkVe: `${cauHinh.urlTrang}/ve/${datCho.maDatCho}` },
 *   });
 */
async function guiMailTheoMau({ den, tieuDe, mau, duLieu = {}, attachments }) {
  const { hbs } = require('../giao-dien'); // nạp muộn để tránh vòng lặp require
  const duongDan = path.isAbsolute(mau) ? mau : path.join(__dirname, '..', 'modules', mau);
  const html = await hbs.renderView(`${duongDan}.hbs`, {
    ...duLieu,
    tieuDe,
    tenUngDung: cauHinh.tenUngDung,
    layout: 'email',
  });
  return guiMail({ den, tieuDe, html, attachments });
}

module.exports = { guiMail, guiMailTheoMau, thuDaGui };
