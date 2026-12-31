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
// 打擊手感（連擊、翻滾、頓格）、名將招式（預警、閃避）、天下大勢事件。node tools/feeltest.mjs [截圖資料夾]
const ev = (f, ...a) => page.evaluate(f, ...a);
await page.goto('http://local.test/index.html'); await wait(800);
await ev(() => { const S = Sango; const h = S.newHero('berserker', '測試'); h.lvl = 30; S.startGame(11, h); S.G.onHeroDeath = () => {}; });
await wait(1200);
const go = async id => { await ev(id => { const S = Sango, C = S.Conq, q = C.ensure(S.G.hero); if (q.own[id] === q.fac) q.own[id] = 'neutral'; C.go(id, null, true); }, id); await wait(900); };
await go('luoyang');
await ev(() => { const me = Sango.G.me; me.maxHp = me.hp = 1e9; });   // 城池等級跟著主角走：沒裝備的測試主角會被秒殺
// 三段連擊：第三下傷害較高、有重擊
const cb = await ev(async () => { const S = Sango, G = S.G, L = G.L, me = G.me; L.ents.forEach(e => { if (e.kind === 'mon' && !e.cityBoss) e.dead = true; });
  const m = S.spawnMonster(L, 'brigand', me.x + 1, me.y, { mlvl: 1 }); m.maxHp = m.hp = 1e9; m.speed = 0; m.dmg = 0; m.def = 0; m.res = {};
  const d = [], ns = [], rnd0 = Math.random; Math.random = () => 0.5; for (let i = 0; i < 6; i++) { me.busy = 0; m.x = me.x + 1; m.y = me.y; const h0 = m.hp; const r = S.attack(m); d.push(Math.round(h0 - m.hp)); ns.push(me.comboN + ':' + r); await new Promise(r => setTimeout(r, 120)); }
  Math.random = rnd0; return { d, ns, stop: G.hitStop !== undefined }; });
const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;
ok(cb.d[2] > avg([cb.d[0], cb.d[1], cb.d[3], cb.d[4]]) * 1.25 && cb.d[5] > avg([cb.d[3], cb.d[4]]) * 1.25, 'every 3rd basic attack is a heavy hit ' + JSON.stringify(cb));
// 翻滾：位移、無敵
const rl = await ev(async () => { const S = Sango, G = S.G, me = G.me; me.rollCd = 0; me.busy = 0; const x0 = me.x, y0 = me.y; const okR = S.Feel.roll(0); const h0 = me.hp; S.hit({ kind: 'mon', side: 1, x: me.x + 1, y: me.y, dmg: 50 }, me, { phys: 500 }, {}); const h1 = me.hp;
  await new Promise(r => setTimeout(r, 500)); return { okR, moved: Math.hypot(me.x - x0, me.y - y0), inv: h1 === h0, again: S.Feel.roll(0) }; });
ok(rl.okR && rl.moved > 1.5 && rl.inv && !rl.again, 'space roll moves ~3 tiles, i-frames, has cooldown ' + JSON.stringify(rl));
// 名將招式：太守會放招，有預警
const gs = await ev(async () => { const S = Sango, G = S.G, L = G.L, me = G.me; me.maxHp = me.hp = 1e9;
  const b = L.ents.find(e => e.cityBoss && !e.dead) || (() => { me.x = L.center.x; me.y = L.center.y; return null; })();
  for (let i = 0; i < 40 && !L.ents.find(e => e.cityBoss && !e.dead); i++) { me.x = L.center.x; me.y = L.center.y - 1; await new Promise(r => setTimeout(r, 200)); }
  const B = L.ents.find(e => e.cityBoss && !e.dead); if (!B) return { none: 1 };
  B.awake = true; B.sgCd = 0; me.x = B.x + 3; me.y = B.y; const seen = new Set(); let tele = 0;
  for (let i = 0; i < 60; i++) { await new Promise(r => setTimeout(r, 200)); me.x = B.x + 3; me.y = B.y; if ((L.teles || []).length) tele++; (L.teles || []).forEach(z => seen.add(z.len ? 'line' : 'circle')); if (B.sgCd > 3) B.sgCd = 0.1; }
  return { name: B.name, moves: B.sgMoves, tele, kinds: [...seen] }; });
