// species.umd.js — 自动生成（gen_umd.js，源：lib/species.js）。勿手改，改源后重新生成。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.SpeciesMod = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
// species.js — 原创种族 / 属性克制 / 技能库（正式版）
'use strict';

const ELEMENT_NAMES = { fire:'火', water:'水', grass:'草', electric:'电', ice:'冰', rock:'岩', dark:'暗', psy:'智', none:'普通' };

// 克制表 CHART[攻击属性][防御属性] = 倍率（缺省 1）
// v13.1：由 2.0/0.5 收窄为 1.5/0.7（避免 4× 生死差导致 SS 圣龙打水/岩 0% 胜率），并补足岩克电
const CHART = {
  fire:     { grass:1.5, ice:1.5, water:0.7, rock:0.7, fire:0.7 },
  water:    { fire:1.5, rock:1.5, water:0.7, grass:0.7 },
  grass:    { water:1.5, rock:1.5, fire:0.7, grass:0.7, ice:0.7 },
  electric: { water:1.5, electric:0.7, grass:0.7, rock:0.7 },
  ice:      { grass:1.5, ice:0.7, fire:0.7, rock:0.7 },
  rock:     { fire:1.5, ice:1.5, electric:1.5, rock:0.7, grass:0.7, water:0.7 },
  dark:     { psy:1.5, dark:0.7 },
  psy:      { dark:1.5, psy:0.7 },
  none:     {}
};

function typeMult(atkElement, defElement) {
  return (CHART[atkElement] && CHART[atkElement][defElement]) || 1;
}

