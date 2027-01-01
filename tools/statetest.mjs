// 治國與守城改善：召喚物還原、挑選守將、駐守武將站崗、單挑、守城老將、內政、情報、外交、忠誠、羈絆、地圖面板。node tools/statetest.mjs [截圖資料夾]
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
await wait(1200);
await ev(() => { Sango.Conq.go('wan', 'xuchang', true); Sango.Conq.capture('wan'); Sango.Conq.go('xuchang'); }); await wait(400);
const foe = await ev(() => { const q = Sango.G.hero.conq; return Sango.Conq.ADJ.wan.map(n => q.own[n]).find(f => f !== q.fac && f !== 'neutral') || Object.keys(Sango.Conq.FACTIONS).find(f => f !== q.fac); });
// 敵軍來攻：電腦模擬，不跳畫面、不開守城戰
const s1 = await ev((f) => { const S = Sango, G = S.G, C = S.Conq, St = S.State, q = G.hero.conq, o = S.Off.ensure(G.hero);
  o.post = {}; const city0 = G.L.city; const D0 = St.defPow('wan');
  const n = o.have.find(x => x !== o.strat) || o.have[0]; o.post[n] = 'wan'; const D1 = St.defPow('wan');
  const held = St.simDefense(f, 'wan', 0.01); const ownA = q.own.wan;
  const lost = St.simDefense(f, 'wan', 0.999); const ownB = q.own.wan;
  q.own.wan = q.fac; const viaHook = C.siegeHook(f, 'wan');
  const cap = St.simDefense(f, C.FACTIONS[q.fac].cap, 0.999); const here = St.simDefense(f, G.L.city, 0.999);
  return { D0, D1, held, ownA: ownA === q.fac, lost: !lost, ownB: ownB === f, viaHook, active: S.Siege.active(), pend: !!S.Siege.pending(), city: G.L.city === city0, cap, here, log: (q.simLog || []).length }; }, foe);
ok(s1.D1 > s1.D0 && s1.held && s1.ownA && s1.lost && s1.ownB, 'defense is simulated from power; garrison raises it ' + JSON.stringify(s1));
ok(s1.viaHook === true && !s1.active && !s1.pend && s1.city, 'AI attack never starts a siege battle or moves the screen ' + JSON.stringify(s1));
ok(s1.cap && s1.here && s1.log >= 4, 'capital and current city are never lost; battle log kept ' + JSON.stringify(s1));
const s2 = await ev(() => { const S = Sango, G = S.G, C = S.Conq, q = G.hero.conq, c0 = G.L.city; let pend = 0; for (let i = 0; i < 30; i++) { C.aiTurn(G.hero); if (S.Siege.pending() || S.Siege.active()) pend++; } return { pend, city: G.L.city === c0, month: q.month }; });
ok(!s2.pend && s2.city, '30 AI months: no siege battles, no screen jumps ' + JSON.stringify(s2));
// 忠誠、羈絆、稅收
const l1 = await ev(() => { const S = Sango, G = S.G, St = S.State, o = S.Off.ensure(G.hero); ['關羽', '張飛', '典韋'].forEach(n => { if (o.have.indexOf(n) < 0) o.have.push(n); }); o.field = ['關羽', '張飛']; o.post = {};
  const b0 = St.bonds().map(x => x.b.name); const dm = S.Off.bonus().dmgPct; St.setLoy('典韋', 10); G.hero.gold = 1000; const g0 = G.hero.gold; let left = 0; for (let i = 0; i < 40 && o.have.indexOf('典韋') >= 0; i++) St._monthly(); left = o.have.indexOf('典韋') < 0;
  St.setLoy('關羽', 50); G.hero.gold = St.giftCost() + 100; St.reward('關羽'); return { b0, dm, left, loyG: St.loy('關羽'), gold: G.hero.gold }; });
