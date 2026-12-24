#!/usr/bin/env node
// xp-budget.js — 学期经验收支标定器（v12.4 方案C：压对战经验曲线）
// 目标：正常孩子一学期（~135 天）Lv20 觉醒；一个月绝不允许觉醒（2026-10-18 老板验收标准）
// 用法：node scripts/xp-budget.js   （纯离线计算，不起服务）
'use strict';

const DAYS = 135;          // 一学期
const SEM_XP = 3.2 * 20 * 20;   // Lv20 需要 1280 xp（levelFromXp 反推）

// —— 习惯线（柚子家老口径：投喂3/连签30/自豪10/考试50/默写10）——
// 平均每天 xp = feed + streak摊 + pride摊 + exam摊 + quiz摊 + 奇遇摊
function habitXpPerDay() {
  const feed = 3;                     // 每天投喂
  const streak = 30 / 7;              // 每 7 天连签奖
  const pride = 10 / 7;               // 每周 1 次自豪申报（审核通过）
  const exam = 50 / 30;               // 每月 1 次考试达标
  const quiz = 10 * 2 / 30;           // 每月 2 次默写达标
  const events = 0.25 * 3.5;          // 随机奇遇（chance 0.25 × 平均 3.5 xp）
  return feed + streak + pride + exam + quiz + events;
}

// —— 对战线候选公式（返回 [gain(win), gain(lose)] × 衰减后的期望值）——
const VARIANTS = {
  'V0 现行（对照）': {
    raw: (win, oppLv) => (win ? 6 + oppLv : 2 + Math.floor(oppLv / 2)),
    decay: () => 1,
    cap: (lv, cfg) => cfg + Math.max(0, lv - 1) * 3,   // 现行：30 + 3/级
    cfg: 30,
  },
  'V1 甜头微光': {
    raw: (win) => (win ? 2 : 1),
    decay: (lv) => Math.max(0.2, 1 - (lv - 1) * 0.06),
    cap: (lv, cfg) => Math.min(cfg, 4),
    cfg: 4,
  },
  'V2 更狠一档': {
    raw: (win) => (win ? 3 : 1),
    decay: (lv) => Math.max(0.15, 1 - (lv - 1) * 0.08),
    cap: (lv, cfg) => Math.min(cfg, 3),
    cfg: 3,
  },
  'V3 对战不发心光': {
    raw: () => 0,
    decay: () => 1,
    cap: (lv, cfg) => Math.min(cfg, 0),
    cfg: 0,
  },
};

// —— 玩家画像：135 天行为 ——
const PROFILES = {
  '重度肝帝': { battlesPerDay: 5, winRate: 0.6, oppLv: (d) => 5 + Math.floor(d / 10), habitRate: 1 },
  '中度常规': { battlesPerDay: 1, winRate: 0.5, oppLv: (d) => 5 + Math.floor(d / 15), habitRate: 1 },
  '普通出勤': { battlesPerDay: 1, winRate: 0.5, oppLv: (d) => 5 + Math.floor(d / 15), habitRate: 0.85 },  // 85% 天数全勤，断签连签奖打折
  '轻度习惯': { battlesPerDay: 0, winRate: 0, oppLv: () => 5, habitRate: 1 },
};

function levelFromXp(xp) { return Math.max(1, Math.floor(Math.sqrt(xp / 3.2))); }

function project(variant, profile) {
  const habit = habitXpPerDay() * (0.55 + 0.45 * profile.habitRate);   // 连签奖随出勤率非线性衰减
  let xp = 0, awakenDay = null, month1Lv = null;
  for (let d = 1; d <= DAYS; d++) {
    let dayXp = habit;
    // 对战
    let bXp = 0;
    for (let b = 0; b < profile.battlesPerDay; b++) {
      const win = ((b * 2654435761 + d * 40503) % 1000) / 1000 < profile.winRate; // 确定性伪随机
      const lv = levelFromXp(xp);
      const raw = variant.raw(win, profile.oppLv(d));
      bXp += Math.round(raw * variant.decay(lv));
    }
    const cap = variant.cap(levelFromXp(xp), variant.cfg);
    dayXp += Math.min(bXp, cap);
    xp += dayXp;
    if (!awakenDay && levelFromXp(xp) >= 20) awakenDay = d;
    if (d === 30) month1Lv = levelFromXp(xp);
  }
  return { finalLv: levelFromXp(xp), finalXp: Math.round(xp), awakenDay, month1Lv };
}

console.log(`学期长度 ${DAYS} 天 | Lv20 需 ${SEM_XP} xp | 习惯线 ${(habitXpPerDay()).toFixed(1)} xp/天（柚子家口径全勤）\n`);
for (const [vn, v] of Object.entries(VARIANTS)) {
  console.log(`— ${vn} —`);
  for (const [pn, p] of Object.entries(PROFILES)) {
    const r = project(v, p);
    const aw = r.awakenDay ? `第 ${r.awakenDay} 天觉醒（${(r.awakenDay / 30).toFixed(1)} 个月）` : '一学期内未觉醒';
    console.log(`  ${pn}: 30天=Lv${r.month1Lv} | 学期末=Lv${r.finalLv}(${r.finalXp}xp) | ${aw}`);
  }
  console.log();
}
console.log('验收线：① 一个月绝不觉醒（30天 ≤ Lv10）② 觉醒≈一学期（第 110-150 天）');
