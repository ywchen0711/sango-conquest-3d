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
// 守城戰：選擇死守／出城、敵將（先鋒、主將、主公）、出城口、斬主將全軍潰逃。node tools/sortietest.mjs [截圖資料夾]
const ev = (f, ...a) => page.evaluate(f, ...a);
await page.goto('http://local.test/index.html'); await wait(800);
await ev(() => { const S = Sango; const h = S.newHero('guardian', '曹安'); h.lvl = 30; S.startGame(11, h); S.G.onHeroDeath = () => {}; });
await wait(1200);
await ev(() => { Sango.Conq.go('wan', 'xuchang', true); Sango.Conq.capture('wan'); Sango.Siege._reset(); Sango.Conq.go('xuchang'); }); await wait(500);
const foe = await ev(() => { const q = Sango.G.hero.conq; return Sango.Conq.ADJ.wan.map(n => q.own[n]).find(f => f !== q.fac) || Object.keys(Sango.Conq.FACTIONS).find(f => f !== q.fac); });
await ev(() => { window._real = Sango.G.hero; window._orig = { city: Sango.G.L.city, x: Sango.G.me.x, y: Sango.G.me.y }; });
await ev(f => Sango.Siege._force(f, 'wan'), foe); await wait(1200);
const c0 = await ev(() => { const S = Sango, G = S.G, c = S.Siege.ctl(); return { ctl: !!c, name: G.hero.name, real: window._real.name, same: G.hero === window._real, city: G.L.city, cls: G.hero.cls, lv: G.hero.lvl, skills: Object.keys(G.hero.skills).length }; });
ok(c0.ctl && !c0.same && c0.name !== c0.real && c0.city === 'wan' && c0.skills > 0, 'defense: player now controls the city general, hero stays behind ' + JSON.stringify(c0));
const c1 = await ev(() => { const el = document.getElementById('sgchoice'); return { ui: !!el, txt: el && el.textContent.slice(0, 60), foes: Sango.G.L.ents.filter(e => e.siege && !e.dead).length, sally: Sango.G.L.objs.filter(o => o.kind === 'sally').length }; });
ok(c1.ui && c1.foes === 0 && c1.sally >= 6, 'choice dialog shown, waves wait, sally drums placed ' + JSON.stringify(c1));
await shot('s-choice');
// 出城迎戰
await ev(() => { document.querySelector('#sgchoice [data-m="sortie"]').click(); }); await wait(600);
const c2 = await ev(() => { const S = Sango, G = S.G, L = G.L, me = G.me, cx = Math.floor(L.w / 2) + .5, cy = Math.floor(L.h / 2) + .5; return { mode: S.Siege.info().mode, outside: Math.max(Math.abs(me.x - cx), Math.abs(me.y - cy)) > 8.5, ui: !!document.getElementById('sgchoice') }; });
ok(c2.mode === 'sortie' && c2.outside && !c2.ui, 'sortie puts the hero outside the walls ' + JSON.stringify(c2));
await ev(() => { const G = Sango.G; G.me.maxHp = G.me.hp = 1e9; window._log = []; const m0 = G.msg; G.msg = function (t) { window._log.push(t); return m0.apply(this, arguments); }; window._hpi = setInterval(() => { G.me.hp = G.me.maxHp; }, 100); });
await ev(() => Sango.Siege._skip(17)); await wait(1500);
const c3 = await ev(() => { const S = Sango, L = S.G.L, gens = L.ents.filter(e => e.siegeGen && !e.dead), sol = L.ents.find(e => e.siege && !e.siegeGen && !e.dead);
  return { gens: gens.map(g => ({ n: g.name, role: g.siegeGen, hpx: sol ? +(g.maxHp / sol.maxHp).toFixed(1) : 0, mv: S.Gens.movesOf(g.tag) })), rams: L.ents.filter(e => e.ramer && !e.dead).length, bar: (document.getElementById('siegebar') || {}).textContent || '' }; });
ok(c3.gens.length >= 2 && c3.gens.some(g => g.role === 'main') && c3.gens.every(g => g.hpx >= 1.5) && c3.rams === 0 && c3.bar.includes('敵將'), 'vanguard + main general (strong, with moves), no rams in sortie ' + JSON.stringify(c3));
// 敵將會放招
const c4 = await ev(async () => { const S = Sango, G = S.G, L = G.L, me = G.me, m = L.ents.find(e => e.siegeGen === 'main' && !e.dead); let tele = 0; for (let i = 0; i < 40; i++) { me.x = m.x + 3; me.y = m.y; m.awake = true; await new Promise(r => setTimeout(r, 200)); if ((L.teles || []).length) tele++; } return { tele, moves: m.sgMoves }; });
ok(c4.tele > 2, 'main general casts signature moves ' + JSON.stringify(c4));
await shot('s-field');
// 斬主將 → 全軍潰逃、勝利、賞賜加倍
const c5 = await ev(async () => { const S = Sango, G = S.G, L = G.L, g0 = G.hero.gold, left0 = L.ents.filter(e => e.siege && !e.dead).length;
  L.ents.filter(e => (e.siegeGen === 'main' || e.siegeGen === 'lord') && !e.dead).forEach(e => S.hit(G.me, e, { phys: 1e12 }, {})); await new Promise(r => setTimeout(r, 1200));
  return { left0, active: S.Siege.active(), gold: G.hero.gold - g0, own: G.hero.conq.own.wan === G.hero.conq.fac, log: window._log.slice(-6) }; });
ok(!c5.active && c5.left0 > 3 && c5.own, 'killing the main general routs the army ' + JSON.stringify(c5));
await wait(3500);
const c5b = await ev(() => { const S = Sango, G = S.G; return { back: G.hero === window._real, city: G.L.city, orig: window._orig.city, d: Math.hypot(G.me.x - window._orig.x, G.me.y - window._orig.y), ctl: !!S.Siege.ctl(), saved: JSON.parse(localStorage.getItem('sgcq3d-slot-11') || '{}').name }; });
ok(c5b.back && c5b.city === c5b.orig && c5b.d < 1.5 && !c5b.ctl, 'after the battle control returns to the hero where they stood ' + JSON.stringify(c5b));
// 死守模式：出城口來回
await ev(f => Sango.Siege._force(f, 'wan'), foe); await wait(1200);
await ev(() => Sango.Siege.choose('hold')); await wait(300);
const c6 = await ev(() => { const S = Sango, G = S.G, L = G.L, me = G.me, o = L.objs.find(o => o.kind === 'sally' && !o.out), cx = Math.floor(L.w / 2) + .5, cy = Math.floor(L.h / 2) + .5; G.interact(o); const out = Math.max(Math.abs(me.x - cx), Math.abs(me.y - cy)) > 8.5; const back = L.objs.find(b => b.kind === 'sally' && b.out && b.to === o); G.interact(L.objs.find(b => b.kind === 'sally' && b.out && Math.hypot(b.x - o.to.x, b.y - o.to.y) < .1)); const inn = Math.max(Math.abs(me.x - cx), Math.abs(me.y - cy)) < 8; return { out, inn, mode: S.Siege.info().mode }; });
ok(c6.out && c6.inn && c6.mode === 'hold', 'sally drum takes you out and back ' + JSON.stringify(c6));
await ev(() => Sango.Siege._reset());
ok(!errs.length, 'no page errors ' + errs.slice(0, 4).join(' | '));
await b.close();
