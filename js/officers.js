// 武將與陣型：城裡的敵人換成各陣營的人型兵種；隨機事件可以招攬名將；
// 隊伍最多六人＝軍師一人（不上場，放計策、決定能用的陣型）＋上場五人（主角＋武將四人），武將照陣型站位。
(function (S) {
  var G = S.G, C = S.Conq;
  var O = S.Off = {};
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };

  // ================= 人型兵種（每個陣營一套顏色） =================
  var KINDS = {
    spear:  { name: '槍兵', sprite: 'spear',       hp: 1.0,  dmg: 1.0, speed: 3.0, ai: 'melee', xp: 1 },
    halb:   { name: '戟兵', sprite: 'halberd',     hp: 1.3,  dmg: 1.2, speed: 2.9, ai: 'melee', xp: 1.2 },
    shield: { name: '盾兵', sprite: 'shield',      hp: 1.9,  dmg: 0.9, speed: 2.5, ai: 'melee', xp: 1.3 },
    bow:    { name: '弓兵', sprite: 'archer',      hp: 0.75, dmg: 0.9, speed: 3.0, ai: 'ranged', xp: 1.1 },
    xbow:   { name: '弩兵', sprite: 'crossbow',    hp: 0.85, dmg: 1.1, speed: 2.8, ai: 'ranged', xp: 1.2 },
    cav:    { name: '騎兵', sprite: 'cavalry',     hp: 1.3,  dmg: 1.2, speed: 4.2, ai: 'charger', xp: 1.4 },
    hcav:   { name: '重騎', sprite: 'heavycav',    hp: 2.0,  dmg: 1.4, speed: 3.4, ai: 'charger', xp: 1.8 },
    hbow:   { name: '弓騎', sprite: 'horsearcher', hp: 1.0,  dmg: 1.0, speed: 4.0, ai: 'ranged', xp: 1.4 },
    assn:   { name: '刺客', sprite: 'assassin',    hp: 0.9,  dmg: 1.3, speed: 4.0, ai: 'melee', xp: 1.3 },
    rattan: { name: '藤甲兵', sprite: 'rattan',    hp: 1.6,  dmg: 1.1, speed: 3.0, ai: 'melee', xp: 1.3 },
    mage:   { name: '術士', sprite: 'sorcerer',    hp: 0.8,  dmg: 1.1, speed: 2.6, ai: 'caster', xp: 1.4 },
    strat:  { name: '參軍', sprite: 'strategist',  hp: 0.8,  dmg: 1.0, speed: 2.6, ai: 'caster', xp: 1.4 },
  };
  var BASE_MIX = { spear: 3, halb: 2, shield: 2, bow: 2, xbow: 1, cav: 1, hcav: 0.5, hbow: 0.5, assn: 0.5, mage: 0.4, strat: 0.3 };
  // 陣營特色：西涼多騎兵、白馬義從、江東弓手、黃巾與五斗米多術士、南蠻藤甲
  var FAC_MIX = {
    berserker:    { cav: 3, hcav: 2, halb: 3 },
    guardian:     { shield: 3, hcav: 1.5, xbow: 1.5 },
    ranger:       { bow: 3, spear: 1 },
    elementalist: { mage: 3, spear: 2, shield: 0, hcav: 0 },
    necro:        { mage: 2.5, strat: 1, cav: 0 },
    assassin:     { assn: 2, xbow: 2, bow: 1 },
    beastmaster:  { rattan: 5, spear: 1, shield: 0, cav: 0, hcav: 0, hbow: 0, xbow: 0 },
    monk:         { cav: 2, hbow: 3, spear: 2 },
    lancer:       { cav: 4, hcav: 2, hbow: 2, shield: 0.5 },
    engineer:     { xbow: 4, shield: 2, halb: 2 },
    qinshi:       { bow: 3, assn: 1, strat: 1 },
    jianxian:     { spear: 3, halb: 2, assn: 1 },
    neutral:      { spear: 3, halb: 2, bow: 1, shield: 0.5, cav: 0.5, hcav: 0, assn: 1.5, strat: 0 },
  };
  var SHORT = { berserker: '董軍', guardian: '曹軍', ranger: '荊州', elementalist: '黃巾', necro: '漢中', assassin: '益州', beastmaster: '南蠻',
                monk: '白馬', lancer: '西涼', engineer: '袁軍', qinshi: '江東', jianxian: '劉軍', neutral: '流寇' };
  var ELEM = { elementalist: 'light', necro: 'poison', beastmaster: 'poison', qinshi: 'cold' };
  var mix = function (a, b, t) {
    var p = function (c) { return [1, 3, 5].map(function (i) { return parseInt(c.substr(i, 2), 16); }); };
    var A = p(a), B = p(b); return '#' + A.map(function (v, i) { return ('0' + Math.round(v + (B[i] - v) * t).toString(16)).slice(-2); }).join('');
  };
  var HUMAN = { spear: 1, archer: 1, halberd: 1, crossbow: 1, heavycav: 1, cavalry: 1, horsearcher: 1, sorcerer: 1, strategist: 1, assassin: 1, shield: 1, general: 1, rattan: 1 };
  O.isHuman = function (type) { var M = S.MONSTERS[type]; return !!(M && (M.gen || PEOPLE[type])); };
  // 天下爭霸不要怪物：只有人（各軍兵種、山賊盜匪）和真實的動物
  var PEOPLE = { bandit: 1, banditBow: 1, brigand: 1, desertRaider: 1, xbowman: 1, ironRider: 1, caveShaman: 1 };
  var ANIMALS = { wolf: 1, snowWolf: 1, boar: 1, bear: 1, iceBear: 1, snake: 1, scorpion: 1, warElephant: 1 };
  O.ANIMALS = Object.keys(ANIMALS);
  O.isAnimal = function (type) { return !!ANIMALS[type]; };
  O.allowed = function (type) { return O.isHuman(type) || O.isAnimal(type); };
  var FKEYS = Object.keys(C.FACTIONS).concat(['neutral']);
  FKEYS.forEach(function (f) {
    var col = C.facOf(f).color, pal = { a: col, b: mix(col, '#d8d0b8', 0.5) };
    Object.keys(KINDS).forEach(function (k) {
      var K = KINDS[k], d = Object.assign({}, K, { name: SHORT[f] + K.name, pal: pal, gen: 1 });
      if (K.ai === 'caster') d.elem = K.sprite === 'strategist' ? 'fire' : (ELEM[f] || 'fire');
      S.MONSTERS['s_' + f + '_' + k] = d;
    });
    S.MONSTERS['g_' + f] = { name: SHORT[f] + '守將', sprite: 'general', pal: { a: col, b: '#c8a858' }, hp: 1.6, dmg: 1.3, speed: 3.2, ai: 'melee', xp: 2, scale: 1.25, gen: 1 };
  });
  O.soldier = function (f) {
    var w = Object.assign({}, BASE_MIX, FAC_MIX[f] || {}), keys = Object.keys(w).filter(function (k) { return w[k] > 0; });
    var tot = keys.reduce(function (s, k) { return s + w[k]; }, 0), r = Math.random() * tot;
    for (var i = 0; i < keys.length; i++) { r -= w[keys[i]]; if (r <= 0) return 's_' + f + '_' + keys[i]; }
    return 's_' + f + '_spear';
  };

  // ================= 武將資料：兵種、武力、統率、智力、衣色、計策 =================
  // 兵種 gen 步將、cav 騎將、bow 弓將、str 謀士、man 南蠻
  var TYPE = {
    gen: { name: '步將', sprite: 'general', ai: 'melee' },  cav: { name: '騎將', sprite: 'heavycav', ai: 'melee', fast: 1 },
    bow: { name: '弓將', sprite: 'horsearcher', ai: 'ranged', fast: 1 }, str: { name: '謀士', sprite: 'strategist', ai: 'caster', elem: 'fire' },
    man: { name: '蠻將', sprite: 'rattan', ai: 'melee' },
  };
  var D = {};
  [ // 名, 兵種, 武, 統, 智, 衣色, 計策
    ['關羽', 'gen', 97, 95, 75, '#3f6b3f', 'rally'], ['張飛', 'gen', 98, 85, 30, '#3a3a44', 'rally'], ['典韋', 'gen', 95, 60, 35, '#5a4030'],
    ['夏侯惇', 'gen', 90, 88, 58, '#4a5a8a'], ['夏侯淵', 'bow', 89, 85, 55, '#4a5a7a'], ['曹仁', 'gen', 86, 90, 62, '#3a4a6a'],
    ['張遼', 'cav', 92, 93, 78, '#5a6070', 'rally'], ['徐晃', 'gen', 90, 86, 70, '#5a5a6a'], ['張郃', 'cav', 89, 88, 69, '#7a6a40'],
    ['龐德', 'cav', 94, 80, 60, '#6a5a4a'], ['文醜', 'cav', 94, 78, 25, '#8a7030'], ['顏良', 'gen', 93, 79, 30, '#8a6a30'],
    ['甘寧', 'gen', 94, 84, 64, '#7a3a3a'], ['太史慈', 'bow', 93, 82, 64, '#7a4a3a'], ['黃蓋', 'gen', 82, 80, 68, '#6a3a30', 'fire'],
    ['程普', 'gen', 78, 84, 72, '#6a4040'], ['周泰', 'gen', 92, 74, 40, '#5a3030'], ['凌統', 'gen', 88, 76, 52, '#7a4a4a'],
    ['魏延', 'gen', 93, 82, 65, '#5a3a3a'], ['華雄', 'gen', 90, 72, 40, '#6a3a2a'], ['高順', 'gen', 86, 90, 50, '#4a4a4a'],
    ['嚴顏', 'bow', 84, 82, 68, '#3a5a5a'], ['文聘', 'gen', 80, 86, 65, '#5a6a3a'], ['紀靈', 'gen', 84, 76, 45, '#6a5a3a'],
    ['張繡', 'cav', 85, 80, 60, '#5a5040'], ['馬岱', 'cav', 82, 75, 55, '#6a6050'], ['陳到', 'gen', 84, 80, 60, '#3a5a3a'],
    ['周倉', 'gen', 82, 60, 30, '#4a4030'], ['廖化', 'gen', 76, 72, 60, '#5a5030'], ['關平', 'gen', 82, 78, 64, '#4a6a3a'],
    ['王平', 'gen', 76, 84, 70, '#4a5a4a'], ['姜維', 'cav', 90, 88, 90, '#4a6080', 'thunder'], ['孫尚香', 'bow', 84, 70, 60, '#9a4a4a'],
    ['祝融', 'man', 86, 70, 40, '#8a4a2a'], ['兀突骨', 'man', 90, 60, 15, '#6a5a30'], ['臧霸', 'gen', 82, 78, 50, '#5a5a40'],
    ['李典', 'gen', 76, 80, 74, '#4a5070'], ['樂進', 'gen', 86, 78, 50, '#4a4a70'], ['于禁', 'gen', 80, 86, 62, '#3a4a5a'],
    ['呂蒙', 'gen', 82, 90, 88, '#7a3a40', 'fire'], ['黃祖', 'bow', 70, 74, 50, '#5a6a4a'], ['蔡瑁', 'gen', 68, 80, 66, '#4a6a5a'],
    // 謀士
    ['諸葛亮', 'str', 40, 95, 100, '#e0dcd0', 'fire'], ['司馬懿', 'str', 60, 96, 98, '#3a3a50', 'confuse'], ['郭嘉', 'str', 20, 70, 98, '#5a6a8a', 'thunder'],
    ['荀彧', 'str', 18, 60, 96, '#6a7090', 'rally'], ['賈詡', 'str', 40, 80, 97, '#4a4040', 'confuse'], ['龐統', 'str', 35, 70, 97, '#6a6050', 'fire'],
    ['徐庶', 'str', 65, 75, 93, '#5a7060', 'thunder'], ['陳宮', 'str', 45, 70, 88, '#5a5a5a', 'fire'], ['魯肅', 'str', 50, 82, 92, '#8a5a50', 'heal'],
    ['陸遜', 'str', 70, 95, 95, '#8a4048', 'fire'], ['法正', 'str', 50, 70, 94, '#4a6a6a', 'rally'], ['田豐', 'str', 30, 70, 96, '#8a7a50', 'confuse'],
    ['沮授', 'str', 40, 80, 95, '#8a7a40', 'rally'], ['程昱', 'str', 50, 75, 90, '#4a5a7a', 'fire'], ['張昭', 'str', 20, 60, 90, '#8a6a60', 'heal'],
    ['馬良', 'str', 30, 60, 88, '#5a7a5a', 'heal'], ['審配', 'str', 50, 80, 80, '#7a6a40', 'rally'], ['閻圃', 'str', 30, 60, 82, '#5a4a6a', 'heal'],
    ['簡雍', 'str', 30, 40, 75, '#4a6a4a', 'heal'], ['孫乾', 'str', 30, 40, 76, '#4a6a4a', 'heal'], ['李儒', 'str', 30, 60, 88, '#6a3a3a', 'confuse'],
    ['蒯越', 'str', 40, 70, 87, '#5a6a40', 'thunder'], ['馬元義', 'str', 50, 60, 70, '#a08a40', 'thunder'], ['黃權', 'str', 50, 80, 86, '#3a5a5a', 'rally'],
    ['朵思', 'str', 50, 60, 72, '#7a5a30', 'confuse'], ['關靖', 'str', 30, 60, 70, '#7a7a6a', 'heal'], ['韓遂', 'str', 70, 80, 78, '#6a5a4a', 'confuse'],
  ].forEach(function (r) { D[r[0]] = { name: r[0], type: r[1], w: r[2], t: r[3], z: r[4], col: r[5], tac: r[6] || (r[1] === 'str' ? 'fire' : 'rally') }; });
  // 沒列在表上的守將：用名字算一組穩定的數值
  O.data = function (name) {
    if (D[name]) return D[name];
    var n = 0; for (var i = 0; i < name.length; i++) n = (n * 131 + name.charCodeAt(i)) >>> 0;
    D[name] = { name: name, type: n % 5 === 0 ? 'cav' : n % 7 === 0 ? 'bow' : 'gen', w: 62 + n % 21, t: 60 + (n >> 5) % 21, z: 40 + (n >> 9) % 31,
                col: mix('#5a5040', '#7a6a50', (n % 10) / 10), tac: 'rally' };
    return D[name];
  };
  // 開局時陣營自帶的武將與軍師
  var START = {
    berserker: ['華雄', '李儒'], guardian: ['夏侯惇', '程昱'], ranger: ['文聘', '蒯越'], elementalist: ['張梁', '馬元義'], necro: ['楊昂', '閻圃'],
    assassin: ['嚴顏', '黃權'], beastmaster: ['祝融', '朵思'], monk: ['嚴綱', '關靖'], lancer: ['龐德', '韓遂'], engineer: ['顏良', '沮授'],
    qinshi: ['程普', '張昭'], jianxian: ['關羽', '簡雍'],
  };
  // 在野武將（只會在隨機事件出現）
  var taken = {};
  Object.keys(C.FACTIONS).forEach(function (f) { taken[C.FACTIONS[f].hero] = 1; taken[C.FACTIONS[f].lord] = 1; C.FACTIONS[f].gens.forEach(function (g) { taken[g] = 1; }); });
  C.NEUTRAL.gens.forEach(function (g) { taken[g] = 1; });
  Object.keys(START).forEach(function (f) { START[f].forEach(function (g) { taken[g] = 1; }); });
  O.WANDER = Object.keys(D).filter(function (n) { return !taken[n]; });

  // ================= 計策（軍師） =================
  var TACTICS = {
    fire:    { name: '火計', desc: '在敵人最密集處放火，範圍火焰傷害' },
    thunder: { name: '落雷', desc: '雷擊附近最多五個敵人' },
    confuse: { name: '混亂', desc: '讓一群敵人陷入混亂（暈眩）' },
    heal:    { name: '治療', desc: '回復主角與上場武將的生命' },
    rally:   { name: '鼓舞', desc: '短時間內全軍傷害大幅提升' },
  };
  // ================= 陣型 =================
  // slots：四位武將的位置 [往前, 往右]（以主角面向為準）；need：軍師智力
  var FORMS = {
    yulin:    { name: '魚鱗陣', need: 0,  desc: '武將在前方緊密排列，攻守平均', st: { dmgPct: 10, defPct: 10 }, slots: [[2.6, -0.6], [2.6, 0.6], [1.6, -1.4], [1.6, 1.4]] },
    fangyuan: { name: '方圓陣', need: 0,  desc: '武將圍在主角四周護衛，最重防守', st: { defPct: 30, resAll: 10 }, slots: [[1.7, 0], [0, 1.7], [0, -1.7], [-1.7, 0]] },
    fengshi:  { name: '鋒矢陣', need: 60, desc: '排成箭頭衝在最前面，攻擊最強但防守薄', st: { dmgPct: 25, defPct: -10 }, slots: [[3.6, 0], [2.6, -1], [2.6, 1], [1.6, 0]] },
    heyi:     { name: '鶴翼陣', need: 70, desc: '兩翼展開包抄敵人', st: { dmgPct: 15, ias: 10 }, slots: [[1.2, -3], [1.2, 3], [2.2, -1.6], [2.2, 1.6]] },
    yanxing:  { name: '雁行陣', need: 75, desc: '斜列在兩側後方，掩護主角施法', st: { spellPct: 20, crit: 5 }, slots: [[-0.8, -1.5], [-0.8, 1.5], [-1.8, -2.8], [-1.8, 2.8]] },
    changshe: { name: '長蛇陣', need: 80, desc: '前後排成一列行軍，移動最快', st: { frw: 20, lifePct: 10 }, slots: [[1.4, 0], [2.6, 0], [-1.3, 0], [-2.5, 0]] },
    bagua:    { name: '八卦陣', need: 95, desc: '奇門遁甲，四方鎮守，攻守兼備', st: { dmgPct: 20, defPct: 20, resAll: 15, dodge: 5 }, slots: [[1.8, -1.1], [1.8, 1.1], [-1.8, -1.1], [-1.8, 1.1]] },
  };
  O.FORMS = FORMS; O.TACTICS = TACTICS; O.TYPE = TYPE;

  // ================= 存檔資料 =================
  O.ensure = function (h) {
    if (!h) return null;
    if (!h.offs) {
      var fk = h.fac || h.cls, st = START[fk] ? START[fk].slice() : [];
      if (fk === 'indep') {                    // 自立門戶：從在野名士裡找一名武將、一名謀士相助
        var W = ((S.Roster && S.Roster.wanderers && S.Roster.wanderers.length ? S.Roster.wanderers : O.WANDER) || []).slice().sort(function () { return Math.random() - 0.5; });
        var g1 = W.filter(function (n) { return O.data(n).type !== 'str'; })[0], s1 = W.filter(function (n) { return O.data(n).type === 'str'; })[0];
        st = [g1, s1].filter(Boolean);
      }
      h.offs = { have: st.slice(), field: st[0] ? [st[0]] : [], strat: st[1] || null, form: 'yulin', visits: {} };
    }
    h.offs.visits = h.offs.visits || {};
    return h.offs;
  };
  O.has = function (name) { var q = G.hero && O.ensure(G.hero); return !!(q && q.have.indexOf(name) >= 0); };
  O.stratZ = function () { var q = O.ensure(G.hero); return q.strat ? O.data(q.strat).z : 0; };
  O.canForm = function (k) { return O.stratZ() >= FORMS[k].need; };

  // 已經是自己人的武將不會再出現在敵城當守將
  var general0 = C.general;
  C.general = function (owner, id) {
    var g = general0(owner, id); if (!G.hero || !O.has(g)) return g;
    var f = C.facOf(owner), left = f.gens.filter(function (n) { return !O.has(n); });
    if (!left.length) return '無名校尉';
    var n = 0; for (var i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) >>> 0;
    return left[n % left.length];
  };

  // ================= 招攬 =================
  O.recruit = function (name, how) {
    var h = G.hero, q = O.ensure(h); if (q.have.indexOf(name) >= 0) return false;
    q.have.push(name);
    G.L && G.L.ents.forEach(function (e) { if (e.npcOff && e.name === name) { e.dead = true; e.deathT = 0.01; } });
    var d = O.data(name), where;
    if (d.type === 'str' && !q.strat) { q.strat = name; where = '擔任軍師'; }
    else if (q.field.length < 4) { q.field.push(name); where = '上場'; }
    else where = '在名冊待命（按 F 編組）';
    G.msg('★ ' + name + (how || ' 加入了我軍') + '！' + where, '#ffd890');
    S.sound && S.sound('levelup', G.me);
    O.applyBuff(true);
    G.save && G.save();
    return true;
  };

  // ================= 上場武將 = 召喚物 =================
  var minionKey = function (name) {
    var d = O.data(name), T = TYPE[d.type], key = 'off_' + name;
    var P = O.profile ? O.profile(name) : null, K = P ? P.K : null;          // 武將職業、等級、裝備（offprof.js）
    var ai = K ? K.ai : T.ai, caster = ai === 'caster';
    S.MINIONS[key] = { name: name, sprite: K ? K.sprite : T.sprite, pal: { a: d.col, b: K ? mix(K.col, '#e0d0a0', 0.3) : mix(d.col, '#e0d0a0', 0.55) }, ai: ai, elem: K ? K.elem : T.elem, fast: K ? K.fast : T.fast,
                       hp: (2 + d.t / 25) * (P ? P.hpMul : 1), dmg: (caster ? 0.6 + d.z / 60 : 0.7 + d.w / 45) * (P ? P.dmgMul : 1), scale: 1.12 };
    return key;
  };
  var revive = {}, lastAlive = {};          // 名字 → 歸隊時間；上次檢查時還活著的武將
  var spawnGen = function (name) {
    var me = G.me, key = minionKey(name), P = O.profile ? O.profile(name) : null, lv = Math.max(1, Math.round(((P ? P.lv : G.hero.lvl) || 1) / 4));
    var e = S.summon({ id: 'off', minion: key, hp: 1, dmg: 1, dur: 0 }, lv, me.x + rnd(-1, 1), me.y + rnd(-1, 1));
    e.general = name; e.tag = name; e.def *= (1 + O.data(name).t / 100) * (P ? P.defMul : 1); if (P) { e.offCls = P.cls; e.offLv = P.lv; }
    return e;
  };
  O.spawnGen = function (name) { return spawnGen(name); };
  O.syncField = function (dt) {
    var L = G.L, me = G.me, h = G.hero; if (!L || !me || me.dead || G.dead) return;
    var q = O.ensure(h), now = G.time || 0;
    var alive = {};
    L.ents.forEach(function (e) {
      if (!e.general || e.post) return;
      if (q.field.indexOf(e.general) < 0) { e.dead = true; e.deathT = 0.2; return; }   // 被換下場
      if (e.dead) return;
      if (alive[e.general]) { e.dead = true; e.gone = 1; return; }
      alive[e.general] = 1;
    });
    q.field.forEach(function (n) {
      if (alive[n]) return;
      if (lastAlive[n] && !L.town && !(revive[n] > now)) { revive[n] = now + 40; G.msg(n + ' 負傷撤退，40 秒後歸隊', '#c0a080'); }
      if (!L.town && revive[n] && revive[n] > now) return;
      revive[n] = 0; spawnGen(n); alive[n] = 1;
    });
    lastAlive = alive;
  };
  // 陣型位置（game.js 的 minionSlot 會先問這裡）
  O.slot = function (L, e, me, H) {
    if (e.post) return e.post;                       // 駐守的武將站在自己的崗位
    var q = O.ensure(G.hero), i = q.field.indexOf(e.general); if (i < 0) return null;
    var F = FORMS[q.form] || FORMS.yulin, s = F.slots[i % 4], dx = H.dx, dy = H.dy;
    var tries = [1, 0.6, 0.35];
    for (var k = 0; k < tries.length; k++) {
      var f = s[0] * tries[k], l = s[1] * tries[k];
      var sx = me.x + dx * f - dy * l, sy = me.y + dy * f + dx * l;
      if (!L.solid(sx, sy) && S.walkLine(L, me.x, me.y, sx, sy)) return { x: sx, y: sy };
    }
    return { x: me.x - dx * 0.6, y: me.y - dy * 0.6 };
  };
  // 陣型與軍師的加成（主角身上一個看不見的增益；武將吃傷害與移速）
  var sig = '';
  O.bonus = function () {
    var q = O.ensure(G.hero), F = FORMS[q.form] || FORMS.yulin, st = Object.assign({}, F.st);
    if (q.strat) { var z = O.data(q.strat).z; st.spellPct = (st.spellPct || 0) + Math.max(0, Math.round((z - 50) / 3)); st.mregen = (st.mregen || 0) + Math.round(z / 5); }
    return st;
  };
  O.applyBuff = function (force) {
    var me = G.me; if (!me) return;
    var st = O.bonus(), s = JSON.stringify(st), has = me.buffs.some(function (b) { return b.id === 'offForm'; });
    if (!force && has && s === sig) return;
    sig = s; S.addBuff(me, { id: 'offForm', stats: st, t: 1e9 });
    G.L && G.L.ents.forEach(function (e) { if (e.general && !e.dead) S.addBuff(e, { id: 'offForm', stats: { dmgPct: st.dmgPct || 0, frw: st.frw || 0 }, t: 1e9 }); });
    G.refresh && G.refresh();
  };

  // ================= 軍師放計策 =================
  var tacT = 6;
  var foes = function (L, x, y, r) { return L.ents.filter(function (e) { return e.kind === 'mon' && !e.dead && e.awake && Math.hypot(e.x - x, e.y - y) < r; }); };
  O.tactic = function (dt) {
    var L = G.L, me = G.me, q = O.ensure(G.hero); if (!q.strat || !L || L.town || !me || me.dead) return;
    tacT -= dt; if (tacT > 0) return;
    var near = foes(L, me.x, me.y, 9); if (!near.length) { tacT = 1; return; }
    var d = O.data(q.strat), z = d.z, k = d.tac, T = TACTICS[k];
    tacT = Math.max(12, 34 - z / 5);
    var hpBase = S.monHp(L.mlvl || 1) * S.DIFFS[L.diff || 0].hp;
    var dense = near.reduce(function (b, e) { var n = foes(L, e.x, e.y, 2.5).length; return n > b.n ? { n: n, e: e } : b; }, { n: 0, e: near[0] }).e;
    S.text(me, q.strat + '：' + T.name + '！', '#f0d890', true);
    if (k === 'fire') {
      S.fx({ kind: 'ring', x: dense.x, y: dense.y, r: 2.6, color: '#d07030', dur: 0.7, fill: 1 });
      foes(L, dense.x, dense.y, 2.8).forEach(function (e) { S.hit(me, e, { fire: hpBase * (0.6 + z / 100) }, { proc: 1 }); });
    } else if (k === 'thunder') {
      near.slice().sort(function () { return Math.random() - 0.5; }).slice(0, 5).forEach(function (e) {
        S.fx({ kind: 'ring', x: e.x, y: e.y, r: 0.9, color: '#a0b0e0', dur: 0.4, fill: 1 });
        S.hit(me, e, { light: hpBase * (0.5 + z / 120) }, { proc: 1 });
      });
    } else if (k === 'confuse') {
      S.fx({ kind: 'ring', x: dense.x, y: dense.y, r: 3.4, color: '#a090b0', dur: 0.6 });
      foes(L, dense.x, dense.y, 3.5).forEach(function (e) { S.addBuff(e, { kind: 'stun', t: 2 + z / 40 }); });
    } else if (k === 'heal') {
      var pct = 0.25 + z / 400;
      [me].concat(L.ents.filter(function (e) { return e.general && !e.dead; })).forEach(function (e) { e.hp = Math.min(e.maxHp, e.hp + e.maxHp * pct); S.fx({ kind: 'ring', x: e.x, y: e.y, r: 0.8, color: '#80b080', dur: 0.5 }); });
    } else {
      var v = 20 + Math.round(z / 4);
      S.addBuff(me, { id: 'offRally', name: '鼓舞', stats: { dmgPct: v }, t: 8, max: 8 });
      L.ents.forEach(function (e) { if (e.general && !e.dead) S.addBuff(e, { id: 'offRally', stats: { dmgPct: v }, t: 8 }); });
      S.fx({ kind: 'ring', x: me.x, y: me.y, r: 3, color: '#d0b060', dur: 0.6 });
      G.refresh && G.refresh();
    }
  };

  // ================= 城池換上人型兵與隨機事件 =================
  var dirName = function (dx, dy) {
    var a = Math.atan2(dy, dx) * 180 / Math.PI, n = ['東', '東南', '南', '西南', '西', '西北', '北', '東北'];
    return '城' + n[(Math.round(a / 45) + 8) % 8] + '方';
  };
  // 保險：任何地方要生出怪物（魔域關卡、事件、精英召喚…）都換成士兵或動物
  var spawnM0 = S.spawnMonster;
  S.spawnMonster = function (L, type, x, y, opts) {
    var d = opts && opts.def;
    if (d ? !(d.gen || PEOPLE[type] || ANIMALS[type]) : !O.allowed(type)) {
      var M = S.MONSTERS[type] || {}, beastLike = /^b_|wolf|bear|tiger|boar|snake|elephant|mammoth|ape|raptor|toad|spider|scorpion/.test(M.sprite || '');
      var owner = L && L.city && G.hero && G.hero.conq ? G.hero.conq.own[L.city] : 'neutral';
      type = beastLike ? pick(O.ANIMALS.slice(0, 6)) : O.soldier(owner === (G.hero && G.hero.conq && G.hero.conq.fac) ? 'neutral' : owner || 'neutral');
      if (opts) { opts = Object.assign({}, opts); delete opts.def; }
    }
    return spawnM0.call(this, L, type, x, y, opts);
  };
  var make0 = C.make;
  C.make = function (id, diff) {
    var L = make0(id, diff), q = C.ensure(G.hero), owner = q.own[id], mine = owner === q.fac;
    var foe = mine ? 'neutral' : owner, cx = L.center.x, cy = L.center.y - 2;
    var beasts = (L.theme && L.theme.mobs || []).filter(O.isAnimal);
    if (!beasts.length) beasts = ['wolf', 'boar', 'bear', 'snake'];
    var mobs = []; for (var i = 0; i < 8; i++) mobs.push(O.soldier(i < 5 ? foe : 'neutral'));
    if (beasts.length) mobs.push(pick(beasts));
    L.theme = Object.assign({}, L.theme, { mobs: mobs });
    L.spawns.forEach(function (s) {
      if (s.cityBoss) { s.type = 'g_' + owner; return; }
      if (Math.random() < 0.12) { s.type = pick(beasts); return; }                       // 少數野生動物
      var inner = Math.abs(s.x - cx) < 12 && Math.abs(s.y - cy) < 12;
      s.type = O.soldier(inner || Math.random() < 0.6 ? foe : 'neutral');
    });
    O.placeEvents(L);
    return L;
  };
  O.placeEvents = function (L) {
    var h = G.hero, q = O.ensure(h); L.offEvents = [];
    var pool = O.WANDER.filter(function (n) { return q.have.indexOf(n) < 0; });
    if (!pool.length || Math.random() > 0.6) return;
    var cx = L.center.x, cy = L.center.y, spots = [];
    for (var t = 0; t < 400 && !spots.length; t++) {
      var x = 4 + Math.floor(Math.random() * (L.w - 8)), y = 4 + Math.floor(Math.random() * (L.h - 8)), d = Math.hypot(x - cx, y - cy);
      if (d < 22 || d > 55 || L.solid(x + 0.5, y + 0.5) || !(L.reach && L.reach[y * L.w + x] >= 0)) continue;
      spots.push({ x: x + 0.5, y: y + 0.5 });
    }
    if (!spots.length) return;
    var visited = pool.filter(function (n) { return q.visits[n]; });
    var name = visited.length && Math.random() < 0.6 ? pick(visited) : pick(pool), dd = O.data(name);
    var kind = dd.type === 'str' ? 'hermit' : Math.random() < 0.5 ? 'duel' : 'raid';
    L.offEvents.push({ kind: kind, name: name, x: spots[0].x, y: spots[0].y, st: 0 });
    var where = dirName(spots[0].x - cx, spots[0].y - cy);
    L.offHint = kind === 'hermit' ? '傳聞：名士 ' + name + ' 隱居在' + where : kind === 'duel' ? '傳聞：在野武將 ' + name + ' 在' + where + '找人比武' : '急報：' + where + '的村子遭賊寇襲擊，' + name + ' 正在獨力抵抗';
  };
  var npc = function (L, ev) {
    var d = O.data(ev.name), T = TYPE[d.type];
    var e = new S.Ent({ kind: 'npc', side: 0, npcOff: 1, name: ev.name, tag: ev.name + (ev.kind === 'hermit' ? '（隱士）' : ''), x: ev.x, y: ev.y, sprite: T.sprite,
                        pal: { a: d.col, b: mix(d.col, '#e0d0a0', 0.55) }, hp: 1, maxHp: 1, speed: 0, lvl: 1, scale: 1.12, def: 0,
                        res: { fire: 0, cold: 0, light: 0, poison: 0, magic: 0, phys: 0 } });
    L.ents.push(e); return e;
  };
  O.runEvents = function () {
    var L = G.L, me = G.me, h = G.hero; if (!L || !L.offEvents || !me || me.dead) return;
    L.offEvents.forEach(function (ev) {
      if (ev.st === 9) return;
      var d = Math.hypot(me.x - ev.x, me.y - ev.y);
      if (ev.st === 0 && d < 20) {                 // 走近才出現
        ev.st = 1;
        var D0 = O.data(ev.name), T = TYPE[D0.type];
        if (ev.kind === 'duel') {
          ev.ent = S.spawnMonster(L, 's_neutral_spear', ev.x, ev.y, { mlvl: (L.mlvl || 1) + 2, def: { name: '在野・' + ev.name, sprite: T.sprite, pal: { a: D0.col, b: mix(D0.col, '#e0d0a0', 0.55) },
            hp: 5 + D0.w / 20, dmg: 0.9 + D0.w / 90, ai: T.ai === 'caster' ? 'caster' : T.ai, elem: T.elem, speed: 3.3, scale: 1.2, xp: 8 } });
          ev.ent.duel = ev.name; ev.ent.tag = ev.name;
        } else {
          ev.npc = npc(L, ev);
          if (ev.kind === 'raid') {
            ev.foes = [];
            for (var p = 0; p < 3; p++) {
              var a = p * 2.1 + rnd(0, 1), px = ev.x + Math.cos(a) * 4, py = ev.y + Math.sin(a) * 4;
              if (L.solid(px, py)) { px = ev.x + rnd(-2, 2); py = ev.y + rnd(-2, 2); }
              for (var j = 0; j < 4; j++) {
                var m = S.spawnMonster(L, O.soldier('neutral'), px + rnd(-1, 1), py + rnd(-1, 1), { elite: j === 0 && p === 0 ? 'champion' : null });
                if (L.solid(m.x, m.y)) { m.x = px; m.y = py; }
                m.awake = true; ev.foes.push(m);
              }
            }
          }
        }
      }
      if (ev.st !== 1) return;
      if (ev.kind === 'duel') {
        var e = ev.ent;
        if (!ev.said && d < 9) { ev.said = 1; S.text(e, '與我一戰！', '#f0c080', true); G.msg(ev.name + '：「久聞大名，敢與我比試武藝嗎？」', '#f0c080'); }
        if (e.dead || e.hp < e.maxHp * 0.15) {
          if (!e.dead) { e.dead = true; e.deathT = 0.3; }
          ev.st = 9; G.msg(ev.name + '：「佩服佩服，願追隨將軍！」', '#f0d890'); O.recruit(ev.name, ' 心服口服，加入了我軍');
        }
      } else if (ev.kind === 'raid') {
        if (ev.foes.every(function (m) { return m.dead; })) {
          ev.st = 9; if (ev.npc) { ev.npc.dead = true; ev.npc.deathT = 0.01; }
          G.msg(ev.name + '：「多謝相救！願效犬馬之勞。」', '#f0d890'); O.recruit(ev.name, ' 感念救命之恩，加入了我軍');
        }
      } else if (ev.kind === 'hermit') {
        if (d < 1.8 && !ev.asked && !document.getElementById('offdlg')) { ev.asked = 1; O.hermit(ev); }
        if (d > 3) ev.asked = 0;
      }
    });
  };
  // 訪賢：智力 97 以上的要拜訪三次（三顧）；其餘付禮金
  O.hermit = function (ev) {
    var h = G.hero, q = O.ensure(h), d = O.data(ev.name), cost = 100 + (G.L.mlvl || 1) * 30;
    var need3 = d.z >= 97, v = q.visits[ev.name] || 0;
    var body, btns;
    if (need3 && v < 2 && !ev.visited) {
      ev.visited = 1; q.visits[ev.name] = v + 1;
      body = v === 0 ? '書童：「先生雲遊去了，不知何時回來。」<br>（' + ev.name + ' 是當世奇才，看來要多拜訪幾次）' : '書童：「先生剛剛出門訪友，請改日再來。」<br>（已拜訪 ' + (v + 1) + ' 次）';
      btns = '<button data-x>告辭</button>';
      G.save && G.save();
    } else if (need3 && v < 2) { return; }
    else {
      body = need3 ? ev.name + '：「將軍三次來訪，誠意感人。願出山相助。」' : ev.name + '：「亂世之中，將軍有何志向？」<br>以 <b>' + cost + ' 金</b> 禮聘 ' + ev.name + '（' + TACTICS[d.tac].name + '・智 ' + d.z + '）？';
      btns = need3 ? '<button data-ok="0">請先生出山</button>' : '<button data-ok="' + cost + '">禮聘（' + cost + ' 金）</button><button data-x>告辭</button>';
    }
    var el = document.createElement('div'); el.id = 'offdlg';
    el.innerHTML = '<div class="offdlg"><h4>訪賢・' + ev.name + '</h4><p>' + body + '</p><div class="btns">' + btns + '</div></div>';
    document.body.appendChild(el);
    el.addEventListener('click', function (e2) {
      var b = e2.target.closest('button'); if (!b) return;
      if (b.dataset.ok != null) {
        var c = +b.dataset.ok;
        if (h.gold < c) { G.msg('金錢不足（需要 ' + c + ' 金）', '#e0a080'); return; }
        h.gold -= c; ev.st = 9; if (ev.npc) { ev.npc.dead = true; ev.npc.deathT = 0.01; }
        O.recruit(ev.name, ' 出山加入了我軍');
      }
      el.remove();
    });
  };

  // 攻下城池：守將有機會投降
  var capture0 = C.capture;
  C.capture = function (id) {
    var q = C.ensure(G.hero), prev = q.own[id], gname = prev !== q.fac ? C.general(prev, id) : null;
    capture0(id);
    if (gname && gname !== C.facOf(prev).lord && gname !== '無名校尉' && !O.has(gname) && Math.random() < 0.5) O.recruit(gname, ' 投降了，加入我軍');
    else if (gname && gname !== C.facOf(prev).lord) G.msg(gname + ' 拒絕投降，逃走了', '#c0a080');
  };
  // 隱士與村民不會被打到
  var hit0 = S.hit;
  S.hit = function (src, t) { if (t && t.npcOff) return 0; return hit0.apply(this, arguments); };

  // ================= 每幀 =================
  var upd0 = G.update, bt = 0;
  G.update = function (dt) {
    upd0(dt);
    if (!G.L || !G.hero || !G.me) return;
    O.ensure(G.hero);
    bt -= dt; if (bt <= 0) { bt = 0.5; O.syncField(dt); O.applyBuff(false); }
    O.tactic(dt);
    O.runEvents();
  };
  var go0 = C.go;
  C.go = function (id, from, fresh) {
    var r = go0.apply(this, arguments);
    if (G.L && G.L.offHint) G.msg(G.L.offHint, '#e0d0a0');
    return r;
  };

  // ================= 武將・陣型面板（F） =================
  var card = function (n, role) {
    var d = O.data(n);
    return '<div class="ocard"><b>' + n + '</b><small>' + (O.profRec && O.has(n) ? O.CK[O.profRec(n).cls].name + '・' + O.profRec(n).lv + ' 級' : TYPE[d.type].name) + (role ? '・' + role : '') + '</small><span>武 ' + d.w + '　統 ' + d.t + '　智 ' + d.z + (O.vit ? '　體 ' + O.vit(n) : '') + '</span></div>';
  };
  O.html = function () {
    var h = G.hero, q = O.ensure(h), z = O.stratZ();
    var party = '<div class="oparty"><div class="oslot strat"><i>軍師</i>' + (q.strat ? card(q.strat, TACTICS[O.data(q.strat).tac].name) : '<div class="ocard empty">（空）</div>') + '</div>' +
      '<div class="oslot"><i>上場</i><div class="ocard me"><b>' + h.name + '</b><small>主角</small><span>' + h.lvl + ' 級</span></div>';
    for (var i = 0; i < 4; i++) party += q.field[i] ? card(q.field[i]) : '<div class="ocard empty">（空）</div>';
    party += '</div></div>';
    var forms = Object.keys(FORMS).map(function (k) {
      var F = FORMS[k], ok = z >= F.need, eff = Object.keys(F.st).map(function (s) { return (S.STAT_NAMES[s] || s).replace(' %', '') + (F.st[s] > 0 ? ' +' : ' ') + F.st[s] + (/Pct|ias|crit|frw|dodge|resAll/.test(s) ? '%' : ''); }).join('、');
      return '<button class="oform' + (q.form === k ? ' on' : '') + '" data-form="' + k + '"' + (ok ? '' : ' disabled') + ' title="' + F.desc + '"><b>' + F.name + '</b><small>' + (ok ? eff : '需要軍師智力 ' + F.need) + '</small></button>';
    }).join('');
    var rows = O.sortList(q.have).map(function (n) {
      var d = O.data(n), on = q.field.indexOf(n) >= 0, st = q.strat === n, post = (q.post || {})[n], here = G.L && G.L.city && C.ensure(G.hero).own[G.L.city] === C.ensure(G.hero).fac ? G.L.city : null;
      var SS = S.State, ly = SS ? SS.loy(n) : null, vt = S.Siege && S.Siege.vet ? S.Siege.vet(n) : 0;
      return '<tr><td><b>' + n + '</b>' + (vt ? '<small class="vet" title="守城老將：守城上陣時 +' + vt + ' 級">★' + vt + '</small>' : '') + '</td>' + (SS ? '<td class="loy' + (ly < 40 ? ' low' : '') + '">' + ly + '</td>' : '') + (O.profCells ? O.profCells(n) : '<td>' + TYPE[d.type].name + '</td>') + '<td>' + d.w + '</td><td>' + d.t + '</td><td>' + d.z + '</td><td>' + TACTICS[d.tac].name + '</td><td>' + (st ? '軍師' : on ? '上場' : post ? '駐守' + C.cityName(post) : '待命') + '</td><td>' +
        (on ? '<button data-bench="' + n + '">下場</button>' : '<button data-field="' + n + '"' + (q.field.length >= 4 ? ' disabled' : '') + '>上場</button>') +
        (st ? '<button data-unstrat="1">卸任</button>' : '<button data-strat="' + n + '">任軍師</button>') +
        (post ? '<button data-unpost="' + n + '">召回</button>' : here ? '<button data-post="' + n + '" title="留在' + C.cityName(here) + '守城">駐守此城</button>' : '') +
        (SS && ly < 100 ? '<button data-gift="' + n + '" title="花 ' + SS.giftCost() + ' 金，忠誠 +12">賞賜</button>' : '') + '</td></tr>';
    }).join('');
    return '<div class="offbox"><h3>武將・陣型<button class="x" data-ox="1">✕</button></h3>' + party +
      '<h4>陣型 <small>（軍師智力 ' + z + '）</small></h4><div class="oforms">' + forms + '</div>' +
      '<h4>武將名冊 <small>' + q.have.length + ' 人</small></h4>' + O.toolsHtml(q) + '<table class="olist"><tr><th>名</th>' + (S.State ? '<th title="忠誠：太低會被挖角出走">忠</th>' : '') + (O.profCells ? '<th>職業</th><th>等級</th><th>裝備</th>' : '<th>兵種</th>') + '<th>武</th><th>統</th><th>智</th><th>計策</th><th>狀態</th><th></th></tr><tbody id="orows">' + rows + '</tbody></table>' + (S.State ? S.State.bondHtml() : '') + (S.Talk ? S.Talk.panelHtml() : '') +
      '<p class="hint">隊伍最多六人：軍師一人（不上場，每隔一段時間自動放計策，智力越高能用的陣型越多）＋上場五人（主角與武將四人）。武將的強度看武力（傷害）、統率（生命與防禦），也隨主角等級成長；倒下 40 秒後歸隊。忠誠：上場、駐守、守城有功會上升，閒置在名冊會下降，太低會被其他諸侯挖角。在城裡遇到隨機事件（比武、賊寇襲村、訪賢），或攻下城池時守將投降，都能招到新武將。</p></div>';
  };
  // ---- 名冊：搜尋與排序 ----
  O.view = O.view || { q: '', sort: 'default', desc: true };
  var SORTS = [['default', '預設（加入順序）'], ['lv', '等級'], ['w', '武力'], ['t', '統率'], ['z', '智力'], ['sum', '武＋統＋智'], ['loy', '忠誠'], ['cls', '職業'], ['role', '上場／軍師／駐守']];
  O.sortList = function (list) {
    var V = O.view, q = O.ensure(G.hero), key = String(V.q || '').trim();
    var out = list.filter(function (n) {
      if (!key) return true;
      var p = O.profRec && O.has(n) ? O.profRec(n) : null, cls = p ? O.CK[p.cls].name : '', post = (q.post || {})[n];
      return (n + ' ' + cls + ' ' + (post ? C.cityName(post) + ' 駐守' : '') + (q.field.indexOf(n) >= 0 ? ' 上場' : '') + (q.strat === n ? ' 軍師' : '')).indexOf(key) >= 0;
    });
    if (V.sort === 'default') return V.desc ? out : out.slice().reverse();
    var val = function (n) {
      var d = O.data(n), p = O.profRec && O.has(n) ? O.profRec(n) : null;
      switch (V.sort) {
        case 'lv': return p ? p.lv : 0;
        case 'w': return d.w; case 't': return d.t; case 'z': return d.z; case 'sum': return d.w + d.t + d.z;
        case 'loy': return S.State ? S.State.loy(n) : 0;
        case 'cls': return p ? -Object.keys(O.CK).indexOf(p.cls) : 0;
        case 'role': return q.strat === n ? 3 : q.field.indexOf(n) >= 0 ? 2 : (q.post || {})[n] ? 1 : 0;
      }
      return 0;
    };
    return out.map(function (n, i) { return [n, val(n), i]; }).sort(function (a, b) { return (V.desc ? b[1] - a[1] : a[1] - b[1]) || a[2] - b[2]; }).map(function (x) { return x[0]; });
  };
  O.toolsHtml = function (q) {
    var V = O.view, SS = S.State, need = SS ? q.have.filter(function (n) { return SS.loy(n) < 100; }).length : 0;
    return '<div class="otools"><input type="search" id="oq" placeholder="搜尋名字、職業、城名…" value="' + String(V.q || '').replace(/"/g, '&quot;') + '">' +
      '<select id="osort">' + SORTS.map(function (o) { return '<option value="' + o[0] + '"' + (V.sort === o[0] ? ' selected' : '') + '>排序：' + o[1] + '</option>'; }).join('') + '</select>' +
      '<button data-odesc="1" title="切換由高到低／由低到高">' + (V.desc ? '高→低' : '低→高') + '</button>' +
      (SS ? '<button data-giftall="1"' + (need ? '' : ' disabled') + ' title="每人 ' + SS.giftCost() + ' 金，忠誠 +12">全體賞賜（' + need + ' 人，' + need * SS.giftCost() + ' 金）</button>' : '') + '</div>';
  };
  function refreshRows() {
    var el = document.getElementById('offpanel'); if (!el) return;
    var tmp = document.createElement('div'); tmp.innerHTML = O.html();
    var nb = tmp.querySelector('#orows'), ob = el.querySelector('#orows'); if (nb && ob) ob.innerHTML = nb.innerHTML;
  }
  O.toggle = function (force) {
    var el = document.getElementById('offpanel');
    if (el && !force) { el.remove(); return; }
    if (el) el.remove();
    el = document.createElement('div'); el.id = 'offpanel'; el.innerHTML = O.html(); document.body.appendChild(el);
    el.addEventListener('input', function (ev) { if (ev.target.id === 'oq') { O.view.q = ev.target.value; refreshRows(); } });
    el.addEventListener('change', function (ev) { if (ev.target.id === 'osort') { O.view.sort = ev.target.value; O.view.desc = ev.target.value !== 'default'; O.toggle(true); } });
    el.addEventListener('keydown', function (ev) { if (ev.target.id === 'oq') ev.stopPropagation(); }, true);
    el.addEventListener('click', function (ev) {
      var t = ev.target.closest('button'), q = O.ensure(G.hero); if (!t) { if (ev.target === el) el.remove(); return; }
      if (t.dataset.ox) { el.remove(); return; }
      var ds = t.dataset;
      if (ds.gift && S.State) { S.State.reward(ds.gift); O.toggle(true); return; }
      if (ds.giftall && S.State) { S.State.rewardAll(); O.toggle(true); return; }
      if (ds.odesc) { O.view.desc = !O.view.desc; O.toggle(true); return; }
      if (ds.gear && O.gearUp) { O.gearUp(ds.gear); O.toggle(true); return; }
      if (ds.odet && O.openDetail) { O.openDetail(ds.odet); return; }
      if (ds.form && O.canForm(ds.form)) q.form = ds.form;
      q.post = q.post || {};
      ['field', 'strat', 'unpost'].forEach(function (k) { if (ds[k]) delete q.post[ds[k]]; });
      if (ds.post && G.L && G.L.city) { q.post[ds.post] = G.L.city; q.field = q.field.filter(function (n) { return n !== ds.post; }); if (q.strat === ds.post) q.strat = null; if (S.Garrison) S.Garrison.guards(G.L, true); }
      if (ds.unpost && S.Garrison) S.Garrison.guards(G.L, true);
      if (ds.field && q.field.length < 4 && q.field.indexOf(ds.field) < 0) { if (q.strat === ds.field) q.strat = null; q.field.push(ds.field); revive[ds.field] = 0; }
      if (ds.bench) q.field = q.field.filter(function (n) { return n !== ds.bench; });
      if (ds.strat) { q.field = q.field.filter(function (n) { return n !== ds.strat; }); q.strat = ds.strat; }
      if (ds.unstrat) q.strat = null;
      if (!O.canForm(q.form)) q.form = 'yulin';
      O.syncField(0); O.applyBuff(true); G.save && G.save();
      O.toggle(true);
    });
  };
  window.addEventListener('keydown', function (ev) {
    if (!G.hero || /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) return;
    var gm = document.getElementById('game'); if (gm && gm.hidden) return;
    if (ev.key === 'f' || ev.key === 'F') O.toggle();
    else if (ev.key === 'Escape') { ['offpanel', 'offdlg'].forEach(function (k) { var el = document.getElementById(k); if (el) el.remove(); }); }
  });
  document.addEventListener('click', function (ev) { if (ev.target.closest && ev.target.closest('#btn-off')) O.toggle(); });
})(window.Sango);
