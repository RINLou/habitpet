// server.js — 正式版入口：静态托管 + 全部 API（零依赖 Node）
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const store = require('./lib/store');
const engine = require('./lib/engine');
const battle = require('./lib/battle');
const adventure = require('./lib/adventure');
const { SPECIES, speciesById, skillById, ELEMENT_NAMES, CHART, currentBoss } = require('./lib/species');
const lingxiSync = require('./lib/lingxi_sync');   // v11: 灵汐云每日同步 + 一键迁移

const PORT = process.env.PORT || 3000;
// v10: 轻量 .env 加载（不覆盖已存在的环境变量；不引入 dotenv 依赖）
try {
  const envFile = path.join(__dirname, '.env');
  if (fs.existsSync(envFile)) {
    for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
} catch (e) { /* .env 读取失败不阻塞启动 */ }
const PUBLIC_DIR = path.join(__dirname, 'public');
const PHOTO_DIR = path.join(__dirname, 'data', 'photos');

// v7: 手机端检测升级 —— 云端最新 APK 版本（每次发新 APK 时同步更新这三项；apkUrl 指向云端静态文件）
const APP_VERSION = { versionCode: 15, versionName: 'v13.8', apkUrl: '/apk/habitpet-latest.apk' };   // v13.8：深海星夜×琥珀金绘本 UI 重铸（DESIGN.md + 孩子端五页/登录页精雕 + 家长端硬伤修复）+ 财务一致性/提前结算月报/CI 全绿修复（同步重打 v13.8 APK）
// ⚠️ v12.4.1 服务端热修（2026-11-02）：高等级对战胜利心光保底 1 点（原 Math.round(2×0.2)=0 → Lv14+ 全 +0）。
//    纯服务端改动，APK 无需重发，故 versionCode 保持 10 不动——绝不能单方面抬高，否则客户端会提示更新却无包可下。

store.load();
fs.mkdirSync(PHOTO_DIR, { recursive: true });
store.dailyBackup();
// 测试确定性：HABITPET_NO_RANDOM=1 时随机事件 RNG 固定 0.99（chance=1 仍可强制触发）
if (process.env.HABITPET_NO_RANDOM) engine.setRng(() => 0.99);

// —— 工具 —————————————————————————————————
function json(res, code, obj) { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); }
// 登录/找回限速（内存态）：key 连续失败 5 次锁 10 分钟
const failLog = {};
function rateOk(key) { const r = failLog[key]; return !r || Date.now() > r.until; }
function noteFail(key) { const r = failLog[key] = failLog[key] || { n: 0, until: 0 }; r.n++; if (r.n >= 5) { r.until = Date.now() + 10 * 60 * 1000; r.n = 0; } }
function clearFails(key) { delete failLog[key]; }
function readBody(req, limit = 3 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(new Error('body too large')); req.destroy(); return; } chunks.push(c); });
    req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}
function auth(req) {
  const h = req.headers['authorization'] || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  return token ? store.getSession(token) : null;
}
// 云端反向代理可能剥离 Authorization 头：三通道兜底（头 → 请求体 token → query token）
function authFlex(req, p, url) {
  return auth(req)
    || (p && p.token ? store.getSession(String(p.token).replace(/[^a-z0-9]/gi, '')) : null)
    || (url && url.searchParams.get('token') ? store.getSession(String(url.searchParams.get('token')).replace(/[^a-z0-9]/gi, '')) : null);
}
function ledger(family, child, delta, reason, by, xp, opts) {
  const row = {
    id: store.newId('l'), ts: new Date().toISOString(),
    childId: child ? child.id : null, childName: child ? child.name : null,
    delta, xp: xp || 0, reason, by, reversed: false,
    after: child ? child.intimacy : null   // v7: 变动后羁绊结余（对账用；调用处均先改分后记账）
  };
  if (opts && opts.noUndo) row.noUndo = true;
  if (opts && opts.isUndo) row.isUndo = true;
  if (opts && opts.undoOf) row.undoOf = opts.undoOf;
  if (opts && typeof opts.actualDelta === 'number') row.actualDelta = opts.actualDelta;
  family.ledger.unshift(row);
  if (family.ledger.length > 2000) family.ledger.length = 2000;
}
// v13.6: 家庭共愿储蓄罐安全视图（实时汇总 total 与每人累计贡献）
function sharedGoalView(family) {
  const sg = family && family.sharedGoal;
  if (!sg || typeof sg !== 'object' || !sg.title || !(sg.target > 0)) return null;
  const contribs = Array.isArray(sg.contributions) ? sg.contributions : [];
  const total = contribs.reduce((s, x) => s + (Number(x.amount) || 0), 0);
  const byChildMap = new Map();
  for (const x of contribs) {
    const key = x.childId || x.childName;
    const cur = byChildMap.get(key) || { childId: x.childId || '', childName: x.childName || '伙伴', amount: 0 };
    cur.amount += Number(x.amount) || 0;
    byChildMap.set(key, cur);
  }
  return {
    id: sg.id, title: sg.title, target: sg.target, desc: sg.desc || '',
    total, remaining: Math.max(0, sg.target - total),
    status: sg.status === 'achieved' ? 'achieved' : 'active',
    createdAt: sg.createdAt || null, achievedAt: sg.achievedAt || null,
    byChild: [...byChildMap.values()].sort((a, b) => b.amount - a.amount),
    recent: contribs.slice(-6).reverse()
  };
}
function recordFeedHistory(child, dk) {
  if (!Array.isArray(child.feedHistory)) child.feedHistory = [];
  if (typeof dk === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dk) && !child.feedHistory.includes(dk)) {
    child.feedHistory.push(dk);
    child.feedHistory.sort();
    if (child.feedHistory.length > 60) child.feedHistory = child.feedHistory.slice(-60);
  }
}
// 敏感操作二次确认（PIN）：结算 / 改规则 / 撤销账本 / 删投诉。PIN 只存哈希（v4.1）
function requirePin(f, p) {
  if (!store.verifyPin(f, p.pin)) return { code: 401, body: { error: 'PIN 错误' } };
  return null;
}
function saveEvidence(eventId, b64) {
  if (!b64 || typeof b64 !== 'string') return false;
  const m = b64.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/);
  if (!m) return false;
  fs.writeFileSync(path.join(PHOTO_DIR, eventId + '.img'), b64);
  return true;
}

// —— 业务辅助 ————————————————————————————
function petView(child) {
  if (!child.pet) return null;
  const sp = speciesById(child.pet.speciesId);
  if (!sp) return null;
  const st = engine.stageOf(child.level);
  const skills = sp.skills.map(id => skillById(id)).map(s => ({ ...s, elementName: ELEMENT_NAMES[s.element] || s.element, unlocked: child.level >= s.unlockLv }));
  return {
    speciesId: sp.id, speciesName: sp.name, nickname: child.pet.nickname || sp.name,
    emoji: st.key === 'orb' ? '⚪' : sp.emoji, element: sp.element, elementName: ELEMENT_NAMES[sp.element],
    stats: child.pet.stats, freePoints: child.pet.freePoints || 0,
    skills, stage: st.name, stageKey: st.key,
    xp: child.xp, xpNext: engine.xpForLevel(child.level + 1), xpCur: engine.xpForLevel(child.level), level: child.level,
    tier: sp.tier || null, fainted: !!child.fainted
  };
}
// 好友列表视图（引用失效自动剔除）
function friendViews(child) {
  const out = [];
  for (const fr of child.friends || []) {
    const fam = store.familyById(fr.familyId);
    const c = fam && fam.children[fr.childId];
    if (!c) continue;
    out.push({
      familyId: fr.familyId, childId: c.id, name: c.name,
      friendCode: c.friendCode ? c.friendCode : store.ensureFriendCode(c),
      level: c.level, emoji: c.pet ? (speciesById(c.pet.speciesId) || {}).emoji : '⚪',
      lastSeenAt: c.lastSeenAt, online: !!(c.lastSeenAt && Date.now() - Date.parse(c.lastSeenAt) < 5 * 60 * 1000)
    });
  }
  return out;
}
// 发给我的未过期对战邀请
function pendingInvitesFor(child) {
  const now = Date.now(); const out = [];
  for (const inv of Object.values(store.allInvites())) {
    if (inv.toChildId !== child.id) continue;
    out.push({ id: inv.id, from: inv.from, ts: inv.ts, expiresAt: inv.expiresAt });
  }
  return out;
}
function complaintSrcName(rec) {
  return rec.src === 'teacher' ? '老师' : rec.src === 'grandparent' ? '爷爷奶奶' : (rec.srcName || '其他');
}
// —— P1：7天微习惯计划 + 温和回归（纯辅助函数，日期一律用本地 YYYY-MM-DD，不用 24h 时间差）——
const ONBOARDING_PLANS = ['homework', 'reading', 'prepare'];
function dayDiff(a, b) {   // 两个 YYYY-MM-DD 的自然日差（b - a）
  const pa = a.split('-').map(Number), pb = b.split('-').map(Number);
  return Math.round((new Date(pb[0], pb[1] - 1, pb[2]) - new Date(pa[0], pa[1] - 1, pa[2])) / 86400000);
}
function archiveCycleOnce(ob, status) {   // 归档当前周期摘要（滚转与 start 都可能触发，去重防双份）
  const last = ob.history[ob.history.length - 1];
  if (last && last.startedOn === ob.startedOn && last.status === status) return;
  ob.history.push({ planId: ob.planId, startedOn: ob.startedOn, completedOn: ob.completedOn.slice(), status, finishedOn: ob.finishedOn || null });
  if (ob.history.length > 3) ob.history = ob.history.slice(-3);
}
function rollOnboardingIfDue(child, today) {   // active 且今天已过第7自然日 → expired（读 me 时惰性滚转，无 cron）
  const ob = child.onboarding;
  if (!ob || ob.status !== 'active' || !ob.startedOn) return false;
  if (dayDiff(ob.startedOn, today) > 6) {
    ob.status = 'expired'; ob.finishedOn = today;
    archiveCycleOnce(ob, 'expired');
    return true;
  }
  return false;
}
function onboardingView(child, today) {
  const ob = child.onboarding;
  const active = ob.status === 'active' && !!ob.startedOn;
  const off = active ? dayDiff(ob.startedOn, today) : -1;
  const todayComplete = active && ob.completedOn.indexOf(today) >= 0;
  return {
    status: ob.status, planId: ob.planId, startedOn: ob.startedOn, finishedOn: ob.finishedOn || null,
    dayIndex: active ? Math.min(7, Math.max(1, off + 1)) : null,
    completedOn: ob.completedOn.slice(),
    todayComplete,
    canCompleteToday: active && off >= 0 && off <= 6 && !todayComplete,
    canStart: ['not_started', 'expired', 'completed'].indexOf(ob.status) >= 0,
    showStartPrompt: ob.status === 'not_started' && ob.lastDismissedOn !== today,
    canRestart: ob.status === 'expired' || ob.status === 'completed',
    historySummary: ob.history.slice(-3).map(h => ({ planId: h.planId, startedOn: h.startedOn, completedCount: (h.completedOn || []).length, status: h.status, finishedOn: h.finishedOn }))
  };
}
function returnNudgeView(child, previousLastSeenAt, now) {   // 间隔必须用覆盖 lastSeenAt 之前的值
  if (!previousLastSeenAt) return { show: false, gapDays: 0, gapKey: null };
  const prevDate = new Date(previousLastSeenAt);
  if (isNaN(prevDate.getTime())) return { show: false, gapDays: 0, gapKey: null };
  const gapDays = dayDiff(engine.dateKey(prevDate), engine.dateKey(now));
  if (gapDays < 3) return { show: false, gapDays, gapKey: null };
  const rn = child.returnNudge;
  if (rn.lastShownForGap === previousLastSeenAt) return { show: false, gapDays, gapKey: null };   // 已确认过
  rn.pendingGapKey = previousLastSeenAt;   // v6: 服务端决定展示时持久化当前 pending（新 gap 会替换旧 pending）
  return { show: true, gapDays, gapKey: previousLastSeenAt };
}

