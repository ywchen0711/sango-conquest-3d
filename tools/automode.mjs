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
// 在我方城池練功：先開戰爭迷霧
const f1 = await ev(async () => { const S = Sango, G = S.G, A = S.Auto; A.cfg().mode = 'farm'; G.me.maxHp = G.me.hp = 1e9; const L = G.L; const n0 = L.seen.reduce((a, v) => a + (v ? 1 : 0), 0);
  A.toggle(true); const st = new Set(); for (let i = 0; i < 24; i++) { await new Promise(r => setTimeout(r, 500)); st.add(A.state); } A.toggle(false);
  return { n0, n1: L.seen.reduce((a, v) => a + (v ? 1 : 0), 0), states: [...st] }; });
ok(f1.n1 > f1.n0 + 200 || f1.states.some(s => /剿山寨|戰鬥中/.test(s)), 'farm mode explores the fog of war ' + JSON.stringify(f1));
// 地圖開完：去剿山寨、打在野武將
const f2 = await ev(async () => { const S = Sango, G = S.G, A = S.Auto, L = G.L; L.seen.fill(1); A.ft = null;
  const t = L.ents.filter(e => !e.dead && (e.lair || e.wild) && !S.Auto._tooStrong?.(e)); A.toggle(true); const st = new Set(); for (let i = 0; i < 16; i++) { await new Promise(r => setTimeout(r, 500)); st.add(A.state); } A.toggle(false);
  return { targets: t.length, states: [...st] }; });
ok(f2.targets === 0 || f2.states.some(s => /剿山寨|戰鬥|追擊/.test(s)), 'farm mode hunts camps and wild generals once the map is open ' + JSON.stringify(f2));
// 沒事做了：換到別座我方城池
const f3 = await ev(async () => { const S = Sango, G = S.G, A = S.Auto, C = S.Conq, q = C.ensure(G.hero), L0 = G.L, c0 = L0.city;
  L0.seen.fill(1); A.ft = null; L0.ents.forEach(e => { if (e.kind === 'mon' && !e.fort && e.side !== 0) { e.dead = true; e.deathT = 0.01; } }); L0.spawns = []; L0._sp0 = []; await new Promise(r => setTimeout(r, 300)); L0.items.length = 0; G.pending = null;
  A.toggle(true); A.postFog = 200; const st = new Set(); let moved = null;
  for (let i = 0; i < 60; i++) { await new Promise(r => setTimeout(r, 500)); st.add(A.state); if (G.L.city !== c0) { moved = G.L.city; break; } }
  A.toggle(false); return { c0, moved, mine: moved ? q.own[moved] === q.fac : null, states: [...st].slice(0, 8), fogDone: !!(q.fogDone || {})[c0] }; });
ok(f3.moved && f3.mine && f3.fogDone, 'farm mode teleports to another own city when this one is done ' + JSON.stringify(f3));
// 不在原地繞：20 秒沒移動也沒經驗 → 放棄目標
const f4 = await ev(async () => { const S = Sango, G = S.G, A = S.Auto, me = G.me; G.L.ents.forEach(e => { if (e.kind === 'mon' && e.side !== 0 && !e.fort) { e.dead = true; e.gone = 1; } }); G.L.items.length = 0; G.pending = null; A.toggle(true); await new Promise(r => setTimeout(r, 600));
  const fx = me.x, fy = me.y, hold = setInterval(() => { me.x = fx; me.y = fy; }, 16); const msgs = []; const m0 = G.msg; G.msg = (t, c) => { msgs.push(t); return m0(t, c); };
  if (A.wd) { A.wd.x = fx; A.wd.y = fy; A.wd.t = 19.5; } await new Promise(r => setTimeout(r, 2500)); clearInterval(hold); G.msg = m0; A.toggle(false);
  return { stuckMsg: msgs.some(t => /卡住了/.test(t)), n: A.wd ? A.wd.n : null }; });
ok(f4.stuckMsg, 'farm mode gives up a target instead of circling in place ' + JSON.stringify(f4));
// 直接攻打敵城：在自己的城（四周都是自己的城也一樣）會往敵城走，不會因為等級差退回
const p = await ev(async () => { const S = Sango, G = S.G, A = S.Auto, C = S.Conq, q = C.ensure(G.hero); A.cfg().mode = 'push'; G.me.maxHp = G.me.hp = 1e9; G.L.seen && G.L.seen.fill(1); A.floorT = 400;
  const c0 = G.L.city; A.toggle(true); const trip = [c0], st = new Set();
  for (let i = 0; i < 300; i++) { await new Promise(r => setTimeout(r, 500)); st.add(A.state); const c = G.L.city; if (c !== trip[trip.length - 1]) trip.push(c); if (q.own[c] !== q.fac) break; }
  A.toggle(false); const last = trip[trip.length - 1]; return { trip, enemy: q.own[last] !== q.fac, states: [...st].slice(0, 8) }; });
ok((p.trip.length >= 2 && p.enemy) || (p.states.some(s => /^進軍/.test(s)) && p.states.some(s => /回城|整補/.test(s))), 'push mode marches to an enemy city (or is out resupplying) ' + JSON.stringify(p));
ok(!p.states.some(s => /重刷|回城練功/.test(s)), 'push mode never re-enters or retreats for level ' + JSON.stringify(p.states));
await ev(() => { const S = Sango; S.Auto.toggle(false); }); 
const ui = await ev(() => { const S = Sango; S.Auto.toggle(true); S.Auto.toggle(false); return [...document.querySelectorAll('select, option')].map(o => o.textContent).filter(t => /直接前往敵城|在我方城池練功/.test(t)).length; });
ok(!errs.length, 'no page errors ' + errs.slice(0, 4).join(' | '));
await b.close();
