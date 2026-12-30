// 紙娃娃 3D 截圖：換不同裝備，拍世界裡的主角與裝備欄。node tools/dollshot3d.mjs 資料夾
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
await ev(() => { const S = Sango; const h = S.newHero('guardian', ''); S.startGame(11, h); }); await wait(1500);
await ev(() => { Sango.Render.zoom = (Sango.Render.zoom || 2) * 2.2; });
const sets = [
  ['bare', {}],
  ['t0-axe', { weapon: ['axe', 8, 'normal'], armor: [0, 8], helm: [0, 8], boots: [0, 8] }],
  ['t1-spear', { weapon: ['spear', 30, 'magic'], armor: [0, 30], helm: [0, 30], offhand: [0, 30], gloves: [0, 30] }],
  ['t3-sword', { weapon: ['sword', 80, 'unique'], armor: [0, 80], helm: [0, 80], offhand: [0, 80], gloves: [0, 80], boots: [0, 80] }],
  ['bow', { weapon: ['bow', 50, 'rare'], armor: [0, 50], helm: [0, 50] }],
  ['mace', { weapon: ['mace', 60, 'rare'], armor: [0, 60], offhand: [0, 60] }],
];
const sigs = [];
for (const [n, eq] of sets) {
  const sig = await ev(eq => { const S = Sango, G = S.G, h = G.hero; h.equip = {}; Object.keys(eq).forEach(slot => { const v = eq[slot]; h.equip[slot] = slot === 'weapon' ? S.makeItem(v[1], v[2], { slot, kind: v[0] }) : S.makeItem(v[1], 'normal', { slot }); }); if (G.refresh) G.refresh(); return S.dollSig(h) + ' → ' + JSON.stringify((({ weapon, armor, metal, hairStyle, shield, glove, boots, cape }) => ({ weapon, armor, metal, hairStyle, shield, glove, boots, cape }))(S.L3.dollLook(h))); }, eq);
  sigs.push(n + ': ' + sig); await wait(500);
  await page.screenshot({ path: path.join(out, 'doll-' + n + '.png'), clip: { x: 450, y: 220, width: 500, height: 420 } });
  if (n === 'mace') { await ev(() => { const G = Sango.G; G.me.atkAnim = .3; G.me.atkMax = .5; G.me.atkKind = 'melee'; }); await wait(30); await page.screenshot({ path: path.join(out, 'doll-swing.png'), clip: { x: 450, y: 220, width: 500, height: 420 } }); }
}
console.log(sigs.join('\n'));
await page.keyboard.press('i'); await wait(800); await page.screenshot({ path: path.join(out, 'doll-inv.png') });
console.log(errs.length ? 'ERR ' + errs.slice(0, 5).join(' | ') : 'no errors');
await b.close();
