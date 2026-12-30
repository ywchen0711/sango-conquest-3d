// 群雄戰記（戰棋）測試：node tools/slgtest.mjs [截圖資料夾] [每章最多重試次數]
// 開標題 → 新遊戲 → 出陣準備 → 第一回合點選／移動／攻擊 → 交戰動畫 → 其餘由自動 AI 打完五章
import { createRequire } from 'module';
const require = createRequire('C:/WulinBricks/package.json');
const puppeteer = require('puppeteer-core'); const fs = require('fs'), path = require('path');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const shots = process.argv[2] && process.argv[2] !== '-' ? process.argv[2] : null, tries = +(process.argv[3] || 4);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new' });
const page = await b.newPage(); await page.setViewport({ width: 1400, height: 800 });
const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.setRequestInterception(true);
page.on('request', r => { const u = new URL(r.url()); if (u.host !== 'local.test') return r.abort(); const f = path.join(root, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
  const ext = path.extname(f); r.respond({ status: fs.existsSync(f) ? 200 : 404, contentType: { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png' }[ext] || 'application/octet-stream', body: fs.existsSync(f) ? fs.readFileSync(f) : '' }); });
const wait = ms => new Promise(r => setTimeout(r, ms));
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const shot = async n => { if (shots) await page.screenshot({ path: path.join(shots, n + '.png') }); };
const ev = (f, ...a) => page.evaluate(f, ...a);
await page.goto('http://local.test/index.html'); await wait(800);
await ev(() => localStorage.removeItem('sgcq-slg'));
ok(await ev(() => !!document.getElementById('btn-slg')), 'title has 群雄戰記 button');
await page.click('#btn-slg'); await wait(300);
await shot('slg-title');
await page.click('[data-a=new-casual]'); await wait(300);
// 開場對話：點幾下看看，再切快速
ok(await ev(() => !!document.getElementById('slg-talk')), 'intro dialogue shows');
await shot('slg-talk');
for (let i = 0; i < 12 && await ev(() => !!document.getElementById('slg-talk')); i++) { await page.click('#slg-talk'); await wait(60); }
ok(await ev(() => !!document.querySelector('.sprep')), 'prep panel after intro');
await shot('slg-prep');
await page.click('[data-a=deploy]'); await wait(1600);
const st = await ev(() => { const M = Sango.SLG.state(); return { turn: M.turn, phase: M.phase, mine: M.units.filter(u => u.side === 0).length, foes: M.units.filter(u => u.side === 1).length, busy: M.busy }; });
ok(st.turn === 1 && st.mine === 3 && st.foes === 11 && !st.busy, 'chapter 1 turn 1 ' + JSON.stringify(st));
// 用滑鼠點：選關羽 → 移到敵人旁 → 攻擊
const cv = await page.$('#slg-cv'), box = await cv.boundingBox();
const tileXY = async (x, y) => { const p = await ev((x, y) => { const S3 = window.Oath && Oath.S3; if (!S3 || !S3.on()) return null; S3.user.zoom = 1; const q = S3.project(x, y, null); return [q[0] / 960, q[1] / 520]; }, x, y); return p ? [box.x + p[0] * box.width, box.y + p[1] * box.height] : [box.x + (x + .5) * box.width / 24, box.y + (y + .5) * box.height / 13]; };
const gy = await ev(() => { const u = Sango.SLG.state().units.find(u => u.id === 'guanyu'); return [u.x, u.y]; });
await page.mouse.click(...(await tileXY(...gy))); await wait(100);
ok(await ev(() => Sango.SLG.state().st === 'move'), 'click selects 關羽, shows range');
await shot('slg-range');
await page.mouse.click(...(await tileXY(5, 6))); await wait(400);
ok(await ev(() => Sango.SLG.state().st === 'act' && !!document.querySelector('.sact')), 'move → action menu');
await shot('slg-act');
await page.click('[data-act=wait]'); await wait(100);
// 敵人範圍
await page.mouse.click(...(await tileXY(9, 4))); await wait(100);
ok(await ev(() => !!Sango.SLG.state().threat), 'click enemy shows threat range');
await shot('slg-threat');
await page.mouse.click(...(await tileXY(9, 4)));
// 張飛去打最近的敵人（交戰動畫要真的跑）
await ev(() => { const e = Sango.SLG.state().units.find(u => u.side === 1 && u.x === 9 && u.y === 8); e.x = e.px = 4; e.y = e.py = 7; });
const zf = await ev(() => { const M = Sango.SLG.state(), u = M.units.find(u => u.id === 'zhangfei'), r = Sango.SLG.reach(u); const t = M.units.filter(e => e.side === 1); for (const k of Object.keys(r)) { if (k[0] === '_') continue; const [x, y] = k.split(',').map(Number); const e = t.find(e => Math.abs(e.x - x) + Math.abs(e.y - y) === 1); if (e) return { u: [u.x, u.y], to: [x, y], t: [e.x, e.y] }; } return null; });
if (zf) {
  await page.mouse.click(...(await tileXY(...zf.u))); await wait(80); await page.mouse.click(...(await tileXY(...zf.to))); await wait(400);
  await page.click('[data-act=attack]'); await wait(80); await page.mouse.click(...(await tileXY(...zf.t))); await wait(150);
  ok(await ev(() => !!document.querySelector('.sfc')), 'forecast panel');
  await shot('slg-forecast');
  await ev(() => { Sango.SLG.save().speed = 2; });
  await page.click('[data-a=fight]'); await wait(2500);
  ok(await ev(() => !document.getElementById('duel').hidden && Sango.Duel.Q.phase === 'battle'), 'skirmish auto-battle shows');
  await shot('slg-skirmish');
  for (let i = 0; i < 60 && await ev(() => !document.getElementById('duel').hidden); i++) await wait(500);
  ok(await ev(() => document.getElementById('duel').hidden), 'skirmish ends and returns to map');
  await wait(300);
  for (let i = 0; i < 6 && await ev(() => !!document.querySelector('.slv,#slg-talk')); i++) { await page.click(await ev(() => document.querySelector('.slv') ? '[data-a=lvok]' : '#slg-talk')); await wait(80); }
  await shot('slg-after');
}
// 其餘全自動
await ev(() => { Sango.SLG.fast = true; Sango.Duel.fast = true; Sango.SLG.save().anim = false; });
const log = [];
const t0 = Date.now();
for (let guard = 0; guard < 400; guard++) {
  const s = await ev(() => ({ res: !!document.querySelector('.sres'), next: !!document.querySelector('[data-a=next]'), retry: !!document.querySelector('[data-a=retry]'), prep: !!document.querySelector('.sprep'), ch: Sango.SLG.state() && Sango.SLG.state().ch, turn: Sango.SLG.state() && Sango.SLG.state().turn, done: !!document.querySelector('.sres') && !document.querySelector('[data-a=next]') && !document.querySelector('[data-a=retry]') }));
  if (s.done) { log.push({ ch: s.ch, r: 'win', turn: s.turn }); break; }
  if (s.prep) { await page.click('[data-a=deploy]'); await wait(30); continue; }
  if (s.next) { log.push({ ch: s.ch, r: 'win', turn: s.turn, alive: await ev(() => Sango.SLG.save().roster.map(r => r.id + ':' + r.lv).join(' ')) }); await page.click('[data-a=next]'); await wait(30); continue; }
  if (s.retry) { log.push({ ch: s.ch, r: 'lose', turn: s.turn }); if (log.filter(l => l.ch === s.ch && l.r === 'lose').length > tries) break; await page.click('[data-a=retry]'); await wait(30); continue; }
  if (s.turn > 40) { log.push({ ch: s.ch, r: 'lose', turn: s.turn, why: 'stall' }); if (log.filter(l => l.ch === s.ch && l.r === 'lose').length > tries) break; await ev(() => Sango.SLG.retryChapter()); continue; }
  await ev(() => Sango.SLG.botTurn()); await wait(10);
}
log.forEach(l => console.log('     ', JSON.stringify(l)));
console.log('      last', await ev(() => { const M = Sango.SLG.state(); return 'ch' + M.ch + ' t' + M.turn + ' ph' + M.phase + ' busy' + M.busy + ' st ' + M.st + ' ' + M.units.filter(u => u.hp > 0).map(u => u.side + u.id + '@' + u.x + ',' + u.y).join(' ') + ' UI ' + document.getElementById('slg-ui').textContent.slice(0, 80); }));
const wins = log.filter(l => l.r === 'win').map(l => l.ch);
ok(wins.length === 5, 'bot cleared chapters ' + JSON.stringify(wins) + ' in ' + ((Date.now() - t0) / 1000).toFixed(0) + 's');
await shot('slg-end');
ok(!errs.length, 'no errors ' + errs.slice(0, 5).join(' | '));
await b.close();
