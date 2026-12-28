// engine.umd.js — 自动生成（gen_umd.js，源：lib/engine.js）。勿手改，改源后重新生成。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('../../lib/species'), require('../../lib/store'));
  } else {
    root.EngineMod = factory(root.SpeciesMod, root.LocalStore);
  }
})(typeof self !== 'undefined' ? self : this, function (species, store) {
// engine.js — 数值引擎：经验/等级/进化/五维 + 月度/学期懒结算
'use strict';
var speciesById = species.speciesById;
var newId = store.newId;

// —— 投诉记录（v3：数组化）———————————————————————
// status: active（生效中）/ cancelled（已取消）/ archived（已随月度归档）
function activeComplaints(child, mk) {
  if (!Array.isArray(child.complaints)) return [];
  return child.complaints.filter(c => c.status === 'active' && (!mk || c.monthKey === mk));
}

// —— 经验与等级 ——————————————————————————————
// 曲线：level = floor(sqrt(xp/3.2))，校准目标：
//   正常孩子一学期约 1300 经验 → Lv20 恰好觉醒
//   只投喂不搞大项（约135经验）→ Lv6 幼体
function levelFromXp(xp) { return Math.max(1, Math.floor(Math.sqrt(xp / 3.2))); }
function xpForLevel(lv) { return Math.ceil(3.2 * lv * lv); }

const STAGES = [
  { lv: 1,  key: 'orb',      name: '愿望球' },   // v4: 蛋→原创改版精灵球（狼不从蛋里出来）
  { lv: 5,  key: 'juvenile', name: '幼体' },
  { lv: 12, key: 'adult',    name: '成体' },
  { lv: 20, key: 'awaken',   name: '觉醒' }
];
function stageOf(lv) {
  let st = STAGES[0];
  for (const s of STAGES) if (lv >= s.lv) st = s;
  return st;
}

// 加经验 → 升级 → 五维自动成长 + 自由点
function addXP(child, xp) {
  if (!child.pet || xp <= 0) return { leveled: false, from: child.level, to: child.level };
  const from = child.level;
  child.xp += xp;
  child.level = levelFromXp(child.xp);
  if (child.level > from) {
    const sp = speciesById(child.pet.speciesId);
    let gi = 0;
    for (let lv = from + 1; lv <= child.level; lv++) {
      // 每升 1 级：按种族倾向轮转自动 +1，另给 2 点自由分配
      child.pet.stats[sp.growth[gi % sp.growth.length]] += 1; gi++;
      child.pet.freePoints = (child.pet.freePoints || 0) + 2;
      child.pet.maxHpBonus = (child.pet.maxHpBonus || 0) + 1; // 体力额外+1保血量成长
    }
    // v12.4: 觉醒即置申请权旗标（与 milestoneApply 的等级判定口径一致）
    if (stageOf(child.level).key === 'awaken' && child.milestone) child.milestone.unlocked = true;
    return { leveled: true, from, to: child.level };
  }
  return { leveled: false, from, to: child.level };
}

// 扣经验（撤销账本时使用）：只回退 xp 与等级，不回收已加到五维的成长点
function subXP(child, xp) {
  if (!child.pet || xp <= 0) return { from: child.level, to: child.level };
  const from = child.level;
  child.xp = Math.max(0, child.xp - xp);
  child.level = levelFromXp(child.xp);
  return { from, to: child.level };
}

// —— 对战经验（v12.5 修正：方案A 胜利保底 1 点）——————————————————
// 2026-10-18 标定（scripts/xp-budget.js）：旧公式「胜6+对方等级、日上限30+3/级」
// 让肝帝第 22 天觉醒、学期大奖变月度大奖。新口径：
//   单场 = 胜 2 / 负 1，随自身等级衰减到 2 折
//   每日对战心光上限 = min(config.battleXpDailyCap, 4)，不再随等级上浮
// 标定结果：肝帝觉醒 22 天→96 天，普通孩子 ~3.5-3.9 个月≈一学期后半程（详见 xp-budget.js 输出）
//
// ⚠️ v12.5 修复（2026-11-02 老板报「每天对战怎么都不涨星光值」）：
//   原实现 Math.round(2 × 0.2) = Math.round(0.4) = 0 —— 从 Lv14 起胜利也是 +0，
//   从 Lv10 起失败也是 +0。高等级孩子打一场完全空转还占每日 5 场额度，
//   体验上等于「对战废了」。改为 **胜利保底 1 点心光**（失败在高级段仍可为 0）；
//   日上限 4 仍在，故纯刷对战每天最多 4 点，一个月不觉醒的验收线不受影响
//   （标定：肝帝 30 天 = Lv12，第 86 天觉醒；普通孩子第 109 天）。
function battleXpGain(win, level, cfg) {
  const raw = win ? 2 : 1;
  const decay = Math.max(0.2, 1 - (level - 1) * 0.06);
  const gain = Math.round(raw * decay);
  return win ? Math.max(1, gain) : gain;   // 胜利至少 1 点：不能让孩子打了一场颗粒无收
}
function battleXpDailyCap(cfg) {
  const base = (cfg && cfg.battleXpDailyCap !== undefined) ? Number(cfg.battleXpDailyCap) : 4;
  return Math.max(0, Math.min(4, Math.round(base)));
}

// —— 羁绊（月度零花钱货币，只来自真实好习惯）———————
// v13.1：觉醒 +3% 与 S/SS 隐藏灵伴 +5% 可叠加（最高 +8%），避免神宠练到觉醒零额外加成
function intimacyMult(child) {
  const sp = child.pet ? speciesById(child.pet.speciesId) : null;
  let m = 1;
  if (sp && (sp.tier === 'S' || sp.tier === 'SS')) m += 0.05;
  if (stageOf(child.level).key === 'awaken') m += 0.03;
  return Number(m.toFixed(2));
}
// 正向加分享受加成；小数部分挂在 intimacyFrac 累积，凑整发放（保证长期恰为 3%/5%）
// opts.raw = true：原路退回/撤销账目时跳过正向倍率，防止撤销投诉或账目反而白赚加成
// 返回实际羁绊变动值（正=实加，负=实扣，触底时与名义 delta 不同）
function addIntimacy(child, delta, opts) {
  const before = child.intimacy;
  if (delta > 0 && !(opts && opts.raw)) {
    const m = intimacyMult(child);
    if (m > 1) {
      child.intimacyFrac = (child.intimacyFrac || 0) + delta * (m - 1);
      const whole = Math.floor(child.intimacyFrac);
      if (whole > 0) { child.intimacyFrac -= whole; delta += whole; }
    }
  }
  child.intimacy = Math.max(0, child.intimacy + delta);
  return child.intimacy - before;
}

// —— 缺席机制（v5）：默认温和模式，只提醒不惩罚；严格模式需家长显式开启 ——
// 依据 docs/game-design-audit-20260908.md：缺席不损失既有进度；惩罚若保留必须家长开启，
// 且不得锁死核心玩法、不得清除永久收藏、不得使用羞耻文案（"饿晕/没坚持就是失败"）。
// 「不动」= 没投喂（对战/申报不算吃饭）；生病暂停 / 假期模式冻结计时
function daysSince(dateStr, now = new Date()) {
  if (!dateStr) return 0;
  const last = new Date(dateStr + 'T00:00:00');
  if (isNaN(last)) return 0;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.floor((today - last) / 86400000);
}
// 'mercy'（默认）：只提醒；'strict'：家长显式开启后才启用休眠茧与羁绊扣分
function absenceMode(family) {
  return family && family.config && family.config.absenceMode === 'strict' ? 'strict' : 'mercy';
}
function hungerCheck(family, child, now = new Date()) {
  if (!child.pet || child.fainted || child.pausedAt || family.config.holidayMode) return null;
  if (!child.feedDate) return null;                 // 新领养从未投喂：不倒扣
  const days = daysSince(child.feedDate, now);
  if (days < 3) return null;
  // 温和模式（默认）：只给温和提醒，不扣羁绊、不进入休眠茧，章节与收藏零回退
  if (absenceMode(family) !== 'strict') return { type: 'absent', days, mercy: true };
  // 严格模式（家长开启）：5 天 → 休眠茧；唤醒免费，不降级、不清收藏
  if (days >= 5) {
    child.fainted = true; child.faintedAt = now.toISOString();
    family.ledger.unshift({ id: newId('l'), ts: now.toISOString(), childId: child.id, childName: child.name, delta: 0, xp: 0, reason: `灵伴进入休眠茧（${days} 天没投喂），投喂即可唤醒`, by: 'system' });
    return { type: 'faint', days };
  }
  if (child.hungerPenaltyDate !== 'applied') {
    child.hungerPenaltyDate = 'applied';            // 一次性，投喂后重置
    const actHunger = addIntimacy(child, -10);
    family.ledger.unshift({ id: newId('l'), ts: now.toISOString(), childId: child.id, childName: child.name, delta: -10, actualDelta: actHunger, xp: 0, reason: '灵伴等了你 3 天（严格模式 −10 羁绊）', by: 'system', after: child.intimacy });
    return { type: 'hungry', days };
  }
  return null;
}
// 唤醒：一律免费，不扣羁绊、不降级、不清除永久收藏（章节/发现/签名/相册）。
// mode 参数仅保留向后兼容（旧调用 'level' / 'intimacy' 不再产生任何代价）。
function revivePet(family, child, mode, now = new Date()) {
  if (!child.pet || !child.fainted) return { error: '灵伴没有进入休眠茧' };
  const levelBefore = child.level;
  const intimacyBefore = child.intimacy;
  child.fainted = false; child.faintedAt = null;
  child.hungerPenaltyDate = '';
  child.feedDate = dateKey(now);                    // 唤醒当天算已投喂，避免立刻再次休眠
  family.ledger.unshift({ id: newId('l'), ts: now.toISOString(), childId: child.id, childName: child.name, delta: 0, xp: 0, reason: '灵伴从休眠茧醒来（免费：不扣羁绊、不降级）', by: 'system' });
  return { ok: true, free: true, level: child.level, levelBefore, intimacyBefore };
}
// S/SS 隐藏宠解锁资格：S=曾任一完整学期觉醒；SS=连续两个完整学期觉醒
function hiddenPetEligibility(child) {
  const aw = child.awakenedSemesters || [];
  const ss = aw.some(i => aw.includes(i + 1));
  return { s: aw.length >= 1, ss };
}

// —— 时间工具 ——————————————————————————————
function monthKey(d = new Date()) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
function dateKey(d = new Date()) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function weekKey(d = new Date()) { // ISO 周标识（自豪每周限1次）
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const wk = Math.ceil(((t - y0) / 86400000 + 1) / 7);
  return t.getUTCFullYear() + '-W' + wk;
}
function yesterdayKey() { const d = new Date(Date.now() - 86400000); return dateKey(d); }

// —— 周上限（防刷分；仅约束加分项）————————————————
function canEarnWeek(child, weeklyCap, amount) {
  if (!weeklyCap || weeklyCap <= 0) return true;
  return (child.weekEarned || 0) + amount <= weeklyCap;
}
function noteWeekEarn(child, amount) { if (amount > 0) child.weekEarned = (child.weekEarned || 0) + amount; }

// —— 月度懒结算（首次访问新月时触发；暂停计期间冻结）——————
function nextMonthKey(mk) {
  const parts = String(mk || '').split('-').map(Number);
  if (parts.length < 2 || !Number.isFinite(parts[0]) || !Number.isFinite(parts[1])) return '';
  return monthKey(new Date(parts[0], parts[1], 1));
}
// v7: 跨月即生成「上月月报」存档（老板需求：1号发零花钱时上月羁绊要能看到）。
//     无投诉奖羁绊记入上月月报结余，不再混入新月初始羁绊；+心光奖励保留实际发放。
function monthSummary(family, child, lastMk, curMk, now) {
  // 上月/当月提前结算收支摘要：按本地时区自然日统计（避免 UTC+8/+9 每月 1 号凌晨错归上月）
  // 会计守恒口径：
  //   1) 手动提前结算时 lastMk === curMk，上界自动取 lastMk 的下一自然月 1 号，并截断至 now，防 summary 恒为 0；
  //   2) 优先按 actualDelta 统计实扣/实入，避免触底扣分或觉醒倍率导致汇总与实际余额漂移；
  //   3) 新撤销对冲行带 undoOf：原记录与对冲行成对抵消（全额撤销净额=0；触底部分撤销保留真实差额，账实严格守恒）；
  //   4) 旧数据无 undoOf 时：跳过 reversed 原记录，同时跳过无 undoOf 的旧「撤销：」对冲行，防止双扣变负。
  const endMk = (curMk && curMk > lastMk) ? curMk : (nextMonthKey(lastMk) || curMk);
  const from = lastMk + '-01', to = endMk + '-01';
  const maxTs = (now instanceof Date && !isNaN(now.getTime())) ? now.getTime() : null;
  const rows = [];
  const undoByOrigId = new Map();
  for (const l of family.ledger) {
    if (!l || l.childId !== child.id || !l.ts) continue;
    const dObj = new Date(l.ts);
    if (maxTs !== null && !isNaN(dObj.getTime()) && dObj.getTime() > maxTs) continue;
    const day = isNaN(dObj.getTime()) ? String(l.ts).slice(0, 10) : dateKey(dObj);
    if (day < from || day >= to) continue;
    rows.push(l);
    if (l.undoOf) undoByOrigId.set(l.undoOf, l);
  }
  let dSum = 0, xSum = 0, n = 0;
  for (const l of rows) {
    const isLegacyUndo = !l.undoOf && (l.isUndo || String(l.reason || '').startsWith('撤销：'));
    if (isLegacyUndo) continue;
    if (l.undoOf) continue; // 由对应的原记录处合并净变动，避免重复计数
    const effDelta = typeof l.actualDelta === 'number' ? l.actualDelta : (l.delta || 0);
    if (l.reversed) {
      const pair = undoByOrigId.get(l.id);
      if (!pair) continue; // 旧数据或仅标 reversed 的记录不计收支
      const pairDelta = typeof pair.actualDelta === 'number' ? pair.actualDelta : (pair.delta || 0);
      const netDelta = effDelta + pairDelta;
      const netXp = (l.xp || 0) + (pair.xp || 0);
      if (netDelta !== 0 || netXp !== 0) {
        dSum += netDelta; xSum += netXp; n++;
      }
      continue;
    }
    dSum += effDelta; xSum += l.xp || 0; n++;
  }
  return { entries: n, intimacyDelta: dSum, xpDelta: xSum };
}
function prevMonthKey(now = new Date()) {
  return monthKey(new Date(now.getFullYear(), now.getMonth() - 1, 1));
}
// v13.7: 零花钱金额取整（保留最多 2 位小数，消除浮点尾差）
function roundMoney(v) { return Math.round((Number(v) || 0) * 100) / 100; }
// v13.7: 统一零花钱月结视图（前后端 + 离线壳共用同一套口径）
//   current = 最近一次已结算月报（仅当 monthKey === 上自然月时视为「本月零花钱」，否则标明原结算月份）
//   next    = 下月预计零花钱（基础 + (本月当前羁绊 + 预计无投诉奖) × 汇率）
//   历史字段 child.allowanceLocked 不再参与任何零花钱计算（现金奖励已改为本月提前支取）。
function allowanceView(family, child, now = new Date()) {
  const cfg = (family && family.config) || {};
  const rules = (child && child.rules) || {};
  const famRules = (family && family.rules) || {};
  const baseAllowance = roundMoney(Math.max(0, Number(cfg.baseAllowance) || 0));
  const pointsToYuan = Math.max(0.1, Number(cfg.pointsToYuan) || 1);
  const noComplaintRule = Math.max(0, Number(rules.noComplaint !== undefined ? rules.noComplaint : famRules.noComplaint) || 0);
  const curMk = monthKey(now);
  const prevMk = prevMonthKey(now);
  const complained = activeComplaints(child, curMk).length > 0;
  const nextBonus = complained ? 0 : noComplaintRule;
  const nextIntimacy = Math.max(0, Number(child && child.intimacy) || 0);
  const nextFinalIntimacy = nextIntimacy + nextBonus;
  const nextYuan = roundMoney(baseAllowance + nextFinalIntimacy * pointsToYuan);

  const lastRep = (child && Array.isArray(child.monthlyReports) && child.monthlyReports.length) ? child.monthlyReports[0] : null;
  let current = null;
  if (lastRep && typeof lastRep === 'object') {
    const repBase = (typeof lastRep.baseAllowance === 'number') ? roundMoney(Math.max(0, lastRep.baseAllowance)) : baseAllowance;
    const repRate = (typeof lastRep.pointsToYuan === 'number' && lastRep.pointsToYuan > 0) ? lastRep.pointsToYuan : pointsToYuan;
    const repEnd = Number(lastRep.endIntimacy) || 0;
    const repBonus = Number(lastRep.noComplaintBonus) || 0;
    const repFinal = (typeof lastRep.finalIntimacy === 'number') ? lastRep.finalIntimacy : (repEnd + repBonus);
    const repYuan = (typeof lastRep.allowanceYuan === 'number') ? roundMoney(lastRep.allowanceYuan) : roundMoney(repBase + repFinal * repRate);
    current = {
      monthKey: lastRep.monthKey,
      settledAt: lastRep.settledAt || null,
      isPrevMonth: lastRep.monthKey === prevMk,
      endIntimacy: repEnd,
      noComplaintBonus: repBonus,
      finalIntimacy: repFinal,
      baseAllowance: repBase,
      pointsToYuan: repRate,
      allowanceYuan: repYuan,
      complained: !!lastRep.complained
    };
  }
  return {
    current,
    next: {
      monthKey: curMk,
      intimacy: nextIntimacy,
      noComplaintBonus: nextBonus,
      noComplaintRule,
      complained,
      baseAllowance,
      pointsToYuan,
      finalIntimacy: nextFinalIntimacy,
      allowanceYuan: nextYuan
    }
  };
}
function ensureMonth(family, child, now = new Date()) {
  if (child.pausedAt) return;                    // 暂停计：不重置不计连击不扣分
  const mk = monthKey(now);
  if (child.monthKey === mk) return;
  const lastMk = child.monthKey || mk;                    // 尚未更新，即"上月"（手动结算 monthKey=null 时按当前自然月结清）
  const settledReport = Array.isArray(child.monthlyReports) ? child.monthlyReports.find(r => r && r.monthKey === lastMk) : null;
  const alreadySettled = !!settledReport;
  const settledTs = settledReport && settledReport.settledAt ? Date.parse(settledReport.settledAt) : NaN;
  const complained = alreadySettled ? false : activeComplaints(child, lastMk).length > 0;
  const prevIntimacy = child.intimacy;                    // 上月账面结余（重置前快照）
  child.monthKey = mk;
  // 归档上月投诉：保留历史可查，但不再计入新月；
  // 若该月曾提前手动结算过，结算时间之后新记的投诉自动顺延进新月，防止静默吞掉
  if (Array.isArray(child.complaints)) {
    for (const c of child.complaints) {
      if (c.status === 'active' && (c.monthKey || lastMk) === lastMk) {
        const cTs = c.ts ? Date.parse(c.ts) : NaN;
        if (alreadySettled && !isNaN(settledTs) && !isNaN(cTs) && cTs > settledTs) {
          c.monthKey = mk;
        } else {
          c.status = 'archived';
        }
      }
    }
  }
  child.weekEarned = 0;
  // 防手动提前结算后跨月重复生成同月月报、重复发无投诉奖与初始羁绊
  if (alreadySettled) {
    family.ledger.unshift({ id: newId('l'), ts: now.toISOString(), childId: child.id, childName: child.name, delta: 0, xp: 0, reason: `月度切换：进入 ${mk}（${lastMk} 已提前结算，跳过重复月结）`, by: 'system', after: child.intimacy });
    return;
  }
  const rule = (child.rules && child.rules.noComplaint !== undefined) ? child.rules.noComplaint : family.rules.noComplaint;   // v4: 每孩子独立规则
  // v7: 生成上月月报并存档（最近 24 个月）；v13.7: 快照基础零花钱/汇率/应发零花钱
  const bonus = complained ? 0 : rule;
  const finalIntimacy = Math.max(0, prevIntimacy) + bonus;
  const cfg = family.config || {};
  const baseAllowance = roundMoney(Math.max(0, Number(cfg.baseAllowance) || 0));
  const pointsToYuan = Math.max(0.1, Number(cfg.pointsToYuan) || 1);
  const allowanceYuan = roundMoney(baseAllowance + finalIntimacy * pointsToYuan);
  const report = {
    monthKey: lastMk, settledAt: now.toISOString(),
    endIntimacy: prevIntimacy,                   // 上月账面结余
    noComplaintBonus: bonus,                     // 无投诉奖（记入上月月报）
    finalIntimacy,                               // 上月最终羁绊 = 结余 + 奖励
    baseAllowance, pointsToYuan, allowanceYuan,  // v13.7: 结算零花钱快照，防改设置影响历史账
    complained, level: child.level, xp: child.xp, feedStreak: child.feedStreak || 0,
    summary: monthSummary(family, child, lastMk, mk, now)
  };
  if (!Array.isArray(child.monthlyReports)) child.monthlyReports = [];
  child.monthlyReports.unshift(report);
  if (child.monthlyReports.length > 24) child.monthlyReports.length = 24;
  // 新月羁绊重置为纯初始值（无投诉奖只进月报，不再叠加）
  child.intimacy = family.config.initialIntimacy;
  if (!complained) {
    addXP(child, rule);                          // 心光奖励照发（成长线不动）
    family.ledger.unshift({ id: newId('l'), ts: now.toISOString(), childId: child.id, childName: child.name, delta: 0, xp: rule, reason: `上月无投诉奖励：+${rule} 心光（羁绊 +${rule} 已计入上月月报结余）`, by: 'system', after: child.intimacy });
  }
  family.ledger.unshift({ id: newId('l'), ts: now.toISOString(), childId: child.id, childName: child.name, delta: 0, xp: 0, reason: `月度结算：进入 ${mk}，羁绊重置为 ${family.config.initialIntimacy}${complained ? '（上月有投诉，无奖励，上月结余 ' + prevIntimacy + '）' : '（上月结余 ' + prevIntimacy + ' + 无投诉奖 ' + rule + '，见上月月报）'}`, by: 'system', after: child.intimacy });
}

// —— 学期懒结算（到开学日期自动；或家长手动）————————————
function settleSemester(family) {
  const sem = family.config.semester;
  const entries = [];
  for (const child of Object.values(family.children)) {
    if (child.pet) {
      const sp = speciesById(child.pet.speciesId);
      const entry = {
        childId: child.id, childName: child.name,
        speciesId: sp.id, speciesName: sp.name, emoji: sp.emoji,
        level: child.level, stats: { ...child.pet.stats }, freePoints: child.pet.freePoints || 0,
        semester: sem.name, archivedAt: new Date().toISOString()
      };
      child.pokedex.unshift(entry); entries.push(entry);
      // v4: 记录学期觉醒史（S/SS 解锁依据）
      if (stageOf(child.level).key === 'awaken' && !child.awakenedSemesters.includes(sem.index)) {
        child.awakenedSemesters.push(sem.index);
      }
    }
    child.xp = 0; child.level = 1; child.pet = null;
    child.fainted = false; child.faintedAt = null; child.hungerPenaltyDate = '';   // 新学期饿死状态清零
    child.milestone = { unlocked: false, used: false, applications: [] };
  }
  family.config.semester = { name: '新学期', index: sem.index + 1, startDate: null, autoDone: false };
  family.ledger.unshift({ id: newId('l'), ts: new Date().toISOString(), childId: null, childName: null, delta: 0, xp: 0, reason: `学期结算：${sem.name} 毕业 ${entries.length} 只灵伴进图鉴`, by: 'system' });
  return entries;
}
function ensureSemester(family) {
  const c = family.config;
  if (c.semester.startDate && !c.semester.autoDone && Date.now() >= Date.parse(c.semester.startDate)) {
    settleSemester(family);
    return true;
  }
  return false;
}

// —— 投喂窗口（假期模式全天）————————————————————
function inFeedWindow(family, now = new Date()) {
  if (family.config.holidayMode) return true;
  const h = now.getHours();
  return h >= family.config.feedWindow.startHour && h < family.config.feedWindow.endHour;
}

// —— 随机灵汐事件（v5）：投喂后小概率触发彩蛋，经验/羁绊小额奖励 ————
// RNG 可注入：HABITPET_NO_RANDOM=1 时服务端固定为 0.99（测试确定性）；chance>=1 时必定触发
let rng = Math.random;
function setRng(f) { rng = typeof f === 'function' ? f : Math.random; }
const FEED_EVENTS = [
  { id: 'rain',     icon: '🌟', name: '心光雨',     desc: '月神路过，洒下一阵心光雨！',           xp: 5, intimacy: 0 },
  { id: 'smile',    icon: '🌙', name: '月神的微笑', desc: '灵伴讨人喜欢，被月神偷偷亲了一口',     xp: 2, intimacy: 3 },
  { id: 'stardust', icon: '✨', name: '星屑加餐',   desc: '一撮星屑落进食盆，嘎嘣脆！',           xp: 4, intimacy: 0 },
  { id: 'meteor',   icon: '☄️', name: '流星的尾巴', desc: '灵伴抓住了流星的尾巴，沾了一身好运',   xp: 3, intimacy: 0 }
];
function rollFeedEvent(family, child, now = new Date()) {
  if (!child.pet || child.fainted || child.pausedAt) return null;
  const chance = Number(family.config.randomEventChance);
  if (!(chance > 0)) return null;
  if (rng() >= Math.min(1, chance)) return null;
  const ev = FEED_EVENTS[Math.floor(rng() * FEED_EVENTS.length)];
  if (ev.xp) addXP(child, ev.xp);
  const actInt = ev.intimacy ? addIntimacy(child, ev.intimacy) : 0;
  family.ledger.unshift({
    id: newId('l'), ts: now.toISOString(), childId: child.id, childName: child.name,
    delta: ev.intimacy, actualDelta: actInt, xp: ev.xp,
    reason: `灵汐奇遇：${ev.name}（投喂时随机降临${ev.xp ? '，+' + ev.xp + ' 经验' : ''}${ev.intimacy ? '，+' + ev.intimacy + ' 羁绊' : ''}）`,
    by: 'system', after: child.intimacy
  });
  return ev;
}

// —— v9: 每日 3 选 2 任务板 ——————————————————————————————
// 对冲「不来会饿死」的负向钩子：每天从行为池确定性随机出 3 个任务，完成 ≥2 个发活跃奖。
// 池子只用已有行为（投喂/申报/对战/星图冒险），零新增系统；seed=日期+孩子id，全端一致。
const QUEST_POOL = [
  { id: 'feed',      label: '今天投喂灵伴',       hint: '去灵伴页喂一次饭' },
  { id: 'report',    label: '提交 1 次申报',      hint: '考试/默写/自豪的事都算' },
  { id: 'battle',    label: '打一场对战',         hint: 'Boss / 兄妹 / 好友都算' },
  { id: 'adventure', label: '探索今日星图',       hint: '投喂后即可出发' }
];
const QUEST_REWARD = 5;   // 活跃奖（羁绊），每天一次

function questSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
// 确定性出题：seed=日期+孩子id，4 选 3（只跳过 1 个，其余按池序）
function pickDailyQuests(child, dk) {
  const seed = questSeed(dk + '|' + child.id);
  const skip = seed % QUEST_POOL.length;
  return QUEST_POOL.filter((_, i) => i !== skip);
}
// 惰性初始化/换日：保证 child.dailyQuests 是今天的题
function ensureDailyQuests(child, now = new Date()) {
  const dk = dateKey(now);
  if (child.dailyQuests && child.dailyQuests.date === dk) return child.dailyQuests;
  child.dailyQuests = { date: dk, quests: pickDailyQuests(child, dk).map(q => ({ id: q.id, done: false })), rewarded: false };
  return child.dailyQuests;
}
// 行为发生时打钩（feed/submit/battle/adventure 各端点调用）；≥2 完成且未发奖 → 发活跃奖
// 返回 { justRewarded: bool }；family 可空（纯打钩不发奖，用于本地镜像）
function markDailyQuest(family, child, type, now = new Date()) {
  const dq = ensureDailyQuests(child, now);
  const q = dq.quests.find(x => x.id === type);
  if (!q || q.done) return { justRewarded: false };
  q.done = true;
  const doneCount = dq.quests.filter(x => x.done).length;
  if (!dq.rewarded && doneCount >= 2 && family && !(family.config && family.config.dailyQuestReward === false)) {
    dq.rewarded = true;
    const actQuest = addIntimacy(child, QUEST_REWARD);
    family.ledger.unshift({
      id: newId('l'),
      ts: new Date().toISOString(), childId: child.id, childName: child.name,
      delta: QUEST_REWARD, actualDelta: actQuest, xp: 0,
      reason: `📋 每日任务板：今日任务完成 ${doneCount} 个（活跃奖 +${QUEST_REWARD} 羁绊）`,
      by: 'system', after: child.intimacy
    });
    return { justRewarded: true };
  }
  return { justRewarded: false };
}

return { levelFromXp, xpForLevel, stageOf, addXP, subXP, battleXpGain, battleXpDailyCap, addIntimacy, intimacyMult, activeComplaints, monthKey, prevMonthKey, dateKey, weekKey, yesterdayKey, canEarnWeek, noteWeekEarn, roundMoney, allowanceView, ensureMonth, settleSemester, ensureSemester, inFeedWindow, STAGES, daysSince, absenceMode, hungerCheck, revivePet, hiddenPetEligibility, setRng, rollFeedEvent, FEED_EVENTS, QUEST_POOL, ensureDailyQuests, markDailyQuest, QUEST_REWARD };

});
