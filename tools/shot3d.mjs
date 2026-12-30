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
// 積木版截圖：node tools/shot3d.mjs outdir [class] [city]
const ev = (f, ...a) => page.evaluate(f, ...a);
const out = process.argv[2] || '.', cls = process.argv[3] || 'guardian', city = process.argv[4] || '';
await page.goto('http://local.test/index.html'); await wait(800);
await ev(c => { const S = Sango; const h = S.newHero(c, ''); S.startGame(11, h); }, cls);
await wait(1500);
if (city) { await ev(c => { const S = Sango; S.Conq.go ? S.Conq.go(c) : S.Conq.enter(c); }, city); await wait(1500); }
// 走幾步讓畫面動起來
await ev(() => { const G = Sango.G, me = G.me; me.path = Sango.findPath(G.L, me.x, me.y, me.x + 6, me.y + 3, 2500); });
await wait(1500);
const fps = await ev(() => new Promise(res => { let n = 0; const t0 = performance.now(); function f() { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(f); else res(n / 2); } requestAnimationFrame(f); }));
console.log('hero screen', JSON.stringify(await ev(() => { const S = Sango, me = S.G.me; return S.Render.toScreen(me.x, me.y).map(Math.round); })), 'fps', fps, 'ents', await ev(() => Sango.G.L.ents.length), 'city', await ev(() => Sango.G.L.city));
await page.screenshot({ path: path.join(out, 'w3d.png') });
console.log(errs.length ? 'ERR ' + errs.slice(0, 5).join(' | ') : 'no errors');
await b.close();
