'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const VCF = require('../food.js');
const VC = globalThis.VC, VCG = globalThis.VCG;

const NOW = Date.UTC(2026, 11, 30, 15);
const hero = (id, a, r, lv, over) => Object.assign({ id, a, r, lv, b: [60, 60, 60, 60, 60, 60], xp: 0, txp: Math.floor(VCF.levelXp(lv, r)), eq: {} }, over);
function save(over) {
  return Object.assign({
    gold: 0, party: [1, 2, 3, 4, 5], items: [], cons: {},
    heroes: [hero(1, 2, 4, 90), hero(2, 0, 3, 60), hero(3, 5, 3, 60), hero(4, 8, 3, 60), hero(5, 12, 3, 60), hero(6, 3, 0, 90), hero(7, 13, 0, 40)],
  }, over);
}
const plan = (s, cfg) => VCF.plan(s, cfg, null, NOW);

// valores tirados do código do jogo (heroTotXp), com folga para o arredondamento da tabela
test('levelXp e XP total batem com o jogo', () => {
  for (const [lv, xp] of [[30, 59983], [100, 4645106], [200, 41467056], [300, 128358597]]) assert.ok(Math.abs(VCF.levelXp(lv, 3) - xp) <= lv, String(lv));
  assert.equal(VCF.totalXp({ lv: 1, r: 0, xp: 5, txp: 900 }), 900);
});
test('addXp sobe vários níveis e guarda a sobra', () => {
  const h = { id: 1, r: 0, lv: 1, xp: 0, txp: 0 };
  const to = VCF.addXp(h, VCF.levelXp(50, 0) + 7);
  assert.deepEqual([to.lv, to.xp], [50, 7]);
  assert.equal(h.lv, 1);
});
test('a raridade do doador não muda a XP que passa', () => {
  const xp = 500000, a = VCF.totalXp({ r: 0, ...VCF.addXp({ r: 0, lv: 1, xp: 0, txp: 0 }, xp) }), b = VCF.totalXp({ r: 4, ...VCF.addXp({ r: 4, lv: 1, xp: 0, txp: 0 }, xp) });
  assert.equal(a, b);
});

