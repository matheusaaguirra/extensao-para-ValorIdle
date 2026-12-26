'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const VC = require('../core.js');
const G = require('../gear.js');

const NOW = Date.UTC(2026, 11, 22, 18, 0, 0);
const MIN = 60000, DAY = 86400000;
const D = globalThis.VC_DATA;

function rng(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function randomItem(R, id, s, sets) {
  const sl = D.slots.find((x) => x.s === s), r = Math.floor(R() * 7), rar = D.rar[r];
  const it = { id, s, r, nm: sl.keys[Math.floor(R() * (sets || sl.keys.length))], rf: R() < 0.5 ? Math.floor(R() * 10) : 0 };
  const v = () => rar.imin + Math.floor(R() * (rar.imax - rar.imin + 1));
  if (s === 'habilidade') it.md = { [D.mods[Math.floor(R() * D.mods.length)].k]: 0.05 + Math.round(R() * 300) / 1000 };
  else if (s === 'idolo') it.idl = [{ k: D.idols[Math.floor(R() * D.idols.length)].k, v: 0.02 + Math.round(R() * 300) / 1000 }];
  else it.st = { [G.STATS[Math.floor(R() * 6)]]: v(), [G.STATS[Math.floor(R() * 6)]]: v() };
  return it;
}
const randomHero = (R, id) => ({ id, a: Math.floor(R() * 16), r: Math.floor(R() * 7), lv: 1 + Math.floor(R() * 200), b: G.STATS.map(() => 10 + Math.floor(R() * 90)), eq: {} });
const wear = (h, it) => { it.eq = h.id; h.eq[it.s] = it.id; };
function randomSave(seed, nItems, nHeroes) {
  const R = rng(seed);
  const heroes = Array.from({ length: nHeroes || 5 }, (_, i) => randomHero(R, i + 1));
  const items = Array.from({ length: nItems }, (_, i) => randomItem(R, 100 + i, G.SLOTS[i % 6]));
  for (const h of heroes) for (const s of G.SLOTS) { const it = items.find((x) => x.s === s && !x.eq && R() < 0.4); if (it) wear(h, it); }
  return { savedAt: NOW, gold: 1e6, heroes, items, party: heroes.slice(0, 5).map((h) => h.id), prog: { max: 100, cur: 100, farm: 0 } };
}
const powers = (save) => { const m = G.model(save); return m.party.map((h) => G.heroPower(h, G.SLOTS.map((s) => h.eq[s] || null))); };
const sum = (a) => a.reduce((x, y) => x + y, 0);
const allIds = (r) => r.heroes.flatMap((h) => h.gear).filter((x) => x !== null);

// Valores calculados com as funções originais da wiki do jogo (svModel/gearCore/powerOf)
const CASES = {
  nu: { h: { a: 6, r: 3, lv: 40, b: [50, 60, 40, 30, 45, 35] }, items: [], want: 996.7003018830231 },
  alado4: {
    h: { a: 2, r: 4, lv: 93, b: [70, 55, 66, 40, 58, 30] },
    items: [
      { s: 'arma', r: 3, nm: 'Espada Longa', rf: 6, st: { atk: 18, crit: 17 }, x: { t: 'st', k: 'as', v: 19 } },
      { s: 'habilidade', r: 3, nm: 'Elmo Alado', md: { abilPow: 0.22, cdr: 0.1 } },
      { s: 'mouse', r: 4, nm: 'Cota de Malha', rf: 3, st: { def: 24, atk: 22 } },
      { s: 'mousepad', r: 2, nm: 'Perneiras de Escamas', st: { as: 14, crit: 12 } },
      { s: 'idolo', r: 3, nm: 'Anel de Rubi', rf: 9, idl: [{ k: 'critDmg', v: 0.224 }], x: { t: 'idl', k: 'bossDmg', v: 0.09 } },
    ],
    want: 25629.309661256426,
  },
  sagrado6: {
    h: { a: 0, r: 5, lv: 150, b: [40, 50, 55, 45, 35, 88] },
    items: [['arma', 'Martelo de Guerra'], ['habilidade', 'Elmo Sagrado'], ['mouse', 'Couraça Sagrada'], ['mousepad', 'Calça Sagrada'], ['teclado', 'Botas Sagradas'], ['idolo', 'Anel de Topázio']]
      .map(([s, nm], i) => Object.assign({ s, nm, r: 3 + (i % 3), rf: i }, s === 'habilidade' ? { md: { buffDur: 0.3 } } : s === 'idolo' ? { idl: [{ k: 'healPow', v: 0.3 }] } : { st: { sup: 25 + i, def: 20 } })),
    want: 82762.6350860068,
  },
};

test('poder igual ao das funções da wiki (valores fixos)', () => {
  for (const [name, c] of Object.entries(CASES)) {
    const h = Object.assign({ id: 1, eq: {} }, c.h);
    const items = c.items.map((x, i) => Object.assign({ id: i + 1 }, x));
    items.forEach((x) => wear(h, x));
    const got = powers({ heroes: [h], items, party: [1] })[0];
    assert.ok(Math.abs(got - c.want) / c.want < 1e-9, `${name}: ${got} != ${c.want}`);
  }
});

test('refino: atributo arredondado como no jogo, efeito pela metade, linha extra só em +6', () => {
  const it = G.normItem({ id: 1, s: 'arma', r: 3, nm: 'Espada Longa', rf: 5, st: { atk: 19 }, x: { t: 'st', k: 'def', v: 9 } });
  assert.deepEqual([it.st.atk, it.st.def, it.set], [Math.round(19 * 1.17), undefined, 'alado']);
  const ring = G.normItem({ id: 2, s: 'idolo', r: 3, nm: 'Anel de Rubi', rf: 6, idl: [{ k: 'goldGain', v: 0.1 }], x: { t: 'idl', k: 'dodge', v: 0.02 } });
  assert.ok(Math.abs(ring.md.goldGain - 0.1 * 1.11) < 1e-12);
  assert.equal(ring.md.dodge, 0.02);
});

test('itens e heróis quebrados não derrubam nada', () => {
  const save = {
    heroes: [null, {}, { id: 1, a: 99, r: 50, lv: 0, b: null, eq: { arma: 5 } }, { id: 2, a: 0, r: 20, lv: 3, eq: { arma: 6, mouse: 6 } }],
    items: [{}, null, 3, { id: 5 }, { id: 6, s: 'arma', r: 99, nm: 'Nada', st: { atk: 'x' }, idl: [null], md: 3 }],
    party: [1, 2, 7],
  };
  assert.doesNotThrow(() => {
    G.buildKits(save); G.weakestSlot(save); G.teamTips(save, NOW); G.partyBonus(save); G.teamPower(save); G.marketDeals(save, [], {}, NOW);
  });
  for (const bad of [null, {}, { items: {}, heroes: 3 }]) assert.doesNotThrow(() => G.buildKits(bad));
});

test('kits: nenhum item repetido, fixado não sai do herói, equipe nunca piora', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const save = randomSave(seed, 60);
    const pinned = save.items.find((x) => x.eq === 1);
    if (pinned) pinned.pn = true;
    const freePin = save.items.find((x) => !x.eq);
    freePin.pn = true;
    for (const mode of ['power', 'gold', 'xp']) {
      const r = G.buildKits(save, { mode });
      const ids = allIds(r);
      assert.equal(new Set(ids).size, ids.length, 'item repetido');
      assert.ok(!ids.includes(freePin.id));
      if (pinned) assert.ok(r.heroes[0].gear.includes(pinned.id), 'fixado mudou de herói');
      if (mode === 'power') assert.ok(r.after >= r.before - 1e-6, `piorou: ${r.before} -> ${r.after}`);
      else assert.ok(r.bonusAfter >= r.bonusBefore - 1e-9);
    }
  }
});

