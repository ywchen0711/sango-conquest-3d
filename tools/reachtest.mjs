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
await ev(() => { const S = Sango; const h = S.newHero('guardian', '曹安'); h.lvl = 30; S.startGame(11, h); S.G.onHeroDeath = () => {}; });
await wait(1500);
const r = await ev(() => { const S = Sango, C = S.Conq, W = S.Wilds, out = []; const ids = Object.keys(C.CITIES || C.ADJ).slice(0, 40);
  for (const id of ids) { const t0 = performance.now(); let L; try { L = C.make(id, 0); } catch (e) { out.push({ id, err: String(e) }); continue; }
    out.push({ id, lost: W.lostFlat(L), st: L._unseal, ms: Math.round(performance.now() - t0) }); }
  return out; });
const bad = r.filter(x => x.err || x.lost > 0), carved = r.reduce((a, x) => a + (x.st ? x.st.carved : 0), 0), forest = r.reduce((a, x) => a + (x.st ? x.st.forest : 0), 0), tiles = r.reduce((a, x) => a + (x.st ? x.st.tiles : 0), 0);
console.log('cities', r.length, 'pockets carved', carved, 'forest', forest, 'tiles', tiles, 'max ms', Math.max(...r.map(x => x.ms || 0)));
ok(r.length >= 20 && !bad.length, 'no unreachable flat ground left on city maps ' + JSON.stringify(bad.slice(0, 5)));
// 接上的平地真的走得到：主角所在城市
const g = await ev(async () => { const S = Sango, G = S.G, L = G.L, W = S.Wilds; return { lost: W.lostFlat(L), st: L._unseal }; });
ok(g.lost === 0, 'current map has no sealed flat ground ' + JSON.stringify(g));
ok(!errs.length, 'no page errors ' + errs.slice(0, 3).join(' | '));
await b.close();
