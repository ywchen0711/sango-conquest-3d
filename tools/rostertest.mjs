// 山寨與山洞：隨機據點、高等級菁英、寶箱要剿平才打得開、洞口進出、剿平賞賜、城門的路沒被擋住。node tools/lairtest.mjs [截圖資料夾]
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const shots = process.argv[2];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await b.newPage(); await page.setViewport({ width: 1400, height: 860 });
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.setRequestInterception(true);
page.on('request', r => { const u = new URL(r.url()); if (u.host !== 'local.test') return r.abort(); const f = path.join(root, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  const ext = path.extname(f); r.respond({ status: fs.existsSync(f) ? 200 : 404, contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }[ext] || 'application/octet-stream', body: fs.existsSync(f) ? fs.readFileSync(f) : '' }); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const shot = async n => { if (shots) await page.screenshot({ path: path.join(shots, n + '.png') }); };
const ev = (f, ...a) => page.evaluate(f, ...a);
await page.goto('http://local.test/index.html'); await wait(800);
await ev(() => { const S = Sango; const h = S.newHero('guardian', '曹安'); h.lvl = 40; S.startGame(11, h); });
await wait(1500);
await ev(() => { const S = Sango, O = S.Off; ['甘寧', '呂布', '趙雲', '張遼', '關羽', '典韋'].forEach(n => { if (!O.has(n)) O.recruit(n, ''); }); O.toggle(true); });
await wait(300);
const rows = () => ev(() => [...document.querySelectorAll('#orows tr')].map(tr => tr.querySelector('td b').textContent));
const all = await rows();
// 搜尋
await page.type('#oq', '呂'); await wait(200);
const f1 = await rows();
ok(f1.length >= 1 && f1.every(n => n.includes('呂')) && f1.length < all.length, 'search filters the roster by name ' + JSON.stringify({ all: all.length, f1 }));
await ev(() => { const el = document.getElementById('oq'); el.value = ''; el.dispatchEvent(new Event('input', { bubbles: true })); });
// 排序：武力高到低
await page.select('#osort', 'w'); await wait(300);
const sw = await ev(() => { const O = Sango.Off; return [...document.querySelectorAll('#orows tr')].map(tr => O.data(tr.querySelector('td b').textContent).w); });
ok(sw.length === all.length && sw.every((v, i) => !i || sw[i - 1] >= v), 'sort by war power (high to low) ' + JSON.stringify(sw.slice(0, 8)));
await ev(() => document.querySelector('[data-odesc]').click()); await wait(300);
const sw2 = await ev(() => { const O = Sango.Off; return [...document.querySelectorAll('#orows tr')].map(tr => O.data(tr.querySelector('td b').textContent).w); });
ok(sw2.every((v, i) => !i || sw2[i - 1] <= v), 'toggle to low-to-high ' + JSON.stringify(sw2.slice(0, 8)));
// 賞賜變貴、全體賞賜
const g = await ev(async () => { const S = Sango, G = S.G, St = S.State, O = S.Off, q = O.ensure(G.hero); q.have.forEach(n => St.setLoy(n, 50)); const c = St.giftCost(); G.hero.gold = c * 3 + 10;
  document.querySelector('[data-giftall]').click(); await new Promise(r => setTimeout(r, 200)); const up = q.have.filter(n => St.loy(n) === 62).length;
  G.hero.gold = c * 100; document.querySelector('[data-giftall]').click(); await new Promise(r => setTimeout(r, 200)); const all62 = q.have.every(n => St.loy(n) >= 62);
  return { c, up, gold: G.hero.gold, all62, n: q.have.length }; });
ok(g.c === 2500 && g.up === 3 && g.all62, 'reward costs scale with level (lv40 = 2500) and reward-all pays everyone it can ' + JSON.stringify(g));
await shot('roster');
ok(!errs.length, 'no page errors ' + errs.slice(0, 3).join(' | '));
await b.close();
