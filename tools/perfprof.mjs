// 山寨與山洞：隨機據點、高等級菁英、寶箱要剿平才打得開、洞口進出、剿平賞賜、城門的路沒被擋住。node tools/lairtest.mjs [截圖資料夾]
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
const ev = (f, ...a) => page.evaluate(f, ...a);
// 效能量測：主角 60 級在敵城自動練功 30 秒，記錄每幀時間與 CPU 熱點（自身時間最多的函式）
const SECS = +(process.argv[3] || 30);
await page.goto('http://local.test/index.html'); await wait(800); if (process.argv[5]) await ev((q) => { window.QLV = +q; }, process.argv[5]);
await ev(() => { const S = Sango, h = S.newHero('guardian', '測試'); h.lvl = 60; h.statPts = 295; h.skillPts = 60; S.startGame(13, h); S.G.onHeroDeath = () => {}; });
await wait(1200);
await ev(async () => { const S = Sango, G = S.G, h = G.hero, A = S.Auto, C = S.Conq, q = C.ensure(h);
  for (let i = 0; i < 14; i++) h.inv.push(S.makeItem(60, i % 3 ? 'magic' : 'rare', { cls: h.cls }));
  A.cfg().points = true; A.cfg().equip = true; A.spendPoints(); A.equipBetter(true); G.refresh();
  const home = C.mine(h)[0], tgt = C.ADJ[home].filter(n => q.own[n] !== q.fac)[0]; C.go(tgt, home, true); await new Promise(r => setTimeout(r, 1500));
  A.cfg().mode = 'farm'; A.toggle(true); if (window.QLV != null) S.W3.setQuality(window.QLV);
  window._ft = []; let last = performance.now(); (function f() { const n = performance.now(); window._ft.push(n - last); last = n; requestAnimationFrame(f); })(); });
await ev(() => { const B = window.Brick3D || window.B3 || null; });
await ev(() => { const S = Sango; const B = S.B3 || window.B3D || window.Brick; window._cf = { n: 0, keys: {}, hero: 0 }; const o = window.Oath.B3, c0 = o.cachedFigure; o.cachedFigure = function (look, opts) { window._cf.n++; try { const k = JSON.stringify([look, opts || {}]).length; window._cf.keys[k] = (window._cf.keys[k] || 0) + 1; } catch (e) {} const st = new Error().stack; const w = /entFig/.test(st) ? 'ent' : 'other'; window._cf[w] = (window._cf[w] || 0) + 1; window._cf.sample = window._cf.sample || Object.keys(look || {}).filter(k => look[k] && typeof look[k] === 'object' && !Array.isArray(look[k])).slice(0, 8); return c0.apply(this, arguments); };  });
const cdp = await page.target().createCDPSession();
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start');
await wait(SECS * 1000);
const { profile } = await cdp.send('Profiler.stop');
const gpu = await ev(() => { const R = Sango.W3 && Sango.W3._R ? Sango.W3._R() : (window.W3 && window.W3._R && window.W3._R()); if (!R) return null; R.info.autoReset = true; return { calls: R.info.render.calls, tris: R.info.render.triangles, geos: R.info.memory.geometries, tex: R.info.memory.textures, progs: (R.info.programs || []).length, shadow: R.shadowMap.enabled, pr: R.getPixelRatio() }; });
console.log('gpu', JSON.stringify(gpu));
const cmp = await ev(async () => { const W3 = Sango.W3, R = W3._R(), out = {}; for (const q of [0, 3]) { W3.setQuality(q); await new Promise(r => setTimeout(r, 800)); out[q] = { calls: R.info.render.calls, tris: R.info.render.triangles, pr: R.getPixelRatio() }; } W3.setQuality(null); return out; });
console.log('high vs verylow', JSON.stringify(cmp));
const fr = await ev(() => { const a = window._ft.slice(10).sort((x, y) => x - y); const avg = a.reduce((s, x) => s + x, 0) / a.length; return { frames: a.length, avgMs: +avg.toFixed(1), p50: +a[a.length >> 1].toFixed(1), p95: +a[Math.floor(a.length * 0.95)].toFixed(1), max: +a[a.length - 1].toFixed(1), ents: Sango.G.L.ents.length, items: Sango.G.L.items.length, size: Sango.G.L.w + 'x' + Sango.G.L.h }; });
// 自身時間
const self = {}, byId = {}; profile.nodes.forEach(n => byId[n.id] = n);
const dt = {}; for (let i = 0; i < profile.samples.length; i++) { const id = profile.samples[i]; dt[id] = (dt[id] || 0) + (profile.timeDeltas[i] || 0); }
let total = 0; for (const id in dt) { const n = byId[id], cf = n.callFrame; const k = (cf.functionName || '(anon)') + ' ' + (cf.url || '').split('/').pop().replace(/\?.*/, '') + ':' + (cf.lineNumber + 1); self[k] = (self[k] || 0) + dt[id]; total += dt[id]; }
const top = Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 28).map(([k, v]) => (v / total * 100).toFixed(1).padStart(5) + '%  ' + k);
console.log(JSON.stringify(fr)); console.log(JSON.stringify(await ev(() => window._cf && { n: window._cf.n, ent: window._cf.ent, other: window._cf.other, objKeys: window._cf.sample, obj: window._cf.obj, distinct: Object.keys(window._cf.keys).length, top: Object.entries(window._cf.keys).sort((a, b) => b[1] - a[1]).slice(0, 4) }))); console.log(top.join('\n'));
if (process.argv[4]) fs.writeFileSync(process.argv[4], JSON.stringify(profile));
console.log('errors:', errs.length, errs.slice(0, 3).join(' | '));
await b.close();
