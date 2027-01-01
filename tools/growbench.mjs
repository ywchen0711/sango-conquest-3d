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
// 成長武將：不同等級、白裝 vs 好裝，打太守／名將要幾秒、他打你幾下會倒
await page.goto('http://local.test/index.html'); await wait(800);
for (const lv of [5, 20, 40, 60, 80, 95]) {
  const r = await ev(async (lv) => { const S = Sango, h = S.newHero('guardian', '測'); h.lvl = lv; h.statPts = (lv - 1) * 5; h.skillPts = (lv - 1) * 2 + 1; S.startGame(13, h); S.G.onHeroDeath = () => {};
    await new Promise(r => setTimeout(r, 800)); const G = S.G, A = S.Auto; A.cfg().points = true; A.spendPoints();
    const out = {}; for (const q of ['normal', 'magic', 'rare', 'unique']) { let tt = 0, hh = 0; for (let rep = 0; rep < 5; rep++) { h.equip = {}; S.SLOT_KEYS.forEach(sl => { try { h.equip[sl] = S.makeItem(lv, q, { slot: sl, cls: h.cls }); } catch (e) {} }); G.refresh(); const st = G.st;
      const R = S.Growth.ref(h); const bossHp = R.dps * 30, bossHit = R.life * 0.11; const dps = (st.wmin + st.wmax) / 2 * st.aps * 2 * 1.5; const red = 1 - Math.min(.75, st.def / (st.def + 40 + lv * 12));
      tt += bossHp / dps / 5; hh += st.lifeMax / (bossHit * red) / 5; } out[q] = { ttk: +tt.toFixed(1), hits: +hh.toFixed(1) }; }
    const gen = S.Elites && G.L.ents.find(e => e._grow); return { lv, out, lord: gen ? gen.name : null }; }, lv);
  console.log(JSON.stringify(r));
}
await b.close();
