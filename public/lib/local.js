// local.js — 本地优先运行时（v10）
// 孩子端单人操作（投喂/灵伴管理/兑换/单机对战）在本地引擎即时执行、零延迟；
// 操作写入 oplog 异步重放云端，云端保持权威副本；对战结束走 /api/battle/finish 云端结算（服务端重算经验防刷）。
// 跨用户操作（打卡审批/核销申请/里程碑/好友/跨家庭对战）与家长端全部直连云端。
(function () {
  'use strict';
  // APK 不能绑定临时 WorkBuddy 地址。发布构建会把正式 HTTPS 地址写入 runtime-config.js；
  // 浏览器/PWA 继续走同源 API。空地址意味着该 APK 尚未完成发布配置。
  var configuredApiBase = (typeof window.HABITPET_API_BASE === 'string' ? window.HABITPET_API_BASE : '').replace(/\/+$/, '');
  var CloudURL = (location.protocol === 'file:') ? configuredApiBase : '';
  // v12.5：发布链接改为分享码访问，网关对不带 sharecode 的请求直接 403。
  // 壳内（file://）用 runtime-config 里写死的码；浏览器从地址栏的 ?sharecode= 取。
  function shareCode() {
    if (typeof window.HABITPET_SHARE_CODE === 'string' && window.HABITPET_SHARE_CODE) return window.HABITPET_SHARE_CODE;
    try { return new URLSearchParams(location.search).get('sharecode') || ''; } catch (e) { return ''; }
  }
  function withCode(url) {
    var code = shareCode();
    if (!code) return url;
    return url + (url.indexOf('?') >= 0 ? '&' : '?') + 'sharecode=' + encodeURIComponent(code);
  }
  var S = {
    family: null,      // /api/sync/full 拉回的脱敏 raw family（本地权威工作副本）
    friends: [],       // childMe.friends 云端缓存
    invites: [],       // childMe.invites 云端缓存
    childStates: {},   // [childId] 云端 childMe 的 onboarding/returnNudge 视图缓存（离线展示用）
    lastState: null,   // 最近一次云端完整 childMe 视图（无 family 快照时的离线兜底）
    token: '', role: '', currentChildId: '',
    oplog: [],         // [{path, body, ts}]
    pendingFinishes: [], // [{battleId, mode, oppLevel, win, ts}]
    flushing: false, pulling: false
  };

  var SP = window.SpeciesMod, EN = window.EngineMod, BT = window.BattleMod, DB = window.LSDB;
  var ELEMENT_NAMES = SP.ELEMENT_NAMES;
  function speciesById(id) { return SP.speciesById(id); }
  function skillById(id) { return SP.skillById(id); }

  // LocalStore.familyById：对战结算奖励（grantBattleRewards）需要家庭快照
  window.LocalStore.familyById = function () { return S.family; };

  // —— 持久化 ——
  function persist() {
    DB.kvSet('state', { family: S.family, oplog: S.oplog, pendingFinishes: S.pendingFinishes, token: S.token, role: S.role, childId: S.currentChildId, childStates: S.childStates, lastState: S.lastState }).catch(function () {});
  }
  function persistFamily() { persist(); }

  // —— 视图复刻（与 server.js childMe/petView 逐字段对齐）——
  function petView(child) {
    if (!child.pet) return null;
    var sp = speciesById(child.pet.speciesId);
    if (!sp) return null;
    var st = EN.stageOf(child.level);
    var skills = sp.skills.map(skillById).map(function (s) { return Object.assign({}, s, { elementName: ELEMENT_NAMES[s.element] || s.element, unlocked: child.level >= s.unlockLv }); });
    return {
      speciesId: sp.id, speciesName: sp.name, nickname: child.pet.nickname || sp.name,
      emoji: st.key === 'orb' ? '⚪' : sp.emoji, element: sp.element, elementName: ELEMENT_NAMES[sp.element],
      stats: child.pet.stats, freePoints: child.pet.freePoints || 0,
      skills: skills, stage: st.name, stageKey: st.key,
      xp: child.xp, xpNext: EN.xpForLevel(child.level + 1), xpCur: EN.xpForLevel(child.level), level: child.level,
      tier: sp.tier || null, fainted: !!child.fainted
    };
  }
  // P1 修正：server.js dayDiff 的本地复刻（两个 YYYY-MM-DD 的自然日差，b - a）
  function obDayDiff(a, b) {
    var pa = a.split('-').map(Number), pb = b.split('-').map(Number);
    return Math.round((new Date(pb[0], pb[1] - 1, pb[2]) - new Date(pa[0], pa[1] - 1, pa[2])) / 86400000);
  }
  // P1 修正：server.js onboardingView 的本地复刻（无云端缓存视图时由 raw family 现算，离线不丢计划卡）。
  // 与服务端的差异：惰性滚转只做视图级镜像（active 且已过第 7 自然日 → 按 expired 展示），
  // 不改 raw 数据、不归档 history——滚转落库永远由云端权威完成，pull 对齐后自动一致。
  function onboardingLocalView(child) {
    var ob = child.onboarding;
    if (!ob || typeof ob !== 'object') ob = {};
    var today = EN.dateKey();
    var status = ob.status || 'not_started';
    var finishedOn = ob.finishedOn || null;
    if (status === 'active' && ob.startedOn && obDayDiff(ob.startedOn, today) > 6) {
      status = 'expired'; finishedOn = finishedOn || today;
    }
    var active = status === 'active' && !!ob.startedOn;
    var off = active ? obDayDiff(ob.startedOn, today) : -1;
    var todayComplete = active && (ob.completedOn || []).indexOf(today) >= 0;
    var history = Array.isArray(ob.history) ? ob.history : [];
    return {
      status: status, planId: ob.planId || null, startedOn: ob.startedOn || null, finishedOn: finishedOn,
      dayIndex: active ? Math.min(7, Math.max(1, off + 1)) : null,
      completedOn: (ob.completedOn || []).slice(),
      todayComplete: todayComplete,
      canCompleteToday: active && off >= 0 && off <= 6 && !todayComplete,
      canStart: ['not_started', 'expired', 'completed'].indexOf(status) >= 0,
      showStartPrompt: status === 'not_started' && ob.lastDismissedOn !== today,
      canRestart: status === 'expired' || status === 'completed',
      historySummary: history.slice(-3).map(function (h) {
        return { planId: h.planId, startedOn: h.startedOn, completedCount: (h.completedOn || []).length, status: h.status, finishedOn: h.finishedOn || null };
      })
    };
  }
  // 星图冒险的离线投影：云端 lastState 优先，已有 family 快照时也不让星图卡消失。
  var ADVENTURE_ROUTE = [
    { day: 1, id: 'starlight-gate', icon: '✦', name: '星海关口', region: '星海边境', desc: '第一盏灵灯熄灭了。把今天的心光送上星图，听见远方灵伴的回声。', intro: '星海守门人说，七盏灵灯正在逐一变暗。每一次真正做到的小事，都能让它亮一点。', clue: '灵灯并不要求完美，它只会回应真实的行动。', choices: [{ id: 'record-promise', label: '先记下今天的愿望', desc: '把微光收进星历。' }, { id: 'follow-spark', label: '顺着微光立刻出发', desc: '追上正在远去的光点。' }] },
    { day: 2, id: 'ember-trail', icon: '🔥', name: '赤曜荒原', region: '焰光边境', desc: '穿过温热的风沙，寻找一枚还没有熄灭的心光种子。', intro: '荒原信使抱着一枚将熄的心光种子，它可能来不及把灯芯送回去。', clue: '心光会在愿意停下来帮助别人的人身边停留。', choices: [{ id: 'escort-messenger', label: '陪信使一起走', desc: '慢一点，但不让它独自赶路。' }, { id: 'trace-ash', label: '追踪风沙里的浊气', desc: '先找出是谁吹散了灯火。' }] },
    { day: 3, id: 'moon-tide', icon: '🌙', name: '月见潮汐', region: '潮汐边境', desc: '沿着月光下的潮线前进，寻找一段会发光的回忆。', intro: '潮水退去，一段被抹去的星历浮出水面。', clue: '当人们只记得没做到的事，浊气便有了声音。', choices: [{ id: 'keep-shell', label: '留下“再试一步”的贝壳', desc: '把它收进星历。' }, { id: 'return-shell', label: '把贝壳还给潮汐', desc: '让下一个迷路的人也能找到它。' }] },
    { day: 4, id: 'shadow-bridge', icon: '🌉', name: '影桥回廊', region: '暮影峡谷', desc: '穿过会回应脚步的长桥，学会和犹豫相处。', intro: '影桥把每个人没能完成的约定映在桥面。今天还愿意再走一步吗？', clue: '浊气最喜欢把一次中断，说成永远的失败。', choices: [{ id: 'speak-to-shadow', label: '和影子说说话', desc: '承认自己也会有没做到的时候。' }, { id: 'cross-together', label: '牵着灵伴一起过桥', desc: '先一起迈出下一步。' }] },
    { day: 5, id: 'green-rain', icon: '🌿', name: '翠雨林地', region: '森语边境', desc: '在温柔的绿雨里收集一颗愿意发芽的种子。', intro: '最后两盏灵灯需要的不是更大的火，而是有人愿意相信小种子也会发芽。', clue: '被照顾的愿望会慢慢生根，也会学着照亮别人。', choices: [{ id: 'plant-seed', label: '把种子种在这里', desc: '留给后来经过的人。' }, { id: 'carry-seed', label: '带着种子继续走', desc: '让它看看星心圣所的光。' }] },
    { day: 6, id: 'stone-pass', icon: '⛰️', name: '磐石隘口', region: '大地边境', desc: '沿着古老的石阶上行，面对守着最后灯芯的浊灵。', intro: '浊灵守着灯芯问：你们总会停下，为什么还要点灯？', clue: '真正的勇气不是从不跌倒，而是在跌倒后知道下一步往哪里走。', choices: [{ id: 'show-footprints', label: '给浊灵看一路的脚印', desc: '告诉它，你们不是没有停过。' }, { id: 'share-light', label: '分给浊灵一束心光', desc: '让它亲眼看看光会怎样回来。' }] },
    { day: 7, id: 'starheart-sanctum', icon: '💫', name: '星心圣所', region: '灵汐核心', desc: '把七日收集的心光交给圣所，决定最后一束光要照向哪里。', intro: '七盏灵灯终于同时亮起。最后一束心光，要照向哪里？', clue: '灯光会熄灭，但愿意再次伸手的人，永远能找到新的火种。', choices: [{ id: 'ending-courage', label: '照亮最远的星路', desc: '让更多人看见前方。' }, { id: 'ending-kindness', label: '留给迷路的小影兽', desc: '先照亮眼前需要帮助的人。' }, { id: 'ending-return', label: '收进明天的愿望球', desc: '给下一次开始留一束光。' }] }
  ];
  function adventureLocalView(child) {
    // 新壳优先使用与服务端同源的三章模块；下面的旧首章投影仅保留给已缓存旧 index 的过渡页。
    if (window.AdventureMod && typeof window.AdventureMod.adventureView === 'function') return window.AdventureMod.adventureView(child, EN.dateKey());
    var a = child.adventure || {};
    // family 快照有时保存的是 adventureView（story 嵌套），有时是原始 adventure 数据；两种都要能离线继续展示。
    var remoteStory = (a.story && typeof a.story === 'object') ? a.story : {};
    var today = EN.dateKey();
    var visited = Array.isArray(a.visited) ? a.visited.slice(-30) : [];
    var completedDays = Array.isArray(a.completedDays) ? a.completedDays : [];
    var chapterDay = Number.isInteger(a.chapterDay) ? a.chapterDay : 1;
    var chapterCompleted = completedDays.length >= 7 || !!a.chapterCompletedAt;
    var completedToday = a.lastPlayedOn === today;
    var canPlay = !!child.pet && !child.fainted && !child.pausedAt && child.feedDate === today && !completedToday;
    var weekKey = function (date) { var d = new Date(String(date) + 'T00:00:00Z'); var day = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() - day + 1); return d.toISOString().slice(0, 10); };
    var week = weekKey(today), records = Array.isArray(a.discoveries) ? a.discoveries.filter(function (x) { return x && x.playedOn && weekKey(x.playedOn) === week; }) : [];
    var uniqueNodes = {}; records.forEach(function (x) { uniqueNodes[x.nodeId] = true; });
    var weeklyQuest = chapterCompleted ? { weekKey: week, title: '本周回访任务', tasks: [
      { id: 'patrol-3', icon: '🧭', title: '巡游三地', desc: '本周回访 3 个不同地点', target: 3, progress: Math.min(3, Object.keys(uniqueNodes).length) },
      { id: 'echo-1', icon: '📮', title: '回声邮局', desc: '本周收集 1 个奇遇回声', target: 1, progress: Math.min(1, records.filter(function (x) { return x.randomEvent; }).length) },
      { id: 'signature-lamp', icon: '🏮', title: '伙伴灯火', desc: '回到灵伴的签名地点 1 次', target: 1, progress: Math.min(1, records.filter(function (x) { return x.signature; }).length) }
    ] } : null;
    if (weeklyQuest) { weeklyQuest.tasks.forEach(function (t) { t.done = t.progress >= t.target; }); weeklyQuest.completed = weeklyQuest.tasks.filter(function (t) { return t.done; }).length; weeklyQuest.total = weeklyQuest.tasks.length; }
    var nodes = ADVENTURE_ROUTE.map(function (n) {
      var seen = visited.indexOf(n.id) >= 0;
      var status = 'locked';
      if (chapterCompleted && seen) status = 'revisit';
      else if (completedDays.indexOf(n.day) >= 0) status = 'completed';
      else if (!chapterCompleted && n.day === chapterDay) status = 'current';
      return Object.assign({}, n, { nextIds: n.day < 7 ? [ADVENTURE_ROUTE[n.day].id] : [], visited: seen, status: status, available: canPlay && (status === 'current' || status === 'revisit') });
    });
    return {
      chapter: { id: 'first-starlight', title: '第一章·熄灭的七盏灵灯', subtitle: '连续七天，找回七束心光；不必完美，也能重新点亮前路。', totalDays: 7 },
      chapterDay: chapterDay, totalDays: 7, completedDays: completedDays.slice(), chapterCompleted: chapterCompleted,
      chapterCompletedAt: a.chapterCompletedAt || null, completedChapters: Array.isArray(a.chapterCompletions) ? a.chapterCompletions.slice(-5) : [],
      available: canPlay && (chapterCompleted ? visited.length > 0 : true), revisitAvailable: chapterCompleted && visited.length > 0,
      completedToday: completedToday, lastPlayedOn: a.lastPlayedOn || null,
      currentNodeId: a.currentNodeId || null, visited: visited,
      discoveries: Array.isArray(a.discoveries) ? a.discoveries.slice(-10) : [],
      signatureEvents: Array.isArray(a.signatureEvents) ? a.signatureEvents.slice(-10) : [],
      randomEvents: Array.isArray(a.randomEvents) ? a.randomEvents.slice(-10) : [],
      story: {
        choices: Array.isArray(a.storyChoices) ? a.storyChoices.slice(-7) : (Array.isArray(remoteStory.choices) ? remoteStory.choices.slice(-7) : []),
        lorePages: Array.isArray(a.lorePages) ? a.lorePages.slice(-7) : (Array.isArray(remoteStory.lorePages) ? remoteStory.lorePages.slice(-7) : []),
        companionBeats: Array.isArray(a.companionBeats) ? a.companionBeats.slice(-8) : (Array.isArray(remoteStory.companionBeats) ? remoteStory.companionBeats.slice(-8) : []),
        chapterEnding: a.chapterEnding || remoteStory.chapterEnding || null,
        chapterEndings: Array.isArray(a.chapterEndings) ? a.chapterEndings.slice(-12) : (Array.isArray(remoteStory.chapterEndings) ? remoteStory.chapterEndings.slice(-12) : []),
        revisitNotes: Array.isArray(a.revisitNotes) ? a.revisitNotes.slice(-6) : (Array.isArray(remoteStory.revisitNotes) ? remoteStory.revisitNotes.slice(-6) : [])
      },
      weeklyQuest: weeklyQuest, lastResult: a.lastResult || null, nodes: nodes
    };
  }
  function childMe(family, child) {
    var now = new Date();
    EN.ensureSemester(family);
    EN.ensureMonth(family, child, now);
    var pausedDays = child.pausedAt ? Math.floor((Date.now() - child.pausedAt) / 86400000) : 0;
    // v9: 每日任务板 + 兄妹动态（离线镜像，与服务端同源 engine/species）
    EN.ensureDailyQuests(child, now);
    var questLabels = {}; EN.QUEST_POOL.forEach(function (q) { questLabels[q.id] = q; });
    var dq = child.dailyQuests;
    var siblingsAll = Object.values(family.children).filter(function (c) { return c.id !== child.id; });
    var weekAgo = Date.now() - 7 * 86400000;
    var FEED_RE = /升级|进化|觉醒|首杀|无投诉|月度结算|毕业|任务板|图鉴|共愿/;
    var siblingFeed = siblingsAll.length
      ? (family.ledger || []).filter(function (l) {
          return l.childId && l.childId !== child.id && siblingsAll.some(function (s) { return s.id === l.childId; })
            && !l.reversed && (l.delta > 0 || l.xp > 0) && FEED_RE.test(l.reason || '') && (new Date(l.ts).getTime() > weekAgo);
        }).slice(0, 8).map(function (l) {
          return { ts: l.ts, childId: l.childId, childName: l.childName, text: (l.reason || '').replace(/\s*\+.*$/, '') };
        })
      : [];
    return {
      id: child.id, name: child.name, grade: child.grade,
      intimacy: child.intimacy, xp: child.xp, level: child.level,
      pet: petView(child),
      fainted: !!child.fainted, faintedAt: child.faintedAt || null,
      hungerDays: (child.pet && !child.fainted && child.feedDate) ? EN.daysSince(child.feedDate, now) : 0,
      intimacyMult: EN.intimacyMult(child),
      feedStreak: child.feedStreak, fedToday: child.feedDate === EN.dateKey(),
      feedHistory: Array.isArray(child.feedHistory) ? child.feedHistory.slice(-35) : (child.feedDate ? [child.feedDate] : []),
      pinnedRewardId: child.pinnedRewardId || null,
      comebackCount: child.comebackCount || 0,
      lastComebackOn: child.lastComebackOn || null,
      sharedGoal: (function () {
        if (family && ('sharedGoal' in family)) {
          var sg = family.sharedGoal;
          if (!sg || typeof sg !== 'object' || !sg.title || !(sg.target > 0)) return null;
          if (sg._fromView && Array.isArray(sg.byChild)) return sg;
          var contribs = Array.isArray(sg.contributions) ? sg.contributions : [];
          var total = contribs.reduce(function (s, x) { return s + (Number(x.amount) || 0); }, 0);
          var byMap = {};
          contribs.forEach(function (x) {
            var k = x.childId || x.childName;
            if (!byMap[k]) byMap[k] = { childId: x.childId || '', childName: x.childName || '伙伴', amount: 0 };
            byMap[k].amount += Number(x.amount) || 0;
          });
          var byChild = Object.keys(byMap).map(function (k) { return byMap[k]; }).sort(function (a, b) { return b.amount - a.amount; });
          return {
            id: sg.id, title: sg.title, target: sg.target, desc: sg.desc || '',
            total: total, remaining: Math.max(0, sg.target - total),
            status: sg.status === 'achieved' ? 'achieved' : 'active',
            createdAt: sg.createdAt || null, achievedAt: sg.achievedAt || null,
            byChild: byChild, recent: contribs.slice(-6).reverse()
          };
        }
        return (S.lastState && S.lastState.sharedGoal) || null;
      })(),
      prideUsedThisWeek: child.prideWeekKey === EN.weekKey(),
      weekEarned: child.weekEarned || 0, weeklyCap: family.config.weeklyCap,
      battlesToday: child.battleCount && child.battleCount.date === EN.dateKey() ? child.battleCount.count : 0,
      battleDailyLimit: family.config.battleDailyLimit,
      battleXpToday: (child.battleXp && child.battleXp.date === EN.dateKey()) ? (child.battleXp.amount || 0) : 0,
      battleXpCap: EN.battleXpDailyCap(family.config),
      holidayMode: family.config.holidayMode,
      absenceMode: family.config.absenceMode === 'strict' ? 'strict' : 'mercy',
      paused: !!child.pausedAt, pausedDays: pausedDays,
      allowanceBase: family.config.baseAllowance,
      initialIntimacy: family.config.initialIntimacy,
      allowanceLocked: child.allowanceLocked,
      nextAllowance: family.config.baseAllowance + (child.allowanceLocked ? child.allowanceLocked.amount : 0),
      pending: child.pending, redemptions: child.redemptions.slice(0, 20), pokedex: child.pokedex,
      milestone: child.milestone, complaints: child.complaints,
      rules: child.rules || family.rules,
      rewards: family.rewards,
      semester: family.config.semester,
      eligibility: EN.hiddenPetEligibility(child),
      friendCode: localFriendCode(child),
      friends: S.friends, invites: S.invites,
      // P1 修正：本地投影 onboarding/returnNudge——优先云端缓存视图，缺失时由 raw family 现算（离线不丢计划卡）
      onboarding: (function () {
        var cached = S.childStates[child.id];
        if (cached && cached.onboarding) return cached.onboarding;
        return onboardingLocalView(child);
      })(),
      returnNudge: (function () {
        var cached = S.childStates[child.id];
        if (cached && cached.returnNudge) return cached.returnNudge;
        return { show: false, gapDays: 0, gapKey: null };   // 回归提示的展示/确认永远由服务端裁决
      })(),
      adventure: adventureLocalView(child),
      siblings: Object.values(family.children).map(function (c) { return { id: c.id, name: c.name, intimacy: c.intimacy, level: c.level, petEmoji: c.pet ? (speciesById(c.pet.speciesId) || {}).emoji : '⚪' }; }),
      // v9: 任务板 / 赛季 Boss / 出战配置 / 兄妹动态
      dailyQuests: {
        date: dq.date, rewarded: dq.rewarded, reward: EN.QUEST_REWARD,
        quests: dq.quests.map(function (q) { return { id: q.id, done: q.done, label: questLabels[q.id] ? questLabels[q.id].label : q.id, hint: questLabels[q.id] ? questLabels[q.id].hint : '' }; })
      },
      boss: (function () { try { return SP.currentBoss(now); } catch (e) { return null; } })(),
      battleLoadout: Array.isArray(child.battleLoadout) ? child.battleLoadout : null,
      pokedexKills: child.pokedexKills || {},
      pokedexSeen: child.pokedexSeen || {},
      siblingFeed: siblingFeed
    };
  }
  function localFriendCode(child) {
    if (child.friendCode && /^\d{6}$/.test(child.friendCode)) return child.friendCode;
    var code = String(Math.floor(100000 + Math.random() * 900000));
    child.friendCode = code;   // 本地占位，云端 pull 后对齐
    return code;
  }
  function ledger(family, child, delta, reason, by, xp) {
    family.ledger.unshift({
      id: window.LocalStore.newId('l'), ts: new Date().toISOString(),
      childId: child ? child.id : null, childName: child ? child.name : null,
      delta: delta, xp: xp || 0, reason: reason, by: by, reversed: false,
      after: child ? child.intimacy : null   // v7: 变动后羁绊结余（调用处均先改分后记账）
    });
    if (family.ledger.length > 400) family.ledger.length = 400;
  }
  function err(msg) { return { error: msg }; }

  // —— 本地 handler（与 server.js 逻辑一致）——
  var localHandlers = {
    '/api/feed': function (f, c) {
      if (!c.pet) return err('先选一只灵伴吧！');
      if (c.fainted) return err('灵伴在休眠茧里，先唤醒再投喂');
      if (c.pausedAt) return err('暂停计期间休息养病，不扣分不计连击');
      if (!EN.inFeedWindow(f)) return err('投喂时间：' + f.config.feedWindow.startHour + ':00-' + f.config.feedWindow.endHour + ':00');
      var today = EN.dateKey();
      if (c.feedDate === today) return err('今天已经投喂过啦');
      var pts = (c.rules && c.rules.feed !== undefined) ? c.rules.feed : f.rules.feed;
      if (!EN.canEarnWeek(c, f.config.weeklyCap, pts)) return err('本周加分已达上限 ' + f.config.weeklyCap);
      var prevFeedDate = c.feedDate || '';
      var comebackGap = prevFeedDate ? EN.daysSince(prevFeedDate, new Date()) : 0;
      c.feedStreak = (prevFeedDate === EN.yesterdayKey()) ? c.feedStreak + 1 : 1;
      c.feedDate = today;
      if (!Array.isArray(c.feedHistory)) c.feedHistory = [];
      if (c.feedHistory.indexOf(today) < 0) { c.feedHistory.push(today); c.feedHistory.sort(); if (c.feedHistory.length > 60) c.feedHistory = c.feedHistory.slice(-60); }
      var comebackEvent = null;
      if (comebackGap >= 2) {
        c.comebackCount = (c.comebackCount || 0) + 1;
        c.lastComebackOn = today;
        c.lastComebackGap = comebackGap;
        comebackEvent = { gapDays: comebackGap, count: c.comebackCount };
      }
      EN.addIntimacy(c, pts); EN.addXP(c, pts); EN.noteWeekEarn(c, pts);
      ledger(f, c, pts, '每日作业投喂（连续第' + c.feedStreak + '天）', 'auto', pts);
      EN.markDailyQuest(f, c, 'feed');   // v9: 每日任务板（离线同源）
      var bonus = 0;
      if (c.feedStreak > 0 && c.feedStreak % 7 === 0) {
        bonus = (c.rules && c.rules.streak !== undefined) ? c.rules.streak : f.rules.streak;
        EN.addIntimacy(c, bonus); EN.addXP(c, bonus); EN.noteWeekEarn(c, bonus);
        ledger(f, c, bonus, '连续打卡 ' + c.feedStreak + ' 天奖励', 'auto', bonus);
      }
      var feedEvent = EN.rollFeedEvent(f, c);
      return { ok: true, intimacy: c.intimacy, streakBonus: bonus, feedEvent: feedEvent, comebackEvent: comebackEvent, state: childMe(f, c) };
    },
    '/api/pet/select': function (f, c, p) {
      if (c.pet) return err('本学期已选定灵伴，学期结束后才能重挑');
      var sp = speciesById(p.speciesId);
      if (!sp) return err('物种不存在');
      if (sp.hidden) {
        var el = EN.hiddenPetEligibility(c);
        if (sp.tier === 'S' && !el.s) return err('S 级隐藏灵伴需曾任一学期觉醒（Lv20）');
        if (sp.tier === 'SS' && !el.ss) return err('SS 级隐藏灵伴需连续两个学期觉醒（Lv20）');
      }
      c.pet = { speciesId: sp.id, nickname: sp.name, stats: Object.assign({}, sp.base), freePoints: 0, skills: sp.skills.slice(), maxHpBonus: 0 };
      return { ok: true, state: childMe(f, c) };
    },
    '/api/pet/nickname': function (f, c, p) {
      if (!c.pet) return err('还没有灵伴');
      c.pet.nickname = String(p.nickname || '').slice(0, 10) || speciesById(c.pet.speciesId).name;
      return { ok: true, state: childMe(f, c) };
    },
    '/api/pet/allocate': function (f, c, p) {
      if (!c.pet) return err('还没有灵伴');
      var stat = p.stat, pts = Math.floor(Number(p.points) || 0);
      if (!['atk', 'def', 'hp', 'spd', 'wis'].includes(stat)) return err('无效属性');
      if (pts <= 0 || pts > (c.pet.freePoints || 0)) return err('点数不足');
      c.pet.stats[stat] += pts; c.pet.freePoints -= pts;
      return { ok: true, state: childMe(f, c) };
    },
    '/api/pet/revive': function (f, c, p) {
      if (!c.pet) return err('还没有灵伴');
      var r = EN.revivePet(f, c, 'free');   // v12: 唤醒一律免费（温和缺席模式）
      if (r.error) return r;
      return { ok: true, state: childMe(f, c) };
    },
    '/api/redeem': function (f, c, p) {
      var r = f.rewards.find(function (x) { return x.id === p.rewardId; });
      if (!r) return err('奖励不存在');
      if (c.intimacy < r.cost) return err('羁绊不够，还差 ' + (r.cost - c.intimacy) + ' 分');
      if (r.type === 'cash') {
        var mk = EN.monthKey();
        if (c.allowanceLocked && c.allowanceLocked.monthKey === mk) return err('本月已锁定过一次零花钱加成');
        c.allowanceLocked = { amount: r.cost, monthKey: mk };
      }
      var status = r.type === 'cash' ? 'fulfilled' : 'held';
      c.intimacy -= r.cost;
      c.redemptions.unshift({ id: 'rd' + Date.now() + Math.floor(Math.random() * 100), name: r.name, cost: r.cost, type: r.type, ts: new Date().toISOString(), status: status, requestedAt: null, fulfilled: status === 'fulfilled' });
      ledger(f, c, -r.cost, '兑换奖励：' + r.name + (r.type === 'cash' ? '（锁定下月零花钱加成 ' + r.cost + ' 元）' : ''), 'child');
      return { ok: true, state: childMe(f, c) };
    },
    '/api/goal/pin': function (f, c, p) {
      var rid = p && p.rewardId ? String(p.rewardId) : null;
      if (rid && !(f.rewards || []).some(function (r) { return r.id === rid; })) return err('奖励不存在或已下架');
      c.pinnedRewardId = rid;
      return { ok: true, pinnedRewardId: rid, state: childMe(f, c) };
    }
  };
  // 这些操作重放云端是安全的（幂等由业务校验兜底）
  var OPLOG_APIS = { '/api/feed': 1, '/api/pet/select': 1, '/api/pet/nickname': 1, '/api/pet/allocate': 1, '/api/pet/revive': 1, '/api/redeem': 1, '/api/goal/pin': 1 };
  // 纯本地对战（不重放，结束时单独走 /api/battle/finish 结算）
  var BATTLE_APIS = { '/api/battle/start': 1, '/api/battle/move': 1, '/api/battle/state': 1 };

  // —— 本地对战 ——
  function battleHandler(f, c, path, p) {
    if (path === '/api/battle/start') {
      if (!c.pet) return err('先选灵伴才能对战');
      if (c.fainted) return err('灵伴在休眠茧里，先免费唤醒才能对战');
      if (c.pausedAt) return err('暂停计期间好好休息，恢复后再对战');
      var mode = p.mode, opp = null;
      if (mode === 'sibling' || mode === 'coop') {
        opp = f.children[p.opponentId];
        if (!opp || opp.id === c.id) return err('对手不存在');
        if (!opp.pet) return err('对方还没有灵伴');
      } else if (mode !== 'boss') return err('未知模式');
      if (!BT.canBattleToday(c, f.config.battleDailyLimit)) return err('今日对战次数已满（上限' + f.config.battleDailyLimit + '场）');
      BT.noteBattle(c);
      var r = BT.startBattle(f, mode, c, opp);
      if (r.error) return err(r.error);
      return { ok: true, battleId: r.battleId, battle: r.state };
    }
    if (path === '/api/battle/move') {
      var st = window.LocalStore.getBattle(p.battleId);
      if (!st || !st.familyIds || !st.familyIds.includes(f.id)) return err('战斗不存在或已结束');
      var res = BT.playerMove(p.battleId, f, c, p.skillIndex);
      if (res.error) return res;
      if (res.finished) {
        EN.markDailyQuest(f, c, 'battle');
        queueFinish(st);   // 结算：上报权威结算（含 bossId 供首杀图鉴）
      }
      return { ok: true, battle: res.state, finished: !!res.finished, state: childMe(f, c) };
    }
    if (path === '/api/battle/state') {
      var pub = BT.getBattle(p.battleId, f);
      if (!pub) return err('战斗不存在');
      return { ok: true, battle: pub };
    }
    return null;
  }
  function queueFinish(st) {
    var meF = st.fighters.filter(function (x) { return x.childId && !x.isAI; })[0];
    var oppF = st.fighters.filter(function (x) { return x !== meF && x.side !== 'ally'; })[0];
    var win;
    if (st.mode === 'sibling') win = (st.winner === st.fighters.indexOf(meF));
    else win = (st.winner === 'kids');
    S.pendingFinishes.push({
      battleId: st.id, mode: st.mode,
      bossId: st.bossId || null,
      oppLevel: oppF ? oppF.level : (meF ? meF.level : 1),
      win: !!win, ts: Date.now()
    });
    persist();
    setTimeout(flushFinishes, 100);
  }

  // —— 云端通信 ——
  function cloudPost(path, body) {
    return fetch(withCode(CloudURL + path), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + S.token },
      body: JSON.stringify(Object.assign({}, body || {}, { token: S.token }))
    }).then(function (res) { return res.json().catch(function () { return {}; }).then(function (d) { return { status: res.status, data: d }; }); });
  }

  // 对战结算上报（不进通用 oplog：finish 不可盲目重放，单独确认制）
  function flushFinishes() {
    if (!S.pendingFinishes.length || !S.token) return Promise.resolve();
    var item = S.pendingFinishes[0];
    return cloudPost('/api/battle/finish', item).then(function (r) {
      if (r.status === 200 && r.data && r.data.ok) {
        S.pendingFinishes.shift();
        persist();
        if (S.oplog.length === 0) schedulePull(2000);
        if (S.pendingFinishes.length) return flushFinishes();
      } else if (r.status === 401) {
        // 会话失效：保留队列，等重新登录
      } else {
        S.pendingFinishes.shift(); persist();   // 业务失败（如场次超限）→ 丢弃，pull 对齐
        schedulePull(1000);
        if (S.pendingFinishes.length) return flushFinishes();
      }
    }).catch(function () { /* 网络失败：留在队列下次再试 */ });
  }

  // oplog 重放：按序重放到云端；全部成功后 pull 全量对齐（云端权威）
  function flush() {
    if (S.flushing || !S.oplog.length || !S.token) return Promise.resolve();
    S.flushing = true;
    var needPull = false;
    function step() {
      if (!S.oplog.length) return Promise.resolve();
      var op = S.oplog[0];
      return cloudPost(op.path, op.body).then(function (r) {
        if (r.status === 200 && r.data && r.data.ok !== false && !r.data.error) {
          S.oplog.shift(); persist();
          return step();
        }
        if (r.status === 401) return undefined;   // 会话失效，暂停重放（保 oplog）
        needPull = true;                           // 业务失败（云端状态已变化）→ 丢弃该 op，pull 对齐
        S.oplog.shift(); persist();
        return step();
      }).catch(function () { return undefined; });  // 网络失败：暂停，下次再试
    }
    return step().then(function () {
      S.flushing = false;
      if (needPull || S.oplog.length === 0) schedulePull(1200);
      if (S.pendingFinishes.length) flushFinishes();
    });
  }
  var pullTimer = null;
  function schedulePull(delay) {
    clearTimeout(pullTimer);
    pullTimer = setTimeout(pull, delay || 1500);
  }
  // 全量对齐：仅当本地无待重放操作且无待上报战斗结算时执行（否则以本地为准，防云端旧快照闪回）
  function pull() {
    if (S.pulling || !S.token || S.oplog.length || S.pendingFinishes.length) return Promise.resolve();
    S.pulling = true;
    return cloudPost('/api/sync/full', {}).then(function (r) {
      if (r.status === 200 && r.data && r.data.ok && r.data.family) {
        S.family = r.data.family;
        persistFamily();
      }
    }).catch(function () {}).then(function () { S.pulling = false; });
  }

  // —— 对外：登录后初始化 / 启动恢复 ——
  function onAuth(token, role) {
    S.token = token; S.role = role;
    return cloudPost('/api/sync/full', {}).then(function (r) {
      if (r.status === 200 && r.data && r.data.ok && r.data.family) {
        S.family = r.data.family;
        persist();
      }
    }).catch(function () {});
  }
  function bootChild(token) {
    S.token = token; S.role = 'child';
    ensurePeriodicPull();
    return DB.kvGet('state').then(function (st) {
      if (!st || st.token !== token) return null;
      S.family = st.family || null; S.oplog = st.oplog || []; S.pendingFinishes = st.pendingFinishes || [];
      S.childStates = st.childStates || {}; S.lastState = st.lastState || null;
      S.currentChildId = st.childId || '';
      var child = S.currentChildId && S.family && S.family.children[S.currentChildId];
      if (!child && S.family && Object.keys(S.family.children).length === 1) child = Object.values(S.family.children)[0];
      if (S.oplog.length) flush();
      if (S.pendingFinishes.length) flushFinishes();
      schedulePull(800);   // 启动后立刻对齐云端（家长改的配置/奖励及时生效），oplog 未清时 pull 会自行跳过
      if (child) {
        // 章节切换响应先写 lastState，家庭快照随后异步 pull；两者章节不一致时优先权威完整视图，避免离线重启倒回旧章节。
        if (S.lastState && S.lastState.id === child.id && S.lastState.adventure && S.lastState.adventure.chapter
          && child.adventure && S.lastState.adventure.chapter.id !== child.adventure.chapterId) return S.lastState;
        return childMe(S.family, child);
      }
      // 无 family 快照（从未触发 sync/full）：退回最近一次云端完整视图，离线也不丢计划卡
      return S.lastState && S.lastState.id ? S.lastState : null;
    }).catch(function () { return null; });
  }

  // 云端 childMe 响应回来时更新缓存（friends/invites/onboarding/returnNudge/完整视图）
  function updateFromState(state) {
    if (!state || !state.id) return;
    if (state.friends) S.friends = state.friends;
    if (state.invites) S.invites = state.invites;
    if (state.onboarding || state.returnNudge) {
      S.childStates[state.id] = { onboarding: state.onboarding || null, returnNudge: state.returnNudge || null, ts: Date.now() };
    }
    S.lastState = state;
    if (!S.currentChildId) S.currentChildId = state.id;
    // v13.6: 无待重放变更时把权威云端余额与共愿罐状态原地同步进 S.family，防止弱网/重启后旧快照回退
    if (S.family && !S.oplog.length && !S.pendingFinishes.length) {
      var fc = S.family.children && S.family.children[state.id];
      if (fc && typeof state.intimacy === 'number') fc.intimacy = state.intimacy;
      if ('sharedGoal' in state) {
        S.family.sharedGoal = state.sharedGoal ? Object.assign({}, state.sharedGoal, { _fromView: true }) : null;
      }
      if (fc && 'pinnedRewardId' in state) fc.pinnedRewardId = state.pinnedRewardId;
    }
    schedulePull(800);   // 云端响应到达说明在线：尽快刷新本地家庭工作副本（家长配置改动生效）
    persist();
  }

  // 周期性对齐（每 60s）：孩子端闲置时家长改配置/奖励也能及时生效
  function ensurePeriodicPull() {
    if (S._periodicTimer) return;
    S._periodicTimer = setInterval(function () {
      if (S.token && S.role === 'child' && !S.oplog.length && document.visibilityState !== 'hidden') pull();
    }, 60000);
  }

  // —— 对外：API 分流 ——
  // 返回 null = 交云端；返回对象 = 本地结果（body 形状与云端一致）
  function dispatch(path, body) {
    if (!S.family || S.role !== 'child') return null;
    if (path in localHandlers || path in BATTLE_APIS) {
      var child = S.currentChildId && S.family.children[S.currentChildId];
      if (!child && Object.keys(S.family.children).length === 1) child = Object.values(S.family.children)[0];
      if (!child) return null;
      var out;
      if (localHandlers[path]) {
        out = localHandlers[path](S.family, child, body || {});
        if (out && !out.error) {
          if (OPLOG_APIS[path]) { S.oplog.push({ path: path, body: body || {}, ts: Date.now() }); }
          persistFamily();
          flush();
        } else if (out && out.error) {
          // 本地拒绝（如投喂时段不符）：可能是本地配置过期，立刻对齐云端后重试即用新规则
          schedulePull(600);
        }
        return out;
      }
      out = battleHandler(S.family, child, path, body || {});
      if (out && out.ok && (path === '/api/battle/start' || path === '/api/battle/move')) persistFamily();
      return out;
    }
    return null;
  }

  // 清空本地（登出/换账号）
  function reset() {
    if (S._periodicTimer) { clearInterval(S._periodicTimer); S._periodicTimer = null; }
    S.family = null; S.friends = []; S.invites = []; S.childStates = {}; S.lastState = null; S.oplog = []; S.pendingFinishes = []; S.token = ''; S.role = ''; S.currentChildId = '';
    DB.kvDel('state').catch(function () {});
  }

  window.LocalRT = {
    API_BASE: CloudURL,
    dispatch: dispatch,
    onAuth: onAuth,
    bootChild: bootChild,
    updateFromState: updateFromState,
    setCurrentChild: function (id) { S.currentChildId = id; persist(); },
    reset: reset,
    pull: pull,
    state: S
  };
})();