function childMe(family, child) {
  const now = new Date();
  engine.ensureSemester(family);
  engine.ensureMonth(family, child, now);
  // 兜底：运行时 addChild 新建的孩子不经过 migrate（familyView 也会读 childMe），字段就地补齐
  if (!child.onboarding || typeof child.onboarding !== 'object') {
    child.onboarding = { status: 'not_started', planId: null, startedOn: null, completedOn: [], completedAt: null, finishedOn: null, lastDismissedOn: null, history: [] };
  }
  if (!child.returnNudge || typeof child.returnNudge !== 'object') child.returnNudge = { lastShownForGap: null, pendingGapKey: null };
  if (child.returnNudge.pendingGapKey === undefined) child.returnNudge.pendingGapKey = null;
  adventure.ensureState(child);
  const today = engine.dateKey(now);
  const previousLastSeenAt = child.lastSeenAt;   // 先存旧值再覆盖，回归间隔才算得对
  child.lastSeenAt = now.toISOString();          // 对战大厅"最近活跃"
  rollOnboardingIfDue(child, today);
  const pausedDays = child.pausedAt ? Math.floor((Date.now() - child.pausedAt) / 86400000) : 0;
  // v9: 每日任务板（惰性换日）+ 兄妹动态流（近 7 天兄弟姐妹的有趣事件）
  engine.ensureDailyQuests(child, now);
  const questLabels = Object.fromEntries(engine.QUEST_POOL.map(q => [q.id, q]));
  const questView = {
    date: child.dailyQuests.date,
    rewarded: child.dailyQuests.rewarded,
    reward: engine.QUEST_REWARD,
    quests: child.dailyQuests.quests.map(q => ({ id: q.id, done: q.done, label: questLabels[q.id] ? questLabels[q.id].label : q.id, hint: questLabels[q.id] ? questLabels[q.id].hint : '' }))
  };
  const siblingsAll = Object.values(family.children).filter(c => c.id !== child.id);
  const weekAgo = Date.now() - 7 * 86400000;
  const FEED_INTERESTING = /升级|进化|觉醒|首杀|无投诉|月度结算|毕业|任务板|图鉴|共愿/;
  const siblingFeed = siblingsAll.length
    ? family.ledger
        .filter(l => l.childId && l.childId !== child.id && siblingsAll.some(s => s.id === l.childId)
          && !l.reversed && (l.delta > 0 || l.xp > 0) && FEED_INTERESTING.test(l.reason || '')
          && (new Date(l.ts).getTime() > weekAgo))
        .slice(0, 8)
        .map(l => ({ ts: l.ts, childId: l.childId, childName: l.childName, text: (l.reason || '').replace(/\s*\+.*$/, '') }))
    : [];
  return {
    id: child.id, name: child.name, grade: child.grade,
    intimacy: child.intimacy, xp: child.xp, level: child.level,
    pet: petView(child),
    fainted: !!child.fainted, faintedAt: child.faintedAt || null,
    hungerDays: (child.pet && !child.fainted && child.feedDate) ? engine.daysSince(child.feedDate, now) : 0,
    intimacyMult: engine.intimacyMult(child),
    feedStreak: child.feedStreak, fedToday: child.feedDate === engine.dateKey(),
    feedHistory: Array.isArray(child.feedHistory) ? child.feedHistory.slice(-35) : (child.feedDate ? [child.feedDate] : []),
    pinnedRewardId: child.pinnedRewardId || null,
    comebackCount: child.comebackCount || 0,
    lastComebackOn: child.lastComebackOn || null,
    sharedGoal: sharedGoalView(family),
    prideUsedThisWeek: child.prideWeekKey === engine.weekKey(),
    weekEarned: child.weekEarned || 0, weeklyCap: family.config.weeklyCap,
    battlesToday: child.battleCount?.date === engine.dateKey() ? child.battleCount.count : 0,
    battleDailyLimit: family.config.battleDailyLimit,
    battleXpToday: (child.battleXp && child.battleXp.date === engine.dateKey()) ? (child.battleXp.amount || 0) : 0,
    battleXpCap: engine.battleXpDailyCap(family.config),
    holidayMode: family.config.holidayMode,
    absenceMode: family.config.absenceMode === 'strict' ? 'strict' : 'mercy',
    paused: !!child.pausedAt, pausedDays,
    ...(() => {
      const av = engine.allowanceView(family, child, now);
      return {
        allowanceBase: av.next.baseAllowance,
        pointsToYuan: av.next.pointsToYuan,
        initialIntimacy: family.config.initialIntimacy,
        allowanceLocked: child.allowanceLocked,   // 仅保留历史字段，不计入任何零花钱金额
        allowanceSummary: av,
        currentAllowance: av.current,
        nextAllowance: av.next.allowanceYuan
      };
    })(),
    pending: child.pending, redemptions: child.redemptions.slice(0, 50), pokedex: child.pokedex,
    milestone: child.milestone, complaints: child.complaints,
    rules: child.rules || family.rules,
    rewards: family.rewards,
    semester: family.config.semester,
    eligibility: engine.hiddenPetEligibility(child),   // S/SS 解锁资格
    friendCode: store.ensureFriendCode(child),
    friends: friendViews(child),
    invites: pendingInvitesFor(child),
    onboarding: onboardingView(child, today),
    returnNudge: returnNudgeView(child, previousLastSeenAt, now),
    adventure: adventure.adventureView(child, today),
    siblings: Object.values(family.children).map(c => ({ id: c.id, name: c.name, intimacy: c.intimacy, level: c.level, petEmoji: c.pet ? (speciesById(c.pet.speciesId) || {}).emoji : '⚪' })),
    // v9: 每日任务板 / 赛季 Boss / 出战配置 / 兄妹动态 / 遭遇图鉴
    dailyQuests: questView,
    boss: currentBoss(now),
    battleLoadout: Array.isArray(child.battleLoadout) ? child.battleLoadout : null,
    pokedexKills: child.pokedexKills || {},
    pokedexSeen: child.pokedexSeen || {},
    siblingFeed
  };
}
function ensureChild(family, childId) { return family.children[childId] || null; }