test('plano: maior doador com a maior transferência que o jogador tem', () => {
  const p = plan(save({ cons: { xp50: 1, xp20: 1 } }), { target: 1 });
  assert.deepEqual(p.steps.map((x) => [x.donor.id, x.k, x.cost]), [[6, 'xp50', 0], [7, 'xp20', 0]]);
  assert.equal(p.steps[0].amount, Math.floor(p.steps[0].donor.xp * 0.5));
  assert.ok(p.target.to > p.target.from && p.target.after > p.target.before);
  assert.equal(p.steps[p.steps.length - 1].to, p.target.to);
});
test('plano: respeita ouro, limite do dia e porcentagem mínima', () => {
  const day = VC.dayKeyBR(NOW);
  const plan = (s, cfg) => VCF.plan(s, Object.assign(cfg, { target: 2 }), null, NOW); // nível baixo: até a de 10% sobe 1 nível
  assert.equal(plan(save(), { target: 1 }).steps.length, 0);
  assert.equal(plan(save({ gold: 8e5 }), { target: 1 }).steps[0].k, 'xp30');
  assert.equal(plan(save({ gold: 8e5 }), { target: 1 }).cost, 8e5);
  assert.equal(plan(save({ gold: 5e5 }), { target: 1 }).steps[0].k, 'xp20');
  assert.equal(plan(save({ gold: 3e5 }), { target: 1 }).steps.length, 0);
  assert.equal(plan(save({ gold: 3e5 }), { target: 1, min: 0.1 }).steps[0].k, 'xp10');
  assert.equal(plan(save({ gold: 8e5, xpBuy: { d: day, xp30: 2 } }), { target: 1 }).steps[0].k, 'xp20');
  assert.equal(plan(save({ gold: 8e5, xpBuy: { d: '2026-12-29', xp30: 2 } }), { target: 1 }).steps[0].k, 'xp30');
});
test('quem não pode doar fica de fora', () => {
  const out = (over, extra) => plan(save(Object.assign({ cons: { xp50: 9 }, heroes: save().heroes.slice(0, 5).concat(hero(6, 3, 0, 80, over)) }, extra)), { target: 1 }).steps.length;
  assert.equal(out({}), 1);
  for (const o of [{ lk: true }, { br: 1 }, { r: 7 }, { ex: 'x' }, { vs: 'vsabc', vl: NOW + 1 }]) assert.equal(out(o), 0, JSON.stringify(o));
  assert.equal(out({ vs: 'vsabc', vl: NOW - 1 }), 1);
  for (const o of [{ pvp: { atk: [6] } }, { pvp: { def: [6] } }, { gbt: [6] }, { twt: [6] }, { dunPs: 0, presets: [{ ids: [6] }] }]) assert.equal(out({}, o), 0, JSON.stringify(o));
  assert.equal(out({}, { dunPs: -1, presets: [{ ids: [6] }] }), 1);
});
test('guardar: Mítico e melhor time já vêm guardados, e o jogador manda', () => {
  const s = save({ cons: { xp50: 9 }, heroes: save().heroes.slice(0, 5).concat(hero(6, 3, 5, 80)) });
  assert.equal(plan(s, { target: 1 }).steps.length, 0);
  assert.equal(plan(s, { target: 1, keep: { 6: false } }).steps.length, 1);
  assert.equal(plan(save({ cons: { xp50: 9 } }), { target: 1, keep: { 6: true } }).steps[0].donor.id, 7);
  const kept = VCF.plan(save({ cons: { xp50: 9 } }), { target: 1 }, { best: [{ id: 6 }] }, NOW);
  assert.equal(kept.steps[0].donor.id, 7);
});
test('quem recebe: mais poder e mais níveis podem ser heróis diferentes', () => {
  const p = plan(save({ cons: { xp50: 1 } }));
  const of = (id) => p.options.find((o) => o.id === id);
  for (const o of p.options) {
    assert.ok(of(p.byPower).push >= o.push);
    assert.ok(of(p.byStage).levels >= o.levels);
  }
  assert.equal(p.target.id, p.byPower);
  assert.equal(plan(save(), { target: 99 }).chosen, null);
});

test('expedição: XP e níveis iguais aos do jogo', () => {
  assert.equal(VCF.expedXp(0, 12), 650477);
  assert.equal(VCF.expedXp(0, 5), 0);
  assert.deepEqual([2999, 3000, 299999, 300000].map(VCF.expedTier), [-1, 0, 0, 1]);
});
test('avisa quando a comida de agora é o herói que vale treinar', () => {
  assert.equal(plan(save({ cons: { xp50: 1 } }), { target: 1 }).early, true);
  assert.equal(plan(save(), { target: 1 }).early, false);
});
test('compra que não sobe nenhum nível não entra', () => {
  const s = save({ gold: 1e7, heroes: save().heroes.slice(0, 5).concat(hero(6, 3, 0, 20)) });
  assert.deepEqual([plan(s, { target: 1 }).steps.length, plan(s, { target: 1 }).cost], [0, 0]);
});
test('treino: escolhe quem aguenta a expedição, ou diz o nível que falta', () => {
  const p = plan(save(), { target: 1 });
  assert.equal(p.trainee.id, 6);
  assert.equal(p.trainee.need, null);
  assert.ok(p.future[3].by[0].to > p.future[0].by[0].to);
  const weak = plan(save({ heroes: save().heroes.slice(0, 5).concat(hero(7, 13, 0, 2)) }), { target: 1 }).trainee;
  assert.ok(weak.need > 2);
  assert.equal(plan(save({ heroes: save().heroes.slice(0, 5) }), { target: 1 }).trainee, null);
});