test('kits: só usa item de herói de fora quando pedido', () => {
  const save = randomSave(3, 40, 7);
  const outside = new Set(save.items.filter((x) => x.eq > 5).map((x) => x.id));
  assert.ok(outside.size > 0);
  assert.ok(!allIds(G.buildKits(save)).some((id) => outside.has(id)));
  const r = G.buildKits(save, { useOthers: true });
  assert.ok(allIds(r).some((id) => outside.has(id)));
  assert.ok(r.heroes.some((h) => h.changes.some((c) => /em uso por/.test(c.where))));
});

test('kits: acha conjunto de 4 peças que só compensa completo', () => {
  const names = { arma: 'Espada Longa', habilidade: 'Elmo Alado', mouse: 'Cota de Malha', mousepad: 'Perneiras de Escamas' };
  const h = { id: 1, a: 2, r: 4, lv: 50, b: [60, 50, 50, 40, 40, 30], eq: {} };
  const items = [];
  Object.keys(names).forEach((s, i) => {
    items.push({ id: i + 1, s, r: 3, nm: 'x', st: { atk: 30 } });
    wear(h, items[items.length - 1]);
    items.push({ id: 10 + i, s, r: 3, nm: names[s], st: { atk: 27 } });
  });
  const save = { heroes: [h], items, party: [1] };
  const m = G.model(save), hm = m.heroes[0];
  const withSet = (mask) => G.heroPower(hm, G.SLOTS.map((s, i) => (i < 4 && mask & (1 << i) ? m.items.get(10 + i) : hm.eq[s] || null)));
  for (let mask = 1; mask < 15; mask++) assert.ok(withSet(mask) < withSet(0), 'combinação parcial já compensava');
  assert.ok(withSet(15) > withSet(0));
  const r = G.buildKits(save);
  assert.deepEqual(r.heroes[0].gear.filter((x) => x !== null).sort(), [10, 11, 12, 13]);
  assert.match(r.heroes[0].setsAfter.join(), /Alado 4\/6/);
});

test('kits: ouro soma na equipe; em XP só o maior conta', () => {
  const heroes = [1, 2].map((id) => ({ id, a: 3, r: 3, lv: 30, b: [50, 50, 50, 50, 50, 50], eq: {} }));
  const ring = (id, k, v) => ({ id, s: 'idolo', r: 3, nm: 'Anel de Rubi', idl: [{ k, v }] });
  const items = [ring(1, 'critDmg', 0.4), ring(2, 'critDmg', 0.4), ring(3, 'goldGain', 0.1), ring(4, 'goldGain', 0.12), ring(5, 'xpGain', 0.2), ring(6, 'xpGain', 0.25)];
  wear(heroes[0], items[0]); wear(heroes[1], items[1]);
  const save = { heroes, items, party: [1, 2] };
  const gold = G.buildKits(save, { mode: 'gold' });
  assert.deepEqual(allIds(gold).sort(), [3, 4]);
  assert.ok(Math.abs(gold.bonusAfter - 0.22) < 1e-9);
  const xp = G.buildKits(save, { mode: 'xp' });
  assert.ok(allIds(xp).includes(6) && !allIds(xp).includes(5), 'o segundo anel de XP não serve');
  assert.equal(xp.bonusAfter, 0.25);
});

