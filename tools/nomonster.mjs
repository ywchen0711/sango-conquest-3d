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
// 天下爭霸沒有怪物：node tools/nomonster.mjs
const ev = (f, ...a) => page.evaluate(f, ...a);
await page.goto('http://local.test/index.html'); await wait(800);
await ev(() => { const S = Sango; const h = S.newHero('guardian', '曹安'); h.lvl = 40; S.startGame(11, h); S.G.onHeroDeath = () => {}; });
await wait(1500);
const bad = [], seen = {};
for (const c of ['xuchang', 'wan', 'luoyang', 'xiangyang', 'chengdu', 'jianning']) {
  await ev(id => Sango.Conq.go(id, null, true), c); await wait(900);
  const r = await ev(() => { const S = Sango, G = S.G; G.me.hp = G.me.maxHp = 1e9;
    // 把整張地圖的怪都生出來
    (G.L.spawns || []).forEach(s => { if (!s.done && S.spawnPack) { try { S.spawnPack(G.L, s); } catch (e) {} } });
    return G.L.ents.filter(e => e.kind === 'mon' && !e.fort).map(e => e.type); });
  r.forEach(t => { seen[t] = (seen[t] || 0) + 1; });
  const spawnTypes = await ev(() => Sango.G.L.spawns.map(s => s.type));
  spawnTypes.concat(r).forEach(t => { if (!(t.startsWith('s_') || t.startsWith('g_') || ['bandit', 'banditBow', 'brigand', 'desertRaider', 'xbowman', 'ironRider', 'caveShaman', 'wolf', 'snowWolf', 'boar', 'bear', 'iceBear', 'snake', 'scorpion', 'warElephant'].includes(t))) bad.push(c + ':' + t); });
}
ok(bad.length === 0, 'cities: only people/animals ' + (bad.slice(0, 8).join(' ') || ''));
ok(Object.keys(seen).some(t => /wolf|boar|bear|snake|scorpion|Wolf|Bear|Elephant/.test(t)), 'some animals appear: ' + Object.keys(seen).filter(t => !t.startsWith('s_')).join(' '));
const forced = await ev(() => { const S = Sango, G = S.G; return ['zombie', 'golemRed', 'uLich', 'treantGreen', 'skelBow', 'demonRider', 'fireTiger'].map(t => S.spawnMonster(G.L, t, G.me.x + 3, G.me.y, {}).type); });
ok(forced.every(t => t.startsWith('s_') || ['wolf', 'snowWolf', 'boar', 'bear', 'iceBear', 'snake'].includes(t)), 'forced monster spawns remapped: ' + forced.join(' '));
const un = await ev(() => { const S = Sango, G = S.G; const e = S.spawnMonster(G.L, 'uSkelWar', G.me.x + 2, G.me.y, { elite: 'unique' }); return e.name + ' / ' + e.type; });
ok(!/[屍鬼魔骨魂]/.test(un), 'unique name: ' + un);
ok(errs.length === 0, 'no errors ' + errs.slice(0, 5).join(' | '));
await b.close();