ok(gs.moves && gs.moves.length && gs.tele > 3, 'governor uses signature moves with telegraphs ' + JSON.stringify(gs));
await shot('f-tele');
// 自動練功會翻滾躲預警
const ad = await ev(async () => { const S = Sango, G = S.G, L = G.L, me = G.me; if (me.dead || G.dead) { G.dead = 0; me.dead = false; } me.hp = me.maxHp; me.buffs = []; me.rollCd = 0; me.busy = 0; L.teles = []; S.Gens.tele(L, { x: me.x, y: me.y, r: 2.5, dur: 1.2, col: '#d05030' }); S.Auto.on = true; const x0 = me.x, y0 = me.y; S.Auto.tick(0.016); const rolled = me.rollT > 0; S.Auto.on = false; return { rolled, d: !!S.Feel.danger(me), ready: S.Feel.rollReady(), wrapped: S.Auto.tick.toString().slice(0, 80), dead: me.dead, teles: L.teles.length }; });
ok(ad.rolled, 'auto-play rolls out of a telegraph ' + JSON.stringify(ad));
// 所有名將都有招式
const mv = await ev(() => { const S = Sango, C = S.Conq, bad = []; Object.keys(C.FACTIONS).forEach(f => C.facOf(f).gens.concat([C.facOf(f).lord]).forEach(n => { const m = S.Gens.movesOf(n); if (!m.length || m.some(k => !S.Gens.MOVES[k])) bad.push(n); })); return bad; });
ok(!mv.length, 'every general has valid moves ' + mv.join(','));
// 天下大勢
const rm = await ev(async () => { const S = Sango, C = S.Conq, G = S.G, h = G.hero, q = C.ensure(h); q.events = [];
  ['famine', 'plague', 'rebels', 'fortify', 'bandits', 'muster', 'defect', 'harvest'].forEach(k => S.Realm.roll(k));
  const ks = q.events.map(e => e.k + ':' + e.city);
  C.toggleMap(true); await new Promise(r => setTimeout(r, 400)); const badge = document.querySelectorAll('#conqmap .rmb').length, list = !!document.querySelector('#conqmap .rmlist'); C.toggleMap();
  return { ks, badge, list }; });
ok(rm.ks.length >= 4 && rm.badge >= 4 && rm.list, 'realm events created and shown on the map ' + JSON.stringify(rm));
await shot('f-map');
// 饑荒城：士氣 60
const fm = await ev(async () => { const S = Sango, C = S.Conq, G = S.G, q = C.ensure(G.hero); const e = q.events.find(x => x.k === 'famine'); if (!e) return null; C.go(e.city, null, true); await new Promise(r => setTimeout(r, 900)); return { city: e.city, m: G.L.assault && G.L.assault.morale }; });
ok(fm && fm.m <= 60, 'famine city starts at morale 60 ' + JSON.stringify(fm));
// 流寇：回我軍城有流寇
const bd = await ev(async () => { const S = Sango, C = S.Conq, G = S.G, q = C.ensure(G.hero); const e = q.events.find(x => x.k === 'bandits'); if (!e) return null; C.go(e.city); await new Promise(r => setTimeout(r, 900)); return { n: G.L.ents.filter(x => x.rmBandit && !x.dead).length }; });
ok(bd && bd.n >= 4, 'bandits appear in own city ' + JSON.stringify(bd));
const bd2 = await ev(async () => { const S = Sango, G = S.G, g0 = G.hero.gold; G.L.ents.filter(x => x.rmBandit).forEach(x => S.hit(G.me, x, { phys: 1e12 }, {})); await new Promise(r => setTimeout(r, 900)); return { gold: G.hero.gold - g0 }; });
ok(bd2.gold > 0, 'clearing bandits pays ' + JSON.stringify(bd2));
ok(!errs.length, 'no page errors ' + errs.slice(0, 4).join(' | '));
await b.close();
