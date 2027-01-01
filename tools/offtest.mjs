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
// 武將・陣型・隨機事件測試：node tools/offtest.mjs [截圖資料夾]
const ev = (f, ...a) => page.evaluate(f, ...a);
await page.goto('http://local.test/index.html'); await wait(800);
await ev(() => { const S = Sango; const h = S.newHero('guardian', ''); h.lvl = 12; S.startGame(11, h); });
await wait(800);
await ev(() => { const S = Sango; window._txt = []; const t0 = S.text; S.text = function (e, s) { window._txt.push(s); return t0.apply(this, arguments); }; Sango.G.onHeroDeath = () => {}; });
const st = await ev(() => JSON.stringify(Sango.G.hero.offs));
ok(st.includes('夏侯惇') && st.includes('程昱'), 'starting party ' + st);
await ev(() => Sango.Conq.go('xuchang'));
await wait(1500);
const gen = await ev(() => { const G = Sango.G; return G.L.ents.filter(e => e.general && !e.dead).map(e => e.general + ':' + Math.round(e.maxHp)); });
ok(gen.length === 1 && gen[0].startsWith('夏侯惇'), 'general follows on field ' + gen);
// 敵城的兵大多是人型
await ev(() => Sango.Conq.go('wan', 'xuchang')); await wait(500);
const hum = await ev(() => { const S = Sango, L = S.G.L; const t = L.spawns.map(s => s.type); return { n: t.length, h: t.filter(x => S.Off.isHuman(x)).length, boss: (L.spawns.find(s => s.cityBoss) || {}).type, mobs: L.theme.mobs.filter(x => S.Off.isHuman(x)).length + '/' + L.theme.mobs.length }; });
ok(hum.h / hum.n > 0.75 && hum.boss === 'g_neutral', 'mostly humanoid enemies ' + JSON.stringify(hum));
// 比武事件（測試時主角不受傷：敵將現在用共同公式、可能拿到好武器，12 級主角可能 1 秒內倒下，事件就停了）
await ev(() => { const S = Sango, h0 = S.hit; S.hit = function (src, t) { if (t === S.G.me) return 0; return h0.apply(this, arguments); }; });
await ev(() => { const G = Sango.G, me = G.me; G.L.offEvents = [{ kind: 'duel', name: '甘寧', x: me.x + 4, y: me.y, st: 0 }]; for (let k = 0; k < 6 && G.L.solid(G.L.offEvents[0].x, me.y); k++) G.L.offEvents[0].x -= 1; });
await wait(1500);
await shot('o1-duel');
const duel = await ev(() => { const e = Sango.G.L.ents.find(x => x.duel); if (!e) return 'none'; const n = e.name; e.hp = e.maxHp * 0.1; return n; });
await wait(700);
ok(await ev(() => Sango.G.hero.offs.have.includes('甘寧')), 'duel recruits 甘寧 (' + duel + ')');
// 賊寇襲村
await ev(() => { const G = Sango.G, me = G.me; G.L.offEvents = [{ kind: 'raid', name: '魏延', x: me.x, y: me.y + 0.5, st: 0 }]; });
await wait(800);
const raid = await ev(() => { const e = Sango.G.L.offEvents[0]; return { foes: (e.foes || []).length, npc: !!e.npc }; });
ok(raid.foes === 12 && raid.npc, 'raid spawned ' + JSON.stringify(raid));
await shot('o2-raid');
await ev(() => { const S = Sango; S.G.L.offEvents[0].foes.forEach(m => { m.dead = true; }); });
await wait(700);
ok(await ev(() => Sango.G.hero.offs.have.includes('魏延') && Sango.G.hero.offs.field.includes('魏延')), 'raid rescue recruits 魏延 on field');
// 訪賢：付禮金
await ev(() => { const G = Sango.G, me = G.me; G.hero.gold = 99999; G.L.offEvents = [{ kind: 'hermit', name: '徐庶', x: me.x + 0.5, y: me.y, st: 0 }]; });
await wait(700);
ok(await ev(() => !!document.querySelector('#offdlg [data-ok]')), 'hermit dialog');
await shot('o3-hermit');
await ev(() => document.querySelector('#offdlg [data-ok]').click()); await wait(300);
ok(await ev(() => Sango.G.hero.offs.have.includes('徐庶')), 'hermit recruited 徐庶');
// 三顧：諸葛亮要拜訪三次
for (let v = 0; v < 3; v++) {
  await ev(() => { const G = Sango.G, me = G.me; const d = document.getElementById('offdlg'); if (d) d.remove(); G.L.offEvents = [{ kind: 'hermit', name: '諸葛亮', x: me.x + 0.5, y: me.y, st: 0 }]; });
  await wait(600);
  const btn = await ev(() => { const b = document.querySelector('#offdlg button'); const t = b && b.textContent; if (b) b.click(); return t; });
  console.log('     visit', v + 1, btn);
}
await wait(300);
ok(await ev(() => Sango.G.hero.offs.have.includes('諸葛亮')), '三顧 recruits 諸葛亮');
// 軍師計策（敵人靠近時自動放）
await ev(() => { const S = Sango, G = S.G, me = G.me; for (let i = 0; i < 6; i++) { const m = S.spawnMonster(G.L, 's_neutral_spear', me.x + 2 + (i % 3), me.y + (i > 2 ? 1 : -1)); m.awake = true; } });
await wait(8000);
const tac = await ev(() => window._txt.filter(s => /：(火計|落雷|混亂|治療|鼓舞)！/.test(s)));
ok(tac.length > 0, 'strategist used tactic ' + tac.slice(0, 2));
// 面板：換陣型、上下場
await ev(() => Sango.Off.toggle()); await wait(300);
await shot('o4-panel');
const forms = await ev(() => [...document.querySelectorAll('.oform')].map(b => b.dataset.form + (b.disabled ? '-' : '+')).join(' '));
console.log('     forms', forms);
await ev(() => document.querySelector('.oform[data-form="fangyuan"]').click()); await wait(200);
ok(await ev(() => Sango.G.hero.offs.form === 'fangyuan' && Sango.G.me.buffs.some(b => b.id === 'offForm' && b.stats.defPct === 30)), 'formation 方圓陣 applied');
await ev(() => document.querySelector('[data-strat="諸葛亮"]').click()); await wait(200);
ok(await ev(() => Sango.G.hero.offs.strat === '諸葛亮' && !document.querySelector('.oform[data-form="bagua"]').disabled), '諸葛亮 as strategist unlocks 八卦陣');
await ev(() => document.querySelector('.oform[data-form="bagua"]').click()); await wait(200);
await ev(() => Sango.Off.toggle()); await wait(1500);
const party = await ev(() => Sango.G.L.ents.filter(e => e.general && !e.dead).map(e => e.general));
ok(party.length === 4, 'field generals ' + party);
await shot('o5-field');
// 攻城 → 守將可能投降；武將死亡 40 秒歸隊
await ev(() => { const S = Sango, G = S.G; const g = G.L.ents.find(e => e.general && !e.dead); g.hp = 0; g.dead = true; });
await wait(800);
ok(await ev(() => Sango.G.L.ents.filter(e => e.general && !e.dead).length === 3), 'dead general waits to return');
const saved = await ev(() => { Sango.G.save(); return Sango.G.hero.offs.have.length; });
ok(saved >= 6, 'roster saved ' + saved);
ok(errs.length === 0, 'no errors ' + errs.slice(0, 5).join(' | '));
await b.close();
