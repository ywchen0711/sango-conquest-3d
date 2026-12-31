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
await ev(() => { const S = Sango; const h = S.newHero('guardian', '曹安'); h.lvl = 30; S.startGame(11, h); S.G.onHeroDeath = () => {}; S.G.me.maxHp = S.G.me.hp = 1e9; });
await wait(1500);
const sig = `(() => { const L = Sango.G.L; let s = 0; for (let i = 0; i < L.z.length; i += 7) s = (s * 31 + (L.z[i] | 0) + (L.tiles[i] | 0) * 7) >>> 0; return { s, w: L.w, h: L.h, props: L.props.length, lairs: (L.lairs || []).map(l => l.x + ',' + l.y).join('|') }; })()`;
// 地形固定：同一座城進出兩次（中間去別的城）地形一樣
const t = await ev(async (sig) => { const S = Sango, G = S.G, C = S.Conq, q = C.ensure(G.hero); const home = G.L.city, other = C.mine(G.hero).find(k => k !== home);
  const a = eval(sig); C.go(other); await new Promise(r => setTimeout(r, 900)); C.go(home); await new Promise(r => setTimeout(r, 900)); const b = eval(sig);
  C.go(home, null, true); await new Promise(r => setTimeout(r, 900)); const c = eval(sig); return { a, b, c, seed: q.mapSeed, home, other }; }, sig);
ok(t.seed && JSON.stringify(t.a) === JSON.stringify(t.b) && JSON.stringify(t.a) === JSON.stringify(t.c), 'same city has the same terrain, props and camps every time ' + JSON.stringify(t));
// 迷霧保留、清掉的敵軍不會回來
const f = await ev(async () => { const S = Sango, G = S.G, C = S.Conq, L = G.L, home = L.city, other = C.mine(G.hero).find(k => k !== home);
  for (let i = 0; i < L.seen.length; i += 3) L.seen[i] = 1; const seen0 = L.seen.reduce((a, v) => a + v, 0);
  const sp = L.spawns.find(s => !s.sideBoss && !s.cityBoss); const key = sp.type + '@' + sp.x + ',' + sp.y; L.spawns = L.spawns.filter(s => s !== sp);
  L.ents.forEach(e => { if (e.kind === 'mon' && Math.abs(e.x - sp.x) < 9 && Math.abs(e.y - sp.y) < 9) { e.dead = true; e.deathT = 0.01; } });
  C.go(other); await new Promise(r => setTimeout(r, 900)); C.go(home); await new Promise(r => setTimeout(r, 900));
  const L2 = G.L, seen1 = L2.seen.reduce((a, v) => a + v, 0), back = L2.spawns.some(s => s.type + '@' + s.x + ',' + s.y === key);
  return { seen0, seen1, back, key }; });
ok(f.seen1 >= f.seen0, 'explored fog is kept ' + JSON.stringify(f));
ok(!f.back, 'a cleared enemy group does not come back ' + JSON.stringify(f));
// 敵城：打破的城門、拆掉的器械、帥旗、士氣都保留
const e = await ev(async () => { const S = Sango, G = S.G, C = S.Conq, q = C.ensure(G.hero), home = G.L.city;
  const tgt = C.ADJ[home].find(n => q.own[n] !== q.fac); C.go(tgt, home); await new Promise(r => setTimeout(r, 2500)); const L = G.L;
  const aliveT = () => G.L.ents.filter(e => e.fort && e.fort !== 'gate' && !e.dead).length, aliveB = () => G.L.ents.filter(e => e.siegeObj === 'banner' && !e.dead).length; const t0 = aliveT(), b0 = aliveB();
  const g = (L.fortGates || []).find(g => !g.mine); if (g) S.Fort.breakGate(L, g);
  const tw = L.ents.filter(e => e.fort && e.fort !== 'gate' && !e.dead).slice(0, 2); tw.forEach(e => { e.dead = true; e.deathT = 0.01; });
  const bn = L.ents.find(e => e.siegeObj === 'banner' && !e.dead); if (bn) { bn.dead = true; bn.deathT = 0.01; } if (L.assault) L.assault.morale = 55;
  const want = { gate: g && g.side, tw: tw.length, bn: !!bn };
  C.go(home); await new Promise(r => setTimeout(r, 900)); C.go(tgt, home); await new Promise(r => setTimeout(r, 4000)); const L2 = G.L;
  const g2 = (L2.fortGates || []).find(x => x.side === want.gate);
  return { want, t0, b0, t1: aliveT(), b1: aliveB(), gateBroken: !!(g2 && g2.broken), towersDead: t0 - aliveT(), bannerDead: b0 - aliveB(), mor: L2.assault && Math.round(L2.assault.morale), tgt }; });
ok(e.gateBroken && e.towersDead >= e.want.tw && (!e.want.bn || e.bannerDead >= 1) && e.mor <= 55, 'enemy city keeps broken gate, towers, banner and morale ' + JSON.stringify(e));
// 換了主人：城防重來，迷霧還在
const o = await ev(async (tgt) => { const S = Sango, G = S.G, C = S.Conq, q = C.ensure(G.hero), home = C.mine(G.hero)[0];
  C.go(home); await new Promise(r => setTimeout(r, 900)); const prev = q.own[tgt]; const other = Object.keys(C.FACTIONS).find(f => f !== q.fac && f !== prev); q.own[tgt] = other;
  C.go(tgt, C.ADJ[tgt].find(n => q.own[n] === q.fac)); await new Promise(r => setTimeout(r, 3500)); const L = G.L;
  return { gate: (L.fortGates || []).some(g => g.broken), alive: L.ents.filter(e => e.fort && e.fort !== 'gate' && !e.dead).length, seen: L.seen.reduce((a, v) => a + v, 0) }; }, e.tgt);
ok(!o.gate && o.alive > 0, 'a city that changed owner gets fresh defenses ' + JSON.stringify(o));
// 存檔裡有資料
const s = await ev(() => { const q = Sango.G.hero.conq; Sango.G.save(); return { seed: !!q.mapSeed, n: Object.keys(q.mst || {}).length, size: JSON.stringify(q.mst || {}).length }; });
ok(s.seed && s.n >= 2, 'map state saved in the hero save ' + JSON.stringify(s));
ok(!errs.length, 'no page errors ' + errs.slice(0, 4).join(' | '));
await b.close();