// —— 各 API ————————————————————————————————
const routes = {
  // 公共
  async register(sess, p) {
    const r = store.createFamily(p.username, p.password, p.familyName, p.securityQ, p.securityA);
    if (r.error) return { code: 400, body: r };
    const token = store.createSession(r.family.id, 'parent');
    return { code: 200, body: { ok: true, token, family: familyView(r.family) } };
  },
  // 自助找回第 1 步：拿密保问题
  async forgotQuestion(sess, p) {
    const f = store.findFamilyByUsername(p.username);
    if (!f) return { code: 404, body: { error: '账号不存在' } };
    if (!f.parent.securityQ) return { code: 404, body: { error: '该账号未设置密保问题，无法自助找回' } };
    return { code: 200, body: { ok: true, question: f.parent.securityQ } };
  },
  // 自助找回第 2 步：验答案 → 重置密码或 PIN（带限速防暴力枚举）
  async forgotReset(sess, p) {
    const f = store.findFamilyByUsername(p.username);
    if (!f || !f.parent.securityQ) return { code: 404, body: { error: '该账号未设置密保问题' } };
    const rk = 'fg:' + String(p.username || '').toLowerCase();
    if (!rateOk(rk)) return { code: 429, body: { error: '尝试次数过多，请 10 分钟后再试' } };
    if (!store.verifySecurityAnswer(f, p.answer)) { noteFail(rk); return { code: 401, body: { error: '密保答案错误' } }; }
    clearFails(rk);
    if (p.mode === 'pin') {
      if (!/^\d{4,8}$/.test(String(p.value || ''))) return { code: 400, body: { error: '新 PIN 需 4-8 位数字' } };
      const { salt, hash } = store.hashPassword(String(p.value));
      f.parent.pinSalt = salt; f.parent.pinHash = hash; f.parent.pinChanged = true;
    } else {
      if (!p.value || String(p.value).length < 6) return { code: 400, body: { error: '新密码至少 6 位' } };
      const { salt, hash } = store.hashPassword(p.value);
      f.parent.salt = salt; f.parent.hash = hash;
    }
    store.save(); return { code: 200, body: { ok: true } };
  },
  // 登录限速：同账号连续失败 5 次锁 10 分钟（防 PIN/密码暴力枚举；内存态，重启即清）
  async login(sess, p) {
    const fk = 'lg:' + String(p.username || '').trim().toLowerCase();
    if (!rateOk(fk)) return { code: 429, body: { error: '尝试次数过多，请 10 分钟后再试' } };
    const f = store.findFamilyByUsername(p.username);
    if (!f || !store.verifyPassword(p.password, f.parent.salt, f.parent.hash)) { noteFail(fk); return { code: 401, body: { error: '账号或密码错误' } }; }
    clearFails(fk);
    const token = store.createSession(f.id, 'parent');
    return { code: 200, body: { ok: true, token, family: familyView(f) } };
  },
  async bind(sess, p) {
    const r = store.consumeBindCode(p.code);
    if (r.error) return { code: 400, body: r };
    const token = store.createSession(r.familyId, 'child', r.childId);
    return { code: 200, body: { ok: true, token } };
  },

  // 孩子端
  async me(sess) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, sess.childId);
    if (!c) return { code: 404, body: { error: '孩子不存在' } };
    const body = childMe(f, c);
    store.saveNow();   // childMe 已写 lastSeenAt / 可能惰性滚转 onboarding，显式落盘
    return { code: 200, body };
  },
  // P1：开始 7 天微习惯计划（not_started/expired/completed 可开始；active 拒绝）
  async onboardingStart(sess, p) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, sess.childId);
    if (!c) return { code: 404, body: { error: '孩子不存在' } };
    const today = engine.dateKey();
    rollOnboardingIfDue(c, today);
    if (!ONBOARDING_PLANS.includes(p.planId)) { const __st14 = childMe(f, c); store.saveNow(); return { code: 400, body: { error: '请选择一个有效的小目标', state: __st14 } }; }
    const ob = c.onboarding;
    if (ob.status === 'active') { const __st15 = childMe(f, c); store.saveNow();
    return { code: 409, body: { error: '已有进行中的小目标', state: __st15 } }; }
    if (ob.status === 'expired' || ob.status === 'completed') archiveCycleOnce(ob, ob.status);   // 上一周期先归档
    ob.status = 'active'; ob.planId = p.planId; ob.startedOn = today;
    ob.completedOn = []; ob.completedAt = null; ob.finishedOn = null;
    const __st1 = childMe(f, c);
    store.saveNow();
    return { code: 200, body: { ok: true, state: __st1 } };
  },
  // P1：完成今天这一小步（幂等：当天重复请求返回 200 + 当前 state，不追加记录）
  async onboardingComplete(sess) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, sess.childId);
    if (!c) return { code: 404, body: { error: '孩子不存在' } };
    const today = engine.dateKey();
    rollOnboardingIfDue(c, today);
    const ob = c.onboarding;
    if (ob.status !== 'active' || !ob.startedOn) { const __st16 = childMe(f, c); store.saveNow();
    return { code: 409, body: { error: '当前没有进行中的小目标', state: __st16 } }; }
    const off = dayDiff(ob.startedOn, today);
    if (off < 0 || off > 6) { const __st17 = childMe(f, c); store.saveNow();
    return { code: 409, body: { error: '今天不在这期计划内', state: __st17 } }; }
    if (ob.completedOn.indexOf(today) < 0) {
      ob.completedOn.push(today); ob.completedOn.sort();
      if (off === 6) {   // 第 7 自然日完成（漏过的日子不补，走完即整期完成）
        ob.status = 'completed'; ob.completedAt = new Date().toISOString(); ob.finishedOn = today;
        archiveCycleOnce(ob, 'completed');
      }
      store.saveNow();
    }
    return { code: 200, body: { ok: true, state: childMe(f, c) } };
  },
  // P1：稍后再说（仅 not_started；记当天日期，当日不再打扰）
  async onboardingDismiss(sess) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, sess.childId);
    if (!c) return { code: 404, body: { error: '孩子不存在' } };
    const today = engine.dateKey();
    rollOnboardingIfDue(c, today);
    const ob = c.onboarding;
    if (ob.status !== 'not_started') { const __st18 = childMe(f, c); store.saveNow();
    return { code: 409, body: { error: '当前状态无需稍后再说', state: __st18 } }; }
    ob.lastDismissedOn = today;
    const __st2 = childMe(f, c);
    store.saveNow();
    return { code: 200, body: { ok: true, state: __st2 } };
  },
  // P1：回归提示确认（gapKey 必须是当前未确认的那次间隔，防旧客户端吞新提示）
  async returnNudgeAck(sess, p) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, sess.childId);
    if (!c) return { code: 404, body: { error: '孩子不存在' } };
    const now = new Date();
    rollOnboardingIfDue(c, engine.dateKey(now));
    const g = typeof p.gapKey === 'string' ? p.gapKey : '';
    const gd = new Date(g);
    const gapDays = isNaN(gd.getTime()) ? -1 : dayDiff(engine.dateKey(gd), engine.dateKey(now));
    // v6: 三重校验——key 必须等于当前 pending（新 gap 已替换旧 key）；未被确认；日期差合法
    const valid = gapDays >= 3 && c.returnNudge.pendingGapKey === g && c.returnNudge.lastShownForGap !== g;
    if (!valid) { const __st19 = childMe(f, c); store.saveNow();
    return { code: 409, body: { error: '回归提示已确认或已过期', state: __st19 } }; }
    c.returnNudge.lastShownForGap = g;
    c.returnNudge.pendingGapKey = null;
    const __st3 = childMe(f, c);
    store.saveNow();
    return { code: 200, body: { ok: true, state: __st3 } };
  },
  // 星图冒险 MVP：真实投喂后每日一次，奖励只记录探索/图鉴反馈，不改心光、羁绊或账本
  async adventureState(sess) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, sess.childId);
    if (!c) return { code: 404, body: { error: '孩子不存在' } };
    const state = childMe(f, c);
    store.saveNow();
    return { code: 200, body: { ok: true, state: state.adventure } };
  },
  async adventureExplore(sess, p) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, sess.childId);
    if (!c) return { code: 404, body: { error: '孩子不存在' } };
    engine.ensureMonth(f, c);
    const today = engine.dateKey();
    const result = adventure.explore(c, p.nodeId, today, p.choiceId);
    if (!result.error) engine.markDailyQuest(f, c, 'adventure');   // v9: 每日任务板
    const state = childMe(f, c);
    store.saveNow();
    if (result.error) return { code: result.error === '星图节点不存在' ? 400 : 409, body: { error: result.error, state } };
    return { code: 200, body: { ok: true, repeated: !!result.repeated, result: result.result, state } };
  },
  // 章节切换是孩子端显式确认动作：保留已完成章节回访，且同日不能连开下一章。
  async adventureAdvance(sess) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, sess.childId);
    if (!c) return { code: 404, body: { error: '孩子不存在' } };
    const result = adventure.advanceChapter(c, engine.dateKey());
    const state = childMe(f, c);
    store.saveNow();
    if (result.error) return { code: 409, body: { error: result.error, state } };
    return { code: 200, body: { ok: true, chapter: result.chapter, advancedAt: result.advancedAt, state } };
  },
  async feed(sess) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, sess.childId);
    if (!c) return { code: 404, body: { error: '孩子不存在' } };
    engine.ensureMonth(f, c);
    if (!c.pet) return { code: 400, body: { error: '先选一只灵伴吧！' } };
    if (c.fainted) return { code: 400, body: { error: '灵伴在休眠茧里，先唤醒再投喂' } };
    if (c.pausedAt) return { code: 400, body: { error: '暂停计期间休息养病，不扣分不计连击' } };
    if (!engine.inFeedWindow(f)) return { code: 400, body: { error: `投喂时间：${f.config.feedWindow.startHour}:00-${f.config.feedWindow.endHour}:00` } };
    const today = engine.dateKey();
    if (c.feedDate === today) return { code: 400, body: { error: '今天已经投喂过啦' } };
    const pts = (c.rules && c.rules.feed !== undefined) ? c.rules.feed : f.rules.feed;
    if (!engine.canEarnWeek(c, f.config.weeklyCap, pts)) return { code: 400, body: { error: `本周加分已达上限 ${f.config.weeklyCap}` } };
    const prevFeedDate = c.feedDate || '';
    const comebackGap = prevFeedDate ? engine.daysSince(prevFeedDate, new Date()) : 0;
    c.feedStreak = (prevFeedDate === engine.yesterdayKey()) ? c.feedStreak + 1 : 1;
    c.feedDate = today;
    recordFeedHistory(c, today);
    let comebackEvent = null;
    if (comebackGap >= 2) {
      c.comebackCount = (c.comebackCount || 0) + 1;
      c.lastComebackOn = today;
      c.lastComebackGap = comebackGap;
      comebackEvent = { gapDays: comebackGap, count: c.comebackCount };
    }
    const actFeed = engine.addIntimacy(c, pts); engine.addXP(c, pts); engine.noteWeekEarn(c, pts);
    ledger(f, c, pts, `每日作业投喂（连续第${c.feedStreak}天）`, 'auto', pts, { actualDelta: actFeed });
    engine.markDailyQuest(f, c, 'feed');   // v9: 每日任务板
    let bonus = 0;
    if (c.feedStreak > 0 && c.feedStreak % 7 === 0) {
      bonus = (c.rules && c.rules.streak !== undefined) ? c.rules.streak : f.rules.streak;
      const actBonus = engine.addIntimacy(c, bonus); engine.addXP(c, bonus); engine.noteWeekEarn(c, bonus);
      ledger(f, c, bonus, `连续打卡 ${c.feedStreak} 天奖励`, 'auto', bonus, { actualDelta: actBonus });
    }
    const feedEvent = engine.rollFeedEvent(f, c);   // v5: 随机灵汐奇遇（心光雨等）
    const __st4 = childMe(f, c);
    store.save();
    return { code: 200, body: { ok: true, intimacy: c.intimacy, streakBonus: bonus, feedEvent, comebackEvent, state: __st4 } };
  },
  async submit(sess, p) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, sess.childId);
    if (!c) return { code: 404, body: { error: '孩子不存在' } };
    engine.ensureMonth(f, c);
    if (!c.pet) return { code: 400, body: { error: '先选一只灵伴吧！' } };
    if (c.pausedAt) return { code: 400, body: { error: '暂停计期间好好休息～' } };
    const exMin = (c.rules && c.rules.examMin !== undefined) ? c.rules.examMin : (f.rules.examMin !== undefined ? f.rules.examMin : 80);
    const qzMin = (c.rules && c.rules.quizMin !== undefined) ? c.rules.quizMin : (f.rules.quizMin !== undefined ? f.rules.quizMin : 80);
    const types = { exam: [`考试≥${exMin}分`, 'exam'], quiz: [`默写/出门测≥${qzMin}%`, 'quiz'], pride: ['自豪的事', 'pride'], holiday: ['假期课外成就', 'pride'] };
    const t = types[p.type];
    if (!t) return { code: 400, body: { error: '未知类型' } };
    if (!f.config.holidayMode && p.type === 'holiday') return { code: 400, body: { error: '当前不在假期模式' } };
    if ((p.type === 'pride' || p.type === 'holiday') && c.prideWeekKey === engine.weekKey()) {
      return { code: 400, body: { error: '自豪的事/假期成就每周只能申报 1 次' } };
    }
    const pts = (c.rules && c.rules[t[1]] !== undefined) ? c.rules[t[1]] : f.rules[t[1]];
    const ev = { id: 'e' + Date.now() + Math.floor(Math.random() * 100), childId: c.id, childName: c.name, type: p.type, label: t[0], note: String(p.note || '').slice(0, 200), points: pts, status: 'pending', ts: new Date().toISOString(), hasPhoto: false };
    if (saveEvidence(ev.id, p.evidence)) {
      ev.hasPhoto = true;
      // 审核后 pending 可能被归档；照片归属单独持久化，供权限校验使用。
      if (!Array.isArray(f.evidenceIds)) f.evidenceIds = [];
      f.evidenceIds.push(ev.id);
    }
    c.pending.push(ev);
    if (p.type === 'pride' || p.type === 'holiday') c.prideWeekKey = engine.weekKey();
    engine.markDailyQuest(f, c, 'report');   // v9: 每日任务板
    const __st5 = childMe(f, c);
    store.save();
    return { code: 200, body: { ok: true, eventId: ev.id, state: __st5 } };
  },
  async redeem(sess, p) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, sess.childId);
    if (!c) return { code: 404, body: { error: '孩子不存在' } };
    engine.ensureMonth(f, c);
    const r = f.rewards.find(x => x.id === p.rewardId);
    if (!r) return { code: 400, body: { error: '奖励不存在' } };
    if (c.intimacy < r.cost) return { code: 400, body: { error: `羁绊不够，还差 ${r.cost - c.intimacy} 分` } };
    // v13.7: 现金类改为「本月提前支取」（扣羁绊、发折算现金、走核销流程，不再锁定下月零花钱）
    const isCash = r.type === 'cash';
    const rate = Math.max(0.1, Number(f.config && f.config.pointsToYuan) || 1);
    const settleYuan = isCash ? engine.roundMoney(r.cost * rate) : 0;
    const cashYuan = isCash
      ? ((typeof r.cashAmount === 'number' && r.cashAmount > 0) ? Math.min(settleYuan, engine.roundMoney(r.cashAmount)) : settleYuan)
      : undefined;
    const fee = isCash ? engine.roundMoney(Math.max(0, settleYuan - cashYuan)) : 0;
    c.intimacy -= r.cost;
    const rec = { id: 'rd' + Date.now() + Math.floor(Math.random() * 100), name: r.name, cost: r.cost, type: r.type, ts: new Date().toISOString(), status: 'held', requestedAt: null, fulfilled: false };
    if (isCash) rec.cashAmount = cashYuan;
    c.redemptions.unshift(rec);
    // 兑换账目一律禁直接撤销（防“退回羁绊但待核销兑换/现金仍保留”导致双付）
    ledger(f, c, -r.cost, `兑换奖励：${r.name}${isCash ? `（本月提前支取 ¥${cashYuan}，扣 ${r.cost} 羁绊${fee > 0 ? `，折损 ${fee}` : ''}）` : ''}`, 'child', 0, { noUndo: true });
    const __st6 = childMe(f, c);
    store.save();
    return { code: 200, body: { ok: true, state: __st6 } };
  },
  // 孩子申请核销：held → requested
  async redeemRequest(sess, p) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, sess.childId);
    const rd = c.redemptions.find(x => x.id === p.redemptionId);
    if (!rd) return { code: 404, body: { error: '兑换记录不存在' } };
    if (rd.status === 'fulfilled') return { code: 400, body: { error: '该奖励已核销' } };
    if (rd.status === 'requested') return { code: 400, body: { error: '已申请过核销，等待家长处理' } };
    rd.status = 'requested'; rd.requestedAt = new Date().toISOString();
    const __st7 = childMe(f, c);
    store.save();
    return { code: 200, body: { ok: true, state: __st7 } };
  },
  async selectPet(sess, p) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, sess.childId);
    if (c.pet) return { code: 400, body: { error: '本学期已选定灵伴，学期结束后才能重挑' } };
    const sp = speciesById(p.speciesId);
    if (!sp) return { code: 400, body: { error: '物种不存在' } };
    if (sp.hidden) {   // S/SS 隐藏灵伴需学期门槛
      const el = engine.hiddenPetEligibility(c);
      if (sp.tier === 'S' && !el.s) return { code: 403, body: { error: 'S 级隐藏灵伴需曾任一学期觉醒（Lv20）' } };
      if (sp.tier === 'SS' && !el.ss) return { code: 403, body: { error: 'SS 级隐藏灵伴需连续两个学期觉醒（Lv20）' } };
    }
    c.pet = { speciesId: sp.id, nickname: sp.name, stats: { ...sp.base }, freePoints: 0, skills: sp.skills.slice(), maxHpBonus: 0 };
    const __st8 = childMe(f, c);
    store.save();
    return { code: 200, body: { ok: true, state: __st8 } };
  },
  async nickname(sess, p) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, sess.childId);
    if (!c.pet) return { code: 400, body: { error: '还没有灵伴' } };
    c.pet.nickname = String(p.nickname || '').slice(0, 10) || speciesById(c.pet.speciesId).name;
    const __st9 = childMe(f, c);
    store.save();
    return { code: 200, body: { ok: true, state: __st9 } };
  },
  async allocate(sess, p) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, sess.childId);
    if (!c.pet) return { code: 400, body: { error: '还没有灵伴' } };
    const stat = p.stat; const pts = Math.floor(Number(p.points) || 0);
    if (!['atk', 'def', 'hp', 'spd', 'wis'].includes(stat)) return { code: 400, body: { error: '无效属性' } };
    if (pts <= 0 || pts > (c.pet.freePoints || 0)) return { code: 400, body: { error: '点数不足' } };
    c.pet.stats[stat] += pts; c.pet.freePoints -= pts;
    const __st10 = childMe(f, c);
    store.save();
    return { code: 200, body: { ok: true, state: __st10 } };
  },
  async battleStart(sess, p) {
    const f = store.familyById(sess.familyId); const me = ensureChild(f, sess.childId);
    if (!me) return { code: 404, body: { error: '孩子不存在' } };
    engine.ensureMonth(f, me);
    if (!me.pet) return { code: 400, body: { error: '先选灵伴才能对战' } };
    if (me.fainted) return { code: 400, body: { error: '灵伴在休眠茧里，先唤醒才能对战' } };
    if (me.pausedAt) return { code: 400, body: { error: '暂停计分期间好好休息，恢复后再对战' } };
    const mode = p.mode;
    let opp = null;
    if (mode === 'sibling' || mode === 'coop') {
      opp = ensureChild(f, p.opponentId);
      if (!opp || opp.id === me.id) return { code: 400, body: { error: '对手不存在' } };
      if (!opp.pet) return { code: 400, body: { error: '对方还没有灵伴' } };
      // v3：对手以 AI 分身参战，不消耗对方场次（对方未真实参与）
    } else if (mode !== 'boss') return { code: 400, body: { error: '未知模式' } };
    if (!battle.canBattleToday(me, f.config.battleDailyLimit)) return { code: 400, body: { error: `今日对战次数已满（上限${f.config.battleDailyLimit}场）` } };
    battle.noteBattle(me);
    engine.markDailyQuest(f, me, 'battle');   // v9: 每日任务板（参与即算）
    const r = battle.startBattle(f, mode, me, opp);
    if (r.error) return { code: 400, body: r };
    store.save();
    return { code: 200, body: { ok: true, battleId: r.battleId, battle: r.state } };
  },
  // v9: 技能出战配置（4 选 3）——必须是本灵伴的技能，1~3 个；null 恢复默认全带
  async battleLoadout(sess, p) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, sess.childId);
    if (!c.pet) return { code: 400, body: { error: '先选灵伴才能配置出战技能' } };
    if (p.loadout === null) {
      c.battleLoadout = null;
    } else {
      const ids = Array.isArray(p.loadout) ? p.loadout.map(x => String(x)) : [];
      const uniq = [...new Set(ids)];
      if (uniq.length < 1 || uniq.length > 3) return { code: 400, body: { error: '出战技能需选 1~3 个' } };
      const owned = c.pet.skills || [];
      if (!uniq.every(id => owned.includes(id))) return { code: 400, body: { error: '出战技能必须是你的伙伴学会的技能' } };
      c.battleLoadout = uniq;
    }
    const __stLo = childMe(f, c);
    store.save();
    return { code: 200, body: { ok: true, state: __stLo } };
  },
  // —— v4: 好友对战 ————————————————————————————————
  async battleInvite(sess, p) {
    const f = store.familyById(sess.familyId); const me = ensureChild(f, sess.childId);
    if (!me.pet) return { code: 400, body: { error: '先选灵伴才能对战' } };
    if (me.fainted) return { code: 400, body: { error: '灵伴在休眠茧里，先唤醒才能对战' } };
    if (me.pausedAt) return { code: 400, body: { error: '暂停计分期间好好休息，恢复后再对战' } };
    const t = store.findChildByFriendCode(p.code);
    if (!t) return { code: 404, body: { error: '对战码不存在' } };
    if (t.child.id === me.id) return { code: 400, body: { error: '不能邀请自己' } };
    if (!t.child.pet) return { code: 400, body: { error: '对方还没有灵伴' } };
    if (t.child.fainted) return { code: 400, body: { error: '对方的灵伴在休眠茧里，等 ta 唤醒吧' } };
    if (t.child.pausedAt) return { code: 400, body: { error: '对方暂停计分中，不能对战' } };
    const sp = speciesById(me.pet.speciesId);
    const inv = store.createInvite({ familyId: f.id, childId: me.id, name: me.name, emoji: sp.emoji, level: me.level, speciesName: sp.name }, t.child.id);
    return { code: 200, body: { ok: true, inviteId: inv.id, toName: t.child.name } };
  },
  async battleInviteAccept(sess, p) {
    const f = store.familyById(sess.familyId); const me = ensureChild(f, sess.childId);
    const inv = store.getInvite(p.inviteId);
    if (!inv || inv.toChildId !== me.id) return { code: 404, body: { error: '邀请不存在或已过期' } };
    const fromFam = store.familyById(inv.from.familyId);
    const fromChild = fromFam && fromFam.children[inv.from.childId];
    if (!fromChild || !fromChild.pet) { store.delInvite(inv.id); return { code: 400, body: { error: '对方状态已变化，邀请失效' } }; }
    if (!me.pet) return { code: 400, body: { error: '先选灵伴才能对战' } };
    if (me.fainted || fromChild.fainted) return { code: 400, body: { error: '有灵伴在休眠茧里，先唤醒' } };
    if (me.pausedAt || fromChild.pausedAt) return { code: 400, body: { error: '有成员暂停计分中，恢复后再对战' } };
    if (!battle.canBattleToday(me, f.config.battleDailyLimit)) return { code: 400, body: { error: `今日对战次数已满（上限${f.config.battleDailyLimit}场）` } };
    // v4.1: 发起方也要校验场次（此前只查接收方，可绕过每日上限）
    if (!battle.canBattleToday(fromChild, fromFam.config.battleDailyLimit)) { store.delInvite(inv.id); return { code: 400, body: { error: '对方今日对战次数已满，这场打不了' } }; }
    battle.noteBattle(me); battle.noteBattle(fromChild);
    const r = battle.startBattle(fromFam, 'friend', fromChild, me, f);
    store.delInvite(inv.id);
    if (r.error) return { code: 400, body: r };
    store.save();
    return { code: 200, body: { ok: true, battleId: r.battleId, battle: r.state, state: childMe(f, me) } };
  },
  async battleInviteDecline(sess, p) {
    const inv = store.getInvite(p.inviteId);
    if (inv && inv.toChildId === sess.childId) store.delInvite(inv.id);
    const __stInvite = (() => { const f = store.familyById(sess.familyId); const c = ensureChild(f, sess.childId); return c ? childMe(f, c) : null; })();
    store.save();
    return { code: 200, body: { ok: true, state: __stInvite } };
  },
  // 好友：加好友 / 删好友 / 我的对战码
  async friendAdd(sess, p) {
    const f = store.familyById(sess.familyId); const me = ensureChild(f, sess.childId);
    const t = store.findChildByFriendCode(p.code);
    if (!t) return { code: 404, body: { error: '对战码不存在' } };
    if (t.child.id === me.id) return { code: 400, body: { error: '不能加自己' } };
    if ((me.friends || []).some(x => x.familyId === t.family.id && x.childId === t.child.id)) return { code: 400, body: { error: '已经是好友了' } };
    if ((me.friends || []).length >= 20) return { code: 400, body: { error: '好友已满 20 个' } };
    me.friends.push({ familyId: t.family.id, childId: t.child.id, addedAt: new Date().toISOString() });
    t.child.friends = t.child.friends || [];
    if (!t.child.friends.some(x => x.familyId === f.id && x.childId === me.id)) {
      t.child.friends.push({ familyId: f.id, childId: me.id, addedAt: new Date().toISOString() });
    }
    store.save();
    return { code: 200, body: { ok: true, friend: friendViews(me).find(x => x.childId === t.child.id), state: childMe(f, me) } };
  },
  async friendDel(sess, p) {
    const f = store.familyById(sess.familyId); const me = ensureChild(f, sess.childId);
    me.friends = (me.friends || []).filter(x => !(x.familyId === p.familyId && x.childId === p.childId));
    const of = store.familyById(p.familyId);
    const oc = of && of.children[p.childId];
    if (oc) oc.friends = (oc.friends || []).filter(x => !(x.familyId === f.id && x.childId === me.id));
    store.save();
    return { code: 200, body: { ok: true, state: childMe(f, me) } };
  },
  async friendCode(sess) {
    const f = store.familyById(sess.familyId); const me = ensureChild(f, sess.childId);
    return { code: 200, body: { ok: true, code: store.ensureFriendCode(me), state: childMe(f, me) } };
  },
  // 唤醒：一律免费（不扣羁绊、不降级）；mode 参数仅保留向后兼容
  async petRevive(sess, p) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, sess.childId);
    if (!c.pet) return { code: 400, body: { error: '还没有灵伴' } };
    const r = engine.revivePet(f, c, p.mode === 'intimacy' ? 'intimacy' : 'level');
    if (r.error) return { code: 400, body: r };
    const __st11 = childMe(f, c);
    store.save();
    return { code: 200, body: { ok: true, state: __st11 } };
  },
  async battleMove(sess, p) {
    const f = store.familyById(sess.familyId); const me = ensureChild(f, sess.childId);
    const cur = battle.getBattle(p.battleId, f);
    if (!cur) return { code: 404, body: { error: '战斗不存在' } };
    const res = battle.playerMove(p.battleId, f, me, p.skillIndex);
    if (res.error) return { code: 400, body: res };
    store.save();
    return { code: 200, body: { ok: true, battle: res.state, finished: !!res.finished, state: childMe(f, me) } };
  },
  async battleState(sess, p) {
    const f = store.familyById(sess.familyId);
    const st = battle.getBattle(p.battleId, f);
    if (!st) return { code: 404, body: { error: '战斗不存在' } };
    return { code: 200, body: { ok: true, battle: st } };
  },
  async milestoneApply(sess, p) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, sess.childId);
    // v12.4: 直接按等级/形态判定（milestone.unlocked 旗标无人写入是历史 bug，见 2026-10-18 修复）
    if (engine.stageOf(c.level).key !== 'awaken') return { code: 400, body: { error: '灵伴觉醒后才能申请学期大奖' } };
    c.milestone.unlocked = true;   // 回填旗标，保持数据口径一致
    if (c.milestone.used) return { code: 400, body: { error: '本学期申请权已使用' } };
    if (c.milestone.applications.some(a => a.status === 'pending')) return { code: 400, body: { error: '已有待审核的申请' } };
    c.milestone.applications.push({ note: String(p.note || '').slice(0, 200), ts: new Date().toISOString(), status: 'pending' });
    const __st12 = childMe(f, c);
    store.save();
    return { code: 200, body: { ok: true, state: __st12 } };
  },
  // —— v10: 本地优先同步 ——————————————————————————————
  // 全量快照（脱敏）：本地优先客户端登录后拉取，本地跑游戏逻辑，云端保持权威副本
  async syncFull(sess) {
    const f = store.familyById(sess.familyId);
    engine.ensureSemester(f);
    for (const c of Object.values(f.children)) engine.ensureMonth(f, c, new Date());
    const copy = JSON.parse(JSON.stringify(f));
    const p = copy.parent || {};
    delete p.salt; delete p.hash; delete p.pinSalt; delete p.pinHash; delete p.securityASalt; delete p.securityAH;
    delete copy.sessions;
    return { code: 200, body: { ok: true, family: copy, ts: Date.now() } };
  },
  // 本地对战结束后的云端结算：服务端按同一公式重算心光（每日上限钳制），不可被客户端刷分
  async battleFinish(sess, p) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, sess.childId);
    if (!c) return { code: 404, body: { error: '孩子不存在' } };
    engine.ensureMonth(f, c);
    if (!c.pet) return { code: 400, body: { error: '还没有灵伴' } };
    const mode = ['sibling', 'boss', 'coop'].includes(p.mode) ? p.mode : null;
    if (!mode) return { code: 400, body: { error: '未知对战模式' } };
    // v13.2: 按 battleId 幂等去重，防弱网响应丢失重试导致双记场次与账本
    const bid = (typeof p.battleId === 'string' && p.battleId.trim()) ? p.battleId.trim().slice(0, 64) : '';
    if (bid) {
      if (!Array.isArray(c.finishedBattleIds)) c.finishedBattleIds = [];
      if (c.finishedBattleIds.includes(bid)) {
        return { code: 200, body: { ok: true, repeated: true, xp: 0, capped: false, state: childMe(f, c) } };
      }
    }
    const oppLevel = Math.max(1, Math.min(80, Math.floor(Number(p.oppLevel) || 1)));
    const win = !!p.win;
    // 先判定今日是否还有剩余场次额度，再自增场次（否则第 N 场先自增为 N，N < N 误判超限吞掉奖励与首杀！）
    const withinLimit = c.pausedAt ? false : battle.canBattleToday(c, f.config.battleDailyLimit);
    if (!c.pausedAt) battle.noteBattle(c);
    engine.markDailyQuest(f, c, 'battle');   // v9: 每日任务板（离线补结算路径也打钩）
    let actual = 0, capped = false;
    if (c.pausedAt) {
      // 暂停期对战不发心光，但仍记录场次与流水
      f.ledger.unshift({ id: store.newId('l'), ts: new Date().toISOString(), childId: c.id, childName: c.name, delta: 0, xp: 0, reason: `对战（暂停计分期间，未发心光）`, by: 'system', after: c.intimacy });
    } else if (!withinLimit) {
      capped = true;   // 场次超限（多设备漂移）：只记数不发心光
    } else {
      const xp = engine.battleXpGain(win, c.level, f.config);
      // v12.4: 每日对战心光上限固定 ≤4，不再随等级上浮（与 lib/battle.js 同公式）
      const cap = engine.battleXpDailyCap(f.config);
      const today = engine.dateKey();
      if (!c.battleXp || c.battleXp.date !== today) c.battleXp = { date: today, amount: 0 };
      const remaining = Math.max(0, cap - (c.battleXp.amount || 0));
      actual = Math.min(xp, remaining);
      c.battleXp.amount = (c.battleXp.amount || 0) + actual;
      capped = actual < xp;
      if (actual > 0) engine.addXP(c, actual);
      f.ledger.unshift({
        id: store.newId('l'), ts: new Date().toISOString(),
        childId: c.id, childName: c.name, delta: 0, xp: actual,
        reason: `对战${win ? '胜利' : '失败'}（${mode === 'sibling' ? '兄妹切磋' : mode === 'coop' ? '协力Boss战' : 'Boss挑战'} vs Lv${oppLevel}，+${actual} 心光${capped ? `（今日对战心光已达上限 ${cap}，本场应得 ${xp}）` : ''}）`,
        by: 'system', after: c.intimacy
      });
      // v9/v12.7: 首杀图鉴（覆盖 boss 与 coop，仅限当期赛季 Boss 防枚举刷奖）
      const activeBoss = currentBoss();
      if (win && (mode === 'boss' || mode === 'coop') && p.bossId && String(p.bossId) === activeBoss.id) {
        const def = battle.bossDefById(activeBoss.id);
        if (def) battle.recordBossKill(f, c, def.id, def.name);
      }
    }
    if (bid) {
      c.finishedBattleIds.push(bid);
      if (c.finishedBattleIds.length > 40) c.finishedBattleIds = c.finishedBattleIds.slice(-40);
    }
    const __st13 = childMe(f, c);
    store.save();
    return { code: 200, body: { ok: true, xp: actual, capped, state: __st13 } };
  },

  // 家长端
  async family(sess) {
    const f = store.familyById(sess.familyId);
    engine.ensureSemester(f);
    for (const c of Object.values(f.children)) engine.ensureMonth(f, c);
    return { code: 200, body: familyView(f) };
  },
  async pinVerify(sess, p) {
    const f = store.familyById(sess.familyId);
    if (!store.verifyPin(f, p.pin)) return { code: 401, body: { error: 'PIN 错误' } };
    return { code: 200, body: { ok: true, pinChanged: f.parent.pinChanged } };
  },
  async pinChange(sess, p) {
    const f = store.familyById(sess.familyId);
    if (!store.verifyPin(f, p.oldPin)) return { code: 400, body: { error: '旧 PIN 错误' } };
    if (!/^\d{4,8}$/.test(String(p.newPin || ''))) return { code: 400, body: { error: '新 PIN 需 4-8 位数字' } };
    const { salt, hash } = store.hashPassword(String(p.newPin));
    f.parent.pinSalt = salt; f.parent.pinHash = hash; f.parent.pinChanged = true;
    store.save(); return { code: 200, body: { ok: true } };
  },
  async addChild(sess, p) {
    const f = store.familyById(sess.familyId);
    if (Object.keys(f.children).length >= 6) return { code: 400, body: { error: '最多 6 个孩子' } };
    const c = store.addChild(f, p.name, p.grade);
    const __fvAdd = familyView(f);
    store.save();
    return { code: 200, body: { ok: true, childId: c.id, family: __fvAdd } };
  },
  // v4: 修改孩子信息（名字/年级）
  async childEdit(sess, p) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, p.childId);
    if (!c) return { code: 400, body: { error: '孩子不存在' } };
    if (p.name !== undefined) c.name = String(p.name).trim().slice(0, 12) || c.name;
    if (p.grade !== undefined) c.grade = String(p.grade).trim().slice(0, 12);
    const __fv1 = familyView(f); store.save(); return { code: 200, body: { ok: true, family: __fv1 } };
  },
  // v4: 删除孩子（敏感操作需 PIN；历史账本保留留痕，会话吊销、好友引用清理）
  async childDelete(sess, p) {
    const f = store.familyById(sess.familyId);
    const bad = requirePin(f, p); if (bad) return bad;
    const c = ensureChild(f, p.childId);
    if (!c) return { code: 400, body: { error: '孩子不存在' } };
    if (Object.keys(f.children).length <= 1) return { code: 400, body: { error: '至少要保留一个孩子' } };
    const name = c.name;
    delete f.children[p.childId];
    store.revokeChildSessions(f.id, p.childId);
    store.removeFriendRefs(f.id, p.childId);
    ledger(f, null, 0, `删除孩子「${name}」（历史账本保留）`, 'parent');
    const __fv2 = familyView(f); store.save(); return { code: 200, body: { ok: true, family: __fv2 } };
  },
  // v4: 设置密保问题（自助找回密码/PIN 用；答案只存哈希）
  async securitySet(sess, p) {
    const f = store.familyById(sess.familyId);
    const q = String(p.question || '').trim().slice(0, 60);
    const a = String(p.answer || '').trim().slice(0, 60);
    if (!q || !a) return { code: 400, body: { error: '问题和答案都要填' } };
    const { salt, hash } = store.hashPassword(store.normAnswer(a));
    f.parent.securityQ = q; f.parent.securityASalt = salt; f.parent.securityAH = hash;
    const __fv3 = familyView(f); store.save(); return { code: 200, body: { ok: true, family: __fv3 } };
  },
  async bindcode(sess, p) {
    const f = store.familyById(sess.familyId);
    const c = ensureChild(f, p.childId);
    if (!c) return { code: 400, body: { error: '孩子不存在' } };
    const code = store.createBindCode(f, c.id);
    return { code: 200, body: { ok: true, code, expiresIn: Math.floor(store.BIND_TTL / 1000) } };
  },
  async approve(sess, p) {
    const f = store.familyById(sess.familyId);
    for (const c of Object.values(f.children)) {
      const ev = c.pending.find(e => e.id === p.eventId);
      if (!ev) continue;
      if (ev.status !== 'pending') return { code: 409, body: { error: '该申报已经审核过了' } };
      if (p.decision === 'approve') {
        engine.ensureMonth(f, c);
        if (!engine.canEarnWeek(c, f.config.weeklyCap, ev.points)) return { code: 400, body: { error: `${c.name} 本周加分已达上限` } };
        const act = engine.addIntimacy(c, ev.points); engine.addXP(c, ev.points); engine.noteWeekEarn(c, ev.points);
        ev.status = 'approved';
        ledger(f, c, ev.points, `${ev.label}${ev.note ? '：' + ev.note : ''}`, 'parent', ev.points, { actualDelta: act });
      } else {
        ev.status = 'rejected'; ev.reason = String(p.reason || '').slice(0, 100);
        if (ev.type === 'pride' || ev.type === 'holiday') c.prideWeekKey = ''; // 驳回可本周重提
        ledger(f, c, 0, `驳回${ev.label}${ev.reason ? '：' + ev.reason : ''}`, 'parent');
      }
      const __fv1 = familyView(f);
      store.save();
      return { code: 200, body: { ok: true,       family: __fv1 } };
    }
    return { code: 404, body: { error: '事件不存在' } };
  },
  async manual(sess, p) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, p.childId);
    if (!c) return { code: 400, body: { error: '孩子不存在' } };
    engine.ensureMonth(f, c);
    // 自定义快捷规则：直接取规则自带分值（可正可负）；v4: 优先该孩子的自定义项
    if (p.ruleId) {
      const rule = (c.customRules && c.customRules.find(r => r.id === p.ruleId)) || (f.customRules || []).find(r => r.id === p.ruleId);
      if (!rule) return { code: 404, body: { error: '自定义规则不存在' } };
      p.delta = rule.delta;
      p.reason = rule.name;
    }
    const d = Math.round(Number(p.delta) || 0);
    if (!d) return { code: 400, body: { error: '无效数值' } };
    const xpBefore = c.xp;
    if (d > 0) {
      if (!engine.canEarnWeek(c, f.config.weeklyCap, d)) return { code: 400, body: { error: '本周加分已达上限' } };
      engine.addXP(c, d); engine.noteWeekEarn(c, d);
    }
    if (d < 0 && c.pausedAt) return { code: 400, body: { error: '暂停计期间不扣分' } };
    const act = engine.addIntimacy(c, d);
    const actXp = c.xp - xpBefore;
    ledger(f, c, d, `家长手动：${String(p.reason || '无说明').slice(0, 100)}`, 'parent', actXp, { actualDelta: act });
    const __fv4 = familyView(f); store.save(); return { code: 200, body: { ok: true, family: __fv4 } };
  },
  // —— 投诉记录（v3：数组化，可增删改查，次数不限；v4：支持"其他"来源+自定义扣分）——
  async complaint(sess, p) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, p.childId);
    if (!c) return { code: 400, body: { error: '孩子不存在' } };
    engine.ensureMonth(f, c);
    if (c.pausedAt) return { code: 400, body: { error: '暂停计期间不扣分' } };
    const srcMap = { teacher: '老师', grandparent: '爷爷奶奶' };
    const src = srcMap[p.source] ? p.source : 'other';
    const srcName = srcMap[src] || (String(p.srcName || '').trim().slice(0, 10) || '其他');
    // 次数不限；扣分默认取该孩子的规则值，可自定义（1~200 防手滑）
    const defaultDelta = (c.rules && c.rules.complaint !== undefined) ? c.rules.complaint : f.rules.complaint;
    const delta = p.delta !== undefined ? Math.min(200, Math.max(1, Math.round(Number(p.delta) || 0))) : defaultDelta;
    const reason = String(p.reason || '').slice(0, 100);
    const curMk = engine.monthKey();
    const act = engine.addIntimacy(c, -delta);
    const actualDelta = Math.abs(act);   // 记录触底后的实际扣分，取消/删除/编辑时精准退回防白赚
    const rec = { id: store.newId('cp'), src, srcName: src === 'other' ? srcName : undefined, reason, delta, actualDelta, ts: new Date().toISOString(), monthKey: curMk, status: 'active' };
    if (!Array.isArray(c.complaints)) c.complaints = [];
    c.complaints.push(rec);
    const earlySettled = Array.isArray(c.monthlyReports) && c.monthlyReports.some(r => r && r.monthKey === curMk);
    ledger(f, c, -delta, `${srcName}投诉${reason ? '：' + reason : ''}${actualDelta < delta ? `（余额触底实扣 ${actualDelta}）` : ''}${earlySettled ? '（本月已提前结算，跨月将顺延计入下月）' : ''}`, 'parent', 0, { actualDelta: act, noUndo: true });
    const __fv5 = familyView(f); store.save(); return { code: 200, body: { ok: true, complaintId: rec.id, family: __fv5 } };
  },
  async complaintEdit(sess, p) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, p.childId);
    if (!c) return { code: 400, body: { error: '孩子不存在' } };
    engine.ensureMonth(f, c);
    const rec = (c.complaints || []).find(x => x.id === p.recId);
    if (!rec) return { code: 404, body: { error: '投诉记录不存在' } };
    if (rec.status !== 'active') return { code: 400, body: { error: '该投诉已取消或已归档，不可修改' } };
    const oldDelta = rec.delta;
    const oldActual = typeof rec.actualDelta === 'number' ? Math.max(0, rec.actualDelta) : oldDelta;
    const nextDelta = p.delta !== undefined ? Math.min(200, Math.max(0, Math.round(Number(p.delta) || 0))) : oldDelta;
    if (nextDelta !== oldDelta && nextDelta > oldActual && c.pausedAt) {
      return { code: 400, body: { error: '暂停计期间不扣分' } };
    }
    if (p.src === 'teacher' || p.src === 'grandparent' || p.src === 'other') rec.src = p.src;
    if (p.srcName !== undefined) rec.srcName = String(p.srcName).trim().slice(0, 10) || '其他';
    if (p.reason !== undefined) rec.reason = String(p.reason).slice(0, 100);
    rec.delta = nextDelta;
    // 仅在名义扣分确实发生变化时才补/退差额（避免历史触底记录仅改错别字/来源时误扣孩子新攒的分数）
    if (rec.delta !== oldDelta) {
      let act = 0;
      if (rec.delta <= oldActual) {
        const refund = oldActual - rec.delta;
        if (refund > 0) act = engine.addIntimacy(c, refund, { raw: true });
        rec.actualDelta = rec.delta;
      } else {
        const extra = rec.delta - oldActual;
        act = engine.addIntimacy(c, -extra, { raw: true });
        rec.actualDelta = oldActual + Math.abs(act);
      }
      if (act !== 0) {
        ledger(f, c, act, `调整${complaintSrcName(rec)}投诉扣分（${oldDelta}→${rec.delta}）`, 'parent', 0, { actualDelta: act, noUndo: true });
      }
    }
    const __fv6 = familyView(f); store.save(); return { code: 200, body: { ok: true, family: __fv6 } };
  },
  // 取消：留痕 + 退分（记录标 cancelled，仍可查）
  async complaintCancel(sess, p) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, p.childId);
    if (!c) return { code: 400, body: { error: '孩子不存在' } };
    engine.ensureMonth(f, c);
    const rec = (c.complaints || []).find(x => x.id === p.recId);
    if (!rec) return { code: 404, body: { error: '投诉记录不存在' } };
    if (rec.status !== 'active') return { code: 400, body: { error: '该投诉已取消或已归档' } };
    rec.status = 'cancelled'; rec.cancelledAt = new Date().toISOString();
    const refund = typeof rec.actualDelta === 'number' ? Math.max(0, rec.actualDelta) : rec.delta;
    if (refund > 0) engine.addIntimacy(c, refund, { raw: true });   // 原路退回实扣，不走正向倍率
    ledger(f, c, refund, `取消${complaintSrcName(rec)}投诉，退回扣分${rec.reason ? '：' + rec.reason : ''}`, 'parent', 0, { actualDelta: refund, noUndo: true });
    const __fv7 = familyView(f); store.save(); return { code: 200, body: { ok: true, family: __fv7 } };
  },
  // 删除：彻底抹掉 + 退分（敏感操作，需 PIN）
  async complaintDelete(sess, p) {
    const f = store.familyById(sess.familyId);
    const bad = requirePin(f, p); if (bad) return bad;
    const c = ensureChild(f, p.childId);
    if (!c) return { code: 400, body: { error: '孩子不存在' } };
    engine.ensureMonth(f, c);
    const idx = (c.complaints || []).findIndex(x => x.id === p.recId);
    if (idx < 0) return { code: 404, body: { error: '投诉记录不存在' } };
    const rec = c.complaints[idx];
    c.complaints.splice(idx, 1);
    if (rec.status === 'active') {
      const refund = typeof rec.actualDelta === 'number' ? Math.max(0, rec.actualDelta) : rec.delta;
      if (refund > 0) engine.addIntimacy(c, refund, { raw: true });   // 原路退回实扣，不走正向倍率
      ledger(f, c, refund, `删除${complaintSrcName(rec)}投诉记录，退回扣分`, 'parent', 0, { actualDelta: refund, noUndo: true });
    }
    const __fv8 = familyView(f); store.save(); return { code: 200, body: { ok: true, family: __fv8 } };
  },
  // v4: 分值规则下沉到每个孩子（childId 传了就改该孩子的；不传改家庭默认模板，新建孩子时继承）
  async rules(sess, p) {
    const f = store.familyById(sess.familyId);
    const target = p.childId ? ensureChild(f, p.childId) : null;
    if (p.childId && !target) return { code: 400, body: { error: '孩子不存在' } };
    const rulesObj = target ? (target.rules = target.rules || { ...f.rules }) : f.rules;
    const customs = target ? (target.customRules = target.customRules || []) : f.customRules;
    const touching = p.core || p.customAdd || p.customDel || Object.keys(rulesObj).some(k => p[k] !== undefined);
    if (touching) { const bad = requirePin(f, p); if (bad) return bad; }   // 改规则属敏感操作
    // 兼容扁平传法 + core 对象传法
    for (const k of Object.keys(rulesObj)) if (p[k] !== undefined) rulesObj[k] = Math.max(0, Math.round(Number(p[k]) || 0));
    if (p.core) for (const k of Object.keys(rulesObj)) if (p.core[k] !== undefined) rulesObj[k] = Math.max(0, Math.round(Number(p.core[k]) || 0));
    // 自定义快捷加减分项
    if (!Array.isArray(customs)) { if (target) target.customRules = []; else f.customRules = []; }
    if (p.customAdd) {
      const name = String(p.customAdd.name || '').trim().slice(0, 20);
      const delta = Math.round(Number(p.customAdd.delta) || 0);
      if (!name || !delta) return { code: 400, body: { error: '自定义项需填名称和非 0 分值' } };
      customs.push({ id: store.newId('cr'), name, delta });
    }
    if (p.customDel) {
      if (target) target.customRules = customs.filter(r => r.id !== p.customDel);
      else f.customRules = customs.filter(r => r.id !== p.customDel);
    }
    const __fv9 = familyView(f); store.save(); return { code: 200, body: { ok: true, family: __fv9 } };
  },
  async config(sess, p) {
    const f = store.familyById(sess.familyId);
    if (p.initialIntimacy !== undefined) f.config.initialIntimacy = Math.max(0, Math.round(Number(p.initialIntimacy) || 0));
    if (p.baseAllowance !== undefined) f.config.baseAllowance = Math.max(0, Math.round(Number(p.baseAllowance) || 0));
    if (p.pointsToYuan !== undefined) f.config.pointsToYuan = Math.max(0.1, Number(p.pointsToYuan) || 1);
    if (p.weeklyCap !== undefined) f.config.weeklyCap = Math.max(0, Math.round(Number(p.weeklyCap) || 0));
    if (p.battleDailyLimit !== undefined) f.config.battleDailyLimit = Math.max(0, Math.round(Number(p.battleDailyLimit) || 0));
    if (p.battleXpDailyCap !== undefined) f.config.battleXpDailyCap = Math.max(0, Math.round(Number(p.battleXpDailyCap) || 0));
    if (p.randomEventChance !== undefined) f.config.randomEventChance = Math.max(0, Math.min(1, Number(p.randomEventChance) || 0));   // v5
    if (p.holidayMode !== undefined) f.config.holidayMode = !!p.holidayMode;
    if (p.absenceMode !== undefined) f.config.absenceMode = p.absenceMode === 'strict' ? 'strict' : 'mercy';   // 惩罚需家长显式开启
    if (p.dailyQuestReward !== undefined) f.config.dailyQuestReward = !!p.dailyQuestReward;   // v9: 任务板活跃奖开关（默认开）
    if (p.feedWindow) f.config.feedWindow = { startHour: Math.max(0, Math.min(23, Math.round(Number(p.feedWindow.startHour) || 0))), endHour: Math.max(1, Math.min(24, Math.round(Number(p.feedWindow.endHour) || 24))) };
    if (p.semesterStartDate !== undefined) { f.config.semester.startDate = p.semesterStartDate || null; f.config.semester.autoDone = false; }
    if (p.semesterName !== undefined) f.config.semester.name = String(p.semesterName).slice(0, 30);
    const __fv10 = familyView(f); store.save(); return { code: 200, body: { ok: true, family: __fv10 } };
  },
  async reward(sess, p) {
    const f = store.familyById(sess.familyId);
    if (p.delete) {
      f.rewards = f.rewards.filter(r => r.id !== p.id);
      for (const kid of Object.values(f.children || {})) {
        if (kid.pinnedRewardId === p.id) kid.pinnedRewardId = null;
      }
    } else if (p.id) {
      const r = f.rewards.find(x => x.id === p.id);
      if (r) {
        const nextType = ['cash', 'ticket', 'thing'].includes(p.type) ? p.type : r.type;
        const nextCost = Math.max(1, Math.round(Number(p.cost) || r.cost));
        const rate = Math.max(0.1, Number(f.config && f.config.pointsToYuan) || 1);
        const settleYuan = engine.roundMoney(nextCost * rate);
        let nextCash;
        if (nextType === 'cash') {
          if (p.cashAmount !== undefined) {
            if (p.cashAmount === null || p.cashAmount === '') return { code: 400, body: { error: '请填写有效的实际到手现金' } };
            const val = engine.roundMoney(Number(p.cashAmount));
            if (!(val > 0) || !Number.isFinite(val)) return { code: 400, body: { error: '实际到手现金必须大于 0' } };
            if (val > settleYuan) return { code: 400, body: { error: `实际到手现金不能大于月底等值金额 ¥${settleYuan}` } };
            nextCash = val;
          } else if (typeof r.cashAmount === 'number' && r.cashAmount > 0) {
            nextCash = Math.min(settleYuan, engine.roundMoney(r.cashAmount));
          } else {
            nextCash = settleYuan;
          }
        }
        r.name = String(p.name || r.name).slice(0, 30);
        r.cost = nextCost;
        r.desc = String(p.desc || '').slice(0, 60);
        r.type = nextType;
        if (nextType === 'cash') r.cashAmount = nextCash;
        else delete r.cashAmount;
      }
    } else {
      const nextType = ['cash', 'ticket', 'thing'].includes(p.type) ? p.type : 'ticket';
      const nextCost = Math.max(1, Math.round(Number(p.cost) || 10));
      const rate = Math.max(0.1, Number(f.config && f.config.pointsToYuan) || 1);
      const settleYuan = engine.roundMoney(nextCost * rate);
      const rw = { id: 'r' + Date.now(), name: String(p.name || '新奖励').slice(0, 30), cost: nextCost, type: nextType, desc: String(p.desc || '').slice(0, 60) };
      if (nextType === 'cash') {
        if (p.cashAmount !== undefined) {
          if (p.cashAmount === null || p.cashAmount === '') return { code: 400, body: { error: '请填写有效的实际到手现金' } };
          const val = engine.roundMoney(Number(p.cashAmount));
          if (!(val > 0) || !Number.isFinite(val)) return { code: 400, body: { error: '实际到手现金必须大于 0' } };
          if (val > settleYuan) return { code: 400, body: { error: `实际到手现金不能大于月底等值金额 ¥${settleYuan}` } };
          rw.cashAmount = val;
        } else {
          rw.cashAmount = settleYuan;
        }
      }
      f.rewards.push(rw);
    }
    const __fv11 = familyView(f); store.save(); return { code: 200, body: { ok: true, family: __fv11 } };
  },
  async fulfill(sess, p) {
    const f = store.familyById(sess.familyId);
    for (const c of Object.values(f.children)) {
      const rd = c.redemptions.find(r => r.id === p.redemptionId);
      if (rd) {
        if (rd.status === 'fulfilled') return { code: 400, body: { error: '该奖励已核销' } };
        rd.status = 'fulfilled'; rd.fulfilled = true; rd.fulfilledAt = new Date().toISOString();
        ledger(f, c, 0, `核销奖励：${rd.name}`, 'parent');
        const __fv12 = familyView(f); store.save(); return { code: 200, body: { ok: true, family: __fv12 } };
      }
    }
    return { code: 404, body: { error: '兑换记录不存在' } };
  },
  // 账本撤销（敏感操作，需 PIN）：反向调羁绊/心光，留对冲行
  async ledgerUndo(sess, p) {
    const f = store.familyById(sess.familyId);
    const bad = requirePin(f, p); if (bad) return bad;
    const e = f.ledger.find(l => l.id === p.ledgerId);
    if (!e) return { code: 404, body: { error: '账目不存在' } };
    if (e.reversed) return { code: 400, body: { error: '该账目已撤销过' } };
    if (e.by === 'system') return { code: 400, body: { error: '系统结算账目不可撤销' } };
    if (e.isUndo || String(e.reason || '').startsWith('撤销：')) {
      return { code: 400, body: { error: '撤销对冲记录不可再次撤销' } };
    }
    if (e.noUndo) {
      const msg = String(e.reason || '').includes('共愿')
        ? '共愿投入请通过总览页「解散并退回」处理'
        : String(e.reason || '').includes('投诉')
          ? '投诉账目请通过操作页「投诉记录」的改/退分/删处理'
          : '兑换账目不支持直接撤销（防退分后仍可核销双付），请通过核销或手动调分处理';
      return { code: 400, body: { error: msg } };
    }
    const curMk = engine.monthKey();
    if (!e.ts || isNaN(Date.parse(e.ts)) || engine.monthKey(new Date(e.ts)) !== curMk) return { code: 400, body: { error: '仅可撤销当月账目' } };
    const c = e.childId ? ensureChild(f, e.childId) : null;
    if (!c) return { code: 400, body: { error: '该账目未关联孩子，无法撤销' } };
    engine.ensureMonth(f, c);
    // 防提前结算后撤销结算前账目，导致旧月已结零花钱未扣回却倒扣新周期余额
    const settledCur = Array.isArray(c.monthlyReports) ? c.monthlyReports.find(r => r && r.monthKey === curMk && r.settledAt) : null;
    if (settledCur) {
      const settledTs = Date.parse(settledCur.settledAt);
      const entryTs = Date.parse(e.ts);
      if (!isNaN(settledTs) && !isNaN(entryTs) && entryTs <= settledTs) {
        return { code: 400, body: { error: '该账目已随本月提前结算计入月报，不可再撤销' } };
      }
    }
    // 按实际入账/实扣值原路回退，且撤销退回不走正向倍率加成，防触底或神兽觉醒倍率导致多退
    const rawTarget = typeof e.actualDelta === 'number' ? -e.actualDelta : -e.delta;
    if (rawTarget < 0 && c.pausedAt) return { code: 400, body: { error: '暂停计期间不扣分，无法撤销该账目' } };
    const actUndo = rawTarget !== 0 ? engine.addIntimacy(c, rawTarget, { raw: true }) : 0;
    const xpBefore = c.xp;
    if (e.xp) engine.subXP(c, e.xp);   // 心光可回退；五维成长点不回收（UI 已注明）
    const actXp = c.xp - xpBefore;
    e.reversed = true;
    ledger(f, c, actUndo, `撤销：${e.reason}`, 'parent', actXp, { actualDelta: actUndo, noUndo: true, isUndo: true, undoOf: e.id });
    const __fv13 = familyView(f); store.save(); return { code: 200, body: { ok: true, family: __fv13 } };
  },
  // 解绑设备：吊销该孩子全部登录（换手机/丢手机）
  async unbind(sess, p) {
    const f = store.familyById(sess.familyId);
    const c = ensureChild(f, p.childId);
    if (!c) return { code: 400, body: { error: '孩子不存在' } };
    const n = store.revokeChildSessions(f.id, c.id);
    return { code: 200, body: { ok: true, revoked: n, family: familyView(f) } };
  },
  async pause(sess, p) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, p.childId);
    if (!c) return { code: 400, body: { error: '孩子不存在' } };
    if (p.on) c.pausedAt = Date.now(); else c.pausedAt = null;
    const __fv14 = familyView(f); store.save(); return { code: 200, body: { ok: true, family: __fv14 } };
  },
  // —— v13.6: 愿望目标钉选（孩子端个人偏好）——
  async goalPin(sess, p) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, sess.childId);
    if (!c) return { code: 404, body: { error: '孩子不存在' } };
    const rid = p && p.rewardId ? String(p.rewardId) : null;
    if (rid && !(f.rewards || []).some(r => r.id === rid)) return { code: 404, body: { error: '奖励不存在或已下架' } };
    c.pinnedRewardId = rid;
    const state = childMe(f, c); store.save();
    return { code: 200, body: { ok: true, pinnedRewardId: rid, state } };
  },
  // —— v13.6: 家庭共愿储蓄罐（跨孩子共享状态，服务端权威）——
  async sharedGoalSet(sess, p) {
    const f = store.familyById(sess.familyId);
    const title = String(p.title || '').trim().slice(0, 24);
    const target = Math.round(Number(p.target) || 0);
    const desc = String(p.desc || '').trim().slice(0, 60);
    if (!title) return { code: 400, body: { error: '请填写共愿名称' } };
    if (!Number.isFinite(target) || target < 1 || target > 99999) return { code: 400, body: { error: '目标分值需在 1~99999 之间' } };
    if (f.sharedGoal && f.sharedGoal.status === 'active') {
      const curTotal = (f.sharedGoal.contributions || []).reduce((s, x) => s + (Number(x.amount) || 0), 0);
      if (target < curTotal) return { code: 400, body: { error: `目标分值不能低于已投羁绊（${curTotal} 分），如需下调请先解散并退回` } };
      f.sharedGoal.title = title;
      f.sharedGoal.target = target;
      f.sharedGoal.desc = desc;
      f.sharedGoal.total = curTotal;
    } else {
      f.sharedGoal = { id: store.newId('sg'), title, target, desc, contributions: [], total: 0, status: 'active', createdAt: new Date().toISOString(), achievedAt: null };
      ledger(f, null, 0, `发起家庭共愿「${title}」（目标 ${target} 羁绊）`, 'parent');
    }
    const __fv = familyView(f); store.saveNow();
    return { code: 200, body: { ok: true, family: __fv } };
  },
  async sharedGoalContribute(sess, p) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, sess.childId);
    if (!c) return { code: 404, body: { error: '孩子不存在' } };
    engine.ensureMonth(f, c);
    if (c.pausedAt) return { code: 400, body: { error: '暂停计期间好好休息～' } };
    const sg = f.sharedGoal;
    if (!sg || sg.status !== 'active') return { code: 400, body: { error: '当前没有进行中的家庭共愿' } };
    if (!Array.isArray(sg.contributions)) sg.contributions = [];
    const curTotal = sg.contributions.reduce((s, x) => s + (Number(x.amount) || 0), 0);
    const remaining = Math.max(0, sg.target - curTotal);
    if (remaining <= 0) return { code: 400, body: { error: '共愿已经攒满啦，等家长兑现！' } };
    const reqAmt = Math.floor(Number(p.amount) || 0);
    if (!Number.isFinite(reqAmt) || reqAmt < 1) return { code: 400, body: { error: '请输入正整数羁绊' } };
    if (c.intimacy < 1) return { code: 400, body: { error: '可用羁绊不足' } };
    const actual = Math.min(reqAmt, remaining, c.intimacy);
    if (actual < 1) return { code: 400, body: { error: '可用羁绊不足' } };
    c.intimacy -= actual;   // 直接扣整数，不走正向倍率加成
    sg.contributions.push({ id: store.newId('sc'), childId: c.id, childName: c.name, amount: actual, ts: new Date().toISOString() });
    sg.total = curTotal + actual;
    ledger(f, c, -actual, `投入家庭共愿「${sg.title}」（${actual} 羁绊）`, 'child', 0, { noUndo: true });
    const state = childMe(f, c); store.saveNow();
    return { code: 200, body: { ok: true, contributed: actual, reached: sg.total >= sg.target, state } };
  },
  async sharedGoalAchieve(sess, p) {
    const f = store.familyById(sess.familyId);
    const sg = f.sharedGoal;
    if (!sg || sg.status !== 'active') return { code: 400, body: { error: '当前没有进行中的家庭共愿' } };
    const curTotal = (sg.contributions || []).reduce((s, x) => s + (Number(x.amount) || 0), 0);
    sg.total = curTotal;
    if (curTotal < sg.target && !p.force) return { code: 400, body: { error: `还差 ${sg.target - curTotal} 羁绊（如需提前兑现请确认）` } };
    sg.status = 'achieved';
    sg.achievedAt = new Date().toISOString();
    ledger(f, null, 0, `家庭共愿达成：「${sg.title}」（累计 ${curTotal}/${sg.target} 羁绊）`, 'parent');
    const __fv = familyView(f); store.saveNow();
    return { code: 200, body: { ok: true, family: __fv } };
  },
  async sharedGoalClear(sess, p) {
    const f = store.familyById(sess.familyId);
    const sg = f.sharedGoal;
    if (!sg) return { code: 400, body: { error: '当前没有家庭共愿' } };
    const contribs = Array.isArray(sg.contributions) ? sg.contributions : [];
    const curTotal = contribs.reduce((s, x) => s + (Number(x.amount) || 0), 0);
    if (sg.status === 'active' && curTotal > 0) {
      const bad = requirePin(f, p); if (bad) return bad;   // 退分敏感操作需 PIN
      const byChild = new Map();
      for (const x of contribs) {
        if (!x.childId) continue;
        byChild.set(x.childId, (byChild.get(x.childId) || 0) + (Number(x.amount) || 0));
      }
      let refunded = 0;
      for (const [cid, amt] of byChild.entries()) {
        const kid = f.children && f.children[cid];
        if (!kid || amt <= 0) continue;
        engine.ensureMonth(f, kid);   // 先统一跨月结算口径，防兄弟姐妹退分落入不同月份
        kid.intimacy = Math.max(0, kid.intimacy + amt);   // 原路退回整数，不走倍率
        ledger(f, kid, amt, `解散家庭共愿「${sg.title}」，退回已投羁绊`, 'parent', 0, { actualDelta: amt, noUndo: true });
        refunded += amt;
      }
      ledger(f, null, 0, `解散家庭共愿「${sg.title}」（已退回 ${refunded} 羁绊）`, 'parent');
    } else if (sg.status === 'active') {
      ledger(f, null, 0, `取消家庭共愿「${sg.title}」`, 'parent');
    }
    f.sharedGoal = null;
    const __fv = familyView(f); store.saveNow();
    return { code: 200, body: { ok: true, family: __fv } };
  },
  async settleMonth(sess, p) {
    const f = store.familyById(sess.familyId);
    const bad = requirePin(f, p); if (bad) return bad;
    const curMk = engine.monthKey();
    let settledCount = 0;
    for (const c of Object.values(f.children)) {
      if (c.pausedAt) continue;
      // 先补结尚未翻月的上月，防直接清空 monthKey 抹掉上月月报与无投诉奖
      engine.ensureMonth(f, c);
      if (Array.isArray(c.monthlyReports) && c.monthlyReports.some(r => r && r.monthKey === curMk)) continue;
      c.monthKey = null;
      engine.ensureMonth(f, c);
      settledCount++;
    }
    if (!settledCount) return { code: 400, body: { error: '本月已完成过结算，或孩子均处于暂停计状态' } };
    const __fv15 = familyView(f); store.save(); return { code: 200, body: { ok: true, family: __fv15 } };
  },
  async settleSemester(sess, p) {
    const f = store.familyById(sess.familyId);
    const bad = requirePin(f, p); if (bad) return bad;
    const entries = engine.settleSemester(f);
    const __fv16 = familyView(f); store.save(); return { code: 200, body: { ok: true, entries: entries.length, family: __fv16 } };
  },
  async report(sess) {
    const f = store.familyById(sess.familyId);
    let dirty = false;
    for (const c of Object.values(f.children)) {
      const prevMk = c.monthKey;
      engine.ensureMonth(f, c);
      if (c.monthKey !== prevMk) dirty = true;
    }
    if (dirty) store.save();
    const mk = engine.monthKey();
    const lines = [`【${f.name}·月报 ${mk}】`];
    for (const c of Object.values(f.children)) {
      const items = f.ledger.filter(l => l.childId === c.id && l.ts && !isNaN(Date.parse(l.ts)) && engine.monthKey(new Date(l.ts)) === mk);
      const undoByOrig = new Map();
      for (const l of items) if (l.undoOf) undoByOrig.set(l.undoOf, l);
      let earned = 0, spent = 0;
      for (const l of items) {
        if (l.undoOf) continue;
        if (!l.undoOf && (l.isUndo || String(l.reason || '').startsWith('撤销：'))) continue;
        const eff = typeof l.actualDelta === 'number' ? l.actualDelta : (l.delta || 0);
        let net = eff;
        if (l.reversed) {
          const pair = undoByOrig.get(l.id);
          if (!pair) continue;
          const pairEff = typeof pair.actualDelta === 'number' ? pair.actualDelta : (pair.delta || 0);
          net = eff + pairEff;
          if (net === 0) continue;
        }
        if (net > 0) earned += net;
        else if (net < 0) spent += net;
      }
      const complain = engine.activeComplaints(c, mk).length;
      lines.push(`\n${c.name}（${c.grade || '—'}）：`);
      lines.push(`· 当前羁绊 ${c.intimacy}（本月 +${earned} ${spent}）`);
      lines.push(`· 灵伴：${c.pet ? (speciesById(c.pet.speciesId)?.name || '?') + ' Lv' + c.level + '（' + engine.stageOf(c.level).name + '）' : '未选'}`);
      lines.push(`· 连续投喂 ${c.feedStreak} 天${complain ? `，本月投诉 ${complain} 次` : '，本月无投诉'}`);
      const av = engine.allowanceView(f, c);
      const curLine = av.current ? `本月零花钱 ${av.current.allowanceYuan} 元（${av.current.monthKey} 结算：基础 ${av.current.baseAllowance} + (结余 ${av.current.endIntimacy} + 无投诉 ${av.current.noComplaintBonus})×${av.current.pointsToYuan}）` : '本月零花钱待下月首次结算';
      const nextLine = `下月预计 ${av.next.allowanceYuan} 元（基础 ${av.next.baseAllowance} + (羁绊 ${av.next.intimacy} + ${av.next.complained ? '有投诉无加成' : '无投诉 ' + av.next.noComplaintBonus})×${av.next.pointsToYuan}）`;
      lines.push(`· 图鉴收藏 ${c.pokedex.length} 只；${curLine}；${nextLine}`);
    }
    lines.push(`\n生成时间：${new Date().toLocaleString('zh-CN')}`);
    return { code: 200, body: { ok: true, text: lines.join('\n') } };
  },
  // v7: 历史月报（跨月自动结算生成的存档；孩子端查自己，家长端查全部或指定孩子）
  async monthlyReports(sess, p) {
    const f = store.familyById(sess.familyId);
    let kids;
    if (sess.role === 'child') {
      kids = [ensureChild(f, sess.childId)].filter(Boolean);
    } else {
      for (const c of Object.values(f.children)) engine.ensureMonth(f, c);   // 家长查看时先补跨月结算
      kids = p.childId ? [f.children[p.childId]].filter(Boolean) : Object.values(f.children);
    }
    const out = kids.map(c => {
      const av = engine.allowanceView(f, c);
      return {
        childId: c.id, childName: c.name,
        currentIntimacy: c.intimacy, currentMonth: engine.monthKey(),
        allowanceSummary: av,
        reports: (c.monthlyReports || []).slice(0, 12).map(rp => {
          const repBase = typeof rp.baseAllowance === 'number' ? engine.roundMoney(Math.max(0, rp.baseAllowance)) : av.next.baseAllowance;
          const repRate = (typeof rp.pointsToYuan === 'number' && rp.pointsToYuan > 0) ? rp.pointsToYuan : av.next.pointsToYuan;
          const repFinal = typeof rp.finalIntimacy === 'number' ? rp.finalIntimacy : ((Number(rp.endIntimacy) || 0) + (Number(rp.noComplaintBonus) || 0));
          const repYuan = typeof rp.allowanceYuan === 'number' ? engine.roundMoney(rp.allowanceYuan) : engine.roundMoney(repBase + repFinal * repRate);
          return { ...rp, baseAllowance: repBase, pointsToYuan: repRate, finalIntimacy: repFinal, allowanceYuan: repYuan };
        })
      };
    });
    return { code: 200, body: { ok: true, children: out } };
  },
  async milestoneApprove(sess, p) {
    const f = store.familyById(sess.familyId); const c = ensureChild(f, p.childId);
    if (!c) return { code: 400, body: { error: '孩子不存在' } };
    const app = c.milestone.applications.find(a => a.status === 'pending');
    if (!app) return { code: 400, body: { error: '没有待审申请' } };
    if (p.decision === 'approve') { app.status = 'approved'; app.decidedAt = new Date().toISOString(); c.milestone.used = true; ledger(f, c, 0, '学期大奖申请通过', 'parent'); }
    else { app.status = 'rejected'; app.reason = String(p.reason || '').slice(0, 100); }
    const __fv17 = familyView(f); store.save(); return { code: 200, body: { ok: true, family: __fv17 } };
  }
};

