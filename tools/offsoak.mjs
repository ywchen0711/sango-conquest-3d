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
// 自動練功帶武將打一分鐘：node tools/offsoak.mjs [截圖資料夾]
const ev = (f, ...a) => page.evaluate(f, ...a);
await page.goto('http://local.test/index.html'); await wait(800);
await ev(() => { const S = Sango; const h = S.newHero('jianxian', ''); h.lvl = 15; h.statPts = 0; S.startGame(11, h); });
await wait(800);
await ev(() => { const S = Sango; S.Conq.go('xiaopei'); });
await wait(800);
await ev(() => { const S = Sango; S.Conq.go('xiapi', 'xiaopei'); S.Auto.toggle(); });
const t0 = Date.now(); let lastState = '';
for (let i = 0; i < 8; i++) { await wait(5000); lastState = await ev(() => Sango.Auto.state + ' hp ' + Math.round(Sango.G.me.hp) + ' lv ' + Sango.G.hero.lvl + ' gens ' + Sango.G.L.ents.filter(e => e.general && !e.dead).length + ' city ' + Sango.G.L.city); console.log('    ', lastState); }
await shot('soak');
const r = await ev(() => ({ kills: Sango.G.hero.kills || 0, own: Sango.G.hero.conq.own.xiapi }));
console.log('    ', JSON.stringify(r));
ok(errs.length === 0, 'no errors ' + errs.slice(0, 5).join(' | '));
await b.close();
