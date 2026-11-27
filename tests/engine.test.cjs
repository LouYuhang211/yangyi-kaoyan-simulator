const { test } = require('node:test');
const assert = require('node:assert/strict');
const G = require('../engine.js');
const Events = require('../events.js');

function selectAffordable(s, preferred = 0) {
  const options = s.event.choices;
  const index = options[preferred] && (options[preferred].effects.money || 0) + s.money >= 0 ? preferred :
    options.findIndex(c => (c.effects.money || 0) >= 0 || s.money + c.effects.money >= 0);
  assert.ok(index >= 0, 'Every event has at least one free option');
  return G.chooseEvent(s, index);
}
function run(seed, strategy = 'adaptive') {
  let s = G.create(seed), rounds = 0;
  const visited = [];
  while (s.stage === 'planning') {
    assert.ok(++rounds < 65, 'Year must terminate');
    visited.push(s.day);
    s = selectAffordable(s);
    let plan = G.preset(s, strategy === 'recovery' ? 'recover' : 'balanced');
    const options = {};
    if (strategy === 'adaptive') {
      if (s.energy < 40 || s.stress > 72 || s.fatigue > 56) plan = G.preset(s, 'recover');
      if (s.support < 48 && plan.dental >= 2) { plan.dental--; plan.relate++; }
      if (s.day >= 181 && s.politics < 70 && plan.dental >= 2) { plan.dental--; plan.politics++; }
    } else if (strategy === 'overwork') {
      options.overtime = true;
      plan = { dental: G.budget(s, true), english: 0, politics: 0, review: 0, clinic: 0, relate: 0, rest: 0 };
    } else if (strategy === 'idle') {
      plan = { dental: 0, english: 0, politics: 0, review: 0, clinic: 0, relate: 0, rest: G.budget(s) };
    }
    s = G.advance(s, plan, options).state;
    for (const k of ['energy', 'stress', 'clinic', 'english', 'politics', 'practice']) assert.ok(Number.isFinite(s[k]) && s[k] >= 0 && s[k] <= 100);
  }
  while (s.stage === 'exam') s = G.examChoice(s, 0);
  return { s, rounds, visited };
}

