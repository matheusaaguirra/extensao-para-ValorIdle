'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const VC = require('../core.js');
const { fakeSave } = require('./fake-save.js');

const NOW = Date.UTC(2026, 11, 22, 18, 0, 0);
const MIN = 60000, HOUR = 3600000, DAY = 86400000;
const snap = (over, power = 5000, now = NOW) => VC.snapshot(fakeSave(now, over), power, now);
const keyed = (s, key = 'valor-idle-save-v1') => Object.assign({ key }, s);

test('pickSave: chave válida, save com heróis e maior savedAt', () => {
  const e = (k, v) => [k, typeof v === 'string' ? v : JSON.stringify(v)];
  const r = VC.pickSave([
    e('valor-idle-save-v1', { savedAt: 10, heroes: [] }),
    e('valor-idle-save-v1:abc', { savedAt: 20, heroes: [] }),
    e('valor-idle-save-v1:bad', '{quebrado'),
    e('valor-idle-save-v1:x', { savedAt: 99 }),
    e('valor-idle-save-v1:n', 'null'),
    e('valor-idle-save-v1-backup', { savedAt: 100, heroes: [] }),
    e('outra', { savedAt: 100, heroes: [] }),
  ]);
  assert.equal(r.key, 'valor-idle-save-v1:abc');
  assert.equal(VC.pickSave([]), null);
  assert.equal(VC.pickSave(undefined), null);
});

test('snapshot e funções toleram save malformado', () => {
  for (const bad of [null, {}, { heroes: 'x', party: 5, prog: null, cd: [], chests: 'a', bst: 1, dung: 3, items: {} }, { heroes: [null, 3, {}, { id: 1 }] }]) {
    const s = VC.snapshot(bad, undefined, NOW);
    assert.ok(Array.isArray(s.heroes) && Array.isArray(s.party));
    assert.equal(s.power, null);
    VC.chestTimers(s, NOW);
    VC.evaluateAlerts(null, s, {}, NOW);
    VC.goalStatus({ type: 'hero', heroId: 1, target: 10 }, s, null);
    VC.goalStatus({ type: 'gold', target: 10 }, s, null);
    VC.goalStatus({ type: 'stage', target: 10 }, s, null);
    VC.diffSample(keyed(s), keyed(s));
  }
});

test('parsePower', () => {
  const cases = [['104K', 104000], ['1,2M', 1200000], ['5,87M', 5870000], ['980', 980], ['1.234', 1234], ['1.234.567', 1234567], ['2B', 2e9], ['1,5T', 1.5e12], ['1.5K', 1500], [' 12 K ', 12000]];
  for (const [t, v] of cases) assert.equal(VC.parsePower(t), v, t);
  for (const t of ['', 'abc', '—', '12X', null, undefined]) assert.equal(VC.parsePower(t), null);
});

test('fases', () => {
  assert.deepEqual([VC.stageInfo(0).world, VC.stageInfo(0).phase], [1, 1]);
  const i = VC.stageInfo(219);
  assert.deepEqual([i.diff, i.world, i.phase, i.boss], [1, 2, 10, true]);
  assert.match(VC.stageLabel(219), /^Difícil 2-10 · Mercado de Areia \(chefe\)$/);
  assert.equal(VC.stageLabel(null), '—');
});

test('diffSample: XP do maior ganho na equipe e ouro positivo', () => {
  const a = keyed(snap({}, 1, NOW));
  const b = keyed(snap({ gold: 126000 }, 1, NOW + 30000));
  b.heroes[0].txp += 500; b.heroes[1].txp += 700; b.heroes[5].txp += 9999; // fora da equipe
  assert.deepEqual(VC.diffSample(a, b), { xpGain: 700, goldGain: 1000, net: 1000, dur: 30000 });
});

