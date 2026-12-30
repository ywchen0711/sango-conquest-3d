// 群雄戰記：原創的三國戰棋。在格子地圖上移動武將，接戰時進入「名將對決」式的自動交戰。
// 交戰：攻擊者＋相鄰的同伴（最多 2 人） vs 防守者＋相鄰的同伴；地形取防守者所在格。兵力在地圖上延續。
(function () {
  'use strict';
  var S = window.Sango, SL = S.SLG = {};
  function Du() { return S.Duel; }
  function $(id) { return document.getElementById(id); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, SL.fast ? 0 : ms); }); }
  var TW = 40, MW = 24, MH = 13;

  // ════════════════ 地形 ════════════════
  var A1 = { gen: 1, cav: 1, bow: 1, str: 1 };
  var TILES = {
    '.': { n: '平原', cost: A1, terr: 'plain', def: 0 },
    'r': { n: '道路', cost: A1, terr: 'plain', def: 0 },
    'f': { n: '森林', cost: { gen: 2, cav: 3, bow: 2, str: 2 }, terr: 'forest', def: 1 },
    'h': { n: '山丘', cost: { gen: 3, cav: 4, bow: 3, str: 3 }, terr: 'hill', def: 1 },
    'M': { n: '高山', cost: null, def: 0 },
    '~': { n: '河川', cost: null, def: 0 },
    's': { n: '淺灘', cost: { gen: 3, cav: 3, bow: 3, str: 3 }, terr: 'river', def: 0 },
    '=': { n: '橋', cost: A1, terr: 'river', def: 0 },
    '#': { n: '城牆', cost: null, def: 0 },
    '_': { n: '城內', cost: A1, terr: 'city', def: 1 },
    'C': { n: '城門', cost: A1, terr: 'city', def: 2, heal: .2 },
    'F': { n: '營寨', cost: A1, terr: 'city', def: 2, heal: .15 },
    'V': { n: '村莊', cost: A1, terr: 'plain', def: 0 },
    '*': { n: '雪地', cost: { gen: 2, cav: 3, bow: 2, str: 2 }, terr: 'snow', def: 0 },
  };
  var MOV = { gen: 5, cav: 7, bow: 5, str: 4 };
  var RANGE = { gen: [1, 1], cav: [1, 1], bow: [1, 2], str: [1, 2] };
  var TNAME = { gen: '將軍', cav: '騎將', bow: '弓將', str: '謀士' };
  var ITEMS = { yao: { n: '傷藥', heal: .4, d: '回復 40% 兵力' }, liang: { n: '兵糧', heal: 1, d: '兵力全滿' } };
  var GROW = { gen: { str: .7, lead: .5, int: .2, agi: .4 }, cav: { str: .7, lead: .4, int: .2, agi: .6 }, bow: { str: .6, lead: .4, int: .3, agi: .5 }, str: { str: .2, lead: .45, int: .8, agi: .4 } };

  // ════════════════ 雜兵（沒有名字的部隊）════════════════
  function gm(o) { o.fac = o.fac || 'qun'; o.zi = ''; return o; }
  var GEN = {
    hj_spear: gm({ name: '黃巾兵', type: 'gen', sp: 'spear', str: 58, lead: 50, int: 25, agi: 58, col: '#8a7a3a', moves: ['tpl_st1', 'tpl_sw1', 'tpl_be1', 'tpl_ro1'], tb: 'yong', ts: 'drain', tp: .6 }),
    hj_bow: gm({ name: '黃巾弓手', type: 'bow', sp: 'archer', str: 55, lead: 46, int: 30, agi: 60, col: '#8a7a3a', moves: ['tpl_vo1', 'tpl_sn1', 'tpl_vo3', 'tpl_be3'], tb: 'gong', ts: 'first', tp: .58 }),
    hj_cav: gm({ name: '黃巾騎兵', type: 'cav', sp: 'cavalry', str: 60, lead: 48, int: 25, agi: 70, col: '#8a7a3a', moves: ['tpl_ch1', 'tpl_st1', 'tpl_pi1', 'tpl_be3'], tb: 'qi', ts: 'rush', tp: .6 }),
    hj_mage: gm({ name: '黃巾術士', type: 'str', sp: 'sorcerer', str: 30, lead: 50, int: 70, agi: 58, col: '#8a7a3a', moves: ['tpl_th1', 'tpl_fi2', 'tpl_cf1', 'tpl_he1'], tb: 'suan', ts: 'strategist', tp: .6 }),
    chengyuanzhi: gm({ name: '程遠志', type: 'gen', sp: 'halberd', str: 78, lead: 70, int: 30, agi: 66, col: '#7a6a2a', moves: ['tpl_st2', 'tpl_sw2', 'tpl_be2', 'tpl_ro1'], tb: 'yong', ts: 'fury', tp: .95 }),
    dz_spear: gm({ name: '董卓兵', type: 'gen', sp: 'spear', str: 64, lead: 56, int: 30, agi: 60, col: '#5a3030', moves: ['tpl_st1', 'tpl_st5', 'tpl_be1', 'tpl_ro2'], tb: 'yong', ts: 'drain', tp: .62 }),
    xl_cav: gm({ name: '西涼騎兵', type: 'cav', sp: 'heavycav', str: 66, lead: 56, int: 30, agi: 72, col: '#5a3a30', moves: ['tpl_ch2', 'tpl_st2', 'tpl_pi2', 'tpl_be3'], tb: 'qi', ts: 'rush', tp: .64 }),
    xl_bow: gm({ name: '西涼弓騎', type: 'bow', sp: 'horsearcher', str: 62, lead: 54, int: 35, agi: 74, col: '#5a3a30', moves: ['tpl_vo1', 'tpl_sn2', 'tpl_vo3', 'tpl_be3'], tb: 'gong', ts: 'first', tp: .6 }),
    cao_spear: gm({ name: '曹軍槍兵', type: 'gen', sp: 'spear', str: 66, lead: 60, int: 35, agi: 62, col: '#3a4a6a', fac: 'wei', moves: ['tpl_pi1', 'tpl_st2', 'tpl_gu1', 'tpl_ro1'], tb: 'bi', ts: 'counter', tp: .64 }),
    cao_bow: gm({ name: '曹軍弩手', type: 'bow', sp: 'crossbow', str: 62, lead: 58, int: 40, agi: 60, col: '#3a4a6a', fac: 'wei', moves: ['tpl_vo3', 'tpl_sn1', 'tpl_vo1', 'tpl_gu1'], tb: 'gong', ts: 'archer', tp: .6 }),
    cao_cav: gm({ name: '虎豹騎', type: 'cav', sp: 'heavycav', str: 72, lead: 62, int: 40, agi: 76, col: '#3a3a5a', fac: 'wei', moves: ['tpl_ch1', 'tpl_st4', 'tpl_pi2', 'tpl_be3'], tb: 'qi', ts: 'cavcharge', tp: .66 }),
    cao_mage: gm({ name: '曹軍軍師', type: 'str', sp: 'strategist', str: 35, lead: 60, int: 75, agi: 60, col: '#3a4a6a', fac: 'wei', moves: ['tpl_fi1', 'tpl_sl2', 'tpl_th2', 'tpl_he1'], tb: 'mouzhu', ts: 'strategist', tp: .6 }),
  };
  function baseDef(id) { if (GEN[id]) return Object.assign({ id: id }, GEN[id]); var g = Du().GENS.filter(function (x) { return x.id === id; })[0]; if (!g) throw new Error('沒有這位武將：' + id); return g; }
  function makeG(id, lv, bonus) {
    var b = baseDef(id), g = Object.assign({}, b);
    g.tp = GEN[id] ? GEN[id].tp : 1;
    var auto = bonus ? null : Math.floor((lv - 1) * .9);
    ['str', 'lead', 'int', 'agi'].forEach(function (k) { g[k] = Math.min(110, b[k] + (bonus ? bonus[k] || 0 : (k === 'agi' ? auto >> 1 : auto))); });
    return g;
  }
  function maxOf(u) { return Math.round(Du().troops(u.g) * (1 + .04 * (u.lv - 1))); }

  // ════════════════ 章節 ════════════════
  var NAR = '　';
  var CH = [
    {
      name: '第一章　涿郡起兵', obj: { type: 'boss', boss: 'boss', txt: '擊破賊將程遠志' },
      map: [
        'fff....ff......hh...fff.',
        'ff..V..ff......hh....ff.',
        'f..............h.....F..',
        '..rrrrrrrrrrrrrrrrrrrrr.',
        '..r....f.........f......',
        '..r...fff...hh..fff.....',
        'rrr....f....hh.......V..',
        '..r..................f..',
        '..r.....ff......ff......',
        '..rrrrrrrrrrrrrrrrrrr...',
        'f......f......hh....r..f',
        'ff....fff.....hh....r.ff',
        'fff....f............rfff',
      ],
      deploy: [[1, 5], [1, 6], [1, 7], [0, 5]],
      enemies: [
        { id: 'hj_spear', x: 9, y: 4, lv: 1 }, { id: 'hj_spear', x: 9, y: 8, lv: 1 }, { id: 'hj_bow', x: 11, y: 7, lv: 1 }, { id: 'hj_spear', x: 14, y: 3, lv: 2 },
        { id: 'hj_spear', x: 15, y: 9, lv: 2 }, { id: 'hj_cav', x: 17, y: 7, lv: 2 }, { id: 'hj_bow', x: 18, y: 4, lv: 2 }, { id: 'hj_spear', x: 19, y: 2, lv: 2, ai: 'wait' },
        { id: 'hj_mage', x: 20, y: 8, lv: 2 }, { id: 'chengyuanzhi', x: 21, y: 2, lv: 4, boss: 1, ai: 'guard', uid: 'boss' }, { id: 'hj_spear', x: 22, y: 3, lv: 2, ai: 'wait' },
      ],
      visit: [
        { x: 4, y: 1, join: { id: 'jianyong', lv: 1 }, say: [['簡雍', '玄德！我早聽說你要起兵討賊，簡某雖不善武藝，也願隨你同行。'], ['劉備', '憲和肯來，備如虎添翼！']] },
        { x: 21, y: 6, item: 'yao', say: [['村民', '多謝將軍趕走賊人！這些傷藥請收下。']] },
      ],
      intro: [
        [NAR, '東漢末年，朝政腐敗，張角率黃巾賊起事，天下大亂。'],
        [NAR, '涿郡的劉備，與關羽、張飛在桃園結為兄弟，招募鄉勇，立誓討賊安民。'],
        ['劉備', '二位賢弟，黃巾賊將程遠志率眾來犯，涿郡百姓危在旦夕。'],
        ['關羽', '大哥放心，區區草寇，關某一刀便可了結。'],
        ['張飛', '哈哈！俺的蛇矛早就癢了！'],
        ['劉備', '北邊村子裡住著我的同鄉簡雍，若能與他會合，必有助益。'],
        [NAR, '【玩法】點選武將會顯示可移動的範圍，移動後可以「攻擊」相鄰（弓將、謀士可隔一格）的敵人。'],
        [NAR, '【交戰】雙方會進入自動交戰；站在攻擊者、防守者旁邊的同伴（各最多兩人）也會一起參戰。站位很重要！'],
        [NAR, '【勝利條件】擊破賊將程遠志。劉備被擊破就會失敗。點選敵人可以查看它的攻擊範圍。'],
      ],
      outro: [
        ['劉備', '賊首已破，涿郡暫時平安了。'],
        ['張飛', '大哥！北海太守孔融派人送信來，說北海被黃巾賊管亥圍住了！'],
        ['關羽', '孔北海乃當世名士，豈能坐視不理。'],
        ['劉備', '好，我們即刻動身，前往北海！'],
      ],
      boss: { chengyuanzhi: '哪來的草鞋販子，也敢擋我黃巾大軍！' },
    },
    {
      name: '第二章　北海解圍', obj: { type: 'boss', boss: 'boss', txt: '擊破賊將管亥' },
      map: [
        'hhh.....~~......ff..####',
        'hh......~~.....fff..#__#',
        'h....V..~~..........#__#',
        '........==..........C__#',
        '........~~.....hh...#__#',
        '..f.....~~.....hh...####',
        '.fff....~~..............',
        '..f.....~~....ff........',
        '........~~...fff....F...',
        '........ss....f.........',
        '........~~..........hh..',
        'ff......~~.........hhh..',
        'fff.....~~..........h...',
      ],
      deploy: [[1, 3], [1, 4], [2, 3], [2, 4], [1, 8], [2, 8]],
      joinStart: [{ id: 'taishici', lv: 3 }],
      enemies: [
        { id: 'hj_spear', x: 11, y: 3, lv: 3 }, { id: 'hj_spear', x: 12, y: 6, lv: 3 }, { id: 'hj_bow', x: 11, y: 9, lv: 3 }, { id: 'hj_cav', x: 13, y: 1, lv: 3 },
        { id: 'hj_spear', x: 15, y: 7, lv: 3 }, { id: 'hj_mage', x: 16, y: 2, lv: 3 }, { id: 'hj_spear', x: 18, y: 6, lv: 4 }, { id: 'hj_bow', x: 17, y: 10, lv: 4 },
        { id: 'hj_cav', x: 19, y: 4, lv: 4, ai: 'wait' }, { id: 'hj_spear', x: 18, y: 1, lv: 4, ai: 'wait' }, { id: 'guanhai', x: 20, y: 8, lv: 6, boss: 1, ai: 'guard', uid: 'boss' }, { id: 'hj_spear', x: 21, y: 9, lv: 4, ai: 'wait' },
      ],
      visit: [{ x: 5, y: 2, item: 'yao', say: [['村民', '官兵來了！這些傷藥是村裡湊出來的，請將軍收下。']] }],
      intro: [
        [NAR, '劉備率軍趕到北海，只見黃巾賊數千人將城池團團圍住。'],
        ['太史慈', '來者可是平原劉玄德？在下東萊太史慈，受孔北海之託，突圍前來求援！'],
        ['劉備', '孔北海竟知世間有劉備！太史將軍，請與我們一同破賊。'],
        ['太史慈', '願效犬馬之勞！'],
        [NAR, '【太史慈】加入了！弓將可以攻擊隔一格的敵人。'],
        [NAR, '【提示】河川無法通行，可以走北邊的橋或南邊的淺灘（淺灘行動較慢）。'],
      ],
      outro: [
        ['孔融', '玄德公仁義之名，果然名不虛傳。北海得救，全賴諸位。'],
        ['劉備', '孔公過譽了。只是黃巾之亂未平，聽說張角正在廣宗據城死守。'],
        ['關羽', '擒賊先擒王，不如直搗廣宗！'],
      ],
      boss: { guanhai: '北海城早晚是我的！誰來送死？' },
    },
    {
      name: '第三章　廣宗決戰', obj: { type: 'seize', txt: '由劉備佔領廣宗城（站上城門格選「佔領」）' },
      map: [
        '..ff.......hh....#######',
        '.fff...f...hh....#_____#',
        '..f...fff........#__C__#',
        '......f......f...#_____#',
        '..V.........fff.._______',
        '.............f...#_____#',
        'rrrrrrrrrrr......#######',
        '..........r....hh.......',
        '..ff......r....hh...ff..',
        '.ffff.....r.........fff.',
        '..ff......rrrrrrr....f..',
        '................r.......',
        'hh..............r....hhh',
      ],
      deploy: [[1, 10], [2, 11], [1, 11], [0, 11], [0, 10], [3, 11], [1, 12]],
      enemies: [
        { id: 'zhangjiao', x: 20, y: 2, lv: 8, boss: 1, ai: 'guard', uid: 'boss' }, { id: 'zhangbaoh', x: 19, y: 4, lv: 7, boss: 1, ai: 'guard' }, { id: 'zhangliang', x: 17, y: 4, lv: 7, boss: 1, ai: 'guard' },
        { id: 'zhoucang', x: 12, y: 8, lv: 5 },
        { id: 'hj_spear', x: 8, y: 3, lv: 5 }, { id: 'hj_spear', x: 9, y: 8, lv: 5 }, { id: 'hj_bow', x: 13, y: 2, lv: 5 }, { id: 'hj_cav', x: 14, y: 6, lv: 5 },
        { id: 'hj_spear', x: 15, y: 9, lv: 5 }, { id: 'hj_mage', x: 19, y: 8, lv: 5 }, { id: 'hj_spear', x: 20, y: 1, lv: 6, ai: 'guard' }, { id: 'hj_bow', x: 22, y: 3, lv: 6, ai: 'guard' },
        { id: 'hj_spear', x: 21, y: 5, lv: 6, ai: 'wait' }, { id: 'hj_cav', x: 6, y: 1, lv: 5, ai: 'wait' }, { id: 'hj_spear', x: 12, y: 11, lv: 5 },
      ],
      visit: [{ x: 2, y: 4, item: 'liang', say: [['老農', '黃巾賊搶光了村子，只剩這些兵糧沒被找到，將軍拿去吧。']] }],
      talk: [{ a: 'guanyu', b: 'zhoucang', say: [['關羽', '你這黑面漢子，一身好力氣，為何要替黃巾賊賣命？'], ['周倉', '俺……俺只是活不下去才入了黃巾。久聞關將軍大名，今日一見，果然是條好漢！'], ['關羽', '若肯棄暗投明，便隨關某一同匡扶漢室。'], ['周倉', '願為將軍扛刀牽馬！'], [NAR, '【周倉】加入了！']] }],
      intro: [
        [NAR, '中平元年，各路官軍圍攻黃巾的大本營廣宗。'],
        ['劉備', '張角就在城中。張寶、張梁兩兄弟把守城門，城外還有不少賊兵。'],
        ['張飛', '管他什麼天公地公，俺一矛一個！'],
        ['關羽', '大哥，那個黑面持刀的賊將，似乎並非惡徒……'],
        [NAR, '【提示】讓關羽站到周倉旁邊，可以用「對話」說服他加入。'],
        [NAR, '【勝利條件】擊敗守在城門的張角後，讓劉備站上城門格並選「佔領」。'],
      ],
      outro: [
        [NAR, '廣宗城破，張角病死，黃巾之亂漸漸平息。'],
        ['劉備', '賊亂雖平，朝中卻是十常侍弄權、董卓入京……天下恐怕還要更亂。'],
        [NAR, '不久，董卓廢立皇帝，專橫跋扈。關東諸侯起兵討伐，劉備也隨公孫瓚前往。'],
      ],
      boss: { zhangjiao: '蒼天已死，黃天當立！', zhangbaoh: '地公將軍在此，看我妖法！', zhangliang: '人公將軍張梁，誰敢上前！' },
    },
    {
      name: '第四章　虎牢關', obj: { type: 'boss', boss: 'boss', txt: '擊破華雄（呂布太強，不必硬拚）' },
      map: [
        'MMMMMhhhMMMMMMMhhhMMMMMM',
        'MMMh.....hMMMh.....hMMMM',
        'Mh.........hh.........MM',
        'h....f..........f.....#M',
        '....fff...rrrrrr......#M',
        'rrrrrrrrrrr....rrrrrrrCM',
        '....ff........f.......#M',
        'h....f.....ff........F#M',
        'Mh.........ff.........MM',
        'MMh.....hMMMMh.....hMMMM',
        'MMMMhhhMMMMMMMMhhhMMMMMM',
        'MMMMMMMMMMMMMMMMMMMMMMMM',
        'MMMMMMMMMMMMMMMMMMMMMMMM',
      ],
      deploy: [[0, 4], [0, 5], [0, 6], [1, 4], [1, 5], [1, 6], [2, 5], [2, 4]],
      joinStart: [{ id: 'zhaoyun', lv: 5 }],
      enemies: [
        { id: 'dz_spear', x: 6, y: 4, lv: 6 }, { id: 'dz_spear', x: 8, y: 6, lv: 6 }, { id: 'xl_cav', x: 10, y: 3, lv: 6 }, { id: 'xl_bow', x: 12, y: 6, lv: 6 },
        { id: 'dz_spear', x: 13, y: 4, lv: 7 }, { id: 'lijue', x: 15, y: 2, lv: 8, ai: 'wait' }, { id: 'guosi', x: 15, y: 8, lv: 8, ai: 'wait' }, { id: 'xl_cav', x: 17, y: 5, lv: 7 },
        { id: 'xl_bow', x: 18, y: 3, lv: 7 }, { id: 'huaxiong', x: 21, y: 7, lv: 9, boss: 1, ai: 'guard', uid: 'boss' }, { id: 'dz_spear', x: 20, y: 6, lv: 7, ai: 'wait' },
        { id: 'lvbu', x: 22, y: 5, lv: 12, boss: 1, ai: 'guard', uid: 'lvbu' },
      ],
      turn: { 4: [{ ai: { lvbu: 'charge' } }, { say: [['呂布', '一群烏合之眾，也敢在虎牢關前撒野？本將親自出馬！'], ['劉備', '呂布出關了！大家小心，先擊破華雄再說！']] }] },
      intro: [
        [NAR, '初平元年，關東諸侯會盟討伐董卓，兵臨汜水、虎牢一帶。'],
        ['趙雲', '在下常山趙子龍，奉公孫將軍之命，前來助劉將軍一臂之力。'],
        ['劉備', '久聞子龍英勇，今日得見，幸甚！'],
        ['張飛', '聽說關上有個叫呂布的，號稱天下無雙，俺倒想會會他！'],
        ['關羽', '三弟莫急，先斬守關的華雄。'],
        [NAR, '【趙雲】加入了！騎將移動力高。'],
        [NAR, '【提示】站在營寨、城門上會受地形保護，每回合還會回復兵力。'],
      ],
      outro: [
        ['關羽', '華雄已斬，酒尚溫。'],
        ['張飛', '那個呂布真是厲害，三個人圍他都佔不了便宜……'],
        ['劉備', '董卓挾天子西遷長安，諸侯各懷私心，聯軍終究散了。'],
        [NAR, '數年後，曹操以替父報仇為名，大舉進攻徐州。徐州牧陶謙向劉備求援。'],
      ],
      boss: { huaxiong: '關東諸侯，有誰是我華雄的對手！', lvbu: '哼，螻蟻。', lijue: '殺光他們！', guosi: '把他們的糧草全搶了！' },
    },
    {
      name: '第五章　徐州之戰', obj: { type: 'defend', turns: 10, gate: [2, 6], txt: '守住徐州城 10 回合（敵軍踏上城門就失敗）' },
      map: [
        '######.......ff.....hh..',
        '#____#......fff.....hh..',
        '#____#..........f.......',
        '#____#....hh............',
        '#____#....hh.....ff.....',
        '#____.........rrrrrrrrrr',
        '#_C__rrrrrrrrrr.........',
        '#____#..............ff..',
        '#____#.....ff.......fff.',
        '#____#....fff....V......',
        '#____#.....f..........hh',
        '#____#...............hhh',
        '######..........ff......',
      ],
      deploy: [[2, 2], [3, 3], [2, 4], [3, 8], [2, 9], [3, 10], [4, 6], [4, 5], [3, 6]],
      joinStart: [{ id: 'sunqian', lv: 6 }],
      enemies: [
        { id: 'cao_spear', x: 13, y: 2, lv: 8 }, { id: 'cao_spear', x: 15, y: 7, lv: 8 }, { id: 'cao_bow', x: 16, y: 4, lv: 8 }, { id: 'cao_cav', x: 18, y: 6, lv: 9 },
        { id: 'cao_mage', x: 19, y: 3, lv: 8 }, { id: 'yujin', x: 20, y: 8, lv: 10 },
      ],
      turn: {
        3: [{ spawn: [{ id: 'cao_cav', x: 23, y: 5, lv: 9 }, { id: 'cao_spear', x: 23, y: 7, lv: 9 }, { id: 'yuejin', x: 23, y: 6, lv: 10 }] }, { say: [['孫乾', '主公，曹軍援兵從東邊來了！']] }],
        5: [{ spawn: [{ id: 'dianwei', x: 23, y: 2, lv: 11 }, { id: 'cao_bow', x: 23, y: 10, lv: 9 }, { id: 'cao_spear', x: 22, y: 12, lv: 9 }] }, { say: [['典韋', '主公有令，踏平徐州！']] }],
        7: [{ spawn: [{ id: 'xiahoudun', x: 23, y: 6, lv: 12, boss: 1 }, { id: 'cao_cav', x: 23, y: 4, lv: 10 }, { id: 'cao_cav', x: 23, y: 8, lv: 10 }] }, { say: [['夏侯惇', '劉備！區區一個織蓆販履之徒，也敢擋我曹軍！'], ['劉備', '再撐幾個回合，曹軍的糧草就要斷了！']] }],
      },
      visit: [{ x: 17, y: 9, join: { id: 'mizhu', lv: 6 }, say: [['糜竺', '在下東海糜竺，家中略有薄產。玄德公仁德，糜某願傾家相助！'], [NAR, '【糜竺】加入了！']] }],
      intro: [
        [NAR, '興平元年，曹操大軍壓境，所過之處雞犬不留。'],
        ['孫乾', '在下孫乾，奉陶使君之命迎接劉將軍。徐州危急，請將軍入城共守！'],
        ['劉備', '陶公有難，備豈能袖手旁觀。'],
        ['趙雲', '曹軍勢大，我等兵少，只宜據城固守。'],
        [NAR, '【孫乾】加入了！'],
        [NAR, '【勝利條件】守住 10 回合。敵軍只要有人站上城門（C）就會失敗。東邊的村子裡似乎住著一位富商。'],
      ],
      outro: [
        [NAR, '曹操後方的兗州被呂布偷襲，只好撤軍。徐州轉危為安。'],
        ['陶謙', '老夫年邁多病，兒子又不成材。玄德公，徐州就託付給你了。'],
        ['劉備', '這……備萬萬不敢當。'],
        [NAR, '陶謙三讓徐州，劉備終於接下。從涿郡的一介鄉勇，到一州之主，劉備的征途才正要開始。'],
        [NAR, '《群雄戰記・桃園篇》完。'],
      ],
      boss: { xiahoudun: '劉備！納命來！', dianwei: '主公之敵，便是我典韋之敵！', yujin: '于禁在此，列陣迎敵！', yuejin: '先登！給我衝！' },
    },
  ];
  var DEATH = {
    guanyu: '大哥……關某……先走一步了……', zhangfei: '大哥、二哥……俺……不能陪你們了……', jianyong: '玄德……保重……', taishici: '大丈夫生於亂世……可惜……',
    zhaoyun: '主公……子龍無能……', zhoucang: '關將軍……周倉……', sunqian: '主公……保重……', mizhu: '主公……糜某……盡力了……',
  };

  // ════════════════ 存檔 ════════════════
  var KEY = 'sgcq3d-slg', SUS = 'sgcq3d-slg-sus';
  var SV = null, M = null;
  function load(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function store(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 存不下就算了 */ } }
  function newSave(mode) {
    return { ch: 0, mode: mode, anim: true, speed: 2, roster: [rosterEntry('liubei', 1), rosterEntry('guanyu', 1), rosterEntry('zhangfei', 1)] };
  }
  function rosterEntry(id, lv) { var g = baseDef(id); return { id: id, lv: lv, exp: 0, bonus: { str: 0, lead: 0, int: 0, agi: 0 }, load: g.moves.slice(0, 2), items: [], dead: false }; }
  function saveCampaign() { store(KEY, SV); }

  // ════════════════ 單位 ════════════════
  var uidN = 1;
  function mkUnit(o, side) {
    var r = side === 0 ? SV.roster.filter(function (x) { return x.id === o.id; })[0] : null;
    var lv = r ? r.lv : o.lv || 1;
    var g = makeG(o.id, lv, r ? r.bonus : null);
    var u = { uid: o.uid || ('u' + uidN++), id: o.id, side: side, x: o.x, y: o.y, px: o.x, py: o.y, lv: lv, exp: r ? r.exp : 0, g: g, load: r ? r.load.slice() : g.moves.slice(0, 2), items: r ? r.items : (o.items || []), boss: !!o.boss, ai: o.ai || 'charge', moved: false };
    u.max = maxOf(u); u.hp = o.hp != null ? o.hp : u.max;
    return u;
  }
  function unitAt(x, y) { return M.units.filter(function (u) { return u.hp > 0 && u.x === x && u.y === y; })[0]; }
  function lord() { return M.units.filter(function (u) { return u.id === 'liubei' && u.side === 0; })[0]; }
  function tileCh(x, y) { return x < 0 || y < 0 || x >= MW || y >= MH ? 'M' : M.map[y][x]; }
  function tile(x, y) { return TILES[tileCh(x, y)] || TILES['.']; }
  function cost(u, x, y) { var t = tile(x, y); return t.cost ? t.cost[u.g.type] : Infinity; }
  function man(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
  var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // 可移動範圍：可以穿過同伴、不能穿過敵人，不能停在有人的格子
  function reach(u) {
    var mv = MOV[u.g.type], best = {}, q = [[u.x, u.y, 0]], k0 = u.x + ',' + u.y; best[k0] = { c: 0, p: null };
    while (q.length) {
      q.sort(function (a, b) { return a[2] - b[2]; });
      var cur = q.shift(), kc = cur[0] + ',' + cur[1];
      if (cur[2] > best[kc].c) continue;
      DIRS.forEach(function (d) {
        var nx = cur[0] + d[0], ny = cur[1] + d[1], c = cur[2] + cost(u, nx, ny);
        if (c > mv) return;
        var o = unitAt(nx, ny); if (o && o.side !== u.side) return;
        var k = nx + ',' + ny; if (best[k] && best[k].c <= c) return;
        best[k] = { c: c, p: kc }; q.push([nx, ny, c]);
      });
    }
    var out = {}; for (var k in best) { var p = k.split(','), o = unitAt(+p[0], +p[1]); if (!o || o === u) out[k] = best[k]; }
    out._all = best; return out;
  }
  function pathTo(r, x, y) { var path = [], k = x + ',' + y; while (k) { var p = k.split(','); path.unshift([+p[0], +p[1]]); k = r._all[k] && r._all[k].p; } return path; }
  function inRange(u, fx, fy, t) { var d = Math.abs(fx - t.x) + Math.abs(fy - t.y), rg = RANGE[u.g.type]; return d >= rg[0] && d <= rg[1]; }
  function targetsFrom(u, fx, fy) { return M.units.filter(function (t) { return t.hp > 0 && t.side !== u.side && inRange(u, fx, fy, t); }); }
  function supporters(u, exclude) { return M.units.filter(function (v) { return v.hp > 0 && v.side === u.side && v !== u && v !== exclude && man(u, v) === 1; }).sort(function (a, b) { return b.hp - a.hp; }).slice(0, 2); }
  function hasHeal(u) { return u.load.some(function (id) { return Du().MV[id] && Du().MV[id].kind === 'heal'; }); }

  // ════════════════ 畫面 ════════════════
  var cv, g, base = null;
  function ensureDom() {
    if ($('slg')) return;
    var sec = document.createElement('section'); sec.id = 'slg'; sec.hidden = true;
    sec.innerHTML = '<div id="slg-wrap"><canvas id="slg-cv" width="960" height="520"></canvas><div id="slg-ui"></div></div>';
    document.body.appendChild(sec);
    cv = $('slg-cv'); g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    cv.addEventListener('click', onMapClick);
    cv.addEventListener('mousemove', onMapMove);
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); var S3c = window.Oath && window.Oath.S3; if (S3c && S3c.on() && S3c.consumeClick()) return; cancel(); });
    $('slg-ui').addEventListener('click', onUiClick);
    document.addEventListener('keydown', function (e) { if ($('slg').hidden) return; if (e.key === 'Escape') cancel(); if (e.key === 'Enter' || e.key === ' ') { if (talkResolve) { e.preventDefault(); nextTalk(); } } });
  }
  function seeded(seed) { return function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
  function buildBase() {
    var c = document.createElement('canvas'); c.width = MW * TW; c.height = MH * TW; var f = c.getContext('2d'), r = seeded(77 + SV.ch * 13);
    function R(x, y, w, h, col) { f.fillStyle = col; f.fillRect(x, y, w, h); }
    for (var y = 0; y < MH; y++) for (var x = 0; x < MW; x++) {
      var ch = M.map[y][x], X = x * TW, Y = y * TW;
      var grass = ['#6a7a48', '#66763f', '#6e7e4c'][(r() * 3) | 0];
      R(X, Y, TW, TW, grass);
      for (var k = 0; k < 4; k++) R(X + r() * 36, Y + r() * 36, 2, 3, '#7a8a52');
      if (ch === 'r') { R(X, Y + 4, TW, TW - 8, '#8a7a5a'); R(X, Y + 4, TW, 2, '#7a6a4a'); R(X, Y + TW - 6, TW, 2, '#7a6a4a'); var up = tileCh(x, y - 1) === 'r', dn = tileCh(x, y + 1) === 'r'; if (up) R(X + 4, Y, TW - 8, 6, '#8a7a5a'); if (dn) R(X + 4, Y + TW - 6, TW - 8, 6, '#8a7a5a'); }
      if (ch === 'f') { for (var t = 0; t < 2; t++) { var tx = X + 8 + t * 18 + r() * 4, ty = Y + 30 - t * 10; R(tx + 4, ty - 4, 4, 8, '#4a3828'); R(tx - 3, ty - 18, 18, 14, '#2e4a2a'); R(tx, ty - 22, 12, 6, '#3a5a32'); R(tx + 3, ty - 24, 6, 3, '#466a3a'); } }
      if (ch === 'h') { R(X, Y, TW, TW, '#7a7258'); R(X + 6, Y + 18, 28, 14, '#6a6450'); R(X + 10, Y + 12, 18, 8, '#847c62'); R(X + 6, Y + 30, 28, 3, 'rgba(0,0,0,.15)'); }
      if (ch === 'M') { R(X, Y, TW, TW, '#5e584e'); f.fillStyle = '#6e685c'; f.beginPath(); f.moveTo(X, Y + TW); f.lineTo(X + 14, Y + 6); f.lineTo(X + 26, Y + TW); f.fill(); f.fillStyle = '#7e786a'; f.beginPath(); f.moveTo(X + 14, Y + TW); f.lineTo(X + 28, Y + 12); f.lineTo(X + TW, Y + TW); f.fill(); R(X + 12, Y + 6, 4, 4, '#9a968a'); R(X + 26, Y + 12, 4, 3, '#9a968a'); }
      if (ch === '~' || ch === 's' || ch === '=') { R(X, Y, TW, TW, ch === 's' ? '#647c80' : '#4e6a72'); for (var w = 0; w < 3; w++) R(X + r() * 30, Y + r() * 36, 9, 2, '#5a7880'); if (ch === 's') for (var st = 0; st < 4; st++) R(X + r() * 32, Y + r() * 32, 6, 4, '#8a8470'); }
      if (ch === '=') { R(X, Y + 4, TW, TW - 8, '#7a5a3a'); for (var pl = 0; pl < 5; pl++) R(X + pl * 8, Y + 4, 2, TW - 8, '#5a4028'); R(X, Y + 4, TW, 3, '#4a3422'); R(X, Y + TW - 7, TW, 3, '#4a3422'); }
      if (ch === '#') { R(X, Y, TW, TW, '#6a645a'); for (var b = 0; b < 4; b++) { R(X, Y + b * 10, TW, 1, '#4e4a42'); R(X + (b % 2 ? 0 : 20), Y + b * 10, 1, 10, '#4e4a42'); } R(X, Y, TW, 4, '#7e786c'); }
      if (ch === '_' || ch === 'C') { R(X, Y, TW, TW, '#7a746a'); R(X, Y, TW, 1, '#6a645a'); R(X, Y, 1, TW, '#6a645a'); }
      if (ch === 'C') { R(X + 6, Y + 6, 28, 28, '#5a4a3a'); R(X + 8, Y + 8, 24, 24, '#7a3a2a'); R(X + 12, Y + 12, 16, 16, '#8a5a3a'); R(X + 18, Y + 8, 4, 24, '#5a3a2a'); }
      if (ch === 'F') { R(X + 2, Y + 30, 36, 6, '#5a4028'); for (var pp = 0; pp < 7; pp++) R(X + 3 + pp * 5, Y + 20, 3, 14, '#6a4a30'); f.fillStyle = '#8a7452'; f.beginPath(); f.moveTo(X + 10, Y + 22); f.lineTo(X + 20, Y + 6); f.lineTo(X + 30, Y + 22); f.fill(); R(X + 19, Y + 2, 2, 6, '#4a3422'); }
      if (ch === 'V') { [[4, 14], [20, 6], [18, 22]].forEach(function (h) { R(X + h[0], Y + h[1] + 6, 16, 10, '#8a7a5a'); f.fillStyle = '#7a4a32'; f.beginPath(); f.moveTo(X + h[0] - 2, Y + h[1] + 7); f.lineTo(X + h[0] + 8, Y + h[1]); f.lineTo(X + h[0] + 18, Y + h[1] + 7); f.fill(); R(X + h[0] + 6, Y + h[1] + 10, 4, 6, '#3a2a1c'); }); }
      if (ch === '*') { R(X, Y, TW, TW, '#a8acb0'); for (var sn = 0; sn < 4; sn++) R(X + r() * 34, Y + r() * 34, 4, 2, '#b8bcc0'); }
    }
    f.strokeStyle = 'rgba(0,0,0,.08)'; for (var gx = 0; gx <= MW; gx++) { f.beginPath(); f.moveTo(gx * TW, 0); f.lineTo(gx * TW, MH * TW); f.stroke(); } for (var gy = 0; gy <= MH; gy++) { f.beginPath(); f.moveTo(0, gy * TW); f.lineTo(MW * TW, gy * TW); f.stroke(); }
    base = c;
  }
  var imgCache = {};
  function uimg(u, frame) { var k = u.id + '|' + frame + '|' + u.side; if (!imgCache[k]) imgCache[k] = S.spriteImg(Du().spr(u.g), { a: u.g.col, b: '#c8a858' }, frame, u.side === 1); return imgCache[k]; }
  function portrait(id) {
    var key = 'p|' + id; if (imgCache[key]) return imgCache[key];
    var b; try { b = baseDef(id); } catch (e) { return ''; }
    var B3 = window.Oath && window.Oath.B3; if (S.L3 && B3 && B3.canSnap && B3.canSnap() && window.Oath.view3d !== false) { var sn = B3.snap(S.L3.lookOf(b), { w: 96, h: 96, mode: 'head', bg: '#3a3428' }); if (sn) return (imgCache[key] = sn.toDataURL()); }
    var im = S.spriteImg(Du().spr(b), { a: b.col, b: '#c8a858' }, 0, false), c = document.createElement('canvas'); c.width = c.height = 48; var gg = c.getContext('2d'); gg.imageSmoothingEnabled = false; var s = 48 / Math.max(im.width, im.height); gg.drawImage(im, (48 - im.width * s) / 2, (48 - im.height * s) / 2, im.width * s, im.height * s);
    return (imgCache[key] = c.toDataURL());
  }
  function draw(now) {
    if (!M || !base) return;
    var t = now / 1000, S3 = window.Oath && window.Oath.S3;
    // 積木版：地面標示畫進貼在地上的透明貼圖，2D 畫布只畫兵力條、浮字、橫幅
    if (S3 && S3.on()) {
      var main = g; g = S3.overlay().getContext('2d'); g.clearRect(0, 0, 960, 520); marks(t); cursorMark(t); g = main;
      if (S3.render(M, CH[M.ch], t, $('slg-wrap'), cv)) { draw3dTop(now, t, S3); return; }
    } else if (S3) S3.hide();
    g.clearRect(0, 0, cv.width, cv.height);
    g.drawImage(base, 0, 0);
    marks(t);
    drawUnits2d(t);
    cursorMark(t);
    drawFloats(function (f) { return [f.x * TW + TW / 2, f.y * TW]; });
    drawBanner(now);
  }
  function draw3dTop(now, t, S3) {
    g.clearRect(0, 0, cv.width, cv.height);
    M.units.forEach(function (u) {
      if (u.hp <= 0) return;
      var p = S3.project(u.px, u.py + .42), X = p[0], Y = p[1];
      g.fillStyle = 'rgba(16,12,8,.85)'; g.fillRect(X - 15, Y + 1, 30, 4); g.fillStyle = u.side === 0 ? '#7a9ab8' : '#b87a64'; g.fillRect(X - 14, Y + 2, 28 * u.hp / u.max, 2);
      if (u.boss) { var q = S3.unitTop(u); g.fillStyle = '#2a2018'; g.fillRect(q[0] + 6, q[1] - 6, 12, 12); g.fillStyle = '#d8b060'; g.font = 'bold 10px "Noto Serif TC", serif'; g.textAlign = 'center'; g.fillText('將', q[0] + 12, q[1] + 4); }
    });
    drawFloats(function (f) { var q = S3.project(f.x, f.y, null); return [q[0], q[1] - 40]; });
    drawBanner(now);
  }
  function marks(t) {
    // 走過的村莊變暗
    (M.visited || []).forEach(function (k) { var p = k.split(','); g.fillStyle = 'rgba(20,16,12,.35)'; g.fillRect(p[0] * TW, p[1] * TW, TW, TW); });
    // 範圍
    function hl(k, col) { var p = k.split(','); g.fillStyle = col; g.fillRect(p[0] * TW + 1, p[1] * TW + 1, TW - 2, TW - 2); }
    if (M.threat) { Object.keys(M.threat.atk).forEach(function (k) { hl(k, 'rgba(180,90,70,.28)'); }); Object.keys(M.threat.mv).forEach(function (k) { if (k[0] !== '_') hl(k, 'rgba(170,110,80,.3)'); }); }
    if (M.range) { Object.keys(M.range.atk).forEach(function (k) { hl(k, 'rgba(190,90,70,.32)'); }); Object.keys(M.range.mv).forEach(function (k) { if (k[0] !== '_') hl(k, 'rgba(90,130,190,.38)'); }); }
    if (M.targets) M.targets.forEach(function (u) { g.strokeStyle = '#d8a088'; g.lineWidth = 3; g.strokeRect(u.x * TW + 2, u.y * TW + 2, TW - 4, TW - 4); });
    if (M.heals) M.heals.forEach(function (u) { g.strokeStyle = '#a8c890'; g.lineWidth = 3; g.strokeRect(u.x * TW + 2, u.y * TW + 2, TW - 4, TW - 4); });
    if (M.obj && M.obj.gate) { g.strokeStyle = 'rgba(200,170,100,' + (.5 + .3 * Math.sin(t * 4)) + ')'; g.lineWidth = 2; g.strokeRect(M.obj.gate[0] * TW + 3, M.obj.gate[1] * TW + 3, TW - 6, TW - 6); }
    // 路徑
    if (M.path && M.path.length > 1) { g.strokeStyle = 'rgba(220,200,150,.8)'; g.lineWidth = 4; g.beginPath(); M.path.forEach(function (p, i) { var X = p[0] * TW + TW / 2, Y = p[1] * TW + TW / 2; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.stroke(); }
  }
  function drawUnits2d(t) {
    M.units.filter(function (u) { return u.hp > 0; }).sort(function (a, b) { return a.py - b.py; }).forEach(function (u) {
      var X = u.px * TW + TW / 2, Y = u.py * TW + TW - 3, walking = u.walking;
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(X, Y - 2, 14, 4, 0, 0, 6.283); g.fill();
      g.strokeStyle = u.side === 0 ? '#7a9ab8' : '#b87a64'; g.lineWidth = 2; g.beginPath(); g.ellipse(X, Y - 2, 14, 4, 0, 0, 6.283); g.stroke();
      var im = uimg(u, walking && (Math.floor(t * 8) % 2) ? 1 : 0), sc = 2, w = im.width * sc, h = im.height * sc;
      var bob = !walking && !u.moved ? Math.round(Math.sin(t * 3 + u.x) * 1) : 0;
      g.save(); if (u.moved && u.side === M.phase) g.filter = 'grayscale(.85) brightness(.8)';
      g.drawImage(im, X - w / 2, Y - h * (im.foot || 1) - bob, w, h); g.restore();
      g.fillStyle = 'rgba(16,12,8,.85)'; g.fillRect(X - 15, Y + 1, 30, 4); g.fillStyle = u.side === 0 ? '#7a9ab8' : '#b87a64'; g.fillRect(X - 14, Y + 2, 28 * u.hp / u.max, 2);
      if (u.boss) { g.fillStyle = '#2a2018'; g.fillRect(X + 8, Y - 34, 12, 12); g.fillStyle = '#d8b060'; g.font = 'bold 10px "Noto Serif TC", serif'; g.textAlign = 'center'; g.fillText('將', X + 14, Y - 24); }
    });
  }
  function cursorMark(t) {
    if (M.cursor) { var cx = M.cursor[0] * TW, cy = M.cursor[1] * TW, a = 3 + Math.sin(t * 6) * 2; g.strokeStyle = '#e0c880'; g.lineWidth = 2; [[0, 0, 1, 1], [1, 0, -1, 1], [0, 1, 1, -1], [1, 1, -1, -1]].forEach(function (c) { var x0 = cx + c[0] * TW - c[2] * a * -1, y0 = cy + c[1] * TW - c[3] * a * -1; g.beginPath(); g.moveTo(x0, y0 + c[3] * 8); g.lineTo(x0, y0); g.lineTo(x0 + c[2] * 8, y0); g.stroke(); }); }
  }
  function drawFloats(pos) {
    M.floats = M.floats.filter(function (f) { f.t += 1 / 60; if (f.t > 1.4) return false; var q = pos(f); g.globalAlpha = Math.min(1, 2.8 - f.t * 2); g.font = 'bold 15px "Noto Serif TC", serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(16,12,8,.9)'; g.fillText(f.txt, q[0] + 1, q[1] - f.t * 20 + 1); g.fillStyle = f.col; g.fillText(f.txt, q[0], q[1] - f.t * 20); g.globalAlpha = 1; return true; });
  }
  function drawBanner(now) {
    if (M.banner) { var bk = (now - M.banner.at) / 1000; if (bk > 1.3) M.banner = null; else { var al = Math.min(1, bk * 5, (1.3 - bk) * 4); g.globalAlpha = al; g.fillStyle = 'rgba(16,12,8,.78)'; g.fillRect(0, 220, cv.width, 70); g.fillStyle = M.banner.col; g.fillRect(0, 220, cv.width, 2); g.fillRect(0, 288, cv.width, 2); g.font = 'bold 32px "Noto Serif TC", serif'; g.textAlign = 'center'; g.fillStyle = '#e8dcb8'; g.fillText(M.banner.txt, cv.width / 2 + (1 - Math.min(1, bk * 4)) * -200, 266); g.globalAlpha = 1; } }
  }
  function loop(now) { if (!SL.isOpen) { SL.raf = 0; return; } draw(now); SL.raf = requestAnimationFrame(loop); }
  function floatTxt(u, txt, col) { M.floats.push({ x: u.x, y: u.y, txt: txt, col: col, t: 0 }); }
  function banner(txt, col) { M.banner = { txt: txt, col: col, at: performance.now() }; return sleep(1100); }

  // ════════════════ 介面（HTML）════════════════
  function hud() {
    if (!M) return '';
    var o = M.obj, tt = o.type === 'defend' ? '　（' + Math.min(M.turn, o.turns) + ' / ' + o.turns + ' 回合）' : '';
    return '<div id="slg-top"><b>' + esc(M.chName) + '</b>' + (M.turn ? '<span>第 ' + M.turn + ' 回合・' + (M.phase === 0 ? '我方' : '敵方') + '</span>' : '<span>出陣準備</span>') + '<span class="obj">🎯 ' + esc(o.txt) + tt + '</span></div>' +
      '<div id="slg-btns"><button data-a="end"' + (M.phase !== 0 || M.busy ? ' disabled' : '') + '>結束回合</button><button data-a="anim">戰鬥動畫：' + (SV.anim ? '開' : '關') + '</button><button data-a="spd">速度 ×' + SV.speed + '</button>' + (window.Oath && window.Oath.S3 && window.Oath.S3.on() ? '<button data-a="vreset" title="左鍵拖曳平移、右鍵拖曳旋轉、滾輪縮放">重設視角</button>' : '') + '<button data-a="menu">選單</button></div>';
  }
  var uiExtra = '', infoHtml = '';
  function render() { var u = $('slg-ui'); if (!u) return; u.innerHTML = hud() + '<div id="slg-info">' + infoHtml + '</div>' + uiExtra + talkHtml(); }
  function setExtra(h) { uiExtra = h; render(); }
  function unitCard(u) {
    var TRB = Du().TRB, TRS = Du().TRS, mv = Du().MV;
    return '<div class="sinfo ' + (u.side ? 'e' : 'p') + '"><img src="' + portrait(u.id) + '"><div><b>' + esc(u.g.name) + '</b> <small>Lv ' + u.lv + '・' + TNAME[u.g.type] + (u.boss ? '・將' : '') + '</small>' +
      '<div class="hpbar"><i style="width:' + Math.round(100 * u.hp / u.max) + '%"></i></div><small>兵力 ' + Math.round(u.hp) + ' / ' + u.max + (u.side === 0 ? '　經驗 ' + u.exp + ' / 100' : '') + '</small>' +
      '<div class="st">武 ' + u.g.str + '　統 ' + u.g.lead + '　智 ' + u.g.int + '　速 ' + u.g.agi + '　移動 ' + MOV[u.g.type] + '</div>' +
      '<div class="mv">' + u.load.map(function (id) { return '<span title="' + esc(mv[id].desc) + '">' + mv[id].name + '</span>'; }).join('') + '</div>' +
      (TRB[u.g.tb] ? '<div class="tr"><span class="tb" title="' + esc(TRB[u.g.tb].d) + '">' + TRB[u.g.tb].n + '</span><span class="ts" title="' + esc(TRS[u.g.ts].d) + '">' + TRS[u.g.ts].n + '</span>' + (u.items.length ? '　道具：' + u.items.map(function (i) { return ITEMS[i].n; }).join('、') : '') + '</div>' : '') + '</div></div>';
  }
  function terrCard(x, y) { var t = tile(x, y); return '<div class="sterr"><b>' + t.n + '</b>' + (t.cost ? '　防禦 ' + '★'.repeat(t.def) + (t.def ? '' : '－') + '　移動 步' + t.cost.gen + '／騎' + t.cost.cav + (t.heal ? '　每回合回復 ' + Math.round(t.heal * 100) + '%' : '') + (t.terr ? '　交戰地形：' + Du().TERR[t.terr].name : '') : '　無法通行') + '</div>'; }

  // ─── 對話框 ───
  var talkQ = null, talkResolve = null;
  function talkHtml() {
    if (!talkQ) return '';
    var sp = talkQ.sp, isN = sp === NAR, pid = isN ? null : nameToId(sp);
    return '<div id="slg-talk" data-a="talk">' + (pid ? '<img src="' + portrait(pid) + '">' : '') + '<div>' + (isN ? '' : '<b>' + esc(sp) + '</b>') + '<p class="' + (isN ? 'nar' : '') + '">' + esc(talkQ.txt) + '</p><small>點一下繼續 ▼</small></div></div>';
  }
  function nameToId(name) { var hit = Du().GENS.filter(function (x) { return x.name === name; })[0]; if (hit) return hit.id; for (var k in GEN) if (GEN[k].name === name) return k; return null; }
  function say(lines) {
    if (SL.fast) return Promise.resolve();
    return lines.reduce(function (p, l) { return p.then(function () { return new Promise(function (res) { talkQ = { sp: l[0], txt: l[1] }; talkResolve = res; render(); }); }); }, Promise.resolve()).then(function () { talkQ = null; talkResolve = null; render(); });
  }
  function nextTalk() { var r = talkResolve; talkResolve = null; talkQ = null; render(); if (r) r(); }

  // ════════════════ 進入／標題 ════════════════
  SL.open = function () {
    ensureDom(); $('title').hidden = true; $('slg').hidden = false; SL.isOpen = true;
    if (!SL.raf) SL.raf = requestAnimationFrame(loop);
    M = null; base = null; g.fillStyle = '#14110e'; g.fillRect(0, 0, cv.width, cv.height);
    titlePanel();
  };
  SL.close = function () { SL.isOpen = false; $('slg').hidden = true; $('title').hidden = false; M = null; };
  function titlePanel() {
    var sv = load(KEY), sus = load(SUS);
    infoHtml = '';
    setExtra('<div class="spanel stitle"><h2>🗺 群雄戰記・桃園篇</h2><p>原創三國戰棋。帶領劉備、關羽、張飛，從涿郡起兵，一路征戰到徐州。<br>在格子地圖上移動武將；與敵人接戰時，會進入名將對決式的自動交戰。</p>' +
      (sus ? '<button data-a="resume" class="big">繼續中斷的戰鬥（' + esc(CH[sus.ch].name) + ' 第 ' + sus.turn + ' 回合）</button>' : '') +
      (sv && sv.ch < CH.length ? '<button data-a="cont" class="big">從 ' + esc(CH[sv.ch].name) + ' 開始</button>' : '') +
      '<div class="snew"><button data-a="new-classic">新遊戲・經典<small>陣亡的武將不會再回來</small></button><button data-a="new-casual">新遊戲・休閒<small>陣亡改為撤退，下一章歸隊</small></button></div>' +
      '<button data-a="quit">回主選單</button></div>');
  }

  // ════════════════ 章節流程 ════════════════
  async function startChapter(i) {
    SV.ch = i; saveCampaign(); store(SUS, null);
    var C = CH[i];
    M = { ch: i, chName: C.name, map: C.map.map(function (r) { return (r + '........................').slice(0, MW); }), units: [], turn: 0, phase: 0, floats: [], obj: C.obj, visited: [], said: {}, flags: {}, busy: true };
    C.enemies.forEach(function (e) { M.units.push(mkUnit(e, 1)); });
    buildBase(); infoHtml = ''; setExtra('');
    await say(C.intro);
    (C.joinStart || []).forEach(function (j) { if (!SV.roster.some(function (r) { return r.id === j.id; })) SV.roster.push(rosterEntry(j.id, j.lv)); });
    saveCampaign();
    prepPanel();
  }
  function aliveRoster() { return SV.roster.filter(function (r) { return !r.dead; }); }
  function prepPanel() {
    var C = CH[SV.ch], slots = C.deploy.length;
    if (!M.pick) { M.pick = aliveRoster().slice(0, slots).map(function (r) { return r.id; }); if (M.pick.indexOf('liubei') < 0) M.pick[0] = 'liubei'; }
    var mv = Du().MV, TRB = Du().TRB, TRS = Du().TRS;
    setExtra('<div class="spanel sprep"><h3>' + esc(C.name) + '　出陣準備</h3><p>可出陣 ' + slots + ' 人（已選 ' + M.pick.length + ' 人）。點武將切換出陣；每人四招中帶兩招。</p><div class="srost">' +
      aliveRoster().map(function (r) {
        var gg = makeG(r.id, r.lv, r.bonus), on = M.pick.indexOf(r.id) >= 0;
        return '<div class="srow ' + (on ? 'on' : '') + '"><button class="pick" data-pick="' + r.id + '">' + (on ? '✔ 出陣' : '待命') + '</button><img src="' + portrait(r.id) + '"><div class="nm"><b>' + gg.name + '</b><small>Lv ' + r.lv + '・' + TNAME[gg.type] + '・兵力 ' + Math.round(Du().troops(gg) * (1 + .04 * (r.lv - 1))) + '</small><small>武 ' + gg.str + ' 統 ' + gg.lead + ' 智 ' + gg.int + ' 速 ' + gg.agi + '</small></div>' +
          '<div class="tr"><span class="tb" title="' + esc(TRB[gg.tb].d) + '">' + TRB[gg.tb].n + '</span><span class="ts" title="' + esc(TRS[gg.ts].d) + '">' + TRS[gg.ts].n + '</span></div>' +
          '<div class="dmvs">' + gg.moves.map(function (id) { return '<button data-ld="' + r.id + ':' + id + '" class="' + (r.load.indexOf(id) >= 0 ? 'on' : '') + '" title="' + esc(mv[id].desc) + '">' + mv[id].name + '</button>'; }).join('') + '</div></div>';
      }).join('') + '</div><div class="dbtns"><button data-a="deploy" class="big">出陣！</button><button data-a="quit">回主選單</button></div></div>');
  }
  function deploy() {
    var C = CH[SV.ch];
    M.pick.forEach(function (id, i) { var p = C.deploy[i]; M.units.push(mkUnit({ id: id, x: p[0], y: p[1] }, 0)); });
    M.pick = null; setExtra('');
    playerPhase();
  }
  async function runTurnEvents() {
    var ev = (CH[M.ch].turn || {})[M.turn]; if (!ev) return;
    for (var i = 0; i < ev.length; i++) {
      var e = ev[i];
      if (e.say) await say(e.say);
      if (e.ai) M.units.forEach(function (u) { if (e.ai[u.uid]) u.ai = e.ai[u.uid]; });
      if (e.spawn) e.spawn.forEach(function (s) { var x = s.x, y = s.y; while (unitAt(x, y)) y = (y + 1) % MH; M.units.push(mkUnit(Object.assign({}, s, { x: x, y: y }), 1)); floatTxt({ x: x, y: y }, '增援', '#d8a088'); });
    }
  }
  async function playerPhase() {
    M.turn++; M.phase = 0; M.busy = true; clearSel();
    var o = M.obj;
    if (o.type === 'defend' && M.turn > o.turns) return win();
    M.units.forEach(function (u) { u.moved = false; });
    // 地形回復
    M.units.forEach(function (u) { var t = tile(u.x, u.y); if (u.hp > 0 && u.side === 0 && t.heal && u.hp < u.max) { var h = Math.round(u.max * t.heal); u.hp = Math.min(u.max, u.hp + h); floatTxt(u, '+' + h, '#a8c890'); } });
    render();
    await banner('第 ' + M.turn + ' 回合　我方', '#9ab8d0');
    await runTurnEvents();
    suspend();
    M.busy = false; render();
  }
  function suspend() {
    store(SUS, { ch: M.ch, turn: M.turn, visited: M.visited, said: M.said, flags: M.flags, roster: SV.roster, mode: SV.mode,
      units: M.units.filter(function (u) { return u.hp > 0; }).map(function (u) { return { uid: u.uid, id: u.id, side: u.side, x: u.x, y: u.y, hp: u.hp, lv: u.lv, exp: u.exp, load: u.load, items: u.items, boss: u.boss, ai: u.ai }; }) });
  }
  function resume() {
    var s = load(SUS); if (!s) return titlePanel();
    SV = load(KEY) || newSave(s.mode); SV.roster = s.roster; SV.ch = s.ch;
    var C = CH[s.ch];
    M = { ch: s.ch, chName: C.name, map: C.map.map(function (r) { return (r + '........................').slice(0, MW); }), units: [], turn: s.turn - 1, phase: 0, floats: [], obj: C.obj, visited: s.visited || [], said: s.said || {}, flags: s.flags || {}, busy: true };
    s.units.forEach(function (o) { var u = mkUnit(o, o.side); if (o.side === 1) { u.lv = o.lv; u.g = makeG(o.id, o.lv, null); u.max = maxOf(u); } u.hp = Math.min(o.hp, u.max); u.load = o.load; u.items = o.items || []; u.exp = o.exp || 0; M.units.push(u); });
    buildBase(); setExtra('');
    // 回到那個回合開始（不重跑事件）
    M.turn = s.turn; M.phase = 0; M.units.forEach(function (u) { u.moved = false; }); M.busy = false; render();
  }

  // ─── 選取與行動 ───
  function clearSel() { M.sel = null; M.range = null; M.targets = null; M.heals = null; M.path = null; M.threat = null; M.st = 'idle'; }
  function rangeOf(u) {
    var r = reach(u), atk = {};
    Object.keys(r).forEach(function (k) { if (k[0] === '_') return; var p = k.split(','), rg = RANGE[u.g.type]; for (var dx = -rg[1]; dx <= rg[1]; dx++) for (var dy = -rg[1]; dy <= rg[1]; dy++) { var d = Math.abs(dx) + Math.abs(dy); if (d < rg[0] || d > rg[1]) continue; var kk = (+p[0] + dx) + ',' + (+p[1] + dy); if (!r[kk]) atk[kk] = 1; } });
    return { mv: r, atk: atk };
  }
  function tileFromEvent(e) { var rc = cv.getBoundingClientRect(), S3 = window.Oath && window.Oath.S3; if (S3 && S3.on()) { var pk = S3.pick(e.clientX, e.clientY, rc); if (pk) return pk; } return [Math.floor((e.clientX - rc.left) / rc.width * MW), Math.floor((e.clientY - rc.top) / rc.height * MH)]; }
  function onMapMove(e) {
    if (!M) return;
    var p = tileFromEvent(e); M.cursor = p;
    var u = unitAt(p[0], p[1]); var nh = u ? unitCard(u) + terrCard(p[0], p[1]) : terrCard(p[0], p[1]);
    if (nh !== infoHtml) { infoHtml = nh; var el = $('slg-info'); if (el) el.innerHTML = infoHtml; }
    if (M.st === 'move' && M.range.mv[p[0] + ',' + p[1]]) M.path = pathTo(M.range.mv, p[0], p[1]); else if (M.st === 'move') M.path = null;
  }
  function onMapClick(e) {
    if (!M || M.busy || talkQ) { if (talkQ) nextTalk(); return; }
    var S3c = window.Oath && window.Oath.S3; if (S3c && S3c.on() && S3c.consumeClick()) return;
    var p = tileFromEvent(e), x = p[0], y = p[1], u = unitAt(x, y);
    if (M.phase !== 0) return;
    if (M.st === 'idle') {
      if (u && u.side === 0 && !u.moved) { M.sel = u; M.range = rangeOf(u); M.st = 'move'; M.threat = null; return; }
      if (u && u.side === 1) { M.threat = M.threat && M.threat.u === u ? null : (function () { var r = rangeOf(u); return { u: u, mv: r.mv, atk: r.atk }; })(); return; }
      M.threat = null; return;
    }
    if (M.st === 'move') {
      var k = x + ',' + y;
      if (M.range.mv[k]) { moveSel(x, y); return; }
      cancel(); return;
    }
    if (M.st === 'target') {
      if (u && M.targets.indexOf(u) >= 0) { forecast(M.sel, u); return; }
      backToAct(); return;
    }
    if (M.st === 'heal') {
      if (u && M.heals.indexOf(u) >= 0) { doHeal(M.sel, u); return; }
      backToAct(); return;
    }
  }
  function cancel() {
    if (!M || M.busy) return;
    if (M.st === 'move') { clearSel(); return; }
    if (M.st === 'act') { var s = M.sel; s.x = s.px = M.from[0]; s.y = s.py = M.from[1]; setExtra(''); M.st = 'move'; M.range = rangeOf(s); return; }
    if (M.st === 'target' || M.st === 'heal' || M.st === 'fc') { backToAct(); return; }
    clearSel();
  }
  async function animMove(u, path) {
    u.walking = true;
    for (var i = 1; i < path.length; i++) {
      var a = path[i - 1], b = path[i];
      if (SL.fast) { u.px = b[0]; u.py = b[1]; continue; }
      for (var s = 1; s <= 5; s++) { u.px = a[0] + (b[0] - a[0]) * s / 5; u.py = a[1] + (b[1] - a[1]) * s / 5; await sleep(14); }
    }
    u.walking = false; var e = path[path.length - 1]; u.x = u.px = e[0]; u.y = u.py = e[1];
  }
  async function moveSel(x, y) {
    var u = M.sel, path = pathTo(M.range.mv, x, y);
    M.from = [u.x, u.y]; M.range = null; M.path = null; M.busy = true;
    await animMove(u, path);
    M.busy = false; actMenu();
  }
  function actMenu() {
    var u = M.sel, C = CH[M.ch]; M.st = 'act';
    var acts = [];
    if (targetsFrom(u, u.x, u.y).length) acts.push(['attack', '攻擊']);
    if (hasHeal(u) && healTargets(u).length) acts.push(['heal', '治療']);
    var tk = talkable(u); if (tk) acts.push(['talk', '對話']);
    var vk = u.x + ',' + u.y; if (tileCh(u.x, u.y) === 'V' && M.visited.indexOf(vk) < 0 && (C.visit || []).some(function (v) { return v.x === u.x && v.y === u.y; })) acts.push(['visit', '拜訪']);
    if (M.obj.type === 'seize' && u.id === 'liubei' && tileCh(u.x, u.y) === 'C') acts.push(['seize', '佔領']);
    if (u.items.length && u.hp < u.max) acts.push(['item', '道具']);
    acts.push(['wait', '待機']);
    var left = (u.x + 1.2) / MW * 100, top = Math.min(u.y, MH - acts.length * .9) / MH * 100;
    if (u.x > MW - 5) left = (u.x - 3.6) / MW * 100;
    var S3 = window.Oath && window.Oath.S3; if (S3 && S3.on()) { var pp = S3.project(u.x, u.y, null); left = Math.min(80, pp[0] / 960 * 100 + 5); top = Math.max(8, Math.min(70, pp[1] / 520 * 100 - 12)); if (pp[0] > 760) left = pp[0] / 960 * 100 - 18; }
    setExtra('<div class="sact" style="left:' + left + '%;top:' + top + '%">' + acts.map(function (a) { return '<button data-act="' + a[0] + '">' + a[1] + '</button>'; }).join('') + '<button data-act="back" class="back">返回</button></div>');
  }
  function backToAct() { M.targets = null; M.heals = null; actMenu(); }
  function healTargets(u) { return M.units.filter(function (v) { return v.hp > 0 && v.side === u.side && v !== u && man(u, v) === 1 && v.hp < v.max; }); }
  function talkable(u) { var C = CH[M.ch]; return (C.talk || []).filter(function (t) { return !M.flags['talk_' + t.b] && t.a === u.id && M.units.some(function (v) { return v.hp > 0 && v.side === 1 && v.id === t.b && man(u, v) === 1; }); })[0]; }
  function finishUnit(u) { u.moved = true; setExtra(''); clearSel(); render(); afterAction(); }
  async function afterAction() {
    var r = checkEnd(); if (r === 'win') return win(); if (r === 'lose') return lose();
    if (M.units.every(function (u) { return u.side !== 0 || u.hp <= 0 || u.moved; })) { await sleep(300); enemyPhase(); }
  }
  function forecast(a, t) {
    M.st = 'fc';
    var As = [a].concat(supporters(a, t)), Bs = [t].concat(supporters(t, a)), tl = tile(t.x, t.y);
    function col(list) { return list.map(function (u, i) { return '<div class="fcu"><img src="' + portrait(u.id) + '"><div><b>' + esc(u.g.name) + '</b> <small>Lv ' + u.lv + (i ? '・支援' : '') + '</small><div class="hpbar"><i style="width:' + Math.round(100 * u.hp / u.max) + '%"></i></div><small>' + Math.round(u.hp) + ' / ' + u.max + '</small></div></div>'; }).join(''); }
    setExtra('<div class="spanel sfc"><h3>交戰預覽</h3><div class="fcrow"><div class="fcs p">' + col(As) + '</div><div class="vs">VS</div><div class="fcs e">' + col(Bs) + '</div></div>' +
      '<p>交戰地形：' + Du().TERR[tl.terr || 'plain'].name + (tl.def ? '　防守方地形加成 ' + '★'.repeat(tl.def) : '') + '　限時 16 秒（打不完就保留剩下的兵力）</p><p class="hint">相鄰的同伴會加入交戰；被包圍的一方很吃虧。</p>' +
      '<div class="dbtns"><button data-a="fight" class="big">開戰！</button><button data-a="fcback">取消</button></div></div>');
    M.fcTarget = t;
  }
  async function engage(att, def) {
    M.busy = true; setExtra(''); render();
    var C = CH[M.ch], As = [att].concat(supporters(att, def)), Bs = [def].concat(supporters(def, att));
    var bossU = [att, def].filter(function (u) { return u.side === 1 && C.boss && C.boss[u.id] && !M.said[u.uid]; })[0];
    if (bossU) { M.said[bossU.uid] = 1; await say([[bossU.g.name, C.boss[bossU.id]]]); }
    var player = att.side === 0 ? As : Bs, enemy = att.side === 0 ? Bs : As, tl = tile(def.x, def.y);
    function pack(list) { return list.map(function (u) { return { g: u.g, load: u.load, hp: u.hp, max: u.max, ref: u }; }); }
    var res = await new Promise(function (resolve) {
      Du().skirmish({ A: pack(player), B: pack(enemy), terr: tl.terr || 'plain', title: att.g.name + ' 攻擊 ' + def.g.name, time: 16, defSide: def.side === 0 ? 0 : 1, defMul: 1 + .08 * tl.def, instant: !SV.anim || SL.fast, speed: SV.speed }, resolve);
    });
    if (Du().Q && Du().Q.speed && SV.anim) SV.speed = Du().Q.speed;
    // 套用結果
    var enemies = res.B.map(function (r) { return r.ref; }), dead = [], ups = [];
    var avgMax = enemies.reduce(function (s, u) { return s + u.max; }, 0) / enemies.length, avgLv = enemies.reduce(function (s, u) { return s + u.lv; }, 0) / enemies.length;
    res.A.concat(res.B).forEach(function (r) { var u = r.ref, lost = Math.round(u.hp - r.hp); u.hp = r.hp; if (lost > 0) floatTxt(u, '-' + lost, u.side === 0 ? '#e09078' : '#e8dcb8'); if (u.hp <= 0) dead.push(u); });
    res.A.forEach(function (r) {
      var u = r.ref; if (u.hp <= 0) return;
      var bossKill = res.B.some(function (b) { return b.ref.hp <= 0 && b.ref.boss; });
      var e = (5 + r.dmg / avgMax * 26 + r.kills * 18 + (bossKill && r.kills ? 30 : 0)) * clamp(1 + (avgLv - u.lv) * .15, .15, 2.2);
      gainExp(u, Math.round(e), ups);
    });
    for (var i = 0; i < dead.length; i++) await unitDown(dead[i]);
    for (var j = 0; j < ups.length; j++) await showLevelUp(ups[j]);
    syncRoster();
    M.busy = false; render();
  }
  function gainExp(u, e, ups) {
    if (u.lv >= 30) return;
    u.exp += e; floatTxt({ x: u.x, y: u.y - .5 }, '經驗 +' + e, '#c8b070');
    while (u.exp >= 100) {
      u.exp -= 100; u.lv++;
      var gr = GROW[u.g.type], gain = {}, r = SV.roster.filter(function (x) { return x.id === u.id; })[0];
      ['str', 'lead', 'int', 'agi'].forEach(function (k) { var n = (Math.random() < gr[k] ? 1 : 0) + (Math.random() < gr[k] * .5 ? 1 : 0); if (u.g[k] + n > 110) n = Math.max(0, 110 - u.g[k]); gain[k] = n; u.g[k] += n; if (r) r.bonus[k] = (r.bonus[k] || 0) + n; });
      var om = u.max; u.max = maxOf(u); u.hp += u.max - om;
      ups.push({ u: u, gain: gain });
    }
  }
  function showLevelUp(L) {
    if (SL.fast) return Promise.resolve();
    var u = L.u, nm = { str: '武', lead: '統', int: '智', agi: '速' };
    return new Promise(function (res) {
      M.lvRes = res;
      setExtra('<div class="spanel slv"><img src="' + portrait(u.id) + '"><h3>' + esc(u.g.name) + '　升到 Lv ' + u.lv + '！</h3><div class="lvst">' + ['str', 'lead', 'int', 'agi'].map(function (k) { return '<span class="' + (L.gain[k] ? 'up' : '') + '">' + nm[k] + ' ' + u.g[k] + (L.gain[k] ? ' +' + L.gain[k] : '') + '</span>'; }).join('') + '<span class="up">兵力 ' + u.max + '</span></div><button data-a="lvok" class="big">好</button></div>');
    });
  }
  async function unitDown(u) {
    if (u.side === 1) { floatTxt(u, '擊破', '#d8b060'); return; }
    var line = DEATH[u.id] || '……撤退了。';
    if (u.id === 'liubei') { await say([['劉備', '我……還不能倒下……']]); return; }
    await say([[u.g.name, line]]);
    var r = SV.roster.filter(function (x) { return x.id === u.id; })[0];
    if (r && SV.mode === 'classic') r.dead = true;
  }
  function syncRoster() {
    M.units.forEach(function (u) { if (u.side !== 0) return; var r = SV.roster.filter(function (x) { return x.id === u.id; })[0]; if (!r) return; r.lv = u.lv; r.exp = u.exp; r.load = u.load.slice(); r.items = u.items; });
  }
  function checkEnd() {
    var L = lord(); if (!L || L.hp <= 0) return 'lose';
    var o = M.obj, foes = M.units.filter(function (u) { return u.side === 1 && u.hp > 0; });
    if (o.type === 'defend' && foes.some(function (u) { return u.x === o.gate[0] && u.y === o.gate[1]; })) return 'lose';
    if (o.type === 'boss' && !foes.some(function (u) { return u.uid === o.boss; })) return 'win';
    if (o.type === 'rout' && !foes.length) return 'win';
    if (o.type === 'seize' && M.flags.seized) return 'win';
    return null;
  }
  async function doHeal(u, t) {
    M.busy = true; setExtra('');
    var h = Math.round(t.max * .3); t.hp = Math.min(t.max, t.hp + h); floatTxt(t, '+' + h, '#a8c890');
    var ups = []; gainExp(u, 14, ups); for (var j = 0; j < ups.length; j++) await showLevelUp(ups[j]);
    syncRoster(); M.busy = false; finishUnit(u);
  }

  // ════════════════ 敵方回合 ════════════════
  async function enemyPhase() {
    M.phase = 1; M.busy = true; clearSel(); render();
    M.units.forEach(function (u) { if (u.side === 1) u.moved = false; });
    await banner('第 ' + M.turn + ' 回合　敵方', '#d8a088');
    var list = M.units.filter(function (u) { return u.side === 1 && u.hp > 0; });
    var L = lord(); list.sort(function (a, b) { return man(a, L) - man(b, L); });
    for (var i = 0; i < list.length; i++) {
      var e = list[i]; if (e.hp <= 0) continue;
      await enemyAct(e); e.moved = true;
      var r = checkEnd(); if (r === 'win') return win(); if (r === 'lose') return lose();
    }
    // 敵方回合結束：敵人站在營寨上也會回復
    M.units.forEach(function (u) { var t = tile(u.x, u.y); if (u.hp > 0 && u.side === 1 && t.heal) u.hp = Math.min(u.max, u.hp + Math.round(u.max * t.heal * .5)); });
    playerPhase();
  }
  function bestAttack(e, tiles) {
    var best = null;
    tiles.forEach(function (k) {
      var p = k.split(','), x = +p[0], y = +p[1];
      M.units.forEach(function (t) {
        if (t.hp <= 0 || t.side === e.side || !inRange(e, x, y, t)) return;
        var sc = 100 - t.hp / t.max * 60 + (t.g.type === 'str' ? 12 : 0) + (t.id === 'liubei' ? 10 : 0) + tile(x, y).def * 6 - supporters(t).length * 9 + (Math.abs(x - t.x) + Math.abs(y - t.y) === 2 && e.g.type !== 'gen' && e.g.type !== 'cav' ? 8 : 0);
        if (!best || sc > best.sc) best = { sc: sc, x: x, y: y, t: t };
      });
    });
    return best;
  }
  async function enemyAct(e) {
    var o = M.obj;
    if (e.ai === 'wait') { var near = M.units.some(function (p) { return p.side === 0 && p.hp > 0 && man(p, e) <= MOV[e.g.type] + 3; }); if (!near) return; e.ai = 'charge'; }
    if (e.ai === 'guard') {
      var b0 = bestAttack(e, [e.x + ',' + e.y]);
      if (b0) await engage(e, b0.t);
      return;
    }
    var r = reach(e), tiles = Object.keys(r).filter(function (k) { return k[0] !== '_'; });
    var b = bestAttack(e, tiles);
    if (b) {
      if (b.x !== e.x || b.y !== e.y) await animMove(e, pathTo(r, b.x, b.y));
      await sleep(120);
      await engage(e, b.t); return;
    }
    // 沒有可打的：往目標前進（防守戰往城門；否則往最近的我軍）
    var goals = o.type === 'defend' ? [o.gate] : M.units.filter(function (p) { return p.side === 0 && p.hp > 0; }).map(function (p) { return [p.x, p.y]; });
    var dm = distMap(e, goals), bestK = null, bd = Infinity;
    tiles.forEach(function (k) { var d = dm[k]; if (d != null && d < bd) { bd = d; bestK = k; } });
    if (bestK && bestK !== e.x + ',' + e.y) { var pp = bestK.split(','); await animMove(e, pathTo(r, +pp[0], +pp[1])); }
  }
  function distMap(u, goals) {
    var d = {}, q = [];
    goals.forEach(function (g0) { var k = g0[0] + ',' + g0[1]; d[k] = 0; q.push([g0[0], g0[1], 0]); });
    while (q.length) {
      q.sort(function (a, b) { return a[2] - b[2]; });
      var c = q.shift();
      DIRS.forEach(function (dd) { var nx = c[0] + dd[0], ny = c[1] + dd[1], cc = cost(u, nx, ny); if (!isFinite(cc)) return; var nc = c[2] + cc, k = nx + ',' + ny; if (d[k] != null && d[k] <= nc) return; d[k] = nc; q.push([nx, ny, nc]); });
    }
    return d;
  }

  // ════════════════ 勝負 ════════════════
  async function win() {
    M.busy = true; store(SUS, null); syncRoster();
    await banner('勝利！', '#c8d8a0');
    var C = CH[M.ch];
    await say(C.outro);
    // 休閒模式：撤退的人歸隊
    SV.roster.forEach(function (r) { if (SV.mode !== 'classic') r.dead = false; });
    SV.ch = M.ch + 1; saveCampaign();
    var last = SV.ch >= CH.length;
    setExtra('<div class="spanel sres"><h2>' + esc(C.name) + '　完成</h2><p>回合數：' + M.turn + '　存活：' + aliveRoster().length + ' 人</p>' +
      (last ? '<p>《群雄戰記・桃園篇》到此告一段落。感謝遊玩！</p><div class="dbtns"><button data-a="quit" class="big">回主選單</button></div>' : '<div class="dbtns"><button data-a="next" class="big">下一章：' + esc(CH[SV.ch].name) + '</button><button data-a="quit">存檔並回主選單</button></div>') + '</div>');
  }
  async function lose() {
    M.busy = true;
    await banner('敗北……', '#d8a088');
    setExtra('<div class="spanel sres"><h2>敗北</h2><p>' + (lord() && lord().hp > 0 ? '徐州城門失守了。' : '劉備被擊破了。') + '</p><div class="dbtns"><button data-a="retry" class="big">重新挑戰本章</button><button data-a="quit">回主選單</button></div></div>');
  }

  // ─── 按鈕 ───
  function onUiClick(ev) {
    if (ev.target.closest('#slg-talk')) { nextTalk(); return; }
    var b = ev.target.closest('button'); if (!b) return;
    var a = b.dataset.a;
    if (a === 'quit') { if (M && M.turn > 0 && !M.busy) suspend(); SL.close(); return; }
    if (a === 'new-classic' || a === 'new-casual') { if (load(KEY) && !confirm('開新遊戲會覆蓋原本的進度，確定嗎？')) return; SV = newSave(a === 'new-classic' ? 'classic' : 'casual'); store(SUS, null); startChapter(0); return; }
    if (a === 'cont') { SV = load(KEY); startChapter(SV.ch); return; }
    if (a === 'resume') { resume(); return; }
    if (a === 'next') { startChapter(SV.ch); return; }
    if (a === 'retry') { SV = load(KEY) || SV; SV.roster.forEach(function (r) { if (SV.mode !== 'classic') r.dead = false; }); startChapter(M.ch); return; }
    if (b.dataset.pick) {
      var id = b.dataset.pick, i = M.pick.indexOf(id), slots = CH[SV.ch].deploy.length;
      if (i >= 0) { if (id === 'liubei') return alert('劉備必須出陣'); M.pick.splice(i, 1); } else { if (M.pick.length >= slots) return alert('最多出陣 ' + slots + ' 人'); M.pick.push(id); }
      prepPanel(); return;
    }
    if (b.dataset.ld) {
      var pr = b.dataset.ld.split(':'), r = SV.roster.filter(function (x) { return x.id === pr[0]; })[0], k = r.load.indexOf(pr[1]);
      if (k >= 0) { if (r.load.length > 1) r.load.splice(k, 1); } else { if (r.load.length >= 2) r.load.shift(); r.load.push(pr[1]); }
      saveCampaign(); prepPanel(); return;
    }
    if (a === 'deploy') { SV.roster.forEach(function (r) { var gg = baseDef(r.id); while (r.load.length < 2) r.load.push(gg.moves.filter(function (m) { return r.load.indexOf(m) < 0; })[0]); }); deploy(); return; }
    if (a === 'end') { if (M.phase === 0 && !M.busy) { clearSel(); setExtra(''); enemyPhase(); } return; }
    if (a === 'vreset') { if (window.Oath && window.Oath.S3) window.Oath.S3.resetView(); if (window.Oath && window.Oath.D3 && window.Oath.D3.resetUser) window.Oath.D3.resetUser(); return; }
    if (a === 'anim') { SV.anim = !SV.anim; saveCampaign(); render(); return; }
    if (a === 'spd') { SV.speed = SV.speed === 1 ? 2 : SV.speed === 2 ? 4 : 1; saveCampaign(); render(); return; }
    if (a === 'menu') { if (M && M.busy) return; setExtra('<div class="spanel smenu"><h3>選單</h3><div class="dbtns col"><button data-a="close">繼續作戰</button><button data-a="retry">重新開始本章</button><button data-a="quit">中斷存檔，回主選單</button></div></div>'); return; }
    if (a === 'close') { setExtra(''); return; }
    if (a === 'lvok') { var res = M.lvRes; M.lvRes = null; setExtra(''); if (res) res(); return; }
    if (a === 'fight') { var at = M.sel, tg = M.fcTarget; M.fcTarget = null; clearSel(); engage(at, tg).then(function () { at.moved = true; render(); afterAction(); }); return; }
    if (a === 'fcback') { backToAct(); return; }
    var act = b.dataset.act; if (!act) return;
    var u = M.sel;
    if (act === 'back') { cancel(); return; }
    if (act === 'wait') { finishUnit(u); return; }
    if (act === 'attack') { M.targets = targetsFrom(u, u.x, u.y); M.st = 'target'; setExtra('<div class="shint">點選要攻擊的敵人（右鍵取消）</div>'); return; }
    if (act === 'heal') { M.heals = healTargets(u); M.st = 'heal'; setExtra('<div class="shint">點選要治療的同伴（回復 30% 兵力）</div>'); return; }
    if (act === 'talk') {
      var tk = talkable(u); M.busy = true; setExtra('');
      say(tk.say).then(function () {
        M.flags['talk_' + tk.b] = 1;
        var v = M.units.filter(function (w) { return w.side === 1 && w.id === tk.b && w.hp > 0; })[0];
        if (v) { v.side = 0; v.boss = false; v.moved = true; delete imgCache[v.id + '|0|1']; if (!SV.roster.some(function (r) { return r.id === v.id; })) { var re = rosterEntry(v.id, v.lv); re.load = v.load.slice(); SV.roster.push(re); } }
        M.busy = false; finishUnit(u);
      });
      return;
    }
    if (act === 'visit') {
      var vs = (CH[M.ch].visit || []).filter(function (v) { return v.x === u.x && v.y === u.y; })[0]; M.visited.push(u.x + ',' + u.y); M.busy = true; setExtra('');
      say(vs.say || []).then(function () {
        if (vs.item) { if (u.items.length < 3) u.items.push(vs.item); floatTxt(u, '得到' + ITEMS[vs.item].n, '#c8b070'); }
        if (vs.join && !SV.roster.some(function (r) { return r.id === vs.join.id; })) {
          SV.roster.push(rosterEntry(vs.join.id, vs.join.lv));
          var spot = [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, -1]].map(function (d) { return [u.x + d[0], u.y + d[1]]; }).filter(function (p) { return isFinite(cost({ g: { type: 'gen' } }, p[0], p[1])) && !unitAt(p[0], p[1]); })[0];
          if (spot) { var nu = mkUnit({ id: vs.join.id, x: spot[0], y: spot[1] }, 0); nu.moved = true; M.units.push(nu); floatTxt(nu, '加入', '#9ab8d0'); }
        }
        syncRoster(); M.busy = false; finishUnit(u);
      });
      return;
    }
    if (act === 'seize') { M.flags.seized = 1; finishUnit(u); return; }
    if (act === 'item') {
      setExtra('<div class="sact" style="left:40%;top:40%">' + u.items.map(function (it, i) { return '<button data-use="' + i + '" title="' + esc(ITEMS[it].d) + '">' + ITEMS[it].n + '</button>'; }).join('') + '<button data-act="back2" class="back">返回</button></div>');
      return;
    }
    if (act === 'back2') { actMenu(); return; }
  }
  // 道具按鈕（data-use）
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('#slg-ui button[data-use]'); if (!b || !M || !M.sel) return;
    var u = M.sel, it = u.items.splice(+b.dataset.use, 1)[0], h = Math.round(u.max * ITEMS[it].heal);
    u.hp = Math.min(u.max, u.hp + h); floatTxt(u, '+' + h, '#a8c890'); syncRoster(); finishUnit(u);
  });

  // 測試用：我方自動行動一回合（簡單的 AI，跟敵軍一樣找最好打的目標）
  SL.botTurn = async function () {
    var mine = M.units.filter(function (u) { return u.side === 0 && u.hp > 0 && !u.moved; });
    for (var i = 0; i < mine.length; i++) {
      var u = mine[i]; if (u.hp <= 0 || M.phase !== 0 || checkEnd()) break;
      var r = reach(u), tiles = Object.keys(r).filter(function (k) { return k[0] !== '_'; });
      var cautious = (u.id === 'liubei' && M.units.some(function (v) { return v.side === 0 && v.hp > 0 && v !== u; })) || M.obj.type === 'defend';
      var b = bestAttack(u, tiles);
      if (b && (!cautious || b.t.hp / b.t.max < .7 || u.hp / u.max > .6 || (u.id === 'liubei' && M.turn > 12))) {
        await animMove(u, pathTo(r, b.x, b.y)); await engage(u, b.t);
      } else {
        var goals;
        if (M.obj.type === 'seize' && u.id === 'liubei' && !M.units.some(function (e) { return e.side === 1 && e.hp > 0 && e.uid === 'boss'; })) goals = [[20, 2]];
        else if (M.obj.type === 'defend') goals = [[M.obj.gate[0] + 2, M.obj.gate[1]]];
        else goals = M.units.filter(function (e) { return e.side === 1 && e.hp > 0; }).map(function (e) { return [e.x, e.y]; });
        var dm = distMap(u, goals), bk = null, bd = Infinity;
        tiles.forEach(function (k) { if (dm[k] != null && dm[k] < bd) { bd = dm[k]; bk = k; } });
        if (u.id === 'liubei' && M.obj.type !== 'seize' && M.turn < 8) bk = null;
        if (bk) { var pp = bk.split(','); await animMove(u, pathTo(r, +pp[0], +pp[1])); }
        if (M.obj.type === 'seize' && u.id === 'liubei' && tileCh(u.x, u.y) === 'C') M.flags.seized = 1;
      }
      u.moved = true;
    }
    var e = checkEnd(); if (e === 'win') return win(); if (e === 'lose') return lose();
    return enemyPhase();
  };
  // 測試用
  SL.CH = CH; SL.TILES = TILES; SL.GEN = GEN; SL.state = function () { return M; }; SL.save = function () { return SV; };
  SL.retryChapter = function () { SV.roster.forEach(function (r) { if (SV.mode !== 'classic') r.dead = false; }); return startChapter(M.ch); };
  SL.reach = reach; SL.engage = engage; SL.enemyPhase = enemyPhase; SL.newGame = function (mode) { SV = newSave(mode || 'casual'); return SV; }; SL.startChapter = startChapter; SL.deploy = deploy; SL.MOV = MOV;
})();
