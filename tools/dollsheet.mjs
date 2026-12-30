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
// 紙娃娃預覽：node tools/dollsheet.mjs out.png
await page.goto('http://local.test/index.html'); await wait(800);
await page.evaluate(() => {
  const S = Sango, cls = Object.keys(S.CLASSES), sc = 5, cw = 40 * sc;
  const c = document.createElement('canvas'); c.width = cw * 5; c.height = cw * cls.length / 2 + 30;
  c.style = 'position:fixed;left:0;top:0;z-index:999;background:#3a3a30'; document.body.appendChild(c);
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.fillStyle = '#4a4a3c'; g.fillRect(0, 0, c.width, c.height);
  const it = (slot, t) => ({ slot, base: S.ARMORS[slot].names[t], q: 'normal', aff: [] });
  cls.slice(0, 6).forEach((k, row) => {
    for (let col = 0; col < 5; col++) {
      const h = S.newHero(k, 'x'); const wk = { berserker: 'axe', guardian: 'sword', ranger: 'sword', lancer: 'spear', monk: 'spear' }[k];
      h.equip = {}; if (col > 0) { h.equip.helm = it('helm', col - 1); h.equip.armor = it('armor', Math.min(3, col - 1)); }
      const img = S.dollImg(h, 0, null);
      g.drawImage(img, col * cw, row * cw * 1 - 0, cw, cw);
    }
  });
  window._sheet = c;
});
await wait(200);
await page.screenshot({ path: process.argv[2], clip: { x: 0, y: 0, width: 1000, height: 1200 } });
await b.close();
