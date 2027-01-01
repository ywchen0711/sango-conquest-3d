// 武將個性：特性、專屬招式、羈絆與宿敵、多週目、掉寶演出、收藏冊。node tools/personatest.mjs [截圖資料夾]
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
await page.goto('http://local.test/index.html'); await wait(800);
await ev(() => { const S = Sango; const h = S.newHero('guardian', '曹安'); h.lvl = 30; S.startGame(11, h); S.G.onHeroDeath = () => {}; });
await wait(1500);
// 特性：每人兩個，名將手選、其他人固定
const tr = await ev(() => { const P = Sango.Persona, all = Sango.Roster.all.slice(0, 400);
  return { guan: P.traitsOf('關羽'), two: all.every(n => P.traitsOf(n).length === 2 && P.traitsOf(n)[0] !== P.traitsOf(n)[1] && P.traitsOf(n).every(k => P.TRAITS[k])), stable: JSON.stringify(P.traitsOf('某某人')) === JSON.stringify(P.traitsOf('某某人')),
    kinds: new Set(all.flatMap(n => P.traitsOf(n))).size }; });
ok(tr.guan.join() === 'yong,ke' && tr.two && tr.stable && tr.kinds >= 15, 'every general has two traits ' + JSON.stringify(tr));
// 勇猛算進能力表：同一人去掉特性傷害少 15%
const yg = await ev(() => { const S = Sango, P = S.Persona, t0 = P.traitsOf('關羽').slice(); const a = S.GenStat.calc('關羽', 40).dmg; P.traitsOf('關羽').splice(0, 2, 'dun', 'kan'); const b = S.GenStat.calc('關羽', 40).dmg; P.traitsOf('關羽').splice(0, 2, t0[0], t0[1]); return +(a / b).toFixed(3); });
ok(Math.abs(yg - 1.15) < 0.01, '勇猛 raises damage by 15%: ' + yg);
// 專屬招式
const sg = await ev(() => { const S = Sango, Gn = S.Gens; return { n: Object.keys(Gn.SIG).length, moves: Gn.movesOf('關羽'), name: Gn.sigOf('關羽').n, none: Gn.sigOf('某某人') }; });
ok(sg.n >= 55 && sg.moves[0] === 'sig' && sg.name === '青龍偃月斬' && !sg.none, 'signature moves ' + JSON.stringify(sg));
// 敵將放專屬招式：打得到主角、有預警；收藏冊登記見過
await ev(() => Sango.Conq.go('wan', 'xuchang')); await wait(2500);
const cast = await ev(async () => { const S = Sango, G = S.G, L = G.L, me = G.me;
  const e = S.spawnMonster(L, 'brigand', me.x + 2, me.y, { mlvl: L.mlvl }); e.tag = '張飛'; e.name = '測試・張飛'; e.cityBoss = 1; e.awake = true; e._pn = undefined; S.GenStat.apply(e, '張飛', 30);
  G.me.hp = G.me.maxHp = 1e9; const h0 = G.me.hp; const tl0 = (L.teles || []).length;
  S.Gens.sigCast(L, e, '張飛', me); const tl = (L.teles || []).length;
  await new Promise(r => setTimeout(r, 1600));
  e.dead = true; e.hp = 0;
  return { tele: tl > tl0, hurt: h0 - G.me.hp, stun: !!G.me.has('stun'), seen: (G.hero.codex.g['張飛'] || 0) }; });
ok(cast.tele && cast.hurt > 0 && cast.seen === 1, 'enemy signature move warns, hits and is noted in the codex ' + JSON.stringify(cast));
// 我軍武將也會放，打敵人
const ally = await ev(async () => { const S = Sango, G = S.G, L = G.L, me = G.me;
  let a = null; for (let k = 0; k < 40 && !a; k++) { a = L.ents.find(e => e.general && e.side === 0 && !e.dead); if (!a) await new Promise(r => setTimeout(r, 200)); } if (!a) return { none: 1 }; a.x = me.x; a.y = me.y; a.maxHp = a.hp = 1e12;
  const m = S.spawnMonster(L, 'brigand', me.x + 3, me.y, { mlvl: L.mlvl }); m.awake = true; m.dmg = 0; m.maxHp = m.hp = 1e12; let n = 0; const h0 = S.hit; S.hit = function (src, t) { const r = h0.apply(this, arguments); if (src === a && t === m && r > 0) n++; return r; };
  S.Gens.sigCast(L, a, '趙雲', m); await new Promise(r => setTimeout(r, 2600)); S.hit = h0; m.dead = true; return { hurt: n, alive: !a.dead }; });
