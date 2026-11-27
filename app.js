(function () {
  'use strict';
  const G = window.Yangyi, SAVE = 'yangyi-year-v1';
  const app = document.getElementById('app'), modal = document.getElementById('modal');
  const icons = {
    tooth: '<path d="M8 3c-4-1-6 2-5 6 1 3 1 10 4 12 2 1 2-7 5-7s3 8 5 7c3-2 3-9 4-12 1-4-1-7-5-6-3 1-5 1-8 0Z"/>',
    arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
    book: '<path d="M3 4h6c2 0 3 1 3 3v14c0-2-1-3-3-3H3Zm18 0h-6c-2 0-3 1-3 3v14c0-2 1-3 3-3h6Z"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="m14 10 7-7m-5 0h5v5"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 11h18m-13 4h2m4 0h2"/>',
    chart: '<path d="M4 3v17h17M7 15l4-5 4 2 5-7"/>',
    pen: '<path d="m4 16-1 5 5-1L21 7l-4-4Zm10-10 4 4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-11v1"/>',
    check: '<path d="m5 12 4 4L20 5"/>',
    circle: '<circle cx="12" cy="12" r="8"/>',
    leaf: '<path d="M20 3C8 2 2 8 5 15c6 6 15 0 15-12ZM4 21 15 10"/>',
    people: '<circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3m2-17a3 3 0 0 1 0 6m1 5a5 5 0 0 1 3 5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    clinic: '<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M8 4V2h8v2m-4 5v6m-3-3h6"/>',
    flag: '<path d="M5 22V3m0 1c5-4 9 4 15 0v10c-6 4-10-4-15 0"/>'
  };
  const I = k => '<svg viewBox="0 0 24 24" aria-hidden="true">' + (icons[k] || icons.book) + '</svg>';
  const esc = v => String(v === undefined ? '' : v).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const sign = v => (v > 0 ? '+' : '') + v;
  const face = cls => '<img src="assets/yangyi-face.png" class="' + cls + '" alt="杨毅的脸部头像">';
  let state = null, saved = null, plan = null, focus = -1, overtime = false, tab = 'week', toastTimer, storageBroken = false, corruptSave = false;
  try {
    const raw = localStorage.getItem(SAVE);
    if (raw) {
      const data = JSON.parse(raw);
      saved = G.restore(data.game);
      if (saved) {
        plan = data.plan; focus = Number.isInteger(data.focus) && data.focus >= -1 && data.focus < 6 ? data.focus : -1;
        overtime = !!data.overtime;
        if (!plan || !G.KEYS.every(k => Number.isInteger(plan[k]) && plan[k] >= 0) ||
          G.KEYS.reduce((n, k) => n + plan[k], 0) > G.budget(saved, overtime)) plan = G.preset(saved);
      } else corruptSave = true;
    }
  } catch (_) { corruptSave = true; }
  function persist() {
    if (!state) return;
    saved = state;
    try { localStorage.setItem(SAVE, JSON.stringify({ game: state, plan, focus, overtime })); }
    catch (_) { if (!storageBroken) toast('浏览器未允许存档。当前仍可游玩，但关闭后进度可能丢失。'); storageBroken = true; }
  }
  function toast(text) {
    const el = document.getElementById('toast');
    el.textContent = text; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3500);
  }
  function hideToast() { clearTimeout(toastTimer); document.getElementById('toast').classList.remove('show'); }
  function effects(fx) {
    const names = { energy: '体力', stress: '压力', fatigue: '疲劳', support: '关系', clinic: '实习', time: '时间', money: '余额', dental: '专业', english: '英语', politics: '政治', practice: '迁移', habit: '习惯' };
    return Object.keys(fx || {}).map(k => {
      const v = fx[k], bad = ['stress', 'fatigue'].includes(k) ? v > 0 : v < 0;
      return '<span class="' + (bad ? 'effect-bad' : '') + '">' + esc(names[k] || k) + ' ' + sign(v) + (k === 'time' ? '格' : k === 'money' ? '元' : '') + '</span>';
    }).join('');
  }
  function cover() {
    return '<main class="cover fade-in"><header class="cover-top row between"><div class="row"><span class="brand-mark">' + I('tooth') + '</span><span class="eyebrow">一个医学生的备考生存记</span></div><span class="page-number">VOL. 01</span></header>' +
      '<div class="cover-grid"><section class="cover-copy"><div class="eyebrow muted">从蚌埠，到南京。</div>' +
      '<h1 class="cover-name">杨毅<span>考研这一年</span></h1><img class="main-face mobile-only" src="assets/yangyi-face.png" alt="主角杨毅的脸部头像">' +
      '<p class="tagline">想去的地方很远。<br>手里能分配的，只有今天。</p>' +
      '<p class="intro-note">白天实习，晚上备考。人情、疲劳、突发的夜班，还有总比计划更复杂的生活。你能带着杨毅，走到十二月十九日吗？</p>' +
      '<div class="cover-actions">' + (saved ? '<button class="primary" data-action="continue">接着走完这一年 ' + I('arrow') + '</button><div class="saved-note">已存档 · ' + esc(G.date(saved.day).text) + ' · ' + esc(saved.stage === 'finished' ? '已有结局' : G.phase(saved).short) + '</div><button class="secondary" data-action="new">重新开始一局</button>' :
        '<button class="primary" data-action="new">翻开一月的第一页 ' + I('arrow') + '</button>') +
      '<button class="link-button muted" data-action="help">开始前，了解这场挑战</button>' + (corruptSave ? '<p class="tiny red">旧存档未能读取，可以重新开始。</p>' : '') + '</div></section>' +
      '<aside class="identity-sheet"><div class="row between"><span class="eyebrow muted">人物档案 / PROFILE</span><span class="seal">极难目标</span></div>' +
      '<div class="portrait-stage"><span class="portrait-code">NO. 0001 / 杨毅</span>' + face('') + '</div>' +
      '<div class="identity-name"><h2>杨毅</h2><span class="tiny muted">备考者 · 实习生</span></div>' +
      '<div class="identity-lines">就读 <strong>蚌埠医科大学 · 口腔医学院</strong><br>专业 <strong>口腔医学</strong></div>' +
      '<div class="destination">' + I('target') + '<div><strong>南京大学</strong><small>口腔医学专业学位硕士 · 本局目标</small></div></div></aside></div>' +
      '<footer class="cover-bottom"><div class="cover-dates"><span><b>01.01</b> 开始备考</span><span><b>03.01</b> 临床实习</span><span><b>05.01</b> 口腔实习</span><span><b>12.19</b> 走进考场</span></div><span>离线单机 · 自动存档 · 虚构模拟</span></footer></main>';
  }
  function nav(className) {
    return '<nav class="' + className + '" aria-label="游戏导航">' +
      [['week','calendar','这一周'],['study','chart','备考账本'],['journal','pen','这一年']].map(([id, icon, label]) =>
        '<button class="' + (className === 'side-nav' ? 'nav-item ' : '') + (tab === id ? 'active' : '') + '" data-action="tab" data-tab="' + id + '" aria-current="' + (tab === id ? 'page' : 'false') + '">' + I(icon) + '<span>' + label + '</span></button>').join('') + '</nav>';
  }
  function header() {
    const d = G.date(state.day), left = Math.max(0, G.EXAM_DAY - state.day), p = G.period(state);
    const range = state.stage === 'planning' ? d.text + ' — ' + G.date(p.end - 1).text : '12月19日 · 终局';
    const nodes = [[0,'1月 · 备考'],[59,'3月 · 临床'],[120,'5月 · 口腔'],[352,'12.19 · 初试']];
    let current = 0; nodes.forEach((n, i) => { if (state.day >= n[0]) current = i; });
    return '<div class="week-heading"><div><div class="eyebrow muted">' + esc(range) + '</div><h1>' +
      esc(state.stage === 'finished' ? '这一年的答卷' : state.stage === 'exam' ? '此刻，走进考场。' : G.phase(state).name) +
      '</h1></div><div class="countdown"><strong>' + String(left).padStart(3, '0') + '</strong><span>距 12 月 19 日 / 天</span></div></div>' +
      '<div class="journey-track">' + nodes.map((n, i) => '<div class="track-item ' + (i <= current ? 'done ' : '') + (i === current ? 'current' : '') + '"><i class="track-dot"></i><span>' + n[1] + '</span></div>').join('') + '</div>';
  }
  function meter(label, key, inverted) {
    const v = Math.round(state[key]), warn = inverted ? v > 72 : v < 32;
    return '<div><div class="meter-label"><span>' + label + '</span><b class="' + (warn ? 'red' : '') + '">' + v + '</b></div><div class="meter-bar ' + (warn ? 'warn' : '') + '"><i style="width:' + v + '%"></i></div></div>';
  }
  function status() {
    let warning = '';
    if (state.crisisWeeks >= 1) warning = '濒临失衡：连续多轮处于极端状态，会被迫暂停这一年。';
    else if (state.fatigue >= 75) warning = '长期疲劳正在减少可用时间，建议安排完整的恢复周期。';
    else if (state.energy < 28) warning = '体力偏低。现在继续透支，可能会损失更多有效学习时间。';
    else if (state.stress > 78) warning = '心理压力偏高，专注与临场发挥都可能受到影响。';
    else if (state.support < 28) warning = '关系支持偏低。很多本可协商的难处，会变成独自承担。';
    return '<div class="health-grid">' + meter('体力', 'energy') + meter('心理压力', 'stress', true) + meter('累积疲劳', 'fatigue', true) +
      meter('实习评价', 'clinic') + meter('关系支持', 'support') + '<div class="money-meter"><div class="meter-label"><span>生活余额</span><b class="' + (state.money < 0 ? 'red' : '') + '">¥' + state.money + '</b></div><small>月初补给 ¥360 · 支出持续发生</small></div></div>' +
      (warning ? '<p class="status-warning">' + warning + '</p>' : '');
  }
  function eventCard() {
    if (!state.event) {
      const last = state.journal.filter(e => e.type === 'event').slice(-1)[0];
      return '<div class="event-done"><strong>这件事，已经有了你的选择。</strong><p>' + esc(last ? last.text : '接下来安排本轮时间。') + '</p></div>';
    }
    const ev = state.event, shift = state.rng % 3;
    const ordered = [0,1,2].map(i => (i + shift) % 3);
    return '<article class="event-paper fade-in"><div class="event-meta"><span>' + esc(ev.tag) + '</span><span>本轮来信 / ' + String(state.turn).padStart(2,'0') + '</span></div>' +
      '<h2>' + esc(ev.title) + '</h2><p class="event-body">' + esc(ev.body) + '</p>' +
      '<div class="event-impact">事情已带来变化：<span class="effect-line">' + effects(ev.impact) + '</span></div><div class="event-options">' +
      ordered.map(i => {
        const c = ev.choices[i], cost = c.effects.money || 0, disabled = cost < 0 && state.money + cost < 0;
        return '<button class="event-choice" data-action="choice" data-choice="' + i + '" ' + (disabled ? 'disabled' : '') + '><span class="choice-top"><span>' + esc(c.text) + '</span>' + I('arrow') + '</span><span class="effect-line">' + effects(c.effects) + (disabled ? '<span class="effect-bad">余额不足</span>' : '') + '</span></button>';
      }).join('') + '</div></article>';
  }
  const activities = [
    ['dental','专业精读','book','补理解、连结构；高掌握度收益递减'],
    ['english','英语训练','pen','阅读与表达，需要持续投入'],
    ['politics','政治复习','flag','七月后提速，但不能永远拖延'],
    ['review','真题与复盘','target','闭卷回忆、整卷节奏、变式迁移'],
    ['clinic','病例复盘','clinic','守住实习评价，也帮助专业理解'],
    ['relate','关系与支持','people','沟通、求助、维护边界；支出12元/格'],
    ['rest','休息与恢复','leaf','恢复精力、降低压力与长期疲劳']
  ];
  function planner() {
    const p = G.period(state), max = G.budget(state, overtime), used = G.KEYS.reduce((n, k) => n + plan[k], 0), left = max - used;
    return '<section class="planner ' + (state.event ? 'locked' : '') + '" id="planner"><div class="planner-top row between"><div><span class="eyebrow muted">把时间，分给真正重要的事</span><h2>第 ' + state.turn + ' 轮安排</h2></div><div class="slot-left"><strong>' + left + '</strong><small>/ ' + max + ' 格余量</small></div></div>' +
      '<p class="planner-info">本轮 ' + p.days + ' 天 · 实习固定占用 ' + p.duty + ' 小时 · 每格约 3 小时<br>基础 ' + p.base + ' 格' +
      (state.timeDelta ? ' · 事件 ' + sign(state.timeDelta) : '') + (state.timeDebt ? ' · 上轮透支 −' + state.timeDebt : '') +
      (p.fatigueLoss ? ' · 长期疲劳 −1' : '') + (p.supportGain ? ' · 支持协调 +1' : '') +
      ' · 当前学习效率 ' + Math.round(G.efficiency(state) * 100) + '%</p>' +
      (state.event ? '<p class="locked-note">先回应上面的来信，再安排这一轮。</p>' : '') +
      '<div class="allocation"><div class="presets"><button class="preset" data-action="preset" data-style="balanced">均衡起步</button><button class="preset" data-action="preset" data-style="specialty">专业优先</button><button class="preset" data-action="preset" data-style="recover">休整一轮</button></div>' +
      activities.map(([key, label, icon, note]) => '<div class="plan-row"><div><div class="activity-label">' + I(icon) + '<span>' + label + '</span></div><p class="activity-note">' + note + '</p></div><div class="counter"><button aria-label="减少' + label + '" data-action="minus" data-key="' + key + '" data-focus-key="minus-' + key + '" ' + (plan[key] <= 0 ? 'disabled' : '') + '>−</button><output aria-label="' + label + '时间格数">' + plan[key] + '</output><button aria-label="增加' + label + '" data-action="plus" data-key="' + key + '" data-focus-key="plus-' + key + '" ' + (left <= 0 || (key === 'clinic' && state.day < 59) ? 'disabled' : '') + '>+</button></div></div>').join('') +
      '<label class="focus-row">专业精读方向<select id="focus-select" aria-label="专业精读方向"><option value="-1">六个模块均衡推进</option>' +
      G.TOPICS.map((name, i) => '<option value="' + i + '" ' + (focus === i ? 'selected' : '') + '>' + name + ' · ' + Math.round(state.topics[i]) + '%</option>').join('') + '</select></label>' +
      '<label class="overtime"><input id="overtime" type="checkbox" ' + (overtime ? 'checked' : '') + '><span><strong>向明天借 ' + (G.budget(state, true) - G.budget(state)) + ' 格，今晚继续学</strong><small>体力 −14 · 压力 +9 · 疲劳 +11 · 关系 −2<br>下一轮少 1 格；借来的时间也要付利息。</small></span></label>' +
      '<button class="primary advance-button" data-action="advance"><span>就这样，走过这一轮</span>' + I('arrow') + '</button><p class="planner-foot">' +
      (left > 0 ? '未分配的 ' + left + ' 格将用于休息。' : '安排已用满，可先减少一项，再增加另一项。') + '</p></div></section>' +
      '<p class="hint-note">模板只是起点，不能保证通关。高分还需要补短板、练迁移、顾及实习与关系。每一次选择都会自动存档。</p>';
  }
  function scoreSheet() {
    const score = state.final && state.final.score ? state.final.score : G.estimatedScore(state);
    return '<section class="study-sheet"><div class="section-head"><h2>' + (state.final && state.final.score ? '终局成绩' : '当前模拟分') + '</h2><span>本局目标 ' + G.TARGET + ' 分</span></div><div class="score-big"><strong>' + G.total(score) + '</strong><span>/ 500</span></div><div class="score-cols">' +
      [['英语', score.english,100],['政治',score.politics,100],['口腔综合',score.dental,300]].map(([name,n,m]) => '<div><b>' + n + '</b><span>' + name + ' / ' + m + '</span></div>').join('') + '</div></section>';
  }
  function goalSheet() {
    const score = state.final && state.final.score ? state.final.score : G.estimatedScore(state);
    return '<section class="study-sheet"><div class="section-head"><h2>极难目标 · 全部达标</h2>' + I('target') + '</div>' +
      G.goals(state, score).map(g => '<div class="goal-line ' + (g.done ? 'done' : '') + '">' + I(g.done ? 'check' : 'circle') + '<span>' + g.label + '</span><small>' + g.value + ' / ' + g.target + g.unit + '</small></div>').join('') +
      '<p class="hint-note">以上均为游戏通关条件，不是南京大学实际分数线或招生要求。终局还会受疲劳、情绪与临场选择影响。</p></section>';
  }
  function trend() {
    if (!state.history.length) return '<p class="hint-note">走完第一轮后，这里会留下你的模拟分轨迹。</p>';
    const points = state.history.map(x => (30 + x.day / 352 * 470).toFixed(1) + ',' + (120 - x.total / 500 * 100).toFixed(1)).join(' ');
    return '<svg class="chart" viewBox="0 0 520 145" role="img" aria-label="从一月到十二月的模拟分变化"><path d="M30 20H505M30 70H505M30 120H505" stroke="#dfe3d6" stroke-dasharray="3 5"/><text x="0" y="23">500</text><text x="0" y="73">250</text><text x="10" y="123">0</text><polyline points="' + points + '"/><text x="30" y="142">一月</text><text x="458" y="142">十二月</text></svg>';
  }
  function study() {
    return scoreSheet() + '<section class="study-sheet"><div class="section-head"><h2>专业课，不留整块空白</h2><span>游戏模拟模块</span></div>' +
      G.TOPICS.map((name,i) => '<div class="topic-line"><div class="row between"><span>' + name + '</span><span>' + Math.round(state.topics[i]) + '%</span></div><div class="meter-bar ' + (state.topics[i] < 40 ? 'warn' : '') + '"><i style="width:' + state.topics[i] + '%"></i></div></div>').join('') +
      '<div class="practice-summary"><span>真题与迁移能力 <b>' + Math.round(state.practice) + '%</b></span><span class="muted">节奏习惯 ' + state.habit + '/10</span></div></section>' +
      goalSheet() + '<section class="study-sheet"><div class="section-head"><h2>一年的分数轨迹</h2></div>' + trend() + '</section>';
  }
  function journal() {
    const entries = state.journal.slice().reverse();
    return '<div class="section-head"><h2>把走过的路，留下来。</h2><span>' + entries.length + ' 则记录</span></div><p class="journal-summary">这里不只记分数，也记那些挤出的时间、做过的选择，以及没那么容易被看见的坚持。</p>' +
      (entries.length ? entries.map(e => '<article class="journal-entry"><time>' + esc(G.date(e.day).text) + ' / ' + (e.type === 'week' ? '本轮复盘' : e.type === 'exam' ? '走进考场' : '生活来信') + '</time><h3>' + esc(e.title) + '</h3>' +
        (e.choice ? '<p class="journal-choice">你的选择：' + esc(e.choice) + '</p>' : '') + '<p>' + esc(e.text) + '</p>' +
        (e.report ? '<p class="tiny muted">效率 ' + e.report.efficiency + '% · 体力 ' + sign(e.report.energy) + ' · 疲劳 ' + sign(e.report.fatigue || 0) + ' · 模拟分 ' + e.report.score + '</p>' : '') + '</article>').join('') :
        '<p class="hint-note">这一页还是空的。回到“这一周”，做出第一个决定吧。</p>');
  }
  function exam() {
    const scene = G.EXAM[state.examStep];
    return '<article class="event-paper exam-paper fade-in"><div class="exam-count">终局 · 十二月十九日 / 第 ' + (state.examStep + 1) + ' 幕</div><h2>' + scene.title + '</h2><p class="event-body">' + scene.body + '</p><div class="event-options">' +
      scene.choices.map((c,i) => '<button class="event-choice" data-action="exam" data-choice="' + i + '"><span class="choice-top"><span>' + c.text + '</span>' + I('arrow') + '</span></button>').join('') +
      '</div></article><p class="hint-note">考场表现来自这一年的积累，也受当前状态与临场取舍影响。没有一个按钮能替你补完之前的整年。</p>';
  }
  function ending() {
    const f = state.final;
    return '<section class="ending-cover fade-in"><span class="seal">' + (f.type === 'dream' || f.type === 'cost' ? '这一局 · 目标达成' : '这一局 · 另一种答案') + '</span><div>' + face('ending-face') + '</div><h2>' + esc(f.title) + '</h2><p class="ending-sub">' + esc(f.subtitle) + '</p>' +
      (f.score ? '<div class="score-big"><strong>' + f.total + '</strong><span>/ 500</span></div>' : '<p class="status-caption">本局停在 ' + esc(G.date(state.day).text) + '</p>') +
      '<p class="ending-text">' + esc(f.text) + '</p><div class="ending-actions"><button class="primary" data-action="tab" data-tab="journal">回看这一年</button><button class="secondary" data-action="new">再走一次</button></div></section>' +
      (f.score ? goalSheet() : '<p class="hint-note">极端状态连续累计约三周会触发暂停结局。下一局可以更早安排恢复和求助。</p>');
  }
  function render(top) {
    const scrollY = window.scrollY, oldFocus = document.activeElement && document.activeElement.dataset.focusKey;
    if (!state) { app.innerHTML = cover(); return; }
    let content = tab === 'study' ? study() : tab === 'journal' ? journal() :
      state.stage === 'exam' ? exam() : state.stage === 'finished' ? ending() : eventCard() + planner();
    app.innerHTML = '<div class="game-shell"><aside class="sidebar"><div class="row"><span class="brand-mark">' + I('tooth') + '</span><span class="tiny muted">考研生存模拟 / VOL.01</span></div><h2 class="sidebar-title">杨毅</h2><p class="sub">考研这一年</p>' + face('small-portrait') +
      '<p class="profile">蚌埠医科大学 · 口腔医学院<br>口腔医学专业<br><span class="good">目标 / 南京大学口腔医学专硕</span></p>' +
      nav('side-nav') + '<div class="sidebar-bottom"><p>难度：极难 · 随机种子 ' + state.seed + '</p><p>离线游玩 · 进度自动保存</p><button class="link-button" data-action="help">' + I('info') + ' 玩法与本局说明</button></div></aside>' +
      '<div><header class="mobile-header"><div class="row"><span class="mobile-brand">杨毅 · 考研这一年</span><span class="seal">极难</span></div><button class="icon-button" aria-label="玩法说明" data-action="help">' + I('info') + '</button></header>' +
      '<main class="game-main">' + header() + (tab === 'week' && state.stage !== 'finished' ? status() : '') + content + '</main></div>' + nav('bottom-nav') + '</div>';
    if (top) window.scrollTo(0, 0); else window.scrollTo(0, scrollY);
    if (oldFocus) { const f = document.querySelector('[data-focus-key="' + oldFocus + '"]'); if (f && !f.disabled) f.focus({ preventScroll: true }); }
  }
  function showModal(title, body, buttons) {
    document.getElementById('modal-body').innerHTML = '<div class="modal-inner"><div class="row between"><span class="eyebrow muted">杨毅 / 考研这一年</span><button class="icon-button" data-action="close-modal" aria-label="关闭">' + I('circle') + '</button></div><h2 id="modal-title">' + title + '</h2>' + body + (buttons || '<button class="primary" data-action="close-modal">知道了，继续走</button>') + '</div>';
    if (!modal.open) modal.showModal();
  }
  function help() {
    showModal('路很远，先读懂手里的时间。', '<p>你扮演杨毅，一名在蚌埠医科大学口腔医学院就读的口腔医学生，目标是南京大学口腔医学专硕。</p>' +
      '<ul class="help-list"><li>从1月1日开始，3月1日临床实习，5月1日口腔实习，12月19日进入考试终局。部分短轮专门保留这些日期。</li>' +
      '<li>先处理来信，再分配时间。每格约3小时；实习占用的固定时间已经扣除。未分配的格子会用于休息。</li>' +
      '<li>体力是当下精力；疲劳是长期积累。高压力和高疲劳会降低学习效率，长期疲劳75以上还会少一格时间。</li>' +
      '<li>关系需要维护。支持很低会增加压力；实习期支持80以上，协商安排可多获得一格。求助不代表失败。</li>' +
      '<li>实习评价会自然消耗，要留时间做病例复盘。真题与复盘能降低遗忘，也决定知识能否迁移和考场节奏。</li>' +
      '<li>极端状态持续累计约三周会提前暂停。熬夜会留下下一轮的时间债和累积疲劳。</li>' +
      '<li>目标是游戏总分435，并同时达到单科、专业短板、迁移能力和实习门槛。均衡模板只是安排起点，直接照抄很难成功。</li></ul>' +
      '<p class="tiny">本作是虚构模拟；分数、通关线、事件与日期用于剧情，不代表真实招生政策、现实录取预测或医学教学指导。照片只保存在本地应用内，无联网、广告或账号功能。</p>' +
      (state ? '<button class="secondary" data-action="new">重新开始这一年</button>' : ''));
  }
  function newRun() {
    if (modal.open) modal.close();
    state = G.create(); overtime = false; focus = -1; tab = 'week'; plan = G.preset(state);
    persist(); render(true);
  }
  function reportModal(r) {
    const cells = [['体力',r.energy,false],['心理压力',r.stress,true],['累积疲劳',r.fatigue,true],['关系支持',r.support,false],['专业掌握',r.dental,false],['实习评价',r.clinic,false]];
    showModal('这一轮，你已经走过了。', '<p>' + esc(G.date(r.day).text) + ' — ' + esc(G.date(r.end - 1).text) + ' · 有效学习效率 ' + r.efficiency + '%</p>' +
      '<div class="report-grid">' + cells.map(([label,n,inverse]) => '<div class="report-cell">' + label + '<strong class="' + ((inverse ? n <= 0 : n >= 0) ? 'good' : 'red') + '">' + sign(n) + '</strong></div>').join('') + '</div>' +
      '<div class="report-score"><span>当前模拟总分</span><b>' + r.score + ' / 500</b></div>' +
      (r.allowance ? '<p class="tiny good">进入新月份，生活补给 +¥' + r.allowance + '</p>' : '') +
      (r.warning ? '<p class="report-warning">' + esc(r.warning) + '</p>' : '<p>日子没有变简单，但这一轮已经有了你的答案。</p>') +
      (r.overtime ? '<p class="tiny red">本轮透支会留下下一轮的1格时间债。</p>' : '') +
      '<p class="tiny muted">这张复盘记录本轮变化。进入下一轮时，新的事件可能已带来额外影响。</p>',
      '<button class="primary" data-action="close-report">' + (state.stage === 'exam' ? '走向十二月十九日' : state.stage === 'finished' ? '看看这一年的结局' : '走进下一轮') + I('arrow') + '</button>');
  }
  document.addEventListener('click', function (e) {
    const b = e.target.closest('button[data-action]'); if (!b || b.disabled) return;
    const action = b.dataset.action;
    try {
      if (action === 'new') {
        if (state || saved) showModal('重新开始，会覆盖当前存档。', '<p>这一年的选择将重新发生。你已经走过的这局会被新的存档替换。</p>', '<button class="primary" data-action="confirm-new">确认，重新开始</button><button class="secondary" data-action="close-modal">保留当前这一年</button>');
        else newRun();
      } else if (action === 'confirm-new') newRun();
      else if (action === 'continue') { state = saved; if (!plan) plan = G.preset(state); render(true); }
      else if (action === 'help') help();
      else if (action === 'close-modal' || action === 'close-report') { modal.close(); if (action === 'close-report') window.scrollTo(0,0); }
      else if (action === 'tab') { hideToast(); tab = b.dataset.tab; render(true); }
      else if (action === 'choice') {
        state = G.chooseEvent(state, Number(b.dataset.choice)); plan = G.preset(state, 'balanced', overtime); persist(); render(false);
        document.querySelector('.event-done').scrollIntoView({ block: 'start' });
        toast('选择已记下。接下来安排这一轮的时间。');
      } else if (action === 'preset') {
        if (state.event) return; plan = G.preset(state, b.dataset.style, overtime); persist(); render();
      } else if (action === 'plus' || action === 'minus') {
        if (state.event) return;
        const key = b.dataset.key;
        if (!G.KEYS.includes(key)) return;
        const used = G.KEYS.reduce((n,k) => n + plan[k],0);
        if (action === 'plus' && used < G.budget(state,overtime) && !(key === 'clinic' && state.day < 59)) plan[key]++;
        else if (action === 'minus' && plan[key] > 0) plan[key]--;
        persist(); render();
      } else if (action === 'advance') {
        hideToast();
        const result = G.advance(state, plan, { overtime, focus });
        state = result.state; overtime = false; plan = G.preset(state); persist(); render(true); reportModal(result.report);
      } else if (action === 'exam') {
        hideToast();
        state = G.examChoice(state, Number(b.dataset.choice)); persist(); render(true);
      }
    } catch (error) { toast(error.message || '这次操作没有完成，请再试一次。'); }
  });
  document.addEventListener('change', function (e) {
    if (!state) return;
    if (e.target.id === 'focus-select') { focus = Number(e.target.value); persist(); }
    else if (e.target.id === 'overtime') {
      overtime = e.target.checked;
      const max = G.budget(state, overtime);
      let excess = G.KEYS.reduce((n,k) => n + plan[k], 0) - max;
      for (const key of ['dental','english','politics','review','relate','clinic','rest']) {
        while (excess > 0 && plan[key] > 0) { plan[key]--; excess--; }
      }
      persist(); render();
    }
  });
  window.yangyiBack = function () {
    if (modal.open) { modal.close(); return true; }
    if (state && tab !== 'week') { tab = 'week'; render(true); return true; }
    return false;
  };
  render(true);
})();
