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
// 比較：舊的武將數值 vs 能力表（同一位武將、同等級）
await page.goto('http://local.test/index.html'); await wait(800);
for (const lv of [10, 30, 60, 90]) {
  const r = await ev(async (lv) => { const S = Sango; const h = S.newHero('guardian', '測'); h.lvl = lv; S.startGame(13, h); await new Promise(r => setTimeout(r, 900));
    const G = S.G, O = S.Off, GS = S.GenStat, q = O.ensure(G.hero); q.have.forEach(n => { const p = O.profRec(n); p.lv = lv; });
    const out = []; for (const n of q.have.slice(0, 4)) { GS.on = false; const a = O.spawnGen(n); const old = { hp: a.maxHp, dmg: a.dmg, def: a.def }; a.dead = true; a.gone = 1; GS.on = true; GS._c = {}; const b = O.spawnGen(n); const nw = { hp: b.maxHp, dmg: b.dmg, def: b.def }; b.dead = true; b.gone = 1;
      out.push({ n, hpR: +(nw.hp / old.hp).toFixed(2), dmR: +(nw.dmg / old.dmg).toFixed(2), defR: +(nw.def / old.def).toFixed(2), gst: b.gst && { c: Math.round(b.gst.crit), bl: Math.round(b.gst.block), dg: Math.round(b.gst.dodge) }, X: b._gsX && { h: +b._gsX.hp.toFixed(2), d: +b._gsX.dmg.toFixed(2) } }); }
    return { lv, out }; }, lv);
  console.log(JSON.stringify(r));
}
console.log('errs', errs.slice(0, 3));
await b.close();
