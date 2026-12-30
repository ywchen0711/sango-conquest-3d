// 名將對決：玩家與電腦輪流從兩百位三國名將（魏、蜀、吳、群各五十位）中挑五位，五戰三勝。
// 每一戰換一種地形；戰前可換陣型、排位置、每位武將從四招中帶兩招。招式之間有連攜（暈眩、灼燒、破甲……），隊伍有羈絆。
(function () {
  'use strict';
  var S = window.Sango, Du = S.Duel = {};
  function $(id) { return document.getElementById(id); }
  var SND = { pick: 'click', die: 'boom', skill: 'magic', hit: 'hit' };
  function sfx(n) { if (!Du.fast && S.Sound && S.Sound.play) try { S.Sound.play(SND[n] || n, n === 'hit' ? .35 : .7); } catch (e) { /* 沒聲音也沒關係 */ } }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[(Math.random() * a.length) | 0]; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // ════════════════ 招式 ════════════════
  // kind：strike 單體重擊、sweep 身邊範圍、roar 震懾範圍、charge 突進敵陣後排、pierce 直線貫穿、volley 箭雨範圍、
  //       fire 火計（灼燒）、thunder 落雷（隨機數人）、snipe 狙擊遠處、berserk 自身強化、rally 全軍攻擊、guard 全軍防禦、
  //       heal 治療、selfheal 自療、taunt 嘲諷、confuse 混亂、slowall 全體緩速、wind 東風
  // st：用哪項能力算傷害（str 武力 / int 智力）；fx：附加狀態；vs：對某狀態的目標傷害加倍；t：地形加成
  var MV = {};
  function mv(id, o) { o.id = id; MV[id] = o; }
  // 呂布
  mv('wushuang', { name: '無雙亂舞', kind: 'sweep', cd: 12, pow: 2.2, r: 2.4, st: 'str', desc: '身邊所有敵人受重創' });
  mv('fangtian', { name: '方天畫戟', kind: 'strike', cd: 8, pow: 3.3, st: 'str', fx: { weak: 5 }, desc: '單體重擊並「破甲」5 秒' });
  mv('yuanmen', { name: '轅門射戟', kind: 'snipe', cd: 12, pow: 2.6, st: 'str', vs: { stun: 1.6 }, desc: '射擊遠處的敵人；對「暈眩」×1.6' });
  mv('renzhong', { name: '人中呂布', kind: 'berserk', cd: 18, buff: { atk: 1.4, spd: 1.3 }, dur: 7, desc: '7 秒內攻擊 +40%、速度 +30%' });
  // 關羽
  mv('qinglong', { name: '青龍斬', kind: 'strike', cd: 8, pow: 3.4, st: 'str', vs: { weak: 1.5 }, desc: '單體重擊；對「破甲」×1.5' });
  mv('tuodao', { name: '拖刀計', kind: 'strike', cd: 10, pow: 2.5, st: 'str', fx: { stun: 1.6 }, desc: '詐敗回身一刀，「暈眩」1.6 秒' });
  mv('weizhen', { name: '威震華夏', kind: 'roar', cd: 13, r: 3.2, fx: { weak: 6 }, desc: '周圍敵人「破甲」6 秒' });
  mv('guagu', { name: '刮骨療毒', kind: 'selfheal', cd: 16, pow: .32, desc: '回復 32% 兵力，解除灼燒' });
  // 張飛
  mv('changban', { name: '長坂怒吼', kind: 'roar', cd: 13, r: 3.2, fx: { stun: 1.5 }, desc: '一聲大吼，周圍敵人「暈眩」1.5 秒' });
  mv('shemao', { name: '丈八蛇矛', kind: 'pierce', cd: 9, pow: 2.5, st: 'str', len: 5, desc: '直線貫穿 5 格的敵人' });
  mv('yanren', { name: '燕人猛擊', kind: 'strike', cd: 8, pow: 3, st: 'str', vs: { stun: 1.7 }, desc: '單體重擊；對「暈眩」×1.7' });
  mv('zuinu', { name: '醉怒', kind: 'berserk', cd: 16, buff: { atk: 1.45, def: .8 }, dur: 7, desc: '攻擊 +45%，但防禦 −20%' });
  // 趙雲
  mv('qijin', { name: '七進七出', kind: 'charge', cd: 11, pow: 2.5, st: 'str', fx: { stun: .8 }, guard: 2.5, desc: '突進敵陣後排，2.5 秒內不受控制' });
  mv('longdan', { name: '龍膽', kind: 'guard', cd: 15, buff: { def: 1.3 }, dur: 6, shield: .12, desc: '全軍防禦 +30% 並獲得護盾' });
  mv('bainiao', { name: '百鳥朝鳳', kind: 'sweep', cd: 10, pow: 2.1, r: 2.2, st: 'str', vs: { slow: 1.5 }, desc: '槍舞周身；對「緩速」×1.5' });
  mv('yishen', { name: '一身是膽', kind: 'berserk', cd: 16, buff: { spd: 1.4, atk: 1.2 }, dur: 8, desc: '速度 +40%、攻擊 +20%' });
  // 馬超
  mv('xiliang', { name: '西涼鐵騎', kind: 'charge', cd: 11, pow: 2.9, st: 'str', fx: { stun: 1 }, t: { plain: 1.3 }, desc: '突進敵陣後排並「暈眩」；平原 ×1.3' });
  mv('jinma', { name: '錦馬超', kind: 'strike', cd: 8, pow: 3.2, st: 'str', vs: { weak: 1.5 }, desc: '單體重擊；對「破甲」×1.5' });
  mv('shenwei', { name: '神威', kind: 'roar', cd: 13, r: 3, fx: { weak: 5, slow: 3 }, desc: '周圍敵人「破甲」並「緩速」' });
  mv('tuzhen', { name: '突陣', kind: 'pierce', cd: 9, pow: 2.3, st: 'str', len: 6, fx: { slow: 3 }, desc: '直線貫穿並「緩速」' });
  // 黃忠
  mv('baibu', { name: '百步穿楊', kind: 'snipe', cd: 10, pow: 3.3, st: 'str', vs: { stun: 1.9 }, desc: '狙擊；對「暈眩」×1.9' });
  mv('lianzhu', { name: '連珠箭', kind: 'volley', cd: 10, pow: 1.5, r: 2.2, st: 'str', desc: '箭雨覆蓋一片敵人' });
  mv('baodao', { name: '寶刀未老', kind: 'berserk', cd: 16, buff: { atk: 1.35, spd: 1.2 }, dur: 8, desc: '攻擊 +35%、速度 +20%' });
  mv('huoshi', { name: '火矢', kind: 'volley', cd: 11, pow: 1.1, r: 2, st: 'str', fx: { burn: 5 }, tag: 'fire', t: { forest: 1.4 }, desc: '火箭雨，「灼燒」5 秒；森林 ×1.4' });
  // 典韋
  mv('shuangji', { name: '雙戟', kind: 'sweep', cd: 9, pow: 2, r: 2, st: 'str', desc: '雙戟橫掃身邊敵人' });
  mv('elai', { name: '古之惡來', kind: 'taunt', cd: 14, r: 4, buff: { def: 1.5 }, dur: 6, desc: '嘲諷周圍敵人 6 秒，防禦 +50%' });
  mv('sheshen', { name: '捨身護主', kind: 'guard', cd: 15, buff: { def: 1.2 }, dur: 6, shield: .16, desc: '全軍獲得大護盾' });
  mv('kuangji', { name: '狂戟', kind: 'strike', cd: 8, pow: 2.8, st: 'str', vs: { burn: 1.5 }, desc: '單體重擊；對「灼燒」×1.5' });
  // 許褚
  mv('luoyi', { name: '裸衣', kind: 'berserk', cd: 16, buff: { atk: 1.55, def: .7 }, dur: 7, desc: '攻擊 +55%，防禦 −30%' });
  mv('huchi', { name: '虎痴', kind: 'strike', cd: 9, pow: 2.8, st: 'str', fx: { stun: 1.3 }, desc: '單體重擊並「暈眩」1.3 秒' });
  mv('libashan', { name: '力拔山', kind: 'sweep', cd: 11, pow: 2.1, r: 2.3, st: 'str', knock: 1.4, desc: '橫掃並擊退身邊敵人' });
  mv('huwei', { name: '虎衛', kind: 'guard', cd: 15, buff: { def: 1.35 }, dur: 6, desc: '全軍防禦 +35%' });
  // 張遼
  mv('xiaoyao', { name: '威震逍遙津', kind: 'roar', cd: 14, r: 3.6, fx: { stun: 1.6 }, desc: '大範圍「暈眩」1.6 秒' });
  mv('babai', { name: '八百突擊', kind: 'charge', cd: 11, pow: 2.7, st: 'str', fx: { weak: 4 }, desc: '突進敵陣後排並「破甲」' });
  mv('liaolai', { name: '遼來遼來', kind: 'slowall', cd: 16, fx: { slow: 4, weak: 3 }, desc: '敵軍全體「緩速」並「破甲」' });
  mv('tuxi', { name: '突襲', kind: 'pierce', cd: 9, pow: 2.4, st: 'str', len: 5, vs: { stun: 1.5 }, desc: '直線貫穿；對「暈眩」×1.5' });
  // 夏侯惇
  mv('bashi', { name: '拔矢啖睛', kind: 'selfheal', cd: 15, pow: .3, buff: { atk: 1.3 }, dur: 6, desc: '回復 30% 兵力，攻擊 +30%' });
  mv('ganglie', { name: '剛烈', kind: 'berserk', cd: 14, buff: { thorns: .5, def: 1.25 }, dur: 7, desc: '7 秒內受到攻擊反彈 40%' });
  mv('duyan', { name: '獨眼猛擊', kind: 'strike', cd: 8, pow: 3.1, st: 'str', desc: '單體重擊' });
  mv('weiwu', { name: '魏武之盾', kind: 'guard', cd: 15, buff: { def: 1.3 }, dur: 7, desc: '全軍防禦 +30%' });
  // 甘寧
  mv('baiqi', { name: '百騎劫營', kind: 'charge', cd: 11, pow: 2.5, st: 'str', fx: { burn: 4 }, tag: 'fire', desc: '突進敵陣後排並放火「灼燒」' });
  mv('jinfan', { name: '錦帆', kind: 'berserk', cd: 15, buff: { spd: 1.45, atk: 1.15 }, dur: 8, t: { river: 1.5 }, desc: '速度 +45%；江河更強' });
  mv('lingdang', { name: '鈴鐺破陣', kind: 'sweep', cd: 9, pow: 2.5, r: 2.3, st: 'str', vs: { burn: 1.4 }, desc: '橫掃；對「灼燒」×1.4' });
  mv('jiangshang', { name: '江上奇襲', kind: 'strike', cd: 7, pow: 3.2, st: 'str', t: { river: 1.6 }, desc: '單體重擊；江河 ×1.6' });
  // 太史慈
  mv('shenting', { name: '神亭酣戰', kind: 'strike', cd: 8, pow: 3, st: 'str', vs: { slow: 1.5 }, desc: '單體重擊；對「緩速」×1.5' });
  mv('liannu', { name: '連弩', kind: 'volley', cd: 9, pow: 1.5, r: 2, st: 'str', fx: { slow: 3 }, desc: '箭雨並「緩速」' });
  mv('xinyi', { name: '信義', kind: 'rally', cd: 15, buff: { atk: 1.22 }, dur: 7, desc: '全軍攻擊 +22%' });
  mv('zhengxian', { name: '爭先', kind: 'snipe', cd: 11, pow: 2.8, st: 'str', vs: { weak: 1.5 }, desc: '狙擊；對「破甲」×1.5' });
  // 孫策
  mv('xiaobawang', { name: '小霸王', kind: 'berserk', cd: 15, buff: { atk: 1.35, spd: 1.25 }, dur: 8, desc: '攻擊 +35%、速度 +25%' });
  mv('bawang', { name: '霸王槍', kind: 'pierce', cd: 9, pow: 2.7, st: 'str', len: 5, vs: { weak: 1.4 }, desc: '直線貫穿；對「破甲」×1.4' });
  mv('jiangdong', { name: '江東之虎', kind: 'rally', cd: 15, buff: { atk: 1.2, spd: 1.15 }, dur: 7, desc: '全軍攻擊 +20%、速度 +15%' });
  mv('jiang', { name: '激昂', kind: 'sweep', cd: 10, pow: 2.3, r: 2.2, st: 'str', vs: { stun: 1.5 }, desc: '橫掃；對「暈眩」×1.5' });
  // 周瑜
  mv('chibi', { name: '火燒赤壁', kind: 'fire', cd: 12, pow: 2.2, r: 2.7, st: 'int', fx: { burn: 6 }, tag: 'fire', t: { river: 1.3, forest: 1.3 }, desc: '大火計，「灼燒」6 秒；江河、森林 ×1.3' });
  mv('lianhuan', { name: '鐵鎖連環', kind: 'slowall', cd: 15, fx: { slow: 5, weak: 4 }, desc: '敵軍全體「緩速」5 秒、「破甲」4 秒' });
  mv('kurou', { name: '苦肉計', kind: 'rally', cd: 14, buff: { atk: 1.25 }, dur: 7, desc: '全軍攻擊 +25%' });
  mv('quwu', { name: '曲有誤', kind: 'confuse', cd: 14, r: 2.6, dur: 3, desc: '一曲琴音，範圍內敵人「混亂」3 秒' });
  // 諸葛亮
  mv('dongfeng', { name: '借東風', kind: 'wind', cd: 18, dur: 9, desc: '9 秒內我軍招式冷卻加快、「灼燒」傷害 ×2' });
  mv('bazhen', { name: '八陣圖', kind: 'guard', cd: 15, buff: { def: 1.35 }, dur: 7, shield: .1, desc: '全軍防禦 +35% 並獲得護盾' });
  mv('kongcheng', { name: '空城計', kind: 'slowall', cd: 22, fx: { stun: 1.1, slow: 3 }, desc: '敵軍全體「暈眩」1.2 秒' });
  mv('huoji', { name: '火計', kind: 'fire', cd: 12, pow: 2.1, r: 2.4, st: 'int', fx: { burn: 5 }, tag: 'fire', t: { forest: 1.4 }, desc: '火計，「灼燒」5 秒；森林 ×1.4' });
  // 司馬懿
  mv('yingshi', { name: '鷹視狼顧', kind: 'slowall', cd: 15, fx: { weak: 6 }, desc: '敵軍全體「破甲」6 秒' });
  mv('tianlei', { name: '天雷', kind: 'thunder', cd: 12, pow: 2.4, n: 3, st: 'int', fx: { stun: 1 }, desc: '落雷擊中三名敵人並「暈眩」' });
  mv('yinren', { name: '隱忍', kind: 'heal', cd: 14, pow: .2, desc: '我軍兵力最低的三人回復 20%' });
  mv('qimou', { name: '奇謀', kind: 'confuse', cd: 14, r: 2.6, dur: 3, desc: '範圍內敵人「混亂」3 秒' });

  // ════════════════ 擴充：再加 48 位名將，湊滿魏、蜀、吳、群各 16 位（每人四招，說明文字自動產生）════════════════
  var STN2 = { stun: '暈眩', weak: '破甲', burn: '灼燒', slow: '緩速', low: '殘血（35% 以下）' };
  var TN = { plain: '平原', hill: '山地', forest: '森林', river: '江河', snow: '雪原', city: '城池' };
  function pct(v) { return (v >= 1 ? '+' : '−') + Math.round(Math.abs(v - 1) * 100) + '%'; }
  function descOf(x) {
    var BN = { atk: '攻擊', def: '防禦', spd: '速度' }, bs = [], fx = [];
    for (var b in (x.buff || {})) bs.push(b === 'thorns' ? '受到攻擊反彈 ' + Math.round(x.buff[b] * 100) + '%' : BN[b] + ' ' + pct(x.buff[b]));
    for (var f in (x.fx || {})) fx.push('「' + STN2[f] + '」' + x.fx[f] + ' 秒');
    var d = {
      strike: '單體重擊', sweep: '橫掃身邊敵人', roar: '震懾周圍敵人', charge: '突進敵陣後排', pierce: '直線貫穿 ' + (x.len || 5) + ' 格的敵人',
      volley: '箭雨覆蓋一片敵人', fire: x.tag === 'fire' ? '火計燒一片敵人' : '毒計籠罩一片敵人', thunder: '落雷擊中 ' + (x.n || 3) + ' 名敵人', snipe: '狙擊遠處的敵人',
      berserk: x.dur + ' 秒內自身', rally: '全軍 ' + x.dur + ' 秒內', guard: '全軍 ' + x.dur + ' 秒內', heal: '我軍兵力最低的三人回復 ' + Math.round((x.pow || 0) * 100) + '%',
      selfheal: '回復 ' + Math.round((x.pow || 0) * 100) + '% 兵力', taunt: '嘲諷周圍敵人 ' + x.dur + ' 秒', confuse: '範圍內敵人「混亂」' + x.dur + ' 秒', slowall: '敵軍全體',
    }[x.kind];
    if (bs.length) d += (/秒內/.test(d) ? '' : '，' + (x.dur ? x.dur + ' 秒內' : '')) + bs.join('、');
    if (x.shield) d += '，並獲得護盾';
    if (fx.length) d += (x.kind === 'slowall' ? '' : '，並') + fx.join('、');
    if (x.drain) d += '，吸取傷害的 ' + Math.round(x.drain * 100) + '% 回復兵力';
    for (var v in (x.vs || {})) d += '；對' + (v === 'low' ? STN2[v] : '「' + STN2[v] + '」') + ' ×' + x.vs[v];
    for (var t in (x.t || {})) d += '；' + TN[t] + ' ×' + x.t[t];
    return d;
  }
  // [id, 名, 字, 兵種, 武, 統, 智, 速, 顏色, 陣營, 圖, [[招名, 種類, 冷卻, 參數], ×4]]
  var NG = [
    // ─── 魏 ───
    ['caocao', '曹操', '孟德', 'gen', 86, 98, 94, 82, '#3a3a5a', 'wei', 'general', [['挾天子令諸侯', 'rally', 15, { buff: { atk: 1.2, def: 1.1 }, dur: 7 }], ['奸雄', 'selfheal', 15, { pow: .26, buff: { atk: 1.2 }, dur: 5 }], ['倚天劍', 'strike', 8, { pow: 2.8, vs: { low: 1.7 } }], ['魏武揮鞭', 'slowall', 16, { fx: { weak: 4, slow: 3 } }]]],
    ['xiahouyuan', '夏侯淵', '妙才', 'bow', 91, 86, 60, 92, '#4a5a7a', 'wei', 'horsearcher', [['神速', 'berserk', 14, { buff: { spd: 1.45, atk: 1.15 }, dur: 7 }], ['疾風箭雨', 'volley', 9, { pow: 1.5, r: 2.1 }], ['定軍突襲', 'snipe', 11, { pow: 2.8, vs: { slow: 1.6 } }], ['貫日箭', 'pierce', 9, { pow: 2.3, len: 7, fx: { slow: 3 } }]]],
    ['xuhuang', '徐晃', '公明', 'gen', 91, 88, 62, 72, '#5a5a3a', 'wei', 'halberd', [['大斧開山', 'strike', 8, { pow: 3.1, fx: { weak: 4 } }], ['長驅直入', 'charge', 11, { pow: 2.5, fx: { weak: 4 } }], ['斷糧', 'slowall', 16, { fx: { slow: 4 } }], ['周亞夫之風', 'guard', 15, { buff: { def: 1.3 }, dur: 6 }]]],
    ['zhanghe', '張郃', '儁乂', 'cav', 91, 90, 70, 88, '#4a4a6a', 'wei', 'cavalry', [['巧變', 'berserk', 14, { buff: { spd: 1.4, atk: 1.2 }, dur: 7 }], ['槍出如龍', 'pierce', 9, { pow: 2.5, len: 5, vs: { slow: 1.5 } }], ['繞後', 'charge', 11, { pow: 2.6, fx: { stun: .9 } }], ['破陣旋槍', 'sweep', 10, { pow: 2.1, r: 2.2, fx: { slow: 3 } }]]],
    ['yujin', '于禁', '文則', 'gen', 86, 92, 68, 66, '#4a5048', 'wei', 'spear', [['毅重', 'guard', 14, { buff: { def: 1.35 }, dur: 7 }], ['軍令如山', 'rally', 15, { buff: { atk: 1.18, def: 1.1 }, dur: 7 }], ['長槍陣', 'pierce', 9, { pow: 2.4, len: 4, fx: { slow: 3 } }], ['嚴整', 'taunt', 14, { r: 3.5, buff: { def: 1.45 }, dur: 5 }]]],
    ['yuejin', '樂進', '文謙', 'gen', 89, 84, 50, 80, '#5a4a3a', 'wei', 'spear', [['先登', 'charge', 11, { pow: 2.6, fx: { stun: .8 } }], ['驍果', 'berserk', 14, { buff: { atk: 1.35 }, dur: 7 }], ['奮擊', 'strike', 8, { pow: 2.9, vs: { stun: 1.5 } }], ['陷陣', 'sweep', 10, { pow: 2.1, r: 2 }]]],
    ['caoren', '曹仁', '子孝', 'gen', 88, 92, 62, 64, '#4a4a58', 'wei', 'shield', [['鐵壁', 'guard', 15, { buff: { def: 1.35 }, dur: 7, shield: .1 }], ['八門金鎖', 'slowall', 16, { fx: { slow: 4, weak: 3 } }], ['據守', 'berserk', 14, { buff: { def: 1.45, thorns: .3 }, dur: 7 }], ['盾擊', 'strike', 8, { pow: 2.5, fx: { stun: 1.3 } }]]],
    ['pangde', '龐德', '令明', 'cav', 94, 80, 62, 82, '#5a5048', 'wei', 'heavycav', [['抬櫬決死', 'berserk', 16, { buff: { atk: 1.5, def: .8 }, dur: 7 }], ['回身斬', 'strike', 8, { pow: 3.2, vs: { weak: 1.4 } }], ['白馬將軍', 'charge', 11, { pow: 2.7, fx: { weak: 4 } }], ['冷箭', 'snipe', 12, { pow: 2.6, vs: { stun: 1.5 } }]]],
    ['guojia', '郭嘉', '奉孝', 'str', 30, 72, 98, 70, '#5a5a70', 'wei', 'strategist', [['十勝十敗', 'rally', 15, { buff: { atk: 1.2, spd: 1.1 }, dur: 7 }], ['遺計', 'confuse', 14, { r: 2.6, dur: 3 }], ['鬼謀', 'thunder', 12, { pow: 2.2, n: 3, fx: { weak: 4 } }], ['天妒', 'heal', 15, { pow: .2 }]]],
    ['xunyu', '荀彧', '文若', 'str', 30, 86, 96, 62, '#4a5a5a', 'wei', 'strategist', [['王佐之才', 'guard', 15, { buff: { def: 1.25 }, dur: 7, shield: .1 }], ['驅虎吞狼', 'confuse', 14, { r: 2.8, dur: 3 }], ['二虎競食', 'slowall', 16, { fx: { weak: 5 } }], ['節命', 'heal', 14, { pow: .22 }]]],
    ['jiaxu', '賈詡', '文和', 'str', 40, 86, 97, 70, '#3a3a40', 'wei', 'sorcerer', [['亂武', 'thunder', 13, { pow: 1.6, n: 5 }], ['毒計', 'fire', 12, { pow: 2, r: 2.3, fx: { burn: 6 } }], ['離間', 'confuse', 14, { r: 2.8, dur: 3.5 }], ['帷幄', 'slowall', 16, { fx: { slow: 4, weak: 3 } }]]],
    // ─── 蜀 ───
    ['liubei', '劉備', '玄德', 'gen', 76, 90, 80, 72, '#4a6a4a', 'shu', 'general', [['仁德', 'heal', 14, { pow: .24 }], ['雙股劍', 'sweep', 10, { pow: 2.1, r: 2.1 }], ['激將', 'rally', 15, { buff: { atk: 1.25 }, dur: 7 }], ['桃園結義', 'guard', 15, { buff: { def: 1.25, atk: 1.1 }, dur: 7 }]]],
    ['weiyan', '魏延', '文長', 'gen', 92, 84, 60, 78, '#7a4030', 'shu', 'halberd', [['子午谷奇謀', 'charge', 11, { pow: 2.8, fx: { stun: 1 } }], ['狂骨', 'berserk', 14, { buff: { atk: 1.4, def: .85 }, dur: 7 }], ['鎮守漢中', 'guard', 15, { buff: { def: 1.3 }, dur: 6 }], ['反骨斬', 'strike', 8, { pow: 3, drain: .3 }]]],
    ['jiangwei', '姜維', '伯約', 'cav', 90, 90, 90, 84, '#4a6a7a', 'shu', 'cavalry', [['九伐中原', 'rally', 15, { buff: { atk: 1.2 }, dur: 7 }], ['麒麟槍', 'pierce', 9, { pow: 2.5, len: 5, vs: { weak: 1.5 } }], ['膽大如卵', 'berserk', 14, { buff: { atk: 1.3, spd: 1.2 }, dur: 7 }], ['兵法傳承', 'fire', 12, { pow: 1.8, r: 2.2, fx: { burn: 4 }, tag: 'fire' }]]],
    ['pangtong', '龐統', '士元', 'str', 30, 78, 94, 62, '#5a4a3a', 'shu', 'strategist', [['連環計', 'slowall', 15, { fx: { slow: 5, weak: 3 } }], ['落鳳', 'thunder', 12, { pow: 2.3, n: 3, fx: { stun: .8 } }], ['鳳雛火計', 'fire', 11, { pow: 2.1, r: 2.4, fx: { burn: 5 }, tag: 'fire', t: { forest: 1.3 } }], ['涅槃', 'heal', 16, { pow: .2 }]]],
    ['fazheng', '法正', '孝直', 'str', 40, 86, 96, 70, '#3a4a3a', 'shu', 'strategist', [['居高臨下', 'thunder', 12, { pow: 2.6, n: 2, fx: { weak: 4 }, t: { hill: 1.3 } }], ['恩怨分明', 'confuse', 14, { r: 2.4, dur: 3 }], ['奇謀破陣', 'slowall', 16, { fx: { weak: 5, slow: 3 } }], ['眩惑', 'snipe', 11, { pow: 2.8, st: 'int', vs: { slow: 1.6 } }]]],
    ['madai', '馬岱', '伯瞻', 'cav', 88, 80, 60, 86, '#6a6a5a', 'shu', 'cavalry', [['誰敢殺我', 'strike', 8, { pow: 3, vs: { low: 1.8 } }], ['潛騎', 'charge', 11, { pow: 2.5, fx: { slow: 3 } }], ['西涼槍', 'pierce', 9, { pow: 2.4, len: 5 }], ['伏兵', 'berserk', 14, { buff: { atk: 1.3, spd: 1.3 }, dur: 6 }]]],
    ['guanping', '關平', '坦之', 'gen', 86, 82, 70, 76, '#4a6a4a', 'shu', 'general', [['隨父征戰', 'rally', 15, { buff: { atk: 1.18, def: 1.1 }, dur: 7 }], ['青龍刀法', 'strike', 8, { pow: 2.9, vs: { weak: 1.4 } }], ['護父', 'guard', 15, { buff: { def: 1.25 }, shield: .12, dur: 6 }], ['斷後', 'sweep', 10, { pow: 2, r: 2.2, fx: { slow: 3 } }]]],
    ['huangyueying', '黃月英', '', 'bow', 50, 72, 92, 74, '#7a6a4a', 'shu', 'crossbow', [['諸葛連弩', 'volley', 9, { pow: 1.6, r: 2, fx: { weak: 3 } }], ['木牛流馬', 'guard', 15, { buff: { def: 1.2, spd: 1.15 }, dur: 7 }], ['機關火器', 'fire', 12, { pow: 2, r: 2.3, fx: { burn: 5 }, tag: 'fire' }], ['奇巧', 'snipe', 11, { pow: 2.6, st: 'int', vs: { slow: 1.6 } }]]],
    ['wangping', '王平', '子均', 'bow', 80, 84, 70, 72, '#4a5a3a', 'shu', 'crossbow', [['無當飛軍', 'volley', 9, { pow: 1.5, r: 2.2, fx: { slow: 3 } }], ['據險', 'guard', 15, { buff: { def: 1.3 }, dur: 7 }], ['鎮北', 'snipe', 11, { pow: 2.7, vs: { weak: 1.5 } }], ['飛軍突擊', 'berserk', 14, { buff: { atk: 1.25, spd: 1.25 }, dur: 7 }]]],
    ['yanyan', '嚴顏', '', 'bow', 82, 80, 66, 64, '#6a5a4a', 'shu', 'archer', [['老當益壯', 'berserk', 15, { buff: { atk: 1.3, def: 1.15 }, dur: 8 }], ['斷頭將軍', 'taunt', 14, { r: 3.5, buff: { def: 1.4 }, dur: 5 }], ['硬弓', 'snipe', 10, { pow: 3, vs: { stun: 1.6 } }], ['巴郡箭雨', 'volley', 10, { pow: 1.5, r: 2.1 }]]],
    // ─── 吳 ───
    ['sunjian', '孫堅', '文台', 'gen', 92, 90, 70, 80, '#8a3a30', 'wu', 'general', [['江東猛虎', 'berserk', 14, { buff: { atk: 1.35, spd: 1.2 }, dur: 7 }], ['古錠刀', 'strike', 8, { pow: 3.1, vs: { burn: 1.4 } }], ['英魂', 'rally', 15, { buff: { atk: 1.22 }, dur: 7 }], ['破虜', 'charge', 11, { pow: 2.6, fx: { weak: 4 } }]]],
    ['sunquan', '孫權', '仲謀', 'gen', 70, 90, 86, 72, '#6a3a3a', 'wu', 'general', [['制衡', 'heal', 14, { pow: .2 }], ['坐斷東南', 'guard', 15, { buff: { def: 1.3 }, dur: 7, shield: .1 }], ['碧眼兒', 'rally', 15, { buff: { atk: 1.2, spd: 1.1 }, dur: 7 }], ['拔刀斫案', 'strike', 9, { pow: 2.6, fx: { stun: 1 } }]]],
    ['luxun', '陸遜', '伯言', 'str', 60, 92, 96, 76, '#8a4a40', 'wu', 'strategist', [['火燒連營', 'fire', 12, { pow: 2.1, r: 2.5, fx: { burn: 6 }, tag: 'fire', t: { forest: 1.4 } }], ['謙遜', 'guard', 15, { buff: { def: 1.25 }, dur: 7 }], ['焰鎖', 'fire', 9, { pow: 1.6, r: 1.8, fx: { burn: 4 }, tag: 'fire' }], ['夷陵', 'slowall', 16, { fx: { slow: 4, burn: 3 } }]]],
    ['lvmeng', '呂蒙', '子明', 'gen', 88, 89, 86, 76, '#6a4a3a', 'wu', 'general', [['白衣渡江', 'charge', 11, { pow: 2.6, fx: { stun: 1 }, t: { river: 1.4 } }], ['士別三日', 'berserk', 14, { buff: { atk: 1.25, spd: 1.25 }, dur: 7 }], ['吳下阿蒙', 'strike', 8, { pow: 2.9, vs: { stun: 1.5 } }], ['奪荊州', 'slowall', 16, { fx: { weak: 4 } }]]],
    ['huanggai', '黃蓋', '公覆', 'gen', 86, 84, 66, 66, '#6a3a2a', 'wu', 'general', [['詐降', 'berserk', 14, { buff: { atk: 1.4, def: .85 }, dur: 7 }], ['火船', 'fire', 12, { pow: 2.2, r: 2.4, st: 'str', fx: { burn: 5 }, tag: 'fire', t: { river: 1.4 } }], ['鐵鞭', 'strike', 8, { pow: 2.8, fx: { weak: 4 } }], ['老將', 'guard', 15, { buff: { def: 1.25 }, dur: 6 }]]],
    ['zhoutai', '周泰', '幼平', 'gen', 88, 78, 50, 72, '#5a3a3a', 'wu', 'shield', [['不屈', 'selfheal', 14, { pow: .32 }], ['護主', 'guard', 15, { buff: { def: 1.2 }, shield: .16, dur: 6 }], ['奮威', 'taunt', 14, { r: 3.8, buff: { def: 1.5 }, dur: 6 }], ['血戰', 'strike', 8, { pow: 2.7, drain: .35 }]]],
    ['lusu', '魯肅', '子敬', 'str', 50, 90, 95, 66, '#5a5a4a', 'wu', 'strategist', [['聯劉抗曹', 'rally', 15, { buff: { atk: 1.2, def: 1.1 }, dur: 7 }], ['榻上策', 'guard', 15, { buff: { def: 1.3 }, dur: 7 }], ['指囷相贈', 'heal', 14, { pow: .22 }], ['舟師火攻', 'fire', 12, { pow: 2.1, r: 2.4, fx: { burn: 5 }, tag: 'fire', t: { river: 1.3 } }]]],
    ['lingtong', '凌統', '公績', 'gen', 88, 80, 60, 88, '#7a4a4a', 'wu', 'general', [['旋風', 'sweep', 9, { pow: 2.2, r: 2.3 }], ['舞刀', 'strike', 8, { pow: 2.8, vs: { slow: 1.5 } }], ['斷後死戰', 'taunt', 14, { r: 3.4, buff: { def: 1.4 }, dur: 5 }], ['烈勇', 'berserk', 14, { buff: { spd: 1.4, atk: 1.2 }, dur: 7 }]]],
    ['chengpu', '程普', '德謀', 'gen', 84, 86, 72, 70, '#6a4040', 'wu', 'halberd', [['鐵脊蛇矛', 'pierce', 9, { pow: 2.4, len: 5 }], ['癘火', 'fire', 12, { pow: 1.9, r: 2.3, st: 'str', fx: { burn: 5 }, tag: 'fire' }], ['老成', 'guard', 15, { buff: { def: 1.3 }, dur: 6 }], ['江東宿將', 'rally', 15, { buff: { atk: 1.18 }, dur: 8 }]]],
    ['sunshangxiang', '孫尚香', '', 'bow', 82, 72, 70, 88, '#9a4a4a', 'wu', 'crossbow', [['弓腰姬', 'volley', 9, { pow: 1.5, r: 2, fx: { slow: 3 } }], ['梟姬', 'snipe', 10, { pow: 2.9, vs: { slow: 1.6 } }], ['結姻', 'heal', 15, { pow: .2 }], ['劍舞', 'berserk', 14, { buff: { spd: 1.4, atk: 1.2 }, dur: 7 }]]],
    ['xusheng', '徐盛', '文嚮', 'bow', 84, 86, 72, 76, '#6a4a4a', 'wu', 'crossbow', [['疑城', 'guard', 15, { buff: { def: 1.3 }, shield: .1, dur: 6 }], ['破軍', 'snipe', 10, { pow: 2.6, vs: { weak: 1.5 } }], ['江上箭陣', 'volley', 10, { pow: 1.5, r: 2.2, t: { river: 1.4 } }], ['斷纜', 'slowall', 16, { fx: { weak: 5 } }]]],
    ['dingfeng', '丁奉', '承淵', 'gen', 91, 88, 68, 86, '#7a5040', 'wu', 'general', [['雪中奮短兵', 'berserk', 14, { buff: { atk: 1.35, spd: 1.25 }, dur: 7, t: { snow: 1.5 } }], ['短兵', 'strike', 7, { pow: 2.6, vs: { slow: 1.5 } }], ['奮迅', 'charge', 11, { pow: 2.5, fx: { slow: 3 } }], ['斬將', 'strike', 10, { pow: 3, vs: { low: 1.9 } }]]],
    // ─── 群 ───
    ['dongzhuo', '董卓', '仲穎', 'cav', 88, 88, 60, 58, '#5a3030', 'qun', 'heavycav', [['酒池肉林', 'selfheal', 14, { pow: .3, buff: { atk: 1.15 }, dur: 5 }], ['暴虐', 'roar', 13, { r: 3, fx: { weak: 5 } }], ['橫征', 'strike', 8, { pow: 2.9, drain: .4 }], ['涼州兵', 'charge', 11, { pow: 2.6, fx: { slow: 3 } }]]],
    ['yuanshao', '袁紹', '本初', 'gen', 76, 92, 72, 66, '#7a6a3a', 'qun', 'general', [['四世三公', 'rally', 15, { buff: { atk: 1.22, def: 1.1 }, dur: 7 }], ['河北箭陣', 'volley', 10, { pow: 1.8, r: 2.4 }], ['名門', 'guard', 15, { buff: { def: 1.3 }, dur: 6 }], ['盟主號令', 'slowall', 16, { fx: { weak: 4 } }]]],
    ['yanliang', '顏良', '', 'gen', 94, 86, 40, 78, '#6a5a30', 'qun', 'general', [['河北猛將', 'strike', 8, { pow: 3.2, vs: { weak: 1.4 } }], ['衝陣', 'charge', 11, { pow: 2.7, fx: { stun: .9 } }], ['怒斬', 'sweep', 10, { pow: 2.2, r: 2.2 }], ['虎威', 'roar', 13, { r: 3, fx: { weak: 4 } }]]],
    ['wenchou', '文醜', '', 'gen', 93, 80, 35, 80, '#5a5a3a', 'qun', 'general', [['延津', 'charge', 11, { pow: 2.7, fx: { slow: 3 } }], ['鐵槍', 'pierce', 9, { pow: 2.6, len: 5 }], ['猛擊', 'strike', 8, { pow: 3, vs: { slow: 1.5 } }], ['狂吼', 'berserk', 14, { buff: { atk: 1.4 }, dur: 7 }]]],
    ['huaxiong', '華雄', '', 'cav', 90, 80, 40, 76, '#6a3a2a', 'qun', 'heavycav', [['連斬四將', 'sweep', 10, { pow: 2.3, r: 2.3, vs: { low: 1.6 } }], ['汜水關', 'taunt', 14, { r: 3.5, buff: { def: 1.45 }, dur: 6 }], ['驍騎', 'charge', 11, { pow: 2.6, fx: { weak: 3 } }], ['揚威', 'berserk', 14, { buff: { atk: 1.35, spd: 1.2 }, dur: 6 }]]],
    ['diaochan', '貂蟬', '', 'str', 30, 90, 96, 90, '#8a5a6a', 'qun', 'assassin', [['閉月', 'confuse', 12, { r: 3.2, dur: 4 }], ['美人計', 'slowall', 16, { fx: { stun: 1.2, weak: 4 } }], ['傾城舞', 'heal', 15, { pow: .22 }], ['回眸', 'snipe', 10, { pow: 2.8, st: 'int', vs: { weak: 1.7 } }]]],
    ['zhangjiao', '張角', '', 'str', 40, 86, 92, 66, '#7a6a2a', 'qun', 'sorcerer', [['太平要術', 'heal', 14, { pow: .22 }], ['雷公助我', 'thunder', 12, { pow: 2, n: 3, fx: { stun: .7 } }], ['黃天當立', 'rally', 15, { buff: { atk: 1.25 }, dur: 7 }], ['符水', 'guard', 15, { buff: { def: 1.2 }, shield: .1, dur: 6 }]]],
    ['gaoshun', '高順', '', 'gen', 88, 90, 60, 70, '#4a4a4a', 'qun', 'shield', [['陷陣營', 'charge', 11, { pow: 2.6, fx: { stun: 1 } }], ['清白', 'guard', 15, { buff: { def: 1.35 }, dur: 6 }], ['破陣', 'strike', 8, { pow: 2.9, vs: { stun: 1.6 } }], ['死戰', 'berserk', 14, { buff: { atk: 1.3, def: 1.2 }, dur: 6 }]]],
    ['chengong', '陳宮', '公台', 'str', 50, 84, 95, 66, '#4a4a5a', 'qun', 'strategist', [['濮陽火計', 'fire', 12, { pow: 2.1, r: 2.4, fx: { burn: 5 }, tag: 'fire' }], ['斷糧道', 'slowall', 16, { fx: { slow: 4 } }], ['明策', 'rally', 15, { buff: { atk: 1.2 }, dur: 7 }], ['剛直', 'confuse', 14, { r: 2.4, dur: 3 }]]],
    ['gongsunzan', '公孫瓚', '伯珪', 'cav', 89, 88, 62, 88, '#8a8a80', 'qun', 'cavalry', [['白馬義從', 'charge', 11, { pow: 2.6, fx: { slow: 3 } }], ['騎射', 'volley', 9, { pow: 1.4, r: 2 }], ['易京', 'guard', 15, { buff: { def: 1.3 }, dur: 6 }], ['雙頭槊', 'pierce', 9, { pow: 2.4, len: 5, vs: { slow: 1.4 } }]]],
    ['menghuo', '孟獲', '', 'gen', 91, 86, 40, 66, '#6a4a2a', 'qun', 'rattan', [['七擒不服', 'selfheal', 13, { pow: .3, buff: { atk: 1.15 }, dur: 5 }], ['藤甲', 'guard', 15, { buff: { def: 1.35 }, dur: 7 }], ['南蠻象兵', 'charge', 11, { pow: 2.7, fx: { stun: 1 } }], ['蠻王怒', 'roar', 13, { r: 3, fx: { stun: 1.2 } }]]],
    ['zhurong', '祝融', '', 'bow', 82, 72, 60, 88, '#8a4a3a', 'qun', 'assassin', [['飛刀', 'snipe', 9, { pow: 2.8, vs: { stun: 1.6 } }], ['火神後裔', 'fire', 12, { pow: 1.9, r: 2.2, st: 'str', fx: { burn: 5 }, tag: 'fire' }], ['連環飛刀', 'volley', 9, { pow: 1.5, r: 1.8, fx: { weak: 3 } }], ['烈性', 'berserk', 14, { buff: { spd: 1.4, atk: 1.2 }, dur: 7 }]]],
    ['mateng', '馬騰', '壽成', 'cav', 89, 88, 60, 82, '#6a6050', 'qun', 'cavalry', [['西涼之主', 'rally', 15, { buff: { atk: 1.15, spd: 1.15 }, dur: 7 }], ['羌騎', 'charge', 11, { pow: 2.6, fx: { weak: 3 }, t: { plain: 1.3 } }], ['伏波之後', 'strike', 8, { pow: 2.8, vs: { weak: 1.4 } }], ['衣帶詔', 'guard', 15, { buff: { def: 1.25 }, dur: 6 }]]],
    ['zuoci', '左慈', '元放', 'str', 40, 80, 96, 80, '#6a6a6a', 'qun', 'sorcerer', [['幻化', 'berserk', 14, { buff: { def: 1.5, spd: 1.3 }, dur: 7 }], ['擲杯', 'confuse', 13, { r: 2.6, dur: 3 }], ['遁甲天書', 'thunder', 12, { pow: 2.2, n: 3, fx: { slow: 3 } }], ['戲曹', 'slowall', 16, { fx: { weak: 4, slow: 3 } }]]],
    ['huatuo', '華佗', '元化', 'str', 30, 60, 90, 70, '#7a7a60', 'qun', 'strategist', [['青囊書', 'heal', 11, { pow: .26 }], ['五禽戲', 'rally', 15, { buff: { spd: 1.2, def: 1.1 }, dur: 7 }], ['麻沸散', 'confuse', 14, { r: 2.4, dur: 2.5 }], ['急救', 'guard', 15, { buff: { def: 1.15 }, shield: .14, dur: 6 }]]],
  ];
  var NEWG = NG.map(function (r) {
    var moves = r[11].map(function (m, i) {
      var id = r[0] + '_' + i, o = Object.assign({ name: m[0], kind: m[1], cd: m[2] }, m[3] || {});
      if (!o.st && /^(strike|sweep|charge|pierce|volley|snipe)$/.test(o.kind)) o.st = 'str';
      if (!o.st && /^(fire|thunder)$/.test(o.kind)) o.st = 'int';
      o.desc = descOf(o); mv(id, o); return id;
    });
    return { id: r[0], name: r[1], zi: r[2], type: r[3], str: r[4], lead: r[5], int: r[6], agi: r[7], col: r[8], fac: r[9], sp: r[10], moves: moves };
  });

  // ════════════════ 再擴充到 200 位：招式範本 + 每人一招專屬招 ════════════════
  var TPL = {
    st1: ['猛擊', 'strike', 8, { pow: 2.9 }], st2: ['破甲斬', 'strike', 8, { pow: 2.6, fx: { weak: 4 } }], st3: ['震擊', 'strike', 9, { pow: 2.5, fx: { stun: 1.2 } }],
    st4: ['斬首', 'strike', 9, { pow: 2.7, vs: { low: 1.8 } }], st5: ['飲血斬', 'strike', 8, { pow: 2.6, drain: .3 }],
    sw1: ['旋斬', 'sweep', 10, { pow: 2.1, r: 2.2 }], sw2: ['亂舞', 'sweep', 11, { pow: 2.3, r: 2.4, vs: { stun: 1.4 } }],
    ro1: ['怒喝', 'roar', 13, { r: 3, fx: { stun: 1.2 } }], ro2: ['威嚇', 'roar', 13, { r: 3.2, fx: { weak: 5 } }],
    ch1: ['突擊', 'charge', 11, { pow: 2.6, fx: { stun: .8 } }], ch2: ['衝鋒', 'charge', 11, { pow: 2.5, fx: { slow: 3 } }],
    pi1: ['貫槍', 'pierce', 9, { pow: 2.4, len: 5 }], pi2: ['穿陣刺', 'pierce', 10, { pow: 2.3, len: 6, fx: { slow: 3 } }],
    vo1: ['齊射', 'volley', 9, { pow: 1.5, r: 2.1 }], vo2: ['火箭雨', 'volley', 10, { pow: 1.3, r: 2, fx: { burn: 4 }, tag: 'fire' }], vo3: ['亂箭', 'volley', 9, { pow: 1.4, r: 2, fx: { slow: 3 } }],
    sn1: ['狙射', 'snipe', 10, { pow: 2.8, vs: { stun: 1.6 } }], sn2: ['穿心箭', 'snipe', 11, { pow: 2.7, vs: { low: 1.8 } }],
    fi1: ['火攻', 'fire', 12, { pow: 2.1, r: 2.4, fx: { burn: 5 }, tag: 'fire' }], fi2: ['毒霧', 'fire', 12, { pow: 1.9, r: 2.3, fx: { burn: 4, weak: 3 } }],
    th1: ['落雷', 'thunder', 12, { pow: 2.2, n: 3, fx: { stun: .8 } }], th2: ['奇雷', 'thunder', 12, { pow: 2.5, n: 2, fx: { weak: 4 } }],
    cf1: ['疑兵', 'confuse', 14, { r: 2.6, dur: 3 }], sl1: ['斷糧', 'slowall', 16, { fx: { slow: 4 } }], sl2: ['疲敵', 'slowall', 16, { fx: { weak: 5 } }],
    be1: ['奮勇', 'berserk', 14, { buff: { atk: 1.35 }, dur: 7 }], be2: ['狂怒', 'berserk', 15, { buff: { atk: 1.45, def: .85 }, dur: 7 }], be3: ['疾行', 'berserk', 14, { buff: { spd: 1.4, atk: 1.15 }, dur: 7 }],
    ra1: ['鼓舞', 'rally', 15, { buff: { atk: 1.2 }, dur: 7 }], ra2: ['激勵', 'rally', 15, { buff: { atk: 1.15, spd: 1.12 }, dur: 7 }],
    gu1: ['固守', 'guard', 15, { buff: { def: 1.3 }, dur: 7 }], gu2: ['結陣', 'guard', 15, { buff: { def: 1.2 }, shield: .12, dur: 6 }],
    he1: ['醫術', 'heal', 14, { pow: .22 }], sh1: ['調息', 'selfheal', 14, { pow: .3 }], ta1: ['挑釁', 'taunt', 14, { r: 3.5, buff: { def: 1.4 }, dur: 5 }],
  };
  function tplMove(id, key, name) { var t = TPL[key], o = JSON.parse(JSON.stringify(t[3])); o.name = name || t[0]; o.kind = t[1]; o.cd = t[2]; if (!o.st) o.st = /^(fire|thunder)$/.test(o.kind) ? 'int' : 'str'; o.desc = descOf(o); mv(id, o); return id; }
  Object.keys(TPL).forEach(function (k) { tplMove('tpl_' + k, k); });
  var POOL = {
    gen: ['st1', 'st2', 'st3', 'st4', 'st5', 'sw1', 'sw2', 'ro1', 'ro2', 'be1', 'be2', 'ta1', 'gu1', 'ra1', 'sh1', 'pi1'],
    cav: ['st1', 'st2', 'st4', 'ch1', 'ch2', 'pi1', 'pi2', 'sw1', 'be3', 'be1', 'ro2', 'ra2'],
    bow: ['vo1', 'vo2', 'vo3', 'sn1', 'sn2', 'be3', 'ra1', 'gu1', 'pi2'],
    str: ['fi1', 'fi2', 'th1', 'th2', 'cf1', 'sl1', 'sl2', 'he1', 'ra1', 'ra2', 'gu1', 'gu2'],
  };
  function hs(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  var SPC = { g: 'general', s: 'spear', h: 'halberd', d: 'shield', r: 'rattan', c: 'cavalry', k: 'heavycav', a: 'archer', x: 'crossbow', m: 'horsearcher', t: 'strategist', o: 'sorcerer', n: 'assassin' };
  var FCOL = { wei: ['#3a4a6a', '#4a5a7a', '#45506a', '#3a3a5a', '#505a6a', '#424a5e'], shu: ['#3f6b3f', '#4a6a4a', '#5a6a4a', '#3a5a4a', '#4e6448', '#466a52'], wu: ['#8a3a30', '#7a4a3a', '#8a4a40', '#6a3a3a', '#7a3a36', '#844438'], qun: ['#7a6a3a', '#6a5a3a', '#5a4a3a', '#7a5a4a', '#6a6a5a', '#74603e'] };
  // id|名|字|兵種:圖|武|統|智|速|陣營|專屬招:範本|特性(增益,特殊)
  var G200 = [
    'caopi|曹丕|子桓|gen:g|74|86|88|70|wei|典論:ra2|mouzhu,genius', 'caozhi|曹植|子建|str:t|40|60|94|72|wei|七步成詩:th2|suan,strategist', 'caozhang|曹彰|子文|cav:k|94|80|40|86|wei|黃鬚兒:ch1|yong,rush',
    'caohong|曹洪|子廉|cav:c|84|80|50|76|wei|捨馬救主:gu2|bi,guardian', 'caochun|曹純|子和|cav:k|86|86|62|84|wei|虎豹騎:ch2|qi,cavcharge', 'caozhen|曹真|子丹|cav:c|84|90|70|76|wei|西拒蜀軍:gu1|tongyu,steady',
    'caoxiu|曹休|文烈|cav:c|82|84|66|80|wei|千里駒:be3|feng,first', 'xiahouba|夏侯霸|仲權|gen:h|88|84|66|78|wei|裂陣:sw2|yong,revenge', 'xiahoushang|夏侯尚|伯仁|gen:s|80|82|70|74|wei|夷陵破襲:pi1|lin,armorbreak',
    'lidian|李典|曼成|gen:s|80|86|78|72|wei|識破伏兵:gu1|tongyu,steady', 'manchong|滿寵|伯寧|gen:d|76|90|86|66|wei|合肥新城:gu2|cheng,iron', 'chengyu|程昱|仲德|str:t|50|80|92|66|wei|十面埋伏:sl2|suan,strategist',
    'xunyou|荀攸|公達|str:t|40|78|95|64|wei|奇策十二:cf1|mouzhu,genius', 'liuye|劉曄|子揚|str:t|40|70|92|66|wei|霹靂車:th1|suan,first', 'jiangji|蔣濟|子通|str:t|40|78|90|64|wei|料敵:sl1|mouzhu,strategist',
    'chenqun|陳群|長文|str:t|30|76|90|62|wei|九品官人:gu1|renzheng,medic', 'zhongyao|鍾繇|元常|str:t|30|80|88|60|wei|鎮撫關中:he1|renzheng,regen', 'zhonghui|鍾會|士季|str:t|60|88|94|72|wei|伐蜀:fi1|suan,genius',
    'dengai|鄧艾|士載|gen:s|86|94|90|76|wei|偷渡陰平:ch1|shan,first', 'haozhao|郝昭|伯道|bow:x|78|90|80|64|wei|陳倉固守:gu2|cheng,iron', 'wangshuang|王雙|子全|gen:h|92|70|30|74|wei|流星錘:sn1|yong,stunhit',
    'wenpin|文聘|仲業|gen:s|84|86|70|70|wei|江夏鐵壁:gu1|shui,counter', 'zangba|臧霸|宣高|gen:g|86|84|60|76|wei|泰山之寇:be1|yong,backwater', 'guohuai|郭淮|伯濟|cav:c|80|88|80|74|wei|雍涼都督:ra2|tongyu,steady',
    'simashi|司馬師|子元|gen:g|78|90|90|68|wei|平淮南:ro2|mouzhu,press', 'simazhao|司馬昭|子上|str:t|70|90|92|70|wei|路人皆知:sl2|tongyu,genius', 'wangji|王基|伯輿|gen:s|80|86|84|70|wei|據守南頓:gu1|bi,counter',
    'guanqiujian|毌丘儉|仲恭|cav:c|84|86|76|78|wei|遠征東北:ch2|xue,rush', 'zhugedan|諸葛誕|公休|gen:g|80|84|78|70|wei|壽春死士:ra1|chang,revenge', 'niujin|牛金||gen:h|86|74|40|72|wei|單騎突圍:ch1|yong,undying',
    'wenqin|文欽|仲若|cav:k|86|78|50|78|wei|夜襲敵營:ch1|yong,crit', 'zhenji|甄姬||str:n|40|64|86|80|wei|洛神:cf1|suan,evade', 'wangyi|王異||bow:x|70|72|82|82|wei|九陣之守:vo3|gong,frost',
    'xinxianying|辛憲英||str:t|30|66|94|66|wei|洞察:sl2|mouzhu,strategist',
    'zhangbao|張苞||gen:s|88|76|50|80|shu|丈八矛:pi1|yong,crit', 'guanxing|關興|安國|gen:g|86|80|64|80|shu|偃月斬:st2|yong,revenge', 'guansuo|關索||gen:s|84|74|60|86|shu|南征槍:sw1|feng,double',
    'guanyinping|關銀屏||gen:s|80|74|64|86|shu|銀屏槍:pi2|feng,evade', 'zhangxingcai|張星彩||gen:s|78|78|70|84|shu|槍舞:sw1|bi,guardian', 'maliang|馬良|季常|str:t|30|74|92|66|shu|白眉:he1|renzheng,medic',
    'masu|馬謖|幼常|str:t|50|70|90|68|shu|攻心為上:cf1|suan,strategist', 'jiangwan|蔣琬|公琰|str:t|40|84|88|62|shu|社稷之器:gu2|renzheng,regen', 'feiyi|費禕|文偉|str:t|40|80|90|66|shu|調和:ra2|mouzhu,genius',
    'dongyun|董允|休昭|str:t|30|76|86|60|shu|正色:sl2|tongyu,steady', 'huangquan|黃權|公衡|bow:a|70|84|84|68|shu|據守巴西:gu1|shan,iron', 'liyan|李嚴|正方|gen:g|80|86|80|68|shu|督運:ra1|chang,steady',
    'wuyi|吳懿|子遠|cav:c|80|84|70|74|shu|關中督:ch2|qi,cavcharge', 'wuban|吳班|元雄|bow:a|78|78|60|74|shu|夷陵先鋒:vo1|gong,first', 'liaohua|廖化|元儉|gen:h|80|80|60|72|shu|蜀中先鋒:be1|chang,undying',
    'zhoucang|周倉||gen:h|86|66|40|74|shu|扛刀:st1|bi,guardian', 'mizhu|糜竺|子仲|str:t|30|70|78|60|shu|散財助軍:he1|renzheng,medic', 'jianyong|簡雍|憲和|str:t|30|60|82|66|shu|說降:cf1|suan,evade',
    'sunqian|孫乾|公祐|str:t|30|64|82|64|shu|出使:sl1|mouzhu,steady', 'yiji|伊籍|機伯|str:t|30|62|84|66|shu|諫言:gu2|tongyu,guardian', 'chendao|陳到|叔至|gen:d|86|86|60|76|shu|白毦兵:gu2|bi,counter',
    'zhangyi|張翼|伯恭|gen:s|82|84|66|72|shu|鎮南:pi1|tongyu,backwater', 'zhangni|張嶷|伯岐|gen:s|84|84|72|76|shu|平定南中:st3|lin,stunhit', 'mazhong|馬忠|德信|bow:a|80|84|70|74|shu|伏兵射:sn1|lin,archer',
    'dengzhi|鄧芝|伯苗|str:t|60|80|84|68|shu|使吳:ra1|renzheng,steady', 'liufeng|劉封||gen:s|84|76|50|78|shu|上庸:be2|yong,fury', 'mengda|孟達|子度|gen:g|80|78|76|74|shu|反覆:cf1|suan,evade',
    'huojun|霍峻|仲邈|gen:d|78|88|72|66|shu|葭萌死守:gu1|cheng,iron', 'huoyi|霍弋|紹先|gen:s|80|84|74|70|shu|安南:ra2|tongyu,regen', 'liushan|劉禪|公嗣|str:t|30|70|70|60|shu|樂不思蜀:he1|renzheng,undying',
    'yangyi|楊儀|威公|str:t|40|70|86|64|shu|退軍:sl1|suan,first', 'zhugezhan|諸葛瞻|思遠|str:t|60|76|84|68|shu|綿竹:fi1|huo,revenge', 'fuqian|傅僉||gen:h|86|80|60|76|shu|死戰:be2|yong,backwater',
    'xushu|徐庶|元直|str:t|70|82|92|72|shu|擊劍任俠:th2|suan,crit',
    'daqiao|大喬||str:n|30|60|84|76|wu|國色:he1|renzheng,medic', 'xiaoqiao|小喬||str:n|30|60|86|80|wu|天香:fi1|huo,evade', 'zhugejin|諸葛瑾|子瑜|str:t|40|80|88|62|wu|調停:gu2|tongyu,steady',
    'zhugeke|諸葛恪|元遜|str:t|60|84|92|70|wu|東興:fi1|suan,genius', 'zhangzhao|張昭|子布|str:t|30|80|92|56|wu|內政:gu1|renzheng,iron', 'zhanghong|張紘|子綱|str:t|30|72|90|60|wu|建議:ra2|mouzhu,steady',
    'guyong|顧雍|元歎|str:t|30|80|88|58|wu|丞相:he1|renzheng,regen', 'buzhi|步騭|子山|str:t|50|80|86|64|wu|交州:sl1|tongyu,strategist', 'yufan|虞翻|仲翔|str:t|40|70|90|66|wu|易學:th1|suan,strategist',
    'kanze|闞澤|德潤|str:t|30|66|88|62|wu|獻詐降書:cf1|mouzhu,genius', 'zhuran|朱然|義封|bow:x|82|86|76|74|wu|江陵固守:vo2|cheng,iron', 'zhuhuan|朱桓|休穆|gen:g|86|86|72|78|wu|濡須:ro2|shui,counter',
    'panzhang|潘璋|文珪|gen:h|86|80|60|76|wu|伏擒:st4|yong,execute', 'handang|韓當|義公|bow:m|84|82|60|80|wu|弓騎:vo1|gong,archer', 'jiangqin|蔣欽|公奕|gen:g|84|80|62|78|wu|水軍先鋒:st1|shui,double',
    'chenwu|陳武|子烈|gen:g|86|78|56|78|wu|死戰:be1|yong,revenge', 'dongxi|董襲|元代|gen:g|86|76|56|76|wu|斷纜:st3|shui,stunhit', 'heqi|賀齊|公苗|gen:g|82|86|72|76|wu|平山越:ra1|shan,press',
    'quancong|全琮|子璜|cav:c|80|84|72|76|wu|芍陂:ch2|tongyu,steady', 'lvfan|呂範|子衡|str:t|60|82|82|66|wu|節度:gu1|bi,steady', 'lukang|陸抗|幼節|str:t|70|92|92|70|wu|西陵:fi2|cheng,strategist',
    'luji|陸績|公紀|str:t|30|60|88|58|wu|懷橘:he1|renzheng,regen', 'zhuzhi|朱治|君理|gen:g|78|84|74|70|wu|吳郡:gu1|tongyu,guardian', 'sunshao|孫韶|公禮|bow:a|80|82|68|76|wu|廣陵:vo1|gong,first',
    'sunhuan|孫桓|叔武|gen:s|82|80|70|80|wu|夷陵追擊:ch1|feng,rush', 'sunyi|孫翊|叔弼|gen:g|86|76|50|82|wu|勇烈:be2|yong,fury', 'sundeng|孫登|子高|str:t|50|76|84|66|wu|太子:ra1|renzheng,medic',
    'liuzan|留贊|正明|gen:g|84|80|60|70|wu|狂歌:ro1|yong,backwater', 'lvdai|呂岱|定公|gen:g|80|84|76|70|wu|鎮交州:ra2|chang,regen', 'wucan|吾粲|孔休|str:t|40|70|82|62|wu|直言:sl2|tongyu,steady',
    'luotong|駱統|公緒|str:t|40|72|84|62|wu|進諫:gu2|renzheng,guardian', 'lingcao|凌操||gen:g|86|76|50|80|wu|破虜先登:ch1|yong,first', 'zhoufang|周魴|子魚|str:t|50|76|88|66|wu|斷髮賺敵:cf1|suan,genius',
    'bulianshi|步練師||str:n|30|60|82|72|wu|淑德:he1|renzheng,regen',
    'yuanshu|袁術|公路|gen:g|70|82|66|62|qun|仲家帝:ra1|chang,press', 'liubiao|劉表|景升|str:t|50|80|84|60|qun|荊州牧:gu1|renzheng,regen', 'liuzhang|劉璋|季玉|str:t|30|70|70|58|qun|益州牧:gu1|renzheng,steady',
    'zhanglu|張魯|公祺|str:o|40|78|82|60|qun|五斗米:he1|renzheng,medic', 'zhangbaoh|張寶||str:o|50|76|86|66|qun|地公將軍:th1|suan,strategist', 'zhangliang|張梁||str:o|70|80|78|66|qun|人公將軍:th2|tongyu,undying',
    'guanhai|管亥||gen:h|88|70|30|74|qun|黃巾猛將:st1|yong,fury', 'hejin|何進|遂高|gen:g|70|80|50|60|qun|大將軍:ra1|chang,press', 'luzhi|盧植|子幹|str:t|70|88|88|66|qun|海內大儒:sl2|tongyu,strategist',
    'huangfusong|皇甫嵩|義真|cav:c|80|92|82|72|qun|火破黃巾:fi1|huo,steady', 'zhujun|朱儁|公偉|gen:g|80|88|76|70|qun|圍城:gu1|cheng,counter', 'dingyuan|丁原|建陽|cav:c|80|82|56|74|qun|并州騎:ch2|qi,rush',
    'lijue|李傕|稚然|cav:k|84|76|50|74|qun|長安之亂:ro2|yong,drain', 'guosi|郭汜|阿多|cav:k|84|74|40|74|qun|劫掠:st5|yong,drain', 'zhangji|張濟||cav:c|80|80|56|74|qun|驃騎:ch2|qi,steady',
    'zhangxiu|張繡||cav:c|86|82|66|80|qun|北地槍王:pi1|qi,counter', 'huche|胡車兒||gen:g|86|60|40|80|qun|盜戟:st3|feng,evade', 'hansui|韓遂|文約|cav:c|80|84|78|76|qun|西涼聯軍:ra2|qi,steady',
    'yanxingx|閻行|彥明|cav:k|88|78|60|80|qun|矛刺:pi2|yong,crit', 'shenpei|審配|正南|str:t|60|86|84|62|qun|死守鄴城:gu2|cheng,iron', 'tianfeng|田豐|元皓|str:t|40|72|95|58|qun|剛而犯上:th2|suan,strategist',
    'jushou|沮授|公與|str:t|40|80|94|60|qun|監軍:sl2|mouzhu,steady', 'xuyou|許攸|子遠|str:t|30|60|90|66|qun|夜襲烏巢:fi1|huo,genius', 'fengji|逢紀|元圖|str:t|30|66|84|62|qun|讒言:cf1|suan,strategist',
    'guotu|郭圖|公則|str:t|30|62|82|62|qun|離間:cf1|mouzhu,evade', 'zhangyan|張燕||gen:g|84|80|62|90|qun|飛燕:be3|feng,evade', 'kongrong|孔融|文舉|str:t|30|64|88|60|qun|讓梨:he1|renzheng,regen',
    'taoqian|陶謙|恭祖|str:t|40|74|76|58|qun|讓徐州:gu1|renzheng,guardian', 'liuyao|劉繇|正禮|gen:g|70|76|70|66|qun|揚州刺史:gu1|tongyu,steady', 'yanbaihu|嚴白虎||gen:g|82|70|40|74|qun|東吳德王:be2|yong,fury',
    'wangyun|王允|子師|str:t|30|70|92|60|qun|連環之計:cf1|suan,strategist', 'caiyan|蔡琰|文姬|str:n|30|60|90|68|qun|胡笳十八拍:sl1|mouzhu,medic', 'simahui|司馬徽|德操|str:o|30|70|96|64|qun|水鏡:gu2|suan,genius',
    'yuji|于吉||str:o|30|66|94|70|qun|太平青領道:th1|chang,undying',
  ];
  var NEW2 = G200.map(function (line, idx) {
    var p = line.split('|'), tp = p[3].split(':'), sig = p[9].split(':'), tr = p[10].split(','), id = p[0], type = tp[0];
    var sigId = tplMove(id + '_sig', sig[1], sig[0]), used = [TPL[sig[1]][1]], moves = [sigId], pool = POOL[type].slice(), h = hs(id);
    while (moves.length < 4 && pool.length) { var k = pool.splice(h % pool.length, 1)[0]; h = Math.imul(h ^ (h >>> 13), 2654435761) >>> 0; if (used.indexOf(TPL[k][1]) >= 0) continue; used.push(TPL[k][1]); moves.push('tpl_' + k); }
    return { id: id, name: p[1], zi: p[2], type: type, sp: SPC[tp[1]], str: +p[4], lead: +p[5], int: +p[6], agi: +p[7], fac: p[8], col: FCOL[p[8]][idx % 6], moves: moves, tb: tr[0], ts: tr[1] };
  });

  // ════════════════ 特性：每位武將兩個（一個增益、一個特殊能力）════════════════
  var TRB = {
    yong: { n: '勇猛', d: '自身攻擊 +12%', self: { atk: 1.12 } }, bi: { n: '鐵壁', d: '自身防禦 +15%', self: { def: 1.15 } }, feng: { n: '疾風', d: '自身速度 +18%', self: { spd: 1.18 } },
    suan: { n: '神算', d: '自身招式冷卻 −12%', self: { cd: .88 } }, chang: { n: '長生', d: '自身兵力 +15%', self: { hp: 1.15 } }, gong: { n: '強弓', d: '自身遠程傷害 +15%', self: { ranged: 1.15 } },
    huo: { n: '火神', d: '自身火計類招式 ×1.3', self: { fire: 1.3 } }, qi: { n: '騎神', d: '自身攻擊 +6%、速度 +10%', self: { atk: 1.06, spd: 1.1 } },
    tongyu: { n: '統御', d: '全軍防禦 +6%', team: { def: 1.06 } }, mouzhu: { n: '謀主', d: '全軍招式冷卻 −6%', team: { cd: .94 } }, renzheng: { n: '仁政', d: '全軍兵力 +6%', team: { hp: 1.06 } },
    shui: { n: '水戰', d: '江河：自身攻擊 +20%、防禦 +10%（其他地形攻擊 +4%）', terr: 'river', self: { atk: 1.2, def: 1.1 }, base: { atk: 1.04 } },
    shan: { n: '山戰', d: '山地：自身攻擊 +20%、防禦 +10%（其他地形攻擊 +4%）', terr: 'hill', self: { atk: 1.2, def: 1.1 }, base: { atk: 1.04 } },
    lin: { n: '林戰', d: '森林：自身攻擊 +20%、防禦 +10%（其他地形攻擊 +4%）', terr: 'forest', self: { atk: 1.2, def: 1.1 }, base: { atk: 1.04 } },
    xue: { n: '雪戰', d: '雪原：自身攻擊 +20%、速度 +15%（其他地形攻擊 +4%）', terr: 'snow', self: { atk: 1.2, spd: 1.15 }, base: { atk: 1.04 } },
    cheng: { n: '守城', d: '城池：自身防禦 +25%、攻擊 +10%（其他地形防禦 +5%）', terr: 'city', self: { def: 1.25, atk: 1.1 }, base: { def: 1.05 } },
  };
  var TRS = {
    counter: { n: '反擊', d: '受到近戰普攻時，30% 機率立刻反擊' }, drain: { n: '吸血', d: '普攻傷害的 15% 回復兵力' }, double: { n: '連擊', d: '普攻 25% 機率再打一次' },
    undying: { n: '不屈', d: '一場一次：兵力將盡時回復 35%' }, first: { n: '先手', d: '開戰時招式立刻可以施放' }, armorbreak: { n: '破軍', d: '普攻 25% 機率讓敵人「破甲」3 秒' },
    press: { n: '威壓', d: '身邊 2 格內的敵人傷害 −10%' }, fury: { n: '奮戰', d: '兵力越少攻擊越高（最多 +35%）' }, backwater: { n: '背水', d: '兵力低於 40% 時攻擊 +25%、速度 +15%' },
    evade: { n: '閃避', d: '15% 機率閃過普攻' }, crit: { n: '會心', d: '會心機率 +12%，會心傷害 ×2' }, flameblade: { n: '灼刃', d: '普攻 20% 機率讓敵人「灼燒」3 秒' },
    frost: { n: '寒鋒', d: '普攻 25% 機率讓敵人「緩速」2 秒' }, stunhit: { n: '震擊', d: '普攻 12% 機率讓敵人「暈眩」0.8 秒' }, medic: { n: '神醫', d: '每 6 秒替兵力最低的隊友回復 5%' },
    cavcharge: { n: '鐵騎', d: '突進、貫穿類招式 ×1.3' }, archer: { n: '箭神', d: '箭雨、狙擊類招式 ×1.3' }, strategist: { n: '軍略', d: '施加的狀態持續時間 ×1.3' },
    steady: { n: '沉著', d: '自己被暈眩、混亂的時間減半' }, execute: { n: '斬將', d: '對兵力 35% 以下的敵人傷害 ×1.3' }, revenge: { n: '復仇', d: '每有一名隊友倒下，攻擊 +15%' },
    regen: { n: '回春', d: '每秒回復 0.6% 兵力' }, guardian: { n: '護主', d: '每 10 秒替兵力最低的隊友加上 8% 護盾' }, genius: { n: '鬼才', d: '施放招式後，另一招冷卻減少 3 秒' },
    rush: { n: '突陣', d: '開戰 6 秒內速度 +40%、攻擊 +10%' }, thorns: { n: '荊棘', d: '反彈受到傷害的 15%' }, iron: { n: '金剛', d: '受到的招式傷害 −20%' },
  };
  var TR64 = {
    lvbu: 'yong,crit', guanyu: 'yong,execute', zhangfei: 'yong,press', zhaoyun: 'feng,undying', machao: 'qi,fury', huangzhong: 'gong,archer', dianwei: 'bi,guardian', xuchu: 'bi,counter',
    zhangliao: 'qi,rush', xiahoudun: 'chang,thorns', ganning: 'shui,double', taishici: 'gong,first', sunce: 'yong,backwater', zhouyu: 'huo,strategist', zhuge: 'mouzhu,genius', simayi: 'suan,steady',
    caocao: 'tongyu,press', xiahouyuan: 'feng,first', xuhuang: 'bi,armorbreak', zhanghe: 'feng,evade', yujin: 'tongyu,steady', yuejin: 'yong,first', caoren: 'cheng,iron', pangde: 'yong,undying',
    guojia: 'suan,genius', xunyu: 'mouzhu,strategist', jiaxu: 'suan,strategist', liubei: 'renzheng,medic', weiyan: 'yong,fury', jiangwei: 'tongyu,genius', pangtong: 'huo,strategist', fazheng: 'suan,execute',
    madai: 'qi,evade', guanping: 'bi,revenge', huangyueying: 'gong,archer', wangping: 'shan,steady', yanyan: 'chang,undying', sunjian: 'yong,rush', sunquan: 'renzheng,steady', luxun: 'huo,genius',
    lvmeng: 'suan,first', huanggai: 'huo,thorns', zhoutai: 'chang,undying', lusu: 'tongyu,medic', lingtong: 'feng,revenge', chengpu: 'tongyu,armorbreak', sunshangxiang: 'gong,double', xusheng: 'shui,archer',
    dingfeng: 'xue,backwater', dongzhuo: 'chang,drain', yuanshao: 'tongyu,press', yanliang: 'yong,crit', wenchou: 'yong,double', huaxiong: 'yong,execute', diaochan: 'suan,evade', zhangjiao: 'mouzhu,medic',
    gaoshun: 'bi,armorbreak', chengong: 'suan,strategist', gongsunzan: 'qi,cavcharge', menghuo: 'chang,undying', zhurong: 'huo,flameblade', mateng: 'qi,cavcharge', zuoci: 'suan,evade', huatuo: 'renzheng,medic',
  };

  // 招式強化：冷卻加倍，但威力、持續時間、增益幅度都變強；說明文字裡的數字跟著改
  var CD_X = 2, POW_X = 1.75, HEAL_X = 1.6, DUR_X = 1.4, BUF_X = 1.6, SHD_X = 1.7;
  Object.keys(MV).forEach(function (id) {
    var x = MV[id];
    x.cd *= CD_X;
    if (x.pow) x.pow *= (x.kind === 'heal' || x.kind === 'selfheal') ? HEAL_X : POW_X;
    if (x.dur) x.dur = Math.round(x.dur * DUR_X * 10) / 10;
    if (x.shield) x.shield *= SHD_X;
    if (x.guard) x.guard *= DUR_X;
    for (var k in (x.fx || {})) x.fx[k] = Math.round(x.fx[k] * DUR_X * 10) / 10;
    for (var b in (x.buff || {})) x.buff[b] = b === 'thorns' ? x.buff[b] * 1.4 : 1 + (x.buff[b] - 1) * BUF_X;
    x.desc = x.desc
      .replace(/(\d+(?:\.\d+)?) 秒/g, function (m, n) { return (Math.round(n * DUR_X * 10) / 10) + ' 秒'; })
      .replace(/([+−])(\d+)%/g, function (m, sg, n) { return sg + Math.round(n * BUF_X) + '%'; })
      .replace(/回復 (\d+)%/g, function (m, n) { return '回復 ' + Math.round(n * HEAL_X) + '%'; })
      .replace(/反彈 (\d+)%/g, function (m, n) { return '反彈 ' + Math.round(n * 1.4) + '%'; });
    x.desc += '；威力加強';
  });

  // ════════════════ 名將（原本十六位；擴充的四十八位在上面 NG）════════════════
  // 兵種：gen 步將（近戰）、cav 騎將（近戰、快）、bow 弓將（遠程）、str 謀士（遠程、智力）
  var GENS = [
    { id: 'lvbu', name: '呂布', zi: '奉先', type: 'cav', str: 100, lead: 88, int: 30, agi: 92, col: '#7a3434', fac: 'qun', moves: ['wushuang', 'fangtian', 'yuanmen', 'renzhong'] },
    { id: 'guanyu', name: '關羽', zi: '雲長', type: 'gen', str: 97, lead: 95, int: 75, agi: 74, col: '#3f6b3f', fac: 'shu', moves: ['qinglong', 'tuodao', 'weizhen', 'guagu'] },
    { id: 'zhangfei', name: '張飛', zi: '翼德', type: 'gen', str: 98, lead: 85, int: 30, agi: 76, col: '#3a3a44', fac: 'shu', moves: ['changban', 'shemao', 'yanren', 'zuinu'] },
    { id: 'zhaoyun', name: '趙雲', zi: '子龍', type: 'cav', str: 96, lead: 91, int: 76, agi: 94, col: '#5a6a7a', fac: 'shu', moves: ['qijin', 'longdan', 'bainiao', 'yishen'] },
    { id: 'machao', name: '馬超', zi: '孟起', type: 'cav', str: 95, lead: 85, int: 44, agi: 90, col: '#6a6e78', fac: 'shu', moves: ['xiliang', 'jinma', 'shenwei', 'tuzhen'] },
    { id: 'huangzhong', name: '黃忠', zi: '漢升', type: 'bow', str: 93, lead: 86, int: 60, agi: 74, col: '#7a6a40', fac: 'shu', moves: ['baibu', 'lianzhu', 'baodao', 'huoshi'] },
    { id: 'dianwei', name: '典韋', zi: '', type: 'gen', str: 97, lead: 78, int: 35, agi: 66, col: '#5a4030', fac: 'wei', moves: ['shuangji', 'elai', 'sheshen', 'kuangji'] },
    { id: 'xuchu', name: '許褚', zi: '仲康', type: 'gen', str: 97, lead: 78, int: 30, agi: 70, col: '#4a4a5a', fac: 'wei', moves: ['luoyi', 'huchi', 'libashan', 'huwei'] },
    { id: 'zhangliao', name: '張遼', zi: '文遠', type: 'cav', str: 95, lead: 95, int: 78, agi: 86, col: '#5a6070', fac: 'wei', moves: ['xiaoyao', 'babai', 'liaolai', 'tuxi'] },
    { id: 'xiahoudun', name: '夏侯惇', zi: '元讓', type: 'gen', str: 92, lead: 91, int: 58, agi: 74, col: '#4a5a8a', fac: 'wei', moves: ['bashi', 'ganglie', 'duyan', 'weiwu'] },
    { id: 'ganning', name: '甘寧', zi: '興霸', type: 'gen', str: 96, lead: 88, int: 64, agi: 92, col: '#7a3a3a', fac: 'wu', moves: ['baiqi', 'jinfan', 'lingdang', 'jiangshang'] },
    { id: 'taishici', name: '太史慈', zi: '子義', type: 'bow', str: 93, lead: 82, int: 64, agi: 82, col: '#7a4a3a', fac: 'wu', moves: ['shenting', 'liannu', 'xinyi', 'zhengxian'] },
    { id: 'sunce', name: '孫策', zi: '伯符', type: 'gen', str: 92, lead: 90, int: 70, agi: 84, col: '#8a4a3a', fac: 'wu', moves: ['xiaobawang', 'bawang', 'jiangdong', 'jiang'] },
    { id: 'zhouyu', name: '周瑜', zi: '公瑾', type: 'str', str: 70, lead: 94, int: 96, agi: 76, col: '#8a4048', fac: 'wu', moves: ['chibi', 'lianhuan', 'kurou', 'quwu'] },
    { id: 'zhuge', name: '諸葛亮', zi: '孔明', type: 'str', str: 40, lead: 92, int: 100, agi: 72, col: '#b8b2a0', fac: 'shu', moves: ['dongfeng', 'bazhen', 'kongcheng', 'huoji'] },
    { id: 'simayi', name: '司馬懿', zi: '仲達', type: 'str', str: 60, lead: 96, int: 98, agi: 70, col: '#3a3a50', fac: 'wei', moves: ['yingshi', 'tianlei', 'yinren', 'qimou'] },
  ];
  var TROOP = {'lvbu': 0.77, 'guanyu': 0.84, 'zhangfei': 0.89, 'zhaoyun': 0.75, 'machao': 0.89, 'huangzhong': 0.75, 'xuchu': 1.05, 'zhangliao': 0.91, 'xiahoudun': 0.86, 'ganning': 0.86, 'taishici': 0.85, 'sunce': 0.85, 'zhouyu': 0.79, 'zhuge': 0.79, 'simayi': 0.82, 'caocao': 0.88, 'xiahouyuan': 0.83, 'xuhuang': 1.08, 'yujin': 1.03, 'yuejin': 1.1, 'caoren': 1.01, 'pangde': 0.83, 'guojia': 0.74, 'xunyu': 1.07, 'jiaxu': 0.87, 'liubei': 0.73, 'weiyan': 0.93, 'jiangwei': 0.69, 'pangtong': 0.73, 'fazheng': 1.08, 'madai': 1.08, 'guanping': 1.04, 'huangyueying': 1.24, 'wangping': 0.95, 'yanyan': 0.96, 'sunquan': 0.78, 'luxun': 0.77, 'lvmeng': 0.99, 'huanggai': 0.8, 'zhoutai': 0.72, 'lusu': 0.83, 'lingtong': 1.06, 'chengpu': 0.92, 'sunshangxiang': 0.85, 'xusheng': 0.84, 'dingfeng': 1.06, 'yanliang': 1.02, 'wenchou': 0.97, 'huaxiong': 0.91, 'diaochan': 0.96, 'zhangjiao': 0.66, 'gaoshun': 0.93, 'chengong': 1.22, 'gongsunzan': 0.92, 'menghuo': 0.93, 'zhurong': 0.89, 'mateng': 0.99, 'zuoci': 1.17, 'huatuo': 0.78, 'caopi': 0.92, 'caozhi': 1.66, 'caozhang': 0.93, 'caohong': 1.11, 'caochun': 1.06, 'caozhen': 0.91, 'caoxiu': 0.95, 'xiahouba': 0.94, 'xiahoushang': 1.12, 'lidian': 1.13, 'manchong': 0.8, 'chengyu': 1.19, 'xunyou': 1.16, 'liuye': 0.86, 'jiangji': 0.88, 'chenqun': 0.75, 'zhongyao': 0.93, 'zhonghui': 0.66, 'haozhao': 1.14, 'wangshuang': 1.22, 'wenpin': 1.22, 'zangba': 1.12, 'guohuai': 0.97, 'simashi': 1.01, 'simazhao': 1.26, 'wangji': 1.05, 'zhugedan': 1.04, 'niujin': 1.12, 'wenqin': 1.12, 'zhenji': 1.23, 'wangyi': 1.16, 'xinxianying': 1.28, 'zhangbao': 1.09, 'guanxing': 0.91, 'guansuo': 1.09, 'guanyinping': 1.17, 'zhangxingcai': 1.11, 'maliang': 1.01, 'masu': 0.84, 'jiangwan': 1.07, 'feiyi': 1.4, 'dongyun': 1.33, 'huangquan': 1.1, 'liyan': 0.98, 'wuyi': 1.17, 'wuban': 0.93, 'liaohua': 0.87, 'zhoucang': 1.22, 'mizhu': 0.68, 'jianyong': 1.16, 'sunqian': 1.71, 'yiji': 1.25, 'chendao': 1.04, 'zhangyi': 1.04, 'zhangni': 0.96, 'mazhong': 0.76, 'dengzhi': 0.74, 'liufeng': 1.12, 'mengda': 1.17, 'huojun': 1.22, 'huoyi': 1.01, 'liushan': 1.28, 'yangyi': 1.21, 'zhugezhan': 1.15, 'xushu': 0.91, 'daqiao': 1.32, 'xiaoqiao': 0.95, 'zhugejin': 0.91, 'zhugeke': 1.34, 'zhangzhao': 1.04, 'zhanghong': 1.32, 'guyong': 1.07, 'buzhi': 0.94, 'yufan': 1.14, 'kanze': 1.09, 'zhuran': 0.97, 'zhuhuan': 1.03, 'panzhang': 1.12, 'handang': 0.81, 'jiangqin': 1.08, 'chenwu': 1.07, 'dongxi': 1.07, 'heqi': 0.95, 'quancong': 0.94, 'lvfan': 1.52, 'lukang': 0.68, 'luji': 1.4, 'zhuzhi': 1.07, 'sunshao': 0.98, 'sunhuan': 1.12, 'sunyi': 1.15, 'sundeng': 0.9, 'liuzan': 1.04, 'lvdai': 0.95, 'wucan': 1.06, 'luotong': 1.13, 'lingcao': 1.04, 'zhoufang': 1.37, 'bulianshi': 1.22, 'yuanshu': 1.01, 'liubiao': 0.95, 'liuzhang': 1.6, 'zhanglu': 1.01, 'zhangbaoh': 0.9, 'zhangliang': 0.97, 'guanhai': 1.09, 'hejin': 1.18, 'luzhi': 0.88, 'huangfusong': 0.9, 'zhujun': 1.09, 'dingyuan': 1.13, 'lijue': 1.06, 'guosi': 1.04, 'zhangji': 1.06, 'zhangxiu': 0.9, 'huche': 1.28, 'hansui': 1.03, 'yanxingx': 1.06, 'shenpei': 1.44, 'tianfeng': 1.57, 'jushou': 1.29, 'xuyou': 0.85, 'fengji': 1.69, 'guotu': 1.55, 'zhangyan': 1.08, 'taoqian': 0.77, 'liuyao': 1.41, 'yanbaihu': 1.15, 'wangyun': 1.35, 'caiyan': 0.91, 'simahui': 0.84, 'yuji': 0.77};
  GENS.push.apply(GENS, NEWG); GENS.push.apply(GENS, NEW2);
  GENS.forEach(function (x) { if (TROOP[x.id]) x.tp = TROOP[x.id]; if (!x.tb) { var t = (TR64[x.id] || 'yong,first').split(','); x.tb = t[0]; x.ts = t[1]; } });
  // 兵力：名氣大的武將帶的兵少一點，讓兩百人都有機會（數值由 tools/dueltune 跑出來）
  function troops(x) { return Math.round((1400 + x.lead * 17 + x.str * 6) * TYPE[x.type].hp * (x.tp || 1)); }
  function spr(x) { return x.sp || TYPE[x.type].sprite; }
  var GBY = {}; GENS.forEach(function (g) { GBY[g.id] = g; });
  var TYPE = {
    gen: { name: '步將', sprite: 'general', range: 1.15, hp: 1, spd: 0 },
    cav: { name: '騎將', sprite: 'heavycav', range: 1.25, hp: 1, spd: .9 },
    bow: { name: '弓將', sprite: 'horsearcher', range: 6.5, hp: .82, spd: .3 },
    str: { name: '謀士', sprite: 'strategist', range: 5.5, hp: .75, spd: 0 },
  };

  // ════════════════ 陣型（前方 = 面向敵軍）════════════════
  // pos：[離前線多遠, 上下位置]；相剋：鋒矢 > 鶴翼 > 長蛇 > 方圓 > 魚鱗 > 雁行 > 鋒矢（剋制對方 傷害 +10%）
  var FORMS = {
    fengshi: { name: '鋒矢陣', pos: [[0, 0], [1.6, -1.7], [1.6, 1.7], [3.3, -3], [3.3, 3]], mod: { atk: 1.12, def: .94 }, desc: '箭頭直插敵陣：攻擊 +12%，防禦 −6%', beats: 'heyi' },
    heyi: { name: '鶴翼陣', pos: [[2.6, 0], [1.3, -2.5], [1.3, 2.5], [0, -4.8], [0, 4.8]], mod: { ranged: 1.12, move: 1.05 }, desc: '兩翼包抄：遠程傷害 +12%、招式 +5%', beats: 'changshe' },
    changshe: { name: '長蛇陣', pos: [[0, -5], [0, -2.5], [0, 0], [0, 2.5], [0, 5]], mod: { spd: 1.18, cd: .92 }, desc: '一字排開：速度 +18%、招式冷卻 −8%', beats: 'fangyuan' },
    fangyuan: { name: '方圓陣', pos: [[0, 0], [1.5, -2.2], [1.5, 2.2], [3.4, -1.2], [3.4, 1.2]], mod: { def: 1.18, spd: .9 }, desc: '結圓固守：防禦 +18%，速度 −10%', beats: 'yulin' },
    yulin: { name: '魚鱗陣', pos: [[0, -1.2], [0, 1.2], [1.6, -2.7], [1.6, 2.7], [3.1, 0]], mod: { atk: 1.06, def: 1.06 }, desc: '層層疊進：攻擊、防禦各 +6%', beats: 'yanxing' },
    yanxing: { name: '雁行陣', pos: [[0, -4], [1.2, -2], [2.4, 0], [3.6, 2], [4.8, 4]], mod: { ranged: 1.18, def: .95 }, desc: '斜列展開：遠程傷害 +18%，防禦 −5%', beats: 'fengshi' },
    bagua: { name: '八卦陣', pos: [[1, 0], [0, -2.6], [0, 2.6], [2.6, -2.6], [2.6, 2.6]], mod: { atk: 1.06, def: 1.06, cd: .94 }, desc: '需要智力 95 以上的謀士：攻防 +6%、冷卻 −6%；不被剋制', need: 95 },
  };
  var FORM_KEYS = Object.keys(FORMS);

  // ════════════════ 地形 ════════════════
  var TERR = {
    plain: { name: '平原', ground: ['#6a7a48', '#64743f', '#70804c'], desc: '騎將攻擊 +15%、速度 +20%', cav: { atk: 1.15, spd: 1.2 } },
    hill: { name: '山地', ground: ['#7a7258', '#6e6650', '#847c60'], desc: '弓將射程 +30%、傷害 +15%；騎將速度 −25%', bow: { range: 1.3, atk: 1.15 }, cav: { spd: .75 } },
    forest: { name: '森林', ground: ['#4e6038', '#465832', '#566a3e'], desc: '火計類招式 ×1.4；騎將速度 −15%', fire: 1.4, cav: { spd: .85 } },
    river: { name: '江河', ground: ['#6a7458', '#646e52', '#707a5c'], desc: '中央是淺灘，涉水速度 −40%；江東武將攻擊 +15%；騎將速度 −20%', wu: { atk: 1.15 }, cav: { spd: .8 }, water: 1 },
    snow: { name: '雪原', ground: ['#a8acb0', '#a0a4a8', '#b0b4b6'], desc: '全軍速度 −15%；灼燒效果減半', all: { spd: .85 }, burn: .5 },
    city: { name: '城池', ground: ['#7a746a', '#726c62', '#827c72'], desc: '兩軍背後有城牆；謀士、弓將傷害 +12%', str: { atk: 1.12 }, bow: { atk: 1.12 } },
  };
  var TERR_KEYS = Object.keys(TERR);

  // ════════════════ 羈絆 ════════════════
  var BONDS = [
    { name: '五虎上將', ids: ['guanyu', 'zhangfei', 'zhaoyun', 'machao', 'huangzhong'], need: 3, desc: '3 人：攻擊 +8%；5 人：攻擊 +18%', fn: function (n) { return { atk: n >= 5 ? 1.18 : 1.08 }; } },
    { name: '桃園之義', ids: ['guanyu', 'zhangfei'], need: 2, desc: '關羽、張飛同隊：兵力 +10%', fn: function () { return { hp: 1.1 }; } },
    { name: '曹魏虎將', ids: ['dianwei', 'xuchu', 'zhangliao', 'xiahoudun'], need: 2, desc: '2 人以上：防禦 +10%；4 人：防禦 +20%', fn: function (n) { return { def: n >= 4 ? 1.2 : 1.1 }; } },
    { name: '江東英傑', ids: ['ganning', 'taishici', 'sunce', 'zhouyu'], need: 2, desc: '2 人以上：速度 +10%', fn: function () { return { spd: 1.1 }; } },
    { name: '臥龍冢虎', ids: ['zhuge', 'simayi'], need: 2, desc: '諸葛亮、司馬懿同隊：招式冷卻 −15%', fn: function () { return { cd: .85 }; } },
    { name: '既生瑜何生亮', ids: ['zhuge', 'zhouyu'], need: 2, desc: '諸葛亮、周瑜同隊：火計類招式 ×1.25', fn: function () { return { fire: 1.25 }; } },
    { name: '五子良將', ids: ['zhangliao', 'xuhuang', 'zhanghe', 'yujin', 'yuejin'], need: 3, desc: '3 人：攻防 +8%；5 人：攻防 +16%', fn: function (n) { var v = n >= 5 ? 1.16 : 1.08; return { atk: v, def: v }; } },
    { name: '曹氏宗親', ids: ['caocao', 'caoren', 'xiahoudun', 'xiahouyuan'], need: 2, desc: '2 人以上：兵力 +10%', fn: function () { return { hp: 1.1 }; } },
    { name: '魏國謀臣', ids: ['guojia', 'xunyu', 'jiaxu', 'simayi'], need: 2, desc: '2 人以上：招式冷卻 −12%', fn: function () { return { cd: .88 }; } },
    { name: '三顧茅廬', ids: ['liubei', 'zhuge'], need: 2, desc: '劉備、諸葛亮同隊：攻擊 +8%、冷卻 −10%', fn: function () { return { atk: 1.08, cd: .9 }; } },
    { name: '臥龍鳳雛', ids: ['zhuge', 'pangtong'], need: 2, desc: '諸葛亮、龐統同隊：火計類招式 ×1.3', fn: function () { return { fire: 1.3 }; } },
    { name: '神機夫婦', ids: ['zhuge', 'huangyueying'], need: 2, desc: '諸葛亮、黃月英同隊：防禦 +8%、遠程 +8%', fn: function () { return { def: 1.08, ranged: 1.08 }; } },
    { name: '蜀漢後繼', ids: ['jiangwei', 'weiyan', 'wangping', 'madai', 'guanping'], need: 2, desc: '2 人以上：攻擊 +8%', fn: function () { return { atk: 1.08 }; } },
    { name: '孫氏三代', ids: ['sunjian', 'sunce', 'sunquan', 'sunshangxiang'], need: 2, desc: '2 人：攻擊 +10%；3 人以上：攻擊 +18%', fn: function (n) { return { atk: n >= 3 ? 1.18 : 1.1 }; } },
    { name: '四大都督', ids: ['zhouyu', 'lusu', 'lvmeng', 'luxun'], need: 2, desc: '2 人以上：招式冷卻 −12%', fn: function () { return { cd: .88 }; } },
    { name: '江表虎臣', ids: ['chengpu', 'huanggai', 'zhoutai', 'lingtong', 'ganning', 'xusheng', 'dingfeng', 'taishici'], need: 3, desc: '3 人以上：攻擊 +10%、兵力 +6%', fn: function () { return { atk: 1.1, hp: 1.06 }; } },
    { name: '河北雙雄', ids: ['yuanshao', 'yanliang', 'wenchou'], need: 2, desc: '2 人以上：攻擊 +10%', fn: function () { return { atk: 1.1 }; } },
    { name: '西涼鐵騎', ids: ['mateng', 'machao', 'madai', 'pangde'], need: 2, desc: '2 人以上：速度 +12%', fn: function () { return { spd: 1.12 }; } },
    { name: '白馬銀槍', ids: ['gongsunzan', 'zhaoyun'], need: 2, desc: '公孫瓚、趙雲同隊：速度 +12%', fn: function () { return { spd: 1.12 }; } },
    { name: '南中蠻王', ids: ['menghuo', 'zhurong'], need: 2, desc: '孟獲、祝融同隊：兵力 +15%', fn: function () { return { hp: 1.15 }; } },
    { name: '呂布舊部', ids: ['lvbu', 'gaoshun', 'chengong', 'diaochan'], need: 2, desc: '2 人以上：攻擊 +10%', fn: function () { return { atk: 1.1 }; } },
    { name: '董卓之亂', ids: ['dongzhuo', 'huaxiong', 'lvbu'], need: 2, desc: '2 人以上：兵力 +10%', fn: function () { return { hp: 1.1 }; } },
    { name: '方外奇人', ids: ['zhangjiao', 'zuoci', 'huatuo'], need: 2, desc: '2 人以上：招式冷卻 −15%', fn: function () { return { cd: .85 }; } },
    { name: '人中呂布', ids: ['lvbu'], need: 1, desc: '呂布自身攻擊 +12%（只對呂布）', self: 'lvbu', fn: function () { return { atk: 1.12 }; } },
  ];
  function addIds(name, ids) { BONDS.forEach(function (b) { if (b.name === name) ids.forEach(function (i) { if (b.ids.indexOf(i) < 0) b.ids.push(i); }); }); }
  addIds('曹氏宗親', ['caopi', 'caozhang', 'caohong', 'caochun', 'caozhen', 'caoxiu', 'xiahouba', 'xiahoushang']);
  addIds('魏國謀臣', ['chengyu', 'xunyou', 'liuye', 'jiangji', 'chenqun', 'zhonghui', 'xinxianying']);
  addIds('蜀漢後繼', ['zhangbao', 'guanxing', 'guansuo', 'guanyinping', 'zhangxingcai', 'liaohua', 'zhangyi', 'zhangni', 'mazhong', 'huoyi', 'fuqian', 'zhugezhan']);
  addIds('孫氏三代', ['sunyi', 'sunshao', 'sunhuan', 'sundeng']);
  addIds('江表虎臣', ['chenwu', 'dongxi', 'panzhang', 'handang', 'jiangqin', 'zhuran', 'zhuhuan', 'lingcao']);
  addIds('河北雙雄', ['shenpei', 'tianfeng', 'jushou', 'xuyou', 'fengji', 'guotu']);
  addIds('西涼鐵騎', ['hansui', 'yanxingx']);
  addIds('董卓之亂', ['lijue', 'guosi', 'zhangji', 'zhangxiu']);
  addIds('方外奇人', ['yuji', 'simahui']);
  BONDS.splice(BONDS.length - 1, 0,
    { name: '黃巾三兄弟', ids: ['zhangjiao', 'zhangbaoh', 'zhangliang'], need: 2, desc: '2 人以上：攻擊 +8%、兵力 +8%', fn: function () { return { atk: 1.08, hp: 1.08 }; } },
    { name: '銅雀二喬', ids: ['daqiao', 'xiaoqiao'], need: 2, desc: '大喬、小喬同隊：招式冷卻 −12%', fn: function () { return { cd: .88 }; } },
    { name: '司馬一門', ids: ['simayi', 'simashi', 'simazhao'], need: 2, desc: '2 人以上：攻擊 +8%、防禦 +8%', fn: function () { return { atk: 1.08, def: 1.08 }; } },
    { name: '伐蜀雙雄', ids: ['dengai', 'zhonghui'], need: 2, desc: '鄧艾、鍾會同隊：速度 +12%', fn: function () { return { spd: 1.12 }; } },
    { name: '水鏡門生', ids: ['simahui', 'zhuge', 'pangtong', 'xushu'], need: 2, desc: '2 人以上：招式冷卻 −10%', fn: function () { return { cd: .9 }; } },
    { name: '東吳文臣', ids: ['zhangzhao', 'zhanghong', 'guyong', 'buzhi', 'yufan', 'kanze', 'zhugejin', 'lusu'], need: 2, desc: '2 人以上：兵力 +8%', fn: function () { return { hp: 1.08 }; } },
    { name: '蜀漢四相', ids: ['zhuge', 'jiangwan', 'feiyi', 'dongyun'], need: 2, desc: '2 人以上：防禦 +10%', fn: function () { return { def: 1.1 }; } },
    { name: '漢末名將', ids: ['luzhi', 'huangfusong', 'zhujun'], need: 2, desc: '2 人以上：攻擊 +10%', fn: function () { return { atk: 1.1 }; } }
  );
  function bondsOf(ids) {
    var out = [];
    BONDS.forEach(function (b) { var n = b.ids.filter(function (i) { return ids.indexOf(i) >= 0; }).length; if (n >= b.need) out.push({ b: b, n: n, mod: b.fn(n) }); });
    return out;
  }
  // 招式連攜：隊伍裡有人施加某狀態、又有人對該狀態加倍
  var STN = { stun: '暈眩', weak: '破甲', burn: '灼燒', slow: '緩速' };
  function combosOf(team) {
    var give = {}, take = {}, out = [];
    team.forEach(function (m) { m.load.forEach(function (id) { var x = MV[id]; for (var k in (x.fx || {})) (give[k] = give[k] || []).push(m.g.name + '「' + x.name + '」'); for (var v in (x.vs || {})) (take[v] = take[v] || []).push(m.g.name + '「' + x.name + '」×' + x.vs[v]); }); });
    for (var s in take) if (give[s]) out.push({ s: s, txt: give[s][0] + ' 施加' + STN[s] + ' → ' + take[s].join('、') });
    return out;
  }

  // ════════════════ 狀態 ════════════════
  var Q = {
    open: false, phase: 'intro', pool: [], mine: [], cpu: [], turn: 0, order: [], round: 0, score: [0, 0], terrs: [],
    my: null, ai: null, units: [], fx: [], vfx: [], parts: [], nums: [], banner: null, freeze: 0, shake: 0, t: 0, speed: 1, log: [], result: null,
  };
  // 積木版：場地放大（長寬各 1.5 倍，面積約兩倍多）；SX、SY 是相對原本 32×18 的倍率
  var cv, g, W = 960, Hh = 540, FW = 48, FH = 27, TS = W / FW, SX = FW / 32, SY = FH / 18, R3on = false, ROT = false;
  // 轉過視角時，名字、兵力條、數字改成畫在 3D 位置投影到畫面的地方（字保持正的）
  function scr(x, y, h) { return Oath.D3.project(x, y, h); }
  function flat(fn) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); try { fn(); } finally { g.restore(); } }

  // ════════════════ 開啟／關閉 ════════════════
  function ensureOverlay() {
    if (!$('duel')) {
      var sec = document.createElement('section'); sec.id = 'duel'; sec.hidden = true;
      sec.innerHTML = '<canvas id="duel-cv" width="960" height="540"></canvas><div id="duel-ui"></div>';
      document.body.appendChild(sec);
      $('duel-ui').addEventListener('click', onClick);
      $('duel-ui').addEventListener('input', function (ev) { if (ev.target.id !== 'dsearch') return; Q.q = ev.target.value.trim(); var pos = ev.target.selectionStart; ui(); var el = $('dsearch'); if (el) { el.focus(); el.setSelectionRange(pos, pos); } });
    }
    cv = $('duel-cv'); g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  }
  Du.open = function () {
    ensureOverlay(); Q.skirm = null;
    cv = $('duel-cv'); g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
    $('duel').hidden = false; $('title').hidden = true;
    Q.open = true; Q.phase = 'intro'; Q.terr = 'plain'; Q.units = [];
    ui();
    if (!Q.raf) loop();
  };
  Du.close = function () {
    Q.open = false; $('duel').hidden = true; $('title').hidden = false;
  };
  function stats() { try { return JSON.parse(localStorage.getItem('sgcq3d-duel') || '{"w":0,"l":0}'); } catch (e) { return { w: 0, l: 0 }; } }
  function saveStats(win) { var s = stats(); if (win) s.w++; else s.l++; try { localStorage.setItem('sgcq3d-duel', JSON.stringify(s)); } catch (e) { /* 存不下就算了 */ } }

  // ════════════════ 選將 ════════════════
  // 蛇形選將：玩家、電腦、電腦、玩家、玩家、電腦、電腦、玩家、玩家、電腦（先後手隨機）
  function newMatch() {
    Q.pool = GENS.map(function (x) { return x.id; });
    Q.mine = []; Q.cpu = []; Q.score = [0, 0]; Q.round = 0; Q.log = []; Q.facPlan = [];
    var first = Math.random() < .5 ? 0 : 1;
    var base = [0, 1, 1, 0, 0, 1, 1, 0, 0, 1];
    Q.order = base.map(function (s) { return first === 0 ? s : 1 - s; });
    Q.turn = 0;
    var tk = TERR_KEYS.slice(); for (var i = tk.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0; var t = tk[i]; tk[i] = tk[j]; tk[j] = t; }
    Q.terrs = tk.slice(0, 5);
    Q.phase = 'draft'; Q.first = first;
    ui(); cpuDraftSoon();
  }
  function genValue(gid, mine) {
    var x = GBY[gid], v = x.str * .6 + x.lead * .45 + x.int * .25 + x.agi * .3;
    if (x.type === 'str') v = x.int * .8 + x.lead * .45 + 30;
    var types = mine.map(function (i) { return GBY[i].type; });
    var nStr = types.filter(function (t) { return t === 'str'; }).length, nRange = types.filter(function (t) { return t === 'bow' || t === 'str'; }).length;
    if (x.type === 'str' && nStr === 0) v += 12; if (x.type === 'str' && nStr >= 2) v -= 18;
    if ((x.type === 'bow' || x.type === 'str') && nRange >= 3) v -= 20;
    if ((x.type === 'gen' || x.type === 'cav') && mine.length - nRange >= 3 && nRange === 0) v -= 6;
    // 羈絆：差一人就成立的加分
    var after = bondsOf(mine.concat([gid])).length - bondsOf(mine).length; v += after * 8;
    return v + rnd(-6, 6);
  }
  function cpuDraftSoon() {
    if (Q.phase !== 'draft' || Q.turn >= Q.order.length || Q.order[Q.turn] !== 1) return;
    setTimeout(function () {
      if (Q.phase !== 'draft' || Q.order[Q.turn] !== 1) return;
      var best = null, bv = -1e9; Q.pool.forEach(function (id) { var v = genValue(id, Q.cpu); if (v > bv) { bv = v; best = id; } });
      takePick(best, 1);
    }, Du.fast ? 10 : 700);
  }
  function takePick(id, side) {
    Q.pool.splice(Q.pool.indexOf(id), 1);
    (side === 0 ? Q.mine : Q.cpu).push(id);
    sfx('pick');
    Q.turn++;
    if (Q.turn >= Q.order.length) { setupTeams(); Q.phase = 'prep'; prepView(); }
    ui(); cpuDraftSoon();
  }
  function setupTeams() {
    function team(ids) { return ids.map(function (id) { var x = GBY[id]; return { g: x, load: x.moves.slice(0, 2) }; }); }
    Q.my = { team: team(Q.mine), form: 'yulin' };
    Q.ai = { team: team(Q.cpu), form: 'yulin' };
  }

  // ════════════════ 電腦配陣 ════════════════
  function cpuPrep() {
    var terr = TERR[Q.terrs[Q.round]], tk = Q.terrs[Q.round];
    Q.ai.team.forEach(function (m) {
      var sc = m.g.moves.map(function (id) {
        var x = MV[id], v = (x.pow || 1.6) + rnd(0, .8);
        if (x.t && x.t[tk]) v += 1.2; if (x.tag === 'fire' && terr.fire) v += 1; if (x.tag === 'fire' && terr.burn) v -= .8;
        if (x.kind === 'roar' || x.kind === 'slowall') v += .6;
        return { id: id, v: v };
      }).sort(function (a, b) { return b.v - a.v; });
      m.load = [sc[0].id, sc[1].id];
    });
    // 陣型：遠程多用雁行／鶴翼，近戰多用鋒矢／魚鱗；偶爾猜玩家上一戰的陣型去剋
    var nR = Q.ai.team.filter(function (m) { return m.g.type === 'bow' || m.g.type === 'str'; }).length;
    var cands = nR >= 3 ? ['yanxing', 'heyi', 'fangyuan'] : nR >= 2 ? ['heyi', 'yulin', 'fangyuan', 'changshe'] : ['fengshi', 'yulin', 'changshe'];
    if (Q.ai.team.some(function (m) { return m.g.type === 'str' && m.g.int >= 95; }) && Math.random() < .3) cands.push('bagua');
    if (Q.lastMyForm && Math.random() < .45) { for (var k in FORMS) if (FORMS[k].beats === Q.lastMyForm) { cands = [k]; break; } }
    Q.ai.form = pick(cands);
    // 近戰排前面、遠程排後面
    Q.ai.team.sort(function (a, b) { var r = function (m) { return m.g.type === 'bow' || m.g.type === 'str' ? 1 : 0; }; return r(a) - r(b) || b.g.lead - a.g.lead; });
  }
  function formOK(side, fk) { var F = FORMS[fk]; if (!F.need) return true; return side.team.some(function (m) { return m.g.type === 'str' && m.g.int >= F.need; }); }

  // ════════════════ 戰鬥：建立單位 ════════════════
  function modsFor(side, foe, m) {
    var tk = Q.terrs[Q.round], T = TERR[tk], F = FORMS[side.form], md = { atk: 1, def: 1, spd: 1, cd: 1, hp: 1, range: 1, ranged: 1, move: 1, fire: 1 };
    function mul(o) { for (var k in o) md[k] = (md[k] || 1) * o[k]; }
    mul(F.mod);
    if (F.beats === foe.form) mul({ atk: 1.1, move: 1.0 });
    var ty = m.g.type; if (T[ty]) mul(T[ty]); if (T.all) mul(T.all); if (T.wu && m.g.fac === 'wu') mul(T.wu); if (T.fire) md.fire *= T.fire;
    bondsOf(side.team.map(function (x) { return x.g.id; })).forEach(function (b) { if (!b.b.self || b.b.self === m.g.id) mul(b.mod); });
    var tb = TRB[m.g.tb]; if (tb && tb.self) { if (!tb.terr || tb.terr === tk) mul(tb.self); else if (tb.base) mul(tb.base); }
    side.team.forEach(function (x) { var t2 = TRB[x.g.tb]; if (t2 && t2.team) mul(t2.team); });
    return md;
  }
  function makeUnits() {
    Q.units = []; Q.fx = []; Q.nums = []; Q.vfx = []; Q.parts = []; Q.dim = 0; Q.t = 0; Q.freeze = 0; Q.shake = 0;
    [Q.my, Q.ai].forEach(function (side, s) {
      var foe = s === 0 ? Q.ai : Q.my, F = FORMS[side.form];
      side.team.forEach(function (m, i) {
        var x = m.g, ty = TYPE[x.type], md = modsFor(side, foe, m);
        var tp = x.tp || 1, hp = troops(x) * md.hp; md.atk *= Math.sqrt(tp);
        var p = F.pos[i], fx = s === 0 ? FW / 2 - (6 + p[0]) * 1.3 : FW / 2 + (6 + p[0]) * 1.3, fy = FH / 2 + p[1] * 1.25;
        Q.units.push({
          g: x, side: s, slot: i, x: fx, y: fy, hx: fx, hy: fy, hp: hp, max: hp, md: md, ty: ty,
          range: ty.range * (x.type === 'bow' || x.type === 'str' ? md.range : 1),
          spd: (1.5 + x.agi / 70 + ty.spd) * md.spd, aCd: 1.3 - x.agi / 500, atkT: rnd(0, .6),
          moves: m.load.map(function (id) { return { m: MV[id], t: MV[id].cd * rnd(.12, .28) }; }),
          st: {}, buf: [], shield: 0, target: null, face: s === 0 ? 1 : -1, anim: 0, lunge: 0, flash: 0, dmg: 0, dead: 0, mvAnim: 0,
          img: null,
        });
      });
    });
    Q.units.forEach(function (u) {
      u.tr = {}; u.tr[u.g.ts] = 1; u.medT = 3; u.guardT = 5;
      if (u.tr.first) u.moves.forEach(function (m) { m.t = .4; });
      if (u.tr.rush) u.buf.push({ k: { spd: 1.4, atk: 1.1 }, t: 6 });
    });
    Q.units.forEach(function (u) { u.sp = spr(u.g); u.img = [S.spriteImg(u.sp, { a: u.g.col, b: '#c8a858' }, 0, false), S.spriteImg(u.sp, { a: u.g.col, b: '#c8a858' }, 1, false), S.spriteImg(u.sp, { a: u.g.col, b: '#c8a858' }, 0, true), S.spriteImg(u.sp, { a: u.g.col, b: '#c8a858' }, 1, true)]; u.hurt = [S.spriteImg(u.sp, { a: u.g.col, b: '#c8a858' }, 0, false, '#a83a2a'), S.spriteImg(u.sp, { a: u.g.col, b: '#c8a858' }, 0, true, '#a83a2a')]; });
    initFacs(); buildField();
  }
  function trAtk(u) { var m = 1; if (u.tr.fury) m *= 1 + .35 * (1 - u.hp / u.max); if (u.tr.backwater && u.hp < u.max * .4) m *= 1.25; return m; }
  function trSpd(u) { return u.tr.backwater && u.hp < u.max * .4 ? 1.15 : 1; }
  function alive(s) { return Q.units.filter(function (u) { return u.side === s && u.hp > 0; }); }
  function foesOf(u) { return Q.units.filter(function (v) { return v.side !== u.side && v.hp > 0; }); }
  function alliesOf(u) { return Q.units.filter(function (v) { return v.side === u.side && v.hp > 0; }); }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function nearest(u, list) { var b = null, bd = 1e9; list.forEach(function (v) { var d = dist(u, v); if (d < bd) { bd = d; b = v; } }); return b; }
  function buf(u, k) { var v = 1; u.buf.forEach(function (b) { if (b.k[k] != null) v *= b.k[k]; }); return v; }
  function stA(u, k) { return u.st[k] > 0; }
  function wind(side) { return Q.units.some(function (u) { return u.side === side && u.hp > 0 && u.windT > 0; }); }

  // ════════════════ 傷害 ════════════════
  function hit(a, t, amt, o) {
    if (t.hp <= 0) return 0;
    o = o || {};
    var def = t.g.lead * t.md.def * buf(t, 'def') * (stA(t, 'weak') ? .65 : 1);
    var d = amt * 100 / (55 + def * .7);
    if (o.int) d = amt * 100 / (60 + (t.g.int * .35 + t.g.lead * .4) * t.md.def * (stA(t, 'weak') ? .7 : 1));
    if (o.vs) for (var k in o.vs) if (k === 'low' ? t.hp < t.max * .35 : stA(t, k)) { d *= o.vs[k]; o.combo = 1; }
    if (a.tr) {
      if (o.normal && t.tr && t.tr.evade && Math.random() < .15) { Q.nums.push({ x: t.x, y: t.y - 1.6, txt: '閃避', t: 0, col: '#a8b8c8' }); t.dodgeT = Q.t; return 0; }
      if (a.tr.execute && t.hp < t.max * .35) d *= 1.3;
      if (Q.units.some(function (v) { return v.hp > 0 && v.tr && v.tr.press && v.side !== a.side && dist(v, a) < 2.2; })) d *= .9;
    }
    if (o.skill && t.tr && t.tr.iron) d *= .8;
    d *= rnd(.9, 1.1);
    if (t.shield > 0) { var ab = Math.min(t.shield, d); t.shield -= ab; d -= ab; }
    d = Math.max(1, Math.round(d));
    t.hp -= d; a.dmg += d; t.flash = .18; t.hitT = Q.t; t.hitDir = t.x > a.x ? 1 : t.x < a.x ? -1 : -(t.face || 1); t.hitBig = !!o.big || d > t.max * .12;
    if (o.drain && a.hp > 0) { var dr = d * o.drain; a.hp = Math.min(a.max, a.hp + dr); }
    if (o.normal && a.tr && a.tr.drain && a.hp > 0) a.hp = Math.min(a.max, a.hp + d * .15);
    if (t.tr && t.tr.thorns && a.tr && a !== t && !o.dot && a.hp > 0) a.hp = Math.max(1, a.hp - d * .15);
    if (t.tr && t.tr.undying && !t.udUsed && t.hp < t.max * .2) { t.udUsed = 1; t.hp = Math.max(t.hp, 0) + t.max * .35; Q.nums.push({ x: t.x, y: t.y - 2.2, txt: '不屈！', t: 0, col: '#d8b060', big: 1 }); if (!Du.noFx) fxSelf(t, { kind: 'selfheal' }, 1.5); }
    var th = 0; t.buf.forEach(function (bb) { if (bb.k.thorns) th += bb.k.thorns; });
    if (th && a !== t && !o.dot && a.hp > 0) a.hp = Math.max(1, a.hp - d * th);
    Q.nums.push({ x: t.x + rnd(-.2, .2), y: t.y - 1.3, v: d, t: 0, big: !!o.big, combo: !!o.combo, col: o.dot ? '#c8803a' : t.side === 0 ? '#e09078' : '#e8dcb8' });
    if (o.combo) Q.nums.push({ x: t.x, y: t.y - 1.9, txt: '連攜！', t: 0, col: '#d8b060' });
    if (!o.dot && Q.facs && !o.fac) powderCheck(t.x, t.y, .2);
    if (!o.dot) { var dir = t.x > a.x ? 1 : -1; t.kx = (o.knock || .18) * dir; }
    if (t.hp <= 0) {
      if (a.tr) a.kills = (a.kills || 0) + 1;
      t.hp = 0; t.dead = 1; t.dieDir = t.hitDir; t.dieBig = t.hitBig; Q.fx.push({ k: 'puff', x: t.x, y: t.y, t: 0, life: .6 }); sfx('die');
      Q.units.forEach(function (v) { if (v.hp > 0 && v.side === t.side && v.tr && v.tr.revenge) { v.buf.push({ k: { atk: 1.15 }, t: 999 }); Q.nums.push({ x: v.x, y: v.y - 2, txt: '復仇', t: 0, col: '#c88a6a' }); } });
    } else if (o.normal && t.tr && t.tr.counter && a.tr && a.range < 2 && a.hp > 0 && Math.random() < .3) {
      Q.nums.push({ x: t.x, y: t.y - 2, txt: '反擊', t: 0, col: '#c8b070' }); hit(t, a, t.g.str * 1.1 * t.md.atk, { knock: .25 });
    }
    return d;
  }
  function applyFx(t, fx, src) {
    if (!fx || t.hp <= 0) return;
    for (var k in fx) {
      if (k === 'stun' && t.immune > 0) continue;
      var d = fx[k]; if (k === 'burn') { t.burnSrc = src; }
      if (src && src.tr && src.tr.strategist) d *= 1.3;
      if (k === 'stun' && t.tr && t.tr.steady) d *= .5;
      t.st[k] = Math.max(t.st[k] || 0, d);
      Q.nums.push({ x: t.x, y: t.y - 1.6 - Object.keys(fx).indexOf(k) * .4, txt: STN[k] || k, t: 0, col: { stun: '#c8b870', weak: '#b08a70', burn: '#c87a40', slow: '#8aa0b8' }[k] || '#c8c0a8' });
    }
  }
  function stop(sec, amp) { Q.freeze = Math.max(Q.freeze, sec); Q.shake = Math.max(Q.shake, amp); }

  // ════════════════ 絕招特效（靈氣陣、劍氣、範圍）════════════════
  // Q.vfx：一個個特效（可延遲 delay 秒出現）；Q.parts：小粒子。顏色一律壓低彩度，不用發光白。
  var FL = .45;
  function mix(a, b, k) { var p = function (h, i) { return parseInt(h.substr(1 + i * 2, 2), 16); }; var o = '#'; for (var i = 0; i < 3; i++) { var v = Math.round(p(a, i) * (1 - k) + p(b, i) * k); o += (v < 16 ? '0' : '') + v.toString(16); } return o; }
  function qcol(u, x) {
    if (x && x.tag === 'fire') return '#c0703a';
    if (x && (x.kind === 'heal' || x.kind === 'selfheal')) return '#8aa878';
    if (x && x.st === 'int') return '#9088b8';
    return mix(u.g.col, '#c8b48a', .55);
  }
  function V(o) { o.t = 0; o.delay = o.delay || 0; Q.vfx.push(o); return o; }
  function P(x, y, z, vx, vy, vz, col, life, s, sh, gr) { if (Q.parts.length < 1400) Q.parts.push({ x: x, y: y, z: z, vx: vx, vy: vy, vz: vz, col: col, life: life, t: 0, s: s || 3, sh: sh, gr: gr == null ? 0 : gr }); }
  function motes(x, y, n, col, r, up) { for (var i = 0; i < n; i++) { var a = rnd(0, 6.28), rr = rnd(0, r || .8); P(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .5, rnd(0, 10), 0, 0, rnd(40, 90) * (up || 1), col, rnd(.5, 1), 3); } }
  function sparks(x, y, n, col, sp) { for (var i = 0; i < n; i++) { var a = rnd(0, 6.28), v = rnd(2, 6) * (sp || 1); P(x, y, 22, Math.cos(a) * v, Math.sin(a) * v * .5, rnd(20, 120), col, rnd(.25, .5), 2, 'streak', 260); } }
  function dust(x, y, n, sp) { for (var i = 0; i < n; i++) { var a = rnd(0, 6.28), v = rnd(.5, 2.5) * (sp || 1); P(x, y, 2, Math.cos(a) * v, Math.sin(a) * v * .5, rnd(5, 30), pick(['#8a8068', '#7a705a', '#968c72']), rnd(.4, .8), 4); } }
  function castFx(u, x) {
    var col = qcol(u, x), big = x.cd >= 13;
    V({ k: 'circle', x: u.x, y: u.y, r: big ? 2 : 1.5, col: col, life: big ? 1.1 : .8 });
    motes(u.x, u.y, big ? 22 : 12, col, 1.1);
    if (big) Q.dim = Math.max(Q.dim || 0, .3);
  }
  function fxStrike(u, c, x) {
    var col = qcol(u, x);
    V({ k: 'qi', x: u.x, y: u.y, x2: c.x, y2: c.y, col: col, life: .3 });
    V({ k: 'xslash', x: c.x, y: c.y, col: col, life: .6, delay: .16, rot: rnd(-.3, .3) });
    V({ k: 'shock', x: c.x, y: c.y, r: 1.2, col: col, life: .4, delay: .14 });
    V({ k: 'crack', x: c.x, y: c.y, life: 1.2, delay: .14, seed: Math.random() * 1e4 });
    setTimeout0(function () { sparks(c.x, c.y, 16, col); }, .14);
  }
  // 粒子的延遲出現：用一個不畫的特效來排程
  function setTimeout0(fn, d) { V({ k: 'call', fn: fn, life: .01, delay: d }); }
  function fxSweep(u, x) {
    var col = qcol(u, x);
    V({ k: 'whirl', u: u, r: x.r, col: col, life: .7 });
    V({ k: 'shock', x: u.x, y: u.y, r: x.r, col: col, life: .5, delay: .1 });
    V({ k: 'crack', x: u.x, y: u.y, life: 1.3, seed: Math.random() * 1e4, big: 1 });
    dust(u.x, u.y, 18, 1.6);
  }
  function fxRoar(u, x) {
    var col = qcol(u, x);
    for (var i = 0; i < 3; i++) V({ k: 'shock', x: u.x, y: u.y, r: x.r * (1 - i * .15), col: col, life: .55, delay: i * .12, w: 10 });
    V({ k: 'roar', u: u, col: col, life: .6 });
    dust(u.x, u.y, 26, 2.4);
  }
  function fxCharge(u, ox, oy, far, x) {
    var col = qcol(u, x), img = u.img[u.face < 0 ? 3 : 1];
    for (var i = 1; i <= 6; i++) { var k = i / 7; V({ k: 'ghost', x: ox + (u.x - ox) * k, y: oy + (u.y - oy) * k, img: img, col: col, life: .5, delay: k * .1 }); }
    V({ k: 'beam', x: ox, y: oy, x2: u.x, y2: u.y, col: col, life: .4, w: 26, z: 14 });
    for (var j = 0; j < 20; j++) { var kk = Math.random(); P(ox + (u.x - ox) * kk, oy + (u.y - oy) * kk, 2, rnd(-.6, .6), rnd(-.4, .4), rnd(10, 40), '#8a8068', rnd(.4, .8), 4); }
    V({ k: 'burst', x: far.x, y: far.y, col: col, life: .4, n: 10, len: 46 });
    V({ k: 'xslash', x: far.x, y: far.y, col: col, life: .4, delay: .05, rot: 0 });
    sparks(far.x, far.y, 18, col, 1.3);
  }
  function fxPierce(u, ex, ey, x) {
    var col = qcol(u, x);
    V({ k: 'beam', x: u.x, y: u.y, x2: ex, y2: ey, col: col, life: .65, w: 34, z: 22, tip: 1 });
    V({ k: 'qi', x: u.x, y: u.y, x2: ex, y2: ey, col: col, life: .3, straight: 1 });
    for (var i = 0; i < 14; i++) { var k = Math.random(); P(u.x + (ex - u.x) * k, u.y + (ey - u.y) * k, 22, (ex - u.x) * .4, (ey - u.y) * .4, rnd(-10, 30), col, rnd(.2, .45), 2, 'streak', 0); }
  }
  function fxArea(u, px0, py0, x) {
    var col = qcol(u, x), r = x.r || 2, fire = x.kind === 'fire' || x.tag === 'fire';
    V({ k: 'zone', x: px0, y: py0, r: r, col: fire ? '#a85a30' : '#8a7a5a', life: fire ? 1.4 : 1 });
    if (fire) {
      V({ k: 'flames', x: px0, y: py0, r: r, life: 1.4, delay: x.kind === 'fire' ? .05 : .25, seed: Math.random() * 1e4 });
      V({ k: 'shock', x: px0, y: py0, r: r, col: '#b8683a', life: .5, delay: .1, w: 8 });
    }
    if (x.kind === 'volley') for (var i = 0; i < 46; i++) {
      var a = rnd(0, 6.28), rr = Math.sqrt(Math.random()) * r;
      (function (ax, ay, d) { setTimeout0(function () { P(ax - 1.4 * u.face, ay, 140, 1.4 * u.face / .25, 0, -560, fire ? '#a05a30' : '#3e3224', .25, 3, 'arrow', 0); }, d); setTimeout0(function () { dust(ax, ay, 2, .6); }, d + .25); })(px0 + Math.cos(a) * rr, py0 + Math.sin(a) * rr * .6, rnd(0, .3));
    }
    else for (var j = 0; j < 30; j++) { var a2 = rnd(0, 6.28), r2 = Math.sqrt(Math.random()) * r; P(px0 + Math.cos(a2) * r2, py0 + Math.sin(a2) * r2 * .6, rnd(0, 20), 0, 0, rnd(30, 80), pick(['#b85a2a', '#c87a3a', '#8a3a20']), rnd(.6, 1.2), 3); }
  }
  function fxThunder(u, v, x, i) {
    V({ k: 'cloud', x: v.x, y: v.y, life: .9, delay: i * .08 });
    V({ k: 'bolt2', x: v.x, y: v.y, life: .45, delay: .15 + i * .08, pts: boltPts() });
    V({ k: 'shock', x: v.x, y: v.y, r: 1.1, col: '#8a86a8', life: .4, delay: .15 + i * .08 });
    V({ k: 'crack', x: v.x, y: v.y, life: 1.2, delay: .15 + i * .08, seed: Math.random() * 1e4 });
    (function (vx, vy, d) { setTimeout0(function () { sparks(vx, vy, 12, '#a8a4c0', 1.2); }, d); })(v.x, v.y, .15 + i * .08);
  }
  function boltPts() {
    var main = [], y = -1, x = 0; for (var s = 0; s <= 8; s++) { main.push([x, s / 8]); x += rnd(-14, 14); }
    var br = []; for (var b = 0; b < 2; b++) { var st = 2 + ((Math.random() * 4) | 0), p = main[st], arr = [[p[0], p[1]]], bx = p[0]; for (var q = 1; q <= 3; q++) { bx += rnd(-18, 18) + (b ? 10 : -10); arr.push([bx, p[1] + q * .07]); } br.push(arr); }
    return { main: main, br: br };
  }
  function fxSnipe(u, sn, x) {
    var col = qcol(u, x);
    V({ k: 'beam', x: u.x, y: u.y, x2: sn.x, y2: sn.y, col: col, life: .55, w: 16, z: 24, tip: 1 });
    V({ k: 'circle', x: sn.x, y: sn.y, r: .9, col: '#9a6a50', life: .5 });
    V({ k: 'burst', x: sn.x, y: sn.y, col: col, life: .35, n: 8, len: 36, delay: .06 });
    sparks(sn.x, sn.y, 12, col);
  }
  function fxSelf(u, x, dur) {
    var col = qcol(u, x);
    V({ k: 'pillar', u: u, col: col, life: Math.min(dur || 2, 8) });
    V({ k: 'shock', x: u.x, y: u.y, r: 1.6, col: col, life: .5, w: 8 });
    motes(u.x, u.y, 26, col, .7, 1.6);
  }
  function fxTeam(u, al, x) {
    var col = x.kind === 'guard' ? '#8098b0' : x.kind === 'wind' ? '#8aa898' : x.kind === 'heal' ? '#8aa878' : '#c0965a';
    V({ k: 'circle', x: u.x, y: u.y, r: 3, col: col, life: 1.3 });
    al.forEach(function (v, i) {
      V({ k: 'circle', x: v.x, y: v.y, r: 1.1, col: col, life: 1, delay: .1 + i * .06 });
      if (x.kind === 'guard') V({ k: 'hex', u: v, col: col, life: 1.4, delay: .15 + i * .06 });
      (function (vx, vy, d) { setTimeout0(function () { motes(vx, vy, 10, col, .6, 1.2); }, d); })(v.x, v.y, .1 + i * .06);
    });
    if (x.kind === 'wind') V({ k: 'windfield', side: u.side, life: 2.4, col: col });
  }
  function fxFoes(u, fs, x) {
    var col = x.kind === 'confuse' ? '#9080a8' : '#7a7468';
    if (x.kind === 'slowall') {
      V({ k: 'chain', list: fs.slice(), life: 1.6, col: '#7a7060' });
      fs.forEach(function (v, i) { V({ k: 'circle', x: v.x, y: v.y, r: 1, col: '#6a6458', life: 1, delay: i * .05, rev: 1 }); });
      V({ k: 'wave', side: u.side, t: 0, life: .7 });
    } else fs.forEach(function (v) { V({ k: 'spiral', u: v, col: col, life: x.dur || 2 }); V({ k: 'circle', x: v.x, y: v.y, r: 1, col: col, life: .9, rev: 1 }); });
  }

  // ─── 畫特效 ───
  function ell(cx, cy, r) { g.beginPath(); g.ellipse(cx, cy, r, r * FL, 0, 0, Math.PI * 2); }
  function drawVfx(dt, ground) {
    Q.vfx = Q.vfx.filter(function (f) {
      if (f.ground == null) f.ground = /^(circle|zone|crack|shock|flames0)$/.test(f.k);
      if (f.ground !== ground) return true;
      f.t += dt; var tt = f.t - f.delay; if (tt < 0) return true;
      var k = tt / f.life; if (k >= 1) return false;
      if (f.k === 'call') { f.fn(); return false; }
      g.save(); vfx1(f, k, tt); g.restore(); return true;
    });
  }
  function vfx1(f, k, tt) {
    var e = 1 - Math.pow(1 - Math.min(1, k * 2.5), 3), fade = Math.min(1, tt * 10) * (1 - k);
    var X = f.x != null ? px(f.x) : 0, Y = f.y != null ? px(f.y) : 0;
    switch (f.k) {
      case 'circle': {
        var r = px(f.r) * (.3 + .7 * e), rot = (f.rev ? -1 : 1) * tt * 1.6 + (f.x || 0);
        g.globalAlpha = Math.min(1, tt * 6) * Math.pow(1 - k, .6) * .85;
        g.fillStyle = f.col; g.globalAlpha *= .18; ell(X, Y, r); g.fill(); g.globalAlpha /= .18;
        g.strokeStyle = f.col; g.lineWidth = 3; ell(X, Y, r); g.stroke();
        g.lineWidth = 1.5; ell(X, Y, r * .78); g.stroke();
        // 符文刻度
        for (var i = 0; i < 16; i++) { var a = rot + i / 16 * 6.283, c = Math.cos(a), s = Math.sin(a); g.fillStyle = f.col; g.fillRect(X + c * r * .89 - 2, Y + s * r * .89 * FL - 1.5, i % 2 ? 3 : 5, 3); }
        // 六芒星
        g.lineWidth = 1.5; g.beginPath();
        for (var t2 = 0; t2 < 2; t2++) for (var j = 0; j <= 3; j++) { var a2 = -rot * .7 + t2 * Math.PI / 3 + j * 2.094; var qx = X + Math.cos(a2) * r * .74, qy = Y + Math.sin(a2) * r * .74 * FL; if (j === 0) g.moveTo(qx, qy); else g.lineTo(qx, qy); }
        g.stroke();
        break;
      }
      case 'qi': {
        // 劍氣：月牙形，帶殘影
        var p = Math.min(1, k * 1.4), sx = px(f.x), sy = px(f.y) - 24, ex = px(f.x2), ey = px(f.y2) - 24, ang = Math.atan2(ey - sy, ex - sx);
        for (var g2 = 3; g2 >= 0; g2--) {
          var pp = Math.max(0, p - g2 * .09), cx = sx + (ex - sx) * pp, cy = sy + (ey - sy) * pp;
          g.save(); g.translate(cx, cy); g.rotate(ang); g.globalAlpha = (g2 ? .22 * (4 - g2) / 4 : .9) * (1 - Math.max(0, k - .7) / .3);
          var R = f.straight ? 26 : 42;
          g.fillStyle = f.col; g.beginPath(); g.arc(0, 0, R, -1.25, 1.25); g.arc(-R * .45, 0, R * .9, 1.05, -1.05, true); g.closePath(); if (!g2) { g.strokeStyle = 'rgba(20,16,12,.6)'; g.lineWidth = 3; g.stroke(); } g.fill();
          if (!g2) { g.strokeStyle = '#ddd0ac'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, R - 2, -.9, .9); g.stroke(); }
          g.restore();
        }
        break;
      }
      case 'xslash': {
        var cy2 = Y - 26, L = 100 * e, w = 15 * (1 - k * .8);
        g.translate(X, cy2); g.rotate(f.rot || 0); g.globalAlpha = fade;
        [.75, -.75].forEach(function (a, i) {
          g.save(); g.rotate(a); var ll = i ? L * Math.min(1, k * 3) : L;
          g.fillStyle = f.col; g.beginPath(); g.moveTo(-ll, 0); g.lineTo(0, -w); g.lineTo(ll, 0); g.lineTo(0, w); g.closePath(); g.strokeStyle = 'rgba(20,16,12,.6)'; g.lineWidth = 3; g.stroke(); g.fill();
          g.fillStyle = '#ddd0ac'; g.beginPath(); g.moveTo(-ll * .8, 0); g.lineTo(0, -w * .3); g.lineTo(ll * .8, 0); g.lineTo(0, w * .3); g.closePath(); g.fill();
          g.restore();
        });
        break;
      }
      case 'shock': { var r3 = px(f.r) * e; g.globalAlpha = 1 - k; g.strokeStyle = 'rgba(20,16,12,.5)'; g.lineWidth = (f.w || 10) * (1 - k) + 4; ell(X, Y, r3); g.stroke(); g.strokeStyle = f.col; g.lineWidth = (f.w || 10) * (1 - k) + 2; ell(X, Y, r3); g.stroke(); g.lineWidth = 2; ell(X, Y, r3 * .8); g.stroke(); g.globalAlpha *= .22; g.fillStyle = f.col; ell(X, Y, r3); g.fill(); break; }
      case 'crack': {
        var sd = f.seed; function rr() { sd = (sd * 9301 + 49297) % 233280; return sd / 233280; }
        g.globalAlpha = Math.min(1, tt * 8) * (1 - k) * .7; g.strokeStyle = '#3a3226'; g.lineWidth = 2;
        var nn = f.big ? 9 : 6; for (var c2 = 0; c2 < nn; c2++) { var a3 = c2 / nn * 6.28 + rr(), l = (f.big ? 50 : 30) * (.6 + rr() * .6), x0 = X, y0 = Y; g.beginPath(); g.moveTo(x0, y0); for (var s2 = 1; s2 <= 3; s2++) { x0 = X + Math.cos(a3 + (rr() - .5) * .6) * l * s2 / 3; y0 = Y + Math.sin(a3 + (rr() - .5) * .6) * l * s2 / 3 * FL; g.lineTo(x0, y0); } g.stroke(); }
        break;
      }
      case 'whirl': {
        var u = f.u, ux = px(u.x), uy = px(u.y) - 14, r4 = px(f.r) * (.5 + .5 * e);
        g.translate(ux, uy); g.scale(1, FL);
        for (var a4 = 0; a4 < 3; a4++) {
          var base = tt * 15 + a4 * 2.094;
          for (var seg = 0; seg < 6; seg++) { g.globalAlpha = fade * (1 - seg / 6); g.strokeStyle = seg < 2 ? '#ddd0ac' : f.col; g.lineWidth = (18 - seg * 2.4) / FL * .5; g.beginPath(); g.arc(0, 0, r4 * (1 - seg * .04), base - seg * .2 - .2, base - seg * .2); g.stroke(); }
        }
        break;
      }
      case 'roar': { var u2 = f.u; g.globalAlpha = 1 - k; g.strokeStyle = f.col; g.lineWidth = 5; for (var rr2 = 0; rr2 < 4; rr2++) { var R2 = 20 + rr2 * 14 + k * 50; g.beginPath(); g.arc(px(u2.x) + u2.face * 6, px(u2.y) - 40, R2, u2.face > 0 ? -.6 : Math.PI - .6, u2.face > 0 ? .6 : Math.PI + .6); g.stroke(); } break; }
      case 'ghost': { var im = f.img, w2 = im.width * 3, h2 = im.height * 3; g.globalAlpha = .45 * (1 - k); g.drawImage(im, X - w2 / 2, Y - h2 * (im.foot || 1), w2, h2); g.globalAlpha = .25 * (1 - k); g.fillStyle = f.col; g.fillRect(X - w2 / 2, Y - h2 * .6, w2, h2 * .5); break; }
      case 'beam': {
        var bx1 = X, by1 = Y - (f.z || 20), bx2 = px(f.x2), by2 = px(f.y2) - (f.z || 20), an = Math.atan2(by2 - by1, bx2 - bx1), ln = Math.hypot(bx2 - bx1, by2 - by1) * Math.min(1, k * 5), ww = f.w * (1 - k * .85);
        g.translate(bx1, by1); g.rotate(an); g.globalAlpha = fade;
        g.fillStyle = f.col; g.beginPath(); g.moveTo(0, -ww / 2); g.lineTo(ln, f.tip ? 0 : -ww / 4); g.lineTo(ln, f.tip ? 0 : ww / 4); g.lineTo(0, ww / 2); g.closePath(); g.strokeStyle = 'rgba(20,16,12,.6)'; g.lineWidth = 3; g.stroke(); g.fill();
        g.fillStyle = '#ddd0ac'; g.beginPath(); g.moveTo(0, -ww / 6); g.lineTo(ln, 0); g.lineTo(0, ww / 6); g.closePath(); g.fill();
        for (var sl = 0; sl < 5; sl++) { g.globalAlpha = fade * .5; g.fillStyle = f.col; g.fillRect(ln * ((sl * .23 + k * 2) % 1), (sl % 2 ? -1 : 1) * (ww * .6 + 4), 18, 2); }
        break;
      }
      case 'burst': { g.translate(X, Y - 24); g.globalAlpha = fade; g.fillStyle = f.col; for (var b2 = 0; b2 < f.n; b2++) { g.save(); g.rotate(b2 / f.n * 6.283 + .3); var LL = f.len * e; g.beginPath(); g.moveTo(8, -3 * (1 - k)); g.lineTo(LL, 0); g.lineTo(8, 3 * (1 - k)); g.closePath(); g.fill(); g.restore(); } break; }
      case 'zone': {
        var r5 = px(f.r); g.globalAlpha = Math.min(1, tt * 5) * (1 - k * k) * .8;
        g.fillStyle = f.col; g.globalAlpha *= .2; ell(X, Y, r5); g.fill(); g.globalAlpha /= .2;
        g.strokeStyle = f.col; g.lineWidth = 2; g.setLineDash([8, 6]); g.lineDashOffset = -tt * 40; ell(X, Y, r5); g.stroke(); g.setLineDash([]);
        for (var z = 0; z < 4; z++) { var az = z * 1.571 + tt; g.fillRect(X + Math.cos(az) * r5 - 3, Y + Math.sin(az) * r5 * FL - 3, 6, 6); }
        break;
      }
      case 'flames': {
        var sd2 = f.seed; function r6() { sd2 = (sd2 * 9301 + 49297) % 233280; return sd2 / 233280; }
        var R6 = px(f.r), life = Math.sin(Math.PI * Math.min(1, k * 1.1));
        for (var fl = 0; fl < 26; fl++) {
          var a6 = r6() * 6.28, d6 = Math.sqrt(r6()) * R6, fx = X + Math.cos(a6) * d6, fy = Y + Math.sin(a6) * d6 * FL, hh = (18 + r6() * 26) * life * (.8 + .2 * Math.sin(tt * 18 + fl)), ww2 = 7 + r6() * 6;
          [['#7a3420', 1], ['#b05a2a', .7], ['#c8843a', .4]].forEach(function (L2) { g.fillStyle = L2[0]; g.globalAlpha = .9; g.beginPath(); g.moveTo(fx - ww2 * L2[1], fy); g.quadraticCurveTo(fx - ww2 * L2[1] * .6, fy - hh * L2[1] * .5, fx + Math.sin(tt * 9 + fl) * 4, fy - hh * L2[1]); g.quadraticCurveTo(fx + ww2 * L2[1] * .6, fy - hh * L2[1] * .5, fx + ww2 * L2[1], fy); g.closePath(); g.fill(); });
        }
        if (Math.random() < .7) P(f.x + rnd(-f.r, f.r), f.y + rnd(-f.r, f.r) * .5, rnd(10, 40), rnd(-.3, .3), 0, rnd(40, 90), pick(['#c87a3a', '#a85a2a']), rnd(.4, .8), 2);
        if (Math.random() < .35) P(f.x + rnd(-f.r, f.r), f.y + rnd(-f.r, f.r) * .5, 40, 0, 0, 30, 'rgba(70,62,54,.5)', 1.2, 10);
        break;
      }
      case 'cloud': { g.globalAlpha = Math.min(1, tt * 4) * (1 - k) * .7; g.fillStyle = '#34323e'; for (var cl = 0; cl < 5; cl++) { g.beginPath(); g.ellipse(X - 40 + cl * 20, 60 + Math.sin(cl * 2) * 6, 26, 12, 0, 0, 6.283); g.fill(); } break; }
      case 'bolt2': {
        var top = 60, bot = Y - 10, draw = function (arr, wd) { g.beginPath(); arr.forEach(function (p2, i) { var yy = top + (bot - top) * p2[1], xx = X + p2[0]; if (i) g.lineTo(xx, yy); else g.moveTo(xx, yy); }); g.stroke(); };
        var fl2 = k < .2 || (k > .35 && k < .45) ? 1 : .5;
        g.globalAlpha = (1 - k) * fl2; g.strokeStyle = '#7a76a0'; g.lineWidth = 9; draw(f.pts.main); g.strokeStyle = '#b4b0cc'; g.lineWidth = 4; draw(f.pts.main); g.strokeStyle = '#d4d0dc'; g.lineWidth = 1.5; draw(f.pts.main);
        g.strokeStyle = '#9a96b8'; g.lineWidth = 2; f.pts.br.forEach(function (b) { draw(b); });
        if (k < .15) { g.globalAlpha = .15; g.fillStyle = '#b4b0cc'; g.fillRect(0, 0, W, Hh); }
        break;
      }
      case 'pillar': {
        var u3 = f.u; if (u3.hp <= 0) break; var x3 = px(u3.x), y3 = px(u3.y), str = tt < .5 ? 1 : .6 + .12 * Math.sin(tt * 6);
        g.globalAlpha = str * .5; g.strokeStyle = f.col; g.lineWidth = 2; ell(x3, y3, 22 + Math.sin(tt * 5) * 2); g.stroke();
        for (var pl = 0; pl < 7; pl++) { var ph = (tt * 1.6 + pl / 7) % 1, ox = Math.sin(tt * 3 + pl * 1.7) * 16, hh2 = 26 + pl % 3 * 10; g.globalAlpha = str * (1 - ph); g.fillStyle = f.col; g.fillRect(x3 + ox - 2.5, y3 - 8 - ph * 80, 5, hh2 * (1 - ph)); }
        if (tt < .5) { var bk2 = 1 - tt / .5; g.globalAlpha = bk2 * .55; g.fillStyle = f.col; g.beginPath(); g.moveTo(x3 - 24, y3); g.quadraticCurveTo(x3 - 30 * bk2, y3 - 60, x3, y3 - 120 * (1.2 - bk2)); g.quadraticCurveTo(x3 + 30 * bk2, y3 - 60, x3 + 24, y3); g.closePath(); g.fill(); }
        break;
      }
      case 'hex': { var u4 = f.u; if (u4.hp <= 0) break; var x4 = px(u4.x), y4 = px(u4.y) - 26, R4 = 28 * (.6 + .4 * e); g.globalAlpha = fade * .8; g.strokeStyle = f.col; g.lineWidth = 2.5; g.beginPath(); for (var h3 = 0; h3 <= 6; h3++) { var a7 = h3 / 6 * 6.283 + .52; g.lineTo(x4 + Math.cos(a7) * R4 * .8, y4 + Math.sin(a7) * R4); } g.stroke(); g.globalAlpha *= .15; g.fillStyle = f.col; g.fill(); break; }
      case 'windfield': { g.globalAlpha = Math.sin(Math.PI * k) * .55; g.fillStyle = f.col; for (var wf = 0; wf < 36; wf++) { var wy = (wf * 53) % Hh, wx = ((wf * 137 + tt * 700 * (f.side === 0 ? 1 : -1)) % (W + 200) + W + 200) % (W + 200) - 100; g.fillRect(wx, wy, 60 + wf % 3 * 20, 2); } break; }
      case 'spiral': { var u5 = f.u; if (u5.hp <= 0 || !stA(u5, 'confuse')) break; g.fillStyle = f.col; for (var sp = 0; sp < 5; sp++) { var a8 = tt * 5 + sp * 1.256; g.globalAlpha = .8; g.fillRect(px(u5.x) + Math.cos(a8) * 14 - 2, px(u5.y) - 80 + Math.sin(a8) * 5, 4, 4); } break; }
      case 'chain': {
        var li = f.list.filter(function (v) { return v.hp > 0; }).sort(function (a, b) { return a.y - b.y; }); g.globalAlpha = fade;
        for (var c3 = 1; c3 < li.length; c3++) { var A = li[c3 - 1], B = li[c3], ax = px(A.x), ay = px(A.y) - 20, bx = px(B.x), by = px(B.y) - 20, n3 = Math.max(3, (Math.hypot(bx - ax, by - ay) / 10) | 0); for (var l3 = 0; l3 <= n3 * e; l3++) { var q3 = l3 / n3; var lx = ax + (bx - ax) * q3, ly = ay + (by - ay) * q3 + Math.sin(q3 * 3.14) * 10; g.fillStyle = '#2a241c'; g.fillRect(lx - 5, ly - 4, 10, 8); g.fillStyle = l3 % 2 ? '#6a6250' : '#9a8e70'; g.fillRect(lx - 4, ly - 3, 8, l3 % 2 ? 3 : 6); } }
        break;
      }
      case 'lob': { var lx = px(f.x + (f.x2 - f.x) * k), ly = px(f.y + (f.y2 - f.y) * k) - 40 - Math.sin(k * Math.PI) * 140; g.fillStyle = '#2a241c'; g.fillRect(lx - 8, ly - 8, 16, 16); g.fillStyle = '#6a6458'; g.fillRect(lx - 6, ly - 6, 12, 12); g.fillStyle = '#7e786a'; g.fillRect(lx - 4, ly - 6, 6, 4); break; }
      case 'wave': { g.fillStyle = 'rgba(150,140,112,' + (.22 * (1 - k)) + ')'; var wx2 = f.side === 0 ? W * k : W * (1 - k); g.fillRect(wx2 - 50, 0, 100, Hh); break; }
    }
  }
  var fxCv = null, fxG = null;
  function layer(fn, op) {
    if (!fxCv) { fxCv = document.createElement('canvas'); fxCv.width = W; fxCv.height = Hh; fxG = fxCv.getContext('2d'); }
    var main = g; g = fxG; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W, Hh);
    try { fn(); } finally { g = main; }
    g.save(); g.globalAlpha = op; g.drawImage(fxCv, 0, 0); g.restore();
  }
  function drawParts(dt) {
    Q.parts = Q.parts.filter(function (p) {
      p.t += dt; if (p.t >= p.life) return false;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= p.gr * dt; if (p.z < 0) { p.z = 0; p.vz = 0; p.vx *= .5; p.vy *= .5; }
      var sx = px(p.x), sy = px(p.y) - p.z, a = 1 - p.t / p.life;
      g.globalAlpha = Math.min(1, a * 1.6); g.fillStyle = p.col; g.strokeStyle = p.col;
      if (p.sh === 'streak') { g.lineWidth = p.s; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx - p.vx * 5, sy - p.vy * 5 + p.vz * .04); g.stroke(); }
      else if (p.sh === 'arrow') { g.lineWidth = 3; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx - p.vx * 1.4, sy - 26); g.stroke(); g.fillStyle = '#8a7a5a'; g.fillRect(sx - p.vx * 1.4 - 3, sy - 28, 6, 4); }
      else { var s = p.s * (p.s > 6 ? 1 + p.t : 1); g.fillRect(sx - s / 2, sy - s / 2, s, s); }
      return true;
    });
    g.globalAlpha = 1;
  }

  // ════════════════ 施放招式 ════════════════
  function castable(u, x) {
    var fs = foesOf(u); if (!fs.length) return false;
    var n = nearest(u, fs), d = dist(u, n);
    switch (x.kind) {
      case 'strike': return d <= Math.max(u.range, 1.3) + .2;
      case 'sweep': case 'roar': case 'taunt': return fs.some(function (v) { return dist(u, v) <= (x.r || 2) * .9; });
      case 'pierce': return d <= 2.2 || (u.range > 2 && d <= u.range);
      case 'volley': case 'fire': case 'confuse': return d <= Math.max(u.range, 5.5) + 1;
      case 'snipe': return fs.some(function (v) { return dist(u, v) <= 9; });
      case 'selfheal': return u.hp < u.max * .62 || stA(u, 'burn');
      case 'heal': return alliesOf(u).some(function (v) { return v.hp < v.max * .6; });
      case 'charge': return d <= 9;
      case 'berserk': return d <= Math.max(u.range, 2) + 1.5;
      case 'rally': case 'guard': case 'wind': return d <= 7;
      default: return true;
    }
  }
  function cast(u, mvx) {
    var x = mvx.m, side = u.side, fs = foesOf(u), al = alliesOf(u), tk = Q.terrs[Q.round];
    var st = x.st === 'int' ? u.g.int : u.g.str;
    var base = st * (x.pow || 1) * 1.3 * u.md.atk * buf(u, 'atk') * facMod(side, 'atk') * (x.st === 'int' || x.tag === 'fire' ? facMod(side, 'magic') : 1) * u.md.move * (x.t && x.t[tk] ? x.t[tk] : 1) * (x.tag === 'fire' ? u.md.fire : 1);
    base *= trAtk(u) * (u.tr.cavcharge && (x.kind === 'charge' || x.kind === 'pierce') ? 1.3 : 1) * (u.tr.archer && (x.kind === 'volley' || x.kind === 'snipe') ? 1.3 : 1);
    var o = { vs: x.vs, int: x.st === 'int', big: 1, drain: x.drain, skill: 1 };
    u.say = { txt: x.name, t: 0 };
    u.mvAnim = .45; u.castT0 = Q.t; u.castKind = x.kind; sfx('skill');
    var c = nearest(u, fs);
    if (!Du.noFx) castFx(u, x);
    var FX = !Du.noFx;
    function fx2(t) { applyFx(t, x.fx, u); }
    switch (x.kind) {
      case 'strike':
        if (c) { u.lunge = .25; u.atkT0 = Q.t; u.atkBig = 1; hit(u, c, base, Object.assign({ knock: .5 }, o)); fx2(c); if (FX) fxStrike(u, c, x); stop(.13, 9); }
        break;
      case 'sweep':
        fs.forEach(function (v) { if (dist(u, v) <= x.r) { hit(u, v, base, Object.assign({ knock: x.knock || .4 }, o)); fx2(v); if (x.knock) { v.x += (v.x > u.x ? 1 : -1) * x.knock * .6; } } });
        if (FX) fxSweep(u, x); stop(.12, 10);
        break;
      case 'roar':
        fs.forEach(function (v) { if (dist(u, v) <= x.r) fx2(v); });
        if (FX) fxRoar(u, x); stop(.1, 12);
        break;
      case 'charge': {
        // 突進：目標選離我方最遠（後排）的敵人
        var far = null, fd = -1; fs.forEach(function (v) { var dd = side === 0 ? v.x : -v.x; if (dd > fd) { fd = dd; far = v; } });
        if (far) {
          var ox = u.x, oy = u.y; u.x = far.x - (side === 0 ? 1 : -1) * .9; u.y = far.y;
          fs.forEach(function (v) { if (v !== far && segDist(v, ox, oy, u.x, u.y) < .7) hit(u, v, base * .4, { int: false }); });
          hit(u, far, base, Object.assign({ knock: .6 }, o)); fx2(far);
          if (FX) fxCharge(u, ox, oy, far, x);
          if (x.guard) u.immune = x.guard;
          u.target = far; stop(.14, 11);
        }
        break;
      }
      case 'pierce': {
        if (!c) break;
        var dx = c.x - u.x, dy = c.y - u.y, n = Math.hypot(dx, dy) || 1, ex = u.x + dx / n * (x.len || 5), ey = u.y + dy / n * (x.len || 5);
        fs.forEach(function (v) { if (segDist(v, u.x, u.y, ex, ey) < .75) { hit(u, v, base, Object.assign({ knock: .45 }, o)); fx2(v); } });
        for (var pk = 0; pk <= 4; pk++) powderCheck(u.x + (ex - u.x) * pk / 4, u.y + (ey - u.y) * pk / 4, .3);
        if (FX) fxPierce(u, ex, ey, x); u.lunge = .3; u.atkT0 = Q.t; u.atkBig = 1; stop(.11, 8);
        break;
      }
      case 'volley': case 'fire': {
        // 找敵人最密集的地方
        var bestP = c, bn = -1; fs.forEach(function (v) { var k = fs.filter(function (w) { return dist(v, w) <= (x.r || 2); }).length; if (k > bn) { bn = k; bestP = v; } });
        var px = bestP.x, py = bestP.y;
        fs.forEach(function (v) { if (Math.hypot(v.x - px, v.y - py) <= (x.r || 2)) { hit(u, v, base, o); fx2(v); } });
        powderCheck(px, py, x.r || 2);
        if (FX) fxArea(u, px, py, x); stop(.09, 7);
        break;
      }
      case 'thunder': {
        var tg = fs.slice().sort(function () { return Math.random() - .5; }).slice(0, x.n || 3);
        tg.forEach(function (v, i) { hit(u, v, base, o); fx2(v); powderCheck(v.x, v.y, 1); if (FX) fxThunder(u, v, x, i); });
        stop(.12, 10);
        break;
      }
      case 'snipe': {
        var sn = null, sv = -1; fs.forEach(function (v) { if (dist(u, v) > 9.5) return; var vv = (1 - v.hp / v.max) * 2 + (v.g.type === 'str' || v.g.type === 'bow' ? 1 : 0) + (x.vs && Object.keys(x.vs).some(function (k) { return stA(v, k); }) ? 2 : 0); if (vv > sv) { sv = vv; sn = v; } });
        if (sn) { hit(u, sn, base, Object.assign({ knock: .3 }, o)); fx2(sn); if (FX) fxSnipe(u, sn, x); stop(.12, 8); }
        break;
      }
      case 'berserk': u.buf.push({ k: x.buff, t: x.dur * (x.t && x.t[tk] ? x.t[tk] : 1) }); if (FX) fxSelf(u, x, x.dur); stop(.08, 6); break;
      case 'rally': al.forEach(function (v) { v.buf.push({ k: x.buff, t: x.dur }); }); if (FX) fxTeam(u, al, x); break;
      case 'guard': al.forEach(function (v) { v.buf.push({ k: x.buff, t: x.dur }); if (x.shield) v.shield += v.max * x.shield; }); if (FX) fxTeam(u, al, x); break;
      case 'heal': al.slice().sort(function (a, b) { return a.hp / a.max - b.hp / b.max; }).slice(0, 3).forEach(function (v) { var h = v.max * x.pow; v.hp = Math.min(v.max, v.hp + h); Q.nums.push({ x: v.x, y: v.y - 1.3, v: '+' + Math.round(h), t: 0, col: '#a8c890' }); }); if (FX) fxTeam(u, al.slice().sort(function (a, b) { return a.hp / a.max - b.hp / b.max; }).slice(0, 3), x); break;
      case 'selfheal': { var h2 = u.max * x.pow; u.hp = Math.min(u.max, u.hp + h2); u.st.burn = 0; Q.nums.push({ x: u.x, y: u.y - 1.3, v: '+' + Math.round(h2), t: 0, col: '#a8c890' }); if (x.buff) u.buf.push({ k: x.buff, t: x.dur }); if (FX) fxSelf(u, x, x.dur || 1.5); break; }
      case 'taunt': fs.forEach(function (v) { if (dist(u, v) <= x.r) { v.taunt = u; v.tauntT = x.dur; } }); u.buf.push({ k: x.buff, t: x.dur }); if (FX) { fxRoar(u, { cd: 14 }); fxSelf(u, x, x.dur); } break;
      case 'confuse': { var cc = c; fs.forEach(function (v) { if (dist(v, cc) <= x.r) { v.st.confuse = x.dur * (u.tr.strategist ? 1.3 : 1) * (v.tr && v.tr.steady ? .5 : 1); Q.nums.push({ x: v.x, y: v.y - 1.6, txt: '混亂', t: 0, col: '#a898c0' }); } }); if (FX) { V({ k: 'circle', x: cc.x, y: cc.y, r: x.r, col: '#9080a8', life: 1.2, rev: 1 }); fxFoes(u, fs.filter(function (v) { return dist(v, cc) <= x.r; }), x); } break; }
      case 'slowall': fs.forEach(function (v) { fx2(v); }); if (FX) fxFoes(u, fs, x); stop(.1, 9); break;
      case 'wind': u.windT = x.dur; if (FX) fxTeam(u, al, x); break;
    }
  }
  function segDist(p, x1, y1, x2, y2) { var dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy || 1, k = clamp(((p.x - x1) * dx + (p.y - y1) * dy) / l, 0, 1); return Math.hypot(p.x - (x1 + dx * k), p.y - (y1 + dy * k)); }

  // ════════════════ 戰場設施（每一戰隨機 3～5 個）════════════════
  // cap：可佔領（附近我軍比敵軍多就慢慢搶過來）；其他為中立設施
  var FAC = {
    tower: { name: '箭樓', cap: 1, desc: '佔領後每 1.6 秒自動射擊附近的敵人' },
    catapult: { name: '投石車', cap: 1, desc: '佔領後每 5 秒朝敵軍最密集處投石，範圍傷害並「暈眩」' },
    granary: { name: '糧倉', cap: 1, desc: '佔領後，附近的我軍每秒回復兵力' },
    drum: { name: '戰鼓', cap: 1, desc: '佔領後，全軍攻擊 +12%' },
    banner: { name: '帥旗', cap: 1, desc: '佔領後，全軍招式冷卻 −12%' },
    altar: { name: '祭壇', cap: 1, desc: '佔領後，智力類與火計類招式傷害 +20%' },
    barricade: { name: '拒馬', desc: '擋路的木樁；騎將撞上會受傷' },
    powder: { name: '火藥桶', desc: '被火計、火箭或落雷波及就爆炸，炸傷附近所有人並「灼燒」' },
    well: { name: '水井', desc: '兩軍都能用：附近的人撲滅灼燒並慢慢回復' },
    trap: { name: '陷坑', desc: '第一個踩到的人「暈眩」並受傷，之後就沒用了' },
  };
  var FAC_KEYS = Object.keys(FAC);
  function rollFacs(tk) {
    var n = 3 + ((Math.random() * 3) | 0), keys = FAC_KEYS.slice(), out = [];
    if (tk !== 'river') keys = keys.filter(function (k) { return k !== 'none'; });
    for (var i = 0; i < n; i++) {
      var k = keys.splice((Math.random() * keys.length) | 0, 1)[0], f = FAC[k], tries = 0, x, y;
      do {
        x = f.cap || k === 'powder' ? rnd(12.5, 19.5) : rnd(8, 24); y = rnd(2.5, 15.5); tries++;
      } while (tries < 60 && (out.some(function (o) { return Math.hypot(o.x - x * SX, o.y - y * SY) < 3.2 * SX; }) || (tk === 'river' && Math.abs(x * SX - FW / 2) < 2.2 && k !== 'barricade')));
      out.push({ k: k, x: x * SX, y: y * SY });
    }
    // 有一定機率多一組拒馬
    if (Math.random() < .4) out.push({ k: 'barricade', x: rnd(9, 23) * SX, y: rnd(3, 15) * SY });
    return out;
  }
  function prepView() { Q.units = []; Q.fx = []; Q.vfx = []; Q.parts = []; Q.nums = []; initFacs(); buildField(); }
  function planFacs() { Q.facPlan = Q.facPlan || []; if (!Q.facPlan[Q.round]) Q.facPlan[Q.round] = rollFacs(Q.terrs[Q.round]); return Q.facPlan[Q.round]; }
  function initFacs() {
    Q.facs = planFacs().map(function (p) { return { k: p.k, x: p.x, y: p.y, ctrl: 0, owner: null, t: rnd(0, 1), used: 0, hp: 1 }; });
    Q.later = [];
  }
  function facOwn(side, k) { return (Q.facs || []).some(function (f) { return f.k === k && f.owner === side; }); }
  function facMod(side, what) {
    if (!Q.facs) return 1;
    if (what === 'atk') return facOwn(side, 'drum') ? 1.12 : 1;
    if (what === 'cd') return facOwn(side, 'banner') ? .88 : 1;
    if (what === 'magic') return facOwn(side, 'altar') ? 1.2 : 1;
    return 1;
  }
  function facSrc(f, side) { return { x: f.x, y: f.y, side: side, dmg: 0, hp: 1e9, max: 1e9, g: { int: 70, name: FAC[f.k].name }, md: { fire: 1 }, buf: [] }; }
  function later(t, fn) { Q.later.push({ t: t, fn: fn }); }
  function facStep(dt) {
    if (!Q.facs) return;
    Q.later = Q.later.filter(function (l) { if ((l.t -= dt) <= 0) { l.fn(); return false; } return true; });
    Q.facs.forEach(function (f) {
      if (f.used) return;
      var F = FAC[f.k];
      if (F.cap) {
        var n0 = 0, n1 = 0; Q.units.forEach(function (u) { if (u.hp > 0 && Math.hypot(u.x - f.x, u.y - f.y) < 1.9) { if (u.side === 0) n0++; else n1++; } });
        var was = f.owner;
        f.ctrl = clamp(f.ctrl + (n0 - n1) * dt * .45, -1, 1);
        f.owner = f.ctrl > .6 ? 0 : f.ctrl < -.6 ? 1 : (f.owner === 0 && f.ctrl > 0) || (f.owner === 1 && f.ctrl < 0) ? f.owner : null;
        if (f.owner !== was && f.owner != null) Q.nums.push({ x: f.x, y: f.y - 2.2, txt: (f.owner === 0 ? '我軍' : '敵軍') + '佔領' + F.name, t: 0, col: f.owner === 0 ? '#9ab8d0' : '#d8a088' });
        if (f.owner == null) return;
        var foes = Q.units.filter(function (u) { return u.hp > 0 && u.side !== f.owner; });
        f.t -= dt;
        if (f.k === 'tower' && f.t <= 0) {
          var tg = null, bd = 6.5; foes.forEach(function (u) { var d = Math.hypot(u.x - f.x, u.y - f.y); if (d < bd) { bd = d; tg = u; } });
          if (tg) { f.t = 1.6; hit(facSrc(f, f.owner), tg, 150, { knock: .1 }); if (!Du.noFx) Q.fx.push({ k: 'shot', x: f.x, y: f.y - 1.2, x2: tg.x, y2: tg.y, t: 0, life: .25 }); } else f.t = .3;
        }
        if (f.k === 'catapult' && f.t <= 0) {
          var best = null, bn = 0; foes.forEach(function (u) { var c = foes.filter(function (w) { return Math.hypot(w.x - u.x, w.y - u.y) < 1.6; }).length; if (c > bn) { bn = c; best = u; } });
          if (best) {
            f.t = 5; f.fireT = Q.t; var tx = best.x, ty = best.y, ow = f.owner;
            if (!Du.noFx) { V({ k: 'lob', x: f.x, y: f.y, x2: tx, y2: ty, life: .7 }); V({ k: 'zone', x: tx, y: ty, r: 1.5, col: '#8a6a4a', life: .8 }); }
            later(.7, function () {
              Q.units.forEach(function (u) { if (u.hp > 0 && u.side !== ow && Math.hypot(u.x - tx, u.y - ty) < 1.5) { hit(facSrc(f, ow), u, 230, { knock: .4 }); applyFx(u, { stun: .7 }); } });
              if (!Du.noFx) { V({ k: 'shock', x: tx, y: ty, r: 1.6, col: '#8a7a5a', life: .4 }); V({ k: 'crack', x: tx, y: ty, life: 1.4, seed: Math.random() * 1e4, big: 1 }); dust(tx, ty, 20, 2); }
              powderCheck(tx, ty, 1.5); stop(.06, 7);
            });
          } else f.t = .5;
        }
        if (f.k === 'granary') Q.units.forEach(function (u) { if (u.hp > 0 && u.side === f.owner && Math.hypot(u.x - f.x, u.y - f.y) < 2.6) { u.hp = Math.min(u.max, u.hp + u.max * .012 * dt); if (Math.random() < dt * 2 && !Du.noFx) motes(u.x, u.y, 1, '#8aa878', .4); } });
        return;
      }
      if (f.k === 'powder' && Q.units.some(function (u) { return u.hp > 0 && stA(u, 'burn') && Math.hypot(u.x - f.x, u.y - f.y) < 1.3; })) powderCheck(f.x, f.y, 0);
      if (f.k === 'well') Q.units.forEach(function (u) { if (u.hp > 0 && Math.hypot(u.x - f.x, u.y - f.y) < 1.8) { u.st.burn = 0; u.hp = Math.min(u.max, u.hp + u.max * .008 * dt); } });
      if (f.k === 'trap') { var v = Q.units.filter(function (u) { return u.hp > 0 && Math.hypot(u.x - f.x, u.y - f.y) < .7; })[0]; if (v) { f.used = 1; f.sprung = 1; hit(facSrc(f, 1 - v.side), v, 220, { knock: 0 }); applyFx(v, { stun: 2 }); if (!Du.noFx) { V({ k: 'shock', x: f.x, y: f.y, r: 1, col: '#6a5a40', life: .4 }); dust(f.x, f.y, 14, 1.4); } Q.nums.push({ x: f.x, y: f.y - 2.2, txt: '陷坑！', t: 0, col: '#c8a870' }); } }
      if (f.k === 'barricade') Q.units.forEach(function (u) { if (u.hp > 0 && u.g.type === 'cav' && Math.hypot(u.x - f.x, u.y - f.y) < 1.1) u.hp = Math.max(1, u.hp - u.max * .03 * dt); });
    });
  }
  // 火計、火箭、落雷碰到火藥桶就爆炸
  function powderCheck(x0, y0, r) {
    (Q.facs || []).forEach(function (f) {
      if (f.k !== 'powder' || f.used || Math.hypot(f.x - x0, f.y - y0) > r + .8) return;
      f.used = 1;
      later(.25, function () {
        Q.units.forEach(function (u) { if (u.hp > 0 && Math.hypot(u.x - f.x, u.y - f.y) < 2.6) { var s = facSrc(f, -1); hit(s, u, 300, { knock: .6, fac: 1 }); applyFx(u, { burn: 4 }, s); } });
        if (!Du.noFx) { V({ k: 'flames', x: f.x, y: f.y, r: 2.4, life: 1.2, seed: Math.random() * 1e4 }); V({ k: 'shock', x: f.x, y: f.y, r: 2.8, col: '#b8683a', life: .5, w: 14 }); V({ k: 'burst', x: f.x, y: f.y, col: '#c07a3a', life: .4, n: 14, len: 70 }); sparks(f.x, f.y, 30, '#c07a3a', 1.8); }
        Q.nums.push({ x: f.x, y: f.y - 2.4, txt: '火藥爆炸！', t: 0, col: '#d8a060', big: 1 }); stop(.15, 16);
      });
    });
  }
  // 拒馬、建築擋路：把人推開
  function facCollide(u) {
    (Q.facs || []).forEach(function (f) {
      if (f.k === 'trap' || f.k === 'drum' || f.k === 'banner') return;
      var R = f.k === 'barricade' ? 1 : f.k === 'well' ? .6 : .75, dx = u.x - f.x, dy = u.y - f.y, d = Math.hypot(dx, dy) || .01;
      if (d < R) { u.x = f.x + dx / d * R; u.y = f.y + dy / d * R; }
    });
  }
  // 沒有敵人在附近時，去搶附近的設施
  function facGoal(u) {
    if (!Q.facs || u.range > 2 && Math.random() < .5) return null;
    var best = null, bd = 4.5; Q.facs.forEach(function (f) { if (!FAC[f.k].cap || f.owner === u.side) return; var d = Math.hypot(u.x - f.x, u.y - f.y); if (d < bd) { bd = d; best = f; } });
    return best;
  }
  // ─── 畫設施 ───
  function drawFac(f) {
    var X = px(f.x), Y = px(f.y), own = f.owner, oc = own === 0 ? '#7a9ab8' : own === 1 ? '#b87a64' : '#8a826e';
    function R(x, y, w, h, c) { g.fillStyle = c; g.fillRect(X + x, Y + y, w, h); }
    g.save();
    if (f.k !== 'trap' && !R3on) { g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(X, Y, 22, 7, 0, 0, 6.283); g.fill(); }
    if (FAC[f.k].cap) {
      g.strokeStyle = 'rgba(20,16,12,.5)'; g.lineWidth = 4; g.beginPath(); g.ellipse(X, Y, px(1.9), px(1.9) * FL, 0, 0, 6.283); g.stroke();
      g.strokeStyle = oc; g.lineWidth = 2; g.setLineDash([6, 5]); g.beginPath(); g.ellipse(X, Y, px(1.9), px(1.9) * FL, 0, 0, 6.283); g.stroke(); g.setLineDash([]);
      if (Math.abs(f.ctrl) > .02) { g.strokeStyle = f.ctrl > 0 ? '#9ab8d0' : '#d8a088'; g.lineWidth = 4; g.beginPath(); g.ellipse(X, Y, px(1.9), px(1.9) * FL, 0, -1.571, -1.571 + Math.abs(f.ctrl) * 6.283 * (f.ctrl > 0 ? 1 : -1), f.ctrl < 0); g.stroke(); }
    }
    var W1 = '#6a4a30', W2 = '#8a6a44', W3 = '#4a3422', ST = '#7a746a', ST2 = '#5e5a52';
    if (!R3on) switch (f.k) {
      case 'tower': R(-14, -60, 4, 60, W3); R(10, -60, 4, 60, W3); R(-12, -40, 24, 3, W1); R(-12, -22, 24, 3, W1); R(-18, -66, 36, 8, W2); R(-18, -66, 36, 2, W1); R(-20, -84, 40, 6, '#5a4632'); R(-14, -90, 28, 6, '#6a5238'); R(-2, -98, 4, 8, W3); R(-8, -74, 16, 8, '#2a2018'); if (own != null) R(2, -110, 12, 8, oc); break;
      case 'catapult': R(-22, -10, 44, 6, W1); R(-18, -6, 8, 8, '#3a2a1c'); R(10, -6, 8, 8, '#3a2a1c'); R(-6, -30, 6, 20, W3); R(4, -30, 6, 20, W3); g.save(); g.translate(X + 2, Y - 28); g.rotate(-.8 + Math.max(0, f.t - 4.4) * 1.5); g.fillStyle = W2; g.fillRect(-26, -3, 40, 5); g.fillStyle = '#5a5248'; g.fillRect(-32, -7, 10, 10); g.restore(); break;
      case 'granary': R(-20, -26, 40, 26, '#8a7452'); R(-20, -26, 40, 3, '#6a5638'); R(-6, -16, 12, 16, '#3a2a1c'); g.fillStyle = '#a89058'; g.beginPath(); g.moveTo(X - 26, Y - 24); g.lineTo(X, Y - 48); g.lineTo(X + 26, Y - 24); g.fill(); g.fillStyle = '#8a7444'; for (var i = 0; i < 5; i++) g.fillRect(X - 20 + i * 9, Y - 30 + Math.abs(i - 2) * 3, 2, 6); break;
      case 'drum': R(-4, -8, 3, 8, W3); R(2, -8, 3, 8, W3); R(-16, -36, 32, 28, '#7a3a2a'); R(-16, -36, 32, 4, '#c8b890'); R(-16, -12, 32, 4, '#c8b890'); R(-18, -26, 36, 3, '#c8a858'); R(-2, -30, 4, 4, '#c8a858'); R(18, -44, 3, 18, W2); break;
      case 'banner': R(-2, -84, 4, 84, W3); g.fillStyle = own == null ? '#7a7260' : oc; g.beginPath(); var wv = Math.sin(Q.t * 4) * 3; g.moveTo(X + 2, Y - 82); g.lineTo(X + 34, Y - 78 + wv); g.lineTo(X + 32, Y - 56 + wv); g.lineTo(X + 2, Y - 58); g.fill(); g.fillStyle = '#e0d4b0'; g.font = 'bold 14px "Noto Serif TC", serif'; g.textAlign = 'center'; g.fillText(own === 0 ? '我' : own === 1 ? '敵' : '帥', X + 17, Y - 64 + wv); R(-6, -4, 12, 4, ST2); break;
      case 'altar': R(-22, -8, 44, 8, ST2); R(-18, -14, 36, 6, ST); R(-10, -28, 20, 14, '#6a6458'); R(-6, -32, 12, 4, '#8a5a3a'); for (var s = 0; s < 3; s++) { g.fillStyle = 'rgba(120,112,100,.5)'; g.fillRect(X - 3 + Math.sin(Q.t * 2 + s) * 3, Y - 40 - s * 8 - (Q.t * 10 % 8), 3, 5); } break;
      case 'barricade': for (var b = -1; b <= 1; b++) { g.save(); g.translate(X + b * 14, Y - 12); g.rotate(.6); g.fillStyle = W1; g.fillRect(-2, -18, 4, 30); g.fillStyle = '#c8b890'; g.fillRect(-2, -18, 4, 4); g.restore(); g.save(); g.translate(X + b * 14, Y - 12); g.rotate(-.6); g.fillStyle = W2; g.fillRect(-2, -18, 4, 30); g.fillStyle = '#c8b890'; g.fillRect(-2, -18, 4, 4); g.restore(); } R(-24, -10, 48, 4, W3); break;
      case 'powder': if (f.used) { R(-14, -4, 28, 4, '#2a2420'); break; } [[-12, 0], [8, 0], [-2, -16]].forEach(function (p) { R(p[0] - 7, p[1] - 16, 14, 16, '#6a4a2a'); R(p[0] - 7, p[1] - 13, 14, 2, '#3a2a1c'); R(p[0] - 7, p[1] - 5, 14, 2, '#3a2a1c'); R(p[0] - 3, p[1] - 11, 6, 4, '#8a3a2a'); }); break;
      case 'well': R(-18, -16, 36, 16, ST); R(-18, -16, 36, 3, '#8a847a'); R(-14, -14, 28, 6, '#4e6a72'); R(-16, -44, 3, 28, W3); R(13, -44, 3, 28, W3); R(-18, -48, 36, 5, W1); R(-1, -43, 2, 18, '#8a7a5a'); break;
      case 'trap': g.globalAlpha = f.sprung ? .9 : .35; g.fillStyle = f.sprung ? '#2a221a' : '#5a5038'; g.beginPath(); g.ellipse(X, Y, 18, 7, 0, 0, 6.283); g.fill(); if (f.sprung) { g.fillStyle = '#6a5a40'; for (var q = 0; q < 5; q++) g.fillRect(X - 12 + q * 6, Y - 6, 2, 6); } g.globalAlpha = 1; break;
    }
    if ((f.k !== 'trap' || f.sprung) && ROT) { var fp = scr(f.x, f.y, 0); flat(function () { g.font = '11px "Noto Serif TC", serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(16,12,8,.75)'; g.fillText(FAC[f.k].name, fp[0] + 1, fp[1] + 17); g.fillStyle = own == null ? '#c8bca0' : own === 0 ? '#a8c4dc' : '#e0aa94'; g.fillText(FAC[f.k].name, fp[0], fp[1] + 16); }); }
    else if (f.k !== 'trap' || f.sprung) {
      g.font = '11px "Noto Serif TC", serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(16,12,8,.75)'; g.fillText(FAC[f.k].name, X + 1, Y + 17); g.fillStyle = own == null ? '#c8bca0' : own === 0 ? '#a8c4dc' : '#e0aa94'; g.fillText(FAC[f.k].name, X, Y + 16);
    }
    g.restore();
  }

  // ════════════════ 戰鬥：每一格時間 ════════════════
  function inWater(u) { return TERR[Q.terrs[Q.round]].water && u.x > FW / 2 - 1.5 && u.x < FW / 2 + 1.5; }
  function step(dt) {
    Q.t += dt;
    facStep(dt);
    var us = Q.units;
    us.forEach(function (u) {
      if (u.hp <= 0) { u.dead += dt; return; }
      for (var k in u.st) if (u.st[k] > 0) u.st[k] -= dt;
      u.buf = u.buf.filter(function (b) { return (b.t -= dt) > 0; });
      if (u.immune > 0) u.immune -= dt; if (u.windT > 0) u.windT -= dt; if (u.tauntT > 0) u.tauntT -= dt; else u.taunt = null;
      if (u.flash > 0) u.flash -= dt; if (u.lunge > 0) u.lunge -= dt; if (u.mvAnim > 0) u.mvAnim -= dt;
      if (u.kx) { u.x += u.kx; u.kx *= .5; if (Math.abs(u.kx) < .01) u.kx = 0; }
      // 灼燒
      if (stA(u, 'burn') && u.burnSrc) {
        var bm = (TERR[Q.terrs[Q.round]].burn || 1) * (wind(u.burnSrc.side) ? 2 : 1);
        u.burnAcc = (u.burnAcc || 0) + dt;
        if (u.burnAcc >= .5) { u.burnAcc = 0; hit(u.burnSrc, u, u.burnSrc.g.int * .22 * bm * u.burnSrc.md.fire, { int: true, dot: 1 }); }
      }
      if (u.tr.regen) u.hp = Math.min(u.max, u.hp + u.max * .006 * dt);
      if (u.tr.medic && (u.medT -= dt) <= 0) { u.medT = 6; var lw = alliesOf(u).sort(function (a, b) { return a.hp / a.max - b.hp / b.max; })[0]; if (lw && lw.hp < lw.max) { lw.hp = Math.min(lw.max, lw.hp + lw.max * .05); Q.nums.push({ x: lw.x, y: lw.y - 1.3, v: '+' + Math.round(lw.max * .05), t: 0, col: '#a8c890' }); if (!Du.noFx) motes(lw.x, lw.y, 8, '#8aa878', .5); } }
      if (u.tr.guardian && (u.guardT -= dt) <= 0) { u.guardT = 10; var lw2 = alliesOf(u).sort(function (a, b) { return a.hp / a.max - b.hp / b.max; })[0]; if (lw2) { lw2.shield += lw2.max * .08; if (!Du.noFx) V({ k: 'hex', u: lw2, col: '#8098b0', life: 1.2 }); } }
      if (stA(u, 'stun')) return;
      // 招式冷卻
      var cdm = u.md.cd * (wind(u.side) ? .6 : 1) * facMod(u.side, 'cd');
      u.moves.forEach(function (m) { m.t -= dt / cdm; });
      var ready = u.moves.filter(function (m) { return m.t <= 0 && castable(u, m.m); })[0];
      if (ready) { cast(u, ready); ready.t = ready.m.cd; if (u.tr.genius) u.moves.forEach(function (m) { if (m !== ready) m.t -= 3; }); return; }
      // 選目標：被嘲諷就打嘲諷者；混亂時打自己人
      var conf = stA(u, 'confuse');
      var cand = conf ? alliesOf(u).filter(function (v) { return v !== u; }) : foesOf(u);
      if (!cand.length) cand = foesOf(u);
      if (!cand.length) return;
      if (!conf && !(u.taunt && u.taunt.hp > 0)) {
        var nf = nearest(u, cand), gf = nf && dist(u, nf) > 5.5 ? facGoal(u) : null;
        if (gf) { var fd = Math.hypot(gf.x - u.x, gf.y - u.y); if (fd > .9) { var fsp = u.spd * buf(u, 'spd') * trSpd(u) * (stA(u, 'slow') ? .6 : 1) * (inWater(u) ? .6 : 1); u.x += (gf.x - u.x) / fd * fsp * dt; u.y += (gf.y - u.y) / fd * fsp * dt; u.anim += dt * fsp; u.face = gf.x > u.x ? 1 : -1; } return; }
      }
      var t = !conf && u.taunt && u.taunt.hp > 0 ? u.taunt : (u.target && u.target.hp > 0 && cand.indexOf(u.target) >= 0 && dist(u, u.target) < u.range + 3 ? u.target : nearest(u, cand));
      u.target = t;
      var d = dist(u, t);
      u.face = t.x > u.x ? 1 : -1;
      if (d > u.range) {
        var sp = u.spd * buf(u, 'spd') * trSpd(u) * (stA(u, 'slow') ? .6 : 1) * (inWater(u) ? .6 : 1);
        u.x += (t.x - u.x) / d * sp * dt; u.y += (t.y - u.y) / d * sp * dt; u.anim += dt * sp;
      } else {
        u.atkT -= dt * buf(u, 'spd');
        if (u.atkT <= 0) {
          u.atkT = u.aCd;
          var ranged = u.range > 2, amt = (u.g.type === 'str' ? u.g.int * .54 : u.g.str) * 1.25 * u.md.atk * buf(u, 'atk') * (ranged ? u.md.ranged : 1) * facMod(u.side, 'atk') * trAtk(u);
          u.atkT0 = Q.t; u.atkBig = 0; if (ranged) Q.fx.push({ k: u.g.type === 'str' ? 'orb' : 'shot', x: u.x, y: u.y, x2: t.x, y2: t.y, t: 0, life: .3 });
          else u.lunge = .16;
          var crit = Math.random() < u.g.agi / 900 + (u.tr.crit ? .12 : 0); if (crit) u.atkBig = 1;
          var dn = hit(u, t, amt * (crit ? (u.tr.crit ? 2 : 1.7) : 1), { int: u.g.type === 'str', big: crit, knock: crit ? .35 : .15, normal: 1 });
          if (dn && t.hp > 0) {
            if (u.tr.double && Math.random() < .25) { hit(u, t, amt * .8, { int: u.g.type === 'str', knock: .1, normal: 1 }); Q.nums.push({ x: t.x, y: t.y - 2.1, txt: '連擊', t: 0, col: '#c8b070' }); }
            if (u.tr.flameblade && Math.random() < .2) applyFx(t, { burn: 3 }, u);
            if (u.tr.frost && Math.random() < .25) applyFx(t, { slow: 2 }, u);
            if (u.tr.stunhit && Math.random() < .12) applyFx(t, { stun: .8 }, u);
            if (u.tr.armorbreak && Math.random() < .25) applyFx(t, { weak: 3 }, u);
          }
          if (crit) { stop(.08, 6); Q.nums.push({ x: t.x, y: t.y - 1.9, txt: '會心', t: 0, col: '#d8b060' }); } else if (!ranged) stop(.03, 2.5);
          sfx('hit');
        }
      }
    });
    // 互相推開，不要疊在一起
    for (var i = 0; i < us.length; i++) for (var j = i + 1; j < us.length; j++) {
      var a = us[i], b = us[j]; if (a.hp <= 0 || b.hp <= 0) continue;
      var dx = b.x - a.x, dy = b.y - a.y, dd = Math.hypot(dx, dy) || .01; if (dd < .8) { var p = (.8 - dd) / 2; a.x -= dx / dd * p; a.y -= dy / dd * p; b.x += dx / dd * p; b.y += dy / dd * p; }
    }
    us.forEach(function (u) { if (u.hp > 0) facCollide(u); u.x = clamp(u.x, .6, FW - .6); u.y = clamp(u.y, 1.2, FH - .4); });
    // 勝負
    var A = alive(0).length, B = alive(1).length;
    if (!A || !B || Q.t > (Q.tlim || 90)) {
      var w;
      if (!A && !B) w = 1; else if (!A) w = 1; else if (!B) w = 0;
      else { var ha = alive(0).reduce(function (s, u) { return s + u.hp / u.max; }, 0), hb = alive(1).reduce(function (s, u) { return s + u.hp / u.max; }, 0); w = ha >= hb ? 0 : 1; }
      endRound(w, Q.t > (Q.tlim || 90));
    }
  }
  function endRound(w, timeout) {
    if (Q.skirm) return skirmEnd(w, timeout);
    Q.score[w]++;
    var mvp = Q.units.filter(function (u) { return u.side === w; }).sort(function (a, b) { return b.dmg - a.dmg; })[0];
    Q.log.push({ round: Q.round, terr: Q.terrs[Q.round], w: w, timeout: timeout, mvp: mvp && mvp.g.name, myForm: Q.my.form, aiForm: Q.ai.form });
    Q.lastMyForm = Q.my.form;
    Q.phase = 'roundEnd'; Q.endT = 0;
    if (Q.score[0] >= 3 || Q.score[1] >= 3) { Q.phase = 'matchEnd'; Q.result = Q.score[0] >= 3 ? 'win' : 'lose'; if (!Du.noStats) saveStats(Q.result === 'win'); }
    ui();
  }

  // ════════════════ 戰場 ════════════════
  var field = null;
  function buildField() {
    var tk = Q.terrs[Q.round] || 'plain', T = TERR[tk];
    var c = document.createElement('canvas'); c.width = W; c.height = Hh; var f = c.getContext('2d');
    var seed = 1234 + Q.round * 77; function r() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    for (var y = 0; y < FH; y++) for (var x = 0; x < FW; x++) {
      f.fillStyle = T.ground[(r() * 3) | 0]; f.fillRect(x * TS, y * TS, TS, TS);
      for (var k = 0; k < 6; k++) { f.fillStyle = 'rgba(0,0,0,.06)'; f.fillRect(x * TS + ((r() * 28) | 0), y * TS + ((r() * 28) | 0), 2, 2); }
    }
    function tree(x, y, s) { f.fillStyle = '#4a3828'; f.fillRect(x - 2 * s, y - 6 * s, 4 * s, 8 * s); f.fillStyle = '#2e4a2a'; f.fillRect(x - 8 * s, y - 20 * s, 16 * s, 14 * s); f.fillStyle = '#3a5a32'; f.fillRect(x - 6 * s, y - 24 * s, 12 * s, 10 * s); f.fillStyle = '#466a3a'; f.fillRect(x - 3 * s, y - 26 * s, 6 * s, 5 * s); }
    function rock(x, y, s, col) { f.fillStyle = col || '#6a6458'; f.fillRect(x - 7 * s, y - 6 * s, 14 * s, 8 * s); f.fillStyle = '#7e7868'; f.fillRect(x - 5 * s, y - 9 * s, 9 * s, 4 * s); f.fillStyle = 'rgba(0,0,0,.18)'; f.fillRect(x - 7 * s, y + 1 * s, 14 * s, 2 * s); }
    if (tk === 'plain') { for (var i = 0; i < 40; i++) { f.fillStyle = '#8a9a58'; var gx = r() * W, gy = r() * Hh; f.fillRect(gx, gy, 2, 5); f.fillRect(gx + 3, gy + 1, 2, 4); } }
    if (tk === 'forest') { for (var j = 0; j < 26; j++) { var tx = r() * W, ty = r() * Hh; if (ty > 40 && ty < Hh - 30 && tx > 60 && tx < W - 60 && Math.abs(tx - W / 2) > 70 && (ty < 120 || ty > Hh - 110)) tree(tx, ty, 1.2); } for (var j2 = 0; j2 < 10; j2++) tree(r() * W, r() * 60 + 26, 1.3); }
    if (tk === 'hill') { for (var h = 0; h < 14; h++) rock(r() * W, r() * Hh, 1 + r()); f.fillStyle = 'rgba(60,52,40,.25)'; for (var h2 = 0; h2 < 5; h2++) { f.beginPath(); f.ellipse(r() * W, r() * Hh, 80 + r() * 60, 26 + r() * 20, 0, 0, Math.PI * 2); f.fill(); } }
    if (tk === 'river') { var rx0 = (FW / 2 - 1.5) * TS, rw = 3 * TS; f.fillStyle = '#4e6a72'; f.fillRect(rx0, 0, rw, Hh); f.fillStyle = '#5a7880'; for (var w = 0; w < 40; w++) f.fillRect(rx0 + r() * rw, r() * Hh, 10, 2); f.fillStyle = '#7a7a60'; f.fillRect(rx0 - 6, 0, 6, Hh); f.fillRect(rx0 + rw, 0, 6, Hh); for (var rd = 0; rd < 14; rd++) { f.fillStyle = '#8a8a5a'; var ry = r() * Hh; f.fillRect(rx0 - 10 + r() * 8, ry, 2, 10); f.fillRect(rx0 + rw + r() * 8, ry, 2, 10); } }
    if (tk === 'snow') { for (var s2 = 0; s2 < 60; s2++) { f.fillStyle = 'rgba(200,204,208,.6)'; f.fillRect(r() * W, r() * Hh, 3, 2); } for (var s3 = 0; s3 < 8; s3++) rock(r() * W, r() * Hh, 1, '#8a8e92'); }
    if (tk === 'city') { f.fillStyle = '#5e5850'; f.fillRect(0, 0, TS * 1.2, Hh); f.fillRect(W - TS * 1.2, 0, TS * 1.2, Hh); f.fillStyle = '#6e685e'; for (var cy = 0; cy < Hh; cy += 30) { f.fillRect(0, cy, TS * 1.2, 14); f.fillRect(W - TS * 1.2, cy + 15, TS * 1.2, 14); } f.strokeStyle = 'rgba(0,0,0,.12)'; for (var cx2 = 0; cx2 < W; cx2 += 30) { f.beginPath(); f.moveTo(cx2, 0); f.lineTo(cx2, Hh); f.stroke(); } }
    field = c;
  }

  // ════════════════ 繪圖 ════════════════
  function px(x) { return x * TS; }
  function draw(dt) {
    if (!field) buildField();
    g.save();
    // 積木版：3D 戰場畫在下面，這張畫布只疊名字、兵力條、特效、數字
    var R3 = window.Oath && Oath.D3 && Oath.D3.on() && Oath.D3.render(Q, { FW: FW, FH: FH, terr: Q.terrs[Q.round] || 'plain', night: !!(Q.skirm && Q.skirm.opt && Q.skirm.opt.night), TERR: TERR, shake: Q.shake, t: Q.t + (Q.tt = (Q.tt || 0) + dt), rdt: Q.rdt || .016, host: $('duel'), ref: cv });
    var VW = R3 && Oath.D3.view();
    function camT() { if (VW) { var A = Oath.D3.affine(); g.transform(A[0], A[1], A[2], A[3], A[4], A[5]); } }
    R3on = !!R3; ROT = !!(R3 && Oath.D3.rotated && Oath.D3.rotated());
    if (!R3 && window.Oath && Oath.D3) Oath.D3.hide();
    if (Q.shake > .2) g.translate(rnd(-1, 1) * Q.shake, rnd(-1, 1) * Q.shake * .7);
    if (R3) { g.clearRect(-20, -20, W + 40, Hh + 40); camT(); } else g.drawImage(field, 0, 0);
    if (Q.dim > 0) { g.fillStyle = 'rgba(12,10,8,' + Math.min(.45, Q.dim) + ')'; g.fillRect(-20, -20, W + 40, Hh + 40); Q.dim -= dt * .9; }
    layer(function () { drawVfx(dt, true); }, R3on ? .42 : .6);
    var us = Q.units.slice().sort(function (a, b) { return (a.hp > 0) - (b.hp > 0) || a.y - b.y; });
    var fq = (Q.facs || []).slice().sort(function (a, b) { return a.y - b.y; }), fi = 0;
    (Q.facs || []).forEach(function (f) { if (f.k === 'trap') drawFac(f); });
    function facsTo(y) { while (fi < fq.length && fq[fi].y <= y) { if (fq[fi].k !== 'trap') drawFac(fq[fi]); fi++; } }
    us.forEach(function (u) {
      if (u.hp > 0) facsTo(u.y);
      var sx = px(u.x), sy = px(u.y), sc = 3;
      if (R3) { if (u.hp > 0) { if (ROT) { var tp = scr(u.x, u.y, Oath.D3.topH(u)); flat(function () { drawBars(u, tp[0], tp[1] - 4); }); } else drawBars(u, sx, sy - Oath.D3.figH(u) - 4, 0); } return; }
      // 影子
      g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(sx, sy, 15, 5, 0, 0, Math.PI * 2); g.fill();
      if (u.side === 0) { g.strokeStyle = 'rgba(120,150,190,.6)'; } else g.strokeStyle = 'rgba(190,110,90,.6)';
      g.lineWidth = 2; g.beginPath(); g.ellipse(sx, sy, 15, 5, 0, 0, Math.PI * 2); g.stroke();
      var flip = u.face < 0, walking = u.anim > 0 && u.hp > 0 && (Math.floor(u.anim * 3) % 2 === 1);
      var img = u.flash > 0 ? u.hurt[flip ? 1 : 0] : u.img[(flip ? 2 : 0) + (walking ? 1 : 0)];
      var w = img.width * sc, h = img.height * sc, lx = u.lunge > 0 ? u.face * 8 * Math.sin(u.lunge / .25 * Math.PI) : 0;
      var lift = u.mvAnim > 0 ? Math.sin(u.mvAnim / .45 * Math.PI) * 8 : 0;
      g.save();
      g.translate(sx + lx, sy - lift);
      if (u.hp <= 0) { g.globalAlpha = Math.max(0, 1 - u.dead / 2.5) * .8; g.rotate(u.face * -1.35); }
      if (stA(u, 'stun') && u.hp > 0) g.rotate(Math.sin(Q.t * 20) * .06);
      g.drawImage(img, -w / 2, -h * (img.foot || 1), w, h);
      g.restore();
      if (u.hp > 0) drawBars(u, sx, sy - h * (img.foot || 1) - 8);
    });
    function drawBars(u, sx, by) {
      var sy = ROT ? by + Oath.D3.figH(u) : px(u.y);
      {
        var bw = 34;
        g.fillStyle = 'rgba(16,12,8,.8)'; g.fillRect(sx - bw / 2 - 1, by - 1, bw + 2, 5);
        g.fillStyle = u.side === 0 ? '#7a9ab8' : '#b87a64'; g.fillRect(sx - bw / 2, by, bw * u.hp / u.max, 3);
        if (u.shield > 0) { g.fillStyle = '#c8c0a0'; g.fillRect(sx - bw / 2, by - 3, Math.min(bw, bw * u.shield / u.max * 3), 2); }
        g.font = 'bold 12px "Noto Serif TC", serif'; g.textAlign = 'center'; g.fillStyle = 'rgba(16,12,8,.85)'; g.fillText(u.g.name, sx + 1, by - 5); g.fillStyle = '#e8dcb8'; g.fillText(u.g.name, sx, by - 6);
        var icons = []; if (stA(u, 'stun')) icons.push('#c8b870'); if (stA(u, 'burn')) icons.push('#c87a40'); if (stA(u, 'weak')) icons.push('#b08a70'); if (stA(u, 'slow')) icons.push('#8aa0b8'); if (stA(u, 'confuse')) icons.push('#a898c0');
        icons.forEach(function (c, i) { g.fillStyle = c; g.fillRect(sx - icons.length * 4 + i * 8, by + 5, 6, 3); });
        if (stA(u, 'burn')) { g.fillStyle = 'rgba(200,110,50,.7)'; for (var b = 0; b < 3; b++) g.fillRect(sx - 10 + Math.random() * 20, sy - 20 - Math.random() * 30, 3, 4); }
      }
    }
    facsTo(1e9);
    layer(function () { drawVfx(dt, false); drawParts(dt); }, R3on ? .5 : .65);
    // 特效
    Q.fx = Q.fx.filter(function (f) {
      f.t += dt; var k = f.t / f.life; if (k >= 1) return false;
      g.save();
      if (f.k === 'ring') { g.strokeStyle = f.col; g.globalAlpha = 1 - k; g.lineWidth = 4; g.beginPath(); g.ellipse(px(f.x), px(f.y), px(f.r) * (.4 + k * .6), px(f.r) * (.4 + k * .6) * .45, 0, 0, Math.PI * 2); g.stroke(); }
      else if (f.k === 'slash') { g.strokeStyle = '#d0c4a0'; g.globalAlpha = 1 - k; g.lineWidth = 4; g.beginPath(); g.arc(px(f.x), px(f.y) - 22, 22, -1.2 + k, .6 + k); g.stroke(); }
      else if (f.k === 'line' || f.k === 'trail') { g.strokeStyle = f.k === 'trail' ? 'rgba(180,170,140,.6)' : '#c8bc98'; g.globalAlpha = 1 - k; g.lineWidth = f.k === 'trail' ? 10 : 5; g.beginPath(); g.moveTo(px(f.x), px(f.y) - 18); g.lineTo(px(f.x2), px(f.y2) - 18); g.stroke(); }
      else if ((f.k === 'shot' || f.k === 'orb') && R3on) { /* 積木版：箭與光球由 3D 畫 */ }
      else if (f.k === 'shot' || f.k === 'orb') { var cx = f.x + (f.x2 - f.x) * k, cy = f.y + (f.y2 - f.y) * k; g.fillStyle = f.k === 'orb' ? '#a8a0c0' : '#6a5a40'; g.fillRect(px(cx) - (f.k === 'orb' ? 4 : 6), px(cy) - 22, f.k === 'orb' ? 8 : 12, f.k === 'orb' ? 8 : 2); }
      else if (f.k === 'fireball') { for (var i = 0; i < 18; i++) { var a = i / 18 * Math.PI * 2 + k * 2, rr = px(f.r) * (.3 + .7 * ((i * 37) % 10) / 10); g.fillStyle = ['#b85a2a', '#c87a3a', '#a04a24'][i % 3]; g.globalAlpha = 1 - k; g.fillRect(px(f.x) + Math.cos(a) * rr, px(f.y) + Math.sin(a) * rr * .45 - 10 - k * 30, 7, 9); } }
      else if (f.k === 'arrows') { g.fillStyle = '#5a4a34'; for (var i2 = 0; i2 < 16; i2++) { var ax = px(f.x) + Math.cos(i2 * 2.4) * px(f.r) * ((i2 * 13) % 10) / 10, ay = px(f.y) + Math.sin(i2 * 2.4) * px(f.r) * .45 * ((i2 * 7) % 10) / 10; g.fillRect(ax, ay - 80 * (1 - k) - 10, 2, 12); } }
      else if (f.k === 'bolt') { g.strokeStyle = '#b8b490'; g.globalAlpha = 1 - k; g.lineWidth = 3; g.beginPath(); var bx = px(f.x), byy = px(f.y) - 20; g.moveTo(bx, 0); for (var s = 1; s <= 6; s++) g.lineTo(bx + rnd(-12, 12), byy * s / 6); g.stroke(); }
      else if (f.k === 'puff') { g.fillStyle = '#8a8070'; g.globalAlpha = (1 - k) * .6; for (var p2 = 0; p2 < 8; p2++) g.fillRect(px(f.x) + Math.cos(p2) * 20 * k, px(f.y) - 10 - Math.sin(p2) * 14 * k, 6, 6); }
      else if (f.k === 'up') { g.fillStyle = f.col; g.globalAlpha = 1 - k; for (var q = 0; q < 6; q++) g.fillRect(px(f.x) - 12 + q * 5, px(f.y) - 10 - k * 40 - (q % 2) * 8, 3, 6); }
      else if (f.k === 'aura') { if (f.u.hp <= 0) { g.restore(); return false; } g.strokeStyle = f.col; g.globalAlpha = .5; g.lineWidth = 2; g.beginPath(); g.ellipse(px(f.u.x), px(f.u.y), 18 + Math.sin(Q.t * 8) * 2, 7, 0, 0, Math.PI * 2); g.stroke(); }
      else if (f.k === 'wave') { g.fillStyle = 'rgba(160,150,120,' + (.25 * (1 - k)) + ')'; var wx = f.side === 0 ? W * k : W * (1 - k); g.fillRect(wx - 40, 0, 80, Hh); }
      g.restore(); return true;
    });
    // 數字
    Q.nums = Q.nums.filter(function (n) {
      n.t += dt; if (n.t > 1) return false;
      g.font = (n.big ? 'bold 20px' : n.txt ? 'bold 13px' : 'bold 15px') + ' "Noto Serif TC", serif'; g.textAlign = 'center';
      g.globalAlpha = Math.min(1, 2 - n.t * 2);
      var yy = px(n.y) - n.t * 26, s = n.txt || String(n.v), nx = px(n.x);
      if (ROT) { var np = scr(n.x, n.y + 1.6, 1.6 / Oath.D3.CA); nx = np[0]; yy = np[1] - n.t * 26; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); }
      g.fillStyle = 'rgba(16,12,8,.9)'; g.fillText(s, nx + 1, yy + 1); g.fillStyle = n.combo ? '#e0b060' : n.col; g.fillText(s, nx, yy);
      if (ROT) g.restore();
      g.globalAlpha = 1; return true;
    });
    g.restore();
    // 招式名稱：寫在施放的武將頭上
    g.save(); if (!ROT) camT();
    Q.units.forEach(function (u) {
      if (!u.say) return;
      u.say.t += dt; var k = u.say.t;
      if (k > 1.2 || u.hp <= 0) { u.say = null; return; }
      var a2 = Math.min(1, k * 8, (1.2 - k) * 4), sx = px(u.x), sy = px(u.y) - (R3on ? Oath.D3.figH(u) + 30 : 92) - Math.min(1, k * 6) * 6;
      if (ROT) { var sp3 = scr(u.x, u.y, Oath.D3.topH(u)); sx = sp3[0]; sy = sp3[1] - 30 - Math.min(1, k * 6) * 6; }
      g.globalAlpha = a2; g.font = 'bold 16px "Noto Serif TC", serif'; g.textAlign = 'center';
      var tw = g.measureText(u.say.txt).width + 14;
      g.fillStyle = 'rgba(16,12,8,.82)'; g.fillRect(sx - tw / 2, sy - 16, tw, 22);
      g.fillStyle = u.side === 0 ? '#9ab8d0' : '#d8a088'; g.fillRect(sx - tw / 2, sy + 5, tw, 2);
      g.fillStyle = '#e8dcb8'; g.fillText(u.say.txt, sx, sy);
      g.globalAlpha = 1;
    });
    g.restore();
    // 上方的比分與時間
    if (Q.skirm && (Q.phase === 'battle' || Q.phase === 'skirmEnd')) {
      g.fillStyle = 'rgba(16,12,8,.72)'; g.fillRect(W / 2 - 190, 6, 380, 40);
      g.font = 'bold 17px "Noto Serif TC", serif'; g.textAlign = 'center'; g.fillStyle = '#e8dcb8'; g.fillText(Q.skirm.opt.title || '交戰', W / 2, 26);
      g.font = '12px "Noto Serif TC", serif'; g.fillStyle = '#b8ac90'; g.fillText(TERR[Q.terrs[0]].name + '　剩餘 ' + Math.max(0, Q.tlim - Q.t).toFixed(0) + ' 秒', W / 2, 41);
    } else if (Q.phase === 'battle' || Q.phase === 'roundEnd') {
      g.fillStyle = 'rgba(16,12,8,.72)'; g.fillRect(W / 2 - 150, 6, 300, 40);
      g.font = 'bold 18px "Noto Serif TC", serif'; g.textAlign = 'center'; g.fillStyle = '#e8dcb8';
      g.fillText('我軍 ' + Q.score[0] + ' ： ' + Q.score[1] + ' 電腦', W / 2, 26);
      g.font = '12px "Noto Serif TC", serif'; g.fillStyle = '#b8ac90';
      g.fillText('第 ' + (Q.round + 1) + ' 戰・' + TERR[Q.terrs[Q.round]].name + '　' + FORMS[Q.my.form].name + ' vs ' + FORMS[Q.ai.form].name + '　' + Math.max(0, 90 - Q.t).toFixed(0) + ' 秒', W / 2, 41);
    }
  }
  function loop() {
    var last = performance.now();
    function f(now) {
      Q.raf = requestAnimationFrame(f);
      if (!Q.open) return;
      var dt = Math.min(.05, (now - last) / 1000); last = now; Q.rdt = dt;
      var simDt = dt * Q.speed;
      if (Q.phase === 'battle') {
        if (Q.freeze > 0) { Q.freeze -= dt; } else { var n = Math.ceil(simDt / .02); for (var i = 0; i < n && Q.phase === 'battle'; i++) step(simDt / n); }
      }
      Q.shake *= Math.exp(-dt * 10);
      draw(Q.freeze > 0 ? 0 : simDt);
    }
    Q.raf = requestAnimationFrame(f);
  }

  // ════════════════ 介面 ════════════════
  function icon(x, flip) { var B3 = window.Oath && window.Oath.B3; if (S.L3 && B3 && B3.canSnap && B3.canSnap() && window.Oath.view3d !== false) { var sn = B3.snap(S.L3.lookOf(x), { w: 112, h: 112, mode: 'head', bg: '#2e2820' }); if (sn) return sn.toDataURL(); } var im = S.spriteImg(spr(x), { a: x.col, b: '#c8a858' }, 0, !!flip); var c = document.createElement('canvas'); c.width = c.height = 56; var gg = c.getContext('2d'); gg.imageSmoothingEnabled = false; var s = 56 / Math.max(im.width, im.height); gg.drawImage(im, (56 - im.width * s) / 2, (56 - im.height * s) / 2, im.width * s, im.height * s); return c.toDataURL(); }
  var iconCache = {};
  function ic(id) { return iconCache[id] || (iconCache[id] = icon(GBY[id])); }
  function trChips(x) { var b = TRB[x.tb], t = TRS[x.ts]; return '<div class="dtr"><span class="tb" title="' + esc(b.d) + '">' + b.n + '</span><span class="ts" title="' + esc(t.d) + '">' + t.n + '</span></div>'; }
  function genCard(id, cls, extra) {
    var x = GBY[id];
    return '<div class="dcard ' + (cls || '') + '" data-g="' + id + '"><img src="' + ic(id) + '"><b>' + x.name + '</b><small>' + TYPE[x.type].name + '・' + { shu: '蜀', wei: '魏', wu: '吳', qun: '群' }[x.fac] + '</small>' +
      '<div class="dst"><i>武 ' + x.str + '</i><i>統 ' + x.lead + '</i><i>智 ' + x.int + '</i><i>速 ' + x.agi + '</i><i class="tp">兵力 ' + troops(x) + '</i></div>' +
      trChips(x) + '<div class="dmv">' + x.moves.map(function (m) { return '<span title="' + esc(MV[m].desc) + '">' + MV[m].name + '</span>'; }).join('') + '</div>' + (extra || '') + '</div>';
  }
  function ui() {
    var u = $('duel-ui'); if (!u) return;
    var h = '';
    if (Q.phase === 'intro') {
      var st = stats();
      h = '<div class="dpanel dintro"><h2>⚔ 名將對決</h2><p>你與電腦輪流從兩百位三國名將（魏、蜀、吳、群各五十位）中挑選五位，組成隊伍。<br>共五戰，先贏三戰者勝。每一戰換一種地形。</p>' +
        '<ul><li><b>陣型</b>：七種陣型互相剋制（鋒矢 › 鶴翼 › 長蛇 › 方圓 › 魚鱗 › 雁行 › 鋒矢），剋制對方傷害 +10%。</li>' +
        '<li><b>地形</b>：平原利騎兵、山地利弓兵、森林利火計、江河利江東武將、雪原拖慢全軍、城池利謀士與弓兵。</li>' +
        '<li><b>招式搭配</b>：每位武將有四招，每戰帶兩招。暈眩、灼燒、破甲、緩速可以和其他武將的招式「連攜」加倍傷害。</li>' +
        '<li><b>特性</b>：每位武將有兩個特性：一個增益（自身或全軍的能力加成，或擅長某種地形），一個特殊能力（反擊、吸血、連擊、不屈、神醫、鬼才……）。</li><li><b>羈絆</b>：五虎上將、曹魏虎將、江東英傑、臥龍冢虎……同隊會有加成。</li></ul>' +
        '<p class="drec">戰績：' + st.w + ' 勝 ' + st.l + ' 敗</p>' +
        '<div class="dbtns"><button data-a="start" class="big">開始選將</button><button data-a="quit">回主選單</button></div></div>';
    } else if (Q.phase === 'draft') {
      var my = Q.order[Q.turn] === 0;
      h = '<div class="dpanel ddraft"><div class="dhead"><h3>選將　' + (my ? '<em>輪到你選</em>' : '<em class="cpu">電腦選擇中…</em>') + '</h3><span>' + (Q.first === 0 ? '你先手' : '電腦先手') + '・蛇形順序（' + Q.order.map(function (s, i) { return '<i class="' + (i === Q.turn ? 'on ' : '') + (s ? 'c' : 'p') + '">' + (s ? '電' : '你') + '</i>'; }).join('') + '）</span></div>' +
        '<div class="dteams"><div><b>我軍</b> ' + Q.mine.map(function (id) { return '<img src="' + ic(id) + '" title="' + GBY[id].name + '">'; }).join('') + '</div><div><b>電腦</b> ' + Q.cpu.map(function (id) { return '<img src="' + ic(id) + '" title="' + GBY[id].name + '">'; }).join('') + '</div></div>' +
        '<div class="dbonds">' + bondsHint(Q.mine) + '</div>' +
        '<div class="dfilt">' + [['all', '全部'], ['wei', '魏'], ['shu', '蜀'], ['wu', '吳'], ['qun', '群']].map(function (f) { return '<button data-filt="' + f[0] + '" class="' + ((Q.filt || 'all') === f[0] ? 'on' : '') + '">' + f[1] + '</button>'; }).join('') + '<span>｜</span>' + [['all', '全兵種'], ['gen', '步將'], ['cav', '騎將'], ['bow', '弓將'], ['str', '謀士']].map(function (f) { return '<button data-tfilt="' + f[0] + '" class="' + ((Q.tfilt || 'all') === f[0] ? 'on' : '') + '">' + f[1] + '</button>'; }).join('') + '<input type="search" id="dsearch" placeholder="搜尋名字" value="' + esc(Q.q || '') + '"><label><input type="checkbox" data-hide="1"' + (Q.hideTaken ? ' checked' : '') + '> 隱藏已選</label></div>' +
        '<div class="dgrid">' + GENS.filter(function (x) { var taken = Q.mine.indexOf(x.id) >= 0 || Q.cpu.indexOf(x.id) >= 0; return (!Q.q || x.name.indexOf(Q.q) >= 0 || x.zi.indexOf(Q.q) >= 0) && ((Q.filt || 'all') === 'all' || x.fac === Q.filt) && ((Q.tfilt || 'all') === 'all' || x.type === Q.tfilt) && !(Q.hideTaken && taken); }).map(function (x) { var taken = Q.mine.indexOf(x.id) >= 0 ? 'mine' : Q.cpu.indexOf(x.id) >= 0 ? 'cpu' : ''; return genCard(x.id, (taken ? 'taken ' + taken : my ? 'can' : ''), taken ? '<div class="tk">' + (taken === 'mine' ? '我軍' : '電腦') + '</div>' : ''); }).join('') + '</div>' +
        '<div class="dbtns"><button data-a="quit">放棄，回主選單</button></div></div>';
    } else if (Q.phase === 'prep') {
      var tk = Q.terrs[Q.round], T = TERR[tk];
      h = '<div class="dpanel dprep"><div class="dhead"><h3>第 ' + (Q.round + 1) + ' 戰　<em>' + T.name + '</em>　比分 ' + Q.score[0] + ' : ' + Q.score[1] + '</h3><span>' + T.desc + '</span></div>' +
        '<div class="dterrs">' + Q.terrs.map(function (k, i) { var lg = Q.log[i]; return '<i class="' + (i === Q.round ? 'on' : '') + (lg ? (lg.w === 0 ? ' w' : ' l') : '') + '">' + (i + 1) + '・' + TERR[k].name + (lg ? (lg.w === 0 ? ' 勝' : ' 敗') : '') + '</i>'; }).join('') + '</div>' +
        '<div class="dfacs"><b>本戰設施</b> ' + planFacs().map(function (p) { return '<i title="' + esc(FAC[p.k].desc) + '">' + FAC[p.k].name + '<small>' + FAC[p.k].desc + '</small></i>'; }).join('') + '</div>' +
        '<div class="dforms">' + FORM_KEYS.map(function (k) { var F = FORMS[k], ok = formOK(Q.my, k); return '<button data-form="' + k + '" class="' + (Q.my.form === k ? 'on' : '') + (ok ? '' : ' dis') + '" title="' + esc(F.desc + (F.beats ? '；剋制 ' + FORMS[F.beats].name : '')) + '">' + F.name + '</button>'; }).join('') + '</div>' +
        '<p class="dfdesc">' + FORMS[Q.my.form].desc + (FORMS[Q.my.form].beats ? '　剋制：' + FORMS[FORMS[Q.my.form].beats].name : '') + (Q.lastMyForm ? '　（電腦可能會針對你上一戰的「' + FORMS[Q.lastMyForm].name + '」）' : '') + '</p>' +
        '<div class="dlayout">' + formSvg(Q.my) + '<div class="dlist">' + Q.my.team.map(function (m, i) {
          return '<div class="drow" data-slot="' + i + '"><span class="pos">' + (i + 1) + '</span><img src="' + ic(m.g.id) + '"><b>' + m.g.name + '</b>' + trChips(m.g).replace('dtr', 'dtr row') + '<button class="mvup" data-up="' + i + '" title="往前排">▲</button>' +
            '<div class="dmvs">' + m.g.moves.map(function (id) { var x = MV[id], on = m.load.indexOf(id) >= 0, tb = (x.t && x.t[tk]) || (x.tag === 'fire' && T.fire) ? ' tb' : ''; return '<button data-mv="' + i + ':' + id + '" class="' + (on ? 'on' : '') + tb + '" title="' + esc(x.desc + '（冷卻 ' + x.cd + ' 秒）') + '">' + x.name + '</button>'; }).join('') + '</div></div>';
        }).join('') + '</div></div>' +
        '<div class="dcombo"><b>羈絆</b> ' + (bondsOf(Q.my.team.map(function (m) { return m.g.id; })).map(function (b) { return '<i>' + b.b.name + '</i>'; }).join('') || '<small>（無）</small>') +
        '　<b>連攜</b> ' + (combosOf(Q.my.team).map(function (c) { return '<i title="' + esc(c.txt) + '">' + esc(c.txt) + '</i>'; }).join('') || '<small>（無：試試搭配暈眩／破甲與對應的加倍招式）</small>') + '</div>' +
        '<div class="dbtns"><button data-a="fight" class="big">開戰！</button><button data-a="auto">幫我配置</button><button data-a="quit">放棄</button></div></div>';
    } else if (Q.phase === 'battle') {
      h = '<div class="dbar"><button data-a="spd">速度 ×' + Q.speed + '</button><button data-a="skip">跳過</button></div>';
    } else if (Q.phase === 'roundEnd' || Q.phase === 'matchEnd') {
      var lg = Q.log[Q.log.length - 1], win = lg.w === 0;
      h = '<div class="dpanel dend ' + (win ? 'w' : 'l') + '"><h2>' + (Q.phase === 'matchEnd' ? (Q.result === 'win' ? '🏆 你贏得了名將對決！' : '電腦贏得了名將對決') : (win ? '第 ' + (lg.round + 1) + ' 戰　勝利！' : '第 ' + (lg.round + 1) + ' 戰　落敗')) + '</h2>' +
        '<p>比分 ' + Q.score[0] + ' : ' + Q.score[1] + (lg.timeout ? '（時間到，以剩餘兵力判定）' : '') + '</p>' +
        '<p>本戰 MVP：' + esc(lg.mvp || '—') + '　　陣型：' + FORMS[lg.myForm].name + ' vs ' + FORMS[lg.aiForm].name + (FORMS[lg.myForm].beats === lg.aiForm ? '（你剋制對方）' : FORMS[lg.aiForm].beats === lg.myForm ? '（被對方剋制）' : '') + '</p>' +
        '<div class="dmvp">' + Q.units.slice().sort(function (a, b) { return b.dmg - a.dmg; }).slice(0, 6).map(function (u) { return '<i class="' + (u.side ? 'c' : 'p') + '">' + u.g.name + ' ' + Math.round(u.dmg) + '</i>'; }).join('') + '</div>' +
        '<div class="dbtns">' + (Q.phase === 'matchEnd' ? '<button data-a="again" class="big">再來一局</button><button data-a="quit">回主選單</button>' : '<button data-a="next" class="big">下一戰</button>') + '</div></div>';
    }
    u.innerHTML = h;
  }
  function bondsHint(ids) {
    var on = bondsOf(ids).map(function (b) { return '<i class="on">' + b.b.name + '</i>'; });
    var near = BONDS.filter(function (b) { var n = b.ids.filter(function (i) { return ids.indexOf(i) >= 0; }).length; return n > 0 && n < b.need; }).map(function (b) { return '<i title="' + esc(b.desc) + '">' + b.name + '（差 ' + (b.need - b.ids.filter(function (i) { return ids.indexOf(i) >= 0; }).length) + '）</i>'; });
    return '<b>羈絆</b> ' + (on.concat(near).join('') || '<small>挑同一陣營或有淵源的武將，會有羈絆加成</small>');
  }
  function formSvg(side) {
    var F = FORMS[side.form], s = 18;
    var h = '<svg class="dform" viewBox="-10 -110 120 220" width="120" height="200"><rect x="-10" y="-110" width="120" height="220" fill="#2a2620"/><line x1="100" y1="-105" x2="100" y2="105" stroke="#8a6a50" stroke-dasharray="4 4"/><text x="104" y="0" fill="#a08a70" font-size="10" writing-mode="tb">敵軍方向</text>';
    F.pos.forEach(function (p, i) { var x = 90 - p[0] * s, y = p[1] * s, m = side.team[i]; h += '<circle cx="' + x + '" cy="' + y + '" r="10" fill="' + (m ? m.g.col : '#555') + '" stroke="#c8b890"/><text x="' + x + '" y="' + (y + 4) + '" text-anchor="middle" font-size="10" fill="#e8dcb8">' + (m ? m.g.name[0] : i + 1) + '</text>'; });
    return h + '</svg>';
  }
  function autoPrep(side) {
    var save = Q.ai; Q.ai = side; cpuPrep(); Q.ai = save;
  }
  function onClick(ev) {
    var hb = ev.target.closest('input[data-hide]'); if (hb) { Q.hideTaken = hb.checked; ui(); return; }
    var b = ev.target.closest('button, .dcard.can'); if (!b) return;
    if (b.dataset.filt) { Q.filt = b.dataset.filt; ui(); return; }
    if (b.dataset.tfilt) { Q.tfilt = b.dataset.tfilt; ui(); return; }
    if (b.classList.contains('dcard')) { if (Q.phase === 'draft' && Q.order[Q.turn] === 0) takePick(b.dataset.g, 0); return; }
    var a = b.dataset.a;
    if (a === 'start' || a === 'again') return newMatch();
    if (a === 'quit') { if (Q.phase === 'intro' || Q.phase === 'matchEnd' || confirm('放棄這一局？')) { Q.phase = 'intro'; Du.close(); } return; }
    if (b.dataset.form) { if (!b.classList.contains('dis')) { Q.my.form = b.dataset.form; ui(); } else alert('八卦陣需要隊中有智力 95 以上的謀士'); return; }
    if (b.dataset.up != null) { var i = +b.dataset.up; if (i > 0) { var t = Q.my.team[i]; Q.my.team[i] = Q.my.team[i - 1]; Q.my.team[i - 1] = t; ui(); } return; }
    if (b.dataset.mv) {
      var p = b.dataset.mv.split(':'), m = Q.my.team[+p[0]], id = p[1], k = m.load.indexOf(id);
      if (k >= 0) { if (m.load.length > 1) m.load.splice(k, 1); }
      else { if (m.load.length >= 2) m.load.shift(); m.load.push(id); }
      ui(); return;
    }
    if (a === 'auto') { autoPrep(Q.my); ui(); return; }
    if (a === 'fight') {
      Q.my.team.forEach(function (m) { while (m.load.length < 2) { var f = m.g.moves.filter(function (x) { return m.load.indexOf(x) < 0; })[0]; m.load.push(f); } });
      cpuPrep(); makeUnits(); Q.phase = 'battle'; ui(); return;
    }
    if (a === 'spd') { Q.speed = Q.speed === 1 ? 2 : Q.speed === 2 ? 4 : 1; ui(); return; }
    if (a === 'skip') { var guard = 0; Du.noFx = true; while (Q.phase === 'battle' && guard++ < 20000) step(.05); Du.noFx = false; Q.vfx = []; Q.parts = []; Q.dim = 0; return; }
    if (a === 'next') { Q.round++; Q.phase = 'prep'; prepView(); ui(); return; }
  }

  // ════════════════ 測試用：整場自動模擬（不畫圖）════════════════
  Du.simMatch = function (myIds, aiIds, opt) {
    opt = opt || {}; Du.noFx = true;
    Q.pool = []; Q.mine = myIds.slice(); Q.cpu = aiIds.slice(); Q.score = [0, 0]; Q.round = 0; Q.log = []; Q.facPlan = [];
    Q.terrs = opt.terrs || ['plain', 'hill', 'forest', 'river', 'snow'];
    setupTeams();
    while (Q.score[0] < 3 && Q.score[1] < 3) {
      var save = Q.ai; Q.ai = Q.my; cpuPrep(); Q.ai = save; if (opt.myForm) Q.my.form = opt.myForm;
      cpuPrep(); if (opt.aiForm) Q.ai.form = opt.aiForm;
      makeUnits(); Q.phase = 'battle';
      var n = 0; while (Q.phase === 'battle' && n++ < 4000) step(.05);
      Q.round++;
    }
    Du.noFx = false; Q.vfx = []; Q.parts = [];
    return { score: Q.score.slice(), log: Q.log.slice() };
  };
  Du.troops = troops; Du.TRB = TRB; Du.TRS = TRS; Du.TYPE = TYPE; Du.TERR = TERR; Du.spr = spr;
  // ════════════════ 給戰棋用的「交戰」：雙方各 1～5 人，打到時間到或一方全滅 ════════════════
  // opt = { A: [{ g, load, hp, max, ref }], B: [...], terr, title, time, defSide, defMul, instant }
  // cb(result)：result.A / result.B 依序是 { ref, hp, dmg, kills }，result.win = 0 / 1 / null（時間到）
  Du.skirmish = function (opt, cb) {
    ensureOverlay();
    Q.skirm = { opt: opt, cb: cb }; Q.terrs = [opt.terr || 'plain']; Q.round = 0; Q.score = [0, 0]; Q.log = []; Q.facPlan = [[]];
    Q.my = { team: opt.A.map(function (a) { return { g: a.g, load: a.load }; }), form: opt.formA || 'yulin' };
    Q.ai = { team: opt.B.map(function (a) { return { g: a.g, load: a.load }; }), form: opt.formB || 'yulin' };
    makeUnits();
    Q.tlim = opt.time || 16;
    var ia = 0, ib = 0;
    Q.units.forEach(function (u) {
      var src = u.side === 0 ? opt.A[ia++] : opt.B[ib++];
      u.ref = src.ref; u.hp = src.hp; u.max = src.max; u.kills = 0;
      u.x += u.side === 0 ? 2 : -2;
      if (opt.defSide === u.side && opt.defMul) u.md.def *= opt.defMul;
    });
    Q.phase = 'battle';
    if (opt.instant) {
      Du.noFx = true; var n = 0; while (Q.phase === 'battle' && n++ < 4000) step(.05); Du.noFx = false;
      return;
    }
    Q.speed = opt.speed || Q.speed || 1;
    $('duel').hidden = false; Q.open = true; ui();
    if (!Q.raf) loop();
  };
  function skirmEnd(w, timeout) {
    var sk = Q.skirm, res = { A: [], B: [], win: timeout ? null : w };
    Q.units.forEach(function (u) { (u.side === 0 ? res.A : res.B).push({ ref: u.ref, hp: Math.max(0, Math.round(u.hp)), dmg: Math.round(u.dmg), kills: u.kills || 0 }); });
    Q.phase = 'skirmEnd'; ui();
    function done() { Q.skirm = null; Q.vfx = []; Q.parts = []; Q.dim = 0; if (!sk.opt.instant) { Q.open = false; $('duel').hidden = true; } sk.cb(res); }
    if (sk.opt.instant) Promise.resolve().then(done); else setTimeout(done, Du.fast ? 0 : 900);
  }
  Du.cast = cast; Du.makeUnits = makeUnits; Du.setupTeams = setupTeams;
  Du.GENS = GENS; Du.MV = MV; Du.FORMS = FORMS; Du.TERR = TERR; Du.BONDS = BONDS; Du.Q = Q; Du.step = step; Du.bondsOf = bondsOf; Du.combosOf = combosOf;
})();