// comparação com todas as combinações possíveis em casos pequenos
function bruteForce(save) {
  const m = G.model(save), hs = m.party, items = [...m.items.values()], used = new Set();
  const current = sum(powers(save));
  const slots = [...new Set(items.map((i) => i.s))];
  const g = hs.map(() => G.SLOTS.map(() => null));
  let best = -Infinity;
  (function rec(h, k) {
    if (h === hs.length) {
      const ps = hs.map((x, i) => G.heroPower(x, g[i]));
      if (sum(ps) >= current - 1e-6) best = Math.max(best, sum(ps.map(Math.log)));
      return;
    }
    if (k === slots.length) return rec(h + 1, 0);
    const si = G.SLOTS.indexOf(slots[k]);
    for (const it of items) {
      if (it.s !== slots[k] || used.has(it)) continue;
      used.add(it); g[h][si] = it; rec(h, k + 1); used.delete(it); g[h][si] = null;
    }
    if (items.filter((i) => i.s === slots[k]).length < hs.length) rec(h, k + 1);
  })(0, 0);
  return best;
}

test('kits contra força bruta', (t) => {
  let optimal = 0, total = 0, worst = 0;
  for (let seed = 1; seed <= 90; seed++) {
    const R = rng(seed + 1000), shape = seed % 3;
    const nh = shape === 2 ? 1 : 2, ns = shape === 2 ? 6 : shape === 1 ? 3 : 2, per = shape ? 3 : 5;
    const heroes = Array.from({ length: nh }, (_, i) => randomHero(R, i + 1));
    const slots = G.SLOTS.slice().sort(() => R() - 0.5).slice(0, ns);
    const items = [];
    for (const s of slots) for (let j = 0; j < per; j++) items.push(randomItem(R, items.length + 1, s, 2));
    for (const h of heroes) for (const s of slots) { const it = items.find((x) => x.s === s && !x.eq); if (it) wear(h, it); }
    const save = { heroes, items, party: heroes.map((h) => h.id) };
    const best = bruteForce(save), got = sum(G.buildKits(save).heroes.map((h) => Math.log(h.after)));
    total++;
    if (got >= best - 1e-7) optimal++;
    else worst = Math.max(worst, 1 - Math.exp((got - best) / nh));
  }
  t.diagnostic(`ótimo em ${optimal} de ${total}; pior diferença média por herói ${(worst * 100).toFixed(2)}%`);
  assert.ok(optimal / total >= 0.95);
});

test('kits: 400 itens e 5 heróis em tempo curto; versão em fatias dá o mesmo resultado', async (t) => {
  const save = randomSave(7, 400);
  let t0 = Date.now();
  const a = G.buildKits(save);
  const ms = Date.now() - t0;
  t0 = Date.now();
  const b = await G.buildKitsAsync(save, {}, null, 12);
  t.diagnostic(`direto ${ms} ms; em fatias ${Date.now() - t0} ms`);
  assert.ok(ms < 3000);
  assert.deepEqual(b.heroes.map((h) => h.gear), a.heroes.map((h) => h.gear));
  assert.equal(await G.buildKitsAsync(save, {}, () => true), null);
});

// ---------- mercado ----------
const card = (over) => Object.assign({
  id: 'abc123', kind: 'item', title: 'Calça Sombria', slotName: 'Calça', r: 3, cur: 'gold', price: '12,5K', mine: false,
  lines: ['+18 Vel. de Ataque', '+16 Ataque'], auction: false, auctionText: '', bidText: 'compra na hora',
}, over);

test('números do jogo', () => {
  const cases = [['950', 950], ['1.234', 1234], ['12,5K', 12500], ['1,23M', 1230000], ['3B', 3e9], ['1,5T', 1.5e12], ['2,41Qa', 2.41e15], ['7Qi', 7e18]];
  for (const [t, v] of cases) assert.equal(G.parseAmount(t), v, t);
  for (const t of ['', '—', '12X', '1.2', null]) assert.equal(G.parseAmount(t), null, String(t));
});

test('anúncio: todos os tipos de linha, refino, linha extra e Único', () => {
  const a = G.parseListing(card({ title: 'Calça Sombria +7', lines: ['+18 Vel. de Ataque', '+1.234 Ataque', '★ +9 Crítico'] }));
  assert.deepEqual([a.incomplete, a.rf, a.price, a.item.st, a.item.set, a.item.nm], [false, 7, 12500, { as: 18, atk: 1234, crit: 9 }, 'sombrio', 'Calça Sombria']);
  const helm = G.parseListing(card({ title: 'Elmo Alado', slotName: 'Capacete', lines: ['+12,5% Poder das habilidades', '-10% Recarga das habilidades', '+2 Golpes/alvos extras', '+15% Duração de efeitos'] }));
  assert.equal(helm.incomplete, false);
  assert.deepEqual(helm.item.md, { abilPow: 0.125, cdr: 0.1, extraHits: 2, buffDur: 0.15 });
  for (const idol of D.idols) {
    const ring = G.parseListing(card({ title: 'Anel Rúnico', slotName: 'Acessório', lines: [idol.d.replace('{v}', '22,4%'), '★ ' + idol.d.replace('{v}', '4%'), 'Único · Passo Sincronizado: anda na velocidade do herói mais rápido da equipe'] }));
    assert.equal(ring.incomplete, false, idol.k);
    assert.ok(Math.abs(ring.item.md[idol.k] - 0.264) < 1e-9, idol.k);
    assert.equal(ring.item.nm, 'Anel Lunar'); // nome mostrado -> nome interno
  }
  // o valor mostrado já vem refinado: não refinar de novo
  assert.equal(G.parseListing(card({ title: 'Calça Sombria +9' })).item.st.as, 18);
});

