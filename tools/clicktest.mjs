// 真的用滑鼠點怪：每個職業點旁邊的怪，看有沒有普攻（揮擊動畫、怪扣血）。node tools/clicktest.mjs [職業,...]
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await b.newPage(); await page.setViewport({ width: 1400, height: 860 });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.setRequestInterception(true);
page.on('request', r => { const u = new URL(r.url()); if (u.host !== 'local.test') return r.abort(); const f = path.join(root, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  const ext = path.extname(f); r.respond({ status: fs.existsSync(f) ? 200 : 404, contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }[ext] || 'application/octet-stream', body: fs.existsSync(f) ? fs.readFileSync(f) : '' }); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const classes = process.argv[2] ? process.argv[2].split(',') : ['berserker', 'ranger', 'lancer', 'elementalist', 'monk'];
for (const cls of classes) {
  await page.goto('http://local.test/'); await wait(300);
  await page.evaluate(() => { for (let i = 0; i < 12; i++) Sango.storeDel('sgcq3d-slot-' + i); }); await page.reload();
  await page.waitForSelector('[data-new="0"]'); await page.click('[data-new="0"]'); await wait(200); await page.click('[data-cls="' + cls + '"]'); await wait(800);
  const pos = await page.evaluate(() => {
    const S = Sango, G = S.G; G.goFloor(1, 0); const L = G.L, me = G.me;
    L.ents.forEach(e => { if (e.kind === 'mon') e.dead = true; }); L.spawns.length = 0;
    let tx = me.x + 2, ty = me.y; for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2], [1.5, 1.5]]) if (!L.solid(me.x + dx, me.y + dy)) { tx = me.x + dx; ty = me.y + dy; break; }
    const m = S.spawnMonster(L, 'fallen', tx, ty, {}); m.awake = true; m.speed = 0; m.dmg = [0, 0]; m.maxHp = m.hp = 99999; m._pw = m._hard = 1; window._m = m; window._hp0 = m.hp; window._anim = 0;
    return { x: m.x, y: m.y };
  });
  await wait(400);
  // 找怪物在螢幕上的位置
  const sc = await page.evaluate(p => { const S = Sango, Rd = S.Render, c = document.getElementById('view'), r = c.getBoundingClientRect(); let best = null, bd = 9;
    for (let x = 0; x < r.width; x += 6) for (let y = 0; y < r.height; y += 6) { const w = Rd.toWorld(x, y), d = Math.hypot(w.x - p.x, w.y - (p.y - 0.3)); if (d < bd) { bd = d; best = { x: x + r.left, y: y + r.top, d }; } } return best; }, pos);
  await page.evaluate(() => { const me = Sango.G.me; setInterval(() => { if (me.atkAnim > 0) window._anim++; }, 30); });
  await page.mouse.move(sc.x, sc.y); await wait(100); await page.mouse.down();
  const shots = process.env.SHOTS; if (shots) for (let i = 0; i < 6; i++) { await page.screenshot({ path: path.join(shots, 'swing-' + cls + '-' + i + '.png'), clip: { x: 560, y: 260, width: 360, height: 300 } }); await wait(60); }
  await wait(2500); await page.mouse.up();
  const r = await page.evaluate(() => ({ hover: !!Sango.G.hover, dmg: window._hp0 - window._m.hp, anim: window._anim, kind: Sango.G.me.atkKind }));
  ok(r.dmg > 0 && r.anim > 0, cls + ': clicked monster at ' + sc.x + ',' + sc.y + ' (pick err ' + sc.d.toFixed(2) + ') hover ' + r.hover + ' dmg ' + r.dmg + ' anim frames ' + r.anim + ' kind ' + r.kind);
}
ok(!errs.length, 'no page errors ' + errs.slice(0, 3));
await b.close();
