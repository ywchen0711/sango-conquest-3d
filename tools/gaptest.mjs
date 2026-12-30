// 瀏覽器測試：選角、進地城、戰鬥、打開各面板、截圖。node tools/browsertest.mjs [截圖資料夾]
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
// 等級差難度：node tools/gaptest.mjs
const ev = (f, ...a) => page.evaluate(f, ...a);
await page.goto('http://local.test/index.html'); await wait(800);
await ev(() => { const S = Sango; const h = S.newHero('guardian', ''); h.lvl = 3; S.startGame(11, h); S.G.onHeroDeath = () => {}; window._m = []; const m0 = S.G.msg; S.G.msg = function (t) { window._m.push(t); return m0.apply(this, arguments); }; });
await wait(800);
const lv = await ev(() => { const C = Sango.Conq, h = Sango.G.hero; return { wan: C.lvl(h, 'wan'), xu: C.lvl(h, 'xuchang') }; });
ok(lv.wan === 13 && lv.xu === 9, '宛 13 級, 前線許昌 9 級 ' + JSON.stringify(lv));
await ev(() => Sango.Conq.go('wan', 'xuchang', true)); await wait(600);
const r = await ev(() => {
  const S = Sango, G = S.G, me = G.me; me.maxHp = me.hp = 1e6;
  const mon = G.L.ents.find(e => e.kind === 'mon' && !e.dead);
  const t = () => { me.hp = 1e6; S.hit(mon, me, { phys: 100 }, {}); return 1e6 - me.hp; };
  const d = () => { mon.hp = mon.maxHp = 1e6; mon.res.fire = 0; S.hit(me, mon, { fire: 100 }, {}); return 1e6 - mon.hp; };
  const lowIn = t(), lowOut = d(); G.hero.lvl = 40; const hiIn = t(), hiOut = d();
  return { gap: 13 - 3, lowIn, hiIn, lowOut, hiOut, msg: window._m.find(x => x.includes('等級不足')) };
});
ok(r.msg, 'entry warning: ' + r.msg);
ok(r.lowIn > r.hiIn * 1.8 && r.lowOut < r.hiOut * 0.5, 'gap scales damage ' + JSON.stringify(r));
await ev(() => { Sango.G.hero.lvl = 3; Sango.Conq.go('xuchang', null, true); }); await wait(500);
const own = await ev(() => { const S = Sango, G = S.G, me = G.me, mon = G.L.ents.find(e => e.kind === 'mon' && !e.dead); me.hp = me.maxHp = 1e6; S.hit(mon, me, { phys: 100 }, {}); return { gap: S.Conq.gap(G.L), lvl: G.L.mlvl }; });
ok(own.gap === 0 && own.lvl === 9, 'own city: no penalty ' + JSON.stringify(own));
// 自動練功：等級不夠不推進
await ev(() => { const S = Sango; S.G.hero.lvl = 3; S.Conq.go('wan', 'xuchang', true); S.Auto && S.Auto.toggle && S.Auto.toggle(true); });
await wait(4000);
const where = await ev(() => ({ city: Sango.G.L.city, st: Sango.Auto && Sango.Auto.state }));
ok(where.city !== 'wan', 'auto retreats from 宛 when underleveled ' + JSON.stringify(where));
ok(errs.length === 0, 'no errors ' + errs.slice(0, 5).join(' | '));
await b.close();
