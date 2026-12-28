// test_smoke.js — habitpet 正式版全链路冒烟测试 v3（十项改动后）
'use strict';
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const B = process.env.BASE_URL || 'http://127.0.0.1:3000';
const RND = Math.floor(Math.random()*1000000);
let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓', name, extra !== undefined ? JSON.stringify(extra) : ''); }
  else { fail++; console.log('  ✗ FAIL:', name, extra !== undefined ? JSON.stringify(extra) : ''); }
}
async function api(path, body, token) {
  // 网络层重试：长间隔（如 P1 worker 段 ~60s）后首个请求可能复用被服务端 keepalive 超时关闭的 socket → ECONNRESET；
  // 重试会走新连接。仅重试网络错误，业务错误照常返回。
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(B + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify(body || {}) });
      return await res.json();
    } catch (e) {
      lastErr = e;
      await new Promise(r => setTimeout(r, 300));
    }
  }
  throw lastErr;
}

(async () => {
  console.log('== 1 注册/孩子/绑定（绑定码 8 位 30 分钟） ==');
  const reg = await api('/api/register', { username: 'testboss' + RND, password: 'pass123', familyName: '测试家', securityQ: '我的小学叫什么', securityA: '新华小学' });
  await api('/api/config', { dailyQuestReward: false }, reg.token);   // v9: 关任务板活跃奖，早期硬编码亲密度链不受 +5 干扰（第23节专测）
  ok('注册家庭(含密保)', reg.ok && reg.token);
  const PT = reg.token;
  const dup = await api('/api/register', { username: 'testboss' + RND, password: 'xxxxxx' });
  ok('重复账号被拒', !!dup.error);
  const bad = await api('/api/login', { username: 'testboss' + RND, password: 'wrong' });
  ok('错密码被拒', !!bad.error);

  const add1 = await api('/api/child', { name: '测试娃A', grade: 'G1' }, PT);
  const add2 = await api('/api/child', { name: '测试娃B', grade: 'G2' }, PT);
  ok('添加两个孩子', add1.ok && add2.ok);
  const C1 = add1.childId, C2 = add2.childId;

  const bc = await api('/api/child/bindcode', { childId: C1 }, PT);
  ok('绑定码 8 位', bc.ok && /^[0-9]{8}$/.test(bc.code), bc.code);
  ok('绑定码有效期 30 分钟', bc.expiresIn === 1800, bc.expiresIn);
  const bd = await api('/api/bind', { code: bc.code });
  ok('孩子绑定', bd.ok && bd.token);
  const T1 = bd.token;
  const bd2 = await api('/api/bind', { code: bc.code });
  ok('绑定码一次性', !!bd2.error);
  const bc2 = await api('/api/child/bindcode', { childId: C2 }, PT);
  const T2 = (await api('/api/bind', { code: bc2.code })).token;
  ok('娃B绑定', !!T2);
  const noAuth = await api('/api/family', {});
  ok('无token访问被拒', !!noAuth.error);
  const childAsParent = await api('/api/family', {}, T1);
  ok('孩子token进不了家长端', !!childAsParent.error);

  console.log('== 2 选宠/投喂 ==');
  let me = await api('/api/me', {}, T1);
  ok('孩子状态', me.id === C1);
  const feedNoPet = await api('/api/feed', {}, T1);
  ok('没宠物不能投喂', !!feedNoPet.error);
  const sel = await api('/api/pet/select', { speciesId: 'firam' }, T1);
  ok('娃A选焰狼', sel.ok && sel.state.pet.speciesName.includes('焰狼'));
  const sel2 = await api('/api/pet/select', { speciesId: 'luna' }, T2);
  ok('娃B选灵狐', sel2.ok);
  const selDup = await api('/api/pet/select', { speciesId: 'volt' }, T1);
  ok('学期中不能换宠', !!selDup.error);
  const hour = new Date().getHours();
  await api('/api/config', { feedWindow: { startHour: (hour + 1) % 24, endHour: (hour + 2) % 24 } }, PT);

  const feedWin = await api('/api/feed', {}, T1); // 凌晨测试 → 窗口外
  ok('投喂时段拦截(凌晨)', !!feedWin.error, feedWin.error);
  await api('/api/config', { holidayMode: true }, PT);
  const feed1 = await api('/api/feed', {}, T1);
  ok('假期模式投喂成功 +1', feed1.ok && feed1.intimacy === 101, feed1.intimacy);
  const feed2 = await api('/api/feed', {}, T1);
  ok('每日投喂限1次', !!feed2.error);

  console.log('== 3 申报/审核 ==');
  const PHOTO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const sub = await api('/api/submit', { type: 'exam', note: '数学 85', evidence: PHOTO }, T1);
  ok('提交考试(带照片)', sub.ok && sub.eventId);
  const subP = await api('/api/submit', { type: 'pride', note: '自己洗碗' }, T1);
  ok('提交自豪', subP.ok);
  const subP2 = await api('/api/submit', { type: 'pride', note: '又洗碗' }, T1);
  ok('自豪每周限1次', !!subP2.error);
  const approve = await api('/api/approve', { eventId: sub.eventId, decision: 'approve' }, PT);
  ok('审核通过 考试+50 → 151', approve.ok && approve.family.children.find(c=>c.id===C1).intimacy === 151);
  const approveP = await api('/api/approve', { eventId: subP.eventId, decision: 'approve' }, PT);
  ok('自豪+10 → 161', approveP.ok && approveP.family.children.find(c=>c.id===C1).intimacy === 161);
  const meAfter = await api('/api/me', {}, T1);
  ok('经验入账 61xp → Lv4', meAfter.pet.xp === 61 && meAfter.pet.level === 4, { xp: meAfter.pet.xp, lv: meAfter.pet.level });
  ok('升级送自由点', meAfter.pet.freePoints === 6, meAfter.pet.freePoints);

  const subQ = await api('/api/submit', { type: 'quiz', note: '单词默写 90%' }, T1);
  const rej = await api('/api/approve', { eventId: subQ.eventId, decision: 'reject', reason: '没到80%' }, PT);
  ok('驳回', rej.ok);
  const photoUnauth = await fetch(B + '/api/photo?id=' + sub.eventId);
  ok('照片无权限不可看', photoUnauth.status === 401);
  const photoWithQueryToken = await fetch(B + '/api/photo?id=' + sub.eventId + '&token=' + PT);
  ok('照片不接受 URL token', photoWithQueryToken.status === 401);
  const photoAuth = await fetch(B + '/api/photo?id=' + sub.eventId, { headers: { Authorization: 'Bearer ' + PT } });
  ok('家长 Bearer token 可看照片', photoAuth.status === 200);
  const other = await api('/api/register', { username: 'photoother' + RND, password: 'pass123', familyName: '照片隔离家' });
  const photoOtherFamily = await fetch(B + '/api/photo?id=' + sub.eventId, { headers: { Authorization: 'Bearer ' + other.token } });
  ok('其他家庭不可读取照片', photoOtherFamily.status === 404);
  const otherFamily = await api('/api/register', { username: 'otherboss' + RND, password: 'pass123', familyName: '其他测试家', securityQ: '我的小学叫什么', securityA: '新华小学' });
  const foreignPhoto = await fetch(B + '/api/photo?id=' + sub.eventId, { headers: { Authorization: 'Bearer ' + otherFamily.token } });
  ok('其他家庭不能读取猜中的照片 ID', foreignPhoto.status === 404, foreignPhoto.status);

  console.log('== 4 手动/投诉（不限次 + 取消/删除/编辑都调分） ==');
  const man = await api('/api/manual', { childId: C1, delta: 100, reason: '主动学习' }, PT);
  ok('手动+100 → 261', man.ok && man.family.children.find(c=>c.id===C1).intimacy === 261);
  const comp = await api('/api/complaint', { childId: C1, source: 'teacher', reason: '上课讲话' }, PT);
  ok('老师投诉 -50 → 211', comp.ok && comp.family.children.find(c=>c.id===C1).intimacy === 211);
  const comp2 = await api('/api/complaint', { childId: C1, source: 'teacher', reason: '又讲话' }, PT);
  ok('第二次投诉成功（不限次）-50 → 161', comp2.ok && comp2.family.children.find(c=>c.id===C1).intimacy === 161);
  // 取消第 2 条 → 退 50
  const cc = await api('/api/complaint/cancel', { childId: C1, recId: comp2.complaintId }, PT);
  ok('取消投诉退分 → 211（留痕）', cc.ok && cc.family.children.find(c=>c.id===C1).intimacy === 211);
  const meCC = await api('/api/me', {}, T1);
  ok('取消后记录仍可查 status=cancelled', meCC.complaints.some(x => x.id === comp2.complaintId && x.status === 'cancelled'));
  const ccRe = await api('/api/complaint/cancel', { childId: C1, recId: comp2.complaintId }, PT);
  ok('重复取消被拒', !!ccRe.error);
  // 删除第 1 条 → 需 PIN，退 50
  const cdNoPin = await api('/api/complaint/delete', { childId: C1, recId: comp.complaintId }, PT);
  ok('删除投诉需 PIN', !!cdNoPin.error);
  const cdBadPin = await api('/api/complaint/delete', { childId: C1, recId: comp.complaintId, pin: '9999' }, PT);
  ok('删除投诉错 PIN 被拒', !!cdBadPin.error);
  const cd = await api('/api/complaint/delete', { childId: C1, recId: comp.complaintId, pin: '1234' }, PT);
  ok('删除投诉退分 → 261', cd.ok && cd.family.children.find(c=>c.id===C1).intimacy === 261);
  // 编辑：新录一条再改扣分 50→20 补差 30
  const comp3 = await api('/api/complaint', { childId: C1, source: 'grandparent', reason: '作业没签' }, PT);
  ok('爷爷奶奶投诉 -50 → 211', comp3.ok && comp3.family.children.find(c=>c.id===C1).intimacy === 211);
  const ce = await api('/api/complaint/edit', { childId: C1, recId: comp3.complaintId, delta: 20, reason: '改判：只漏签一次' }, PT);
  ok('编辑投诉 50→20 补回 30 → 241', ce.ok && ce.family.children.find(c=>c.id===C1).intimacy === 241);
  const ceC = await api('/api/complaint/cancel', { childId: C1, recId: comp3.complaintId }, PT);
  ok('再取消退 20 → 261', ceC.ok && ceC.family.children.find(c=>c.id===C1).intimacy === 261);

  console.log('== 5 对战（AI 分身 + 动态经验） ==');
  const meX0 = await api('/api/me', {}, T1);   // 战前经验基线（§4 的手动加分也计经验）
  const xp0 = meX0.pet.xp;
  const bSib = await api('/api/battle/start', { mode: 'sibling', opponentId: C2 }, T1);
  ok('兄妹1v1开战(对手是AI分身)', bSib.ok && bSib.battle.fighters.length === 2 && bSib.battle.fighters[1].isAI === true);
  const oppLv = bSib.battle.fighters[1].level;
  let bid = bSib.battleId, rounds = 0, last;
  while (rounds++ < 80) {
    const mv = await api('/api/battle/move', { battleId: bid, skillIndex: 0 }, T1);
    if (mv.error) { last = mv; break; }
    if (mv.finished) { last = mv.battle; break; }
  }
  ok('1v1 打完分出胜负(仅娃A出招)', last && last.status === 'finished');
  const meB = await api('/api/me', {}, T1);
  const xpGain = meB.pet.xp - xp0;
  // v12.4 重标定：对战心光 = 胜2/负1 × 等级衰减（engine.battleXpGain）
  const EN5 = require('./lib/engine');
  ok('对战心光微甜头(胜2/负1×等级衰减)', xpGain === EN5.battleXpGain(true, meX0.pet.level) || xpGain === EN5.battleXpGain(false, meX0.pet.level), { xpGain, lv: meX0.pet.level });
  ok('对战不碰亲密度', meB.intimacy === 261, meB.intimacy);

  const bSib2 = await api('/api/battle/start', { mode: 'sibling', opponentId: C1 }, T2);
  ok('娃B自己开一场(打娃A AI分身)', bSib2.ok && bSib2.battle.fighters[1].isAI === true);
  let bid1b = bSib2.battleId, r1b = 0, last1b;
  while (r1b++ < 80) {
    const mv = await api('/api/battle/move', { battleId: bid1b, skillIndex: 0 }, T2);
    if (mv.error) { last1b = mv; break; }
    if (mv.finished) { last1b = mv.battle; break; }
  }
  ok('娃B 1v1结算', last1b && last1b.status === 'finished');
  const meB2 = await api('/api/me', {}, T2);
  ok('娃B经验到账(微甜头:胜2/负1×衰减)', meB2.pet.xp >= 1, { xp: meB2.pet.xp });

  const bBoss = await api('/api/battle/start', { mode: 'boss' }, T1);
  ok('单人Boss开战', bBoss.ok && bBoss.battle.fighters.length === 2);
  let bid2 = bBoss.battleId, r2 = 0, last2;
  while (r2++ < 80) {
    const mv = await api('/api/battle/move', { battleId: bid2, skillIndex: 0 }, T1);
    if (mv.error) { last2 = mv; break; }
    if (mv.finished) { last2 = mv.battle; break; }
  }
  ok('Boss战结算', last2 && (last2.status === 'finished' || last2.error));

  const bCoop = await api('/api/battle/start', { mode: 'coop', opponentId: C2 }, T1);
  ok('联手Boss开战(娃B以AI分身参战)', bCoop.ok && bCoop.battle.fighters.length === 3 && bCoop.battle.fighters[1].isAI === true);
  let bid3 = bCoop.battleId, r3 = 0, last3;
  while (r3++ < 100) {
    const mv = await api('/api/battle/move', { battleId: bid3, skillIndex: 0 }, T1);
    if (mv.error) { last3 = mv; break; }
    if (mv.finished) { last3 = mv.battle; break; }
  }
  ok('联手Boss结算(仅娃A出招)', last3 && (last3.status === 'finished' || last3.error));

  const lim = await api('/api/config', { battleDailyLimit: 3 }, PT);
  const bLimit = await api('/api/battle/start', { mode: 'boss' }, T1);
  ok('每日场次上限拦截', !!bLimit.error, bLimit.error);

  console.log('== 6 兑换/核销状态机 ==');
  const rd1 = await api('/api/redeem', { rewardId: 'r1' }, T1); // 提前支取现金：扣200羁绊，本月到手160，折损40
  ok('提前支取现金不写 allowanceLocked', rd1.ok && !rd1.state.allowanceLocked, rd1.state && rd1.state.allowanceLocked);
  const rdCashSt = rd1.state.redemptions[0];
  ok('现金类记录 cashAmount=160 且进入 held 走核销', rdCashSt.status === 'held' && rdCashSt.cashAmount === 160, rdCashSt);
  const rqCash = await api('/api/redeem/request', { redemptionId: rdCashSt.id }, T1);
  ok('现金类可申请核销 held→requested', rqCash.ok);
  const fulCash = await api('/api/fulfill', { redemptionId: rdCashSt.id }, PT);
  ok('家长确认发放现金 requested→fulfilled', fulCash.ok);
  const fulCashDup = await api('/api/fulfill', { redemptionId: rdCashSt.id }, PT);
  ok('现金类重复核销被拒', !!fulCashDup.error);
  const rd2 = await api('/api/redeem', { rewardId: 'r2' }, T1); // 券 30 → 31
  ok('券类兑换 held', rd2.ok && rd2.state.redemptions[0].status === 'held', rd2.state.redemptions[0].status);
  const rq = await api('/api/redeem/request', { redemptionId: rd2.state.redemptions[0].id }, T1);
  ok('孩子申请核销 held→requested', rq.ok);
  const rqDup = await api('/api/redeem/request', { redemptionId: rd2.state.redemptions[0].id }, T1);
  ok('重复申请被拒', !!rqDup.error);
  const ful = await api('/api/fulfill', { redemptionId: rd2.state.redemptions[0].id }, PT);
  ok('家长核销 requested→fulfilled', ful.ok);
  const fulRe = await api('/api/fulfill', { redemptionId: rd2.state.redemptions[0].id }, PT);
  ok('已核销再核销被拒', !!fulRe.error);
  const rdPoor = await api('/api/redeem', { rewardId: 'r4' }, T2); // 娃B亲密度不足
  ok('亲密度不足拦截', !!rdPoor.error);
  // 投诉把娃A打到 0（下限验证），保留 active 供结算测无投诉奖
  const compG = await api('/api/complaint', { childId: C1, source: 'grandparent' }, PT);
  ok('爷爷奶奶投诉-50 触底（下限0）', compG.ok && compG.family.children.find(c=>c.id===C1).intimacy === 0);

  console.log('== 7 加点/改名 ==');
  const meForAlloc = await api('/api/me', {}, T1);
  const atkBefore = meForAlloc.pet.stats.atk;
  const al = await api('/api/pet/allocate', { stat: 'atk', points: 2 }, T1);
  ok('自由加点', al.ok && al.state.pet.stats.atk === atkBefore + 2, al.state.pet.stats.atk);
  const nm = await api('/api/pet/nickname', { nickname: '小星星' }, T1);
  ok('宠物改名', nm.ok && nm.state.pet.nickname === '小星星');

  console.log('== 8 规则修改（每孩子独立+需 PIN）+ 自定义规则 ==');
  const rlNoPin = await api('/api/rules', { childId: C1, exam: 60 }, PT);
  ok('改规则无 PIN 被拒', !!rlNoPin.error);
  const rlBadPin = await api('/api/rules', { childId: C1, exam: 60, pin: '0000' }, PT);
  ok('改规则错 PIN 被拒', !!rlBadPin.error);
  const rl = await api('/api/rules', { childId: C1, exam: 60, pin: '1234' }, PT);
  const c1AfterRl = rl.family.children.find(c => c.id === C1);
  const c2AfterRl = rl.family.children.find(c => c.id === C2);
  ok('改娃A考试分值60', rl.ok && c1AfterRl.rules.exam === 60);
  ok('娃B规则独立不受影响(仍50)', c2AfterRl.rules.exam === 50, c2AfterRl.rules.exam);
  const cr = await api('/api/rules', { childId: C1, customAdd: { name: '帮忙整理书架', delta: 5 }, pin: '1234' }, PT);
  const c1Custom = cr.family.children.find(c => c.id === C1).customRules || [];
  ok('新增娃A自定义快捷项', cr.ok && c1Custom.some(r => r.name === '帮忙整理书架'));
  const crRule = c1Custom.find(r => r.name === '帮忙整理书架');
  const subE2 = await api('/api/submit', { type: 'exam', note: '物理 92' }, T1);
  const ap2 = await api('/api/approve', { eventId: subE2.eventId, decision: 'approve' }, PT);
  ok('按新分值+60 → 60（此前已触底）', ap2.ok && ap2.family.children.find(c=>c.id===C1).intimacy === 60);
  const manRule = await api('/api/manual', { childId: C1, ruleId: crRule.id }, PT);
  ok('快捷项记分 +5 → 65', manRule.ok && manRule.family.children.find(c=>c.id===C1).intimacy === 65);
  const crDel = await api('/api/rules', { childId: C1, customDel: crRule.id, pin: '1234' }, PT);
  ok('删除自定义项', crDel.ok && !(crDel.family.children.find(c=>c.id===C1).customRules || []).some(r => r.id === crRule.id));
  const manRuleGone = await api('/api/manual', { childId: C1, ruleId: crRule.id }, PT);
  ok('已删快捷项不可用', !!manRuleGone.error);

  console.log('== 9 账本撤销（需 PIN） ==');
  const famNow = await api('/api/family', {}, PT);
  const target = famNow.ledger.find(l => l.by === 'parent' && l.delta === 5 && !l.reversed);
  ok('找到快捷项账目', !!target);
  const undoNoPin = await api('/api/ledger/undo', { ledgerId: target.id }, PT);
  ok('撤销无 PIN 被拒', !!undoNoPin.error);
  const undo = await api('/api/ledger/undo', { ledgerId: target.id, pin: '1234' }, PT);
  ok('撤销成功 -5 → 60', undo.ok && undo.family.children.find(c=>c.id===C1).intimacy === 60);
  ok('对冲行已写', undo.family.ledger[0].reason.includes('撤销') && undo.family.ledger[0].delta === -5);
  const undoRe = await api('/api/ledger/undo', { ledgerId: target.id, pin: '1234' }, PT);
  ok('重复撤销被拒', !!undoRe.error);

  console.log('== 10 暂停计 ==');
  const pz = await api('/api/pause', { childId: C2, on: true }, PT);
  ok('开启暂停计', pz.ok);
  const compPaused = await api('/api/complaint', { childId: C2, source: 'teacher' }, PT);
  ok('暂停期间不扣分', !!compPaused.error);
  const pz2 = await api('/api/pause', { childId: C2, on: false }, PT);
  ok('关闭暂停计', pz2.ok);

  console.log('== 10.5 投诉其他来源 + 自定义扣分 ==');
  const compO = await api('/api/complaint', { childId: C1, source: 'other', srcName: '钢琴老师', delta: 30, reason: '练琴态度差' }, PT);
  ok('其他来源自定义扣分-30 → 30', compO.ok && compO.family.children.find(c=>c.id===C1).intimacy === 30);
  const ccO = await api('/api/complaint/cancel', { childId: C1, recId: compO.complaintId }, PT);
  ok('取消其他来源投诉退30 → 60', ccO.ok && ccO.family.children.find(c=>c.id===C1).intimacy === 60);

  console.log('== 11 结算（需 PIN） ==');
  const smNoPin = await api('/api/settle/month', {}, PT);
  ok('月度结算无 PIN 被拒', !!smNoPin.error);
  const sm = await api('/api/settle/month', { pin: '1234' }, PT);
  ok('月度结算完成', sm.ok);
  // v7: 新月亲密度重置为纯初始值；无投诉奖计入上月月报结余，不再 100+100 叠加
  const c1v = sm.family.children.find(c => c.id === C1), c2v = sm.family.children.find(c => c.id === C2);
  ok('跨月重置为纯初始（有投诉无奖 / 无投诉也不叠加）', c1v.intimacy === 100 && c2v.intimacy === 100, { 娃A: c1v.intimacy, 娃B: c2v.intimacy });
  const mr = await api('/api/monthly', {}, PT);
  const mr1 = mr.children.find(x => x.childId === C1), mr2 = mr.children.find(x => x.childId === C2);
  ok('上月月报已生成', mr.ok && mr1.reports.length === 1 && mr2.reports.length === 1);
  ok('月报：有投诉者 bonus=0', mr1.reports[0].noComplaintBonus === 0 && mr1.reports[0].complained === true);
  ok('月报：无投诉奖计入上月结余', mr2.reports[0].noComplaintBonus === 100 && mr2.reports[0].finalIntimacy === mr2.reports[0].endIntimacy + 100);
  ok('月报收支摘要存在', mr2.reports[0].summary && typeof mr2.reports[0].summary.intimacyDelta === 'number');
  const ssNoPin = await api('/api/settle/semester', {}, PT);
  ok('学期结算无 PIN 被拒', !!ssNoPin.error);
  const ss = await api('/api/settle/semester', { pin: '1234' }, PT);
  ok('学期结算→图鉴', ss.ok && ss.entries === 2);
  const meNew = await api('/api/me', {}, T1);
  ok('新学期重挑宠物(宠物清空)', meNew.pet === null);
  ok('经验清零等级归1', meNew.level === 1 && meNew.xp === 0, { level: meNew.level, xp: meNew.xp });
  const selNew = await api('/api/pet/select', { speciesId: 'volt' }, T1);
  ok('新学期可选新宠', selNew.ok);

  console.log('== 12 周上限 ==');
  const cap = await api('/api/config', { weeklyCap: 50 }, PT);
  ok('设周上限50', cap.ok && cap.family.config.weeklyCap === 50);
  const over = await api('/api/manual', { childId: C2, delta: 100, reason: '超上限测试' }, PT);
  ok('超周上限加分被拦截', !!over.error, over.error);
  // v7: 跨月重置为纯初始 100（无投诉奖归上月月报），不再是 200 → +30 = 130
  const within = await api('/api/manual', { childId: C2, delta: 30, reason: '范围内加分' }, PT);
  ok('未超上限加分通过 → 130', within.ok && within.family.children.find(c=>c.id===C2).intimacy === 130, within.family && within.family.children.find(c=>c.id===C2).intimacy);

  console.log('== 13 月报（投诉统计改记录数组） ==');
  const rep = await api('/api/report', {}, PT);
  ok('月报生成', rep.ok && rep.text.includes('月报'));

  console.log('== 14 PIN ==');
  const pv = await api('/api/pin/verify', { pin: '1234' }, PT);
  ok('默认PIN可过', pv.ok && pv.pinChanged === false);
  const pc = await api('/api/pin/change', { oldPin: '1234', newPin: '888888' }, PT);
  ok('改PIN', pc.ok);
  const pv2 = await api('/api/pin/verify', { pin: '888888' }, PT);
  ok('新PIN生效', pv2.ok);
  const rlNew = await api('/api/rules', { feed: 1, pin: '888888' }, PT);
  ok('敏感操作可用新 PIN', rlNew.ok);

  console.log('== 14.5 孩子编辑 ==');
  const ce1 = await api('/api/child/edit', { childId: C2, name: '测试娃B改', grade: 'G2改' }, PT);
  ok('编辑孩子信息', ce1.ok && ce1.family.children.find(c=>c.id===C2).name === '测试娃B改');
  const ceBack = await api('/api/child/edit', { childId: C2, name: '测试娃B', grade: 'G2' }, PT);
  ok('改回名字', ceBack.ok);

  console.log('== 14.6 密保找回密码/PIN ==');
  const fqBad = await api('/api/forgot/question', { username: 'nosuch' + RND });
  ok('不存在账号找不到问题', !!fqBad.error);
  const fq = await api('/api/forgot/question', { username: 'testboss' + RND });
  ok('拿到密保问题', fq.ok && fq.question.includes('小学'), fq.question);
  const frBad = await api('/api/forgot/reset', { username: 'testboss' + RND, answer: '错的答案', mode: 'pin', value: '5678' });
  ok('密保答案错误被拒', !!frBad.error);
  const fr = await api('/api/forgot/reset', { username: 'testboss' + RND, answer: '新华小学', mode: 'pin', value: '5678' });
  ok('答对重置 PIN', fr.ok);
  const pvN = await api('/api/pin/verify', { pin: '5678' }, PT);
  ok('重置后的 PIN 生效', pvN.ok);
  const frPw = await api('/api/forgot/reset', { username: 'testboss' + RND, answer: '新华小学', mode: 'password', value: 'newpass99' });
  ok('重置登录密码', frPw.ok);
  const lgN = await api('/api/login', { username: 'testboss' + RND, password: 'newpass99' });
  ok('新密码可登录', lgN.ok);

  console.log('== 14.7 好友/对战码/跨家庭对战 ==');
  await api('/api/config', { battleDailyLimit: 99 }, PT);
  const regF2 = await api('/api/register', { username: 'friend' + RND, password: 'pass123', familyName: '朋友家' });
  const PT2 = regF2.token;
  const addF2 = await api('/api/child', { name: '小明', grade: '初一' }, PT2);
  const CF2 = addF2.childId;
  const bdF2 = await api('/api/child/bindcode', { childId: CF2 }, PT2);
  const TF2 = (await api('/api/bind', { code: bdF2.code })).token;
  const selF2 = await api('/api/pet/select', { speciesId: 'rime' }, TF2);
  ok('朋友家孩子选宠', selF2.ok);
  const me1 = await api('/api/me', {}, T1);
  const code1 = me1.friendCode;
  ok('对战码 6 位', /^\d{6}$/.test(code1), code1);
  const meF2v0 = await api('/api/me', {}, TF2);
  const code2 = meF2v0.friendCode;
  ok('两家对战码不同', code1 !== code2);
  const fAdd = await api('/api/friend/add', { code: code2 }, T1);
  ok('输码加好友(双向)', fAdd.ok && fAdd.friend && fAdd.friend.childId === CF2);
  const meF2v = await api('/api/me', {}, TF2);
  ok('对方好友列表也有我', (meF2v.friends || []).some(x => x.childId === C1));
  const fDup = await api('/api/friend/add', { code: code2 }, T1);
  ok('重复加好友被拒', !!fDup.error);
  const inv = await api('/api/battle/invite', { code: code2 }, T1);
  ok('发起对战邀请', inv.ok && inv.inviteId);
  const meF2i = await api('/api/me', {}, TF2);
  ok('对方收到邀请', (meF2i.invites || []).some(x => x.id === inv.inviteId));
  const acc = await api('/api/battle/invite/accept', { inviteId: inv.inviteId }, TF2);
  ok('应战开局(双方真人 friend 模式)', acc.ok && acc.battle.mode === 'friend' && acc.battle.fighters.every(f => !f.isAI));
  const fbid = acc.battleId;
  let fbLast = null, fbRounds = 0;
  while (fbRounds++ < 150) {
    const stq = await api('/api/battle/state', { battleId: fbid }, T1);
    if (stq.error) { fbLast = stq; break; }
    if (stq.battle.status === 'finished') { fbLast = stq.battle; break; }
    const mover = stq.battle.fighters[stq.battle.turn];
    const curT = mover.childId === C1 ? T1 : TF2;
    const mv = await api('/api/battle/move', { battleId: fbid, skillIndex: 0 }, curT);
    if (mv.error) { fbLast = mv; break; }
    if (mv.finished) { fbLast = mv.battle; break; }
  }
  ok('好友对战打完(双方轮流出招)', fbLast && fbLast.status === 'finished');
  const meAf = await api('/api/me', {}, T1);
  ok('好友对战经验到账', meAf.pet.xp > 0, meAf.pet.xp);
  const inv2 = await api('/api/battle/invite', { code: code2 }, T1);
  const dec = await api('/api/battle/invite/decline', { inviteId: inv2.inviteId }, TF2);
  ok('拒绝邀请', dec.ok);
  const fDel = await api('/api/friend/del', { familyId: regF2.family.id, childId: CF2 }, T1);
  ok('删好友(双向清除)', fDel.ok && !(fDel.state.friends || []).some(x => x.childId === CF2));
  const meF2After = await api('/api/me', {}, TF2);
  ok('对方好友列表同步清除', !(meF2After.friends || []).some(x => x.childId === C1));

  console.log('== 15 解绑设备（孩子端长会话/家长端短会话） ==');
  const famDev = await api('/api/family', {}, PT);
  const devC1 = famDev.children.find(c => c.id === C1);
  ok('设备数可见', typeof devC1.devices === 'number' && devC1.devices >= 1, devC1.devices);
  const ub = await api('/api/child/unbind', { childId: C1 }, PT);
  ok('解绑娃A设备', ub.ok && ub.revoked >= 1, ub.revoked);
  const meGone = await api('/api/me', {}, T1);
  ok('被解绑的 token 立即失效', !!meGone.error);
  const meT2 = await api('/api/me', {}, T2);
  ok('娃B登录不受影响', meT2.id === C2);

  console.log('== 15.5 孩子删除（含最后一个孩子守卫） ==');
  const addT = await api('/api/child', { name: '三宝', grade: '一年级' }, PT);
  const C3 = addT.childId;
  const bcT = await api('/api/child/bindcode', { childId: C3 }, PT);
  const T3 = (await api('/api/bind', { code: bcT.code })).token;
  const cdNoPin2 = await api('/api/child/delete', { childId: C3 }, PT);
  ok('删除孩子需 PIN', !!cdNoPin2.error);
  const cdOk = await api('/api/child/delete', { childId: C3, pin: '5678' }, PT);
  ok('删除孩子成功', cdOk.ok && !cdOk.family.children.find(c=>c.id===C3));
  const meT3 = await api('/api/me', {}, T3);
  ok('被删孩子的会话已吊销', !!meT3.error);
  const cdC2 = await api('/api/child/delete', { childId: C2, pin: '5678' }, PT);
  ok('删除娃B（还剩娃A一个）', cdC2.ok);
  const cdLast = await api('/api/child/delete', { childId: C1, pin: '5678' }, PT);
  ok('最后一个孩子不可删', !!cdLast.error, cdLast.error);

  console.log('== 16a 缺席温和模式/严格模式/免费唤醒/加成/隐藏宠资格（单元直测） ==');
  {
    const storeU = require('./lib/store');
    const engineU = require('./lib/engine');
    storeU.load();
    const frH = storeU.createFamily('hunger' + RND, 'pass123', '缺席家', 'q', 'a');
    const famH = frH.family;
    const cH = storeU.addChild(famH, '缺席宝', '三年级');
    cH.pet = { speciesId: 'firam', nickname: '焰狼', stats: { atk: 12, def: 8, hp: 10, spd: 10, wis: 8 }, freePoints: 0, skills: ['f1', 'f2', 'f3', 'f4'], maxHpBonus: 0 };
    // —— 默认温和模式：缺席只提醒，不扣分、不休眠（兑现"章节进度会保留"）——
    const b0 = cH.intimacy;
    ok('默认 absenceMode=mercy', engineU.absenceMode(famH) === 'mercy', famH.config.absenceMode);
    cH.feedDate = engineU.dateKey(new Date(Date.now() - 4 * 86400000));
    const ev0 = engineU.hungerCheck(famH, cH);
    ok('温和模式 4 天只提醒不扣分', !!ev0 && ev0.type === 'absent' && cH.intimacy === b0, { type: ev0 && ev0.type, intimacy: cH.intimacy });
    ok('温和模式不进入休眠茧', cH.fainted !== true);
    cH.feedDate = engineU.dateKey(new Date(Date.now() - 9 * 86400000));
    const ev0b = engineU.hungerCheck(famH, cH);
    ok('温和模式 9 天仍不休眠不扣分', !!ev0b && ev0b.type === 'absent' && cH.fainted !== true && cH.intimacy === b0);
    // —— 严格模式：家长显式开启后才启用休眠茧与扣分 ——
    famH.config.absenceMode = 'strict';
    ok('切到严格模式', engineU.absenceMode(famH) === 'strict');
    cH.hungerPenaltyDate = '';
    cH.feedDate = engineU.dateKey(new Date(Date.now() - 4 * 86400000));
    const ev1 = engineU.hungerCheck(famH, cH);
    ok('严格模式 4 天触发饿肚子', !!ev1 && ev1.type === 'hungry');
    ok('一次性-10 → 90', cH.intimacy === 90, cH.intimacy);
    ok('同轮不重复扣', engineU.hungerCheck(famH, cH) === null);
    cH.feedDate = engineU.dateKey(new Date(Date.now() - 6 * 86400000));
    const ev2 = engineU.hungerCheck(famH, cH);
    ok('严格模式 5 天+进入休眠茧', !!ev2 && ev2.type === 'faint' && cH.fainted === true);
    // —— 唤醒一律免费：不扣亲密度、不降级 ——
    const lvB = cH.level, intB = cH.intimacy;
    const rv1 = engineU.revivePet(famH, cH, 'intimacy');
    ok('唤醒免费：不扣亲密度', rv1.ok && cH.intimacy === intB && !cH.fainted, { before: intB, after: cH.intimacy });
    ok('唤醒免费：不降级', cH.level === lvB, { before: lvB, after: cH.level });
    cH.xp = engineU.xpForLevel(12); cH.level = 12; cH.fainted = true;
    const rv2 = engineU.revivePet(famH, cH, 'level');
    ok('旧 level 模式也不再降级（Lv12 保持）', rv2.ok && cH.level === 12, cH.level);
    ok('唤醒当天算吃过饭', engineU.daysSince(cH.feedDate) === 0);
    // —— 冻结规则保持 ——
    famH.config.absenceMode = 'mercy';
    cH.feedDate = engineU.dateKey(new Date(Date.now() - 9 * 86400000));
    cH.pausedAt = Date.now();
    ok('暂停计冻结缺席', engineU.hungerCheck(famH, cH) === null);
    cH.pausedAt = null; famH.config.holidayMode = true;
    ok('假期模式冻结缺席', engineU.hungerCheck(famH, cH) === null);
    famH.config.holidayMode = false;
    const b4 = cH.intimacy;
    cH.level = 20; cH.xp = engineU.xpForLevel(20);
    engineU.addIntimacy(cH, 100);
    ok('觉醒+3%加成 100→103', cH.intimacy === b4 + 103, { b4, after: cH.intimacy });
    ok('未觉醒无S/SS资格', engineU.hiddenPetEligibility(cH).s === false && engineU.hiddenPetEligibility(cH).ss === false);
    cH.awakenedSemesters.push(1, 2);
    const elg = engineU.hiddenPetEligibility(cH);
    ok('连续两学期觉醒 → S+SS 资格', elg.s === true && elg.ss === true, elg);
    const hiddenSpecies = require('./lib/species').SPECIES.filter(s => s.hidden);
    ok('S/SS 隐藏种族存在', hiddenSpecies.length === 2 && hiddenSpecies.every(s => s.tier === 'S' || s.tier === 'SS'));
  }

  console.log('== 16 迁移幂等（重复 migrate 不改数据） ==');
  const DB_FILE = path.join(process.env.HABITPET_DATA_DIR || path.join(__dirname, 'data'), 'habitpet.json');
  const countCp = d => Object.values(d.families || {}).flatMap(f => Object.values(f.children || {})).reduce((n, c) => n + (Array.isArray(c.complaints) ? c.complaints.length : 0), 0);
  const ledgerIds = d => Object.values(d.families || {}).flatMap(f => (f.ledger || []).map(l => l.id)).sort().join(',');
  const redStatus = d => Object.values(d.families || {}).flatMap(f => Object.values(f.children || {})).flatMap(c => (c.redemptions || []).map(r => r.id + ':' + r.status)).sort().join(',');
  const MIGRATE = "const s=require('./lib/store'); s.load(); s.saveNow();";
  execFileSync(process.execPath, ['-e', MIGRATE], { cwd: __dirname });
  const snap1 = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  execFileSync(process.execPath, ['-e', MIGRATE], { cwd: __dirname });
  const snap2 = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  ok('schema v9', snap1.schemaVersion === 9 && snap2.schemaVersion === 9);
  ok('投诉记录数不变', countCp(snap1) === countCp(snap2), { m1: countCp(snap1), m2: countCp(snap2) });
  ok('账本 id 集不变', ledgerIds(snap1) === ledgerIds(snap2));
  ok('兑换状态集不变', redStatus(snap1) === redStatus(snap2));
  const v5fields = d => Object.values(d.families || {}).flatMap(f => Object.values(f.children || {}));
  ok('迁移补齐 v9 图鉴/出战/任务板字段（不动毕业 pokedex）', v5fields(snap2).every(c =>
    c.pokedexKills && typeof c.pokedexKills === 'object' && !Array.isArray(c.pokedexKills)
    && c.pokedexSeen && typeof c.pokedexSeen === 'object' && !Array.isArray(c.pokedexSeen)
    && (c.battleLoadout === null || Array.isArray(c.battleLoadout))
    && (c.dailyQuests === null || (typeof c.dailyQuests.date === 'string' && Array.isArray(c.dailyQuests.quests)))
    && Array.isArray(c.pokedex)));
  ok('迁移补齐 onboarding/returnNudge', v5fields(snap2).every(c =>
    c.onboarding && ['not_started', 'active', 'completed', 'expired'].includes(c.onboarding.status)
    && Array.isArray(c.onboarding.completedOn) && Array.isArray(c.onboarding.history)
    && c.returnNudge && (c.returnNudge.lastShownForGap === null || typeof c.returnNudge.lastShownForGap === 'string')));
  ok('迁移保留 rules/pending/feedStreak', v5fields(snap2).every(c =>
    !!c.rules && Array.isArray(c.pending) && typeof c.feedStreak === 'number'));

  // 遗留数据兼容（修正单要求）：历史数据若出现 status:'idle'，迁移必须显式映射为契约枚举 not_started，并补 pendingGapKey
  const legacyDb = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  const lfam = Object.keys(legacyDb.families)[0];
  const lchild = Object.keys(legacyDb.families[lfam].children)[0];
  legacyDb.families[lfam].children[lchild].onboarding.status = 'idle';
  delete legacyDb.families[lfam].children[lchild].returnNudge.pendingGapKey;
  fs.writeFileSync(DB_FILE, JSON.stringify(legacyDb));
  execFileSync(process.execPath, ['-e', MIGRATE], { cwd: __dirname });
  const snap3 = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  const legacyChild = snap3.families[lfam].children[lchild];
  ok('遗留 idle 显式映射 not_started', legacyChild.onboarding.status === 'not_started');
  ok('迁移补 pendingGapKey(schema v8)', legacyChild.returnNudge.pendingGapKey === null);

  console.log('== 17 随机灵汐事件（心光雨；服务端以 HABITPET_NO_RANDOM=1 启动 → RNG 固定 0.99，chance=1 必触发） ==');
  {
    const rcSet = await api('/api/config', { randomEventChance: 1 }, PT);
    ok('家长可配置随机事件概率', !rcSet.error);
    const nc = await api('/api/child', { name: '三宝' }, PT);
    const bcN = await api('/api/child/bindcode', { childId: nc.childId }, PT);
    const TN = (await api('/api/bind', { code: bcN.code })).token;
    const selN = await api('/api/pet/select', { speciesId: 'volt' }, TN);
    ok('三宝选雷隼', selN.ok);
    const fd = await api('/api/feed', {}, TN);
    ok('随机事件触发（chance=1）', fd.ok && fd.feedEvent && !!fd.feedEvent.name, fd.feedEvent && fd.feedEvent.name);
    ok('事件带奖励数值', fd.feedEvent && (fd.feedEvent.xp > 0 || fd.feedEvent.intimacy > 0), fd.feedEvent);
    ok('奇遇写入账本', (await api('/api/family', {}, PT)).ledger.some(l => l.reason.includes('灵汐奇遇')));
    ok('概率归零可关闭', !(await api('/api/config', { randomEventChance: 0 }, PT)).error);
  }

  console.log('== 18 本地优先同步（v10：/api/sync/full + /api/battle/finish） ==');
  {
    // 自包含独立家庭，不依赖前序 section 的状态
    const regX = await api('/api/register', { username: 'syncboss' + RND, password: 'pass123', familyName: '同步测试家' });
    const PX = regX.token;
    const addX = await api('/api/child', { name: '同步娃', grade: 'G3' }, PX);
    const bcX = await api('/api/child/bindcode', { childId: addX.childId }, PX);
    const TX = (await api('/api/bind', { code: bcX.code })).token;
    await api('/api/pet/select', { speciesId: 'firam' }, TX);

    const sfP = await api('/api/sync/full', {}, PX);
    ok('家长拉全量快照', sfP.ok && sfP.family && sfP.family.id);
    ok('快照已脱敏（无密码/PIN 哈希）', !sfP.family.parent.salt && !sfP.family.parent.hash && !sfP.family.parent.pinHash && !sfP.family.parent.securityASalt);
    const sfC = await api('/api/sync/full', {}, TX);
    ok('孩子拉全量快照（含宠物）', sfC.ok && sfC.family.children[addX.childId] && !!sfC.family.children[addX.childId].pet);
    const sfNo = await api('/api/sync/full', {});
    ok('未登录拉快照被拒', !!sfNo.error);
    // 对战结算：服务端重算经验（v12.4：胜 2×衰减，Lv1 衰减=1 → 2）
    const fin = await api('/api/battle/finish', { battleId: 'bt_local_test', mode: 'boss', oppLevel: 10, win: true }, TX);
    ok('本地对战云端结算（Lv1 胜 +2）', fin.ok && fin.xp === 2, fin.xp);
    const famLed = (await api('/api/family', {}, PX)).ledger;
    ok('结算写入账本', famLed.some(l => l.reason.includes('Boss挑战')));
    const badMode = await api('/api/battle/finish', { battleId: 'x', mode: 'friend', oppLevel: 5, win: true }, TX);
    ok('好友对战不走本地结算通道', !!badMode.error);
    const badLv = await api('/api/battle/finish', { battleId: 'y', mode: 'boss', oppLevel: 9999, win: true }, TX);
    // v12.4：对手等级不再进公式（只钳制后进账本文案），Lv1 胜仍 +2
    ok('异常对手等级钳制后不影响微甜头公式', badLv.ok && badLv.xp === 2, badLv.xp);
    const cap3 = await api('/api/battle/finish', { battleId: 'z', mode: 'boss', oppLevel: 10, win: true }, TX);
    ok('每日上限4封顶生效（第3场 0 心光）', cap3.ok && cap3.xp === 0 && cap3.capped === true, { xp: cap3.xp, capped: cap3.capped });
  }

  console.log('== 18 P1 微习惯计划 + 温和回归（子进程时间旅行，规格验收） ==');
  {
    const run = (phase, offset, args) => {
      let out = '';
      try {
        out = execFileSync(process.execPath, ['test_p1_worker.js', phase, ...(args || [])], {
          cwd: __dirname, encoding: 'utf8', timeout: 90000,
          env: { ...process.env, P1_PORT: process.env.P1_PORT || '3998', P1_OFFSET: String(offset) }
        });
      } catch (e) {
        out = (e.stdout || '') + '\nP1CRASH ' + String(e.message).slice(0, 200);
      }
      const line = out.split('\n').find(l => l.startsWith('P1RESULT '));
      return line ? JSON.parse(line.slice(9)) : { crash: out.slice(0, 200) };
    };
    const a = run('day1', 0);
    ok('迁移:新孩子 onboarding/returnNudge 就位', a.migrated === true, a.crash);
    ok('非法模板被拒', a.badPlanRejected === true);
    ok('稍后再说生效(当日不再打扰)', a.dismissOk === true);
    ok('开始计划(第1天)', a.started === true);
    ok('active 重复 start 409', a.dupStart409 === true);
    ok('active 时 dismiss 409', a.dismissWhileActive409 === true);
    ok('当天完成小步', a.day1Complete === true);
    ok('重复完成幂等(不追加)', a.completeIdempotent === true);
    ok('家长 token 调孩子端点 401', a.parentToken401 === true);
    ok('状态归属本人', a.stateSelf === true);
    const b = run('day7', 6, [a.username, String(a.childId)]);
    ok('重启服务器后计划仍在(持久化)', b.persistedActive === true, b.crash);
    ok('第7自然日完成→completed', b.day7Completed === true);
    ok('亲密度/XP/feedStreak 全不变(红线)', b.noScoreChange === true);
    ok('账本零改动(红线)', b.ledgerUntouched === true);
    ok('周期摘要归档(history)', b.historyArchived === true);
    const c = run('expired', 0);
    ok('第8日读取惰性滚转 expired', c.rolledExpired === true, c.crash);
    ok('expired 后 complete 409', c.completeAfterExpiry409 === true);
    ok('重新开始(旧周期已归档)', c.restartOk === true);
    ok('再次漏完→expired,history≤3', c.expiredAgain === true && c.historyCapped === true);
    const d = run('missed', 0);
    ok('漏日不可补填,当日可完成', d.missedNotBackfilled === true, d.crash);
    const e = run('nudge', 0);
    ok('≥3个自然日未访问→回归提示', e.nudgeShown === true, e.crash);
    ok('ack 后同 gap 不再提示', e.noRepeatAfterAck === true);
    ok('旧 gapKey ack 409', e.staleAck409 === true);
    ok('坏 gapKey ack 409', e.badKey409 === true);
    ok('少于3天不提示', e.lessThan3DaysNoNudge === true);
    // —— 修正单新增测试组 ①⑥：端点响应即落盘（saveNow 先于响应）+ 全流程红线 ——
    const f = run('persist', 0);
    ok('端点响应即落盘:start(active+startedOn)', f.startPersisted === true, f.crash);
    ok('端点响应即落盘:complete(completedOn)', f.completePersisted === true);
    ok('active 时 dismiss 409(无写入)', f.dismissWhileActive409 === true);
    ok('展示回归提示即持久化 pending', f.pendingPersisted === true);
    ok('端点响应即落盘:ack(lastShownForGap+清pending)', f.ackPersisted === true);
    ok('全流程红线:分数零变化', f.redLinePersist === true);
    ok('全流程红线:账本零变化', f.ledgerUntouchedPersist === true);
    // —— 修正单新增测试组 ②：跨设备延迟旧 key 被拒 ——
    const g = run('oldkey', 0);
    ok('新 gap 替换旧 pending', g.newPendingReplaces === true, g.crash);
    ok('跨设备延迟旧 key ack 409', g.delayedOldKey409 === true);
    ok('当前 pending key ack 200', g.currentKeyAccepted === true);
    ok('ack 后不再重弹', g.ackStickyAgain === true);
    // —— 修正单新增测试组 ③：pending 持久化跨进程（=服务重启）后仍可 ack ——
    const h = run('pendgap', 0);
    ok('pending 展示(待跨进程验证)', h.pendingShown === true && !!h.gapKey, h.crash);
    const i = run('pendack', 4, [h.username, String(h.childId), h.gapKey]);
    ok('服务重启后 pending 仍可 ack', i.pendingAckAfterRestart === true, i.crash);
    ok('重启后 ack 粘滞', i.ackStickyAfterRestart === true);
  }

  console.log('== 19 本地缓存投影（node 层：updateFromState/bootChild/离线重启不丢计划卡） ==');
  {
    let PL = null, uname = '';
    for (let att = 0; att < 3 && !PL; att++) {   // 用户名按尝试序号取唯一：即使上次请求实际已到账也能重注册
      uname = 'cacheboss' + RND + 'x' + att;
      const r = await api('/api/register', { username: uname, password: 'pass123', familyName: '缓存投影家', securityQ: 'Q', securityA: 'A' });
      if (r.ok) PL = r.token;
    }
    ok('注册缓存投影家', !!PL);
    const addL = await api('/api/child', { name: '缓存娃', grade: 'G2' }, PL);
    const bcL = await api('/api/child/bindcode', { childId: addL.childId }, PL);
    const TL = (await api('/api/bind', { code: bcL.code })).token;
    await api('/api/pet/select', { speciesId: 'luna' }, TL);
    const sfL = await api('/api/sync/full', {}, TL);
    ok('取 raw family 快照', sfL.ok && sfL.family && !!sfL.family.children[addL.childId]);
    const famFile = path.join(require('os').tmpdir(), 'habitpet-local-fam-' + RND + '.json');
    fs.writeFileSync(famFile, JSON.stringify({ family: sfL.family, childId: addL.childId }));
    let out = '';
    try {
      out = execFileSync(process.execPath, ['test_local_cache.js'], { cwd: __dirname, encoding: 'utf8', timeout: 60000, env: { ...process.env, LOCAL_FAMILY_FILE: famFile } });
    } catch (e2) { out = (e2.stdout || '') + '\nLC_CRASH ' + String(e2.message).slice(0, 200); }
    process.stdout.write(out.split('\n').filter(l => l.startsWith('  ')).join('\n') + '\n');
    const line = out.split('\n').find(l => l.startsWith('LOCALCACHE '));
    const lc = line ? JSON.parse(line.slice(11)) : { crash: out.slice(-200) };
    // —— 修正单新增测试组 ④：本地缓存包含 onboarding/returnNudge；离线重启不丢计划卡 ——
    ok('本地缓存:updateFromState 缓存 onboarding/returnNudge', lc.cachedViews === true, lc.crash);
    ok('本地缓存:lastState 完整视图落盘', lc.lastStatePersisted === true);
    ok('本地缓存:家长快照本地投影字段齐全', lc.projectedViewFields === true);
    ok('本地缓存:离线重启(无family快照)回退 lastState 不丢计划卡', lc.offlineBootKeptCard === true);
    ok('本地缓存:重启后缓存视图优先于 raw 投影', lc.offlineCachePriority === true);
    ok('本地缓存:v9 字段投影(任务板/赛季Boss/出战/遭遇图鉴)', lc.v9Projection === true, lc.crash);
    ok('本地缓存:任务板离线确定性出题', lc.questDeterminism === true);
    try { fs.unlinkSync(famFile); } catch (e2) {}
  }

  console.log('== 20 v7 改进：升级检测接口 + 账本结余 + 对战经验随等级封顶 ==');
  {
    // ① 云端版本接口（无鉴权 GET，APK 启动检查更新用）
    const av = await fetch(B + '/api/appversion').then(r => r.json()).catch(() => ({}));
    ok('云端版本接口可用', av.ok && av.versionCode >= 6 && !!av.versionName && !!av.apkUrl, av);

    // ② 账本每笔记录变动后结余 after
    const reg2 = await api('/api/register', { username: 'v7boss' + RND, password: 'pass123', familyName: '结余家', securityQ: 'Q', securityA: 'A' });
    ok('注册结余家', !!reg2.token);
    const P2 = reg2.token;
    const add2 = await api('/api/child', { name: '结余娃', grade: 'G3' }, P2);
    const bc2 = await api('/api/child/bindcode', { childId: add2.childId }, P2);
    const T2 = (await api('/api/bind', { code: bc2.code })).token;
    await api('/api/pet/select', { speciesId: 'volt' }, T2);
    // ③ 对战心光日上限（v12.4）：家长设置值直接生效（硬顶 4），不再随等级上浮
    // （注意：手动加分同步加经验，因此封顶测试必须在任何手动加分之前跑）
    await api('/api/config', { battleXpDailyCap: 0 }, P2);
    const bf0 = await api('/api/battle/finish', { mode: 'boss', oppLevel: 1, win: true }, T2);
    ok('cap=0 时对战不发心光', bf0.ok && bf0.xp === 0 && bf0.capped === true, { xp: bf0.xp, capped: bf0.capped });
    const man13 = await api('/api/manual', { childId: add2.childId, delta: 13, reason: '升级到Lv2' }, P2);   // 手动同步加13经验，xpForLevel(2)=13
    ok('手动+13升到Lv2', man13.ok && man13.family.children.find(c => c.id === add2.childId).level === 2, man13.family && man13.family.children.find(c => c.id === add2.childId).level);
    const bf2 = await api('/api/battle/finish', { mode: 'boss', oppLevel: 1, win: true }, T2);
    ok('Lv2 上限不随等级上浮(仍 cap=0 不发)', bf2.ok && bf2.xp === 0 && bf2.capped === true, { xp: bf2.xp, capped: bf2.capped });
    await api('/api/config', { battleXpDailyCap: 4 }, P2);
    const bf3 = await api('/api/battle/finish', { mode: 'boss', oppLevel: 1, win: true }, T2);
    ok('cap=4 时 Lv2 胜发 2 心光(2×0.94≈2)', bf3.ok && bf3.xp === 2, { xp: bf3.xp });
    await api('/api/config', { battleXpDailyCap: 99 }, P2);
    const bf4 = await api('/api/battle/finish', { mode: 'boss', oppLevel: 1, win: true }, T2);
    ok('家长设置 99 仍按硬顶 4 发放(日累计2→4)', bf4.ok && bf4.xp === 2 && bf4.capped === false, { xp: bf4.xp, capped: bf4.capped });
    const bf5 = await api('/api/battle/finish', { mode: 'boss', oppLevel: 1, win: true }, T2);
    ok('硬顶 4 日累计封顶(第5场 0 心光)', bf5.ok && bf5.xp === 0 && bf5.capped === true, { xp: bf5.xp, capped: bf5.capped });
    // ② 账本每笔记录变动后结余 after
    const man2 = await api('/api/manual', { childId: add2.childId, delta: 30, reason: 'v7 结余验证' }, P2);
    ok('家长手动加分 30', man2.ok);
    const fam2 = await api('/api/family', {}, P2);
    const led2 = fam2.ledger.find(l => l.reason && l.reason.indexOf('v7 结余验证') >= 0);
    const kid2 = fam2.children.find(c => c.id === add2.childId);
    ok('账本记录含变动后结余 after=亲密度', typeof led2.after === 'number' && led2.after === kid2.intimacy, { after: led2 && led2.after, now: kid2.intimacy });

    // ④ v12.5 回归：高等级对战胜利不得为 0（2026-11-02 老板报「每天对战怎么都不涨星光值」）
    //    病灶：Math.round(2 × 0.2) = 0 → Lv14+ 胜利也 +0。修法：胜利保底 1 点。
    const ENX = require('./lib/engine');
    ok('Lv14 胜利保底 1 心光（回归）', ENX.battleXpGain(true, 14) >= 1, ENX.battleXpGain(true, 14));
    ok('Lv17 胜利保底 1 心光（柚子实测等级）', ENX.battleXpGain(true, 17) >= 1, ENX.battleXpGain(true, 17));
    ok('Lv22 胜利保底 1 心光（柠檬实测等级）', ENX.battleXpGain(true, 22) >= 1, ENX.battleXpGain(true, 22));
    ok('Lv99 极端等级胜利仍 ≥1 心光', ENX.battleXpGain(true, 99) >= 1, ENX.battleXpGain(true, 99));
    ok('低等级胜利仍为 2（未被保底改动波及）', ENX.battleXpGain(true, 1) === 2 && ENX.battleXpGain(true, 5) === 2, { lv1: ENX.battleXpGain(true, 1), lv5: ENX.battleXpGain(true, 5) });
    // 服务端结算路径实跑：独立新家庭（避开当日 cap=4 已被上一条用掉），抬到高等级后打一场
    const reg3 = await api('/api/register', { username: 'v125hi' + RND, password: 'pass123', familyName: '高段家', securityQ: 'Q', securityA: 'A' });
    const P3 = reg3.token;
    const add3 = await api('/api/child', { name: '高段娃', grade: 'G3' }, P3);
    const bc3 = await api('/api/child/bindcode', { childId: add3.childId }, P3);
    const T3 = (await api('/api/bind', { code: bc3.code })).token;
    await api('/api/pet/select', { speciesId: 'volt' }, T3);
    const man3 = await api('/api/manual', { childId: add3.childId, delta: 800, reason: 'v12.5 抬到高等级' }, P3);
    const lv3 = man3.family && man3.family.children.find(c => c.id === add3.childId).level;
    ok('新家庭已抬到高等级(≥Lv14)', lv3 >= 14, lv3);
    const bfHi = await api('/api/battle/finish', { mode: 'boss', oppLevel: 20, win: true }, T3);
    ok('服务端结算：高等级胜利实发 ≥1 心光（回归核心）', bfHi.ok && bfHi.xp >= 1 && bfHi.capped === false, { xp: bfHi.xp, capped: bfHi.capped, level: lv3 });
  }

  console.log('== 21 v7 单元直测：跨月自动结算生成月报 ==');
  {
    const EN = require('./lib/engine');
    const mkPet = () => ({ speciesId: 'volt', nickname: '小电', stats: { str: 1, agi: 1, int: 1, vit: 1, luk: 1 }, freePoints: 0, skills: [], maxHpBonus: 0 });
    const mkChild = (over) => Object.assign({ id: 'cx', name: '月报娃', intimacy: 250, xp: 40, level: 3, pet: mkPet(), monthKey: '2026-09', complaints: [], feedStreak: 5, monthlyReports: [] }, over);
    const mkFam = (children) => ({ config: { initialIntimacy: 100 }, rules: { noComplaint: 100 }, ledger: [], children });
    // 场景A：上月无投诉 → 月报 bonus=100，新月=纯初始100，XP 照发
    const cA = mkChild();
    const fA = mkFam({ cx: cA });
    fA.ledger.unshift({ id: 'l1', ts: '2026-09-10T08:00:00.000Z', childId: 'cx', delta: 20, xp: 5, reason: '上月投喂' });
    fA.ledger.unshift({ id: 'l2', ts: '2026-10-02T08:00:00.000Z', childId: 'cx', delta: -5, xp: 0, reason: '当月记录不统计' });
    EN.ensureMonth(fA, cA, new Date('2026-10-15T10:00:00'));
    ok('跨月:新月亲密度=纯初始100', cA.intimacy === 100, cA.intimacy);
    ok('跨月:无投诉XP照发(+100)', cA.xp === 140, cA.xp);
    ok('跨月:月报生成且月份=2026-09', cA.monthlyReports.length === 1 && cA.monthlyReports[0].monthKey === '2026-09');
    ok('跨月:月报结余250+奖100=350', cA.monthlyReports[0].endIntimacy === 250 && cA.monthlyReports[0].noComplaintBonus === 100 && cA.monthlyReports[0].finalIntimacy === 350);
    ok('跨月:月报快照 allowanceYuan=350（基础0+350×1）', cA.monthlyReports[0].baseAllowance === 0 && cA.monthlyReports[0].pointsToYuan === 1 && cA.monthlyReports[0].allowanceYuan === 350, cA.monthlyReports[0]);
    ok('跨月:收支摘要只统计上月(20/-0)', cA.monthlyReports[0].summary.intimacyDelta === 20 && cA.monthlyReports[0].summary.xpDelta === 5, cA.monthlyReports[0].summary);
    ok('跨月:月报快照为上月末等级', cA.monthlyReports[0].level === 3, cA.monthlyReports[0].level);
    // 场景B：上月有 active 投诉 → 无奖、XP 不加、投诉归档
    const cB = mkChild({ complaints: [{ id: 'cp1', src: 'teacher', delta: 50, ts: '2026-09-05T08:00:00.000Z', monthKey: '2026-09', status: 'active' }] });
    const fB = mkFam({ cx: cB });
    EN.ensureMonth(fB, cB, new Date('2026-10-15T10:00:00'));
    ok('跨月:有投诉无奖新月=100', cB.intimacy === 100);
    ok('跨月:有投诉XP不加', cB.xp === 40, cB.xp);
    ok('跨月:上月投诉归档', cB.complaints[0].status === 'archived');
    ok('跨月:月报bonus=0且标记有投诉', cB.monthlyReports[0].noComplaintBonus === 0 && cB.monthlyReports[0].complained === true);
    // 场景C：同月幂等不重复结算
    EN.ensureMonth(fA, cA, new Date('2026-10-20T10:00:00'));
    ok('跨月:同月幂等不重复生成月报', cA.monthlyReports.length === 1);
    // 场景D：手动结算（monthKey=null）按当前自然月结清
    const cD = mkChild({ monthKey: null, intimacy: 80, xp: 10, complaints: [{ id: 'cp2', src: 'teacher', delta: 30, ts: '2026-10-05T08:00:00.000Z', monthKey: '2026-10', status: 'active' }] });
    const fD = mkFam({ cx: cD });
    EN.ensureMonth(fD, cD, new Date('2026-10-15T10:00:00'));
    ok('手动结算:月报月份=当前自然月', cD.monthlyReports[0].monthKey === '2026-10');
    ok('手动结算:当月投诉拦截奖励', cD.monthlyReports[0].noComplaintBonus === 0 && cD.intimacy === 100);
  }

  // == 22 星图冒险：第一部（三章）+ 第二部（四~六章） ==
  {
    const ADV = require('./lib/adventure');
    ok('冒险模块:共六章且第四章为诚实/五六章续篇完整', ADV.CHAPTERS.length === 6 && ADV.CHAPTERS[3].id === 'honest-crystal' && ADV.CHAPTERS[3].title.includes('说谎的结晶') && ADV.CHAPTERS[4].id === 'rewrite-pact' && ADV.CHAPTERS[5].id === 'night-watch-legacy');
    const c4n = ADV.CHAPTERS[3].nodes;
    ok('第四章:7节点/选择结构/3结语', c4n.length === 7 && c4n.slice(0, 6).every(n => n.choices.length === 2) && c4n[6].choices.length === 3 && c4n[6].choices.filter(x => x.ending).length === 3);
    ok('第四章:D7结语=真话收藏家/坦白小勇士/本亮鉴定师', ['真话收藏家', '坦白小勇士', '本亮鉴定师'].every(t => c4n[6].choices.some(x => x.ending && x.ending.title === t)));
    const allIds = ADV.CHAPTERS.flatMap(c => c.nodes.map(n => n.id));
    ok('六章节点ID全局唯一', new Set(allIds).size === allIds.length);

    // API 层：新家庭走 投喂前拦截 → 投喂 → 探索 → 非数值不变
    const ar = await api('/api/register', { username: 'advboss' + RND, password: 'pass123', familyName: '冒险家', securityQ: 'q', securityA: 'a' });
    await api('/api/config', { dailyQuestReward: false }, ar.token);   // v9: 关任务板活跃奖（探索本身非数值红线在此节验证）
    const PTa = ar.token;
    const addA = await api('/api/child', { name: '探险娃', grade: 'G4' }, PTa);
    const bcA = await api('/api/child/bindcode', { childId: addA.childId }, PTa);
    const Ta = (await api('/api/bind', { code: bcA.code })).token;
    await api('/api/pet/select', { speciesId: 'volt' }, Ta);
    const meA0 = await api('/api/me', {}, Ta);
    ok('me含冒险视图:6章主线/第一章当前', meA0.adventure && meA0.adventure.campaign.totalChapters === 6 && meA0.adventure.chapter.id === 'first-starlight' && meA0.adventure.nodes.length === 7);
    const blocked = await api('/api/adventure/explore', { nodeId: 'starlight-gate', choiceId: 'record-promise' }, Ta);
    ok('未投喂拦截探索(409)', blocked.error && blocked.error.includes('先照顾灵伴'));
    await api('/api/config', { holidayMode: true }, PTa);
    await api('/api/feed', {}, Ta);
    const before = await api('/api/me', {}, Ta);
    const ex = await api('/api/adventure/explore', { nodeId: 'starlight-gate', choiceId: 'record-promise' }, Ta);
    ok('投喂后探索成功且非数值(亲密度/经验不变)', ex.ok && ex.result.story && before.intimacy === ex.state.intimacy && before.xp === ex.state.xp, { i0: before.intimacy, i1: ex.state.intimacy });
    ok('探索记录:选择+星历残页入收藏', ex.state.adventure.story.choices.length === 1 && ex.state.adventure.story.choices[0].choiceId === 'record-promise' && ex.state.adventure.story.lorePages.length === 1);
    const ex2 = await api('/api/adventure/explore', { nodeId: 'ember-trail', choiceId: 'escort-messenger' }, Ta);
    ok('同日重复探索返回缓存结果', ex2.ok && ex2.repeated === true);
    const st = await api('/api/adventure/state', {}, Ta);
    ok('state端点:第1日完成/明日推进到D2', st.ok && st.state.completedDays.includes(1) && st.state.chapterDay === 2);

    // 单元层：走完六章全流程（引擎直接驱动，绕过每日投喂限制）
    const fakeChild = { id: 'u1', pet: { speciesId: 'volt' }, fainted: false, pausedAt: null, feedDate: 'd1', adventure: null };
    for (let ci = 0; ci < ADV.CHAPTERS.length; ci++) {
      const chap = ADV.CHAPTERS[ci];
      for (let d = 1; d <= 7; d++) {
        const today = new Date(Date.UTC(2027, 0, ci * 7 + d)).toISOString().slice(0, 10);   // 必须是合法 ISO 日期（周任务会 weekKey(playedOn)）
        fakeChild.feedDate = today;
        const view = ADV.adventureView(fakeChild, today);
        const node = view.nodes.find(n => n.status === 'current');
        const r = ADV.explore(fakeChild, node.id, today, node.choices[0].id);
        if (!r.ok) { ok(`六章全流程 ${chap.title} D${d}`, false, r.error); break; }
      }
      if (ci < ADV.CHAPTERS.length - 1) {
        const adv = ADV.advanceChapter(fakeChild, `adv${ci}`);
        if (!adv.ok) { ok(`推进到第${ci + 2}章`, false, adv.error); break; }
      }
    }
    const endState = ADV.ensureState(fakeChild);
    ok('六章全流程:6条章节结语全收', endState.chapterEndings.length === 6, endState.chapterEndings.map(e => e.title));
    ok('六章全流程:回访模式解锁(全图visited)', endState.visited.length === 42 && endState.chapterCompletions.length === 6);
    const viewDone = ADV.adventureView(fakeChild, '2026-12-25');
    ok('全通关后周任务解锁', !!viewDone.weeklyQuest && viewDone.weeklyQuest.total === 3);
    ok('第四章专属:结语含「真话收藏家」', endState.chapterEndings.some(e => e.title === '真话收藏家'));
    // v13.2: /api/battle/finish battleId 幂等去重校验
    const bf1 = await api('/api/battle/finish', { battleId: 'bt-idem-1', mode: 'boss', oppLevel: 1, win: true }, Ta);
    const bf2 = await api('/api/battle/finish', { battleId: 'bt-idem-1', mode: 'boss', oppLevel: 1, win: true }, Ta);
    ok('battleFinish 同 battleId 幂等去重不双记', bf1.ok && bf2.ok && bf2.repeated === true && bf2.xp === 0 && bf2.state.xp === bf1.state.xp);
  }

  // == 23 v9 P0/P1：Boss赛季轮换 + 首杀图鉴 + 出战4选3 + 每日任务板 + 遭遇图鉴 + 兄妹动态流 ==
  {
    const SP = require('./lib/species');
    const BT = require('./lib/battle');
    const EN = require('./lib/engine');

    // —— 单元层：Boss 赛季确定性轮换（无随机种子，全端一致） ——
    const b1 = SP.currentBoss(new Date('2026-10-01T00:00:00Z'));
    const b1b = SP.currentBoss(new Date('2026-10-05T12:00:00Z'));
    const b2 = SP.currentBoss(new Date('2026-10-15T00:00:00Z'));
    ok('Boss轮换:同赛季两次推导一致(确定性)', b1.id === b1b.id);
    ok('Boss轮换:两周后换下一只', b2.id !== b1.id && SP.BOSS_ROSTER.some(r => r.id === b2.id));
    ok('Boss轮换:字段就位(name/daysLeft/元素名)', !!b1.name && typeof b1.daysLeft === 'number' && b1.daysLeft >= 1 && b1.daysLeft <= 14 && !!b1.elementName && !!b1.lore);

    // —— 单元层：首杀图鉴（+5 只发一次，幂等） ——
    const mkPetK = () => ({ speciesId: 'volt', nickname: '小电', stats: { str: 1, agi: 1, int: 1, vit: 1, luk: 1 }, freePoints: 0, skills: [], maxHpBonus: 0 });
    const kidK = { id: 'k1', name: '首杀娃', intimacy: 100, xp: 0, level: 1, pet: mkPetK(), pokedexKills: {}, pokedexSeen: {}, battleLoadout: null, fainted: false, feedDate: 'd1' };
    const famK = { config: {}, ledger: [], children: { k1: kidK } };
    const bossDef = SP.BOSS_ROSTER[0];
    const kr = BT.recordBossKill(famK, kidK, bossDef.id, bossDef.name);
    ok('Boss首杀:+5亲密度并记图鉴', kr.reward === 5 && !!kidK.pokedexKills[bossDef.id] && kidK.intimacy === 105, kr);
    ok('Boss首杀:账本记录含after结余', famK.ledger.length === 1 && famK.ledger[0].after === 105 && famK.ledger[0].reason.includes('首杀'));
    BT.recordBossKill(famK, kidK, bossDef.id, bossDef.name);
    ok('Boss首杀:幂等不重复发奖', kidK.intimacy === 105 && famK.ledger.length === 1 && Object.keys(kidK.pokedexKills).length === 1);
    ok('首杀奖励常量=5', BT.FIRST_KILL_REWARD === 5 && BT.bossDefById(bossDef.id).id === bossDef.id && BT.bossDefById('ghost-boss') === null);

    // —— 单元层：每日任务板（确定性出题 + 2/3 发奖一次） ——
    const qk = { id: 'kq1', name: '任务娃', intimacy: 100, xp: 0, level: 1, dailyQuests: null };
    const q1 = EN.ensureDailyQuests(qk, new Date('2026-10-05T01:00:00'));   // 本地时间（dateKey 按本地日切）
    const q1b = EN.ensureDailyQuests(qk, new Date('2026-10-05T22:00:00'));
    ok('任务板:同日惰性一致且3题', q1 === q1b && q1.quests.length === 3 && q1.rewarded === false);
    ok('任务板:题目是池子4选3且不重复', q1.quests.every(x => EN.QUEST_POOL.some(p => p.id === x.id)) && new Set(q1.quests.map(x => x.id)).size === 3);
    const qk2 = { id: 'kq1', name: '任务娃', dailyQuests: null };
    const q2 = EN.ensureDailyQuests(qk2, new Date('2026-10-05T02:00:00'));
    ok('任务板:seed=日期+孩子id 两人同题(全端一致)', JSON.stringify(q2.quests.map(x => x.id)) === JSON.stringify(q1.quests.map(x => x.id)));
    const q3 = EN.ensureDailyQuests(qk, new Date('2026-10-06T08:00:00Z'));
    ok('任务板:换日重置(新题/全未做/未发奖)', q3 !== q1 && q3.date === '2026-10-06' && q3.quests.every(x => !x.done) && q3.rewarded === false);
    const famQ = { config: {}, ledger: [], children: { kq1: qk } };
    const baseI = qk.intimacy;
    EN.markDailyQuest(famQ, qk, q3.quests[0].id, new Date('2026-10-06T08:00:00Z'));
    ok('任务板:完成1个不发奖', qk.intimacy === baseI && q3.rewarded === false);
    const rw = EN.markDailyQuest(famQ, qk, q3.quests[1].id, new Date('2026-10-06T08:00:00Z'));
    ok('任务板:完成2个发活跃奖+5', rw.justRewarded === true && qk.intimacy === baseI + 5 && q3.rewarded === true);
    EN.markDailyQuest(famQ, qk, q3.quests[2].id, new Date('2026-10-06T08:00:00Z'));
    EN.markDailyQuest(famQ, qk, q3.quests[0].id, new Date('2026-10-06T08:00:00Z'));
    ok('任务板:奖励每日一次(重复打钩不重复发)', qk.intimacy === baseI + 5 && famQ.ledger.length === 1);
    const rw2 = EN.markDailyQuest(famQ, qk, 'feed', new Date('2026-10-06T09:00:00Z'));
    ok('任务板:已完成任务再打钩静默', rw2.justRewarded === false && qk.intimacy === baseI + 5);
    // 家长可关活跃奖：config.dailyQuestReward=false → 打钩照常，奖励不发
    const qk3 = { id: 'kq3', name: '关奖娃', intimacy: 50, dailyQuests: null };
    const famQT = { config: { dailyQuestReward: false }, ledger: [], children: { kq3: qk3 } };
    const q5 = EN.ensureDailyQuests(qk3, new Date('2026-10-06T09:00:00Z'));
    EN.markDailyQuest(famQT, qk3, q5.quests[0].id, new Date('2026-10-06T09:00:00Z'));
    EN.markDailyQuest(famQT, qk3, q5.quests[1].id, new Date('2026-10-06T09:00:00Z'));
    ok('任务板:家长关闭活跃奖开关则只打钩不发奖', qk3.intimacy === 50 && q5.quests.filter(x => x.done).length === 2 && q5.rewarded === false && famQT.ledger.length === 0);

    // —— API 层：双娃家庭 → v9 视图字段 / 出战配置 / 任务打钩 / 遭遇图鉴 / 兄妹动态 ——
    const r9 = await api('/api/register', { username: 'v9boss' + RND, password: 'pass123', familyName: '图鉴家', securityQ: 'q', securityA: 'a' });
    const P9 = r9.token;
    const b9 = await api('/api/child', { name: '二娃', grade: 'G2' }, P9);
    const TB9 = (await api('/api/bind', { code: (await api('/api/child/bindcode', { childId: b9.childId }, P9)).code })).token;
    await api('/api/pet/select', { speciesId: 'firam' }, TB9);
    // 出题是 4 选 3：为确定性验证「凑满2个发奖」，挑一个今天题面同时含 feed+battle 的孩子（每次约50%）
    // 注意：每家庭上限 6 个孩子（二娃已占 1 个），未命中时必须先删除临时孩子再重试，避免撞上限导致 1/32 偶发失败
    let TA9 = null, meA = null;
    for (let att = 0; att < 24 && !TA9; att++) {
      const c9 = await api('/api/child', { name: '大娃' + att, grade: 'G3' }, P9);
      if (!c9.childId) { console.log('  [dbg] addChild失败:', JSON.stringify(c9)); break; }
      const t9 = (await api('/api/bind', { code: (await api('/api/child/bindcode', { childId: c9.childId }, P9)).code })).token;
      await api('/api/pet/select', { speciesId: 'volt' }, t9);
      const m9 = await api('/api/me', {}, t9);
      if (!m9.dailyQuests) { console.log('  [dbg] me异常响应:', JSON.stringify(m9).slice(0, 200)); await api('/api/child/delete', { childId: c9.childId, pin: '1234' }, P9); continue; }
      const ids = m9.dailyQuests.quests.map(q => q.id);
      if (ids.includes('feed') && ids.includes('battle')) { TA9 = t9; meA = m9; }
      else { await api('/api/child/delete', { childId: c9.childId, pin: '1234' }, P9); }
    }
    ok('找到题面含feed+battle的孩子(确定性验证前提)', !!TA9);
    ok('me含v9字段:赛季Boss/任务板3题/出战null/遭遇图鉴', !!meA.boss && !!meA.boss.id && meA.dailyQuests && meA.dailyQuests.quests.length === 3 && meA.dailyQuests.reward === 5 && meA.battleLoadout === null && meA.pokedexKills && meA.pokedexSeen);
    ok('任务板:date=服务端今日', meA.dailyQuests.date === EN.dateKey(new Date()));
    ok('兄妹动态流字段就位(初始空)', Array.isArray(meA.siblingFeed) && meA.siblingFeed.length === 0);

    // 出战配置 4 选 3：非本宠技能被拒 → 合法保存 → null 恢复默认
    const mySkills = meA.pet.skills.map(s => s.id);
    const badLo = await api('/api/battle/loadout', { loadout: ['ghost-skill-x'] }, TA9);
    ok('出战配置:非本宠技能被拒', !!badLo.error);
    const badCnt = await api('/api/battle/loadout', { loadout: ['a', 'b', 'c', 'd'] }, TA9);
    ok('出战配置:超过3个被拒', !!badCnt.error);
    const okLo = await api('/api/battle/loadout', { loadout: mySkills.slice(0, 2) }, TA9);
    ok('出战配置:保存2个出战技能', okLo.ok && okLo.state.battleLoadout && okLo.state.battleLoadout.length === 2, okLo.state && okLo.state.battleLoadout);
    const resetLo = await api('/api/battle/loadout', { loadout: null }, TA9);
    ok('出战配置:null恢复默认全带', resetLo.ok && resetLo.state.battleLoadout === null);

    // 任务打钩链路（题面必含 feed+battle）：投喂打钩feed → 兄妹对战打钩battle → 2/3 发活跃奖 → 二娃动态流出现任务板事件
    // 注：默认投喂窗 19-21 点，测试随时段运行 → 先开假期模式（全天可投喂，与 22 节做法一致）
    await api('/api/config', { holidayMode: true }, P9);
    const fd9 = await api('/api/feed', {}, TA9);
    const meF1 = await api('/api/me', {}, TA9);
    ok('投喂打钩feed任务', fd9.ok && meF1.dailyQuests.quests.find(q => q.id === 'feed').done === true);
    const bs9 = await api('/api/battle/start', { mode: 'sibling', opponentId: b9.childId }, TA9);
    ok('兄妹对战开打成功', bs9.ok && !!bs9.battleId, bs9.error);
    const meA2 = await api('/api/me', {}, TA9);
    const doneCnt = meA2.dailyQuests.quests.filter(q => q.done).length;
    ok('对战打钩battle任务且至少完成2个', doneCnt >= 2 && meA2.dailyQuests.quests.find(q => q.id === 'battle').done === true);
    ok('任务板活跃奖已发(+5,投喂本身+1另计)', meA2.dailyQuests.rewarded === true && meA2.intimacy === meF1.intimacy + 5, { intimacy: meA2.intimacy, base: meF1.intimacy, rewarded: meA2.dailyQuests.rewarded });
    ok('遭遇图鉴:对战点亮对手剪影(firam)', !!meA2.pokedexSeen.firam, Object.keys(meA2.pokedexSeen));
    const meB = await api('/api/me', {}, TB9);
    ok('兄妹动态流:二娃看到大娃任务板事件', meB.siblingFeed.some(x => (x.text || '').includes('任务板') && x.childName.startsWith('大娃')), meB.siblingFeed);
  }

  console.log('== 23 v12.4 学期大奖申请权（milestone 死旗标修复回归） ==');
  {
    const regM = await api('/api/register', { username: 'msboss' + RND, password: 'pass123', familyName: '大奖家', securityQ: 'Q', securityA: 'A' });
    const PM = regM.token;
    const addM = await api('/api/child', { name: '大奖娃', grade: 'G5' }, PM);
    const bcM = await api('/api/child/bindcode', { childId: addM.childId }, PM);
    const TM = (await api('/api/bind', { code: bcM.code })).token;
    await api('/api/pet/select', { speciesId: 'firam' }, TM);
    await api('/api/config', { weeklyCap: 999999 }, PM);

    const msEarly = await api('/api/milestone/apply', { note: '还没觉醒就想要大奖' }, TM);
    ok('未觉醒申请被拒(按等级判定)', !!msEarly.error && String(msEarly.error).includes('觉醒'), msEarly.error);
    const manBig = await api('/api/manual', { childId: addM.childId, delta: 1280, reason: '升到Lv20觉醒' }, PM);
    ok('手动+1280升到Lv20觉醒', manBig.ok && manBig.family.children.find(c => c.id === addM.childId).level === 20);
    const meM = await api('/api/me', {}, TM);
    ok('觉醒时 milestone.unlocked 旗标已置位', meM.milestone.unlocked === true, meM.milestone);
    const ms1 = await api('/api/milestone/apply', { note: '想要一次漂流' }, TM);
    ok('觉醒后申请学期大奖成功(修复死旗标bug)', ms1.ok && ms1.state.milestone.applications.some(a => a.status === 'pending'), ms1.error);
    const ms2 = await api('/api/milestone/apply', { note: '再要一次' }, TM);
    ok('重复申请被拒(待审核中)', !!ms2.error && String(ms2.error).includes('待审核'), ms2.error);
    const apM = await api('/api/milestone/approve', { childId: addM.childId, decision: 'approve' }, PM);
    ok('家长审核通过', apM.ok);
    const ms3 = await api('/api/milestone/apply', { note: '还想要' }, TM);
    ok('权利用尽后再申请被拒', !!ms3.error && String(ms3.error).includes('已使用'), ms3.error);
  }

  console.log('== 24 v13.6 30日星光热力/目标钉选/回归彩蛋/家庭共愿 ==');
  {
    const ST = require('./lib/store');
    const EN = require('./lib/engine');
    const regS = await api('/api/register', { username: 'v136fam' + RND, password: 'pass123', familyName: '共愿星海家', securityQ: 'Q', securityA: 'A' });
    const PS = regS.token;
    await api('/api/config', { holidayMode: true }, PS);
    const sA = await api('/api/child', { name: '星哥', grade: 'G5' }, PS);
    const sB = await api('/api/child', { name: '辰妹', grade: 'G2' }, PS);
    const bcA = await api('/api/child/bindcode', { childId: sA.childId }, PS);
    const bcB = await api('/api/child/bindcode', { childId: sB.childId }, PS);
    const TA = (await api('/api/bind', { code: bcA.code })).token;
    const TB = (await api('/api/bind', { code: bcB.code })).token;
    await api('/api/pet/select', { speciesId: 'firam' }, TA);
    await api('/api/pet/select', { speciesId: 'luna' }, TB);

    // 1) 投喂写入 feedHistory（含今日）
    const fdS = await api('/api/feed', {}, TA);
    const todayDk = EN.dateKey(new Date());
    ok('v13.6 投喂写入 feedHistory 含今日', fdS.ok && Array.isArray(fdS.state.feedHistory) && fdS.state.feedHistory.includes(todayDk), fdS.state && fdS.state.feedHistory);
    ok('v13.6 首次投喂不触发 comebackEvent', fdS.comebackEvent === null);

    // 2) migrate 单元：旧家庭从账本回填 feedHistory 且 sharedGoal total 重算
    const mockDb = {
      families: {
        fm1: {
          id: 'fm1', rules: { complaint: 50 }, config: { initialIntimacy: 100 },
          ledger: [
            { id: 'l1', childId: 'c1', reason: '每日作业投喂（连续第1天）', ts: '2026-12-01T12:00:00.000Z', delta: 1, xp: 1, reversed: false },
            { id: 'l2', childId: 'c1', reason: '每日作业投喂（连续第2天）', ts: '2026-12-02T12:00:00.000Z', delta: 1, xp: 1, reversed: false },
            { id: 'l3', childId: 'c1', reason: '每日作业投喂（已撤销）', ts: '2026-12-03T12:00:00.000Z', delta: 1, xp: 1, reversed: true }
          ],
          sharedGoal: { id: 'sg1', title: '看电影', target: 50, total: 999, contributions: [{ id: 'sc1', childId: 'c1', childName: '甲', amount: 15 }, { id: 'sc2', childId: 'c2', childName: '乙', amount: 10 }], status: 'active' },
          children: { c1: { id: 'c1', name: '甲', feedDate: '2026-12-05' } }
        }
      }
    };
    ST.migrate(mockDb);
    ok('v13.6 migrate 从未撤销账本回填 feedHistory', JSON.stringify(mockDb.families.fm1.children.c1.feedHistory) === JSON.stringify(['2026-12-01', '2026-12-02', '2026-12-05']), mockDb.families.fm1.children.c1.feedHistory);
    ok('v13.6 migrate 重算 sharedGoal.total 防漂移', mockDb.families.fm1.sharedGoal.total === 25, mockDb.families.fm1.sharedGoal.total);

    // 3) 愿望目标钉选 + 非法 ID 拦截 + 删奖励联动清理
    const badPin = await api('/api/goal/pin', { rewardId: 'not-exist-999' }, TA);
    ok('v13.6 钉选不存在奖励返回 404/error', !!badPin.error);
    const rwAdd = await api('/api/reward', { name: '测试星愿奖', cost: 180, type: 'ticket', desc: '测试' }, PS);
    const testRw = rwAdd.family.rewards.find(r => r.name === '测试星愿奖');
    const pinOk = await api('/api/goal/pin', { rewardId: testRw.id }, TA);
    ok('v13.6 钉选奖励成功', pinOk.ok && pinOk.state.pinnedRewardId === testRw.id);
    await api('/api/reward', { delete: true, id: testRw.id }, PS);
    const meAfterDel = await api('/api/me', {}, TA);
    ok('v13.6 删除奖励自动清理孩子 pinnedRewardId', meAfterDel.pinnedRewardId === null, meAfterDel.pinnedRewardId);

    // 4) 家庭共愿储蓄罐全链路：设立 → 投分 → 超额截断 → 满额拒投 → noUndo 拦截 → PIN 解散退回 → 达成归档
    const sgNoGoal = await api('/api/shared-goal/contribute', { amount: 5 }, TA);
    ok('v13.6 无共愿时投分被拒', !!sgNoGoal.error);
    const sgSet = await api('/api/shared-goal/set', { title: '周末全家电影夜', target: 50, desc: '选片加爆米花' }, PS);
    ok('v13.6 家长设立家庭共愿成功', sgSet.ok && sgSet.family.sharedGoal && sgSet.family.sharedGoal.target === 50 && sgSet.family.sharedGoal.total === 0);
    const intA0 = (await api('/api/me', {}, TA)).intimacy;
    const intB0 = (await api('/api/me', {}, TB)).intimacy;
    const cA1 = await api('/api/shared-goal/contribute', { amount: 30 }, TA);
    ok('v13.6 星哥投 30 分成功且直扣整数', cA1.ok && cA1.contributed === 30 && cA1.state.intimacy === intA0 - 30 && cA1.state.sharedGoal.total === 30, { cA1: cA1.contributed, intA0, now: cA1.state && cA1.state.intimacy });
    // 编辑进行中共愿不允许把目标下调到低于已投金额
    const badLower = await api('/api/shared-goal/set', { title: '周末全家电影夜', target: 20, desc: '' }, PS);
    ok('v13.6 编辑共愿 target 低于已投 total 被拒', !!badLower.error && String(badLower.error).includes('低于'), badLower.error);
    // 辰妹申请投 40，但只剩 20，应自动截断为 20 且 reached=true
    const cB1 = await api('/api/shared-goal/contribute', { amount: 40 }, TB);
    ok('v13.6 辰妹超额投分自动截断至剩余 20', cB1.ok && cB1.contributed === 20 && cB1.reached === true && cB1.state.intimacy === intB0 - 20 && cB1.state.sharedGoal.total === 50, { got: cB1.contributed, total: cB1.state && cB1.state.sharedGoal && cB1.state.sharedGoal.total });
    const cFull = await api('/api/shared-goal/contribute', { amount: 1 }, TA);
    ok('v13.6 共愿满额后拒绝继续投分', !!cFull.error);
    // 账本撤销应拦截 noUndo 共愿投入
    const famSg = await api('/api/family', {}, PS);
    const sgLedger = famSg.ledger.find(l => (l.reason || '').includes('投入家庭共愿'));
    ok('v13.6 共愿投入写入账本且带 noUndo 标记', !!sgLedger && sgLedger.noUndo === true);
    const badUndo = await api('/api/ledger/undo', { ledgerId: sgLedger.id, pin: '1234' }, PS);
    ok('v13.6 撤销共愿投入账目被拦截防双倍退分', !!badUndo.error && String(badUndo.error).includes('解散'), badUndo.error);
    // 解散退回需 PIN
    const badClear = await api('/api/shared-goal/clear', { pin: '9999' }, PS);
    ok('v13.6 解散有分共愿错 PIN 被拒', !!badClear.error);
    const okClear = await api('/api/shared-goal/clear', { pin: '1234' }, PS);
    ok('v13.6 解散共愿成功清空', okClear.ok && okClear.family.sharedGoal === null);
    const intA1 = (await api('/api/me', {}, TA)).intimacy;
    const intB1 = (await api('/api/me', {}, TB)).intimacy;
    ok('v13.6 解散共愿全额原路退回两娃羁绊', intA1 === intA0 && intB1 === intB0, { intA0, intA1, intB0, intB1 });
    // 新建共愿并标记达成 → 归档清除不退分
    await api('/api/shared-goal/set', { title: '露营野餐', target: 10, desc: '' }, PS);
    await api('/api/shared-goal/contribute', { amount: 10 }, TA);
    const ach = await api('/api/shared-goal/achieve', {}, PS);
    ok('v13.6 标记家庭共愿已实现', ach.ok && ach.family.sharedGoal.status === 'achieved');
    const clrAch = await api('/api/shared-goal/clear', {}, PS);
    ok('v13.6 已实现共愿归档清除不退分', clrAch.ok && clrAch.family.sharedGoal === null && (await api('/api/me', {}, TA)).intimacy === intA0 - 10);
    // 兄妹动态流也能看到共愿达成
    const meBAch = await api('/api/me', {}, TB);
    ok('v13.6 comeback/sharedGoal 字段完备', typeof meBAch.comebackCount === 'number' && Array.isArray(meBAch.feedHistory));
  }

  console.log('== 25 v13.7 月结零花钱口径 & 提前支取现金 ==');
  {
    const EN = require('./lib/engine');
    // 1) allowanceView：本月零花钱=上月结算；下月预计=本月羁绊+预计无投诉+基础；旧 allowanceLocked 完全忽略
    const famV = { config: { baseAllowance: 0, pointsToYuan: 1, initialIntimacy: 0 }, rules: { noComplaint: 20 } };
    const kidYouzi = {
      id: 'yz', intimacy: 140, rules: { noComplaint: 20 }, complaints: [],
      allowanceLocked: { amount: 120, monthKey: '2026-11' },
      monthlyReports: [{ monthKey: '2026-11', endIntimacy: 100, noComplaintBonus: 20, finalIntimacy: 120, complained: false }]
    };
    const avY = EN.allowanceView(famV, kidYouzi, new Date('2026-12-25T10:00:00'));
    ok('v13.7 老月报缺字段兼容回退本月零花钱=120', avY.current && avY.current.allowanceYuan === 120 && avY.current.baseAllowance === 0, avY.current);
    ok('v13.7 下月预计=140+20=160 且忽略旧 allowanceLocked 120', avY.next.allowanceYuan === 160 && avY.next.noComplaintBonus === 20, avY.next);
    // 2) 当月有投诉 → 下月预计无投诉奖=0
    const kidComp = { ...kidYouzi, monthlyReports: [], complaints: [{ status: 'active', monthKey: '2026-12' }] };
    const avC = EN.allowanceView(famV, kidComp, new Date('2026-12-25T10:00:00'));
    ok('v13.7 首月未结算 current=null', avC.current === null);
    ok('v13.7 本月有投诉时下月预计无加成=140', avC.next.complained === true && avC.next.noComplaintBonus === 0 && avC.next.allowanceYuan === 140, avC.next);
    // 3) 跨月快照防篡改：结完后再改 baseAllowance/pointsToYuan，本月零花钱仍按快照
    const kidSnap = { id: 'sn', intimacy: 116, xp: 0, level: 5, monthKey: '2026-12', complaints: [], feedStreak: 3, monthlyReports: [] };
    const famSnap = { config: { baseAllowance: 0, pointsToYuan: 1, initialIntimacy: 0 }, rules: { noComplaint: 20 }, ledger: [], children: { sn: kidSnap } };
    EN.ensureMonth(famSnap, kidSnap, new Date('2027-01-01T09:00:00'));
    famSnap.config.baseAllowance = 500;
    famSnap.config.pointsToYuan = 3;
    const avSnap = EN.allowanceView(famSnap, kidSnap, new Date('2027-01-02T09:00:00'));
    ok('v13.7 翻月后本月零花钱按快照136锁定不受改配置影响', avSnap.current && avSnap.current.monthKey === '2026-12' && avSnap.current.allowanceYuan === 136, avSnap.current);
    ok('v13.7 翻月后下月预计按新配置估算(500+(0+20)×3=560)', avSnap.next.allowanceYuan === 560, avSnap.next);
    // 4) 提前支取奖励配置校验 + 120扣分得100现金 + 同月可再兑 + 账本含折损
    const rReg7 = await api('/api/register', { username: 'v137_' + Date.now(), password: 'password123', familyName: '零花钱测试家' });
    const P7 = rReg7.token;
    const k7 = await api('/api/child', { name: '小柚', grade: '初二' }, P7);
    const id7 = k7.childId || (k7.child && k7.child.id);
    const bc7 = await api('/api/child/bindcode', { childId: id7 }, P7);
    const T7 = (await api('/api/bind', { code: bc7.code })).token;
    await api('/api/config', { baseAllowance: 0, initialIntimacy: 0 }, P7);
    await api('/api/manual', { childId: id7, delta: 260, reason: '测试攒分' }, P7);
    const badCashHi = await api('/api/reward', { name: '非法现金', cost: 120, cashAmount: 150, type: 'cash' }, P7);
    ok('v13.7 cashAmount > cost 被拒', !!badCashHi.error);
    const badCashZero = await api('/api/reward', { name: '零现金', cost: 120, cashAmount: 0, type: 'cash' }, P7);
    ok('v13.7 cashAmount <= 0 被拒', !!badCashZero.error);
    const addCashOk = await api('/api/reward', { name: '提前支取100', cost: 120, cashAmount: 100, type: 'cash', desc: '急用兑现' }, P7);
    const rw120 = addCashOk.family.rewards.find(x => x.name === '提前支取100');
    ok('v13.7 新增 120→100 提前支取奖励成功', addCashOk.ok && rw120 && rw120.cashAmount === 100, rw120);
    // 同月连兑两次（每次扣120得100，共扣240，剩20）
    const d1 = await api('/api/redeem', { rewardId: rw120.id }, T7);
    const d2 = await api('/api/redeem', { rewardId: rw120.id }, T7);
    ok('v13.7 同月可多次提前支取(不再限一次)', d1.ok && d2.ok && d2.state.intimacy === 120 && !d2.state.allowanceLocked, { int: d2.state && d2.state.intimacy, locked: d2.state && d2.state.allowanceLocked });
    // 注意初始自带 initialIntimacy=100 → +260=360，扣两次120剩120；下月预计=基础0+(120+无投诉100)=220
    ok('v13.7 提前支取后下月预计按剩余羁绊120+无投诉100=220', d2.state.nextAllowance === 220, d2.state.allowanceSummary);
    const fam7 = await api('/api/family', {}, P7);
    const cashLg = (fam7.ledger || []).find(l => l.reason && l.reason.includes('提前支取 ¥100') && l.reason.includes('折损 20'));
    ok('v13.7 账本记录提前支取 ¥100 与折损 20', !!cashLg, cashLg && cashLg.reason);
    const rep7 = await api('/api/report', {}, P7);
    ok('v13.7 微信月报输出本月零花钱与下月预计', rep7.ok && rep7.text.includes('本月零花钱') && rep7.text.includes('下月预计'), rep7.text);
    // 5) 版本与盲审回归：APP_VERSION 同步 v13.8 APK(15/v13.8)、兑换账目禁止撤销防双付、cashAmount:null 拒 400、汇率联动校验、手动结算防跨月重结
    const avNow = await fetch(B + '/api/appversion').then(r => r.json());
    ok('v13.8 APP_VERSION 与 v13.8 APK 一致(15/v13.8)', avNow.ok && avNow.versionCode === 15 && avNow.versionName === 'v13.8', avNow);
    const cashLgUndo = await api('/api/ledger/undo', { ledgerId: cashLg.id, pin: '1234' }, P7);
    ok('v13.7 兑换账目禁止直接撤销防双付', !!cashLgUndo.error && cashLgUndo.error.includes('兑换'), cashLgUndo);
    const badCashNull = await api('/api/reward', { name: '空现金', cost: 120, cashAmount: null, type: 'cash' }, P7);
    ok('v13.7 cashAmount:null 返回 400 错误', !!badCashNull.error);
    await api('/api/config', { pointsToYuan: 0.5 }, P7);
    const badCashRate = await api('/api/reward', { name: '超汇率现金', cost: 120, cashAmount: 100, type: 'cash' }, P7);
    ok('v13.7 汇率0.5时 120分月底仅值¥60，填¥100被拒', !!badCashRate.error, badCashRate);
    // 手动提前结 2026-12 后跨月到 2027-01 不重复生成第二条 2026-12 月报
    const kidM = { id: 'km', name: '防重娃', intimacy: 100, xp: 0, level: 2, pet: { speciesId: 'volt', nickname: '小电', stats: { str: 1, agi: 1, int: 1, vit: 1, luk: 1 }, freePoints: 0, skills: [], maxHpBonus: 0 }, monthKey: null, complaints: [], feedStreak: 0, monthlyReports: [] };
    const famM = { config: { baseAllowance: 0, pointsToYuan: 1, initialIntimacy: 0 }, rules: { noComplaint: 20 }, ledger: [], children: { km: kidM } };
    EN.ensureMonth(famM, kidM, new Date('2026-12-25T09:00:00'));
    EN.ensureMonth(famM, kidM, new Date('2027-01-01T09:00:00'));
    ok('v13.7 手动提前结算后翻月不重复生成同月月报', kidM.monthlyReports.filter(x => x.monthKey === '2026-12').length === 1 && kidM.xp === 20, { cnt: kidM.monthlyReports.length, xp: kidM.xp });
    // 暂停计跨月停留在 2026-11 时 isPrevMonth === false
    const avPause = EN.allowanceView(famV, kidYouzi, new Date('2027-01-05T10:00:00'));
    ok('v13.7 暂停计跨月时上上月月报 isPrevMonth=false', avPause.current && avPause.current.isPrevMonth === false, avPause.current);
    // 6) A/B 五项回归单测
    // A2: /api/redeem 已移出 local.js 离线队列，强制直连云端
    const localSrc = fs.readFileSync(path.join(__dirname, 'public', 'lib', 'local.js'), 'utf8');
    ok('v13.7 A2 /api/redeem 已移出离线队列与本地 handler', !localSrc.includes("'/api/redeem'"));
    // A3: monthSummary 按本地自然日计算：
    //   1) 任意宿主时区（含 CI 的 UTC）下，构造宿主本地 2027-01-01 00:30 与 2026-12-15 08:00 校验跨月切分；
    //   2) 额外在子进程 TZ=Asia/Shanghai 下实测 2026-12-31T20:00:00.000Z（UTC 仍在 12-31，东八区已入 01-01）必须被排除出 2026-12
    const tzKid = { id: 'tz1', name: '时区娃', intimacy: 100, xp: 0, level: 2, pet: { speciesId: 'volt', nickname: '小电', stats: { str: 1, agi: 1, int: 1, vit: 1, luk: 1 }, freePoints: 0, skills: [], maxHpBonus: 0 }, monthKey: '2026-12', complaints: [], feedStreak: 0, monthlyReports: [] };
    const tzFam = { config: { baseAllowance: 0, pointsToYuan: 1, initialIntimacy: 0 }, rules: { noComplaint: 20 }, children: { tz1: tzKid }, ledger: [
      { id: 'tzl1', childId: 'tz1', ts: new Date(2027, 0, 1, 0, 30, 0).toISOString(), delta: 50, xp: 50, reversed: false },
      { id: 'tzl2', childId: 'tz1', ts: new Date(2026, 11, 15, 8, 0, 0).toISOString(), delta: 30, xp: 30, reversed: false }
    ] };
    EN.ensureMonth(tzFam, tzKid, new Date(2027, 0, 1, 10, 0, 0));
    const tzSum = tzKid.monthlyReports[0] && tzKid.monthlyReports[0].summary;
    ok('v13.7 A3 monthSummary 按本地时区排除跨月账目(全时区稳定)', tzSum && tzSum.intimacyDelta === 30 && tzSum.entries === 1, tzSum);
    const { spawnSync } = require('child_process');
    const tzSub = spawnSync(process.execPath, ['-e', [
      "const EN = require('./lib/engine');",
      "const k = { id: 'tzs', name: '东八娃', intimacy: 100, xp: 0, level: 2, pet: { speciesId: 'volt', nickname: '小电', stats: { str: 1, agi: 1, int: 1, vit: 1, luk: 1 }, freePoints: 0, skills: [], maxHpBonus: 0 }, monthKey: '2026-12', complaints: [], feedStreak: 0, monthlyReports: [] };",
      "const f = { config: { baseAllowance: 0, pointsToYuan: 1, initialIntimacy: 0 }, rules: { noComplaint: 20 }, children: { tzs: k }, ledger: [{ id: 'a', childId: 'tzs', ts: '2026-12-31T20:00:00.000Z', delta: 50, xp: 50, reversed: false }, { id: 'b', childId: 'tzs', ts: '2026-12-15T08:00:00.000Z', delta: 30, xp: 30, reversed: false }] };",
      "EN.ensureMonth(f, k, new Date('2027-01-01T10:00:00+08:00'));",
      "console.log(JSON.stringify(k.monthlyReports[0].summary));"
    ].join(' ')], { cwd: __dirname, env: Object.assign({}, process.env, { TZ: 'Asia/Shanghai' }), encoding: 'utf8' });
    let tzSubSum = null;
    try { tzSubSum = JSON.parse(String(tzSub.stdout || '').trim()); } catch (_) {}
    ok('v13.7 A3 子进程 TZ=Asia/Shanghai 排除 2026-12-31T20:00Z 跨月账目', tzSub.status === 0 && tzSubSum && tzSubSum.intimacyDelta === 30 && tzSubSum.entries === 1, tzSubSum || tzSub.stderr);
    // B4a: 触底扣分后取消投诉/撤销账目不白赚差额
    const kPoor = await api('/api/child', { name: '小穷', grade: 'G3' }, P7);
    const idPoor = kPoor.childId || (kPoor.child && kPoor.child.id);
    await api('/api/config', { initialIntimacy: 0 }, P7);
    await api('/api/manual', { childId: idPoor, delta: 20, reason: '初始20' }, P7);
    const cpPoor = await api('/api/complaint', { childId: idPoor, source: 'teacher', delta: 50, reason: '触底测试' }, P7);
    const bal0 = cpPoor.family.children.find(x => x.id === idPoor).intimacy;
    const ccPoor = await api('/api/complaint/cancel', { childId: idPoor, recId: cpPoor.complaintId }, P7);
    const balAfterCancel = ccPoor.family.children.find(x => x.id === idPoor).intimacy;
    ok('v13.7 B4a 余额20扣50归0，取消投诉仅退20不白赚30', bal0 === 0 && balAfterCancel === 20, { bal0, balAfterCancel });
    const manNeg = await api('/api/manual', { childId: idPoor, delta: -50, reason: '手动触底' }, P7);
    const lgNeg = manNeg.family.ledger.find(l => l.childId === idPoor && l.reason.includes('手动触底'));
    const undoNeg = await api('/api/ledger/undo', { ledgerId: lgNeg.id, pin: '1234' }, P7);
    const balAfterUndo = undoNeg.family.children.find(x => x.id === idPoor).intimacy;
    ok('v13.7 B4a 余额20手动扣50归0，撤销仅退20不白赚30', balAfterUndo === 20, { balAfterUndo });
    // B4b: 觉醒+神兽倍率下原路退回不走加成
    const dragonKid = { id: 'dr', intimacy: 100, level: 22, pet: { speciesId: 'dragon' } };
    const dAct = EN.addIntimacy(dragonKid, -50);
    const dBack = EN.addIntimacy(dragonKid, Math.abs(dAct), { raw: true });
    ok('v13.7 B4b 觉醒神兽原路退回50不走8%倍率', dAct === -50 && dBack === 50 && dragonKid.intimacy === 100, { dAct, dBack, int: dragonKid.intimacy });
    // B5a: 月中提前结算后新记投诉，跨月自动顺延进新月并保留 active
    const kidEarly = { id: 'ke', name: '顺延娃', intimacy: 100, xp: 0, level: 2, pet: { speciesId: 'volt', nickname: '小电', stats: { str: 1, agi: 1, int: 1, vit: 1, luk: 1 }, freePoints: 0, skills: [], maxHpBonus: 0 }, monthKey: null, complaints: [], feedStreak: 0, monthlyReports: [] };
    const famEarly = { config: { baseAllowance: 0, pointsToYuan: 1, initialIntimacy: 0 }, rules: { noComplaint: 20 }, ledger: [], children: { ke: kidEarly } };
    EN.ensureMonth(famEarly, kidEarly, new Date('2026-12-25T09:00:00'));
    kidEarly.complaints.push({ id: 'cpe1', src: 'teacher', delta: 20, actualDelta: 20, ts: new Date('2026-12-26T10:00:00').toISOString(), monthKey: '2026-12', status: 'active' });
    EN.ensureMonth(famEarly, kidEarly, new Date('2027-01-01T09:00:00'));
    ok('v13.7 B5a 提前结算后的新投诉跨月自动顺延至2027-01', kidEarly.complaints[0].status === 'active' && kidEarly.complaints[0].monthKey === '2027-01', kidEarly.complaints[0]);
    // B5b: complaintEdit 拒绝修改已取消/归档投诉
    const badEditArchived = await api('/api/complaint/edit', { childId: idPoor, recId: cpPoor.complaintId, delta: 10 }, P7);
    ok('v13.7 B5b 已取消/归档投诉禁止修改', !!badEditArchived.error, badEditArchived);
    // A1: 确认各改分入口均有 ensureMonth 前置（源码级校验 + 运行无异常）
    const srvSrc = fs.readFileSync(path.join(__dirname, 'server.js'), 'utf8');
    const hasApproveEM = /async approve\([\s\S]{0,400}engine\.ensureMonth\(f, c\)/.test(srvSrc);
    const hasManualEM = /async manual\([\s\S]{0,250}engine\.ensureMonth\(f, c\)/.test(srvSrc);
    const hasCompEM = /async complaint\([\s\S]{0,250}engine\.ensureMonth\(f, c\)/.test(srvSrc);
    const hasRedeemEM = /async redeem\([\s\S]{0,250}engine\.ensureMonth\(f, c\)/.test(srvSrc);
    const hasSgEM = /async sharedGoalContribute\([\s\S]{0,250}engine\.ensureMonth\(f, c\)/.test(srvSrc);
    ok('v13.7 A1 五大改分入口均已前置 ensureMonth', hasApproveEM && hasManualEM && hasCompEM && hasRedeemEM && hasSgEM, { hasApproveEM, hasManualEM, hasCompEM, hasRedeemEM, hasSgEM });
    // 7) 盲审第 2 轮回归：投诉账目禁撤防双退 + 触底投诉仅改备注不误补扣
    const cpNoUndo = await api('/api/complaint', { childId: idPoor, source: 'teacher', delta: 50, reason: '防双退' }, P7);
    const cpLg = cpNoUndo.family.ledger.find(l => l.childId === idPoor && l.reason.includes('防双退'));
    const cpUndoTry = await api('/api/ledger/undo', { ledgerId: cpLg.id, pin: '1234' }, P7);
    ok('v13.7 投诉账目禁止直接撤销防双退分', cpLg && cpLg.noUndo === true && !!cpUndoTry.error && cpUndoTry.error.includes('投诉'), cpUndoTry);
    // 余额 0，刚才触底 actualDelta=0；先给孩子攒 30 分，再仅修改投诉事由（delta 仍传 50）→ 不得误扣这 30 分
    await api('/api/manual', { childId: idPoor, delta: 30, reason: '新攒30' }, P7);
    const cpEditNote = await api('/api/complaint/edit', { childId: idPoor, recId: cpNoUndo.complaintId, delta: 50, reason: '改错别字' }, P7);
    const balAfterNote = cpEditNote.family.children.find(x => x.id === idPoor).intimacy;
    ok('v13.7 触底投诉仅改事由(delta未变)不误补扣新分', balAfterNote === 30, { balAfterNote });
    // feed 账目带 actualDelta
    const hasFeedAct = /每日作业投喂[\s\S]{0,80}actualDelta:\s*actFeed/.test(srvSrc) && /连续打卡[\s\S]{0,80}actualDelta:\s*actBonus/.test(srvSrc);
    ok('v13.7 feed 投喂与连签账目均记录 actualDelta', hasFeedAct);

    // 8) 财务全链路一致性深度审计回归（对冲防再撤 / 提前结算锁旧账 / 复式守恒 / 补齐入口 ensureMonth）
    // 8a: 给小穷绑定并选灵伴后测试：撤销对冲行带 isUndo+noUndo+undoOf+负向 xp 且禁止二次撤销
    const bcPoor = await api('/api/child/bindcode', { childId: idPoor }, P7);
    const TPoor = (await api('/api/bind', { code: bcPoor.code })).token;
    await api('/api/pet/select', { speciesId: 'volt' }, TPoor);
    const manUndo1 = await api('/api/manual', { childId: idPoor, delta: 40, reason: '防再撤原账' }, P7);
    const origLg1 = manUndo1.family.ledger.find(l => l.childId === idPoor && l.reason.includes('防再撤原账'));
    const undoRes1 = await api('/api/ledger/undo', { ledgerId: origLg1.id, pin: '1234' }, P7);
    const undoRow1 = undoRes1.family.ledger.find(l => l.undoOf === origLg1.id);
    ok('v13.7.1 撤销对冲行带 noUndo/isUndo/undoOf 与负向 xp', undoRes1.ok && undoRow1 && undoRow1.noUndo === true && undoRow1.isUndo === true && undoRow1.xp === -40, undoRow1);
    const undoTwice = await api('/api/ledger/undo', { ledgerId: undoRow1.id, pin: '1234' }, P7);
    ok('v13.7.1 撤销对冲行禁止二次撤销', !!undoTwice.error && undoTwice.error.includes('对冲'), undoTwice);

    // 8b: monthSummary 复式会计守恒（正常撤销归零 / 触底撤销账实守恒 / 触底投诉取消归零 / 旧数据无 undoOf 不双扣）
    const accKid = { id: 'ac1', name: '会计娃', intimacy: 0, xp: 0, level: 1, pet: { speciesId: 'volt', nickname: '小电', stats: { str: 1, agi: 1, int: 1, vit: 1, luk: 1 }, freePoints: 0, skills: [], maxHpBonus: 0 }, monthKey: '2026-12', complaints: [], feedStreak: 0, monthlyReports: [] };
    const accFam = { config: { baseAllowance: 0, pointsToYuan: 1, initialIntimacy: 0 }, rules: { noComplaint: 0 }, children: { ac1: accKid }, ledger: [
      // 正常 +50 后全额撤销 -50 → 净变动 0
      { id: 'a1', childId: 'ac1', ts: new Date(2026, 11, 5, 10, 0).toISOString(), delta: 50, actualDelta: 50, xp: 50, reversed: true },
      { id: 'a2', childId: 'ac1', ts: new Date(2026, 11, 5, 10, 5).toISOString(), delta: -50, actualDelta: -50, xp: -50, reversed: false, isUndo: true, noUndo: true, undoOf: 'a1', reason: '撤销：a1' },
      // +50 后消费 -40，再撤销原 +50 触底仅扣 -10 → 真实净变动 50 - 40 - 10 = 0
      { id: 'b1', childId: 'ac1', ts: new Date(2026, 11, 6, 10, 0).toISOString(), delta: 50, actualDelta: 50, xp: 50, reversed: true },
      { id: 'b2', childId: 'ac1', ts: new Date(2026, 11, 6, 10, 2).toISOString(), delta: -40, actualDelta: -40, xp: 0, reversed: false },
      { id: 'b3', childId: 'ac1', ts: new Date(2026, 11, 6, 10, 5).toISOString(), delta: -10, actualDelta: -10, xp: -50, reversed: false, isUndo: true, noUndo: true, undoOf: 'b1', reason: '撤销：b1' },
      // 余额 20 投诉 -50（实扣 -20）+ 取消投诉退回 +20 → 净变动 0
      { id: 'c1', childId: 'ac1', ts: new Date(2026, 11, 7, 10, 0).toISOString(), delta: -50, actualDelta: -20, xp: 0, reversed: false, noUndo: true },
      { id: 'c2', childId: 'ac1', ts: new Date(2026, 11, 7, 10, 5).toISOString(), delta: 20, actualDelta: 20, xp: 0, reversed: false, noUndo: true },
      // 历史旧数据：reversed=true + 无 undoOf 的旧「撤销：」行 → 均跳过不双扣
      { id: 'd1', childId: 'ac1', ts: new Date(2026, 11, 8, 10, 0).toISOString(), delta: 30, xp: 30, reversed: true },
      { id: 'd2', childId: 'ac1', ts: new Date(2026, 11, 8, 10, 5).toISOString(), delta: -30, xp: 0, reversed: false, reason: '撤销：旧手动加分' },
      // 唯一真实有效正收入 +25
      { id: 'e1', childId: 'ac1', ts: new Date(2026, 11, 9, 10, 0).toISOString(), delta: 25, actualDelta: 25, xp: 25, reversed: false }
    ] };
    EN.ensureMonth(accFam, accKid, new Date(2027, 0, 1, 10, 0));
    const accSum = accKid.monthlyReports[0] && accKid.monthlyReports[0].summary;
    ok('v13.7.1 monthSummary 复式守恒(撤销归零/触底守恒/旧数据不双扣=净+25)', accSum && accSum.intimacyDelta === 25 && accSum.xpDelta === 25, accSum);

    // 8c: 提前手动结算后，禁止撤销结算前旧账，允许撤销结算后新账，且微信月报按实扣计算
    const regAud = await api('/api/register', { username: 'v137aud_' + Date.now(), password: 'password123', familyName: '审计测试家' });
    const PA = regAud.token;
    const ka = await api('/api/child', { name: '小审', grade: 'G4' }, PA);
    const idA = ka.childId || (ka.child && ka.child.id);
    await api('/api/config', { initialIntimacy: 0, baseAllowance: 0 }, PA);
    // 先清零初始 100（新建孩子带默认 initialIntimacy=100）→ 扣到 20，再测触底投诉 + 取消投诉后微信月报净额
    await api('/api/manual', { childId: idA, delta: -80, reason: '调至20' }, PA);
    const cpA = await api('/api/complaint', { childId: idA, source: 'teacher', delta: 50, reason: '月报实扣测试' }, PA);
    await api('/api/complaint/cancel', { childId: idA, recId: cpA.complaintId }, PA);
    const repA = await api('/api/report', {}, PA);
    // 本月收支应为 +20 -100（-80 和实扣 -20，绝不是 -80 + -50 = -130！）
    ok('v13.7.1 微信月报按实扣统计(本月 +20 -100 而非 -130)', repA.ok && repA.text.includes('本月 +20 -100'), repA.text);
    // 记录一笔结算前账目 → 手动提前结算 → 尝试撤销结算前账目应被拒
    const preSettle = await api('/api/manual', { childId: idA, delta: 35, reason: '结算前旧账' }, PA);
    const preLg = preSettle.family.ledger.find(l => l.childId === idA && l.reason.includes('结算前旧账'));
    await new Promise(r => setTimeout(r, 20));
    const stEarly = await api('/api/settle/month', { pin: '1234' }, PA);
    ok('v13.7.1 提前手动结算成功且 currentAllowance 带 settledAt', stEarly.ok && !!stEarly.family.children[0].currentAllowance.settledAt, stEarly.family && stEarly.family.children[0].currentAllowance);
    // 盲审 Fatal 回归：手动提前结算生成的月报存档 summary 必须如实统计当月收支（-80 -20 +20 +35 = -45，绝非全 0）
    const monEarly = await api('/api/monthly', { childId: idA }, PA);
    const earlyRep = monEarly.ok && monEarly.children[0] && monEarly.children[0].reports[0];
    ok('v13.7.1 手动提前结算月报 summary 账实守恒(intimacyDelta=-45, entries=4，绝非全0)', earlyRep && earlyRep.summary && earlyRep.summary.intimacyDelta === -45 && earlyRep.summary.entries === 4, earlyRep && earlyRep.summary);
    const undoPre = await api('/api/ledger/undo', { ledgerId: preLg.id, pin: '1234' }, PA);
    ok('v13.7.1 提前结算前的当月账目禁止事后撤销', !!undoPre.error && undoPre.error.includes('提前结算'), undoPre);
    await new Promise(r => setTimeout(r, 20));
    const postSettle = await api('/api/manual', { childId: idA, delta: 15, reason: '结算后新账' }, PA);
    const postLg = postSettle.family.ledger.find(l => l.childId === idA && l.reason.includes('结算后新账'));
    // 盲审 Important 回归：暂停计期间允许撤销扣分(退分)，禁止撤销加分(扣分)
    await api('/api/pause', { childId: idA, on: true }, PA);
    const undoPlusPaused = await api('/api/ledger/undo', { ledgerId: postLg.id, pin: '1234' }, PA);
    ok('v13.7.1 暂停计期间禁止撤销加分(倒扣余额被拦截)', !!undoPlusPaused.error && undoPlusPaused.error.includes('暂停计'), undoPlusPaused);
    await api('/api/pause', { childId: idA, on: false }, PA);
    const postNeg = await api('/api/manual', { childId: idA, delta: -5, reason: '结算后扣5' }, PA);
    const postNegLg = postNeg.family.ledger.find(l => l.childId === idA && l.reason.includes('结算后扣5'));
    await api('/api/pause', { childId: idA, on: true }, PA);
    const undoNegPaused = await api('/api/ledger/undo', { ledgerId: postNegLg.id, pin: '1234' }, PA);
    ok('v13.7.1 暂停计期间允许撤销扣分(原路退分放行)', undoNegPaused.ok && undoNegPaused.family.children[0].intimacy === 15, undoNegPaused);
    await api('/api/pause', { childId: idA, on: false }, PA);
    const undoPost = await api('/api/ledger/undo', { ledgerId: postLg.id, pin: '1234' }, PA);
    ok('v13.7.1 提前结算之后新记账目仍可正常撤销', undoPost.ok && undoPost.family.children[0].intimacy === 0, undoPost);

    // 8d: 盲审 Important 回归：hungerCheck 触底实扣记 actualDelta/after；recordBossKill 记 actualDelta；settleMonth/report 前置 ensureMonth
    const hKid = { id: 'hk', name: '饥饿娃', intimacy: 3, xp: 0, level: 2, pet: { speciesId: 'volt', nickname: '小电', stats: { str: 1, agi: 1, int: 1, vit: 1, luk: 1 }, freePoints: 0, skills: [], maxHpBonus: 0 }, feedDate: '2026-12-01', hungerPenaltyDate: '', fainted: false, pausedAt: null };
    const hFam = { config: { absenceMode: 'strict', holidayMode: false }, ledger: [], children: { hk: hKid } };
    EN.hungerCheck(hFam, hKid, new Date('2026-12-04T10:00:00'));
    ok('v13.7.1 hungerCheck 严格模式触底实扣记录 actualDelta=-3 与 after=0', hFam.ledger[0] && hFam.ledger[0].actualDelta === -3 && hFam.ledger[0].after === 0, hFam.ledger[0]);
    const BT = require('./lib/battle');
    const bKid = { id: 'bk', name: '首杀神兽娃', intimacy: 100, xp: 1500, level: 22, pet: { speciesId: 'dragon', nickname: '曜天' }, pokedexKills: {}, pokedexSeen: {} };
    const bFam = { ledger: [], children: { bk: bKid } };
    BT.recordBossKill(bFam, bKid, 'boss_mount', '崩山熊霸');
    ok('v13.7.1 recordBossKill 账本记录 actualDelta', bFam.ledger[0] && typeof bFam.ledger[0].actualDelta === 'number' && bFam.ledger[0].actualDelta === bKid.intimacy - 100, bFam.ledger[0]);

    const hasSgClearEM = /async sharedGoalClear\([\s\S]{0,900}engine\.ensureMonth\(f, kid\)/.test(srvSrc);
    const hasUndoEM = /async ledgerUndo\([\s\S]{0,1200}engine\.ensureMonth\(f, c\)/.test(srvSrc);
    const hasBattleStartEM = /async battleStart\([\s\S]{0,250}engine\.ensureMonth\(f, me\)/.test(srvSrc);
    const hasBattleFinishEM = /async battleFinish\([\s\S]{0,250}engine\.ensureMonth\(f, c\)/.test(srvSrc);
    const hasAdvEM = /async adventureExplore\([\s\S]{0,250}engine\.ensureMonth\(f, c\)/.test(srvSrc);
    const hasSettlePreEM = /async settleMonth\([\s\S]{0,400}engine\.ensureMonth\(f, c\);[\s\S]{0,200}c\.monthKey = null;/.test(srvSrc);
    const hasReportEM = /async report\([\s\S]{0,300}engine\.ensureMonth\(f, c\)/.test(srvSrc);
    ok('v13.7.1 全量改分/退分/结算/月报入口均已前置 ensureMonth', hasSgClearEM && hasUndoEM && hasBattleStartEM && hasBattleFinishEM && hasAdvEM && hasSettlePreEM && hasReportEM, { hasSgClearEM, hasUndoEM, hasBattleStartEM, hasBattleFinishEM, hasAdvEM, hasSettlePreEM, hasReportEM });
  }

  console.log(`\n========== 结果：${pass} 通过 / ${fail} 失败 ==========`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('测试崩溃:', e); process.exit(1); });
