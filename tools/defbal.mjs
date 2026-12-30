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
// 守城平衡：自動練功守城（死守／出城），模擬時間跑，看守不守得住、花多久、敵將打倒幾個。node tools/defbal.mjs [職業,...] [hold|sortie|both] [城]
const ev = (f, ...a) => page.evaluate(f, ...a);
const classes = (process.argv[2] || 'guardian,ranger,elementalist').split(','), modes = (process.argv[3] || 'both') === 'both' ? ['hold', 'sortie'] : [process.argv[3]], target = process.argv[4] || 'wan';
for (const cls of classes) for (const mode of modes) {
  await page.goto('http://local.test/index.html'); await wait(800);
  const r = await ev(async ([cls, mode, target]) => {
    const S = Sango, G = S.G, C = S.Conq;
    window.requestAnimationFrame = () => 0;
    const h = S.newHero(cls, '測'); S.startGame(11, h); await new Promise(r => setTimeout(r, 300));
    const q = C.ensure(h);
    const from = C.ADJ[target].find(n => n !== target); q.own[from] = q.fac; q.own[target] = q.fac;
    const foe = C.ADJ[target].map(n => q.own[n]).find(f => f !== q.fac && f !== 'neutral') || Object.keys(C.FACTIONS).find(f => f !== q.fac);
    const lv = Math.max(1, C.lvl(h, target) - S.DIFFS[0].mlvl);
    h.lvl = lv; h.skillPts = lv + 1; h.statPts = (lv - 1) * 5; h.pots = { hp: 12, mp: 12 };
    ['weapon', 'armor', 'helm', 'gloves', 'boots', 'belt', 'amulet', 'ring1', 'offhand'].forEach(slot => { if (slot === 'offhand' && h.equip.weapon && S.WEAPONS[h.equip.weapon.kind] && S.WEAPONS[h.equip.weapon.kind].twoHand) return; h.equip[slot] = S.makeItem(lv, 'magic', { cls, slot, kind: slot === 'weapon' ? S.CLASSES[cls].weapon : undefined }); });
    S.Auto.spendPoints(); G.refresh();
    C.go(target); S.Siege.autoMode = mode; S.Siege._force(foe, target); S.Auto.toggle(true);
    let t = 0, dt = 0.05, started = 0, gens = [], lost = '', who = '';
    const m0 = G.msg; G.msg = function (s) { if (/失守/.test(s)) lost = s; return m0.apply(this, arguments); };
    while (t < 400) {
      S.Auto.tick(dt); G.update(dt); t += dt;
      if (S.Siege.active()) { if (!who && S.Siege.ctl()) who = S.Siege.ctl().name + '/' + G.hero.cls + '/' + G.hero.lvl; started = 1; (S.Siege._cur().gens || []).forEach(g => { if (gens.indexOf(g) < 0) gens.push(g); }); }
      if (G.dead) break;
      if (started && !S.Siege.active()) break;
      if ((t * 20 | 0) % 400 === 0) await new Promise(r => setTimeout(r, 0));
    }
    return { who, mode, lv, foe, t: Math.round(t), kept: q.own[target] === q.fac, died: !!G.dead || G.me.dead, hpLeft: Math.round(G.me.hp / G.me.maxHp * 100), gens: gens.map(g => g.tag + (g.dead ? '✝' : '')).join(','), lost: lost.slice(0, 40) };
  }, [cls, mode, target]);
  console.log(JSON.stringify(r));
}
console.log(errs.length ? 'ERR ' + errs.slice(0, 3).join(' | ') : 'no errors');
await b.close();