// 技能：{id, name, element, power, unlockLv, kind, cd?, healPct?, shieldTurns?, desc?}
// v13.1：保留原有技能 ID 兼容存档与测试；重做为「本系普攻 / 异属性补盲 / 战术功能(回复/护盾,CD2) / 觉醒大招(CD2)」
// kind: phys(物攻 atk/def) | spec(特攻 wis/wis) | heal(回复生命) | shield(护盾减伤40%)
const SKILLS = [
  // 焰狼·弗拉姆（火·物/特兼备）
  { id:'f1', name:'火花喷溅',   element:'fire',     power:32, unlockLv:1,  kind:'phys' },
  { id:'f2', name:'焦叶飞袭',   element:'grass',    power:48, unlockLv:8,  kind:'phys', desc:'补盲克制水/岩' },
  { id:'f3', name:'暖焰护盾',   element:'fire',     power:0,  unlockLv:15, kind:'shield', cd:3, shieldTurns:2, healPct:0.14, desc:'护盾减伤50%+回14%' },
  { id:'f4', name:'炎王咆哮',   element:'fire',     power:82, unlockLv:20, kind:'spec',   cd:2, desc:'高爆发大招' },
  // 雷隼·伏特（电·特攻迅捷）
  { id:'e1', name:'电光一闪',   element:'electric', power:32, unlockLv:1,  kind:'spec' },
  { id:'e2', name:'寒羽破阵',   element:'ice',      power:48, unlockLv:8,  kind:'spec', desc:'补盲克制草' },
  { id:'e3', name:'静电场盾',   element:'electric', power:0,  unlockLv:15, kind:'shield', cd:3, shieldTurns:2, healPct:0.14, desc:'护盾减伤50%+回14%' },
  { id:'e4', name:'天雷破空',   element:'electric', power:82, unlockLv:20, kind:'spec',   cd:2, desc:'高爆发大招' },
  // 玄龟·潮岩（水·稳健回复）
  { id:'w1', name:'水花喷射',   element:'water',    power:30, unlockLv:1,  kind:'spec' },
  { id:'w2', name:'碎冰冲撞',   element:'ice',      power:46, unlockLv:8,  kind:'phys', desc:'补盲克制草' },
  { id:'w3', name:'潮汐甘霖',   element:'water',    power:0,  unlockLv:15, kind:'heal',   cd:3, healPct:0.20, desc:'回复20%生命' },
  { id:'w4', name:'沧海皇怒',   element:'water',    power:78, unlockLv:20, kind:'spec',   cd:2, desc:'高爆发大招' },
  // 影豹·夜刃（暗·物攻奇袭）
  { id:'d1', name:'暗影利爪',   element:'dark',     power:32, unlockLv:1,  kind:'phys' },
  { id:'d2', name:'星石突袭',   element:'rock',     power:48, unlockLv:8,  kind:'phys', desc:'补盲克制火/冰/电' },
  { id:'d3', name:'夜幕披风',   element:'dark',     power:0,  unlockLv:15, kind:'shield', cd:3, shieldTurns:2, healPct:0.14, desc:'护盾减伤50%+回14%' },
  { id:'d4', name:'永夜之刃',   element:'dark',     power:82, unlockLv:20, kind:'phys',   cd:2, desc:'高爆发大招' },
  // 灵狐·月见（智·特攻治愈）
  { id:'p1', name:'念力星波',   element:'psy',      power:30, unlockLv:1,  kind:'spec' },
  { id:'p2', name:'月霜轻刃',   element:'ice',      power:46, unlockLv:8,  kind:'spec', desc:'补盲克制草' },
  { id:'p3', name:'月华洗礼',   element:'psy',      power:0,  unlockLv:15, kind:'heal',   cd:3, healPct:0.20, desc:'回复20%生命' },
  { id:'p4', name:'心灵风暴',   element:'psy',      power:78, unlockLv:20, kind:'spec',   cd:2, desc:'高爆发大招' },
  // 岩熊·磐岳（岩·重装守护）
  { id:'r1', name:'碎石飞掷',   element:'rock',     power:32, unlockLv:1,  kind:'phys' },
  { id:'r2', name:'青藤熊掌',   element:'grass',    power:48, unlockLv:8,  kind:'phys', desc:'补盲克制水/岩' },
  { id:'r3', name:'磐岳守护',   element:'rock',     power:0,  unlockLv:15, kind:'shield', cd:3, shieldTurns:2, healPct:0.14, desc:'护盾减伤50%+回14%' },
  { id:'r4', name:'磐岳震怒',   element:'rock',     power:82, unlockLv:20, kind:'phys',   cd:2, desc:'高爆发大招' },
  // 棘龙·苍棘（草·生机回复）
  { id:'g1', name:'藤鞭抽击',   element:'grass',    power:30, unlockLv:1,  kind:'phys' },
  { id:'g2', name:'砾石飞叶',   element:'rock',     power:46, unlockLv:8,  kind:'phys', desc:'补盲克制火/冰/电' },
  { id:'g3', name:'春露回生',   element:'grass',    power:0,  unlockLv:15, kind:'heal',   cd:3, healPct:0.20, desc:'回复20%生命' },
  { id:'g4', name:'万棘之王',   element:'grass',    power:78, unlockLv:20, kind:'phys',   cd:2, desc:'高爆发大招' },
  // 霜鹰·凛羽（冰·特攻灵巧）
  { id:'i1', name:'冰粒连射',   element:'ice',      power:32, unlockLv:1,  kind:'spec' },
  { id:'i2', name:'融雪水刃',   element:'water',    power:48, unlockLv:8,  kind:'spec', desc:'补盲克制火/岩' },
  { id:'i3', name:'极光冰幕',   element:'ice',      power:0,  unlockLv:15, kind:'shield', cd:3, shieldTurns:2, healPct:0.14, desc:'护盾减伤50%+回14%' },
  { id:'i4', name:'极光风暴',   element:'ice',      power:82, unlockLv:20, kind:'spec',   cd:2, desc:'高爆发大招' },
  // 隐藏灵伴技能（S/SS 达标解锁后才可选）
  // 幻鹿·灵霄（S）
  { id:'k1', name:'星光弹',     element:'psy',      power:34, unlockLv:1,  kind:'spec' },
  { id:'k2', name:'碧潮之角',   element:'water',    power:50, unlockLv:8,  kind:'spec', desc:'补盲克制火/岩' },
  { id:'k3', name:'灵霄赐福',   element:'psy',      power:0,  unlockLv:15, kind:'heal',   cd:3, healPct:0.22, desc:'回复22%生命' },
  { id:'k4', name:'万象归灵',   element:'psy',      power:84, unlockLv:20, kind:'spec',   cd:2, desc:'S级高爆发大招' },
  // 圣龙·曜天（SS）
  { id:'h1', name:'龙息扫荡',   element:'fire',     power:38, unlockLv:1,  kind:'spec' },
  { id:'h2', name:'曜天雷闪',   element:'electric', power:50, unlockLv:8,  kind:'spec', desc:'补盲克制水' },
  { id:'h3', name:'日耀龙鳞',   element:'fire',     power:0,  unlockLv:15, kind:'shield', cd:3, shieldTurns:2, healPct:0.16, desc:'护盾减伤50%+回16%' },
  { id:'h4', name:'圣龙降世',   element:'fire',     power:88, unlockLv:20, kind:'spec',   cd:2, desc:'SS级高爆发大招' },
  // 中性技能（Boss / 通用）
  { id:'n1', name:'猛击',       element:'none',     power:25, unlockLv:1,  kind:'phys' },
  { id:'n2', name:'强力撞击',   element:'none',     power:45, unlockLv:1,  kind:'phys' },
  { id:'n3', name:'毁灭重压',   element:'none',     power:65, unlockLv:1,  kind:'phys' }
];
const skillById = id => SKILLS.find(s => s.id === id);

