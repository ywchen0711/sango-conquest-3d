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
// 名將對決：node tools/dueltest.mjs [截圖資料夾] [模擬局數]
const ev = (f, ...a) => page.evaluate(f, ...a);
await page.goto('http://local.test/index.html'); await wait(800);
ok(await ev(() => !!document.getElementById('btn-duel')), 'title has 名將對決 button');
await page.click('#btn-duel'); await wait(500);
ok(await ev(() => !document.getElementById('duel').hidden), 'duel screen opens');
await shot('duel-intro');
await ev(() => { Sango.Duel.fast = true; Sango.Duel.noStats = true; });
await page.click('[data-a=start]'); await wait(300);
// 選將：輪到玩家就點第一張能選的卡
for (let i = 0; i < 40 && await ev(() => Sango.Duel.Q.phase === 'draft'); i++) {
  if (await ev(() => Sango.Duel.Q.order[Sango.Duel.Q.turn] === 0)) { if (i === 2) await shot('duel-draft'); await page.click('.dcard.can'); }
  await wait(120);
}
const q = await ev(() => ({ phase: Sango.Duel.Q.phase, mine: Sango.Duel.Q.mine.length, cpu: Sango.Duel.Q.cpu.length }));
ok(q.phase === 'prep' && q.mine === 5 && q.cpu === 5, 'draft done 5 vs 5: ' + JSON.stringify(q));
// 戰前：換陣型、換招、往前排
await page.click('[data-form=fengshi]'); await page.click('[data-up="1"]');
await page.click('.drow[data-slot="0"] .dmvs button:not(.on)');
const prep = await ev(() => ({ form: Sango.Duel.Q.my.form, load: Sango.Duel.Q.my.team.map(m => m.load.length) }));
ok(prep.form === 'fengshi' && prep.load.every(n => n === 2), 'prep: form + 2 moves each ' + JSON.stringify(prep));
await shot('duel-prep');
await page.click('[data-a=fight]'); await wait(2500);
await shot('duel-battle');
// 看招式有沒有放出來
await wait(3500); await shot('duel-battle2');
for (let r = 0; r < 5 && await ev(() => Sango.Duel.Q.phase !== 'matchEnd'); r++) {
  if (await ev(() => Sango.Duel.Q.phase === 'battle')) await page.click('[data-a=skip]');
  await wait(200);
  if (r === 0) await shot('duel-round');
  if (await ev(() => Sango.Duel.Q.phase === 'roundEnd')) { await page.click('[data-a=next]'); await wait(200); await page.click('[data-a=fight]'); await wait(300); }
}
const end = await ev(() => ({ phase: Sango.Duel.Q.phase, score: Sango.Duel.Q.score, log: Sango.Duel.Q.log.map(l => l.terr + ':' + l.w + (l.timeout ? 't' : '')) }));
ok(end.phase === 'matchEnd' && Math.max(...end.score) === 3, 'match ends best of 5: ' + JSON.stringify(end));
await shot('duel-end');
// 平衡：隨機隊伍互打很多局，看各武將的勝率、每戰時間
const N = Number(process.argv[3] || 60);
const bal = await ev((N) => {
  const D = Sango.Duel, ids = D.GENS.map(g => g.id), win = {}, cnt = {}, times = [], timeouts = [];
  let t0 = 0;
  for (let k = 0; k < N; k++) {
    const sh = ids.slice().sort(() => Math.random() - .5), A = sh.slice(0, 5), B = sh.slice(5, 10);
    const r = D.simMatch(A, B);
    const wA = r.score[0] >= 3;
    A.forEach(i => { cnt[i] = (cnt[i] || 0) + 1; if (wA) win[i] = (win[i] || 0) + 1; });
    B.forEach(i => { cnt[i] = (cnt[i] || 0) + 1; if (!wA) win[i] = (win[i] || 0) + 1; });
    r.log.forEach(l => { if (l.timeout) timeouts.push(1); });
    times.push(D.Q.t);
  }
  const rate = ids.map(i => [i, Math.round(100 * (win[i] || 0) / (cnt[i] || 1))]).sort((a, b) => b[1] - a[1]);
  return { rate, avgT: times.reduce((a, b) => a + b, 0) / times.length, timeouts: timeouts.length };
}, N);
console.log('win rates', JSON.stringify(bal.rate));
console.log('avg battle time', bal.avgT.toFixed(1), 's   timeouts', bal.timeouts);
ok(bal.rate[0][1] <= 80 && bal.rate[bal.rate.length - 1][1] >= 20, 'no general dominates (top ' + bal.rate[0].join(':') + ', bottom ' + bal.rate[bal.rate.length - 1].join(':') + ')');
ok(bal.avgT > 20 && bal.avgT < 75, 'battle length ' + bal.avgT.toFixed(1) + 's');
ok(!errs.length, 'no errors ' + errs.slice(0, 3).join(' | '));
await b.close();
