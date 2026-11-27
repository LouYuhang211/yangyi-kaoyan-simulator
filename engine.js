(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./events.js'));
  else root.Yangyi = factory(root.YangyiEvents);
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Events) {
  'use strict';
  const VERSION = 1, EXAM_DAY = 352, TARGET = 435;
  const TOPICS = ['口腔解剖', '组织病理', '口腔内科', '颌面外科', '口腔修复', '口腔正畸'];
  const KEYS = ['dental', 'english', 'politics', 'review', 'clinic', 'relate', 'rest'];
  const MILESTONES = [0, 59, 120, 181, 243, 304, 334, EXAM_DAY];
  const clamp = (v, low = 0, high = 100) => Math.min(high, Math.max(low, v));
  const clone = value => JSON.parse(JSON.stringify(value));
  function random(s) { s.rng = (Math.imul(1664525, s.rng) + 1013904223) >>> 0; return s.rng / 4294967296; }
  function date(day) {
    const d = new Date(Date.UTC(2027, 0, 1 + day));
    return { month: d.getUTCMonth() + 1, day: d.getUTCDate(), text: (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日' };
  }
  function phase(s) {
    if (s.day >= 304) return { name: '实习与冲刺', short: '冲刺期', base: 14, duty: 42, note: '考核与冲刺并行，优先守住会拿的分。' };
    if (s.day >= 243) return { name: '实习与强化', short: '强化期', base: 13, duty: 45, note: '政治提速、真题训练和专业复盘开始抢时间。' };
    if (s.day >= 120) return { name: '口腔实习', short: '口腔实习', base: 12, duty: 48, note: '跟诊、记录、复盘之后，学习时间更碎了。' };
    if (s.day >= 59) return { name: '临床轮转', short: '临床实习', base: 14, duty: 42, note: '白天属于科室，备考要学会在有限的格子里发生。' };
    return { name: '基础备考', short: '基础期', base: 24, duty: 0, note: '实习还没开始，这是搭基础、练方法的窗口。' };
  }
  function period(s) {
    const boundary = MILESTONES.find(d => d > s.day) || EXAM_DAY;
    const end = Math.min(s.day + 7, boundary, EXAM_DAY), days = Math.max(0, end - s.day);
    const p = phase(s), base = Math.floor(p.base * days / 7);
    const fatigueLoss = s.fatigue >= 75 ? 1 : 0;
    const supportGain = s.day >= 59 && s.support >= 80 ? 1 : 0;
    return { end, days, base, fatigueLoss, supportGain, duty: Math.round(p.duty * days / 7),
      budget: Math.max(1, base + s.timeDelta - s.timeDebt - fatigueLoss + supportGain), phase: p };
  }
  function efficiency(s) {
    return clamp((0.48 + 0.52 * s.energy / 100) * (1 - Math.max(0, s.stress - 40) * 0.006) *
      (1 - s.fatigue * 0.0045) * (1 + s.habit * 0.008), 0.20, 1.08);
  }
  function average(s) { return s.topics.reduce((a, b) => a + b, 0) / TOPICS.length; }
  function estimatedScore(s) {
    const skill = s.practice / 100;
    return {
      english: Math.round(clamp(12 + s.english * 0.76 + skill * 10, 0, 100)),
      politics: Math.round(clamp(12 + s.politics * 0.77 + skill * 7, 0, 100)),
      dental: Math.round(clamp(33 + average(s) * 2.42 + skill * 22, 0, 300))
    };
  }
  function total(score) { return score.english + score.politics + score.dental; }
  function goals(s, score = estimatedScore(s)) {
    const weakest = Math.min.apply(null, s.topics);
    return [
      { label: '模拟总分', value: total(score), target: TARGET, unit: '分' },
      { label: '英语', value: score.english, target: 72, unit: '分' },
      { label: '政治', value: score.politics, target: 70, unit: '分' },
      { label: '口腔综合', value: score.dental, target: 255, unit: '分' },
      { label: '最弱专业模块', value: Math.floor(weakest), target: 72, unit: '%' },
      { label: '真题与迁移能力', value: Math.floor(s.practice), target: 80, unit: '%' },
      { label: '实习评价', value: Math.floor(s.clinic), target: 60, unit: '%' }
    ].map(g => Object.assign(g, { done: g.value >= g.target }));
  }
  function stabilize(s) {
    ['energy', 'stress', 'fatigue', 'support', 'clinic', 'english', 'politics', 'practice'].forEach(k => { s[k] = clamp(s[k]); });
    s.habit = clamp(s.habit, 0, 10);
    s.topics = s.topics.map(v => clamp(v));
    s.money = Math.round(s.money);
    return s;
  }
  function apply(s, fx) {
    Object.keys(fx || {}).forEach(k => {
      const value = fx[k];
      if (k === 'dental') s.topics = s.topics.map(v => v + value * (value > 0 ? 1 - v / 150 : 1));
      else if (k === 'time') s.timeDelta += value;
      else if (k in s && typeof s[k] === 'number') s[k] += value;
    });
    return stabilize(s);
  }
  function drawEvent(s) {
    if (Events.fixed[s.day]) return clone(Events.fixed[s.day]);
    let eligible = Events.pool.filter(e => (e.minDay === undefined || s.day >= e.minDay) && (e.maxDay === undefined || s.day < e.maxDay) &&
      (!e.when || (e.when === 'isolated' && s.support < 42) || (e.when === 'fatigued' && s.fatigue >= 60) || (e.when === 'anxious' && s.stress >= 70)));
    const recent = s.recentEvents.slice(-10), fresh = eligible.filter(e => !recent.includes(e.id));
    if (fresh.length) eligible = fresh;
    return clone(eligible[Math.floor(random(s) * eligible.length)]);
  }
  function create(seed) {
    const chosen = (Number(seed) >>> 0) || ((Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0) || 1;
    const s = { version: VERSION, seed: chosen, rng: chosen, day: 0, turn: 1, stage: 'planning', energy: 78, stress: 31, fatigue: 14, support: 58, clinic: 70, money: 1600,
      english: 19, politics: 9, topics: [17, 15, 20, 16, 18, 13], practice: 8, habit: 0, timeDebt: 0, timeDelta: 0,
      crisisWeeks: 0, recentEvents: [], journal: [], history: [], examStep: 0, examBonus: { english: 0, politics: 0, dental: 0 }, final: null, event: null };
    s.event = drawEvent(s);
    apply(s, s.event.impact);
    return s;
  }
  function chooseEvent(state, choiceIndex) {
    if (state.stage !== 'planning' || !state.event) throw Error('本轮没有待处理的事件。');
    const s = clone(state), ev = s.event, choice = ev.choices[choiceIndex];
    if (!choice) throw Error('请选择有效的处理方式。');
    if (choice.effects.money < 0 && s.money + choice.effects.money < 0) throw Error('余额不足，换一种处理方式。');
    apply(s, choice.effects);
    s.journal.push({ day: s.day, type: 'event', title: ev.title, text: choice.after, choice: choice.text });
    s.recentEvents.push(ev.id);
    s.recentEvents = s.recentEvents.slice(-16);
    s.event = null;
    return s;
  }
  function budget(s, overtime = false) { return period(s).budget + (overtime ? Math.min(2, Math.ceil(period(s).days / 3)) : 0); }
  function preset(s, style = 'balanced', overtime = false) {
    const n = budget(s, overtime), active = s.day >= 59;
    const p = { dental: 0, english: 0, politics: 0, review: 0, clinic: 0, relate: 0, rest: 0 };
    p.rest = Math.min(n, Math.max(1, Math.round(n * (style === 'recover' ? 0.56 : 0.23))));
    if (active && n - p.rest >= 3) p.clinic = 1;
    let left = n - p.rest - p.clinic;
    const order = style === 'specialty' ? ['dental', 'dental', 'english', 'dental', 'review', 'politics', 'dental'] :
      s.day >= 243 ? ['dental', 'english', 'politics', 'review', 'dental', 'politics', 'english'] :
      ['dental', 'english', 'dental', 'review', 'dental', 'english', 'politics'];
    for (let i = 0; i < left; i++) p[order[i % order.length]]++;
    return p;
  }
  function validatePlan(s, plan, overtime) {
    if (s.stage !== 'planning' || s.event) throw Error('先处理本轮事件，再安排时间。');
    KEYS.forEach(k => { if (!Number.isInteger(plan[k]) || plan[k] < 0) throw Error('时间格必须是非负整数。'); });
    if (KEYS.reduce((n, k) => n + plan[k], 0) > budget(s, overtime)) throw Error('安排超过了本轮可用时间。');
    if (s.day < 59 && plan.clinic > 0) throw Error('临床实习尚未开始，暂时不需要病例复盘。');
  }
  function advance(state, input, options = {}) {
    validatePlan(state, input, !!options.overtime);
    const s = clone(state), plan = clone(input), p = period(s), ratio = p.days / 7, old = clone(s);
    const unused = budget(s, !!options.overtime) - KEYS.reduce((n, k) => n + plan[k], 0);
    plan.rest += unused;
    const overtime = !!options.overtime;
    if (overtime) { s.energy -= 14; s.stress += 9; s.fatigue += 11; s.support -= 2; }
    const eff = efficiency(s), learning = plan.dental + plan.english + plan.politics + plan.review + plan.clinic;
    const weights = TOPICS.map((_, i) => options.focus === i ? 3.5 : (Number.isInteger(options.focus) && options.focus >= 0 ? 0.5 : 1));
    const weightTotal = weights.reduce((a, b) => a + b, 0);
    const forgetting = (plan.review ? 0.13 : 0.38) * ratio * (1 + Math.max(0, s.stress - 70) / 70);
    s.topics = s.topics.map((v, i) => v + (plan.dental * 0.56 * 6 * weights[i] / weightTotal + plan.review * 0.14 + plan.clinic * 0.08) * eff * (1 - v / 150) - forgetting);
    s.english += (plan.english * 1.12 + plan.review * 0.09) * eff * (1 - s.english / 150) - (plan.english ? 0.08 : 0.40) * ratio;
    s.politics += plan.politics * (s.day >= 181 ? 1.65 : 0.62) * eff * (1 - s.politics / 150) - (plan.politics ? 0.03 : 0.16) * ratio;
    s.practice += plan.review * 1.58 * eff - 0.19 * ratio;
    if (s.day >= 59) s.clinic += plan.clinic * 3.2 - 2.5 * ratio - Math.max(0, 24 - s.energy) * 0.08;
    s.energy += 4 * ratio + plan.rest * 5.1 - learning * 1.55 - p.duty * 0.12;
    s.fatigue += learning * 0.50 + p.duty * 0.08 - plan.rest * 2.45 - plan.relate * 0.5 - 0.6 * ratio;
    s.support += plan.relate * 5.2 - (s.day >= 59 ? 1.35 : 0.65) * ratio;
    s.stress += learning * 0.89 + p.duty * 0.065 + (s.day >= 304 ? 2.5 : 0) * ratio - plan.rest * 2.8 - 3.5 * ratio -
      plan.relate * 2 + (s.support < 28 ? 2.5 * ratio : 0);
    s.money -= 88 * ratio + plan.relate * 12;
    if (s.money < 0) { s.stress += 5 * ratio; s.energy -= 3 * ratio; }
    stabilize(s);
    s.crisisWeeks = (s.energy < 13 || s.stress > 95 || s.fatigue > 94 || (s.day >= 59 && s.clinic < 18)) ? s.crisisWeeks + ratio : Math.max(0, s.crisisWeeks - ratio);
    const score = estimatedScore(s);
    const report = { day: old.day, end: p.end, days: p.days, plan, overtime, efficiency: Math.round(eff * 100), unused,
      energy: Math.round(s.energy - old.energy), stress: Math.round(s.stress - old.stress), clinic: Math.round(s.clinic - old.clinic),
      fatigue: Math.round(s.fatigue - old.fatigue), support: Math.round(s.support - old.support),
      english: +(s.english - old.english).toFixed(1), politics: +(s.politics - old.politics).toFixed(1), dental: +(average(s) - average(old)).toFixed(1), score: total(score), warning: '' };
    if (s.energy < 28) report.warning = '体力已经很低。再挤时间，学习效率会继续下降。';
    else if (s.fatigue >= 75) report.warning = '累积疲劳很高，下一轮可支配时间将减少。一次补觉无法清空长期透支。';
    else if (s.stress > 78) report.warning = '压力开始影响发挥。给恢复留一点真正的时间。';
    else if (s.day >= 59 && s.clinic < 45) report.warning = '实习评价偏低。病例复盘和科室任务不能一直欠着。';
    else if (s.money < 0) report.warning = '生活费已透支，持续的资金压力也会消耗状态。';
    s.day = p.end; s.turn++; s.timeDelta = 0; s.timeDebt = overtime ? 1 : 0;
    if (date(old.day).month !== date(s.day).month && s.day < EXAM_DAY) { s.money += 360; report.allowance = 360; }
    s.history.push({ day: s.day, total: total(score), energy: Math.round(s.energy), stress: Math.round(s.stress) });
    s.journal.push({ day: old.day, type: 'week', title: '第' + (s.turn - 1) + '轮复盘', text: report.warning || '在有限的时间里，又往前走了一段。', report });
    if (s.crisisWeeks >= 3) {
      s.stage = 'finished';
      s.final = { type: 'pause', title: '先把自己找回来', subtitle: '这一年没有走到考场，但并不是你人生的结局。', score: null,
        text: '持续的透支已经让这一年的安排无法继续。杨毅停下来，重新整理身体、实习和生活。下一次，计划里要给自己留一个位置。' };
    } else if (s.day >= EXAM_DAY) { s.stage = 'exam'; s.event = null; s.timeDebt = 0; }
    else { s.event = drawEvent(s); apply(s, s.event.impact); }
    return { state: s, report };
  }
  const EXAM = [
    { title: '12月19日，终于走到这里。', body: '杨毅把证件放好。书上的折角、夜班后的清晨、那些没有放弃的普通日子，都一起到了考场门口。', choices: [
      { text: '按清单检查，稳住节奏', bonus: { english: 1, politics: 1, dental: 2 }, stress: -7 },
      { text: '最后再冲一段背诵', bonus: { politics: 3, dental: 2 }, stress: 9 },
      { text: '先缓慢呼吸，不再翻新内容', bonus: { english: 1, dental: 1 }, stress: -13 }
    ] },
    { title: '熟悉的题，也需要冷静读完。', body: '一处卡顿让你忍不住看时间。是继续纠缠，还是先把已经能拿的分写下来？', choices: [
      { text: '标记疑问，先完成确定的部分', bonus: { english: 3, politics: 2, dental: 4 }, stress: -2 },
      { text: '一定要现在攻下这道难题', bonus: { english: -3, dental: 6 }, stress: 6 },
      { text: '回到题干，重新读一遍关键条件', bonus: { english: 2, politics: 1, dental: 3 }, stress: -3 }
    ] },
    { title: '最后一页，最后一点时间。', body: '你没有变成无所不能的人，但已经不是一月那个只对着目标发愁的自己。现在，完成这一份属于你的答卷。', choices: [
      { text: '检查漏答和题号，稳稳交卷', bonus: { english: 2, politics: 2, dental: 4 }, stress: -4 },
      { text: '再修改几处不确定的答案', bonus: { english: -1, politics: -1, dental: 3 }, stress: 3 },
      { text: '把剩余思路写清楚，不留空白', bonus: { politics: 1, dental: 5 }, stress: -1 }
    ] }
  ];
  function examChoice(state, index) {
    if (state.stage !== 'exam') throw Error('现在还不是考试阶段。');
    const s = clone(state), scene = EXAM[s.examStep], pick = scene.choices[index];
    if (!pick) throw Error('请选择有效的考场行动。');
    Object.keys(pick.bonus).forEach(k => { s.examBonus[k] += pick.bonus[k]; });
    s.stress = clamp(s.stress + pick.stress);
    s.journal.push({ day: EXAM_DAY, type: 'exam', title: scene.title, text: pick.text });
    s.examStep++;
    if (s.examStep === EXAM.length) {
      const score = estimatedScore(s), strain = Math.max(0, s.stress - 62) * 0.10 + Math.max(0, 38 - s.energy) * 0.12;
      ['english', 'politics', 'dental'].forEach(k => { score[k] = Math.round(clamp(score[k] + s.examBonus[k] + (random(s) - 0.5) * (k === 'dental' ? 14 : 6) - strain * (k === 'dental' ? 2 : 1), 0, k === 'dental' ? 300 : 100)); });
      const sum = total(score), pass = goals(s, score).every(g => g.done);
      let ending;
      if (pass && s.energy >= 25 && s.stress <= 88) ending = { type: 'dream', title: '南京，下一站。', subtitle: '你把远方，走成了一个新的起点。', text: '在这个故事里，杨毅越过了目标线，也守住了实习与自己的生活。那张一月的便签没有失效，它只是从愿望，变成了下一段路的起点。' };
      else if (pass) ending = { type: 'cost', title: '抵达之后，先休息。', subtitle: '这一局越过了目标线，也付出了不小的代价。', text: '分数到了，身体和情绪却还留在透支的日子里。杨毅知道下一段路，要把照顾自己写进最重要的任务。' };
      else if (s.clinic < 60) ending = { type: 'clinic', title: '还有临床这一课。', subtitle: '分数之外，也有必须完成的成长。', text: '这一年里，实习的欠账最终成了另一条门槛。杨毅把书重新放好，也把医学生该承担的学习和责任，放回了计划。' };
      else if (sum >= 350) ending = { type: 'near', title: '距离，只差一小段。', subtitle: '没有越过本局目标线，但这一年不是白走。', text: '结果还差一点。杨毅回看这一年的记录，知道自己已经学会了很多具体的东西：如何复盘、如何取舍，也如何在不确定里继续走。' };
      else ending = { type: 'growth', title: '把这一年带走。', subtitle: '答案不只有录取，也包括你终于看清了自己。', text: '这一局的目标没有实现。可杨毅知道，不能只用一个数字把所有日子抹掉。下一次开始前，他会先换一种更能持续的走法。' };
      s.final = Object.assign(ending, { score, total: sum }); s.stage = 'finished';
    }
    return s;
  }
  function restore(raw) {
    try {
      const s = typeof raw === 'string' ? JSON.parse(raw) : clone(raw);
      if (!s || s.version !== VERSION || !['planning', 'exam', 'finished'].includes(s.stage) || !Number.isInteger(s.day) || s.day < 0 || s.day > EXAM_DAY ||
          !Array.isArray(s.topics) || s.topics.length !== 6 || !Array.isArray(s.journal) || !Array.isArray(s.history) || !Array.isArray(s.recentEvents) ||
          !['rng', 'seed', 'turn', 'energy', 'stress', 'fatigue', 'support', 'clinic', 'money', 'english', 'politics', 'practice', 'habit', 'timeDebt', 'timeDelta', 'crisisWeeks', 'examStep'].every(k => Number.isFinite(s[k])) ||
          !s.topics.every(Number.isFinite) || !s.examBonus || !['english', 'politics', 'dental'].every(k => Number.isFinite(s.examBonus[k]))) return null;
      if (s.stage === 'planning' && s.day >= EXAM_DAY) return null;
      if (s.stage === 'exam' && (s.examStep < 0 || s.examStep >= EXAM.length)) return null;
      if (s.stage === 'finished' && (!s.final || typeof s.final.title !== 'string')) return null;
      if (s.event) {
        const known = Object.values(Events.fixed).concat(Events.pool).find(e => e.id === s.event.id);
        if (!known) return null;
        s.event = clone(known);
      }
      s.journal = s.journal.slice(-300); s.history = s.history.slice(-100);
      return stabilize(s);
    } catch (_) { return null; }
  }
  return { VERSION, EXAM_DAY, TARGET, TOPICS, KEYS, MILESTONES, EXAM, create, date, phase, period, efficiency, average, estimatedScore, total, goals, budget, preset, chooseEvent, advance, examChoice, restore };
});
