const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../public/js/chon-ghe.js'), 'utf8');

function gheNut(maGhe) {
  const classes = new Set(['btn-outline-secondary']);
  const nut = {
    dataset: { maGhe }, disabled: true, attrs: { 'aria-pressed': 'false' },
    classList: {
      add: (...c) => c.forEach(x => classes.add(x)),
      remove: (...c) => c.forEach(x => classes.delete(x)),
      replace: (a, b) => { classes.delete(a); classes.add(b); },
      contains: c => classes.has(c),
    },
    setAttribute: (k, v) => { nut.attrs[k] = v; },
    closest: () => nut,
  };
  return nut;
}

const dataGhe = (a = 'trong', b = 'trong', c = 'trong', khac = {}) => ({
  trangThaiChuyen: 'active', coTheDat: true, giaVe: 280000,
  ghe: [{ maGhe: 'A01', trangThai: a }, { maGhe: 'A02', trangThai: b },
    { maGhe: 'A03', trangThai: c }],
  soGheTrong: [a,b,c].filter(x => x === 'trong').length, ...khac,
});
const json = (data, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => data });
const flush = () => new Promise(resolve => setImmediate(resolve));

function harness() {
  const a = gheNut('A01'), b = gheNut('A02'), c = gheNut('A03');
  const events = {}, docEvents = {}, winEvents = {};
  const fields = Object.fromEntries(['tiep-tuc', 'so-ghe', 'danh-sach-ghe', 'tong-tien', 'thong-bao', 'canh-bao']
    .map(name => [name, { disabled: true, textContent: '', addEventListener: (type, fn) => { events[name + ':' + type] = fn; } }]));
  const khung = {
    dataset: { chuyenId: '42', giaVe: '280000', gioiHan: '5', sanSang: 'true' },
    querySelectorAll: () => [a,b,c],
    addEventListener: (type, fn) => { events[type] = fn; },
  };
  const doc = {
    hidden: false,
    querySelector: s => s === '#k04-chon-ghe' ? khung
      : s.startsWith('#k04-') ? fields[s.slice(5)] : { content: 'csrf-test' },
    addEventListener: (type, fn) => { docEvents[type] = fn; },
  };
  const navigation = [], requests = [], queue = [];
  const win = { location: { assign: p => navigation.push(p) },
    addEventListener: (type, fn) => { winEvents[type] = fn; } };
  let now = 0, id = 0;
  const timers = new Map();
  const addTimer = (fn, ms, repeat) => {
    const n = ++id;
    timers.set(n, { fn, ms, repeat, due: now + ms });
    return n;
  };
  async function tick(ms) {
    const end = now + ms;
    while (true) {
      const next = [...timers].filter(([, t]) => t.due <= end).sort((x,y) => x[1].due - y[1].due)[0];
      if (!next) break;
      const [n, t] = next;
      now = t.due;
      if (t.repeat) t.due += t.ms; else timers.delete(n);
      t.fn();
      await flush();
    }
    now = end;
    await flush();
  }
  const h = { a,b,c,fields,requests,queue,navigation,tick,
    count: () => requests.filter(x => !x.options.method).length,
    click: nut => events.click({ target: nut }),
    submit: () => events['tiep-tuc:click'](),
    hide: hidden => { doc.hidden = hidden; docEvents.visibilitychange(); },
    pagehide: () => winEvents.pagehide(),
    pageshow: () => winEvents.pageshow(),
    start: () => {
      vm.runInNewContext(source, {
        document: doc, window: win, Intl, AbortController,
        setInterval: (fn, ms) => addTimer(fn, ms, true),
        clearInterval: n => timers.delete(n),
        setTimeout: (fn, ms) => addTimer(fn, ms, false),
        clearTimeout: n => timers.delete(n),
        fetch: (url, options) => {
          requests.push({url, options});
          const reply = queue.shift();
          return reply ? reply(options) : Promise.resolve(json(dataGhe()));
        },
      });
    },
    snapshot: data => queue.push(() => Promise.resolve(json(data))),
  };
  return h;
}

