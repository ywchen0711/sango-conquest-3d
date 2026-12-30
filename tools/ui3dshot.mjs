// 積木版介面截圖：標題（存檔欄、選職業）、背包（3D 物品圖示、紙娃娃）、圖鑑頁。node tools/ui3dshot.mjs 資料夾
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
const ev = (f, ...a) => page.evaluate(f, ...a);
const out = process.argv[2] || '.';
await page.goto('http://local.test/index.html'); await wait(800);
// 建一個有裝備的存檔
await ev(() => { const S = Sango; const h = S.newHero('lancer', '測試'); S.startGame(0, h); });
await wait(1200);
await ev(() => { const S = Sango, G = S.G, h = G.hero; ['weapon', 'armor', 'helm', 'offhand', 'gloves', 'boots', 'belt', 'amulet', 'ring1'].forEach((slot, i) => { h.equip[slot] = S.makeItem(30 + i * 6, ['magic', 'rare', 'unique', 'set'][i % 4], { slot, kind: slot === 'weapon' ? 'spear' : undefined }); });
  for (let i = 0; i < 24; i++) h.inv.push(S.makeItem(5 + i * 3, ['normal', 'magic', 'rare', 'unique'][i % 4])); h.inv.push({ potion: 'hp', n: 3 }); if (G.refresh) G.refresh(); G.save(); });
await page.keyboard.press('i'); await wait(1500); await page.screenshot({ path: path.join(out, 'ui-inv.png') });
await page.goto('http://local.test/index.html'); await wait(1500); await page.screenshot({ path: path.join(out, 'ui-title.png') });
await ev(() => { const b = document.querySelector('[data-new]'); if (b) b.click(); }); await wait(1500); await page.screenshot({ path: path.join(out, 'ui-picker.png'), fullPage: false });
await page.goto('http://local.test/gallery.html'); await wait(2500); await page.screenshot({ path: path.join(out, 'ui-gallery.png') });
console.log(errs.length ? 'ERR ' + errs.slice(0, 5).join(' | ') : 'no errors');
await b.close();