test('diffSample: gasto, txp menor, troca de conta, buraco e save antigo', () => {
  const a = keyed(snap({}, 1, NOW));
  const spent = keyed(snap({ gold: 1000 }, 1, NOW + 30000));
  spent.heroes.forEach((h) => { h.txp = 0; });
  const d = VC.diffSample(a, spent);
  assert.deepEqual([d.xpGain, d.goldGain, d.net], [0, 0, -124000]);
  const zero = { xpGain: 0, goldGain: 0, net: 0, dur: 0 };
  const other = keyed(snap({ gold: 1e9 }, 1, NOW + 30000), 'valor-idle-save-v1:b');
  assert.deepEqual(VC.diffSample(a, other), zero);
  assert.deepEqual(VC.diffSample(a, keyed(snap({ gold: 1e9 }, 1, NOW + 6 * MIN))), zero);
  assert.deepEqual(VC.diffSample(a, a), zero);
  assert.deepEqual(VC.diffSample(null, a), zero);
});

test('rates ignora intervalos sem cobertura e exige 5 min', () => {
  const rec = (t, dur, x) => ({ t, dur, xpGain: x, goldGain: x * 2, net: -x });
  const list = [rec(NOW - 40 * MIN, 0, 1e9), rec(NOW - 3 * MIN, MIN, 100), rec(NOW - 2 * MIN, MIN, 100)];
  let r = VC.rates(list, HOUR, NOW);
  assert.equal(r.ready, false);
  for (let i = 0; i < 3; i++) list.push(rec(NOW - i * 1000, MIN, 100));
  r = VC.rates(list, HOUR, NOW);
  assert.equal(r.ready, true);
  assert.equal(r.xpPerHour, 6000);
  assert.equal(r.goldPerHour, 12000);
  assert.equal(r.netGoldPerHour, -6000);
  assert.equal(VC.rates([], HOUR).xpPerHour, null);
  assert.equal(VC.rates([rec(NOW - 2 * HOUR, MIN, 5)], HOUR, NOW).coveredMs, 0);
});

test('series: faixas sem dados ficam vazias', () => {
  const s = VC.series([{ t: NOW - 1000, dur: MIN, xpGain: 10, goldGain: 0, power: 7 }], HOUR, NOW, 'xp', 6);
  assert.equal(s.length, 6);
  assert.equal(s[0].v, null);
  assert.equal(s[5].v, 600);
  assert.equal(VC.series([{ t: NOW - 1000, power: 7 }], HOUR, NOW, 'power', 6)[5].v, 7);
});

test('xpToLevel respeita raridade e progresso; raridade não limita o nível', () => {
  const xp = globalThis.VC_DATA.xp;
  const h = { lv: 2, r: 1, xp: 5 };
  assert.equal(VC.xpToLevel(h, 4), Math.ceil(xp[1] * 1.2) + Math.ceil(xp[2] * 1.2) - 5);
  assert.equal(VC.xpToLevel(h, 2), 0);
  assert.ok(VC.xpToLevel(h, 71) > 0);
  assert.ok(VC.xpToLevel({ lv: 93, r: 4, xp: 0 }, 120) > 0);
  assert.equal(VC.xpToLevel(h, VC.MAX_LEVEL + 1), null);
  assert.ok(VC.xpToLevel({ lv: VC.MAX_LEVEL - 1, r: 0, xp: 0 }, VC.MAX_LEVEL) > 0);
  assert.equal(VC.xpToLevel({ lv: 1, r: 9 }, 3), null);
  assert.equal(VC.xpToLevel(null, 3), null);
});

