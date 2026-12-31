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
// 平衡量測：不同等級的主角（自動配點、同等級裝備、隊伍照常）丟進「正常會去打」的敵城，自動戰鬥 45 秒
// 量：殺敵數、主角最低血量、死亡次數、敵人等級。node tools/balbench.mjs [lv,lv,...]
const LVS = (process.argv[3] || '1,5,10,20,30,40,55').split(',').map(Number);
await page.goto('http://local.test/index.html'); await wait(800);
const rows = [];
for (const lv of LVS) {
  await ev((lv) => { const S = Sango, h = S.newHero('guardian', '測試'); h.lvl = lv; h.statPts = (lv - 1) * 5; h.skillPts = (lv - 1) * (S.SKILL_PER_LVL || 1) + 1; S.startGame(13, h); S.G.onHeroDeath = () => {}; }, lv);
  await wait(1200);
  const info = await ev(async (lv) => { const S = Sango, G = S.G, h = G.hero, A = S.Auto, C = S.Conq, q = C.ensure(h);
    // 進度：等級越高，假設已經打下越多城（大約每 6 級一城）
    const want = Math.floor(lv / 6); let got = 0;
    for (let i = 0; i < 40 && got < want; i++) { const k = Object.keys(q.own).find(k => q.own[k] !== q.fac && C.ADJ[k].some(n => q.own[n] === q.fac)); if (!k) break; q.own[k] = q.fac; got++; }
    for (let i = 0; i < 14; i++) h.inv.push(S.makeItem(lv, i % 3 ? 'magic' : 'rare', { cls: h.cls }));
    A.cfg().points = true; A.cfg().equip = true; A.spendPoints(); A.equipBetter(true); G.refresh();
    A.toggle(true); await new Promise(r => setTimeout(r, 1500)); A.toggle(false);
    const home = C.mine(h).find(k => C.ADJ[k].some(n => q.own[n] !== q.fac)), tgt = C.ADJ[home].filter(n => q.own[n] !== q.fac).sort((a, b) => C.lvl(h, a) - C.lvl(h, b))[0];
    const ownLv = C.lvl(h, C.FACTIONS[q.fac].cap);
    C.go(tgt, home, true); await new Promise(r => setTimeout(r, 1200));
    return { lv, cities: C.mine(h).length, tgt, eLv: G.L.mlvl, ownLv, hp: Math.round(G.me.maxHp), eq: Object.keys(h.equip || {}).filter(k => h.equip[k]).length }; }, lv);
  const fight = await ev(async () => { const S = Sango, G = S.G, A = S.Auto; A.cfg().mode = 'push'; let k0 = G.kills || 0, minHp = 1, deaths = 0, wasDead = false; G.onHeroDeath = () => {};
    A.toggle(true);
    for (let i = 0; i < 90; i++) { await new Promise(r => setTimeout(r, 500)); const me = G.me; minHp = Math.min(minHp, me.hp / me.maxHp); if (G.dead && !wasDead) deaths++; wasDead = !!G.dead; }
    A.toggle(false);
    const foe = G.L.ents.filter(e => e.kind === 'mon' && !e.dead && !e.fort && e.side !== 0); const s = foe.find(e => !e.boss && !e.elite && !e.general) || foe[0];
    return { kills: (G.kills || 0) - k0, minHp: +minHp.toFixed(2), deaths, foeHp: s ? Math.round(s.maxHp) : 0, foeDmg: s ? Math.round(s.dmg) : 0, meDmg: Math.round((G.st && (G.st.dmgMin + G.st.dmgMax) / 2) || 0) }; });
  rows.push(Object.assign(info, fight)); console.log(JSON.stringify(Object.assign(info, fight)));
}
await b.close();