test('mercado: lê o herói e ordena pelo ouro total', () => {
  const card = (over) => Object.assign({ id: 'a', kind: 'hero', cur: 'gold', title: 'Raga', slotName: 'DPS · Nv 60', r: 2, price: '100K' }, over);
  const a = VCF.parseHero(card()), b = VCF.parseHero(card({ id: 'b', slotName: 'DPS · Nv 90', price: '150K' }));
  assert.deepEqual([a.lv, a.price, a.xp], [60, 100000, Math.floor(VCF.levelXp(60, 2))]);
  for (const o of [{ kind: 'item' }, { cur: 'dia' }, { mine: true }, { auction: true }, { r: 7 }, { title: 'Raga Brilhante' }, { slotName: 'Arma' }, { slotName: 'DPS · Nv 1' }]) assert.equal(VCF.parseHero(card(o)), null, JSON.stringify(o));
  const list = VCF.marketFood([a, b], save({ gold: 5e5, cons: {} }), NOW, 0.2);
  assert.equal(list[0].id, 'b');
  assert.equal(list[0].use.total, 150000 + 4e5);
  assert.equal(list[0].affordable, false);
  assert.equal(VCF.marketFood([a], save({ cons: { xp50: 1 } }), NOW, 0.2)[0].use.total, 100000);
});

test('XP por hora ignora a XP que veio de comida', () => {
  const rec = (t, heroes) => ({ key: 'k', savedAt: t, gold: 0, party: [1, 2], heroes });
  const d = VC.diffSample(rec(1000, [{ id: 1, txp: 100 }, { id: 2, txp: 50 }, { id: 9, txp: 1e6 }]), rec(31000, [{ id: 1, txp: 500600 }, { id: 2, txp: 550 }]));
  assert.equal(d.xpGain, 500);
});
test('Celestial e Divino usam o poder certo', () => {
  assert.deepEqual([7, 8].map((r) => globalThis.VC_DATA.rar[r].mult), [4, 5]);
  assert.equal(VCG.model(save({ heroes: [hero(1, 2, 8, 90)], party: [1] })).party[0].ri, 8);
});

// ---------- time de comida ----------
const { swapsBack } = require('../mover.js');
const CTX = { max: 160, xp: 1, stages: {}, power: null };
const squad = (s, cfg, ctx) => VCF.squad(s, cfg || {}, VCG.teamAdvice(s), NOW, Object.assign({}, CTX, ctx));