test('metas: herói, ouro, poder e fase', () => {
  const s = snap();
  const rt = { ready: true, xpPerHour: 1000, netGoldPerHour: 5000 };
  const hero = VC.goalStatus({ type: 'hero', heroId: 1, target: 30 }, s, rt);
  assert.ok(hero.etaMs > 0);
  assert.equal(VC.goalStatus({ type: 'hero', heroId: 6, target: 45 }, s, rt).note, 'coloque o herói na equipe');
  assert.equal(VC.goalStatus({ type: 'hero', heroId: 1, target: 30 }, s, { ready: false }).note, 'coletando dados…');
  assert.equal(VC.goalStatus({ type: 'gold', target: 130000 }, s, rt).etaMs, HOUR);
  assert.equal(VC.goalStatus({ type: 'gold', target: 130000 }, s, { ready: true, netGoldPerHour: -1 }).note, 'seu ouro não está subindo');
  const p = VC.goalStatus({ type: 'power', target: 10000 }, s, rt);
  assert.deepEqual([p.progress, p.etaMs], [0.5, null]);
  assert.equal(VC.goalStatus({ type: 'stage', target: 57 }, s, rt).done, true);
  assert.equal(VC.goalStatus({ type: 'stage', target: 58 }, s, rt).done, false);
});

test('baús: extrapolação limitada a 60 s', () => {
  const s = snap();
  assert.equal(VC.chestTimers(s, NOW + 20000).branco.remaining, 30);
  assert.equal(VC.chestTimers(s, NOW + HOUR).azul.remaining, 240);
  assert.equal(VC.chestTimers(s, NOW).dourado.ready, true);
  assert.equal(VC.chestTimers(VC.snapshot({}, null, NOW), NOW).azul.remaining, null);
});

test('masmorras e virada do dia em São Paulo', () => {
  const before = Date.UTC(2026, 11, 23, 2, 59, 0), after = Date.UTC(2026, 11, 23, 3, 1, 0);
  assert.equal(VC.dayKeyBR(before), '2026-12-22');
  assert.equal(VC.dayKeyBR(after), '2026-12-23');
  const d = { day: '2026-12-22', n: 2 };
  assert.equal(VC.dungeonsLeft(d, before), 0);
  assert.equal(VC.dungeonsLeft(d, after), 2);
  assert.equal(VC.dungeonsLeft({ day: '2026-12-22' }, before), 1);
  assert.equal(VC.dungeonsLeft(null, before), null);
});

test('avisos: nunca na primeira vez, uma vez por transição', () => {
  const base = { cd: { branco: 0, azul: 0, dourado: 100500, vermelho: 100500 }, bst: {}, items: [] };
  const first = VC.evaluateAlerts(null, snap(Object.assign({}, base, { cd: { dourado: 0, vermelho: 0 } })), {}, NOW);
  assert.equal(first.alerts.length, 0);
  let r = VC.evaluateAlerts(null, snap(base), {}, NOW);
  const ready = snap(Object.assign({}, base, { cd: { dourado: 0, vermelho: 100500 }, items: new Array(190).fill({}), bst: { xp: NOW + 4 * MIN }, vipEnd: NOW + HOUR }));
  r = VC.evaluateAlerts(r.state, ready, {}, NOW);
  assert.deepEqual(r.alerts.map((a) => a.key).sort(), ['bag_items', 'boost_xp', 'dourado', 'vip']);
  r = VC.evaluateAlerts(r.state, ready, {}, NOW);
  assert.equal(r.alerts.length, 0);
  // oscilação pequena na extrapolação não repete
  const jitter = snap({ cd: { dourado: 100002, vermelho: 100500 }, bst: {}, items: [] });
  r = VC.evaluateAlerts(r.state, jitter, {}, NOW);
  r = VC.evaluateAlerts(r.state, ready, {}, NOW);
  assert.ok(!r.alerts.some((a) => a.key === 'dourado'));
});