test('K04 polling: 5 giay, cap nhat ghe giu/ban, giu ghe con trong va tong tien', async () => {
  const h = harness();
  h.start();
  await flush();
  assert.equal(h.count(), 1);
  assert.equal(h.requests[0].url, '/api/chuyen/42/ghe');
  assert.equal(h.requests[0].options.cache, 'no-store');
  h.click(h.a); h.click(h.b);
  assert.equal(h.fields['so-ghe'].textContent, '2');
  h.snapshot(dataGhe('dang_giu','trong','da_ban'));
  await h.tick(4999);
  assert.equal(h.count(), 1);
  await h.tick(1);
  assert.equal(h.count(), 2);
  assert.equal(h.a.disabled, true);
  assert.equal(h.a.classList.contains('btn-warning'), true);
  assert.equal(h.a.attrs['aria-pressed'], 'false');
  assert.equal(h.c.classList.contains('btn-secondary'), true);
  assert.equal(h.b.attrs['aria-pressed'], 'true');
  assert.equal(h.fields['so-ghe'].textContent, '1');
  assert.equal(h.fields['danh-sach-ghe'].textContent, 'A02');
  assert.match(h.fields['tong-tien'].textContent, /280[.\s]000/);
  assert.match(h.fields['thong-bao'].textContent, /A01/);
  assert.equal(h.fields['tiep-tuc'].disabled, false);
  await h.tick(5000);
  assert.equal(h.count(), 3);
  assert.equal(h.a.disabled, false);
  assert.equal(h.a.attrs['aria-pressed'], 'false');
  assert.equal(h.c.disabled, false);
  assert.equal(h.fields['danh-sach-ghe'].textContent, 'A02');
});

test('K04 polling: khong chong GET, timeout, khoa dat va tu phuc hoi', async () => {
  const h = harness();
  h.start(); await flush(); h.click(h.a);
  h.queue.push(options => new Promise((resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(new Error('timeout')), {once:true});
  }));
  await h.tick(5000);
  assert.equal(h.count(), 2);
  assert.equal(h.fields['tiep-tuc'].disabled, true);
  await h.tick(5000);
  assert.equal(h.count(), 2);
  await h.tick(5000);
  // Sau timeout co the tick tiep ngay, tuy thu tu timer. Bat buoc khong con GET treo.
  assert.ok(h.requests[1].options.signal.aborted);
  if (h.count() === 2) {
    assert.equal(h.a.disabled, true);
    assert.match(h.fields['canh-bao'].textContent, /Không thể cập nhật/);
    await h.tick(5000);
  }
  assert.equal(h.count(), 3);
  assert.equal(h.a.disabled, false);
  assert.equal(h.a.attrs['aria-pressed'], 'true');
  assert.equal(h.fields['tiep-tuc'].disabled, false);
  assert.match(h.fields['canh-bao'].textContent, /5 giây/);
});

test('K04 polling: loi mang khong gui giu ghe voi du lieu cu, phuc hoi tu dong', async () => {
  const h = harness();
  h.start(); await flush(); h.click(h.a);
  h.queue.push(() => Promise.reject(new Error('network')));
  await h.tick(5000);
  assert.equal(h.a.disabled, true);
  assert.equal(h.fields['tiep-tuc'].disabled, true);
  assert.match(h.fields['canh-bao'].textContent, /Không thể cập nhật/);
  await h.submit();
  assert.equal(h.requests.some(x => x.options.method === 'POST'), false);
  await h.tick(5000);
  assert.equal(h.a.disabled, false);
  assert.equal(h.a.attrs['aria-pressed'], 'true');
  assert.equal(h.fields['tiep-tuc'].disabled, false);
});

