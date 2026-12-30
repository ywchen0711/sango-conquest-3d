// 名將對決 3D 截圖：開打後連拍，並把每位武將輪流擺成各種招式動作。node tools/duelshot.mjs 資料夾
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
// 名將對決：node tools/dueltest.mjs [截圖資料夾] [模擬局數]
const ev = (f, ...a) => page.evaluate(f, ...a);
await page.goto('http://local.test/index.html'); await wait(800);
await page.click('#btn-duel'); await wait(500);
await ev(() => { Sango.Duel.noStats = true; });
await page.click('[data-a=start]'); await wait(300);
for (let i = 0; i < 40 && await ev(() => Sango.Duel.Q.phase === 'draft'); i++) { if (await ev(() => Sango.Duel.Q.order[Sango.Duel.Q.turn] === 0)) await page.click('.dcard.can'); await wait(120); }
await page.click('[data-a=fight]'); await wait(600);
await shot('d-start');
// 一般攻擊：凍結時間，先擺蓄力、再擺剛砍中（有刀光）
await ev(() => { Sango.Duel.Q.speed = 0; Oath.D3.user.zoom = 1.8; }); await wait(700);
for (const [n, st] of [['wind', { atkT: .1 }], ['hit', { atkT0: .05 }], ['follow', { atkT0: .16 }]]) {
  await ev(st => { const Q = Sango.Duel.Q; Q.units.forEach(u => { u.castT0 = null; u.hitT = null; u.atkBig = 0; if (st.atkT != null) { u.atkT = st.atkT; u.atkT0 = null; } else { u.atkT = 9; u.atkT0 = Q.t - st.atkT0; } }); }, st);
  await wait(n === 'wind' ? 500 : 200); await shot('atk-' + n);
}
await ev(() => { Oath.D3.user.zoom = 1; Sango.Duel.Q.units.forEach(u => { u.atkT0 = null; }); });
const kinds = (process.argv[3] || 'strike,sweep,pierce,berserk,volley').split(',');
await ev(ks => { const Q = Sango.Duel.Q; Q.speed = 0; Q.units.filter(u => u.hp > 0).forEach((u, i) => { u.castKind = ks[i % ks.length]; u.castT0 = Q.t - ({ strike: .22, sweep: .45, pierce: .3, berserk: .5, volley: .5, rally: .4, thunder: .4, heal: .5, charge: .2, guard: .3, roar: .35, snipe: .6, fire: .35, wind: .5, taunt: .45, slowall: .4, selfheal: .3 }[ks[i % ks.length]] || .4); u.atkT0 = null; u.hitT = null; }); }, kinds);
await wait(1500); await shot('d-poses');
await ev(() => { Sango.Duel.Q.speed = 1; }); await wait(4000); await shot('d-mid');
await ev(() => { Oath.D3.user.yaw = .75; Oath.D3.user.dp = .25; }); await wait(1200); await shot('d-rot');
console.log(Object.entries(await ev(() => { const o = {}; Sango.Duel.Q.units.forEach(u => { o[u.g.name] = (Sango.L3.lookOf(u.g) || {}).weapon + (Sango.L3.lookOf(u.g).mount ? '/馬' : ''); }); return o; })).join(' '));
console.log(errs.length ? 'ERR ' + errs.slice(0, 4).join(' | ') : 'no errors');
await b.close();
