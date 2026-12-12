// CHI KIEM THU: Newman, CSDL test, server Express that, CSRF that.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const crypto = require('node:crypto');
const newman = require(process.env.NEWMAN_MODULE);
const url = new URL(process.env.DATABASE_URL_TEST);
assert.ok(['localhost','127.0.0.1'].includes(url.hostname));
assert.equal(url.pathname,'/datvexe_test');
assert.ok(['5432','5434'].includes(url.port));
process.env.NODE_ENV = 'development';
process.env.DATABASE_URL = url.toString();
process.env.APP_URL = 'http://127.0.0.1:3006';
process.env.SESSION_SECRET ||= crypto.randomBytes(32).toString('hex');
process.env.VE_QR_SECRET ||= crypto.randomBytes(32).toString('hex');
const app = require('../src/app');
const db = require('../src/db');
let server;
async function main() {
  assert.equal((await db.query('SELECT current_database() AS ten')).rows[0].ten,'datvexe_test');
  const sql=fs.readFileSync('docs/ltcsdl/dat-cho-fixture.sql','utf8');
  const {rows:[f]}=await db.query(sql);
  assert.ok(f,'Khong co fixture');
  await new Promise((resolve,reject)=>{server=app.listen(3006,'127.0.0.1',err=>err?reject(err):resolve());});
  const collection=JSON.parse(fs.readFileSync('docs/ltcsdl/dat-cho.postman_collection.json','utf8'));
  const envVar=Object.entries({...f,baseUrl:process.env.APP_URL,matKhauMau:'Matkhau123'})
    .map(([key,value])=>({key,value:String(value)}));
  const summary=await new Promise((resolve,reject)=>newman.run({collection,envVar,reporters:[],
    timeoutRequest:15000,timeoutScript:10000},(err,result)=>err?reject(err):resolve(result)));
  for(const e of summary.run.executions){
    const status=e.response?.code;
    const assertions=e.assertions||[];
    console.log('POSTMAN',e.item.name,'HTTP',status,assertions.length,'assertions',assertions.some(a=>a.error)?'FAIL':'PASS');
  }
  for(const f of summary.run.failures)console.error('POSTMAN FAIL:',f.source?.name,f.error?.message);
  assert.equal(summary.run.executions.length,14);
  assert.equal(summary.run.executions.filter(e=>/^DC\d{2}/.test(e.item.name)).length,10);
  assert.equal(summary.run.failures.length,0);
  assert.equal(summary.run.stats.assertions.failed,0);
  const {rows:[don]}=await db.query("SELECT id,trang_thai,so_tien_hoan FROM dat_cho WHERE email='dbp-postman@example.invalid' ORDER BY id DESC LIMIT 1");
  assert.equal(don.trang_thai,'cancelled');assert.equal(don.so_tien_hoan,0);
  const {rows:ls}=await db.query('SELECT trang_thai FROM dbp_lich_su_dat_cho($1)',[don.id]);
  assert.deepEqual(ls.map(x=>x.trang_thai),['cancelled','pending']);
  console.log('DBP POSTMAN PASS: 10 business cases, 4 preparation requests, '+summary.run.stats.assertions.total+' assertions, real session/CSRF');
}
main().catch(err=>{console.error('DBP POSTMAN FAIL:',err.message);process.exitCode=1;}).finally(async()=>{
  if(server)await new Promise(resolve=>server.close(resolve));
  await db.pool.end();
  process.exit(process.exitCode||0);
});
