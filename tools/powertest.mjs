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
// 國力難度：node tools/powertest.mjs
const ev = (f, ...a) => page.evaluate(f, ...a);
await page.goto('http://local.test/index.html'); await wait(800);
await ev(() => { const S = Sango; const h = S.newHero('guardian', ''); h.lvl = 20; S.startGame(11, h); S.G.onHeroDeath = () => {}; });
await wait(800);
const base = await ev(() => { const S = Sango, h = S.G.hero; return { p: S.Conq.power(h), wan: S.Conq.lvl(h, 'wan'), xu: S.Conq.lvl(h, 'xuchang') }; });
ok(base.p === 0 && base.wan === 13, 'start: power 0, 宛 lv 13 ' + JSON.stringify(base));
await ev(() => Sango.Conq.go('wan', 'xuchang')); await wait(600);
const g0 = await ev(() => Sango.G.L.spawns.filter(s => s.mlvl && !s.cityBoss && Math.abs(s.x - Sango.G.L.center.x) < 9 && Math.abs(s.y - Sango.G.L.center.y) < 9).length);
// 打下 10 座
await ev(() => { const S = Sango, q = S.G.hero.conq; ['luoyang', 'runan', 'xiaopei', 'xiapi', 'shouchun', 'jianye', 'pingyuan', 'ye', 'linzi', 'jinyang'].forEach(k => q.own[k] = 'guardian'); });
const p10 = await ev(() => { const S = Sango, h = S.G.hero; return { p: S.Conq.power(h), wan: S.Conq.lvl(h, 'wan'), own: S.Conq.lvl(h, 'luoyang') }; });
ok(p10.p === 10 && p10.wan === 43 && p10.own > 9, 'power 10: 敵城 +30 級, 前線我軍城跟著升 ' + JSON.stringify(p10));
await ev(() => Sango.Conq.go('wan', 'xuchang', true)); await wait(600);
const g1 = await ev(() => { const L = Sango.G.L; return { packs: L.spawns.filter(s => s.n === 5 && !s.cityBoss && Math.abs(s.x - L.center.x) < 8 && Math.abs(s.y - L.center.y + 2) < 8).length, lvl: L.mlvl }; });
ok(g1.packs >= 8 && g1.lvl === 43, 'garrison grows ' + JSON.stringify(g1) + ' (before ~' + g0 + ')');
await ev(() => { const G = Sango.G; G.me.x = G.L.sideBossAt.x + .5; G.me.y = G.L.sideBossAt.y + 4; G.me.hp = G.me.maxHp = 1e7; }); await wait(1500);
const boss = await ev(() => { const b = Sango.G.L.ents.find(e => e.cityBoss); return b && { hp: Math.round(b.maxHp), lvl: b.lvl }; });
ok(boss && boss.lvl >= 43, 'boss at power level ' + JSON.stringify(boss));
// 過半：諸侯結盟
await ev(() => { const S = Sango, q = S.G.hero.conq; Object.keys(q.own).slice(0, 18).forEach(k => q.own[k] = 'guardian'); window._m = []; const m0 = S.G.msg; S.G.msg = function (t) { window._m.push(t); return m0.apply(this, arguments); }; for (let i = 0; i < 6; i++) S.Conq.aiTurn(S.G.hero); });
const msgs = await ev(() => window._m);
const vsMe = msgs.filter(t => /進攻 .*被我軍擊退|我軍失守/.test(t)).length;
ok(msgs.some(t => t.includes('結盟')) && vsMe >= 2, 'alliance vs player: ' + vsMe + ' attacks on us in 6 turns');
await ev(() => Sango.Conq.toggleMap()); await wait(200);
ok(await ev(() => (document.querySelector('.cpow') || {}).textContent || ''), 'map shows ' + await ev(() => (document.querySelector('.cpow') || {}).textContent));
ok(errs.length === 0, 'no errors ' + errs.slice(0, 5).join(' | '));
await b.close();
