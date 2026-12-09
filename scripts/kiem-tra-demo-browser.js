/* global window, document, Image */
// Script CHI KIEM THU: Chromium headless, CSDL test va Mailpit cuc bo.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const QRCode = require('qrcode');
const { setTimeout: sleep } = require('node:timers/promises');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE);
const fs = require('node:fs');

const dbUrl = new URL(process.env.DATABASE_URL_TEST);
assert.ok(['localhost','127.0.0.1'].includes(dbUrl.hostname));
assert.ok(['/datvexe_test','/datvexe_k07k08_test'].includes(dbUrl.pathname));
assert.ok(['5432','5434'].includes(dbUrl.port));
process.env.NODE_ENV = 'development';
process.env.DATABASE_URL = dbUrl.toString();
process.env.APP_URL = 'http://127.0.0.1:3006';
process.env.SMTP_HOST = '127.0.0.1';
process.env.SMTP_PORT = '1025';
process.env.SMTP_USER = '';
process.env.SMTP_PASS = '';
process.env.SESSION_SECRET ||= crypto.randomBytes(32).toString('hex');
process.env.VE_QR_SECRET ||= crypto.randomBytes(32).toString('hex');
const app = require('../src/app');
const db = require('../src/db');
const base = process.env.APP_URL;
const email = 'demo-browser-' + crypto.randomBytes(5).toString('hex') + '@example.invalid';
const phone = '0900000123';
const maCanXoa = [];
let chuyenDemo;
let browser, server;
const goto = async (page, url) => {
  const r = await page.goto(base + url);
  assert.equal(r.status(), 200);
};
// Poll via Playwright locators from Node; no eval inside the page's strict CSP.
async function waitUntil(check, label, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    if (await check()) return;
    await sleep(100);
  }
  throw new Error('Timeout: ' + label);
}
async function oneMail(subject) {
  for (let i = 0; i < 40; i++) {
    const r = await fetch('http://127.0.0.1:8025/api/v1/messages?limit=100');
    assert.equal(r.status,200);
    const list = (await r.json()).messages.filter(m => m.Subject === subject && m.To.some(x => x.Address === email));
    assert.ok(list.length <= 1);
    if (list.length) {
      const detail = await fetch('http://127.0.0.1:8025/api/v1/message/' + encodeURIComponent(list[0].ID));
      assert.equal(detail.status,200);
      return detail.json();
    }
    await sleep(250);
  }
  throw Error('Mailpit missing expected message');
}
async function login(page, email) {
  await goto(page,'/dang-nhap');
  await page.locator('input[name=email]').fill(email);
  await page.locator('input[name=matKhau]').fill('Matkhau123');
  await page.locator('form[action="/dang-nhap"] button[type=submit]').click();
  await page.waitForURL(u => u.pathname !== '/dang-nhap');
}
async function guestFlow() {
  const { rows } = await db.query(`
    SELECT c.id, don.id AS "donId", tra.id AS "traId" FROM chuyen c
    JOIN chuyen_diem_dung don ON don.chuyen_id=c.id AND don.loai IN ('don','ca_hai')
    JOIN chuyen_diem_dung tra ON tra.chuyen_id=c.id AND tra.loai IN ('tra','ca_hai') AND tra.thu_tu>don.thu_tu
    WHERE c.trang_thai='active' AND c.gio_khoi_hanh>NOW()+INTERVAL '25 hours'
    ORDER BY c.gio_khoi_hanh DESC LIMIT 50`);
  const ctxA = await browser.newContext();
  const ctxB = await browser.newContext();
  try {
    const a = await ctxA.newPage(), b = await ctxB.newPage();
    let trip, ghe;
    for (const c of rows) {
      const r = await a.request.get(base+'/api/chuyen/'+c.id+'/ghe');
      if (!r.ok()) continue;
      const d = await r.json();
      const free = d.ghe.filter(x => x.trangThai==='trong');
      if (free.length>=2) {trip=c;ghe=free.slice(0,2).map(x=>x.maGhe);break;}
    }
    assert.ok(trip);
    const path='/dat-ve/'+trip.id+'/chon-ghe';
    await goto(b,path); await goto(a,path);
    await a.bringToFront();
    const nut = ma => a.locator('button.k04-ghe[data-ma-ghe="'+ma+'"]');
    const waitSeat = (ma, css) => waitUntil(async () =>
      (await nut(ma).getAttribute('class')).split(/\s+/).includes(css), 'seat ' + ma + ' ' + css, 12000);
    // Polling init must complete before selecting.
    await waitUntil(()=>nut(ghe[0]).isEnabled(),'initial free seat');
    await nut(ghe[0]).click(); await nut(ghe[1]).click();
    assert.equal(await a.locator('#k04-so-ghe').innerText(),'2');
    const csrf = await b.locator('meta[name=csrf-token]').getAttribute('content');
    const hold = await b.request.post(base+'/api/dat-ve/giu-ghe',{headers:{'X-CSRF-Token':csrf},data:{chuyenId:trip.id,ghe:[ghe[0]]}});
    assert.equal(hold.status(),201);
    const held = await hold.json();
    maCanXoa.push(held.maDatCho);
    await waitSeat(ghe[0],'btn-warning');
    assert.equal(await nut(ghe[0]).isDisabled(),true);
    assert.equal(await a.locator('#k04-so-ghe').innerText(),'1');
    assert.equal(await a.locator('#k04-danh-sach-ghe').innerText(),ghe[1]);
    assert.ok((await a.locator('#k04-thong-bao').innerText()).includes(ghe[0]));
    // Expiry is simulated only in the isolated test DB (no 10-minute wait).
    await db.query("UPDATE dat_cho SET giu_den=NOW()-INTERVAL '1 second' WHERE ma_dat_cho=$1",[held.maDatCho]);
    await waitSeat(ghe[0],'btn-outline-secondary');
    assert.equal(await nut(ghe[0]).isDisabled(),false);
    assert.equal(await nut(ghe[1]).getAttribute('aria-pressed'),'true');
    console.log('BROWSER K04 PASS: 2 independent sessions, hold/expiry reflected without reload, selection retained');
    await a.locator('#k04-tiep-tuc').click();
    await a.waitForURL(/\/dat-ve\/[A-Z0-9]{8}\/thong-tin$/);
    const ma = new URL(a.url()).pathname.split('/')[2];
    maCanXoa.push(ma);
    await a.locator('#k05-ho-ten').fill('Khach demo browser');
    await a.locator('#k05-sdt').fill(phone);
    await a.locator('#k05-email').fill(email);
    await a.locator('#k05-diem-don').selectOption(String(trip.donId));
    await a.locator('#k05-diem-tra').selectOption(String(trip.traId));
    await a.locator('#k05-tiep-tuc').click();
    await a.waitForURL('**/thanh-toan/'+ma);
    await a.locator('#k06-xac-nhan').click();
    await a.waitForURL('**/ve/'+ma);
    const ticket = await oneMail('Vé điện tử '+ma);
    assert.ok(ticket.HTML.includes(ma));
    const png = [...(ticket.Inline||[]),...(ticket.Attachments||[])].find(x=>x.ContentType==='image/png');
    assert.ok(png);
    const {rows:[d]}=await db.query('SELECT id, tong_tien, trang_thai FROM dat_cho WHERE ma_dat_cho=$1',[ma]);
    assert.equal(d.trang_thai,'paid');
    console.log('BROWSER K05-K07 PASS: real form, simulated payment, SMTP ticket received');
    await goto(b,'/tra-cuu');
    const lookup=b.locator('form[action="/tra-cuu"]');
    await lookup.locator('[name=maDatCho]').fill(ma);
    await lookup.locator('[name=lienHe]').fill(email);
    await lookup.locator('button[type=submit]').click();
    const form=b.locator('form[action="/tra-cuu/yeu-cau-huy"]');
    await form.locator('[name=lienHe]').fill(email);
    await form.locator('[name=lyDo]').fill('Test demo browser');
    await form.locator('button[type=submit]').click();
    const confirm=await oneMail('Xác nhận hủy đặt chỗ '+ma);
    const match=confirm.HTML.match(/#([A-Z0-9]{8})\.([A-Za-z0-9_-]{43})/);
    assert.ok(match);assert.equal(match[1],ma);
    // New browser context: no original booking cookie.
    const ctxC=await browser.newContext();
    try {
      const c=await ctxC.newPage();
      await goto(c,'/tra-cuu/xac-nhan-huy#'+match[1]+'.'+match[2]);
      await waitUntil(async()=>await c.locator('#k08-ma').inputValue()===ma,'confirmation form filled');
      assert.equal(await c.locator('#k08-token').inputValue(),match[2]);
      assert.equal(new URL(c.url()).hash,'');
      assert.equal((await db.query('SELECT trang_thai FROM dat_cho WHERE id=$1',[d.id])).rows[0].trang_thai,'paid');
      await c.locator('form[action="/tra-cuu/xac-nhan-huy"] button[type=submit]').click();
      await c.waitForURL('**/tra-cuu');
      const {rows:[s]}=await db.query('SELECT trang_thai, so_tien_hoan FROM dat_cho WHERE id=$1',[d.id]);
      assert.equal(s.trang_thai,'cancelled');assert.equal(Number(s.so_tien_hoan),Math.round(Number(d.tong_tien)*0.9));
      await goto(b,path);
      await waitUntil(()=>b.locator('button[data-ma-ghe="'+ghe[1]+'"]').isEnabled(),'released seat');
      console.log('BROWSER K08 PASS: fresh session, link fragment filled/removed, refund '+d.tong_tien+' -> '+s.so_tien_hoan+', seat free');
    } finally {await ctxC.close();}
  } finally {await ctxA.close();await ctxB.close();}
}

async function staffFlow() {
  const {rows:[nv]}=await db.query('SELECT id, ben_xe_id FROM nguoi_dung WHERE email=$1',['nhanvien@datvexe.test']);
  const {rows:[c]}=await db.query(`
    INSERT INTO chuyen(tuyen_id,xe_id,gio_khoi_hanh,gio_den_du_kien,gia_ve,trang_thai)
    SELECT t.id,x.id,g.gio,g.gio+interval '1 minute',280000,'active'
    FROM tuyen t CROSS JOIN xe x CROSS JOIN LATERAL(
      SELECT (date_trunc('day',now() AT TIME ZONE 'Asia/Ho_Chi_Minh')+interval '1 minute'*s)
        AT TIME ZONE 'Asia/Ho_Chi_Minh' AS gio FROM generate_series(1439,0,-1) AS s
    ) g WHERE t.ben_di_id=$1 AND t.trang_thai='hoat_dong' AND x.trang_thai='hoat_dong' AND g.gio>now()
    AND NOT EXISTS (SELECT 1 FROM chuyen q WHERE q.xe_id=x.id AND q.trang_thai<>'cancelled'
      AND q.gio_khoi_hanh<g.gio+interval '1 minute' AND q.gio_den_du_kien>g.gio)
    LIMIT 1 RETURNING id`,[nv.ben_xe_id]);
  assert.ok(c,'No same-day future trip for staff test');chuyenDemo=c.id;
  const {rows:[d]}=await db.query(`INSERT INTO dat_cho(ma_dat_cho,chuyen_id,ho_ten,email,tong_tien,trang_thai)
    VALUES('BROWQR01',$1,'Khach camera test','camera@example.invalid',560000,'paid') RETURNING id`,[c.id]);
  const {rows:ves}=await db.query(`INSERT INTO ve(dat_cho_id,chuyen_id,ma_ghe,gia,trang_thai)
    VALUES($1,$2,'A01',280000,'paid'),($1,$2,'A02',280000,'paid') RETURNING id,ma_ghe`,[d.id,c.id]);
  const manual=ves.find(v=>v.ma_ghe==='A01').id;
  const camera=ves.find(v=>v.ma_ghe==='A02').id;
  const raw='DVX1:'+camera;
  const qr=raw+':'+crypto.createHmac('sha256',process.env.VE_QR_SECRET).update(raw).digest('hex');
  const dataUrl=await QRCode.toDataURL(qr,{width:300,margin:4});
  const ctx=await browser.newContext();
  try {
    // Simulated camera: a real QR PNG is rendered into a canvas video stream.
    // Test-only jsQR decoder adapter, NOT a production polyfill or physical camera.
    await ctx.addInitScript({content:fs.readFileSync(process.env.JSQR_BROWSER,'utf8')});
    await ctx.addInitScript(({dataUrl})=>{
      window.__cameraTracks=[];
      Object.defineProperty(navigator.mediaDevices,'getUserMedia',{configurable:true,value:async()=>{
        const canvas=document.createElement('canvas');canvas.width=300;canvas.height=300;
        const img=new Image();img.src=dataUrl;await img.decode();
        const draw=()=>canvas.getContext('2d').drawImage(img,0,0,300,300);
        draw();
        const stream=canvas.captureStream(10);
        window.__cameraTracks=stream.getTracks();
        const timer=setInterval(draw,100);
        window.__cameraTracks.forEach(track=>{
          const stop=track.stop.bind(track);
          track.stop=()=>{clearInterval(timer);stop();document.documentElement.dataset.cameraStopped='true';};
        });
        return stream;
      }});
      window.BarcodeDetector=class {
        async detect(video){
          if(!video.videoWidth)return [];
          const canvas=document.createElement('canvas');canvas.width=video.videoWidth;canvas.height=video.videoHeight;
          const x=canvas.getContext('2d',{willReadFrequently:true});x.drawImage(video,0,0);
          const data=x.getImageData(0,0,canvas.width,canvas.height);
          const qr=window.jsQR(data.data,data.width,data.height);
          return qr?[{rawValue:qr.data}]:[];
        }
      };
    },{dataUrl});
    const page=await ctx.newPage();
    await login(page,'nhanvien@datvexe.test');
    await goto(page,'/nhan-vien');
    const link=page.locator('a[href="/nhan-vien/chuyen/'+c.id+'"]').first();
    await link.click();
    await page.waitForURL('**/nhan-vien/chuyen/'+c.id);
    await page.locator('#o-maVe').fill(String(manual));
    await page.locator('form[action$="/soat-ve"] button[type=submit]').click();
    await waitUntil(async()=>(await page.locator('body').innerText()).includes('1 / 2'),'first check-in');
    assert.equal((await db.query('SELECT trang_thai FROM dat_cho WHERE id=$1',[d.id])).rows[0].trang_thai,'paid');
    await page.locator('#bat-camera').click();
    await waitUntil(async()=>await page.locator('#o-maVe').inputValue()===qr,'camera QR decoded');
    assert.equal(await page.locator('#camera-qr').isHidden(),true);
    assert.equal(await page.locator('html').getAttribute('data-camera-stopped'),'true');
    // Scan only fills input; it must not check in until submit.
    assert.equal((await db.query('SELECT trang_thai FROM ve WHERE id=$1',[camera])).rows[0].trang_thai,'paid');
    await page.locator('form[action$="/soat-ve"] button[type=submit]').click();
    await waitUntil(async()=>(await page.locator('body').innerText()).includes('2 / 2'),'second check-in');
    assert.equal((await db.query('SELECT trang_thai FROM dat_cho WHERE id=$1',[d.id])).rows[0].trang_thai,'checked_in');
    const {rows:checked}=await db.query('SELECT checkin_boi,checkin_luc FROM ve WHERE dat_cho_id=$1',[d.id]);
    assert.ok(checked.every(v=>v.checkin_boi===nv.id&&v.checkin_luc));
    console.log('BROWSER N01/N02 PASS: staff list, numeric ticket, QR PNG decoded via simulated camera/jsQR, stream stopped, explicit submit');
  } finally {await ctx.close();}
  // Browser without BarcodeDetector must still offer manual input.
  const fallback=await browser.newContext();
  try{
    await fallback.addInitScript(()=>{window.BarcodeDetector=undefined;});
    const page=await fallback.newPage();await login(page,'nhanvien@datvexe.test');
    await goto(page,'/nhan-vien/chuyen/'+c.id);
    assert.equal(await page.locator('#bat-camera').isHidden(),true);
    assert.equal(await page.locator('#o-maVe').isVisible(),true);
    console.log('BROWSER N02 FALLBACK PASS: manual input when camera API unavailable');
  }finally{await fallback.close();}
}

async function main(){
  assert.equal((await db.query('SELECT current_database() AS n')).rows[0].n,dbUrl.pathname.slice(1));
  await new Promise((resolve,reject)=>{server=app.listen(3006,'127.0.0.1',err=>err?reject(err):resolve());});
  browser=await chromium.launch({headless:true});
  await guestFlow();
  await staffFlow();
  console.log('DEMO BROWSER E2E PASS');
}
main().catch(err=>{console.error('DEMO BROWSER E2E FAIL:',err.message);process.exitCode=1;}).finally(async()=>{
  await browser?.close();
  if(server)await new Promise(resolve=>server.close(resolve));
  await db.giaoDich(async client=>{
    if(maCanXoa.length){
      await client.query('DELETE FROM thanh_toan WHERE dat_cho_id IN (SELECT id FROM dat_cho WHERE ma_dat_cho=ANY($1::text[]))',[maCanXoa]);
      await client.query('DELETE FROM ve WHERE dat_cho_id IN (SELECT id FROM dat_cho WHERE ma_dat_cho=ANY($1::text[]))',[maCanXoa]);
      await client.query('DELETE FROM dat_cho WHERE ma_dat_cho=ANY($1::text[])',[maCanXoa]);
    }
    if(chuyenDemo){
      await client.query('DELETE FROM ve WHERE chuyen_id=$1',[chuyenDemo]);
      await client.query('DELETE FROM dat_cho WHERE chuyen_id=$1',[chuyenDemo]);
      await client.query('DELETE FROM chuyen WHERE id=$1',[chuyenDemo]);
    }
  });
  await db.pool.end();
  process.exit(process.exitCode||0);
});