function familyView(f) {
  engine.ensureSemester(f);
  return {
    id: f.id, name: f.name, username: f.parent.username, pinChanged: f.parent.pinChanged,
    securityQ: f.parent.securityQ || '',
    config: f.config, rules: f.rules, customRules: f.customRules || [], rewards: f.rewards,
    sharedGoal: sharedGoalView(f),
    ledger: f.ledger.slice(0, 150),
    children: Object.values(f.children).map(c => ({
      ...childMe(f, c), pending: c.pending, redemptions: c.redemptions.slice(0, 50),
      rules: c.rules || f.rules, customRules: c.customRules || [],
      devices: store.childDeviceCount(f.id, c.id)
    }))
  };
}

// —— 路由表 & 鉴权 ————————————————————————————
const PUBLIC = { '/api/register': 'register', '/api/login': 'login', '/api/bind': 'bind', '/api/species': null, '/api/forgot/question': 'forgotQuestion', '/api/forgot/reset': 'forgotReset' };
const CHILD = { '/api/me': 'me', '/api/feed': 'feed', '/api/submit': 'submit', '/api/redeem': 'redeem', '/api/redeem/request': 'redeemRequest', '/api/goal/pin': 'goalPin', '/api/shared-goal/contribute': 'sharedGoalContribute', '/api/pet/select': 'selectPet', '/api/pet/nickname': 'nickname', '/api/pet/allocate': 'allocate', '/api/pet/revive': 'petRevive', '/api/battle/start': 'battleStart', '/api/battle/move': 'battleMove', '/api/battle/state': 'battleState', '/api/battle/finish': 'battleFinish', '/api/battle/loadout': 'battleLoadout', '/api/battle/invite': 'battleInvite', '/api/battle/invite/accept': 'battleInviteAccept', '/api/battle/invite/decline': 'battleInviteDecline', '/api/friend/code': 'friendCode', '/api/friend/add': 'friendAdd', '/api/friend/del': 'friendDel', '/api/milestone/apply': 'milestoneApply', '/api/sync/full': 'syncFull', '/api/onboarding/start': 'onboardingStart', '/api/onboarding/complete': 'onboardingComplete', '/api/onboarding/dismiss': 'onboardingDismiss', '/api/return-nudge/ack': 'returnNudgeAck', '/api/monthly': 'monthlyReports', '/api/adventure/state': 'adventureState', '/api/adventure/explore': 'adventureExplore', '/api/adventure/advance': 'adventureAdvance' };
const PARENT = { '/api/family': 'family', '/api/sync/full': 'syncFull', '/api/pin/verify': 'pinVerify', '/api/pin/change': 'pinChange', '/api/security': 'securitySet', '/api/child': 'addChild', '/api/child/edit': 'childEdit', '/api/child/delete': 'childDelete', '/api/child/bindcode': 'bindcode', '/api/child/unbind': 'unbind', '/api/approve': 'approve', '/api/manual': 'manual', '/api/complaint': 'complaint', '/api/complaint/edit': 'complaintEdit', '/api/complaint/cancel': 'complaintCancel', '/api/complaint/delete': 'complaintDelete', '/api/ledger/undo': 'ledgerUndo', '/api/rules': 'rules', '/api/config': 'config', '/api/reward': 'reward', '/api/fulfill': 'fulfill', '/api/pause': 'pause', '/api/shared-goal/set': 'sharedGoalSet', '/api/shared-goal/achieve': 'sharedGoalAchieve', '/api/shared-goal/clear': 'sharedGoalClear', '/api/settle/month': 'settleMonth', '/api/settle/semester': 'settleSemester', '/api/report': 'report', '/api/milestone/approve': 'milestoneApprove', '/api/monthly': 'monthlyReports' };

