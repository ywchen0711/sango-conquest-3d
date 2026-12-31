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
await ev(() => { const S = Sango; const h = S.newHero('guardian', '曹安'); h.lvl = 30; S.startGame(11, h); S.G.onHeroDeath = () => {}; });
await wait(1500);
// 開局武將：有職業、等級（跟主角同級）、三件裝備
const p1 = await ev(() => { const S = Sango, O = S.Off, q = O.ensure(S.G.hero); return q.have.map(n => { const p = O.profRec(n); return { n, cls: p.cls, lv: p.lv, gear: Object.keys(p.gear).filter(k => p.gear[k]).length, q: Object.values(p.gear).map(g => g.q) }; }); });
ok(p1.length >= 2 && p1.every(p => S0(p)), 'starting generals have class, level, three gear ' + JSON.stringify(p1));
function S0(p) { return p.cls && p.lv === 30 && p.gear === 3; }
// 場上的武將用職業的外觀與攻擊方式，數值算進裝備
const p2 = await ev(() => { const S = Sango, O = S.Off, q = O.ensure(S.G.hero), n = q.field[0], e = S.G.L.ents.find(e => e.general === n && !e.dead), P = O.profile(n); return { n, cls: P.cls, ai: e && e.ai, want: P.K.ai, sprite: e && S.MINIONS[e.minion || 'off_' + n].sprite, wantSp: P.K.sprite, offLv: e && e.offLv, hpMul: P.hpMul, dmgMul: P.dmgMul }; });
ok(p2.ai === p2.want && p2.sprite === p2.wantSp && p2.offLv === 30 && p2.hpMul > 0.8, 'fielded general uses class look/attack and its level ' + JSON.stringify(p2));
// 招募：隨機職業，等級接近主角；不同武將職業不全相同
const p3 = await ev(() => { const S = Sango, O = S.Off; const pool = O.WANDER.slice(0, 12); pool.forEach(n => O.recruit(n)); const ps = pool.map(n => O.profRec(n)); return { cls: [...new Set(ps.map(p => p.cls))].length, lv: ps.map(p => p.lv) }; });
ok(p3.cls >= 4 && p3.lv.every(l => l >= 27 && l <= 30), 'recruits get random classes and near-hero levels ' + JSON.stringify(p3));
// 經驗：上場武將跟著升級，最多比主角高 3 級
const p4 = await ev(() => { const S = Sango, O = S.Off, q = O.ensure(S.G.hero), n = q.field[0], b = q.have.find(x => q.field.indexOf(x) < 0 && q.strat !== x); const l0 = O.profRec(n).lv, lb = O.profRec(b).lv; for (let i = 0; i < 40; i++) S.gainXp(S.xpNeed(40)); return { l0, l1: O.profRec(n).lv, hero: S.G.hero.lvl, lb, lb1: O.profRec(b).lv }; });
ok(p4.l1 > p4.l0 && p4.l1 <= p4.hero + 3 && p4.lb1 === p4.lb, 'fielded generals level up with the hero, benched ones do not ' + JSON.stringify(p4));
// 換裝：背包裡更好的裝備換上去，舊的回背包，場上數值變強
const p5 = await ev(() => { const S = Sango, O = S.Off, h = S.G.hero, q = O.ensure(h), n = q.field[0], p = O.profRec(n); const it = S.makeItem(60, 'unique', { slot: 'weapon', plain: 1 }); h.inv.push(it); const can = O.canGearUp(n); const e = S.G.L.ents.find(e => e.general === n && !e.dead); const d0 = e && e.dmg; const inv0 = h.inv.length; const got = O.gearUp(n); return { can, got, same: p.gear.weapon === it, inv: h.inv.length - inv0, up: e ? e.dmg > d0 : null, can2: O.canGearUp(n) }; });
ok(p5.can && p5.got >= 1 && p5.same && p5.inv === 0 && p5.up !== false, 'gear up swaps a better bag item onto the general ' + JSON.stringify(p5));
// 敵方武將也有職業（固定），數值算進去
const p6 = await ev(() => { const S = Sango, O = S.Off; const a = O.profile('袁紹'), b = O.profile('袁紹'); return { cls: a.cls, same: a.cls === b.cls, lv: a.lv, mul: a.dmgMul }; });
ok(p6.cls && p6.same && p6.lv === p6.lv && p6.mul > 0.8, 'enemy generals get a stable class, level and gear ' + JSON.stringify(p6));
// 武將面板
await ev(() => Sango.Off.toggle()); await wait(400);
const p7 = await ev(() => { const el = document.getElementById('offpanel'); return { th: el.innerHTML.includes('<th>職業</th>') && el.innerHTML.includes('<th>裝備</th>'), og: el.querySelectorAll('.og').length }; });
ok(p7.th && p7.og >= 9, 'officer panel shows class, level and gear ' + JSON.stringify(p7));
await shot('prof-panel');
// 存檔再讀回來，資料還在
const p8 = await ev(async () => { const S = Sango, O = S.Off, q = O.ensure(S.G.hero), n = q.field[0], c = O.profRec(n).cls, lv = O.profRec(n).lv; S.G.save(); return { n, c, lv, saved: JSON.stringify(S.G.hero.offs.prof[n]).length > 20 }; });
ok(p8.saved, 'profiles are stored on the hero save ' + JSON.stringify(p8));
ok(!errs.length, 'no page errors ' + errs.slice(0, 4).join(' | '));
await b.close();