ok(ally.hurt > 0, 'allied general casts his signature move on enemies ' + JSON.stringify(ally));
// 羈絆：劉關張同一邊 → 發動、傷害與減傷；宿敵 +25%
const bd = await ev(async () => { const S = Sango, G = S.G, L = G.L, me = G.me, mk = (n, dx) => { const e = S.spawnMonster(L, 'brigand', me.x + dx, me.y + 6, { mlvl: L.mlvl }); e.tag = n; e.name = n; e._pn = undefined; e.awake = false; return e; };
  const a = mk('劉備', 0), b = mk('關羽', 1), c = mk('張飛', 2), d = mk('夏侯淵', 3);
  await new Promise(r => setTimeout(r, 900));
  const msgs = [...document.querySelectorAll('#msgs div')].map(x => x.textContent).join('|');
  return { bond: b._bond && b._bond.names, dmg: b._bond && b._bond.dmg, lone: d._bond, msg: /敵軍羈絆「桃園結義」/.test(msgs) }; });
ok(bd.bond && bd.bond.includes('桃園結義') && bd.dmg >= 20 && !bd.lone && bd.msg, 'bond 桃園結義 activates for enemies on the same side ' + JSON.stringify(bd));
const rv = await ev(() => { const S = Sango, G = S.G, L = G.L, me = G.me;
  const mk = (n, side) => { const e = S.spawnMonster(L, 'brigand', me.x + 8, me.y + 8, { mlvl: L.mlvl }); e.tag = n; e.name = n; e._pn = undefined; e.side = side; e.gst = null; e.def = 0; e.res = { fire: 0, cold: 0, light: 0, poison: 0 }; e.maxHp = e.hp = 1e9; e.awake = false; return e; };
  const gz = mk('關羽', 1), lm = mk('呂蒙', 0); gz._bond = null; gz._cheer = 0; gz._awed = 0;
  const x = S.hit(gz, lm, { phys: 1000 }, {}); const R = S.Persona.RIVALS, keep = R['關羽']; R['關羽'] = []; const y = S.hit(gz, lm, { phys: 1000 }, {}); R['關羽'] = keep; [gz, lm].forEach(e => { e.dead = true; }); return +(x / y).toFixed(2); });
ok(Math.abs(rv - 1.25) < 0.08, 'rival hit +25% (關羽 → 呂蒙): ' + rv);
// 武將面板與詳細頁顯示特性、羈絆
const ui = await ev(() => { const S = Sango, O = S.Off, q = O.ensure(S.G.hero), n = q.have[0]; O.openDetail(n); const el = document.getElementById('offdetail'); const t = el.innerText; O.closeDetail(); return { n, traits: /特性/.test(t), party: /羈絆/.test(O.html()) }; });
ok(ui.traits && ui.party, 'detail page shows traits, party panel shows bonds ' + JSON.stringify(ui));
// 多週目：敵人變強
const ng = await ev(() => { const S = Sango, G = S.G, L = G.L, me = G.me; const e = S.spawnMonster(L, 'brigand', me.x + 9, me.y - 9, { mlvl: L.mlvl }); e.awake = false; e.gst = null; e.def = 0; e.res = { fire: 0, cold: 0, light: 0, poison: 0 }; e.maxHp = e.hp = 1e9;
  me.hp = me.maxHp = 1e9; const one = (x, y) => { let r = 0; for (let k = 0; k < 8 && !r; k++) { me.rollT = 0; me.iframe = 0; r = S.hit(x, y, { fire: 1000 }, {}); } return r; }, f = () => [one(e, me), one(me, e)];
  G.hero.ng = 0; const z = f(); G.hero.ng = 2; const t = f(); G.hero.ng = 0; e.dead = true; return { dmg: +(t[0] / z[0]).toFixed(2), hp: +(z[1] / t[1]).toFixed(2), name: S.Persona.ngName(2), z, t, dead: G.dead, inv: me.inv || me.invuln || 0 }; });