// —— v10 管理后台：账号增删改查 + 备份管理（ADMIN_KEY 鉴权）————————————————
const ADMIN_KEY = process.env.ADMIN_KEY || '';
function adminSummary(f) {
  const kids = Object.values(f.children || {});
  const ledger = f.ledger || [];
  const lastLedger = ledger.length ? ledger[ledger.length - 1] : null;
  return {
    id: f.id, username: f.parent.username, familyName: f.name, createdAt: f.createdAt,
    childCount: kids.length, children: kids.map(k => ({ id: k.id, name: k.name, grade: k.grade })),
    lastActive: lastLedger ? (lastLedger.ts || lastLedger.at || null) : null,
    ledgerCount: ledger.length, hasSecurityQ: !!(f.parent.securityQ || f.parent.securityAH)
  };
}
async function adminRoutes(req, res, pathname, url) {
  const p = req.method === 'GET' ? Object.fromEntries(url.searchParams) : await readBody(req);
  if (!ADMIN_KEY || String(p.key || '') !== ADMIN_KEY) return json(res, 403, { error: '管理密钥错误或未配置 ADMIN_KEY' });
  try {
    if (pathname === '/api/admin/list') {
      const fams = store.allFamilies().map(adminSummary).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      return json(res, 200, { ok: true, total: fams.length, families: fams });
    }
    if (pathname === '/api/admin/family') {
      const f = store.familyById(String(p.familyId || ''));
      if (!f) return json(res, 404, { error: '家庭不存在' });
      const detail = { ...adminSummary(f), config: f.config, ledgerTail: (f.ledger || []).slice(-20),
        children: Object.values(f.children || {}).map(k => ({ id: k.id, name: k.name, grade: k.grade, level: k.level, intimacy: k.intimacy, xp: k.xp, points: k.points, feedStreak: k.feedStreak, speciesId: k.speciesId, pokedex: (k.pokedex || []).length, pokedexKills: Object.keys(k.pokedexKills || {}).length, pokedexSeen: Object.keys(k.pokedexSeen || {}).length })) };
      return json(res, 200, { ok: true, family: detail });
    }
    if (pathname === '/api/admin/setpassword') {
      const out = store.resetPassword(String(p.familyId || ''), String(p.newPassword || ''));
      return json(res, out.error ? 400 : 200, out);
    }
    if (pathname === '/api/admin/setpin') {   // v12.3: 管理员代设家长 PIN（存储与 pinChange 同构：scrypt 哈希 + pinChanged）
      const f = store.familyById(String(p.familyId || ''));
      if (!f) return json(res, 404, { error: '家庭不存在' });
      const pin = String(p.pin || '');
      if (!/^\d{4,8}$/.test(pin)) return json(res, 400, { error: 'PIN 需 4-8 位数字' });
      store.manualBackup();   // 改前强制留底
      const { salt, hash } = store.hashPassword(pin);
      f.parent.pinSalt = salt; f.parent.pinHash = hash; f.parent.pinChanged = true;
      store.save();
      return json(res, 200, { ok: true, familyId: f.id, username: f.parent.username, pinChanged: true });
    }
    if (pathname === '/api/admin/rename') {
      const out = store.renameFamily(String(p.familyId || ''), p.username, p.familyName);
      return json(res, out.error ? 400 : 200, out.error ? out : { ok: true });
    }
    if (pathname === '/api/admin/delete') {
      const f = store.familyById(String(p.familyId || ''));
      if (!f) return json(res, 404, { error: '家庭不存在' });
      if (String(p.confirm || '') !== f.parent.username) return json(res, 400, { error: `二次确认失败：需输入该家庭账号名「${f.parent.username}」` });
      store.manualBackup();   // 删前强制留一份全量快照
      const out = store.deleteFamily(String(p.familyId));
      return json(res, 200, out);
    }
    if (pathname === '/api/admin/backup') {
      const out = store.manualBackup();
      return json(res, out.error ? 500 : 200, out);
    }
    if (pathname === '/api/admin/backups') {
      return json(res, 200, { ok: true, backups: store.backupFiles() });
    }
    if (pathname === '/api/admin/backup/download') {
      const name = path.basename(String(p.file || ''));
      if (!/^habitpet.*\.json$/.test(name)) return json(res, 400, { error: '文件名不合法' });
      const full = path.join(store.DATA_DIR, 'backups', name);
      if (!fs.existsSync(full)) return json(res, 404, { error: '备份不存在' });
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}"` });
      return fs.createReadStream(full).pipe(res);
    }
    // —— v11 灵汐云同步 / 一键迁移 ————————————————————————————
    if (pathname === '/api/admin/lingxi/status') {
      const snap = lingxiSync.readLatest();
      const creds = lingxiSync.loadCreds();
      return json(res, 200, {
        ok: true,
        config: { url: (creds && creds.url) || lingxiSync.LINGXI_URL, urlSource: (creds && creds.url) ? 'credentials' : 'env-default', userSet: !!(creds && creds.user), passSet: !!(creds && creds.pass), credsUser: creds ? creds.user : null },
        state: lingxiSync.readState(),
        snapshots: lingxiSync.listSnapshots(),
        latest: snap ? { pulledAt: snap.pulledAt, familyName: snap.family.name, username: (snap.family.parent || {}).username, children: Object.values(snap.family.children || {}).map(c => ({ name: c.name, grade: c.grade, level: c.level, intimacy: c.intimacy, points: c.points, ledgerLen: (snap.family.ledger || []).length, pokedex: (c.pokedex || []).length })), photos: Object.keys(snap.photos || {}).length } : null
      });
    }
    if (pathname === '/api/admin/lingxi/config') {
      if (!p.user || !p.pass) return json(res, 400, { error: 'user/pass 必填' });
      return json(res, 200, lingxiSync.saveCreds(p.user, p.pass, p.url));   // v12: url 可选（源云地址覆盖）
    }
    if (pathname === '/api/admin/lingxi/pull') {
      const snap = await lingxiSync.pullSnapshot();
      return json(res, 200, { ok: true, pulledAt: snap.pulledAt, familyName: snap.family.name, children: Object.keys(snap.family.children || {}), ledgerLen: (snap.family.ledger || []).length, photos: Object.keys(snap.photos || {}).length });
    }
    if (pathname === '/api/admin/lingxi/apply') {
      let snap = lingxiSync.readLatest();
      if (p.fresh || !snap) snap = await lingxiSync.pullSnapshot();   // 可选先拉最新
      if (!snap) return json(res, 400, { error: '还没有灵汐云快照，先调 /api/admin/lingxi/pull' });
      let target = store.familyById(String(p.familyId || ''));
      if (!target && p.username) {
        target = store.allFamilies().find(f => f.parent.username.toLowerCase() === String(p.username).toLowerCase()) || null;
      }
      if (!target && p.create) {
        const r = store.createFamily(p.username, p.password, p.familyName || '柚子柠檬部落', p.securityQ || 'q', p.securityA || 'a');
        if (r.error) return json(res, 400, r);
        target = r.family;
      }
      if (!target) return json(res, 404, { error: '目标家庭不存在（传 familyId / username，或 create:true+username+password 新建）' });
      store.manualBackup();   // 迁移前强制留底
      const summary = lingxiSync.applyMigration(store, target, snap, { syncSettings: !!p.syncSettings });   // v12.3: syncSettings 显式采用灵汐侧设置
      store.save();
      return json(res, 200, { ok: true, target: { familyId: target.id, username: target.parent.username, familyName: target.name }, summary });
    }
    return json(res, 404, { error: 'not found' });
  } catch (e) {
    console.error('[admin]', e.message);
    return json(res, 500, { error: '服务器内部错误: ' + String(e.message || e).slice(0, 300) });
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const pathname = url.pathname;
  try {
    if (req.method === 'GET' && pathname === '/api/species') {
      return json(res, 200, { ok: true, species: SPECIES.map(s => ({ ...s, elementName: ELEMENT_NAMES[s.element] })), chart: CHART, elementNames: ELEMENT_NAMES });
    }
    if (req.method === 'GET' && pathname === '/api/appversion') {   // v7: 无鉴权，APK 启动时检查更新用
      return json(res, 200, { ok: true, ...APP_VERSION });
    }
    // —— v10.1 本地数据救援通道（无鉴权接收，仅存档不并入主库；防滥用：限大小+限频）——
    if (req.method === 'POST' && pathname === '/api/recover') {
      const p2 = await readBody(req, 6 * 1024 * 1024);
      if (!p2 || typeof p2.payload !== 'string' || p2.payload.length < 10) return json(res, 400, { error: 'payload 缺失' });
      const rdir = path.join(store.DATA_DIR, 'recovery');
      fs.mkdirSync(rdir, { recursive: true });
      const rid = store.newId() + '-' + Date.now();
      fs.writeFileSync(path.join(rdir, rid + '.json'), JSON.stringify({ receivedAt: new Date().toISOString(), ua: String(req.headers['user-agent'] || ''), payload: p2.payload }, null, 1));
      console.log('[recover] 收到救援包', rid, p2.payload.length, '字节');
      return json(res, 200, { ok: true, recoveryId: rid });
    }
    // —— v10 管理后台 API（ADMIN_KEY 鉴权；未配置密钥一律 403）————————————————
    if (pathname.startsWith('/api/admin/')) return adminRoutes(req, res, pathname, url);
    if (req.method === 'GET' && pathname === '/api/photo') {
      const sess = auth(req);
      if (!sess || sess.role !== 'parent') return json(res, 401, { error: 'unauthorized' });
      const id = String(url.searchParams.get('id') || '').replace(/[^a-z0-9]/gi, '');
      const family = store.familyById(sess.familyId);
      const ownsEvidence = family && (
        (family.evidenceIds || []).includes(id) ||
        Object.values(family.children || {}).some(child =>
          (child.pending || []).some(event => event.id === id && event.hasPhoto)
        )
      );
      if (!ownsEvidence) return json(res, 404, { error: 'not found' });
      const file = path.join(PHOTO_DIR, id + '.img');
      if (!id || !fs.existsSync(file)) return json(res, 404, { error: 'not found' });
      const raw = fs.readFileSync(file, 'utf8');
      const m = raw.match(/^data:(image\/[a-z+]+);base64,(.+)$/);
      if (!m) return json(res, 404, { error: 'not found' });
      const buf = Buffer.from(m[2], 'base64');
      res.writeHead(200, { 'Content-Type': m[1], 'Cache-Control': 'private, max-age=86400' });
      return res.end(buf);
    }
    if (pathname.startsWith('/api/')) {
      if (req.method !== 'POST') return json(res, 405, { error: 'method' });
      let p; try { p = await readBody(req); } catch (e) { return json(res, 413, { error: '请求体过大（照片请压缩后上传）' }); }
      const sess = authFlex(req, p, url);
      let role = PUBLIC[pathname] !== undefined ? 'public' : CHILD[pathname] !== undefined ? 'child' : PARENT[pathname] !== undefined ? 'parent' : null;
      if (pathname === '/api/sync/full' && sess) role = sess.role;   // 双端共享：按会话角色分派
      if (pathname === '/api/monthly' && sess) role = sess.role;     // v7 月报双端共享：按会话角色分派
      if (!role) return json(res, 404, { error: 'not found' });
      if (role === 'child' && (!sess || sess.role !== 'child')) return json(res, 401, { error: 'unauthorized' });
      if (role === 'parent' && (!sess || sess.role !== 'parent')) return json(res, 401, { error: 'unauthorized' });
      const fnName = role === 'public' ? PUBLIC[pathname] : role === 'child' ? CHILD[pathname] : PARENT[pathname];
      if (!fnName) return json(res, 404, { error: 'not found' });
      const out = await routes[fnName](sess, p || {});
      return json(res, out.code, out.body);
    }
    // 静态文件
    let file = pathname === '/' ? '/index.html' : pathname;
    file = path.normalize(file).replace(/^([/\\])/, '');
    const full = path.join(PUBLIC_DIR, file);
    if (!full.startsWith(PUBLIC_DIR)) return json(res, 403, { error: 'forbidden' });
    if (!fs.existsSync(full)) return json(res, 404, { error: 'not found' });
    const stat = fs.statSync(full);
    if (!stat.isFile()) return json(res, 404, { error: 'not found' });
    const ext = path.extname(full).toLowerCase();
    const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json' }[ext] || 'application/octet-stream';
    // no-cache：每次都向服务器校验新旧（配合 304 不浪费流量），杜绝改版后浏览器还跑旧 JS
    const ims = req.headers['if-modified-since'];
    if (ims && Math.floor(new Date(ims).getTime() / 1000) === Math.floor(stat.mtimeMs / 1000)) {
      res.writeHead(304, { 'Cache-Control': 'no-cache' });
      return res.end();
    }
    res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-cache', 'Last-Modified': stat.mtime.toUTCString() });
    fs.createReadStream(full).pipe(res);
  } catch (e) {
    console.error('[server]', e);
    json(res, 500, { error: '服务器开小差了：' + e.message });
  }
});

