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
await ev(() => Sango.Conq.go('wan', 'xuchang')); await wait(2500);
await page.keyboard.press('j'); await wait(600);
const r = await ev(() => { const el = document.getElementById('scout'), rows = [...el.querySelectorAll('tbody tr')];
  return { open: !el.hidden, n: rows.length, kinds: [...new Set(rows.map(r => r.className.split(' ')[0]))], first: rows[0] && rows[0].innerText.replace(/\s+/g, ' ').slice(0, 160), list: Sango.Scout.list().length }; });
ok(r.open && r.n >= 2 && r.n === r.list, 'scout report lists every general on the map ' + JSON.stringify(r));
ok(r.kinds.includes('sc-foe') && r.kinds.includes('sc-ally'), 'both enemy and own generals are listed');
ok(/\d/.test(r.first || ''), 'rows show level and abilities: ' + r.first);
await shot('scout1');
await ev(() => document.querySelector('[data-sctab="foe"]').click()); await wait(200);
const f = await ev(() => [...document.querySelectorAll('#scout tbody tr')].every(r => r.classList.contains('sc-foe')));
ok(f, 'enemy filter');
await ev(() => document.querySelector('[data-scsort="w"]').click()); await wait(200);
const w = await ev(() => [...document.querySelectorAll('#scout tbody tr')].map(r => +r.children[4].innerText || 0));
ok(w.every((x, i) => !i || w[i - 1] >= x), 'sort by 武力 ' + w.join(','));
// 點一列 → 看裝備、技能樹、強在哪
await ev(() => document.querySelector('[data-sctab="all"]').click()); await wait(200);
const ins = await ev(() => { const S = Sango, r = S.Scout.list().find(r => !r.e.ancient && r.role.k !== 'ally') || S.Scout.list()[0]; const tr = [...document.querySelectorAll('#scout tr[data-scn]')].find(t => t.dataset.scn === r.n); tr.click();
  const el = document.getElementById('scinsp'), x = S.GenStat.explain(r.n, r.lv);
  const prod = ['attr', 'tal', 'gear', 'skill', 'para'].reduce((a, k) => a * x[k].d, 1);
  return { open: !el.hidden, n: r.n, items: el.querySelectorAll('[data-scit]').length, trees: el.querySelectorAll('.sctree').length, why: el.querySelectorAll('.scwhy tbody tr').length, prod: +prod.toFixed(2), total: +x.total.d.toFixed(2), cause: tr.querySelector('.sc-why').innerText }; });
ok(ins.open && ins.items >= 5 && ins.trees >= 3 && ins.why === 3, 'inspect shows gear, skill trees and the breakdown ' + JSON.stringify(ins));
ok(Math.abs(ins.prod / ins.total - 1) < 0.25, 'breakdown factors multiply to the total (' + ins.prod + ' vs ' + ins.total + ')');
await page.hover('#scinsp [data-scit]'); await wait(200);
ok(await ev(() => !document.getElementById('tip').hidden && document.getElementById('tip').innerText.length > 5), 'hovering an item shows its affixes');
await shot('scout2');
await page.keyboard.press('Escape'); await wait(200);
ok(await ev(() => document.getElementById('scinsp').hidden && !document.getElementById('scout').hidden), 'Esc closes the inspect window first');
await page.keyboard.press('j'); await wait(200);
ok(await ev(() => document.getElementById('scout').hidden), 'J closes');
// 實戰量測：主角打人、被打都會記下來，估算改用實戰數字
const m = await ev(async () => { const S = Sango, G = S.G, me = G.me, foe = G.L.ents.find(e => e.kind === 'mon' && !e.dead && e.side !== 0 && !e.fort);
  for (let i = 0; i < 4; i++) { S.hit(me, foe, { phys: 20 }, {}); foe.hp = foe.maxHp; S.G.time = (S.G.time || 0) + 1.01; }
  const hp0 = me.hp; for (let i = 0; i < 6; i++) { S.hit(foe, me, { phys: 30 }, { melee: 1 }); me.hp = me.maxHp; }
  return { dps: S.Scout.heroDps(), taken: S.Scout.taken('phys', foe.lvl) }; });
ok(m.dps.real >= 3 && m.taken.real >= 5, 'scout uses measured combat numbers ' + JSON.stringify(m));
// 藥水算進去；敵將有機會拿到好武器、全身好裝
const pg = await ev(() => { const S = Sango, me = S.G.me, h = S.G.hero; const keep = h.pots.hp; h.pots.hp = 0; const a = S.Scout.surviveT(me.maxHp * 0.2, 1.2); h.pots.hp = 10; const b = S.Scout.surviveT(me.maxHp * 0.2, 1.2); h.pots.hp = keep;
  const tags = {}; S.Roster.all.slice(0, 400).forEach(n => { if (S.Off.has(n)) return; const t = S.Off.profile(n).gearTag || 'none'; tags[t] = (tags[t] || 0) + 1; });
  const full = S.Roster.all.find(n => !S.Off.has(n) && S.Off.profile(n).gearTag === 'unique' && S.Off.profile(n).K.ai !== 'caster'); const x = full && S.GenStat.explain(full, 60);
  return { a: +a.toFixed(1), b: +b.toFixed(1), tags, full, fullGear: x && +x.gear.d.toFixed(2) }; });
ok(pg.b > pg.a * 3, 'potions extend survival time ' + JSON.stringify(pg));
ok(pg.tags.weapon > 40 && pg.tags.full > 5 && pg.tags.unique >= 1, 'some enemy generals carry good weapons or full good sets');
ok(!pg.full || pg.fullGear > 1.5, 'a full-unique general really hits harder through gear');
ok(!errs.length, 'no page errors ' + errs.join(' | '));
await b.close();
