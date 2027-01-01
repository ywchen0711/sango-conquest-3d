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
const shot = async n => { if (shots) await page.screenshot({ path: path.join(shots, n + '.png') }); };
// 城防、五百武將、駐守、重生：node tools/forttest.mjs [截圖資料夾]
const ev = (f, ...a) => page.evaluate(f, ...a);
await page.goto('http://local.test/index.html'); await wait(800);
await ev(() => { const S = Sango; const h = S.newHero('guardian', '曹安'); h.lvl = 30; S.startGame(11, h); window._ohd = S.G.onHeroDeath; });
await wait(1500);
ok(await ev(() => Sango.Roster.count) >= 500, 'roster has ' + await ev(() => Sango.Roster.count) + ' generals');
await ev(() => Sango.Conq.go('wan', 'xuchang', true)); await wait(800);
const f1 = await ev(() => { const L = Sango.G.L, me = Sango.G.me, d = L.dist(me.x, me.y);
  return { gates: L.fortGates.length, gateEnts: L.ents.filter(e => e.fort === 'gate' && !e.dead).length, towers: L.ents.filter(e => e.fort === 'tower').length,
    centerReach: d[Math.floor(L.center.y) * L.w + Math.floor(L.center.x)], deps: L.ents.filter(e => e.deputy).map(e => e.deputy), boss: Sango.Conq.general(Sango.G.hero.conq.own.wan, 'wan') }; });
ok(f1.gates === 4 && f1.gateEnts === 4 && f1.towers >= 4, 'gates/towers ' + JSON.stringify(f1));
ok(f1.centerReach < 0, 'city center blocked until a gate breaks');
ok(f1.deps.length >= 1 && !f1.deps.includes(f1.boss), 'deputies ' + f1.deps.join('、') + '，主將 ' + f1.boss);
await shot('gate');
// 器械攻擊（測試時城門、器械打不壞：武將用共同公式後很快就會把箭樓拆掉）
await ev(() => { const L = Sango.G.L; L.ents.forEach(e => { if (e.fort) { e._mh = e.maxHp; e.maxHp = e.hp = 1e12; } }); });
const t0 = await ev(() => { const S = Sango, G = S.G, L = G.L, t = L.ents.find(e => e.ftype); G.me.x = t.x + 3; G.me.y = t.y + 0.5; window._th = 0; const h0 = S.hit; S.hit = function (src, tg) { if (src && src.fort && tg === G.me) window._th++; return h0.apply(this, arguments); }; G.onHeroDeath = () => {}; return t.ftype; });
await wait(6000);
ok(await ev(() => window._th) >= 2, 'tower (' + t0 + ') hits the hero ' + await ev(() => window._th) + ' times in 6s');
await ev(() => { Sango.G.L.ents.forEach(e => { if (e.fort && e._mh) { e.maxHp = e._mh; e.hp = e._mh; } }); });
// 打破城門
await ev(() => { const S = Sango, G = S.G, g = G.L.ents.find(e => e.fort === 'gate'); G.me.x = g.x; G.me.y = g.y + (g.fgate.side === 'n' ? -1.5 : 1.5); g.hp = 1; S.hit(G.me, g, { phys: 1e6 }, {}); });
await wait(500);
const f2 = await ev(() => { const L = Sango.G.L, g0 = L.fortGates.find(g => g.broken), d = L.dist(Math.floor(g0.x), Math.floor(g0.y)); return { broken: L.fortGates.filter(g => g.broken).length, reach: d[Math.floor(L.center.y) * L.w + Math.floor(L.center.x)] }; });
ok(f2.broken === 1 && f2.reach >= 0, 'gate broken -> center reachable ' + JSON.stringify(f2));
// 城牆各有特色
const walls = {};
for (const c of ['xiangyang', 'xinye', 'jianning', 'luoyang']) { await ev(id => Sango.Conq.go(id, null, true), c); await wait(400);
  walls[c] = await ev(() => { const L = Sango.G.L, cx = Math.floor(L.w / 2), cy = Math.floor(L.h / 2), i = (cy - 8) * L.w + cx - 4, m = (cy - 10) * L.w + cx - 4; return { mat: L.mat[i], h: L.z[i] - L.fortCz, moat: L.mat[m] === Sango.Relief.M.water, towers: L.ents.filter(e => e.fort === 'tower').map(e => e.ftype).filter((v, i, a) => a.indexOf(v) === i) }; }); }
ok(new Set(Object.values(walls).map(w => w.mat)).size >= 3 && walls.xiangyang.moat && !walls.xinye.moat, 'walls differ ' + JSON.stringify(walls));
await shot('xiangyang');
// 攻下：城門開、器械撤
await ev(() => Sango.Conq.go('wan', 'xuchang', true)); await wait(400);
await ev(() => Sango.Conq.capture('wan')); await wait(300);
await wait(500);
const cp = await ev(() => { const L = Sango.G.L; return { hostile: L.ents.filter(e => e.fort && !e.dead && e.side !== 0).length, ally: L.ents.filter(e => e.fort === 'tower' && !e.dead && e.mine).length, open: L.fortGates.every(g => g.tiles.every(t => L.tiles[t] === 0)) }; });
ok(cp.hostile === 0 && cp.ally >= 8 && cp.open, 'capture: gates open, our towers replace theirs ' + JSON.stringify(cp));
// 駐守
await ev(() => { const S = Sango, q = S.Off.ensure(S.G.hero); q.post = q.post || {}; q.post[q.field[0] || q.have[0]] = 'wan'; S.Garrison.guards(S.G.L, true); });
await wait(300);
await ev(() => { const G = Sango.G, e = G.L.ents.find(e => e.post && !e.dead), L = G.L; for (let r = 30; r > 12; r--) for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const x = e.post.x + dx, y = e.post.y + dy; if (!L.solid(x, y) && !window._mv) { G.me.x = x; G.me.y = y; window._mv = 1; } } });
await wait(3000);
const gd = await ev(() => { const G = Sango.G, e = G.L.ents.find(e => e.post && !e.dead); return e && { name: e.general, off: Math.hypot(e.x - e.post.x, e.y - e.post.y), fromHero: Math.hypot(e.x - G.me.x, e.y - G.me.y), mul: Sango.Conq.defMul('wan') }; });
ok(gd && gd.off < 7.5 && gd.fromHero > 12 && gd.mul < 1, 'guard stays at post ' + JSON.stringify(gd));
// 重生：在敵城倒下 → 最近的我軍城
await ev(() => Sango.Conq.go('luoyang', 'wan', true)); await wait(400);
await ev(() => { const G = Sango.G; G.me.hp = 0; G.me.dead = true; G.onHeroDeath = window._ohd; G.onHeroDeath(); });
await wait(3500);
const rs = await ev(() => Sango.G.L.city);
ok(await ev(c => Sango.G.hero.conq.own[c] === Sango.G.hero.conq.fac && Sango.Conq.ADJ.luoyang.includes(c), rs), 'respawned in nearest own city (next to 洛陽): ' + rs);
ok(errs.length === 0, 'no errors ' + errs.slice(0, 5).join(' | '));
await b.close();