// 60 秒定时器：落盘 + 过期清理（绑定码/战斗/邀请/会话）+ 饿死检查（3 天没投喂 -10 / 5 天昏迷）
// 测试模式（HABITPET_NO_TIMER=1，测试启动器注入）下不启动：worker 子进程与主服务共享数据文件，
// 定时器的整库 saveNow 会互相覆盖，且两进程并发写 DB_TMP 在 Windows 上会 EPERM 崩进程。
if (!process.env.HABITPET_NO_TIMER) setInterval(() => {
  store.saveNow();
  store.pruneBinds(); store.pruneBattles(); store.pruneInvites(); store.pruneSessions();
  let hungerEvents = 0;
  for (const f of Object.values(store.dbGet().families)) {
    for (const c of Object.values(f.children)) {
      const ev = engine.hungerCheck(f, c);
      if (ev) hungerEvents++;
    }
  }
  if (hungerEvents) { store.save(); console.log(`[hunger] 触发 ${hungerEvents} 次饥饿事件`); }
}, 60 * 1000).unref();
process.on('SIGINT', () => { store.saveNow(); console.log('已保存退出'); process.exit(0); });
// v12.1: 未捕获异常兜底——记日志不退出（定时器/写盘异常曾致 30s 崩溃循环）
process.on('uncaughtException', (e) => { console.error('[uncaught]', (e && e.stack) || e); });
process.on('unhandledRejection', (e) => { console.error('[unhandledRejection]', (e && (e.stack || e.message)) || e); });

server.listen(PORT, () => console.log(`habitpet 正式版已启动: http://localhost:${PORT}`));

// —— v11 灵汐云每日同步：每 6 小时唤起一次，dailyPull 内部按日期去重（一天最多拉一次）———
// v12.1: Promise.resolve 包装——同步 throw 也进 rejection 链，绝不让定时器杀死进程
setInterval(() => { Promise.resolve().then(() => lingxiSync.dailyPull()).then(r => { if (r && !r.skipped) console.log('[lingxi-sync] 每日同步完成', JSON.stringify(r)); }).catch(e => console.error('[lingxi-sync]', e.message)); }, 6 * 3600 * 1000).unref();
setTimeout(() => { Promise.resolve().then(() => lingxiSync.dailyPull()).then(r => { if (r && !r.skipped) console.log('[lingxi-sync] 启动同步完成', JSON.stringify(r)); }).catch(e => console.error('[lingxi-sync]', e.message)); }, 30 * 1000).unref();