test('anúncio: diamante, próprio, herói e pet são ignorados; leilão; linha desconhecida', () => {
  assert.equal(G.parseListing(card({ cur: 'dia' })), null);
  assert.equal(G.parseListing(card({ mine: true })), null);
  assert.equal(G.parseListing(card({ kind: 'hero' })), null);
  assert.equal(G.parseListing(card({ kind: 'pet', slotName: 'Pet' })), null);
  const auc = G.parseListing(card({ auction: true, auctionText: 'Leilão · 2 lances · 3 h', bidText: 'maior lance' }));
  assert.deepEqual([auc.auction, auc.auctionText], [true, 'Leilão · 2 lances · 3 h']);
  for (const over of [{ lines: ['+18 Vel. de Ataque', '+3 Sorte'] }, { title: 'Calça Nova' }, { price: '?' }, { lines: [] }]) {
    const l = G.parseListing(card(over));
    assert.equal(l.incomplete, true, JSON.stringify(over));
    assert.equal(G.marketDeals(randomSave(1, 12), [l], {}, NOW).length, 0);
  }
});

test('ofertas: escolhe o herói certo e compara com o que já está no inventário', () => {
  const tank = { id: 1, a: 6, r: 3, lv: 30, b: [50, 50, 50, 50, 50, 50], eq: {} };
  const dps = { id: 2, a: 3, r: 3, lv: 30, b: [50, 50, 50, 50, 50, 50], eq: {} };
  const worn = [{ id: 1, s: 'mousepad', r: 2, nm: 'x', st: { atk: 12 } }, { id: 2, s: 'mousepad', r: 2, nm: 'x', st: { atk: 12 } }];
  wear(tank, worn[0]); wear(dps, worn[1]);
  const save = { gold: 10000, heroes: [tank, dps], items: worn.slice(), party: [1, 2] };
  const listing = G.parseListing(card({ lines: ['+20 Ataque', '+20 Crítico'], price: '12,5K' }));
  const [d] = G.marketDeals(save, [listing], {}, NOW);
  assert.equal(d.hero, VC.heroName(dps));
  assert.deepEqual([d.affordable, d.missing, d.slotName, d.replacesStored], [false, 2500, 'Calça', false]);
  assert.ok(d.gain > 0 && d.pct > 0 && d.gainPerGold > 0);
  // com uma peça quase igual parada no inventário, o ganho é contra ela (uma só herói pode usá-la)
  save.items.push({ id: 3, s: 'mousepad', r: 3, nm: 'x', st: { atk: 20, crit: 19 } });
  const [d2] = G.marketDeals(save, [listing], {}, NOW);
  assert.ok(d2.replacesStored && d2.gain < d.gain);
  save.items.push({ id: 4, s: 'mousepad', r: 4, nm: 'x', st: { atk: 40, crit: 40 } });
  assert.equal(G.marketDeals(save, [listing], {}, NOW).length, 0);
});

test('preço pedido: precisa de 5 vistos, mesma peça e raridade, separa refinado', () => {
  const mk = (id, price, title) => G.parseListing(card({ id, price, title: title || 'Calça Sombria' }));
  let prices = G.observePrices({}, [100, 100, 100, 100].map((p, i) => mk('a' + i, String(p))), NOW);
  assert.equal(G.priceVerdict(mk('z', '50'), prices).label, 'poucos preços vistos');
  prices = G.observePrices(prices, [mk('a4', '100'), mk('r', '9999', 'Calça Sombria +3')], NOW);
  assert.equal(G.priceVerdict(mk('z', '70'), prices).label, 'barato');
  assert.equal(G.priceVerdict(mk('z', '140'), prices).label, 'caro');
  assert.equal(G.priceVerdict(mk('z', '100'), prices).label, 'na média');
  assert.equal(G.priceVerdict(mk('a0', '100'), prices).seen, 4); // não compara consigo mesmo
  assert.equal(Object.keys(G.observePrices(prices, [], NOW + 15 * DAY)).length, 0);
  const many = Array.from({ length: 1600 }, (_, i) => mk('m' + i, '5'));
  assert.equal(Object.keys(G.observePrices({}, many, NOW)).length, 1500);
  assert.equal(Object.keys(G.observePrices({}, [G.parseListing(card({ auction: true }))], NOW)).length, 0);
});

// ---------- farm ----------
const rec = (t, over) => Object.assign({
  savedAt: t, cur: 57, max: 57, farm: 0, gold: 1000, itemCount: 100, heroCount: 10, bst: { xp: 0, gold: 0 }, vipEnd: 0, pm: { xp: 0, gold: 0 }, power: 5000,
}, over);
const step = (over) => Object.assign({ xpGain: 500, net: 300, goldGain: 300, dur: 30000 }, over);

