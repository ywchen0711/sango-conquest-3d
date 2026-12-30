// 名將對決自動平衡：node tools/dueltune.mjs [回合數] [每回合場數]，輸出 tools/tuned.json（各武將兵力倍率，貼進 duel.js 的 TROOP）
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
page.setDefaultTimeout(0); 
const ev = (f, ...a) => page.evaluate(f, ...a);
await page.goto('http://local.test/index.html'); await wait(800);
const ITER = +process.argv[2] || 4, N = +process.argv[3] || 1500;
for (let it = 0; it < ITER; it++) {
  const r = await ev((N) => {
    const D = Sango.Duel, ids = D.GENS.map(g => g.id), win = {}, cnt = {};
    for (let k = 0; k < N; k++) {
      const sh = ids.slice().sort(() => Math.random() - .5), A = sh.slice(0, 5), B = sh.slice(5, 10), res = D.simMatch(A, B), wA = res.score[0] >= 3;
      A.forEach(i => { cnt[i] = (cnt[i] || 0) + 1; if (wA) win[i] = (win[i] || 0) + 1; }); B.forEach(i => { cnt[i] = (cnt[i] || 0) + 1; if (!wA) win[i] = (win[i] || 0) + 1; });
    }
    const rate = {}; ids.forEach(i => rate[i] = 100 * (win[i] || 0) / (cnt[i] || 1));
    // 依勝率調整三圍
    D.GENS.forEach(g => { g.tp = Math.max(.6, Math.min(1.8, (g.tp || 1) * (1 + (50 - rate[g.id]) / 100 * .6))); });
    const v = Object.values(rate).sort((a, b) => a - b); return { min: v[0], max: v[v.length - 1], p10: v[20], p90: v[180] };
  }, N);
  console.log('iter', it, JSON.stringify(r));
}
const out = await ev(() => Object.fromEntries(Sango.Duel.GENS.map(g => [g.id, Math.round((g.tp || 1) * 100) / 100])));
fs.writeFileSync(path.join(root, 'tools', 'tuned.json'), JSON.stringify(out));
await b.close();
