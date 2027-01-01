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
// 攻城戰略：地形特色、士氣、帥旗、糧倉、烽火台、密道。node tools/assaulttest.mjs [截圖資料夾]
const ev = (f, ...a) => page.evaluate(f, ...a);
await page.goto('http://local.test/index.html'); await wait(800);
await ev(() => { const S = Sango; const h = S.newHero('guardian', '曹安'); h.lvl = 40; S.startGame(11, h); S.G.onHeroDeath = () => {}; });
await wait(1200);
// 每座城都生得出來、城門走得到城中心
const all = await ev(() => { const S = Sango, C = S.Conq, out = [];
  Object.keys(C.CITIES).forEach(id => { const q = C.ensure(S.G.hero); const own = q.own[id]; if (own === q.fac) q.own[id] = 'neutral';
    for (let t = 0; t < 2; t++) { const L = C.make(id, 0), d = S.Assault.distOpen(L); const bad = Object.keys(L.gates).filter(k => d[L.gates[k].y * L.w + L.gates[k].x] < 0);
      out.push({ id, feats: L.assault.feats.join('+'), bad: bad.length, tun: !!L.assault.tunnel }); }
    q.own[id] = own; });
  return out; });
ok(all.every(r => !r.bad), 'all 30 cities: every gate reaches the centre ' + all.filter(r => r.bad).map(r => r.id).join(','));
const want = await ev(() => Object.keys(Sango.Conq.CITIES).filter(id => Sango.Assault.features(id).length));
ok(all.filter(r => r.feats).length >= want.length * 2 - 4, 'terrain features applied ' + [...new Set(all.map(r => r.id + ':' + r.feats))].join(' '));
// 進敵城：士氣、帥旗、糧倉
const go = async id => { await ev(id => { const S = Sango, C = S.Conq, q = C.ensure(S.G.hero); if (q.own[id] === q.fac) q.own[id] = 'neutral'; C.go(id, null, true); S.G.me.maxHp = S.G.me.hp = 1e9; }, id); await wait(900); };
await go('luoyang');
let s = await ev(() => { const L = Sango.G.L, as = L.assault; return { m: as.morale, objs: as.objs.map(e => e.siegeObj), mul: Sango.Assault.mul(L), hud: !document.getElementById('siegehud').hidden }; });
const tg = await ev(async () => { const el = document.getElementById('siegehud'); el.querySelector('[data-shx]').click(); await new Promise(r => setTimeout(r, 100)); const mini = el.classList.contains('mini') && !/帥旗/.test(el.innerText) && /士氣/.test(el.innerText); el.querySelector('[data-shx]').click(); await new Promise(r => setTimeout(r, 100)); return { mini, full: /帥旗/.test(el.innerText) }; });
ok(tg.mini && tg.full, 'morale panel collapses to a thin bar and expands again ' + JSON.stringify(tg));
ok(s.m >= 94 && s.objs.includes('banner') && s.objs.includes('granary') && s.hud && s.mul < 0.2, 'enemy city: morale 100, banners+granary, governor takes x0.15 ' + JSON.stringify(s));
await shot('a-luoyang');
// 太守在士氣 100 時傷害 ×0.3
const dr = await ev(() => { const S = Sango, G = S.G, L = G.L, b = L.ents.find(e => e.cityBoss && !e.dead) || L.ents.find(e => e.sideBoss); if (!b) return null; b.hp = b.maxHp = 1e9; const h0 = b.hp; S.hit(G.me, b, { magic: 1000 }, {}); const d1 = h0 - b.hp; L.assault.morale = 0; const h1 = b.hp; S.hit(G.me, b, { magic: 1000 }, {}); const d2 = h1 - b.hp; L.assault.morale = 100; return { d1, d2 }; });
ok(dr && dr.d1 > 0 && dr.d2 / dr.d1 > 5, 'governor damage scales with morale ' + JSON.stringify(dr));
// 砍帥旗、燒糧倉扣士氣
const m2 = await ev(async () => { const S = Sango, G = S.G, L = G.L, as = L.assault; as.objs.forEach(e => { if (!e.dead) S.hit(G.me, e, { fire: 1e9 }, {}); }); await new Promise(r => setTimeout(r, 600)); return { m: as.morale, dead: as.objs.filter(e => e.dead).length, n: as.objs.length }; });
ok(m2.dead === m2.n && m2.m <= 100 - 14 * 2 - 18, 'banners & granary down -> morale ' + JSON.stringify(m2));
// 拆器械、破門
const m3 = await ev(async () => { const S = Sango, G = S.G, L = G.L; const m0 = L.assault.morale; L.ents.filter(e => e.fort && !e.dead && !e.mine).slice(0, 3).forEach(e => S.hit(G.me, e, { phys: 1e12 }, {})); await new Promise(r => setTimeout(r, 600)); return { m0, m: L.assault.morale }; });
ok(m3.m < m3.m0, 'towers/gates lower morale ' + JSON.stringify(m3));
// 烽火台
await go('beiping');
const bc = await ev(async () => { const S = Sango, G = S.G, L = G.L, as = L.assault; const b = as.beacons[0]; if (!b) return { none: 1 }; b.hp = b.maxHp = 1e15; const n0 = L.ents.filter(e => e.reinf && !e.dead).length; G.me.x = b.x + 2; G.me.y = b.y; const st = []; for (let i = 0; i < 9; i++) { await new Promise(r => setTimeout(r, 500)); st.push([b.light && b.light.toFixed(1), b.dead, Math.hypot(G.me.x - b.x, G.me.y - b.y).toFixed(1)]); } return { st, lit: b.lit, n0, n1: L.ents.filter(e => e.reinf && !e.dead).length }; });
ok(bc.lit && bc.n1 > bc.n0, 'beacon lit when near -> reinforcements ' + JSON.stringify(bc));
await shot('a-beiping');
// 密道
const tunCity = await ev(() => Object.keys(Sango.Conq.CITIES).find(id => Sango.Assault.hasTunnel(id) && Sango.Conq.ensure(Sango.G.hero).own[id] !== Sango.Conq.ensure(Sango.G.hero).fac));
await go(tunCity);
const tn = await ev(() => { const S = Sango, G = S.G, L = G.L, o = L.assault.tunnel; if (!o) return null; G.interact(o); const cx = Math.floor(L.w / 2), cy = Math.floor(L.h / 2); return { inside: Math.abs(G.me.x - cx) < 8 && Math.abs(G.me.y - cy) < 8, m: L.assault.morale }; });
ok(tn && tn.inside, 'tunnel well leads inside the walls (' + tunCity + ') ' + JSON.stringify(tn));
// 地形截圖
for (const id of ['jiangxia', 'hanzhong', 'jianning', 'wuwei', 'xuchang']) { await go(id); await ev(() => { const G = Sango.G; G.me.x = G.L.center.x; G.me.y = G.L.center.y + 9; }); await wait(1500); await shot('a-' + id); }
// 亂世輪迴：第二輪起每城有詞綴、等級更高
const cy = await ev(async () => { const S = Sango, C = S.Conq, G = S.G, h = G.hero; const lv0 = C.lvl(h, 'wan'); h.cycle = 2; const lv1 = C.lvl(h, 'wan'); const q = C.ensure(h); if (q.own.wan === q.fac) q.own.wan = 'neutral'; C.go('wan', null, true); await new Promise(r => setTimeout(r, 500)); const as = G.L.assault; const r = { lv0, lv1, muts: as.muts, hud: document.getElementById('siegehud').textContent.includes('亂世') }; h.cycle = 0; return r; });
ok(cy.lv1 === cy.lv0 + 12 && cy.muts.length === 2 && cy.hud, 'cycle 3: +12 levels, 2 mutators shown ' + JSON.stringify(cy));
// 攻下：士氣列消失
await ev(() => { Sango.Conq.capture(Sango.G.L.city); }); await wait(500);
ok(await ev(() => document.getElementById('siegehud').hidden), 'captured: morale hud hidden');
await wait(3000);
ok(errs.length === 0, 'no errors ' + errs.slice(0, 5).join(' | '));
await b.close();
