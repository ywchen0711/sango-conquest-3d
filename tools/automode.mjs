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
// 在附近練功：同一張地圖（L 物件不變），探索完會補怪繼續打，不會重刷本城
const f = await ev(async () => { const S = Sango, G = S.G, A = S.Auto; A.cfg().mode = 'farm'; G.me.maxHp = G.me.hp = 1e9; const L0 = G.L; L0.seen && L0.seen.fill(1); A.floorT = 400;
  L0.ents.forEach(e => { if (e.kind === 'mon' && !e.fort && e.side !== 0) { e.dead = true; e.deathT = 0.01; } }); L0.spawns = [];
  A.toggle(true); const st = new Set(); let refill = 0;
  for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 500)); st.add(A.state); if (L0.spawns.length || L0.ents.some(e => e.kind === 'mon' && !e.dead && !e.fort && e.side !== 0)) refill++; }
  A.toggle(false); return { same: G.L === L0, city: G.L.city, states: [...st], refill, sp0: (L0._sp0 || []).length }; });
ok(f.same && f.sp0 > 0, 'farm mode stays on the same map (no re-entry reset) ' + JSON.stringify(f));
ok(f.refill > 0 && f.states.some(s => /附近練功|戰鬥|追擊|撿/.test(s)), 'farm mode refills enemies nearby and keeps fighting ' + JSON.stringify(f));
// 直接攻打敵城：在自己的城（四周都是自己的城也一樣）會往敵城走，不會因為等級差退回
const p = await ev(async () => { const S = Sango, G = S.G, A = S.Auto, C = S.Conq, q = C.ensure(G.hero); A.cfg().mode = 'push'; G.me.maxHp = G.me.hp = 1e9; G.L.seen && G.L.seen.fill(1); A.floorT = 400;
  const c0 = G.L.city; A.toggle(true); const trip = [c0], st = new Set();
  for (let i = 0; i < 300; i++) { await new Promise(r => setTimeout(r, 500)); st.add(A.state); const c = G.L.city; if (c !== trip[trip.length - 1]) trip.push(c); if (q.own[c] !== q.fac) break; }
  A.toggle(false); const last = trip[trip.length - 1]; return { trip, enemy: q.own[last] !== q.fac, states: [...st].slice(0, 8) }; });
ok((p.trip.length >= 2 && p.enemy) || (p.states.some(s => /^進軍/.test(s)) && p.states.some(s => /回城|整補/.test(s))), 'push mode marches to an enemy city (or is out resupplying) ' + JSON.stringify(p));
ok(!p.states.some(s => /重刷|回城練功/.test(s)), 'push mode never re-enters or retreats for level ' + JSON.stringify(p.states));
await ev(() => { const S = Sango; S.Auto.toggle(false); }); 
const ui = await ev(() => { const S = Sango; S.Auto.toggle(true); S.Auto.toggle(false); return [...document.querySelectorAll('select, option')].map(o => o.textContent).filter(t => /直接前往敵城|在周圍練功/.test(t)).length; });
ok(!errs.length, 'no page errors ' + errs.slice(0, 4).join(' | '));
await b.close();
