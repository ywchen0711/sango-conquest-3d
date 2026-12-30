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
// 天下地圖 3D：node tools/map3dshot.mjs 資料夾
const out = process.argv[2];
await page.goto('http://local.test/index.html'); await wait(800);
await page.evaluate(() => { const S = Sango; S.startGame(11, S.newHero('guardian', 'x')); });
await wait(1200);
await page.evaluate(() => Sango.Conq.toggleMap()); await wait(1500);
await page.screenshot({ path: path.join(out, 'map3d.png') });
const r = await page.evaluate(() => { const b = document.querySelector('.c3.mine'); const id = b && b.dataset.city; if (b) b.click(); return { id, open: !!document.getElementById('conqmap'), city: Sango.G.L.city, n: document.querySelectorAll('.c3').length }; });
console.log(JSON.stringify(r), errs.length ? 'ERR ' + errs.slice(0, 4).join(' | ') : 'no errors'); await b.close();
