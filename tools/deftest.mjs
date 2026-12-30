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
// 守城戰追加：熱油鍋、衝車。node tools/deftest.mjs [截圖資料夾]
const ev = (f, ...a) => page.evaluate(f, ...a), out = process.argv[2];
await page.goto('http://local.test/index.html'); await wait(800);
await ev(() => { const S = Sango; const h = S.newHero('guardian', '曹安'); h.lvl = 30; S.startGame(11, h); S.G.onHeroDeath = () => {}; });
await wait(1200);
await ev(() => { Sango.Conq.go('wan', 'xuchang', true); Sango.Conq.capture('wan'); Sango.Siege._reset(); Sango.Conq.go('xuchang'); }); await wait(500);
const foe = await ev(() => { const q = Sango.G.hero.conq; return Sango.Conq.ADJ.wan.map(n => q.own[n]).find(f => f !== q.fac) || Object.keys(Sango.Conq.FACTIONS).find(f => f !== q.fac); });
await ev(f => Sango.Conq.siegeHook(f, 'wan'), foe);
await wait(5500); await ev(() => Sango.Siege.choose('hold'));
const s1 = await ev(() => { const G = Sango.G, L = G.L; G.me.maxHp = G.me.hp = 1e9; return { active: Sango.Siege.active(), pots: L.objs.filter(o => o.kind === 'cauldron').length }; });
ok(s1.active && s1.pots >= 3, 'defense: cauldrons placed ' + JSON.stringify(s1));
// 等衝車
for (let k = 0; k < 20 && !(await ev(() => Sango.G.L.ents.some(e => e.ramer))); k++) await wait(1000);
const r1 = await ev(() => { const L = Sango.G.L, e = L.ents.find(e => e.ramer); return e ? { x: e.x, y: e.y, gate: !!e.ramGate, hp: e.hp } : null; });
ok(r1 && r1.gate, 'ram spawned with a gate target ' + JSON.stringify(r1));
await wait(4000);
const r2 = await ev(() => { const L = Sango.G.L, e = L.ents.find(e => e.ramer); return e ? { x: e.x, y: e.y } : null; });
ok(r2 && Math.hypot(r2.x - r1.x, r2.y - r1.y) > 2, 'ram moves toward the gate ' + JSON.stringify(r2));
if (out) await page.screenshot({ path: path.join(out, 'def-ram.png') });
// 熱油：把一隻敵兵放到門外，潑油
const oil = await ev(() => { const S = Sango, G = S.G, L = G.L, o = L.objs.find(o => o.kind === 'cauldron'), g = o.gate, cx = Math.floor(L.w / 2) + .5, cy = Math.floor(L.h / 2) + .5; const e = L.ents.find(e => e.siege && !e.dead) || L.ents.find(e => e.kind === 'mon' && !e.dead && !e.mine && !e.fort);
  if (!e) return null; e.x = g.x + Math.sign(g.x - cx) * 1.2; e.y = g.y + Math.sign(g.y - cy) * 1.2; e.hp = e.maxHp = 1e6; const h0 = e.hp; G.interact(o); const d1 = h0 - e.hp; G.interact(o); return { d1, cd: o.cdUntil > performance.now() }; });
ok(oil && oil.d1 > 0 && oil.cd, 'hot oil burns enemies outside the gate, then cools down ' + JSON.stringify(oil));
await ev(() => { Sango.Siege._reset && Sango.Siege._reset(); }); await wait(800);
ok(errs.length === 0, 'no errors ' + errs.slice(0, 5).join(' | '));
await b.close();