test('medição por fase: soma, normaliza boost e acessório, ignora venda, derrota e troca de fase', () => {
  let s = G.measureStage({}, rec(NOW), rec(NOW + 30000), step());
  assert.deepEqual([s[57].xp, s[57].xpDur, s[57].gold, s[57].goldDur, s[57].pw], [500, 30000, 300, 30000, 5000]);
  s = G.measureStage({}, rec(NOW, { bst: { xp: NOW + DAY, gold: NOW + DAY }, pm: { xp: 0.2, gold: 0.5 } }), rec(NOW + 30000, { bst: { xp: NOW + DAY, gold: NOW + DAY }, pm: { xp: 0.2, gold: 0.5 } }), step());
  assert.ok(Math.abs(s[57].xp - 500 / (1.25 * 1.2)) < 1e-9 && Math.abs(s[57].gold - 300 / (1.25 * 1.5)) < 1e-9);
  const nothing = (prev, cur, d) => assert.deepEqual(G.measureStage({}, prev, cur, d || step()), {});
  nothing(rec(NOW), rec(NOW + 30000, { cur: 58 }));
  nothing(rec(NOW, { farm: 1 }), rec(NOW + 30000));
  nothing(rec(NOW), rec(NOW + 30000, { farm: 1 }));
  nothing(rec(NOW), rec(NOW + 30000), step({ dur: 0 }));
  nothing(rec(NOW), rec(NOW + 30000, { bst: { xp: NOW + DAY, gold: 0 } })); // boost começou no meio
  nothing(rec(NOW, { bst: { xp: NOW + 10000, gold: 0 } }), rec(NOW + 30000, { bst: { xp: NOW + 10000, gold: 0 } })); // acabou no meio
  nothing(rec(NOW), rec(NOW + 30000, { heroCount: 9 }));
  for (const over of [{ itemCount: 99 }, {}]) {
    const r = G.measureStage({}, rec(NOW), rec(NOW + 30000, over), step(over.itemCount ? {} : { net: -5 }));
    assert.deepEqual([r[57].xpDur, r[57].goldDur], [30000, 0]); // venda ou gasto: só o ouro fica de fora
  }
});

test('ranking: exige 5 min, zera quando o poder muda mais de 15% e aplica o XP menor de fase atrasada', () => {
  let s = {};
  for (let i = 0; i < 10; i++) s = G.measureStage(s, rec(NOW + i * 30000), rec(NOW + (i + 1) * 30000), step());
  const ctx = { max: 57, power: 5000, pm: { xp: 0, gold: 0 }, mult: { xp: 1.25, gold: 1 } };
  assert.equal(G.rankStages(s, 'xp', ctx)[0].perHour, 500 * 120 * 1.25);
  assert.equal(G.rankStages(s, 'gold', ctx)[0].perHour, 300 * 120);
  assert.equal(G.rankStages(G.measureStage({}, rec(NOW), rec(NOW + 30000), step()), 'xp', ctx).length, 0);
  assert.equal(G.rankStages(s, 'xp', Object.assign({}, ctx, { power: 7000 })).length, 0);
  const reset = G.measureStage(s, rec(NOW + DAY, { power: 7000 }), rec(NOW + DAY + 30000, { power: 7000 }), step());
  assert.deepEqual([reset[57].xpDur, reset[57].pw], [30000, 7000]);
  assert.equal(G.frontMul(0, 30), 1);
  assert.ok(Math.abs(G.frontMul(0, 150) - 0.3) < 1e-12);
});

test('fases para testar e chefe que ainda dá Dourado/Vermelho', () => {
  const tests = G.testCandidates({}, 'xp', 339, 339);
  assert.ok(tests.length >= 3 && tests.length <= 4 && tests.every((x) => x.s <= 339 && x.s !== 339));
  assert.equal(tests[0].s, 338);
  assert.ok(tests[0].extra < 0); // fase sem chefe dá menos por volta
  assert.ok(Math.abs(tests[0].extra - (G.lap(338).xp / G.lap(339).xp - 1)) < 1e-12);
  assert.deepEqual(G.testCandidates({}, 'gold', null, 3), []);
  assert.equal(G.lap(9).mobs, 5 * (3.5 + 3));
  assert.equal(G.worthyBoss(57, 1), 9);
  assert.equal(G.worthyBoss(57, 2 * D.refPow[29]), 29);
  assert.equal(G.worthyBoss(57, 2 * D.refPow[29] + 1), 39);
  assert.equal(G.worthyBoss(57, 1e12), null);
  assert.equal(G.worthyBoss(5, 1), null);
});

test('peça mais fraca: espaço vazio pesa mais; masmorra certa', () => {
  const h = { id: 1, a: 0, r: 0, lv: 1, eq: {} };
  const items = G.SLOTS.filter((s) => s !== 'teclado').map((s, i) => ({ id: i + 1, s, r: s === 'mouse' ? 0 : 3, nm: 'x' }));
  items.forEach((x) => wear(h, x));
  const w = G.weakestSlot({ heroes: [h], items, party: [1], dung: { lv: { teclado: 4 } } });
  assert.deepEqual([w.slot, w.empty, w.dungeon, w.cleared], ['teclado', 1, 'Trilha dos Andarilhos', 4]);
});

test('aviso de item no mercado existe e não altera os avisos do save', () => {
  assert.equal(VC.ALERT_TYPES.deal, 'Item melhor no mercado');
  const snap = VC.snapshot({ savedAt: NOW, heroes: [] }, 1, NOW);
  assert.ok(!('deal' in VC.evaluateAlerts(null, snap, {}, NOW).state.on));
});

