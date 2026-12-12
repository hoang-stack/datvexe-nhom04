const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const { db, api, taoPhien, dangNhap } = require('./tro-giup');
const GOC = '/api/v1/dat-cho';
const email = 'dbp-dat-cho-test@example.invalid';
const maCanXoa = new Set();

after(async () => {
  if (maCanXoa.size) await db.giaoDich(async client => {
    const ma = [...maCanXoa];
    await client.query('DELETE FROM thanh_toan WHERE dat_cho_id IN (SELECT id FROM dat_cho WHERE ma_dat_cho=ANY($1::text[]))',[ma]);
    await client.query('DELETE FROM ve WHERE dat_cho_id IN (SELECT id FROM dat_cho WHERE ma_dat_cho=ANY($1::text[]))',[ma]);
    await client.query('DELETE FROM dat_cho WHERE ma_dat_cho=ANY($1::text[])',[ma]);
  });
  await db.pool.end();
});

async function fixture() {
  const { rows } = await db.query(
    `SELECT c.id, a.id AS "diemDonId", b.id AS "diemTraId"
     FROM chuyen c JOIN chuyen_diem_dung a ON a.chuyen_id=c.id AND a.loai IN ('don','ca_hai')
     JOIN chuyen_diem_dung b ON b.chuyen_id=c.id AND b.loai IN ('tra','ca_hai') AND b.thu_tu>a.thu_tu
     WHERE c.trang_thai='active' AND c.gio_khoi_hanh>NOW()+INTERVAL '25 hours'
     ORDER BY c.gio_khoi_hanh DESC LIMIT 100`,
  );
  for (const c of rows) {
    const r = await api.get('/api/chuyen/'+c.id+'/ghe');
    const ghe = r.body.ghe?.find(g => g.trangThai==='trong');
    if (r.status===200 && ghe) return {
      chuyenId:c.id, ghe:[ghe.maGhe], diemDonId:c.diemDonId, diemTraId:c.diemTraId,
      hoTen:'Khach DBP test', soDienThoai:'0900000440', email,
    };
  }
  throw Error('Khong co chuyen/ghe mau phu hop');
}

const doc = (a, ma) => a.get(GOC+'/'+ma);
async function tao(a, body) {
  const r = await a.post(GOC).send(body);
  if (r.body.duLieu?.maDatCho) maCanXoa.add(r.body.duLieu.maDatCho);
  return r;
}
const lienHe = ({hoTen,soDienThoai,email,diemDonId,diemTraId}) => ({hoTen,soDienThoai,email,diemDonId,diemTraId});
function loi(r, status, ma) {
  assert.equal(r.status,status,JSON.stringify(r.body));
  assert.equal(r.body.loi.ma,ma);
  assert.equal(typeof r.body.loi.thongBao,'string');
}

test('DBP DC01/DC02: danh sach, loc, phan trang va du lieu sai', async () => {
  const a=await dangNhap('quan_tri');
  const r=await a.get(GOC+'?ma=DEMO4001&trang=999&moiTrang=1');
  assert.equal(r.status,200);
  assert.equal(r.body.duLieu.length,1);
  assert.equal(r.body.duLieu[0].maDatCho,'DEMO4001');
  assert.deepEqual(r.body.phanTrang,{trang:1,moiTrang:1,tong:1,tongTrang:1});
  const q = await a.get(GOC).query({ q: 'DEMO4001', sapXep: 'cu-nhat' }).expect(200);
  assert.deepEqual(q.body.duLieu, r.body.duLieu);
  const cu = await a.get(GOC).query({ moiTrang: 1, sapXep: 'cu-nhat' }).expect(200);
  const moi = await a.get(GOC).query({ moiTrang: 1 }).expect(200);
  const { rows: [thuTu] } = await db.query(`
    SELECT
      (SELECT ma_dat_cho FROM dat_cho ORDER BY tao_luc, id LIMIT 1) AS cu,
      (SELECT ma_dat_cho FROM dat_cho ORDER BY tao_luc DESC, id DESC LIMIT 1) AS moi
  `);
  assert.notEqual(thuTu.cu, thuTu.moi);
  assert.equal(cu.body.duLieu[0].maDatCho, thuTu.cu);
  assert.equal(moi.body.duLieu[0].maDatCho, thuTu.moi);
  const def=await a.get(GOC);assert.equal(def.status,200);assert.equal(def.body.phanTrang.moiTrang,20);
  for (const q of ['trang=abc','moiTrang=101','chuyenId=2147483648','ngay=0000-01-01','ngay=2026-02-30','trangThai=bad','sapXep=bad']) {
    loi(await a.get(GOC+'?'+q),400,'DU_LIEU_KHONG_HOP_LE');
  }
});