// 种族：普通总和统一 48–50（v13.1 补强 volt 至 49）；S=66、SS=72
// tier：普通 undefined / 'S' / 'SS'——隐藏灵伴，达到门槛才可选，羁绊加成 +5%（觉醒可叠加至 +8%）
const SPECIES = [
  { id:'firam',  name:'焰狼·弗拉姆', element:'fire',     emoji:'🐺', base:{atk:12,def:8,hp:10,spd:10,wis:9},  growth:['atk','spd','hp','def','wis'], evo:['小焰','焰狼','炎狱狼王'], skills:['f1','f2','f3','f4'] },
  { id:'volt',   name:'雷隼·伏特',   element:'electric', emoji:'🦅', base:{atk:9,def:8,hp:10,spd:12,wis:11},  growth:['spd','wis','hp','atk','def'], evo:['雷雏','雷隼','雷霆鹏王'], skills:['e1','e2','e3','e4'] },
  { id:'tidal',  name:'玄龟·潮岩',   element:'water',    emoji:'🐢', base:{atk:8,def:12,hp:13,spd:6,wis:10},  growth:['def','hp','wis','atk','spd'], evo:['小玄','玄龟','沧海玄皇'], skills:['w1','w2','w3','w4'] },
  { id:'night',  name:'影豹·夜刃',   element:'dark',     emoji:'🐆', base:{atk:12,def:8,hp:9,spd:12,wis:8},   growth:['atk','spd','hp','wis','def'], evo:['影幼','影豹','暗夜豹王'], skills:['d1','d2','d3','d4'] },
  { id:'luna',   name:'灵狐·月见',   element:'psy',      emoji:'🦊', base:{atk:8,def:9,hp:9,spd:10,wis:12},   growth:['wis','spd','hp','atk','def'], evo:['小灵','灵狐','月神天狐'], skills:['p1','p2','p3','p4'] },
  { id:'mount',  name:'岩熊·磐岳',   element:'rock',     emoji:'🐻', base:{atk:11,def:12,hp:13,spd:5,wis:8},  growth:['hp','def','atk','wis','spd'], evo:['小磐','岩熊','磐岳巨熊'], skills:['r1','r2','r3','r4'] },
  { id:'thorn',  name:'棘龙·苍棘',   element:'grass',    emoji:'🦎', base:{atk:10,def:10,hp:11,spd:9,wis:10}, growth:['hp','atk','def','spd','wis'], evo:['苍苗','棘龙','苍棘龙王'], skills:['g1','g2','g3','g4'] },
  { id:'rime',   name:'霜鹰·凛羽',   element:'ice',      emoji:'🐧', base:{atk:8,def:9,hp:9,spd:12,wis:11},   growth:['spd','wis','hp','atk','def'], evo:['凛雏','霜鹰','凛冬之翼'], skills:['i1','i2','i3','i4'] },
  // —— 隐藏灵伴（学期门槛解锁）——
  { id:'kirin',  name:'幻鹿·灵霄',   element:'psy',      tier:'S',  emoji:'🦌', base:{atk:12,def:11,hp:13,spd:13,wis:16}, growth:['wis','spd','atk','hp','def'], evo:['灵光幼鹿','幻鹿','灵霄神鹿'], skills:['k1','k2','k3','k4'], hidden:true },
  { id:'dragon', name:'圣龙·曜天',   element:'fire',     tier:'SS', emoji:'🐉', base:{atk:14,def:13,hp:15,spd:14,wis:15}, growth:['atk','def','hp','wis','spd'], evo:['曜天幼龙','圣龙','曜天圣皇'], skills:['h1','h2','h3','h4'], hidden:true }
];
const speciesById = id => SPECIES.find(s => s.id === id) || null;