// ---------- modo guiado ----------
// Mesma regra do jogo ao equipar (stEquip): tira do outro herói, a peça antiga vai para o inventário.
function equipRule(save, heroId, itemId) {
  const h = save.heroes.find((x) => x.id === heroId), it = save.items.find((x) => x.id === itemId);
  assert.ok(h && it, 'item e herói existem');
  if (it.eq && it.eq !== h.id) {
    const other = save.heroes.find((x) => x.id === it.eq);
    if (other && other.eq[it.s] === it.id) delete other.eq[it.s];
    it.pn = 0;
  }
  const old = save.items.find((x) => x.id === h.eq[it.s]);
  if (old && old !== it) { old.eq = 0; old.pn = 0; }
  h.eq[it.s] = it.id;
  it.eq = h.id;
}
const info = { key: 'k', t: NOW };
function follow(plan, save) {
  let p = G.syncPlan(plan, save).plan, guard = 0;
  while (p.i < p.steps.length) {
    assert.ok(guard++ < 100);
    equipRule(save, p.steps[p.i].hero, p.steps[p.i].item);
    p = G.syncPlan(JSON.parse(JSON.stringify(p)), save).plan; // como se a página tivesse recarregado
  }
  return p;
}

test('guia: aplicar os passos pela regra do jogo dá exatamente o kit planejado', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const save = randomSave(seed, 60, 6);
    const r = G.buildKits(save, { mode: 'power', useOthers: seed % 2 === 0 });
    const plan = G.makePlan(r, save, info);
    if (!plan.steps.length) continue;
    const done = follow(plan, save);
    assert.ok(done.steps.every((x) => x.st === 'done'));
    for (const h of r.heroes) {
      const got = save.heroes.find((x) => x.id === h.id);
      G.SLOTS.forEach((s, i) => { if (h.gear[i] !== null) assert.equal(got.eq[s], h.gear[i], `seed ${seed} herói ${h.id} ${s}`); });
    }
    assert.ok(G.teamPower(save) >= r.after - 0.5, `seed ${seed}`);
  }
});

test('guia: troca entre dois heróis, item sumido, fixado, voltar e validade', () => {
  const save = {
    savedAt: NOW, party: [1, 2], prog: { max: 1 },
    heroes: [{ id: 1, a: 0, r: 3, lv: 10, b: [9, 9, 9, 9, 9, 9], eq: { arma: 10 } }, { id: 2, a: 1, r: 3, lv: 10, b: [9, 9, 9, 9, 9, 9], eq: { arma: 20 } }],
    items: [{ id: 10, s: 'arma', r: 1, nm: 'x', eq: 1, st: {} }, { id: 20, s: 'arma', r: 2, nm: 'y', eq: 2, st: {} }, { id: 30, s: 'arma', r: 3, nm: 'z', st: {} }],
  };
  const step = (hero, item) => ({ hero, heroName: 'H' + hero, slot: 'arma', slotName: 'Arma', item, label: 'i' + item, st: '', why: '' });
  const plan = { v: 1, key: 'k', t: NOW, party: [1, 2], i: 0, steps: [step(1, 20), step(2, 10)] };
  const swap = JSON.parse(JSON.stringify(save));
  const done = follow(plan, swap);
  assert.deepEqual([swap.heroes[0].eq.arma, swap.heroes[1].eq.arma, done.i], [20, 10, 2]);
  // já feito fora de ordem: marca sem sair do passo da vez
  const early = JSON.parse(JSON.stringify(save));
  equipRule(early, 2, 10);
  let p = G.syncPlan(plan, early).plan;
  assert.deepEqual([p.i, p.steps[0].st, p.steps[1].st], [0, '', 'done']);
  // item vendido: pula e explica; item fixado em outro: pula
  const sold = JSON.parse(JSON.stringify(save));
  sold.items = sold.items.filter((x) => x.id !== 20);
  p = G.syncPlan(plan, sold).plan;
  assert.deepEqual([p.i, p.steps[0].st], [1, 'skip']);
  assert.match(p.steps[0].why, /não está mais/);
  const pinned = JSON.parse(JSON.stringify(save));
  pinned.items[1].pn = 1;
  assert.match(G.syncPlan(plan, pinned).plan.steps[0].why, /fixado/);
  // "Já fiz" passa na hora; o save confirma depois; "Voltar" não desfaz
  p = G.planForward(G.syncPlan(plan, save).plan);
  assert.deepEqual([p.i, p.steps[0].st], [1, 'manual']);
  p = G.planBack(p);
  assert.equal(G.syncPlan(p, save).plan.i, 0);
  const later = JSON.parse(JSON.stringify(save));
  equipRule(later, 1, 20);
  assert.equal(G.syncPlan(G.planForward(p), later).plan.steps[0].st, 'done');
  // "Equipar" no jogo marca o passo certo; o save gravado depois mostra o que faltou
  p = G.planEquipped(plan, plan.steps[1], NOW);
  assert.deepEqual([p.i, p.steps[0].st, p.steps[1].st], [0, '', 'manual']);
  assert.equal(G.planEquipped(plan, { hero: 999, item: 999 }, NOW), plan);
  p = plan;
  for (let k = 0; k < plan.steps.length; k++) p = G.planForward(p, NOW);
  assert.equal(p.i, plan.steps.length);
  assert.equal(G.planMissing(p, NOW - 5000).length, 0);
  assert.equal(G.planMissing(p, NOW + 5000).length, plan.steps.length);
  const again = G.planRedo(p, NOW + 5000);
  assert.deepEqual([again.i, again.steps.every((x) => x.st === '')], [0, true]);
  // validade
  assert.equal(G.planProblem(plan, 'k', save, NOW + 1000), null);
  assert.match(G.planProblem(plan, 'outra', save, NOW), /conta/);
  assert.match(G.planProblem(plan, 'k', save, NOW + 25 * 3600000), /24 h/);
  assert.match(G.planProblem(plan, 'k', Object.assign({}, save, { party: [1] }), NOW), /equipe/);
});

