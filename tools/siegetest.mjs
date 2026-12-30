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
// 沒有營地 + 守城戰：node tools/siegetest.mjs [截圖資料夾]
const ev = (f, ...a) => page.evaluate(f, ...a);
await page.goto('http://local.test/index.html'); await wait(800);
await ev(() => { const S = Sango; const h = S.newHero('guardian', '曹安'); h.lvl = 30; S.startGame(11, h); window._ohd = S.G.onHeroDeath; });
await wait(1500);
const s0 = await ev(() => { const S = Sango, G = S.G, L = G.L; return { town: G.town, city: L.city, market: S.market(), npcs: L.objs.filter(o => o.kind === 'npc').map(o => o.npc) }; });
ok(s0.town === null && s0.city && s0.market, 'no camp, start in own city ' + JSON.stringify(s0));
ok(['shop', 'smith', 'gamble', 'stash', 'shared'].every(n => s0.npcs.includes(n)), 'city has all services ' + s0.npcs.join(','));
// R 回城：在敵城按 → 回到最近的我軍城
await ev(() => Sango.Conq.go('wan', 'xuchang', true)); await wait(400);
ok(await ev(() => !Sango.market()), 'enemy city is not a market');
await ev(() => Sango.G.api.townPortal()); await wait(500);
ok(await ev(() => Sango.market() && Sango.G.L.city !== 'wan'), 'R returns to own city: ' + await ev(() => Sango.G.L.city));
// 拿下宛當守城目標
await ev(() => { Sango.Conq.go('wan', 'xuchang', true); Sango.Conq.capture('wan'); Sango.Siege._reset(); Sango.Conq.go('xuchang'); }); await wait(500);
const foe = await ev(() => { const q = Sango.G.hero.conq; return Sango.Conq.ADJ.wan.map(n => q.own[n]).find(f => f !== q.fac) || Object.keys(Sango.Conq.FACTIONS).find(f => f !== q.fac); });
ok(await ev(f => Sango.Conq.siegeHook(f, 'wan'), foe), 'siege alarm raised by ' + foe);
await wait(1000); await shot('alarm');
await wait(4000); await ev(() => Sango.Siege.choose('hold')); await wait(600);
const s1 = await ev(() => { const S = Sango, G = S.G; return { city: G.L.city, active: S.Siege.active(), foes: G.L.ents.filter(e => e.siege && !e.dead).length }; });
ok(s1.city === 'wan' && s1.active && s1.foes >= 5, 'jumped to siege ' + JSON.stringify(s1));
const gc = await ev(() => { const L = Sango.G.L; return { closed: L.fortGates.every(g => g.tiles.every(t => L.tiles[t] === 2)), gates: L.ents.filter(e => e.fort === 'gate' && e.mine && !e.dead).length, towers: L.ents.filter(e => e.fort === 'tower' && e.mine && !e.dead).length }; });
ok(gc.closed && gc.gates === 4 && gc.towers >= 8, 'own gates closed, our towers manned ' + JSON.stringify(gc));
await ev(() => { const G = Sango.G; G.me.maxHp = G.me.hp = 1e8; window._k0 = G.L.ents.filter(e => e.siege && !e.dead).length; });
for (let k = 0; k < 12 && await ev(() => Sango.G.L.fortGates.every(g => !g.ent || g.ent.hp >= g.ent.maxHp)); k++) await wait(1500);
await wait(1500); await shot('ram');
const rm = await ev(() => { const L = Sango.G.L; const g = L.fortGates.map(g => g.ent ? g.ent.hp / g.ent.maxHp : 0); return { gateMin: Math.min(...g), left: L.ents.filter(e => e.siege && !e.dead).length, k0: window._k0, broken: L.fortGates.some(g => g.broken) }; });
ok(rm.gateMin < 1 || rm.broken, 'attackers ram the gate ' + JSON.stringify(rm));
const hp0 = await ev(() => Sango.G.L.ents.filter(e => e.siege && !e.dead).reduce((a, e) => a + e.hp, 0));
await wait(5000);
const hp1 = await ev(() => Sango.G.L.ents.filter(e => e.siege).reduce((a, e) => a + Math.max(0, e.dead ? 0 : e.hp), 0));
ok(hp1 < hp0 * 0.95, 'our towers shoot the attackers ' + Math.round(hp0) + ' -> ' + Math.round(hp1));
await shot('siege');
// 一路殺光三波
const gold0 = await ev(() => Sango.G.hero.gold);
for (let k = 0; k < 40 && await ev(() => Sango.Siege.active()); k++) {
  await ev(() => { const S = Sango, G = S.G; G.me.hp = G.me.maxHp; G.L.ents.filter(e => e.siege && !e.dead).forEach(e => S.hit(G.me, e, { phys: 1e9 }, {})); S.Siege._skip(30); });
  await wait(400);
}
ok(await ev(() => !Sango.Siege.active()) && await ev(g => Sango.G.hero.gold > g, gold0) && await ev(() => Sango.G.hero.conq.own.wan === Sango.G.hero.conq.fac), 'siege won, city kept, reward paid');
ok(await ev(() => { const L = Sango.G.L; return L.fortGates.every(g => g.tiles.every(t => L.tiles[t] === 0)); }), 'gates reopen after victory');
// 再來一次：主角戰死 → 失守、在別的我軍城重整
await ev(f => { Sango.Siege._force(f, 'wan'); }, foe); await wait(800); await ev(() => Sango.Siege.choose('hold'));
ok(await ev(() => Sango.Siege.active()), 'second siege started');
await ev(() => { const G = Sango.G; G.me.hp = 0; G.me.dead = true; G.onHeroDeath = window._ohd; G.onHeroDeath(); });
await wait(4500);
const s2 = await ev(() => { const S = Sango, G = S.G, q = G.hero.conq; return { wan: q.own.wan, fac: q.fac, at: G.L.city, mine: q.own[G.L.city] === q.fac, active: S.Siege.active() }; });
ok(s2.wan !== s2.fac && s2.at !== 'wan' && s2.mine && !s2.active, 'lost city, respawned elsewhere ' + JSON.stringify(s2));
ok(errs.length === 0, 'no errors ' + errs.slice(0, 5).join(' | '));
await b.close();
