// Chép HUONG-DAN-AI.md sang file hướng dẫn của Copilot và Cursor, để mọi công cụ AI đọc cùng một nội dung.
//   npm run ai:dong-bo              chép
//   npm run ai:dong-bo -- --kiem-tra   chỉ kiểm tra đã đồng bộ chưa (lệch thì báo lỗi)

const fs = require('node:fs');
const path = require('node:path');

const goc = path.join(__dirname, '..');
const noiDung = fs.readFileSync(path.join(goc, 'HUONG-DAN-AI.md'), 'utf8');
const canhBao =
  '<!-- File này chép tự động từ HUONG-DAN-AI.md (npm run ai:dong-bo). Sửa ở HUONG-DAN-AI.md. -->\n\n';

const dich = {
  '.github/copilot-instructions.md': canhBao + noiDung,
  '.cursor/rules/huong-dan-ai.mdc': `---\ndescription: Hướng dẫn chung của dự án đặt vé xe khách (nhóm 04)\nalwaysApply: true\n---\n\n${canhBao}${noiDung}`,
};

const chiKiemTra = process.argv.includes('--kiem-tra');
let lech = false;
for (const [file, moi] of Object.entries(dich)) {
  const duongDan = path.join(goc, file);
  const cu = fs.existsSync(duongDan) ? fs.readFileSync(duongDan, 'utf8') : null;
  if (cu === moi) continue;
  if (chiKiemTra) {
    console.error(`${file} chưa đồng bộ với HUONG-DAN-AI.md, chạy: npm run ai:dong-bo`);
    lech = true;
  } else {
    fs.mkdirSync(path.dirname(duongDan), { recursive: true });
    fs.writeFileSync(duongDan, moi);
    console.log(`Đã cập nhật ${file}`);
  }
}
if (lech) process.exit(1);