// 生成 Boss：前期给新手留出试错空间，之后随等级缓慢收紧，但**不让孩子陷入必败**。
//
// 2026-09-08 重新标定：旧系数为 单挑倍率 0.70 起、每级 +0.045（上限 1.16），属性基数
// `n + level*0.8`。实测（scripts/boss-winrate-scan.js，真实战斗代码蒙特卡洛）发现
// Boss 五维 Lv1→Lv12 成长 +76，而孩子同期仅 +22（约 3.5 倍），血量倍率 ×4.84 vs 孩子 ×2.19，
// 导致 Lv4 起孩子首战胜率直接归零（Lv5~Lv15 全 0%），与「渐进式难度」的设计意图完全相反。
// 现按网格搜索（scripts/boss-tune-search.js，以 Lv1~Lv15 胜率落入 70%~85% 为目标）重新标定，
// 评分从 3.890 降到 0.170：属性成长降到 +0.5/级、单挑倍率固定 0.85、血量缓升 0.01/级。
// 单挑倍率按「孩子技能解锁台阶」分段：全物种技能 power 统一在 Lv1/8/15/20 解锁
// （25/45/65/80），孩子战力在这三档跃升，Boss 强度必须同步跃升才不会失衡。
// 用单一倍率时实测：Lv1-3≈82-85%、Lv4-7 崩到 18-32%、Lv8+ 又涨到 85-96%（锯齿）。
// 分段后（scripts/boss-tune-search.js，评分 0.840 → 0.440）各档均回到可玩区间。
// 2026-10-16 二次标定（v12.2）：v9 赛季 Boss 换皮时把 n1/n2/n3（element:none 无 STAB，
// 平均 power 45）换成了物种技能组（恒定 STAB 1.5 + power80 狂暴 + 全部无视解锁等级），
// Boss 输出实际放大约 79%，而 BOSS_TUNE 未随标定 —— 模拟试玩（10 家庭×10 天蒙特卡洛）
// 实测胜率 Lv0-4≈45% → Lv5-9≈18-27% → Lv10+≈8%，原「防 Lv5+ 必败」失效。
// 修正：① Boss 技能与孩子同规则按 unlockLv 解锁（对称性）；② BOSS_TUNE 网格重标定
// （scripts/boss-recalibrate.js 324 组合粗筛 + scripts/boss-tune-verify.js 3 候选精比，
// 目标带 Lv1-4 55-70% / Lv5-9 45-60% / Lv10-14 40-55% / Lv15+ 35-50%）。
// 定稿取 mulC=1.05 候选（高级段胜率 41-44%，避免 34% 贴下限的挫败感），
// 三 Boss（克制/被克/中性）平均、典型孩子（均衡加点随机出招）蒙特卡洛 N=300/档。
const BOSS_TUNE = {
  statPerLevel: 0.4,                    // 每级属性基数加成（旧：0.8 且不计 (level-1)）
  mulA: 0.9,                            // Lv1-7：孩子只有 power25，Boss 压弱（旧 0.84）
  mulB: 1.0,                            // Lv8-14：解锁 power45，Boss 跟进（旧 0.96）
  mulC: 1.05,                           // Lv15+：解锁 power65，Boss 再跟进（旧 1.06）
  hpBase: 1.15, hpStep: 0.01, hpCap: 1.25  // 血量倍率：微升补偿 STAB 后略降的输出（旧 0.85/0/1.05）
};
// v12.2: 标定脚本在线调参入口（scripts/boss-recalibrate.js 网格搜索用）；线上运行不改参数
function setBossTune(overrides) {
  if (overrides && typeof overrides === 'object') Object.assign(BOSS_TUNE, overrides);
  return { ...BOSS_TUNE };
}
function makeBoss(level, forCoop, bossDef) {
  const safeLevel = Math.max(1, Number(level) || 1);
  const soloMul = safeLevel < 8 ? BOSS_TUNE.mulA : (safeLevel < 15 ? BOSS_TUNE.mulB : BOSS_TUNE.mulC);
  const mul = forCoop ? Math.min(1.2, 1.02 + Math.max(0, safeLevel - 1) * 0.025) : soloMul;
  const hpMul = forCoop ? 1 : Math.min(BOSS_TUNE.hpCap, BOSS_TUNE.hpBase + Math.max(0, safeLevel - 1) * BOSS_TUNE.hpStep);
  const s = n => Math.max(1, Math.round((n + (safeLevel - 1) * BOSS_TUNE.statPerLevel) * mul));
  // v9: 赛季轮换 Boss——用对应物种的元素/技能，让克制表真正进 Boss 战；
  // 数值仍走 BOSS_TUNE 标定（防 Lv5+ 必败断崖），只换皮与技能组
  // v12.2: 技能与孩子同规则按 unlockLv 解锁（v9 换皮时曾全量下发 power80，输出 +79% 致胜率断崖）
  const levelSkills = ids => ids.filter(id => { const sk = skillById(id); return sk && sk.unlockLv <= safeLevel; });
  const coopHpMul = safeLevel < 10 ? 1.85 : (safeLevel < 15 ? 2.2 : 2.5);
  if (bossDef) {
    const sp = speciesById(bossDef.speciesId);
    return {
      bossId: bossDef.id,
      name: bossDef.name,
      element: sp ? sp.element : 'none',
      emoji: bossDef.emoji,
      speciesId: bossDef.speciesId,
      level: safeLevel,
      stats: { atk: s(11), def: s(9), hp: s(10), spd: s(10), wis: s(10) },
      hpMax: Math.round((s(10) * 5 + safeLevel * 4) * (forCoop ? coopHpMul : hpMul)),
      skills: sp ? levelSkills(sp.skills) : levelSkills(['n1', 'n2', 'n3'])
    };
  }
  return {
    name: forCoop ? '远古守护兽' : '荒野挑战者',
    element: 'none',
    emoji: '👹',
    level: safeLevel,
    stats: { atk: s(11), def: s(9), hp: s(10), spd: s(10), wis: s(10) },
    hpMax: Math.round((s(10) * 5 + safeLevel * 4) * (forCoop ? coopHpMul : hpMul)),
    skills: ['n1', 'n2', 'n3']
  };
}