test('DBP DC03/DC04: chi tiet, hai ham SQL, khong lo token va 404', async () => {
  const a=await dangNhap('quan_tri');
  const r=await doc(a,'DEMO4001');
  assert.equal(r.status,200);
  const d=r.body.duLieu;
  assert.equal(d.maDatCho,'DEMO4001');
  assert.equal(d.tongTien,d.tongTienVe);
  assert.ok(d.ghe.length>0);
  assert.ok(d.thanhToan.length>0);
  assert.ok(Array.isArray(d.lichSu));
  assert.equal(Object.keys(d).some(k=>/bam|token|maHuy/i.test(k)),false);
  loi(await doc(a,'ZZZZZZZZ'),404,'KHONG_TIM_THAY_DAT_CHO');
  loi(await doc(a,'bad'),400,'DU_LIEU_KHONG_HOP_LE');
});

test('DBP DC05/DC06: tao don nguyen tu, gia tu CSDL, ghe trung va trigger rollback', async () => {
  const a=await dangNhap('quan_tri'), b=await dangNhap('quan_tri');
  const f=await fixture();
  const before=await db.query('SELECT COUNT(*) AS n FROM dat_cho WHERE email=$1',[email]);
  const sai=await tao(a,{...f,diemTraId:f.diemDonId});
  loi(sai,400,'DIEM_DUNG_KHONG_HOP_LE');
  assert.equal((await db.query('SELECT COUNT(*) AS n FROM dat_cho WHERE email=$1',[email])).rows[0].n,before.rows[0].n);
  const status=await a.get('/api/chuyen/'+f.chuyenId+'/ghe');
  assert.equal(status.body.ghe.find(g=>g.maGhe===f.ghe[0]).trangThai,'trong');
  loi(await tao(a,{...f,tongTien:1}),400,'DU_LIEU_KHONG_HOP_LE');
  const rs=await Promise.all([tao(a,f),tao(b,f)]);
  assert.deepEqual(rs.map(r=>r.status).sort(),[201,409]);
  const ok=rs.find(r=>r.status===201), d=ok.body.duLieu;
  assert.equal(ok.headers.location,GOC+'/'+d.maDatCho);
  assert.equal(d.trangThai,'pending');assert.equal(d.nguoiDungId,null);
  assert.equal(d.tongTien,d.tongTienVe);assert.equal(d.tongTien,status.body.giaVe);
  assert.equal(d.ghe[0].maGhe,f.ghe[0]);assert.equal(d.ghe[0].trangThai,'pending');
  assert.equal(d.lichSu.length,1);assert.equal(d.lichSu[0].trangThai,'pending');
  loi(rs.find(r=>r.status===409),409,'GHE_DA_DUOC_GIU');
});

test('DBP DC07/DC08: sua lien he/diem dung, giu gia/ve/han, chan sua sai', async () => {
  const a=await dangNhap('quan_tri'), f=await fixture();
  const r=await tao(a,f);assert.equal(r.status,201);const d=r.body.duLieu;
  const url=GOC+'/'+d.maDatCho, body={...lienHe(f),hoTen:'Khach DBP da sua'};
  loi(await a.put(url).send({...body,diemTraId:f.diemDonId}),400,'DIEM_DUNG_KHONG_HOP_LE');
  loi(await a.put(url).send({...body,soDienThoai:'abc'}),400,'DU_LIEU_KHONG_HOP_LE');
  loi(await a.put(url).send({...body,ghe:['A99']}),400,'DU_LIEU_KHONG_HOP_LE');
  assert.equal((await doc(a,d.maDatCho)).body.duLieu.hoTen,d.hoTen);
  const s=await a.put(url).send(body);assert.equal(s.status,200);
  assert.equal(s.body.duLieu.hoTen,body.hoTen);
  for(const k of ['ghe','giuDen','tongTien','chuyenId','lichSu'])assert.deepEqual(s.body.duLieu[k],d[k]);
  await db.query("UPDATE dat_cho SET giu_den=NOW()-INTERVAL '1 second' WHERE id=$1",[d.id]);
  loi(await a.put(url).send(body),409,'DAT_CHO_KHONG_THE_SUA');
});