ok(Math.abs(ng.dmg - 1.7) < 0.1 && Math.abs(ng.hp - 2.4) < 0.15 && ng.name === '三週目・地獄', 'new game+ scales enemy damage/HP ' + JSON.stringify(ng));
// 週目掉寶升級
const up = await ev(() => { const S = Sango, G = S.G, L = G.L; G.hero.ng = 8; S.Persona.DROP_KEEP = 1; let n = 0, u = 0; for (let i = 0; i < 200; i++) { const it = S.makeItem(30, 'magic', { slot: 'helm', cls: 'guardian' }); const r = S.onDrop(L, it); if (r.q === 'rare') n++; } for (let i = 0; i < 100; i++) { const r = S.onDrop(L, S.makeItem(30, 'rare', { slot: 'helm', cls: 'guardian' })); if (r.q === 'unique') u++; } G.hero.ng = 0; S.Persona.DROP_KEEP = 1 / 3; return { n, u }; });

const keep = await ev(() => { const S = Sango, G = S.G, L = G.L, i0 = L.items.length; let u0 = 0;
  for (let i = 0; i < 90; i++) S.dropItem(L, G.me.x, G.me.y, S.makeItem(20, ['normal', 'magic', 'rare'][i % 3], { slot: 'helm', cls: 'guardian' }));
  const n = L.items.length - i0; for (let i = 0; i < 6; i++) S.dropItem(L, G.me.x, G.me.y, S.makeItem(20, 'unique', { cls: 'guardian' })); const u = L.items.length - i0 - n; L.items.splice(i0); return { n, u }; });
ok(keep.n >= 28 && keep.n <= 32 && keep.u === 6, 'only a third of ordinary drops land; uniques all drop ' + JSON.stringify(keep));
ok(up.n > 60 && up.n < 140 && up.u > 10, 'new game+ upgrades drops ' + JSON.stringify(up));
// 掉寶演出：暗金 → 橫幅、光柱
await ev(() => { const S = Sango, G = S.G; S.dropItem(G.L, G.me.x + 1, G.me.y, S.makeItem(40, 'unique', { cls: 'guardian' })); }); await wait(500);
const fx = await ev(() => { const el = document.getElementById('lootban'); return { ban: !!el && el.classList.contains('on') && el.innerText, flash: !!document.getElementById('lootflash') }; });
ok(fx.ban && /暗金掉落/.test(fx.ban) && fx.flash, 'unique drop shows a banner and flash ' + JSON.stringify(fx));
await shot('lootban');
// 收藏冊：撿起暗金、套裝登記；每 5 項加成
const cd = await ev(() => { const S = Sango, G = S.G, L = G.L, h = G.hero; h.codex = { u: {}, s: {}, g: {}, leg: 0 }; G.refresh && G.refresh(); const w0 = G.st.wmax;
  const ids = S.FIXED_UNIQUES.slice(0, 3).map(u => u.id); ids.forEach(id => { const it = S.makeItem(40, 'normal', { slot: 'helm' }); it.q = 'unique'; it.fixed = id; const g = { it, x: G.me.x, y: G.me.y }; L.items.push(g); G.pickup(g); });
  const sk = S.SET_KEYS[0]; [0, 1].forEach(i => { const it = S.makeItem(40, 'normal', { slot: 'helm' }); it.q = 'set'; it.set = sk; it.piece = i; const g = { it, x: G.me.x, y: G.me.y }; L.items.push(g); G.pickup(g); });
  G.refresh && G.refresh();
  return { u: Object.keys(h.codex.u).length, s: Object.keys(h.codex.s).length, score: S.Persona.score(), bonus: S.Persona.bonus(), up: G.st.wmax / w0 }; });
ok(cd.u === 3 && cd.s === 2 && cd.score === 5 && cd.bonus.dmg === 1 && cd.up > 1.005, 'codex records pickups and grants bonus ' + JSON.stringify(cd));
await page.keyboard.press('l'); await wait(300);
const cp = await ev(() => { const el = document.getElementById('codex'); return { open: el && !el.hidden, got: el.querySelectorAll('.cdc.got').length, sets: el.querySelectorAll('.cdset').length }; });
ok(cp.open && cp.got >= 3 && cp.sets >= 3, 'codex panel opens with L ' + JSON.stringify(cp));
await shot('codex');
await page.keyboard.press('Escape'); await wait(200);
ok(!errs.length, 'no page errors ' + errs.slice(0, 3).join(' | '));
await b.close();
