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
// 攻城平衡：用自動練功、等級剛好的主角攻打一座相鄰敵城，模擬遊戲時間（不等真實時間）
// node tools/siegebal.mjs [職業,...] [城] [off=關掉士氣系統]
const ev = (f, ...a) => page.evaluate(f, ...a);
const classes = (process.argv[2] || 'lancer,ranger,mage,berserker').split(','), target = process.argv[3] || 'wan', off = process.argv[4] === 'off';
await page.goto('http://local.test/index.html'); await wait(800);
for (const cls of classes) {
  const r = await ev(async ([cls, target, off]) => {
    const S = Sango, G = S.G, C = S.Conq;
    window.requestAnimationFrame = () => 0;
    const h = S.newHero(cls, '測'); S.startGame(11, h);
    await new Promise(r => setTimeout(r, 300));
    const q = C.ensure(h);
    // 我軍拿下目標旁的一座城當出發點
    const from = C.ADJ[target].find(n => n !== target) ; q.own[from] = q.fac; if (q.own[target] === q.fac) q.own[target] = 'neutral';
    const lv = Math.max(1, C.lvl(h, target) - S.DIFFS[0].mlvl);
    h.lvl = lv; h.skillPts = lv + 1; h.statPts = (lv - 1) * 5; h.pots = { hp: 12, mp: 12 };
    ['weapon', 'armor', 'helm', 'gloves', 'boots', 'belt', 'amulet', 'ring1', 'offhand'].forEach(slot => { if (slot === 'offhand' && h.equip.weapon && S.WEAPONS[h.equip.weapon.kind] && S.WEAPONS[h.equip.weapon.kind].twoHand) return; const it = S.makeItem(lv, 'magic', { cls, slot, kind: slot === 'weapon' ? S.CLASSES[cls].weapon : undefined }); h.equip[slot] = it; });
    S.Auto.spendPoints(); G.refresh();
    C.go(target, from, true);
    if (off) G.L.assault.morale = null;
    S.Auto.toggle(true);
    let t = 0, deaths = 0, dt = 0.05, capT = 0, m30 = null;
    while (t < 900) {
      S.Auto.tick(dt); G.update(dt); t += dt;
      if (G.dead) { G.dead -= dt; if (G.dead <= 0) { deaths++; G.dead = 0; G.me.dead = false; G.me.buffs = []; G.goHome(); G.refresh(); G.me.hp = G.me.maxHp; G.me.mp = G.me.maxMp; S.Auto.toggle(true); } }
      if (q.own[target] === q.fac) { capT = t; break; }
      if (Math.abs(t - 300) < dt / 2 && G.L.assault) m30 = G.L.assault.morale;
      if ((t * 20 | 0) % 400 === 0) await new Promise(r => setTimeout(r, 0));
    }
    return { cls, lv, capT: Math.round(capT), deaths, m300: m30 == null ? null : Math.round(m30), morale: G.L.assault && G.L.assault.morale != null ? Math.round(G.L.assault.morale) : null, city: G.L.city };
  }, [cls, target, off]);
  console.log(JSON.stringify(r));
}
console.log(errs.length ? 'ERR ' + errs.slice(0, 4).join(' | ') : 'no errors');
await b.close();
