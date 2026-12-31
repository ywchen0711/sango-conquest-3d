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
await ev(() => { const S = Sango; const h = S.newHero('guardian', '韓昭'); h.lvl = 30; h.fac = 'guardian'; S.startGame(11, h); S.G.onHeroDeath = () => {}; });
await wait(1200);
const tries = [];
let L1 = null;
for (const city of ['puyang', 'wan', 'luoyang', 'xiangyang', 'chenliu', 'xuchang', 'puyang', 'luoyang']) {
  const r = await ev((city) => { const S = Sango, G = S.G; if (!S.Conq.ADJ[city]) return { city, n: -1 }; S.Lairs.P.camp = 1; S.Lairs.P.cave = 1; S.Elites.wanderP = 0; S.Elites.raidP = 0; const fromC = S.Conq.ADJ[city].find(n => G.hero.conq.own[n] === G.hero.conq.fac) || null; S.Conq.go(city, fromC, true); const L = G.L;
    const d = L.dist(Math.floor(L.w / 2), Math.floor(L.h / 2) + 2), gatesOk = Object.values(L.gates).filter(g => L.reach0 ? L.reach0[g.y * L.w + g.x] >= 0 : 1).every(g => d[g.y * L.w + g.x] >= 0);
    return { city: L.city, n: (L.lairs || []).length, kinds: (L.lairs || []).map(a => a.kind + ':' + a.name + ':' + (a.ents || []).length), gatesOk, mlvl: L.mlvl, lv: (L.lairs || []).map(a => Math.max(...a.ents.map(e => e.lvl || e.mlvl || 0))) }; }, city);
  tries.push({ city: r.city, n: r.n });
  if (r.n === 2) { L1 = r; break; }
}
ok(L1 && L1.gatesOk && L1.kinds.every(k => +k.split(':')[2] >= 7), 'a city map gets a bandit camp and a cave with enemies, gates still reachable ' + JSON.stringify(tries));
ok(L1 && L1.lv.every(v => v >= L1.mlvl + 8), 'lair enemies are higher level than the city ' + JSON.stringify(L1 && { mlvl: L1.mlvl, lv: L1.lv }));
if (!L1) { console.log('FAIL no map with both lairs'); await b.close(); process.exit(1); }
const c1 = await ev(() => { const S = Sango, G = S.G, L = G.L, camp = L.lairs.find(a => a.kind === 'camp'); const me = G.me; me.x = camp.x + 0.5; me.y = camp.y + 0.5 + camp.r + 2.5; const g0 = G.hero.gold; G.interact(camp.chest); return { open: !!camp.chest.open, gold: G.hero.gold - g0, elites: camp.ents.filter(e => e.champion || e.unique).length, boss: (camp.ents.find(e => e.lairBoss) || {}).name }; });
ok(!c1.open && c1.elites >= 4 && /頭目|寨主/.test(c1.boss || ''), 'camp chest is locked until cleared; camp has elites and a chief ' + JSON.stringify(c1));
await ev(() => { const S = Sango, W3 = S.W3; W3.setAng(0.5, true); }); await wait(700); await shot('lair-camp');
const v1 = await ev(() => { const S = Sango, G = S.G, L = G.L, cave = L.lairs.find(a => a.kind === 'cave'), inn = L.objs.find(o => o.kind === 'cavein'), out = L.objs.find(o => o.kind === 'caveout');
  const reachIn = L.reach[Math.floor(cave.inP.y) * L.w + Math.floor(cave.inP.x)]; G.interact(inn); const me = G.me; const inside = Math.hypot(me.x - cave.inP.x, me.y - cave.inP.y) < 0.6; G.interact(out); const back = Math.hypot(me.x - inn.x, me.y - inn.y) < 2; G.interact(inn);
  return { reachIn, inside, back }; });
ok(v1.reachIn < 0 && v1.inside && v1.back, 'cave is sealed; the entrance takes you in and back out ' + JSON.stringify(v1));
await wait(600); await shot('lair-cave');
const k1 = await ev(async () => { const S = Sango, G = S.G, L = G.L, h = G.hero; const out = {};
  for (const lair of L.lairs) { const g0 = h.gold; lair.ents.forEach(e => { if (!e.dead) S.hit(G.me, e, { phys: 1e13 }, {}); }); await new Promise(r => setTimeout(r, 1500)); out[lair.kind] = { done: !!lair.done, gold: h.gold - g0 }; }
  const camp = L.lairs.find(a => a.kind === 'camp'); G.interact(camp.chest); out.chestOpen = !!camp.chest.open; return out; });
ok(k1.camp.done && k1.cave.done && k1.camp.gold > 200 && k1.cave.gold > 200 && k1.chestOpen, 'clearing a lair pays out and unlocks the chest ' + JSON.stringify(k1));
// 大中小寨：大寨約小寨 16 倍大，敵人更多更強
const sz = await ev(() => { const S = Sango, G = S.G, C = S.Conq, out = {}; S.Lairs.P.cave = 0;
  for (const s of ['small', 'mid', 'big']) { S.Lairs.force = s; let L = null; for (const id of ['puyang', 'xuchang', 'luoyang', 'ye']) { L = C.make(id, 0); if (L.lairs[0] && L.lairs[0].size === s) break; }
    const a = L.lairs[0]; if (!a || a.size !== s) { out[s] = null; continue; } L.city = L.city || 'x'; L.lairSpawned = 0; G.L.ents = G.L.ents; const keep = G.L; S.Lairs.spawn(L);
    const boss = a.ents.find(e => e.lairBoss); out[s] = { side: a.r * 2 + 1, n: a.ents.length, lt: a.ents.filter(e => /副頭目/.test(e.name)).length, lv: a.lv, bossHp: Math.round(boss.maxHp), chests: a.chests.length, boss: boss.name }; }
  S.Lairs.force = null; return out; });
const ar = sz.small && sz.big ? (sz.big.side / sz.small.side) ** 2 : 0;
ok(sz.small && sz.mid && sz.big && ar > 14 && ar < 17 && sz.big.n > sz.mid.n && sz.mid.n > sz.small.n && sz.big.lv > sz.mid.lv && sz.mid.lv > sz.small.lv && sz.big.bossHp > sz.small.bossHp * 1.8 && sz.big.lt >= 4 && /寨主/.test(sz.big.boss), 'small / mid / big camps: big is ~16x the area with more, stronger enemies ' + JSON.stringify({ area: +ar.toFixed(1), ...sz }));
ok(!errs.length, 'no page errors ' + errs.slice(0, 4).join(' | '));
await b.close();
