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
// 山寨變多：三座都抽中時一張地圖會有兩座以上
const c1 = await ev(() => { const S = Sango, W = S.Wilds, Lr = S.Lairs; const p0 = W.CAMP_P.slice(), c0 = Lr.P.camp; W.CAMP_P = [1, 1, 1]; Lr.P.camp = 1; let best = 0, tot = 0;
  for (const id of ['xuchang', 'wan', 'luoyang', 'puyang']) { const L = S.Conq.make(id, 0); const n = (L.lairs || []).filter(a => a.kind === 'camp').length; best = Math.max(best, n); tot += n; }
  W.CAMP_P = p0; Lr.P.camp = c0; return { best, tot }; });
ok(c1.best >= 2, 'maps can have several camps ' + JSON.stringify(c1));
// 進城：山寨裡有坐鎮的在野武將（成群），城外有在野武將
const c2 = await ev(async () => { const S = Sango, G = S.G, C = S.Conq, q = C.ensure(G.hero); const Lr = S.Lairs; Lr.force = 'big';
  const tgt = C.ADJ[G.L.city].find(n => q.own[n] !== q.fac); C.go(tgt, G.L.city, true); await new Promise(r => setTimeout(r, 1500)); Lr.force = null;
  const L = G.L, camp = (L.lairs || []).find(a => a.kind === 'camp'), cg = L.ents.filter(e => e.campOf && !e.dead), wild = L.ents.filter(e => e.wild && !e.campOf && !e.dead);
  return { camp: !!camp, size: camp && camp.size, campGens: cg.length, inCamp: camp ? cg.every(e => e.campOf === camp || L.lairs.includes(e.campOf)) : false, inEnts: camp ? cg.filter(e => camp.ents.includes(e)).length : 0, wild: wild.length, names: wild.concat(cg).map(e => e.name).slice(0, 6) }; });
ok(c2.camp && c2.campGens >= 2 && c2.inEnts >= 2, 'big camp is guarded by a group of wild generals ' + JSON.stringify(c2));
ok(c2.wild >= 1, 'wild generals roam outside on entry ' + JSON.stringify(c2));
// 山寨補人：主角走遠，倒下的賊人會補回來；補回後山寨又算沒剿平
const c3 = await ev(async () => { const S = Sango, G = S.G, L = G.L, W = S.Wilds, me = G.me; const camp = L.lairs.find(a => a.kind === 'camp');
  const mem = camp.ents.filter(e => !e.lairBoss && !e.wild && !e.dead); const k = Math.min(3, mem.length); for (let i = 0; i < k; i++) mem[i].dead = true;
  camp.done = 1; me.x = camp.x + camp.r + 30; me.y = camp.y; if (L.solid(me.x, me.y)) { me.x = L.center.x; me.y = L.center.y; }
  W.RESPAWN_T = 1.5; const a0 = camp.ents.filter(e => !e.dead).length; await new Promise(r => setTimeout(r, 2500)); W.RESPAWN_T = 180;
  return { killed: k, a0, a1: camp.ents.filter(e => !e.dead).length, done: camp.done, far: Math.hypot(me.x - camp.x, me.y - camp.y) }; });
ok(c3.a1 === c3.a0 + c3.killed && !c3.done, 'camps respawn all fallen members at once when the hero is away ' + JSON.stringify(c3));
// 3 分鐘內不會零星補人
const c3b = await ev(async () => { const S = Sango, G = S.G, L = G.L; const camp = L.lairs.find(a => a.kind === 'camp'); const mem = camp.ents.filter(e => !e.dead && !e.lairBoss && !e.wild).slice(0, 2); mem.forEach(e => e.dead = true);
  const a0 = camp.ents.filter(e => !e.dead).length; await new Promise(r => setTimeout(r, 3000)); return { a0, a1: camp.ents.filter(e => !e.dead).length, T: S.Wilds.RESPAWN_T }; });
ok(c3b.a1 === c3b.a0 && c3b.T === 180, 'no trickle respawns between the 3-minute waves ' + JSON.stringify(c3b));
// 成群：一次 6 名，靠在一起，帶頭的
const c4 = await ev(() => { const S = Sango, G = S.G, W = S.Wilds, L = G.L; const g0 = W.GROUP.slice(); W.GROUP = [0, 0, 0, 0, 0, 1]; const made = W.spawnWilds(L, 1); W.GROUP = g0;
  const lead = made[0], fol = made.slice(1); return { n: made.length, led: fol.every(e => e.wildLead === lead), near: fol.every(e => Math.hypot(e.x - lead.x, e.y - lead.y) < 6), lv: made.map(e => e.wildLv) }; });
ok(c4.n === 6 && c4.led && c4.near && new Set(c4.lv).size >= 2, 'wild generals can come as a band of 6 with their own random levels ' + JSON.stringify(c4));
// 隨機等級：有強者、有絕世，數值跟著等級
const c5 = await ev(() => { const S = Sango, W = S.Wilds, G = S.G, hl = G.hero.lvl; let s = 0, st = 0, sup = 0, lo = 99, hi = 0; for (let i = 0; i < 3000; i++) { const v = W.ROLL(hl); lo = Math.min(lo, v); hi = Math.max(hi, v); if (v >= hl + 30) sup++; else if (v >= hl + 10) st++; else s++; }
  const a = W.spawnOne(G.L, hl, '測試甲'), b2 = W.spawnOne(G.L, hl + 40, '測試乙'); return { lo, hi, normal: s, strong: st, super: sup, hpRatio: +(b2.maxHp / a.maxHp).toFixed(1), name: b2.name }; });
ok(c5.super > 30 && c5.strong > 200 && c5.hi <= 99 && c5.lo >= 1 && c5.hpRatio > 3 && /絕世/.test(c5.name), 'random levels: normal, strong (+10..30), legendary (+30..50); stats follow level ' + JSON.stringify(c5));
// 收服 1/100；收服的帶著自己的等級
const c6 = await ev(async () => { const S = Sango, G = S.G, E = S.Elites, O = S.Off, W = S.Wilds; const p = W.RECRUIT_P; W.RECRUIT_P = 1;
  const e = W.spawnOne(G.L, G.hero.lvl + 20); const name = e.tag; e.dead = true; e.deathT = 0.01; await new Promise(r => setTimeout(r, 800)); W.RECRUIT_P = p;
  return { p, has: O.has(name), lv: O.has(name) ? O.profRec(name).lv : 0, want: G.hero.lvl + 20 }; });
ok(c6.p === 0.01 && c6.has && c6.lv >= c6.want, 'recruit chance is 1/100 and a recruited wild general keeps his level ' + JSON.stringify(c6));
await shot('wilds');
ok(!errs.length, 'no page errors ' + errs.slice(0, 4).join(' | '));
await b.close();