test('a complete high-pressure year crosses the exact internship dates and December 19 exam', () => {
  const { s, visited, rounds } = run(7456);
  assert.ok(visited.includes(59), 'March 1 must be a playable boundary');
  assert.ok(visited.includes(120), 'May 1 must be a playable boundary');
  assert.equal(s.day, 352);
  assert.equal(G.date(s.day).text, '12月19日');
  assert.equal(s.stage, 'finished');
  assert.ok(s.final.score && s.examStep === 3);
  assert.ok(rounds >= 50 && rounds < 60);
});
test('same seed and decisions reproduce the entire year', () => {
  assert.deepEqual(run(12345).s, run(12345).s);
  assert.notDeepEqual(run(111).s.recentEvents, run(222).s.recentEvents);
});
test('over-allocation, negative values, unanswered events and fractional slots cannot advance time', () => {
  const s = G.create(1);
  assert.throws(() => G.advance(s, G.preset(s)), /先处理/);
  const a = G.chooseEvent(s, 0), plan = G.preset(a);
  plan.dental += 100;
  assert.throws(() => G.advance(a, plan), /超过/);
  plan.dental = -1;
  assert.throws(() => G.advance(a, plan), /非负整数/);
  plan.dental = 1.2;
  assert.throws(() => G.advance(a, plan), /非负整数/);
  assert.equal(a.day, 0, 'Invalid plans must not mutate source state');
});
test('overtime borrows exactly once from the next round and costs health', () => {
  const a = G.chooseEvent(G.create(64), 1);
  const normal = G.advance(a, G.preset(a)).state;
  const overtime = G.advance(a, G.preset(a, 'balanced', true), { overtime: true }).state;
  assert.equal(overtime.timeDebt, 1);
  assert.ok(overtime.energy < normal.energy);
  const b = selectAffordable(overtime);
  assert.equal(G.period(b).budget, Math.max(1, G.period(b).base + b.timeDelta - 1 - G.period(b).fatigueLoss + G.period(b).supportGain));
  const c = G.advance(b, G.preset(b, 'recover')).state;
  assert.equal(c.timeDebt, 0);
});
test('recovery creates a real route out of low health and high stress', () => {
  const a = G.chooseEvent(G.create(42), 1);
  a.energy = 9; a.stress = 96;
  const b = G.advance(a, G.preset(a, 'recover')).state;
  assert.ok(b.energy > 45);
  assert.ok(b.stress < 80);
  assert.equal(b.stage, 'planning');
});
test('neither blind overwork nor unlimited resting is an admission strategy', () => {
  const adaptive = run(7456), overwork = run(7456, 'overwork'), idle = run(7456, 'idle');
  assert.equal(overwork.s.final.type, 'pause');
  assert.ok(overwork.s.day < 352);
  assert.notEqual(idle.s.final.type, 'dream');
  assert.ok(adaptive.s.final.total > idle.s.final.total + 130);
});
test('event catalog is large, offers affordable exits, and avoids immediate repeats', () => {
  assert.ok(Events.pool.length >= 30);
  Object.values(Events.fixed).concat(Events.pool).forEach(e => {
    assert.equal(e.choices.length, 3);
    assert.ok(e.choices.some(c => !c.effects.money || c.effects.money >= 0), e.id + ' needs a free choice');
  });
  const { s } = run(661);
  const events = s.journal.filter(e => e.type === 'event');
  events.slice(1).forEach((e, i) => assert.notEqual(e.title, events[i].title));
});
test('corrupt saves are rejected, valid saves survive round trips', () => {
  assert.equal(G.restore('{not json'), null);
  assert.equal(G.restore('{"version":1}'), null);
  const s = G.chooseEvent(G.create(33), 1);
  assert.deepEqual(G.restore(JSON.stringify(s)), s);
  const wrong = JSON.parse(JSON.stringify(s)); wrong.topics[2] = null;
  assert.equal(G.restore(wrong), null);
});
test('accumulated fatigue matters even with full immediate energy, and recovery reduces it', () => {
  const s = G.chooseEvent(G.create(42), 1);
  s.day = 120; s.energy = 100; s.fatigue = 82; s.event = null;
  const tiredBudget = G.period(s).budget, tiredEfficiency = G.efficiency(s);
  const fresh = JSON.parse(JSON.stringify(s)); fresh.fatigue = 10;
  assert.equal(G.period(fresh).budget, tiredBudget + 1);
  assert.ok(G.efficiency(fresh) > tiredEfficiency + 0.2);
  const next = G.advance(s,G.preset(s,'recover')).state;
  assert.ok(next.fatigue < s.fatigue);
});
test('maintaining relationships spends time and money but increases usable support', () => {
  const s = G.chooseEvent(G.create(42), 1); s.day=120; s.event=null; s.support=78;
  const plan = G.preset(s); plan.dental--; plan.relate++;
  const noSocial = G.advance(s,G.preset(s)).report;
  const social = G.advance(s,plan).report;
  assert.ok(social.support > noSocial.support);
  const trusted=JSON.parse(JSON.stringify(s));trusted.support=85;
  assert.equal(G.period(trusted).budget,G.period(s).budget+1);
});
test('the extreme target is rare but achievable; a static template never guarantees success', () => {
  const adaptive=Array.from({length:30},(_,i)=>run(i+1,'adaptive').s);
  const balanced=Array.from({length:30},(_,i)=>run(i+1,'balanced').s);
  const victories=adaptive.filter(s=>s.final.type==='dream'||s.final.type==='cost').length;
  assert.ok(victories>0 && victories<=10,'A strong reference strategy should sometimes win, but most seeds remain below the extreme target');
  assert.equal(balanced.filter(s=>s.final.type==='dream'||s.final.type==='cost').length,0);
});

if (process.env.SIMULATE) {
  for (const strategy of ['adaptive', 'balanced', 'overwork', 'idle']) {
    const rows = Array.from({ length: 30 }, (_, i) => run(i + 1, strategy).s);
    console.log(strategy, { average: Math.round(rows.reduce((n, s) => n + (s.final.total || 0), 0) / rows.length),
      dreams: rows.filter(s => s.final.type === 'dream').length, pause: rows.filter(s => s.final.type === 'pause').length });
  }
}