test('ritmo: mais poder rende mais e vence mais; time fraco demais não tem ritmo', () => {
  const team = (p) => ['dps', 'healer', 'tank', 'buffer', 'debuffer'].map((role) => ({ role, power: p / 5 }));
  const rec = globalThis.VC_DATA.refPow;
  for (const s of [40, 129, 130, 300]) {
    const at = [1, 2, 4, 8].map((k) => VCF.pace(team(rec[s] * k), s));
    for (let i = 1; i < at.length; i++) assert.ok(at[i].mobs > at[i - 1].mobs && at[i].win >= at[i - 1].win - 1e-6, `${s} ${i}`);
    assert.equal(VCF.pace(team(rec[s] * 0.5), s), null);
  }
  const b = VCF.bestStage(team(rec[100] * 2), 160);
  assert.ok(b.s > 60 && b.s < 160 && b.win >= 0.9);
  assert.equal(VCF.bestStage([{ role: 'dps', power: 0 }], 160), null);
});
test('tempo de cada nível: desconta a XP que já tem e soma certo', () => {
  const h = { r: 0, lv: 50, xp: 100 }, t = VCF.levelTimes(h, 1000, 3);
  assert.deepEqual(t.map((x) => x.lv), [51, 52, 53]);
  assert.ok(Math.abs(t[0].ms - (VC.needXp(50, 0) - 100) * 3600) < 1e-6);
  assert.ok(Math.abs(t[2].total - (t[0].ms + t[1].ms + t[2].ms)) < 1e-6);
  const to = VCF.addXp({ id: 1, r: 0, lv: 50, xp: 100, txp: 0 }, (t[2].total / 3600000) * 1000 + 1);
  assert.equal(to.lv, 53);
  assert.equal(VCF.levelTimes(h, 0, 3).length, 0);
  assert.equal(VCF.levelTimes({ r: 0, lv: VC.MAX_LEVEL, xp: 0 }, 1000, 3).length, 0);
});
test('time de comida: quem recebe fica, comida entra, sem personagem repetido e sem mexer na equipe principal', () => {
  const s = save(), q = squad(s, { target: 1 });
  assert.ok(q.options.length >= 2);
  for (const o of q.options) {
    assert.equal(o.team.length, 5);
    assert.equal(new Set(o.team.map((x) => x.a)).size, 5);
    assert.equal(o.team[0].id, 1);
    assert.deepEqual(o.team.filter((x) => x.job === 'food').map((x) => x.id).sort(), [6, 7].slice(0, o.n));
    assert.equal(o.swaps.length, o.n);
    assert.ok(o.win >= 0.9 && o.s <= 160 && o.perHour > 0);
  }
  assert.equal(squad(s, { target: 1, count: 1 }).chosen.n, 1);
  assert.equal(q.food[0].id, 6);
  assert.ok(q.reach.every((r) => r.with >= 90));
});
test('time de comida: respeita Guardar, uso em outro time e mesmo personagem de quem recebe', () => {
  const foods = (s, cfg) => { const q = squad(s, Object.assign({ target: 1 }, cfg)); return q.chosen ? q.food.map((f) => f.id).sort() : []; };
  assert.deepEqual(foods(save(), { keep: { 6: true }, count: 4 }), [7]);
  assert.deepEqual(foods(save({ pvp: { atk: [6] } })), [7]);
  assert.deepEqual(foods(save(), { keep: { 6: true, 7: true } }), []);
  assert.deepEqual(foods(save({ heroes: save().heroes.slice(0, 5).concat(hero(6, 2, 0, 90)) })), []);
  assert.ok(foods(save(), { keep: { 3: false }, count: 3 }).includes(3)); // da equipe, só com permissão
});
test('time de comida: a comida entra com os itens de quem sai', () => {
  const bare = squad(save(), { target: 1, count: 1 }).chosen;
  const out = bare.swaps[0].out, s = save({ items: [{ id: 50, s: 'arma', r: 4, st: { atk: 90 }, eq: out }] });
  s.heroes.find((h) => h.id === out).eq = { arma: 50 };
  const o = VCF.squad(s, { target: 1, count: 1 }, null, NOW, CTX).options[0], sw = o.swaps[0];
  if (sw.out === out) assert.ok(sw.gear && o.team.find((x) => x.id === 6).power > bare.team.find((x) => x.id === 6).power);
  else assert.ok(o.team.some((x) => x.id === out && x.power > 0));
});
test('time de comida: a medição do jogador corrige a XP por hora', () => {
  const s = save(), a = squad(s, { target: 1 }), st = a.normal.s;
  const per = a.normal.perHour * 1.4, stages = { [st]: { xp: per / VCG.frontMul(st, 160), xpDur: 3600000, gold: 0, goldDur: 0, pw: 1000 } };
  const b = squad(s, { target: 1 }, { stages, power: 1000 });
  assert.ok(b.measured && !a.measured);
  assert.ok(Math.abs(b.normal.perHour / per - 1) < 0.01, String(b.normal.perHour / per));
});
test('time de comida montado: continua o mesmo recebedor e a mesma comida', () => {
  const s = save(), q = squad(s, { target: 1, count: 1 }), sw = q.chosen.swaps[0];
  const back = { party: s.party, s: 150, auto: true, target: 1, normal: q.normal };
  const s2 = save({ party: s.party.map((id) => (id === sw.out ? sw.in : id)) });
  const r = squad(s2, { back });
  assert.ok(r.active);
  assert.deepEqual([r.target.id, r.food.map((f) => f.id), r.chosen.swaps.length, r.normal], [1, [6], 0, q.normal]);
  assert.equal(VCF.activeBack(s, { back }), null);
  assert.deepEqual(swapsBack(s2.party, s.party, () => true), [{ in: sw.out, out: sw.in }]);
  assert.deepEqual(swapsBack([1, null, 3], [1, 2, 3], () => true), [{ in: 2, out: null }]);
  assert.deepEqual(swapsBack([1, 9, 3], [1, 2, 3], (id) => id !== 2), []);
});
