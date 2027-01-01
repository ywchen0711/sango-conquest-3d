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
await ev(() => { const S = Sango; const h = S.newHero('guardian', '曹安'); h.lvl = 50; S.startGame(11, h); S.G.onHeroDeath = () => {}; S.G.me.maxHp = S.G.me.hp = 1e9; });
await wait(1500);
const g1 = await ev(() => { const S = Sango, GS = S.GenStat, O = S.Off, G = S.G, q = O.ensure(G.hero), n = q.field[0]; const sh = GS.sheet(n); const e = G.L.ents.find(e => e.general === n && !e.dead);
  return { n, v: O.vit(n), v2: O.vit(n), life: sh.life, def: sh.def, hasRes: sh.res.fire > 0, e: !!e, gst: e && e.gst, eDef: e && e.def === sh.def }; });
ok(g1.v === g1.v2 && g1.v >= 30 && g1.life > 0 && g1.hasRes && g1.e && g1.gst && g1.eDef, 'generals get a hero-formula stat sheet (武/智/體/統 + gear + skills) ' + JSON.stringify(g1));
// 換更好的裝備：能力表跟著變強
const g2 = await ev(() => { const S = Sango, GS = S.GenStat, O = S.Off, G = S.G, q = O.ensure(G.hero), n = q.field[0], h = G.hero; const X0 = GS.ratio(n); const e = G.L.ents.find(e => e.general === n && !e.dead), hp0 = e.maxHp, dm0 = e.dmg;
  for (const sl of S.SLOT_KEYS) { const it = S.makeItem(60, 'unique', { slot: sl, cls: O.profRec(n).cls }); if (it && it.slot) { h.inv.push(it); O.equipGen(n, sl, it); } }
  const X1 = GS.ratio(n); return { hp0: +X0.hp.toFixed(2), hp1: +X1.hp.toFixed(2), dm0: +X0.dmg.toFixed(2), dm1: +X1.dmg.toFixed(2), liveUp: e.maxHp > hp0 || e.dmg > dm0 }; });
ok((g2.hp1 > g2.hp0 || g2.dm1 > g2.dm0) && g2.liveUp, 'better gear makes the general stronger through the same formula ' + JSON.stringify(g2));
// 打鬥：武將會格擋、閃避；出手會有致命一擊
const g3 = await ev(() => { const S = Sango, G = S.G, O = S.Off, q = O.ensure(G.hero), n = q.field[0]; const e = G.L.ents.find(e => e.general === n && !e.dead); const foe = G.L.ents.find(x => x.kind === 'mon' && !x.dead && x.side !== 0) || G.me;
  const g0 = Object.assign({}, e.gst); e.gst.block = 100; const blk = S.hit(foe, e, { phys: 10 }, { melee: 1 }); e.gst.block = 0; e.gst.dodge = 100; const dg = S.hit(foe, e, { phys: 10 }, { melee: 1 }); e.gst.dodge = 0;
  const hp0 = foe.hp, fg = foe.gst; foe.gst = null; e.gst.crit = 100; let big = 0; const a = S.hit(e, foe, { phys: 50 }, { melee: 1 }); e.gst.crit = 0; const c = S.hit(e, foe, { phys: 50 }, { melee: 1 }); foe.hp = hp0; foe.gst = fg; Object.assign(e.gst, g0);
  return { blk, dg, critDmg: a, normal: c }; });
ok(g3.blk === 0 && g3.dg === 0 && g3.critDmg >= g3.normal * 1.8, 'generals block, dodge and crit with the hero rules ' + JSON.stringify(g3));
// 敵將也用能力表
const g4 = await ev(async () => { const S = Sango, G = S.G, C = S.Conq, q = C.ensure(G.hero); S.Elites.wanderP = 0; const tgt = C.ADJ[G.L.city].find(n => q.own[n] !== q.fac); C.go(tgt, G.L.city, true); await new Promise(r => setTimeout(r, 2000));
  const f = G.L.ents.filter(e => e.kind === 'mon' && !e.dead && e.tag && e.gst && !e.ancient); return { n: f.length, ex: f.slice(0, 3).map(e => ({ name: e.name, crit: Math.round(e.gst.crit), block: Math.round(e.gst.block), def: Math.round(e.def) })) }; });
ok(g4.n >= 1, 'enemy generals also fight with a stat sheet ' + JSON.stringify(g4));
// 兩個一樣強的武將互打大約 12 下；等級高一截就明顯強
const g6 = await ev(() => { const S = Sango, GS = S.GenStat, out = {}; for (const lv of [10, 40, 70, 99]) { const R = GS.ref(lv), bd = GS.Bd(lv), red = 1 - Math.min(0.75, R.def / (R.def + 40 + lv * 12)); const hp = GS.HITS * bd * red, hit = bd * red; out[lv] = +(hp / hit).toFixed(1); }
  const n = S.Roster.all.find(x => !S.Off.has(x)); const a = GS.calc(n, 40), b = GS.calc(n, 60); const hitsAonB = b.hp / (a.dmg * (1 - Math.min(0.75, b.def / (b.def + 40 + 40 * 12)))), hitsBonA = a.hp / (b.dmg * (1 - Math.min(0.75, a.def / (a.def + 40 + 60 * 12))));
  return { equalHits: out, lv40vs60: { needA: Math.round(hitsAonB), needB: Math.round(hitsBonA) }, growthOn: S.Growth.on }; });
ok(Object.values(g6.equalHits).every(h => h >= 10 && h <= 14) && g6.lv40vs60.needA > g6.lv40vs60.needB * 2 && !g6.growthOn, 'equal generals need ~12 hits; level gap matters; no extra growth multipliers ' + JSON.stringify(g6));
// 能力有明顯差別：同等級、同樣白裝，關羽遠強於孫乾
const g7 = await ev(() => { const S = Sango, GS = S.GenStat; GS.whiteFoes = true; GS._c = {}; const a = GS.calc('關羽', 60), b = GS.calc('孫乾', 60); GS.whiteFoes = false; GS._c = {};
  return { guan: [+a.X.hp.toFixed(2), +a.X.dmg.toFixed(2)], sun: [+b.X.hp.toFixed(2), +b.X.dmg.toFixed(2)], ratio: +((a.hp * a.dmg) / (b.hp * b.dmg)).toFixed(1) }; });
ok(g7.ratio >= 2.5, 'abilities make a clear difference (same level, same gear) ' + JSON.stringify(g7));
await ev(() => { const S = Sango, O = S.Off; O.openDetail(O.ensure(S.G.hero).have[0]); }); await wait(300);
const g5 = await ev(() => [...document.querySelectorAll('#offdetail .odsum')].map(e => e.textContent).join(' '));
ok(/體力/.test(g5) && /格擋/.test(g5) && /致命一擊/.test(g5), 'detail page shows the stat sheet ' + g5.slice(0, 160));
await shot('gensheet');
ok(!errs.length, 'no page errors ' + errs.slice(0, 3).join(' | '));
await b.close();
