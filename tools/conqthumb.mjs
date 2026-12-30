// 瀏覽器測試：選角、進地城、戰鬥、打開各面板、截圖。node tools/browsertest.mjs [截圖資料夾]
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const shots = process.argv[2];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await b.newPage(); await page.setViewport({ width: 960, height: 540 });
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.setRequestInterception(true);
page.on('request', r => { const u = new URL(r.url()); if (u.host !== 'local.test') return r.abort(); const f = path.join(root, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  const ext = path.extname(f); r.respond({ status: fs.existsSync(f) ? 200 : 404, contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }[ext] || 'application/octet-stream', body: fs.existsSync(f) ? fs.readFileSync(f) : '' }); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const shot = async n => { if (shots) await page.screenshot({ path: path.join(shots, n + '.png') }); };
// 大廳縮圖：node tools/conqthumb.mjs out.jpg
const ev = (f, ...a) => page.evaluate(f, ...a);
await page.goto('http://local.test/index.html'); await wait(800);
await ev(() => { const S = Sango; const h = S.newHero('lancer', '馬超'); h.lvl = 20; S.startGame(11, h); });
await wait(1000);
await ev(() => { const S = Sango, G = S.G; G.onHeroDeath = () => {}; S.Conq.go('changan', 'tianshui'); G.me.x = G.L.sideBossAt.x + .5; G.me.y = G.L.sideBossAt.y + 6; });
await wait(1500);
await ev(() => { const S = Sango, q = S.G.hero.conq; ['wuwei','tianshui','changan','hanzhong'].forEach(k => q.own[k] = 'lancer'); q.month = 7; S.Conq.toggleMap(); const st = document.createElement('style'); st.textContent = '.conqbox{width:940px;padding:6px 10px}.conqbox .hint{display:none}.conqsvg{max-height:440px}'; document.head.appendChild(st); S.Conq.toggleMap(true); });
await wait(400);
await page.screenshot({ path: process.argv[2], type: 'jpeg', quality: 88 });
await b.close();
