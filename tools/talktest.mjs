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
// 武將對話：node tools/talktest.mjs
const ev = (f, ...a) => page.evaluate(f, ...a);
await page.goto('http://local.test/index.html'); await wait(800);
await ev(() => { const S = Sango; const h = S.newHero('guardian', '曹安'); h.lvl = 30; S.startGame(11, h); S.G.onHeroDeath = () => {}; window._m = []; const m0 = S.G.msg; S.G.msg = function (t) { window._m.push(t); return m0.apply(this, arguments); }; });
await wait(2500);
const intro = await ev(() => document.getElementById('talkbox') && document.getElementById('talkbox').textContent);
ok(intro && intro.includes('曹操'), 'intro scene: ' + intro);
await ev(() => Sango.Conq.go('wan', 'xuchang', true)); await wait(1800);
const sg = await ev(() => ({ box: document.getElementById('talkbox').textContent, gen: Sango.Conq.general(Sango.G.hero.conq.own.wan, 'wan'), log: window._m.filter(t => t.includes('「')).slice(-3) }));
ok(sg.box.includes(sg.gen), 'siege taunt by ' + sg.gen + ': ' + sg.box);
// 守將重傷
await ev(() => { const G = Sango.G; G.me.hp = G.me.maxHp = 1e7; G.me.x = G.L.sideBossAt.x + .5; G.me.y = G.L.sideBossAt.y + 3; }); await wait(1200);
await ev(() => { const b = Sango.G.L.ents.find(e => e.cityBoss); b.hp = b.maxHp * 0.4; }); await wait(400);
const hurt = await ev(() => { const b = Sango.G.L.ents.find(e => e.cityBoss); return { said: b.saidHurt, say: b.say, log: window._m.slice(-2) }; });
ok(hurt.said && hurt.say, 'general hurt line: ' + hurt.say);
// 攻下：旁白
await ev(() => { window._m = []; Sango.Conq.capture('wan'); }); await wait(14000);
const capLog = await ev(() => window._m.filter(t => /「/.test(t) && !/商店/.test(t)).join(' / '));
ok(capLog.length > 8, 'capture story: ' + capLog.slice(0, 200));
// 模擬 WebLLM
await ev(() => { const L = Sango.LLM; L.state = 'ready'; L.busy = false; L.engine = { chat: { completions: { create: async (o) => { window._prompt = o.messages; return { choices: [{ message: { content: '李典：此乃我主之地，汝敢來犯？\n曹安：（回應）奉命討賊，速速開城！' } }] }; } } } };
  const q = Sango.G.hero.conq; q.own.wan = 'guardian'; });
const tgt = await ev(() => { const q = Sango.G.hero.conq; return Object.keys(q.own).find(k => q.own[k] !== q.fac && Sango.Conq.ADJ[k].some(n => q.own[n] === q.fac)); });
await ev((t) => { window._m = []; Sango.Conq.go(t, null, true); }, tgt); await wait(1800);
const ai = await ev(() => ({ box: document.getElementById('talkbox').innerHTML, sys: (window._prompt || [])[0] && window._prompt[0].content.slice(0, 400), user: window._prompt && window._prompt[1].content }));
ok(ai.sys && ai.sys.includes('三國演義') && ai.sys.includes('字'), 'prompt carries lore: ' + (ai.user || '').slice(0, 120));
ok(ai.box.includes('<i') , 'AI line shown with AI tag: ' + ai.box.replace(/<[^>]+>/g, ' '));
const parse = await ev(() => Sango.Talk.parse('1. 關羽：「吾觀汝如插標賣首」\n張飛: 燕人張翼德在此！\n旁人：亂入', ['關羽', '張飛']));
ok(parse.length === 2 && parse[0].who === '關羽' && !parse[0].text.includes('「'), 'parse ' + JSON.stringify(parse));
await ev(() => Sango.Off.toggle(true)); await wait(200);
ok(await ev(() => document.querySelector('.otalk') && document.querySelector('.otalk').textContent), 'panel: ' + await ev(() => document.querySelector('.otalk') && document.querySelector('.otalk').textContent));
await shot('talk');
ok(errs.length === 0, 'no errors ' + errs.slice(0, 5).join(' | '));
await b.close();
