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
// 攻城物件特寫：node tools/assaultshot.mjs 資料夾
const ev = (f, ...a) => page.evaluate(f, ...a), out = process.argv[2];
await page.goto('http://local.test/index.html'); await wait(800);
await ev(() => { const S = Sango; const h = S.newHero('lancer', '測'); h.lvl = 40; S.startGame(11, h); S.G.onHeroDeath = () => {}; });
await wait(1000);
for (const [id, what] of [['luoyang', 'banner'], ['luoyang', 'granary'], ['beiping', 'beacon'], ['beiping', 'tunnel']]) {
  await ev(id => { const S = Sango, C = S.Conq, q = C.ensure(S.G.hero); if (q.own[id] === q.fac) q.own[id] = 'neutral'; if (S.G.L.city !== id) C.go(id, null, true); S.G.me.maxHp = S.G.me.hp = 1e9; }, id); await wait(700);
  const okk = await ev(w => { const G = Sango.G, L = G.L; const t = w === 'tunnel' ? L.assault.tunnel : L.assault.objs.find(e => e.siegeObj === w); if (!t) return false; G.me.x = t.x - 1.5; G.me.y = t.y + 1.5; L.ents.forEach(e => { if (e.kind === 'mon' && !e.fort && !e.siegeObj && !e.cityBoss) e.x = e.y = 1; }); if (Sango.Render) Sango.Render.zoom = 2; return true; }, what);
  await wait(1200); if (okk) await page.screenshot({ path: path.join(out, 'o-' + what + '.png'), clip: { x: 450, y: 230, width: 500, height: 400 } });
}
console.log(errs.length ? 'ERR ' + errs.slice(0, 4).join(' | ') : 'no errors'); await b.close();