test('DBP DC09/DC10: huy pending, ghi lich su, giai phong ghe, chan huy trung', async () => {
  const a=await dangNhap('quan_tri'), f=await fixture();
  const r=await tao(a,f);assert.equal(r.status,201);const d=r.body.duLieu;
  const url=GOC+'/'+d.maDatCho+'/huy';
  loi(await a.post(url).send({lyDo:''}),400,'DU_LIEU_KHONG_HOP_LE');
  const rs=await Promise.all([a.post(url).send({lyDo:'DBP test'}),a.post(url).send({lyDo:'DBP test'})]);
  assert.deepEqual(rs.map(x=>x.status).sort(),[200,409]);
  const s=rs.find(x=>x.status===200).body.duLieu;
  assert.equal(s.trangThai,'cancelled');assert.equal(s.soTienHoan,0);
  assert.ok(s.ghe.every(g=>g.trangThai==='cancelled'));
  assert.deepEqual(s.lichSu.map(l=>l.trangThai),['cancelled','pending']);
  assert.equal(s.lichSu[0].trangThaiCu,'pending');assert.equal(s.lichSu[0].ghiChu,'DBP test');
  loi(rs.find(x=>x.status===409),409,'DAT_CHO_KHONG_THE_HUY');
  const seats=await a.get('/api/chuyen/'+f.chuyenId+'/ghe');
  assert.equal(seats.body.ghe.find(g=>g.maGhe===f.ghe[0]).trangThai,'trong');
});

test('DBP: don paid hoan 90%, khong sua paid, khong huy ve da soat', async () => {
  const a=await dangNhap('quan_tri');
  for(const daSoat of [false,true]){
    const f=await fixture(),r=await tao(a,f);assert.equal(r.status,201);const d=r.body.duLieu;
    await db.giaoDich(async client=>{
      await client.query("UPDATE dat_cho SET trang_thai='paid' WHERE id=$1",[d.id]);
      await client.query("UPDATE ve SET trang_thai=$2 WHERE dat_cho_id=$1",[d.id,daSoat?'checked_in':'paid']);
      await client.query("INSERT INTO thanh_toan(dat_cho_id,so_tien,phuong_thuc,ket_qua) VALUES($1,$2,'demo','thanh_cong')",[d.id,d.tongTien]);
    });
    loi(await a.put(GOC+'/'+d.maDatCho).send(lienHe(f)),409,'DAT_CHO_KHONG_THE_SUA');
    const h=await a.post(GOC+'/'+d.maDatCho+'/huy').send({lyDo:'DBP test paid'});
    if(daSoat)loi(h,409,'DAT_CHO_KHONG_THE_HUY');
    else{
      assert.equal(h.status,200);
      assert.equal(h.body.duLieu.soTienHoan,Math.round(d.tongTien*0.9));
      assert.equal(h.body.duLieu.thanhToan.length,1);
      assert.deepEqual(h.body.duLieu.lichSu.map(l=>l.trangThai),['cancelled','paid','pending']);
    }
  }
});

test('DBP: tat ca 5 API RBAC, CSRF phien that va khong cho khach truy cap', async () => {
  const f=await fixture(), khach=await dangNhap('khach_hang'), nv=await dangNhap('nhan_vien');
  for(const a of [taoPhien(),khach,nv]){
    const s=a===khach||a===nv?403:401, ma=s===403?'KHONG_CO_QUYEN':'CHUA_DANG_NHAP';
    for(const r of [await a.get(GOC),await doc(a,'DEMO4001'),await a.post(GOC).send(f),
      await a.put(GOC+'/DEMO4001').send(lienHe(f)),await a.post(GOC+'/DEMO4001/huy').send({lyDo:'Test'})]){
      loi(r,s,ma);
    }
  }
  const admin=await dangNhap('quan_tri');
  const page=await admin.get('/quan-tri');
  const csrf=page.text.match(/<meta name="csrf-token" content="([^"]+)"/)?.[1];
  assert.ok(csrf);
  loi(await admin.post(GOC).set('x-kiem-bao-mat','1').send(f),403,'CSRF');
  const r=await admin.post(GOC).set('x-kiem-bao-mat','1').set('X-CSRF-Token',csrf).send(f);
  if(r.body.duLieu?.maDatCho)maCanXoa.add(r.body.duLieu.maDatCho);
  assert.equal(r.status,201);
  const url=GOC+'/'+r.body.duLieu.maDatCho;
  loi(await admin.put(url).set('x-kiem-bao-mat','1').send(lienHe(f)),403,'CSRF');
  loi(await admin.post(url+'/huy').set('x-kiem-bao-mat','1').send({lyDo:'Test'}),403,'CSRF');
  assert.equal((await admin.post(url+'/huy').set('x-kiem-bao-mat','1').set('X-CSRF-Token',csrf).send({lyDo:'Test'})).status,200);
});