test('K04 polling: dung khi an tab/roi trang, quay lai cap nhat va khong lap timer', async () => {
  const h = harness();
  h.start(); await flush();
  h.hide(true);
  await h.tick(15000);
  assert.equal(h.count(), 1);
  h.hide(false); await flush();
  assert.equal(h.count(), 2);
  h.pageshow(); await flush();
  assert.equal(h.count(), 2);
  await h.tick(5000);
  assert.equal(h.count(), 3);
  h.pagehide();
  await h.tick(15000);
  assert.equal(h.count(), 3);
  h.pageshow(); await flush();
  assert.equal(h.count(), 4);
  await h.tick(5000);
  assert.equal(h.count(), 5);
});

test('K04 polling: chuyen dung ban, doi gia hoac doi so do thi chan tiep tuc', async () => {
  for (const bad of [
    dataGhe('trong','trong','trong',{coTheDat:false}),
    dataGhe('trong','trong','trong',{trangThaiChuyen:'cancelled'}),
    dataGhe('trong','trong','trong',{giaVe:300000}),
    dataGhe('trong','trong','trong',{ghe:[{maGhe:'A01',trangThai:'trong'}]}),
  ]) {
    const h = harness(); h.start(); await flush(); h.click(h.a);
    h.snapshot(bad); await h.tick(5000);
    assert.equal(h.fields['so-ghe'].textContent, '0');
    assert.equal(h.fields['tiep-tuc'].disabled, true);
    assert.ok([h.a,h.b,h.c].every(x => x.disabled));
    await h.submit();
    assert.equal(h.requests.some(x => x.options.method === 'POST'), false);
  }
});

test('K04 polling: dung trong luc giu ghe, HTTP 409 cap nhat ngay va cho chon lai', async () => {
  const h = harness(); h.start(); await flush(); h.click(h.a);
  let done;
  h.queue.push(() => new Promise(resolve => { done = resolve; }));
  const p = h.submit();
  await flush();
  assert.equal(h.requests.at(-1).url, '/api/dat-ve/giu-ghe');
  assert.deepEqual(JSON.parse(h.requests.at(-1).options.body), {chuyenId:42,ghe:['A01']});
  assert.equal(h.requests.at(-1).options.headers['X-CSRF-Token'], 'csrf-test');
  await h.tick(10000);
  assert.equal(h.count(), 1);
  h.snapshot(dataGhe('dang_giu'));
  done(json({},409)); await p;
  assert.equal(h.count(), 2);
  assert.equal(h.a.disabled, true);
  assert.equal(h.fields['so-ghe'].textContent, '0');
  assert.match(h.fields['thong-bao'].textContent, /A01/);
  h.click(h.b);
  assert.equal(h.fields['tiep-tuc'].disabled, false);
  h.queue.push(() => Promise.resolve(json({maDatCho:'ABCD1234'},201)));
  await h.submit();
  assert.deepEqual(h.navigation,['/dat-ve/ABCD1234/thong-tin']);
  await h.tick(15000);
  assert.equal(h.count(), 2);
});


test('K04 polling: pagehide huy GET dang chay, trang tro lai doc moi', async () => {
  const h = harness();
  h.start(); await flush(); h.click(h.a);
  h.queue.push(options => new Promise((resolve, reject) => {
    options.signal.addEventListener('abort', () => reject(new Error('left')), {once:true});
  }));
  await h.tick(5000);
  assert.equal(h.count(), 2);
  h.pagehide(); await flush();
  assert.equal(h.requests[1].options.signal.aborted, true);
  assert.equal(h.fields['tiep-tuc'].disabled, true);
  await h.tick(15000);
  assert.equal(h.count(), 2);
  h.snapshot(dataGhe('da_ban'));
  h.pageshow(); await flush();
  assert.equal(h.count(), 3);
  assert.equal(h.a.disabled, true);
  assert.equal(h.fields['so-ghe'].textContent, '0');
  assert.equal(h.fields['tiep-tuc'].disabled, true);
});