test('guia: "equipar este herói" só tem passos dele', () => {
  const save = randomSave(3, 80, 5);
  const r = G.buildKits(save, { mode: 'power' });
  const h = r.heroes.find((x) => x.changes.some((c) => c.toId !== null));
  const plan = G.makePlan(r, save, Object.assign({ heroId: h.id }, info));
  assert.ok(plan.steps.length && plan.steps.every((x) => x.hero === h.id));
  follow(plan, save);
  const got = save.heroes.find((x) => x.id === h.id);
  G.SLOTS.forEach((s, i) => { if (h.gear[i] !== null) assert.equal(got.eq[s], h.gear[i]); });
});

test('farm de ouro: inclui chefes mais fáceis (caso real: poder 108,9K, máxima Difícil 15-10, melhor Normal 18-10)', () => {
  const list = G.testCandidates({}, 'gold', 349, 347, 108900);
  assert.ok(list.some((x) => x.s % 10 === 9 && Math.abs(x.s - 179) <= 10), list.map((x) => x.s).join());
  assert.ok(list.some((x) => x.s === 199));
  assert.ok(list.some((x) => x.s >= 339));
  assert.ok(list.length <= 6 && list.every((x) => x.s <= 349));
  // XP continua perto da frente
  assert.ok(G.testCandidates({}, 'xp', 349, 347, 108900).every((x) => x.s >= 300));
});

// ---------- habilidades ----------
const B = require('../builds.js');
const best = (goal, a) => B.pairs[B[goal][a].indexOf(Math.max(...B[goal][a]))];
test('habilidades: tabela completa para os 16 heróis', () => {
  assert.equal(B.pairs.length, 10);
  assert.equal(B.names.length, 16);
  assert.ok(B.names.every((x) => x.length === 5 && x.every((y) => y[0] && y[1])));
  for (const g of ['adv', 'farm']) assert.ok(B[g].length === 16 && B[g].every((x) => x.length === 10 && x.every(Number.isFinite)));
});
test('habilidades: troca só o que falta, mantém empate e entra no guia', () => {
  for (let a = 0; a < 16; a++) for (const goal of ['adv', 'farm']) for (const p of B.pairs) for (const ab of [p, [p[1], p[0]]]) {
    const plan = G.abilityPlan({ heroes: [{ id: 1, a, ab }] }, 1, goal);
    const end = ab.slice();
    for (const c of plan.changes) end[c.s] = c.i;
    assert.deepEqual(end.slice().sort(), plan.want.slice().sort());
    const gain = Math.max(...B[goal][a]) - B[goal][a][B.pairs.indexOf(p)];
    assert.deepEqual(plan.want.slice().sort(), gain < B.minGain ? p : best(goal, a));
  }
  assert.equal(G.abilityPlan({ heroes: [{ id: 1, a: 0 }] }, 1, 'adv'), null);
  assert.equal(G.abilityPlan({ heroes: [{ id: 1, a: 99, ab: [0, 1] }] }, 1, 'adv'), null);
  const a = B.adv.findIndex((x) => Math.max(...x) - x[0] >= B.minGain);
  const save = { party: [1], items: [], heroes: [{ id: 1, a, r: 3, lv: 10, b: [1, 1, 1, 1, 1, 1], eq: {}, ab: [0, 1] }] };
  const plan = G.makePlan({ heroes: [{ id: 1, name: 'X', gainPct: 0, changes: [] }] }, save, { key: 'k', t: 1, goal: 'adv' });
  assert.ok(plan.steps.length >= 1 && plan.steps.every((x) => x.ab !== undefined));
  assert.equal(G.syncPlan(plan, save).plan.steps[0].st, '');
  save.heroes[0].ab = best('adv', a);
  assert.ok(G.syncPlan(plan, save).plan.steps.every((x) => x.st === 'done'));
  assert.equal(G.makePlan({ heroes: [{ id: 1, name: 'X', gainPct: 0, changes: [] }] }, save, { key: 'k', t: 1 }).steps.length, 0);
});

