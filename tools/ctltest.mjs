// 守城換將：自立門戶／加入勢力的自訂主角，守將與主角親自上陣之間來回切換，主角資料不會跑掉。node tools/ctltest.mjs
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
page.on('console', m => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); });
await page.goto('http://local.test/index.html'); await wait(800);
async function run(label, setup) {
  const r = await ev(async (setup) => {
    const S = Sango, G = S.G, C = S.Conq, out = { steps: [] };
    const h = S.newHero(setup.cls, setup.name); h.lvl = 25; if (setup.fac) h.fac = setup.fac; if (setup.cap) h.indepCap = setup.cap;
    S.startGame(setup.slot, h); G.onHeroDeath = () => {};
    await new Promise(z => setTimeout(z, 800));
    const q = G.hero.conq; out.fac = q.fac; out.lordOfFac = (C.FACTIONS[q.fac] || {}).lord; out.indepExists = !!C.FACTIONS.indep; out.indepLord = C.FACTIONS.indep && C.FACTIONS.indep.lord;
    if (Object.keys(q.own).filter(k => q.own[k] === q.fac).length < 2) { const c0 = Object.keys(q.own).find(k => q.own[k] === q.fac), nb = C.ADJ[c0][0]; C.go(nb, c0, true); C.capture(nb); S.Siege._reset(); }
    const myCities = Object.keys(q.own).filter(k => q.own[k] === q.fac);
    out.my = myCities.slice(0, 4);
    const city = myCities[0]; S.Siege._reset(); C.go(city, null, true); out.inCity = G.L.city;
    await new Promise(z => setTimeout(z, 300));
    const foe = C.ADJ[city].map(n => q.own[n]).find(f => f !== q.fac) || Object.keys(C.FACTIONS).find(f => f !== q.fac && f !== 'indep');
    C.siegeHook(foe, city);
    out.foe = foe; for (let i = 0; i < 40 && !(S.Siege._cur() && S.Siege._cur().cands); i++) await new Promise(z => setTimeout(z, 250));
    const c = S.Siege._cur(); if (!c) { out.err = 'no siege'; return out; }
    out.cands = c.cands; out.ctrl = G.hero.name; out.real = setup.name;
    for (const n of c.cands.concat(c.cands.slice().reverse())) { try { S.Siege.pickDef(n); out.steps.push({ pick: n, hero: G.hero.name, cls: G.hero.cls, lvl: G.hero.lvl, me: G.me.hp > 0, minions: G.L.ents.filter(e => e.kind === 'minion' && !e.dead).map(e => e.general || e.name).join('/'), ui: [...document.querySelectorAll('#sgchoice .sgdef button')].map(b => b.textContent.slice(0, 12) + (b.classList.contains('on') ? '*' : '')).join('|') }); } catch (e) { out.steps.push({ pick: n, err: String(e) }); } }
    S.Siege.choose('hold');
    for (let i = 0; i < 30; i++) { G.update(0.1); }
    S.Siege._reset(); G.update(0.1);
    out.after = { hero: G.hero.name, lvl: G.hero.lvl, fac: G.hero.fac, equip: Object.keys(G.hero.equip || {}).length, minions: G.L.ents.filter(e => e.kind === 'minion' && !e.dead).map(e => e.general || e.name).join('/') };
    return out;
  }, setup);
  const good = !r.err ? r.steps.length >= 2 && r.steps.every(x => !x.err && x.hero === x.pick && x.me) && r.cands.includes(setup.name) && r.after.hero === setup.name && r.after.lvl === 25 && !/我軍|守城兵|守門兵/.test(r.after.minions) : r.err === 'no siege';
  ok(good, label + ': switch defender <-> own hero and back, hero intact ' + JSON.stringify({ cands: r.cands, err: r.err, steps: (r.steps || []).map(x => x.pick + '>' + x.hero), after: r.after }));
}
await run('indep-1', { cls: 'guardian', name: '韓昭', slot: 11, fac: 'indep', cap: 'wan' });
await run('joined-2', { cls: 'ranger', name: '李青', slot: 12, fac: 'ranger' });
await run('indep-3', { cls: 'berserker', name: '周岳', slot: 13, fac: 'indep', cap: 'xinye' });
await run('joined-4', { cls: 'guardian', name: '王武', slot: 14, fac: 'guardian' });
ok(!errs.length, 'no page errors ' + errs.slice(0, 4).join(' | '));
await b.close();