test('avisos: derrota no máximo uma vez por hora, desligados e chefe fácil', () => {
  const lose = (f) => snap({ prog: { max: 59, cur: 58, auto: true, farm: f } });
  let r = VC.evaluateAlerts(null, lose(0), {}, NOW);
  const step = (f, t) => { r = VC.evaluateAlerts(r.state, lose(f), {}, t); return r.alerts.filter((a) => a.type === 'lost').length; };
  assert.equal(step(1, NOW + MIN), 1);
  assert.equal(step(0, NOW + 2 * MIN), 0);
  assert.equal(step(1, NOW + 3 * MIN), 0);
  assert.equal(step(0, NOW + 4 * MIN), 0);
  assert.equal(step(1, NOW + 20 * MIN), 0);
  assert.equal(step(0, NOW + 21 * MIN), 0);
  assert.equal(step(1, NOW + 62 * MIN), 1);

  const boss = (power) => snap({ prog: { max: 59, cur: 59, auto: false, farm: 0 } }, power);
  r = VC.evaluateAlerts(null, boss(100), {}, NOW);
  const off = VC.evaluateAlerts(r.state, boss(1e9), { alerts: { boss: false } }, NOW);
  assert.equal(off.alerts.length, 0);
  const unknown = VC.evaluateAlerts(off.state, boss(null), {}, NOW);
  assert.equal(VC.evaluateAlerts(unknown.state, boss(1e9), {}, NOW).alerts.length, 0);
  assert.equal(VC.evaluateAlerts(r.state, boss(1e9), {}, NOW).alerts[0].type, 'boss');
});

test('avisos: baú liberado não avisa quem já repete chefe', () => {
  const at = (cur, auto, dourado) => snap({ prog: { max: 59, cur, auto, farm: 0 }, cd: { dourado, vermelho: 0 }, bst: {}, items: [] }, 10);
  const run = (cur, auto) => VC.evaluateAlerts(VC.evaluateAlerts(null, at(cur, auto, 100500), {}, NOW).state, at(cur, auto, 0), {}, NOW).alerts.map((a) => a.type);
  assert.deepEqual(run(59, false), []);
  assert.deepEqual(run(59, true), ['dourado']);
  assert.deepEqual(run(55, false), ['dourado']);
});

test('avisos: meta alcançada', () => {
  const goals = [{ id: 'a', type: 'gold', target: 200000 }];
  let r = VC.evaluateAlerts(null, snap(), { goals }, NOW);
  r = VC.evaluateAlerts(r.state, snap({ gold: 250000 }), { goals }, NOW);
  assert.deepEqual(r.alerts.map((a) => a.type), ['goal']);
  // meta criada já concluída não avisa
  r = VC.evaluateAlerts(r.state, snap({ gold: 250000 }), { goals: goals.concat({ id: 'b', type: 'gold', target: 5 }) }, NOW);
  assert.equal(r.alerts.length, 0);
});

test('compactHistory: 48 h por minuto, depois por hora, 60 dias', () => {
  const rec = (t, extra) => Object.assign({ t, dur: MIN, xpGain: 1, goldGain: 2, net: 2, gold: t, power: 5 }, extra);
  const hourStart = Math.floor((NOW - 3 * DAY) / HOUR) * HOUR;
  const samples = [rec(NOW - 70 * DAY), rec(hourStart), rec(hourStart + MIN, { power: null }), rec(hourStart + 2 * HOUR), rec(NOW - MIN)];
  const a = VC.compactHistory(samples, [], NOW);
  assert.equal(a.samples.length, 1);
  assert.equal(a.hourly.length, 2);
  assert.deepEqual([a.hourly[0].dur, a.hourly[0].xpGain, a.hourly[0].goldGain, a.hourly[0].gold, a.hourly[0].power], [2 * MIN, 2, 4, hourStart + MIN, 5]);
  const b = VC.compactHistory(a.samples, a.hourly, NOW);
  assert.deepEqual(b, a);
});

test('formatação e CSV', () => {
  assert.equal(VC.fmtNum(1200000), '1,2M');
  assert.equal(VC.fmtNum(null), '—');
  assert.equal(VC.fmtDur(3720000), '1 h 02 min');
  assert.equal(VC.toCSV([{ t: NOW, gold: 1 }]).split('\r\n').length, 2);
});