// ---------- análise do inventário ----------
test('inventário: conselho confere com o poder recalculado e não mexe nos colegas', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const R = rng(seed * 77), sets = seed % 2 ? 3 : undefined;
    const items = Array.from({ length: 90 }, (_, i) => randomItem(R, 100 + i, D.slots[i % 6].s, sets));
    const heroes = Array.from({ length: 4 }, (_, i) => ({ id: i + 1, a: Math.floor(R() * 16), r: 3, lv: 40 + i, b: [50, 50, 50, 50, 50, 50], eq: {} }));
    items.forEach((it) => { it.eq = 0; it.pn = 0; });
    for (const h of heroes) for (const sl of D.slots) { const it = items.find((x) => x.s === sl.s && !x.eq); if (R() < 0.8) { it.eq = h.id; h.eq[sl.s] = it.id; } }
    items.find((x) => !x.eq).pn = 1;
    const save = { party: [1, 2, 3], heroes, items };
    const power = (hid, slot, id) => { const c = structuredClone(save); if (slot) c.heroes[hid - 1].eq[slot] = id; return G.heroPower(G.model(c).byId.get(hid), G.SLOTS.map((k) => G.model(c).byId.get(hid).eq[k] || null)); };
    const strong = G.strongestHero(save);
    assert.equal(strong, [1, 2, 3].sort((a, b) => power(b) - power(a))[0]);
    const kit = G.buildKits(save, { mode: 'power', only: strong });
    assert.equal(kit.heroes.length, 1);
    assert.ok(kit.after >= kit.before - 1e-6);
    const free = new Set(items.filter((x) => !x.eq && !x.pn).map((x) => x.id));
    for (const c of kit.heroes[0].changes) if (c.toId !== null) assert.ok(free.has(c.toId), 'só item livre');
    const list = G.inventoryAdvice(save, strong, kit);
    assert.deepEqual(new Set(list.map((x) => x.id)), free);
    const seen = new Set();
    for (const x of list) {
      const all = [1, 2, 3].map((h) => power(h, x.slot, x.id) - power(h));
      assert.ok(Math.abs(x.focus.gain - all[strong - 1]) < 1e-6);
      assert.equal(x.st === 'use', kit.heroes[0].gear.includes(x.id));
      if (x.st === 'no') assert.ok(all.every((g) => g <= 1e-2));
      if (x.st === 'use') continue;
      // nenhum item livre sozinho supera a melhor combinação do herói
      assert.ok(x.focus.after <= kit.after + 1e-6);
      if (x.st === 'other') {
        assert.ok(x.to.gain > 0 && x.to.heroId !== strong && Math.abs(x.to.gain - all[x.to.heroId - 1]) < 1e-6);
        assert.ok(!seen.has(x.to.heroId + x.slot));
        seen.add(x.to.heroId + x.slot);
        const plan = G.makePlan(G.itemResult(x), save, { key: 'k', t: 1, heroId: x.to.heroId, goal: null });
        assert.deepEqual(plan.steps.map((s) => [s.hero, s.slot, s.item]), [[x.to.heroId, x.slot, x.id]]);
      }
    }
  }
});

// ---------- melhor time ----------
test('time: acha a melhor combinação, sem personagem repetido, e explica a conta', () => {
  for (let seed = 1; seed <= 15; seed++) {
    const R = rng(seed * 31);
    const heroes = Array.from({ length: 11 }, (_, i) => ({ id: i + 1, a: Math.floor(R() * 16), r: 3 + Math.floor(R() * 3), lv: 20 + Math.floor(R() * 80), b: Array.from({ length: 6 }, () => 20 + Math.floor(R() * 80)), eq: {} }));
    const party = [];
    for (const h of heroes) if (party.length < 5 && !party.some((id) => heroes[id - 1].a === h.a)) party.push(h.id);
    const away = heroes.find((h) => !party.includes(h.id));
    away.ex = 'x';
    const save = { party, heroes, items: [] };
    const t = G.teamAdvice(save);
    assert.equal(new Set(t.best.map((x) => x.a)).size, t.best.length);
    assert.ok(!t.best.some((x) => x.id === away.id), 'expedição fica fora');
    assert.ok(t.gain >= -1e-9 && t.gain >= 2 * t.swaps.length - 1e-9);
    assert.ok(Math.abs(t.swaps.reduce((a, s) => a + s.gain, 0) - t.gain) < 1e-6);
    for (const s of t.swaps) assert.ok(Math.abs(Object.values(s.parts).reduce((a, b) => a + b, 0) - s.gain) < 1e-6);
    assert.equal(t.bench.length + t.best.length, heroes.length);
    // com o nível indicado, o herói de fora empata ou passa
    const x = t.bench.find((b) => b.id !== away.id && b.loss > 3 && b.need < 300);
    if (x) {
      const c = structuredClone(save);
      c.party = t.best.map((b) => (b.id === x.vs.id ? x.id : b.id));
      c.heroes[x.id - 1].lv = x.need + 1;
      const own = (id) => G.teamAdvice(c).now.find((y) => y.id === id);
      assert.ok(own(x.id).level - x.level >= x.loss - 1e-6);
    }
  }
  assert.equal(G.teamAdvice({ party: [], heroes: [], items: [] }), null);
  // mítico novo contra lendário treinado: fica o lendário, e o mítico "vale treinar"
  const b = [70, 70, 70, 70, 70, 70];
  const save = { party: [1, 2, 3, 4, 5], items: [], heroes: [5, 2, 1, 8, 12].map((a, i) => ({ id: i + 1, a, r: 4, lv: 83, b, eq: {} })).concat({ id: 6, a: 2, r: 5, lv: 20, b, eq: {} }) };
  const t = G.teamAdvice(save);
  assert.equal(t.swaps.length, 0);
  assert.equal(t.bench[0].vs.id, 2);
  assert.ok(t.bench[0].sameLevel > 1 && t.bench[0].need > 60 && t.bench[0].need < 83);
  save.heroes[5].lv = 90;
  assert.deepEqual(G.teamAdvice(save).swaps.map((s) => [s.from.id, s.to.id]), [[2, 6]]);
});