ok(l1.b0.includes('桃園結義') && l1.b0.includes('五虎上將') && l1.dm >= 16, 'bonds: 關羽+張飛 activate bonds with a damage bonus ' + JSON.stringify(l1));
ok(l1.left && l1.loyG === 62 && l1.gold === 100, 'loyalty: disloyal idle general leaves, reward raises loyalty ' + JSON.stringify(l1));
const t1 = await ev(() => { const S = Sango, G = S.G, g0 = G.hero.gold; S.State._monthly(); return G.hero.gold - g0; });
ok(t1 >= 20, 'monthly tax income ' + t1);
// 地圖面板：沒有內政、外交、細作
await ev(() => Sango.Conq.toggleMap()); await wait(600);
const m1 = await ev(() => ({ unk: document.querySelectorAll('#conqmap .c3.unk, #conqmap .rmb.unk').length }));
await ev(() => { const q = Sango.G.hero.conq; const k = Object.keys(q.own).find(k => q.own[k] === q.fac); document.querySelector('#conqmap [data-city="' + k + '"]').click(); }); await wait(300);
const m2 = await ev(() => { const p = document.getElementById('citypanel'); return { p: !!p, go: !!(p && p.querySelector('[data-go]')), devs: p ? p.querySelectorAll('[data-dev]').length : 0, txt: p && p.textContent.slice(0, 60) }; });
await shot('st-map-own');
await ev(() => { const S = Sango, q = S.G.hero.conq, k = Object.keys(q.own).find(k => q.own[k] !== q.fac && q.own[k] !== 'neutral'); document.querySelector('#conqmap [data-city="' + k + '"]').click(); }); await wait(300);
const m3 = await ev(() => { const p = document.getElementById('citypanel'); return { gift: !!(p && p.querySelector('[data-gift],[data-pact],[data-ally],[data-scout]')), txt: p && p.textContent.slice(0, 60), still: !!document.getElementById('conqmap') }; });
ok(!m1.unk && m2.p && m2.go && !m2.devs && !m3.gift && m3.still && /守將/.test(m3.txt), 'map: no hidden cities, panels without domestic/diplomacy ' + JSON.stringify({ m1, m2, m3 }));
await shot('st-map-foe');
await ev(() => { document.getElementById('conqmap').remove(); Sango.Off.toggle(); }); await wait(300);
const o1 = await ev(() => { const el = document.getElementById('offpanel'); return { loy: el.innerHTML.includes('>忠<'), bond: el.querySelectorAll('.bond').length, gift: el.querySelectorAll('[data-gift]').length }; });
ok(o1.loy && o1.bond >= 2 && o1.gift > 0, 'officer panel shows loyalty, bonds, reward ' + JSON.stringify(o1));
await shot('st-off');
ok(!errs.length, 'no page errors ' + errs.slice(0, 4).join(' | '));
// 駐守的所有武將都一起守：戰力依每人的職業、裝備、等級；戰報列出守將
const gens_ok = g => /駐守的/.test(g.msg);
const gd = await ev(() => { const S = Sango, G = S.G, C = S.Conq, St = S.State, O = S.Off, q = C.ensure(G.hero), Ga = S.Garrison; let k = C.mine(G.hero).find(c => c !== C.FACTIONS[q.fac].cap && c !== G.L.city); if (!k) { k = Object.keys(q.own).find(c => q.own[c] !== q.fac && c !== G.L.city); q.own[k] = q.fac; }
  const d0 = St.defPow(k); const oq = O.ensure(G.hero); oq.post = oq.post || {}; const gens = oq.have.slice(0, 3); gens.forEach(n => oq.post[n] = k);
  const d1 = St.defPow(k), per = gens.map(n => St.genPow(n)); const p = O.profRec(gens[0]); const g0 = St.genPow(gens[0]); p.lv += 20; const g1 = St.genPow(gens[0]); p.lv -= 20;
  const msgs = []; const m0 = G.msg; G.msg = t => msgs.push(t); St.simDefense(Object.keys(C.FACTIONS).find(f => f !== q.fac), k, 0); G.msg = m0;
  gens.forEach(n => delete oq.post[n]); return { d0, d1, per, sum: per.reduce((a, b) => a + b, 0), lvUp: g1 > g0, msg: msgs[0], log: q.simLog[q.simLog.length - 1].defs }; });
ok(gd.d1 - gd.d0 === gd.sum && gd.per.length === 3 && gd.lvUp && gd.log.length === 3 && gens_ok(gd), 'all posted generals defend together, each by own level/gear ' + JSON.stringify(gd));
await b.close();
