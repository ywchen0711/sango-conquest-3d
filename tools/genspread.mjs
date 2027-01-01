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
await ev(() => { const S = Sango; const h = S.newHero('guardian', '曹安'); h.lvl = 60; S.startGame(11, h); });
await wait(1500);
const r = await ev(() => { const S = Sango, GS = S.GenStat, O = S.Off, Ro = S.Roster; GS.whiteFoes = true; GS._c = {}; const names = Ro.all.slice(0, 300); const rows = [];
  for (const n of names) { const c = GS.calc(n, 60); if (c) { const d = O.data(n); rows.push({ cls: c.X.sh.cls, n, w: d.w, t: d.t, z: d.z, v: O.vit(n), hp: c.X.hp, dm: c.X.dmg, power: c.X.hp * c.X.dmg }); } }
  rows.sort((a, b) => b.power - a.power); const q = f => rows[Math.floor(rows.length * f)];
  const fmt = x => x.n + ' 武' + x.w + '統' + x.t + '智' + x.z + '體' + x.v + ' hp×' + x.hp.toFixed(2) + ' dmg×' + x.dm.toFixed(2);
  const byC = {}; rows.forEach(r => { (byC[r.cls] = byC[r.cls] || []).push(r.dm); }); const cls = Object.fromEntries(Object.entries(byC).map(([k, v]) => [k, [v.length, +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2), +Math.min(...v).toFixed(2), +Math.max(...v).toFixed(2)]]));
  return { cls, count: rows.length, top: rows.slice(0, 3).map(fmt), mid: fmt(q(0.5)), low: rows.slice(-3).map(fmt), ratioTopLow: +(rows[0].power / rows[rows.length - 1].power).toFixed(1), p90p10: +(q(0.1).power / q(0.9).power).toFixed(2) }; });
console.log(JSON.stringify(r, null, 1));
await b.close();
