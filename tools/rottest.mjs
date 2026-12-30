// 視角：360 度自由轉與拖曳畫面；四個方向與任意角度＋拖曳後，畫面座標與點擊換算一致、點怪物打得到；按鍵與中鍵操作。node tools/rottest.mjs [截圖資料夾]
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
await ev(() => { const S = Sango; const h = S.newHero('guardian', '韓昭'); h.lvl = 20; h.fac = 'guardian'; S.startGame(11, h); S.G.onHeroDeath = () => {}; });
await wait(1500);
const res = [];
for (let r = 0; r < 4; r++) {
  const o = await ev(async (r) => { const S = Sango, G = S.G, W3 = S.W3, Rd = S.Render; while (W3.rot() !== r) W3.rotate(1); W3.snapAng(); await new Promise(z => setTimeout(z, 300));
    const me = G.me, c = document.getElementById('view'), dpr = Rd.dpr; let err = 0, n = 0;
    for (const [dx, dy] of [[3, 0], [0, 3], [-2, 2], [4, -3], [-3, -1]]) { const x = me.x + dx, y = me.y + dy; const p = Rd.toScreen(x, y); const w = Rd.toWorld(p[0] / dpr, p[1] / dpr); err = Math.max(err, Math.hypot(w.x - x, w.y - y)); n++; }
    const e = Rd.toScreen(me.x + 3, me.y), m = Rd.toScreen(me.x, me.y);
    return { r, err: +err.toFixed(2), n, ang: +W3.ang().toFixed(2), right: [Math.round(e[0] - m[0]), Math.round(e[1] - m[1])] }; }, r);
  res.push(o);
  await shot('rot' + r);
}
ok(res.every(o => o.err < 0.6), 'screen <-> world round trip matches in all four views ' + JSON.stringify(res.map(o => o.err)));
ok(res[0].right[0] > 0 && res[1].right[1] > 0 && res[2].right[0] < 0 && res[3].right[1] < 0, 'east moves around the screen as the view turns ' + JSON.stringify(res.map(o => o.right)));
// 轉到第 1 個方向，點一隻怪物
await ev(() => { Sango.W3.rotate(-Sango.W3.rot() + 1); Sango.W3.snapAng(); });
const pos = await ev(() => { const S = Sango, G = S.G, L = G.L, me = G.me; L.ents.forEach(e => { if (e.kind === 'mon' && !e.fort) e.dead = true; });
  let tx = me.x, ty = me.y + 2; for (const [dx, dy] of [[0, 2], [2, 0], [0, -2], [-2, 0]]) if (!L.solid(me.x + dx, me.y + dy)) { tx = me.x + dx; ty = me.y + dy; break; }
  const m = S.spawnMonster(L, 's_neutral_spear', tx, ty, {}); m.awake = true; m.speed = 0; m.dmg = 0; m.maxHp = m.hp = 99999; m._pw = m._hard = 1; window._m = m; window._hp0 = m.hp; return { tx, ty }; });
await wait(500);
const sc = await ev(() => { const S = Sango, Rd = S.Render, m = window._m, p = Rd.toScreen(m.x, m.y), c = document.getElementById('view').getBoundingClientRect(); return { x: c.left + p[0] / Rd.dpr, y: c.top + p[1] / Rd.dpr - 14 }; });
await page.mouse.move(sc.x, sc.y); await wait(150); await page.mouse.down(); await wait(1600); await page.mouse.up(); await wait(300);
const hit = await ev(() => ({ hover: !!Sango.G.hover, dmg: Math.round(window._hp0 - window._m.hp) }));
ok(hit.dmg > 0, 'clicking a monster in a turned view attacks it ' + JSON.stringify(hit));
// 自由角度＋拖曳偏移：換算仍一致
const fr = await ev(async () => { const S = Sango, G = S.G, W3 = S.W3, Rd = S.Render; W3.setAng(0.7, true); Rd.panBy(120, -60); await new Promise(z => setTimeout(z, 300));
  const me = G.me, dpr = Rd.dpr, pan = Rd.pan(); let err = 0; const L = G.L, z0 = S.Relief.zAt(L, me.x, me.y); for (const [dx, dy] of [[3, 0], [0, 3], [-2, 2], [4, -3], [1, 1], [-3, 0], [0, -2]]) { const x = me.x + pan.x + dx, y = me.y + pan.y + dy; if (S.Relief.zAt(L, x, y) !== z0) continue; const p = Rd.toScreen(x, y), w = Rd.toWorld(p[0] / dpr, p[1] / dpr); err = Math.max(err, Math.hypot(w.x - x, w.y - y)); }
  const c = Rd.toScreen(me.x + pan.x, me.y + pan.y), cv = document.getElementById('view'); return { err: +err.toFixed(2), pan: Math.hypot(pan.x, pan.y).toFixed(1), center: [Math.round(c[0] - cv.width / 2), Math.round(c[1] - cv.height / 2)] }; });
ok(fr.err < 0.6 && fr.pan > 2, 'free angle + panned camera: screen <-> world still matches ' + JSON.stringify(fr));
await shot('rot-free');
// 按鍵與中鍵
await ev(() => { Sango.W3.setAng(0, true); Sango.Render.recenter(); }); await wait(600);
const a0 = await ev(() => Sango.W3.target()); await page.keyboard.down('x'); await wait(700); await page.keyboard.up('x'); const a1 = await ev(() => Sango.W3.target());
await page.keyboard.press('z'); const a2 = await ev(() => Sango.W3.target());
ok(a1 - a0 > 0.8 && a2 < a1 && a1 - a2 < 0.4, 'holding X spins freely, tapping Z turns a little ' + JSON.stringify([a0, a1, a2].map(x => +x.toFixed(2))));
const p0 = await ev(() => Sango.Render.pan()); await page.mouse.move(700, 400); await page.mouse.down({ button: 'middle' }); await page.mouse.move(820, 470, { steps: 6 }); await page.mouse.up({ button: 'middle' }); const p1 = await ev(() => Sango.Render.pan());
ok(Math.hypot(p1.x - p0.x, p1.y - p0.y) > 2, 'middle-drag pans the view ' + JSON.stringify([p0, p1]));
await page.mouse.move(700, 400); await page.mouse.down({ button: 'middle' }); await page.mouse.up({ button: 'middle' }); await wait(800); const p2 = await ev(() => Sango.Render.pan());
ok(Math.hypot(p2.x, p2.y) < 0.2, 'middle click recenters on the hero ' + JSON.stringify(p2));
const b0 = await ev(() => Sango.W3.target()); await page.keyboard.down('Shift'); await page.mouse.move(700, 400); await page.mouse.down({ button: 'middle' }); await page.mouse.move(850, 400, { steps: 6 }); await page.mouse.up({ button: 'middle' }); await page.keyboard.up('Shift'); const b1 = await ev(() => Sango.W3.target());
ok(Math.abs(b1 - b0 - 1.2) < 0.2, 'shift + middle-drag rotates freely ' + JSON.stringify([b0, b1].map(x => +x.toFixed(2))));
ok(!errs.length, 'no page errors ' + errs.slice(0, 4).join(' | '));
await b.close();