// —— v9: Boss 赛季轮换 ——————————————————————————————
// 8 只荒野 Boss 对应 8 个普通物种元素，每两周轮换一只（确定性日期推导，全端一致）。
// 首杀记入图鉴 + 一次性羁绊奖励；轮换让「今天打哪只、带什么技能」成为真实决策。
const BOSS_ROSTER = [
  { id: 'boss_firam', speciesId: 'firam', name: '荒火狼王',   emoji: '🐺', lore: '喷着不耐烦的鼻息，把整片草甸燎出焦痕。' },
  { id: 'boss_volt',  speciesId: 'volt',  name: '雷暴隼王',   emoji: '🦅', lore: '翼尖缠着紫电，云层随它的盘旋聚拢。' },
  { id: 'boss_tidal', speciesId: 'tidal', name: '渊涛龟皇',   emoji: '🐢', lore: '背上驮着一座长满贝类的小山，沉稳得可怕。' },
  { id: 'boss_thorn', speciesId: 'thorn', name: '荆棘龙王',   emoji: '🦎', lore: '甩尾间藤蔓疯长，缠住的东西就再没出来过。' },
  { id: 'boss_night', speciesId: 'night', name: '暗影豹君',   emoji: '🐆', lore: '你只能看见它留下的脚印，和两盏幽幽的光。' },
  { id: 'boss_luna',  speciesId: 'luna',  name: '月心狐后',   emoji: '🦊', lore: '它低语的声音很温柔，念头却全是它的。' },
  { id: 'boss_mount', speciesId: 'mount', name: '崩山熊霸',   emoji: '🐻', lore: '一掌下去，碎石像雨一样落满山谷。' },
  { id: 'boss_rime',  speciesId: 'rime',  name: '霜寒鹰帝',   emoji: '🐧', lore: '振翅即起风雪，所过之处结满冰棱。' }
];
const BOSS_ROTATE_DAYS = 14;
// 确定性轮换：当前 Boss（now 可传 Date 便于测试）
function currentBoss(now) {
  const t = now ? now.getTime() : Date.now();
  const idx = Math.floor(t / 86400000 / BOSS_ROTATE_DAYS) % BOSS_ROSTER.length;
  const def = BOSS_ROSTER[idx];
  const sp = speciesById(def.speciesId);
  const el = sp ? sp.element : def.element;   // Boss 定义不直接写元素，从对应物种推导（v9 修正：否则 elementName=undefined）
  const daysLeft = BOSS_ROTATE_DAYS - Math.floor(t / 86400000) % BOSS_ROTATE_DAYS;
  return Object.assign({}, def, { element: el, elementName: (el && ELEMENT_NAMES[el]) || '', skills: sp ? sp.skills.slice() : ['n1', 'n2', 'n3'], daysLeft });
}

return { ELEMENT_NAMES, CHART, typeMult, SKILLS, skillById, SPECIES, speciesById, makeBoss, BOSS_TUNE, setBossTune, BOSS_ROSTER, currentBoss };

});
