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
// 讀檔回到上次的城、城池特色商店：node tools/shoptest.mjs [截圖資料夾]
const ev = (f, ...a) => page.evaluate(f, ...a);
await page.goto('http://local.test/index.html'); await wait(800);
await ev(() => { const S = Sango; const h = S.newHero('ranger', ''); h.lvl = 10; h.gold = 99999; S.startGame(11, h); });
await wait(800);
ok(await ev(() => Sango.G.L.city === 'xiangyang'), 'new hero starts in capital 襄陽: ' + await ev(() => Sango.G.L.city));
const shop = await ev(() => { const o = Sango.G.L.objs.find(o => o.cityShop); return o && o.name; });
ok(shop === '襄陽・荊襄書院', 'city shop ' + shop);
await ev(() => { const G = Sango.G, o = G.L.objs.find(o => o.cityShop); G.interact(o); });
await wait(300);
await shot('s1-shop');
const st1 = await ev(() => ({ title: Sango.G.shopTitle, n: Sango.G.stock.length, runes: Sango.G.stock.filter(i => i.rune != null).length, el: Sango.G.stock.filter(i => i.elixir).length, html: document.body.innerHTML.includes('荊襄書院') }));
ok(st1.title && st1.runes === 2 && st1.el === 1 && st1.html, 'xiangyang stock ' + JSON.stringify(st1));
// 打下江陵（藥水六折）
await ev(() => { const S = Sango; S.G.hero.conq.own.jiangling = 'ranger'; S.Conq.go('jiangling', 'xiangyang'); });
await wait(400);
const pot = await ev(() => { const G = Sango.G, o = G.L.objs.find(o => o.cityShop); G.interact(o); return { mul: G.potMul, note: G.shopNote, slots: G.stock.map(i => i.slot).filter(Boolean) }; });
ok(pot.mul === 0.6 && pot.note.includes('6 折'), 'jiangling potions 6折 ' + pot.note);
// 敵城沒有商店
await ev(() => Sango.Conq.go('xinye', 'xiangyang')); await wait(300);
ok(await ev(() => !Sango.G.L.objs.some(o => o.cityShop)), 'enemy city has no shop');
// 攻下後開店
await ev(() => { const S = Sango, G = S.G; G.onHeroDeath = () => {}; S.Conq.capture('xinye'); });
ok(await ev(() => Sango.G.L.objs.some(o => o.cityShop && o.name.includes('新野'))), 'shop opens after capture');
// 沒有營地：攻下的城也有鐵匠、賭坊、倉庫、共用寶箱
ok(await ev(() => ['smith', 'gamble', 'stash', 'shared'].every(n => Sango.G.L.objs.some(o => o.npc === n))), 'captured city gets all camp services');
// 存檔 → 重新整理 → 讀檔：回到新野
await ev(() => { document.querySelectorAll('#offpanel,.panel').forEach(e => e.remove && 0); Sango.G.save(); });
await wait(500);
await page.goto('http://local.test/index.html'); await wait(1500);
await ev(() => { const S = Sango; S.startGame(11, S.loadSlot(11)); });
await wait(800);
ok(await ev(() => Sango.G.L.city === 'xinye'), 'reload resumes in last city: ' + await ev(() => Sango.G.L.city));
ok(errs.length === 0, 'no errors ' + errs.slice(0, 5).join(' | '));
await b.close();
