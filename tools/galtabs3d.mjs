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
// 美術圖鑑每個分頁截圖：node tools/galtabs3d.mjs 資料夾
const out = process.argv[2];
await page.goto('http://local.test/gallery.html'); await wait(2000);
const tabs = await page.evaluate(() => [...document.querySelectorAll('#tabs button')].map(b => b.dataset.tab));
for (const t of tabs) { await page.evaluate(t => [...document.querySelectorAll('#tabs button')].find(b => b.dataset.tab === t).click(), t); await wait(1800); await page.screenshot({ path: path.join(out, 'g-' + t + '.png') }); }
console.log(tabs.join(','), errs.length ? 'ERR ' + errs.slice(0, 4).join(' | ') : 'no errors'); await b.close();
