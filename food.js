// Comida: passar a XP de um herói para outro com a "Transferência de EXP" do jogo. Só contas: sem DOM, sem chrome.*, sem rede.
// Regras copiadas do código do jogo de dezembro de 2026. O herói doador é consumido, e cada transferência usa um doador inteiro.
(function () {
  'use strict';
  if (!globalThis.VCG && typeof require === 'function') require('./gear.js');
  const VC = globalThis.VC, VCG = globalThis.VCG, D = globalThis.VC_DATA, B = D.bal;

  // pct: parte da XP que passa. gold/day: preço em ouro e limite por dia na Loja (as outras só com diamante ou prêmio).
  const TOKENS = [
    { k: 'xp80', pct: 0.8 }, { k: 'xp50', pct: 0.5 },
    { k: 'xp30', pct: 0.3, gold: 8e5, day: 2 }, { k: 'xp20', pct: 0.2, gold: 4e5, day: 3 }, { k: 'xp10', pct: 0.1, gold: 2e5, day: 5 },
  ];
  const DIVINE = 7; // Celestial e Divino não podem doar
  const RARE = 5; // Mítico para cima: guardado até o jogador liberar
  const DEFAULTS = { target: null, min: 0.2, keep: {} };
  // Expedição Invasão da Selva: XP em dobro para o herói. req: poder do herói; st: fase que serve de base para o prêmio.
  const EXPED = {
    mult: 2, kills: 1200, hours: { 3: 1, 6: 1.05, 9: 1.1, 12: 1.15 },
    tiers: [{ name: 'Normal', req: 3e3, st: 147 }, { name: 'Difícil', req: 3e5, st: 587 }, { name: 'Pesadelo', req: 3e6, st: 734 }, { name: 'Tormenta', req: 3e7, st: 870 }, { name: 'Inferno', req: 3e8, st: 984 }],
  };

  const arr = (v) => (Array.isArray(v) ? v : []);
  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const n0 = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  const count = (v) => Math.max(0, Math.floor(n0(v)));

  // ---------- XP ----------
  function levelXp(lv, r) {
    let t = 0;
    for (let l = 1; l < lv; l++) t += VC.needXp(l, r) || 0;
    return t;
  }
  // o jogo usa o maior entre o total gravado e o que o nível exige
  const totalXp = (h) => Math.max(n0(h.txp), Math.floor(levelXp(h.lv, h.r) + n0(h.xp)));
  function addXp(h, amount) {
    let lv = h.lv, xp = n0(h.xp) + amount, need = VC.needXp(lv, h.r);
    while (need !== null && xp >= need) { xp -= need; lv++; need = VC.needXp(lv, h.r); }
    return { id: h.id, r: h.r, lv, xp, txp: n0(h.txp) + amount };
  }

  // ---------- quem pode doar ----------
  function teamsOf(save, h) {
    const s = save, pvp = isObj(s.pvp) ? s.pvp : {}, has = (l) => arr(l).includes(h.id), out = [];
    if (has(s.party)) out.push('mapa');
    if (has(pvp.atk)) out.push('PvP ataque');
    if (has(pvp.def)) out.push('PvP defesa');
    if (has(s.gbt)) out.push('Boss da Guild');
    if (has(s.twt)) out.push('Torre');
    const dun = Number.isInteger(s.dunPs) && s.dunPs >= 0 ? arr(s.presets)[s.dunPs] : null;
    if (dun && has(dun.ids)) out.push('Masmorras');
    return out;
  }
  // motivo para o jogo não aceitar este herói como doador; '' se aceita
  function blocked(h, now) {
    if (h.r >= DIVINE) return 'Celestial e Divino não podem doar';
    if (h.br) return 'Brilhante não pode doar';
    if (typeof h.vs === 'string' && h.vs && n0(h.vl) > now) return 'travado pelo Selo de Valor';
    if (h.lk) return 'está bloqueado com cadeado no jogo';
    if (h.ex) return 'está em expedição';
    return '';
  }
  const rawHeroes = (save) => arr(save && save.heroes).filter((h) => isObj(h) && h.id !== undefined && h.id !== null && Number.isInteger(h.lv) && h.lv > 0 && D.rarxp[h.r]);

  function donors(save, cfg, advice, now) {
    const best = new Set(advice ? advice.best.map((x) => x.id) : []);
    return rawHeroes(save).map((h) => {
      const xp = totalXp(h), teams = teamsOf(save, h), why = blocked(h, now);
      const reason = best.has(h.id) ? 'está no melhor time' : h.r >= RARE ? 'Mítico ou melhor' : '';
      const mark = cfg.keep[h.id];
      const kept = typeof mark === 'boolean' ? mark : !!reason;
      return { id: h.id, a: h.a, name: VC.heroName(h), r: h.r, rarity: D.rarxp[h.r][0], lv: h.lv, xp, teams, why, reason, kept, away: !!h.ex, ready: !why && !teams.length && !kept && h.id !== cfg.target };
    }).filter((x) => x.xp > 0).sort((a, b) => b.xp - a.xp);
  }

  // ---------- transferências ----------
  function tokens(save, now) {
    const s = save || {}, cons = isObj(s.cons) ? s.cons : {}, buy = isObj(s.xpBuy) && s.xpBuy.d === VC.dayKeyBR(now) ? s.xpBuy : {};
    return TOKENS.map((t) => Object.assign({}, t, { have: count(cons[t.k]), left: t.day ? Math.max(0, t.day - count(buy[t.k])) : 0 }));
  }

  // hero: herói do model(); devolve o efeito de receber "amount" de XP com o equipamento de agora
  function feed(raw, hero, amount) {
    const to = addXp(raw, amount), items = VCG.SLOTS.map((s) => hero.eq[s] || null);
    const at = (lv) => (hero.def ? VCG.heroPower(Object.assign({}, hero, { lv, ref: null }), items) : null);
    const before = at(raw.lv), after = at(to.lv);
    // contando a parte do nível seguinte já cheia, para o arredondamento do nível não decidir quem recebe
    const part = (h) => { const need = VC.needXp(h.lv, h.r); return need ? Math.min(1, n0(h.xp) / need) : 0; };
    const f0 = part(raw), f1 = to.lv - raw.lv + part(to);
    return { id: raw.id, name: hero.name, rarity: D.rarxp[raw.r][0], from: raw.lv, to: to.lv, before, after, gain: before === null ? 0 : after - before, levels: f1 - f0, push: before === null ? 0 : before * (Math.pow(B.growth, f1) - Math.pow(B.growth, f0)) };
  }

  const settings = (cfg) => {
    const c = isObj(cfg) ? cfg : {};
    return { target: c.target === undefined ? null : c.target, min: n0(c.min) || DEFAULTS.min, keep: isObj(c.keep) ? c.keep : {} };
  };

  // Maior doador com a maior transferência: é a combinação que passa mais XP. Compra só entra se couber no ouro e render 1 nível.
  function match(ready, list, raw, gold, min) {
    const steps = [], pool = [];
    for (const t of list) {
      if (t.pct < min - 1e-9) continue;
      for (let i = 0; i < t.have; i++) if (pool.length < 200) pool.push({ k: t.k, pct: t.pct, cost: 0 });
      for (let i = 0; i < t.left; i++) pool.push({ k: t.k, pct: t.pct, cost: t.gold });
    }
    let at = raw, purse = gold, p = 0;
    for (const d of ready) {
      let done = false;
      while (p < pool.length && !done) {
        const t = pool[p++], amount = Math.floor(d.xp * t.pct);
        if (t.cost > purse) continue;
        const next = addXp(at, amount);
        if (t.cost && next.lv <= at.lv) continue;
        steps.push({ donor: d, k: t.k, pct: t.pct, cost: t.cost, amount, from: at.lv, to: next.lv });
        at = next;
        purse -= t.cost;
        done = true;
      }
      if (p >= pool.length) break;
    }
    return { steps, amount: steps.reduce((a, x) => a + x.amount, 0), cost: gold - purse };
  }

  function expedXp(tier, hours) {
    const t = EXPED.tiers[tier];
    return t && EXPED.hours[hours] ? Math.round(B.xpBase * (1 + B.xpSlope * t.st) * EXPED.kills * hours * EXPED.hours[hours] * EXPED.mult) : 0;
  }
  const expedTier = (power) => EXPED.tiers.reduce((best, t, i) => (power >= t.req ? i : best), -1);

  // Quem treinar: um herói só, o que já tem mais XP entre os que o jogo aceita e que aguentam a expedição.
  function trainee(save, m, list) {
    const rows = list.filter((d) => !d.why && !d.kept && !d.teams.length).map((d) => {
      const hero = m.byId.get(d.id), power = hero ? VCG.powerNow(hero) : null;
      return Object.assign({ power, tier: power === null ? -1 : expedTier(power) }, d);
    }).filter((d) => d.power !== null);
    const able = rows.filter((d) => d.tier >= 0);
    if (able.length) return Object.assign(able.sort((a, b) => b.tier - a.tier || b.xp - a.xp)[0], { need: null });
    const near = rows.sort((a, b) => b.power - a.power)[0];
    if (!near) return null;
    const hero = m.byId.get(near.id), items = VCG.SLOTS.map((s) => hero.eq[s] || null);
    let lv = near.lv;
    while (lv < VC.MAX_LEVEL && VCG.heroPower(Object.assign({}, hero, { lv, ref: null }), items) < EXPED.tiers[0].req) lv++;
    return Object.assign(near, { need: lv });
  }

  // Tudo que a aba mostra. advice: VCG.teamAdvice(save). cfg: {target, min, keep}
  function plan(save, cfg0, advice, now) {
    const cfg = settings(cfg0), m = VCG.model(save), raws = new Map(rawHeroes(save).map((h) => [h.id, h]));
    const team = m.party.filter((h) => h.def && raws.has(h.id));
    if (!team.length) return null;
    const chosen = team.some((h) => h.id === cfg.target) ? cfg.target : null;
    const list = tokens(save, now), gold = Math.max(0, n0(save.gold));
    const all = donors(save, Object.assign({}, cfg, { target: chosen }), advice, now), ready = all.filter((d) => d.ready);
    const run = (h) => { const r = match(ready, list, raws.get(h.id), gold, cfg.min); return { r, f: feed(raws.get(h.id), h, r.amount) }; };
    // sem nada para dar agora, compara os heróis com uma expedição de 12 h passada a 30%
    const real = team.some((h) => run(h).r.amount > 0), sample = Math.floor(expedXp(0, 12) * 0.3);
    const options = team.map((h) => (real ? run(h).f : feed(raws.get(h.id), h, sample)));
    const top = (f) => options.reduce((a, b) => (f(b) > f(a) ? b : a));
    const byPower = top((o) => o.push), byStage = top((o) => o.levels);
    const id = chosen !== null ? chosen : byPower.id, target = m.byId.get(id), mine = run(target);
    const tr = trainee(save, m, all.filter((d) => d.id !== id));
    return {
      target: mine.f, chosen, options, real, sample, byPower: byPower.id, byStage: byStage.id,
      steps: mine.r.steps, amount: mine.r.amount, cost: mine.r.cost, gold, tokens: list, min: cfg.min,
      donors: all, ready: ready.length, trainee: tr, early: !!tr && tr.need === null && mine.r.steps.some((x) => x.donor.id === tr.id), future: tr ? future(raws.get(id), target, tr) : [],
    };
  }

  // O que o doador rende se continuar na expedição, 2 vezes de 12 h por dia, e só depois for usado
  function future(raw, hero, tr) {
    const daily = 2 * expedXp(Math.max(0, tr.tier), 12);
    return [0, 1, 3, 7].map((days) => {
      const xp = tr.xp + days * daily;
      return { days, xp, by: [0.3, 0.5, 0.8].map((pct) => Object.assign({ pct }, feed(raw, hero, Math.floor(xp * pct)))) };
    });
  }

  // ---------- time de comida ----------
  // Ritmo de batalha: ajuste feito sobre 25 mil batalhas simuladas com o código do jogo de dezembro de 2026 (fases até a 700).
  // u: "monstros comuns por hora" (mini chefe vale 8 e chefe 40), já contando as derrotas; w: chance de vitória.
  // Em batalhas que ficaram de fora do ajuste, o erro típico foi de 11% a 13%; em outros times sorteados, a conta ficou uns 15% abaixo do jogo.
  const PACE = {
    comum: { u: [8.3518, 0.373, -0.1026, 0.01, -0.4166, 0.0227, 0.2441, -0.0248, -0.0181, -0.1932, -0.0318, -0.5462, -0.5271, -0.1834, -0.1321, 0.1759, 0.0817, 0.053, 0.058], w: [4.0897, 0.8537, 2.0778, 0.9985, -2.5024, 0.2203, 1.1047, -0.7036, -0.0471, -0.6716, -0.2339, 1.1761, 2.5786, 0.0629, 1.1699, 1.9837, 3.7106, -0.4029, 0.2658] },
    chefe: { u: [8.3045, 0.7995, -0.1261, -0.0008, -0.3737, 0.0206, 0.0865, 0.0138, -0.0154, -0.2316, -0.03, -0.6989, -0.5116, -0.2503, -0.2403, 0.1942, 0.0709, 0.0875, 0.0842], w: [0.5262, 7.3209, 1.0383, 0.5341, -1.3195, -0.3373, -1.5267, -1.0448, 0.7044, -2.5204, -1.0509, 0.8634, 1.3604, -1.4831, 0.6981, 1.0453, 3.069, 0.2352, -0.931] },
  };
  const PACE_MAX = 700, RATIO = [0.8, 40], WIN_MIN = 0.9, SHARE = 0.3; // SHARE: transferência de 30%, a maior vendida por ouro
  const dot = (a, b) => { let t = 0; for (let i = 0; i < a.length; i++) t += a[i] * b[i]; return t; };
  // list: [{role, power}]; ritmo do time numa fase, ou null se ela é forte demais para o time
  function pace(list, stage) {
    let sum = 0, top = 0;
    const by = { healer: 0, tank: 0, buffer: 0, debuffer: 0 };
    for (const x of list) { sum += x.power; top = Math.max(top, x.power); }
    const rec = D.refPow[stage];
    if (!(sum > 0) || !rec || sum / rec < RATIO[0]) return null;
    for (const x of list) if (by[x.role] !== undefined) by[x.role] += x.power / sum;
    const s = Math.min(stage, PACE_MAX) / 100, l = Math.log(Math.min(RATIO[1], sum / rec)), p = top / sum;
    const f = [1, l, l * l, l * l * l, s, s * s, s * l, s * l * l, s * s * l, p, p * l, by.healer, by.tank, by.buffer, by.debuffer, by.healer * l, by.tank * l, by.buffer * l, by.debuffer * l];
    const c = stage % 10 === 9 ? PACE.chefe : PACE.comum;
    return { mobs: Math.exp(dot(c.u, f)), win: 1 / (1 + Math.exp(-dot(c.w, f))) };
  }
  const mobXp = (s) => B.xpBase * (1 + B.xpSlope * s);
  // Fase que mais dá XP por hora e que o time vence quase sempre
  function bestStage(list, max) {
    let best = null;
    for (let s = Math.min(max, D.refPow.length - 1); s >= 0; s--) {
      const p = pace(list, s);
      if (!p || p.win < WIN_MIN) continue;
      const xp = p.mobs * mobXp(s) * VCG.frontMul(s, max);
      if (!best || xp > best.xp) best = { s, xp, win: p.win };
    }
    return best;
  }

  // Tempo de cada nível, com a XP por hora parada no valor de agora
  function levelTimes(h, perHour, count) {
    const out = [];
    let lv = h.lv, have = n0(h.xp), total = 0;
    while (out.length < count && perHour > 0) {
      const need = VC.needXp(lv, h.r);
      if (need === null) break;
      const ms = (Math.max(0, need - have) / perHour) * VC.HOUR;
      total += ms;
      out.push({ lv: ++lv, need, ms, total });
      have = 0;
    }
    return out;
  }

  // Quem entra no lugar de quem: o mesmo personagem (o jogo já troca um pelo outro), depois a mesma função, depois qualquer um.
  // Quem entra usa os itens de quem sai: o jogo oferece essa troca.
  function pairUp(ins, outs) {
    const left = outs.slice(), pairs = [];
    let wait = ins.slice();
    for (const same of [(a, b) => a.a === b.a, (a, b) => a.def.role === b.def.role, () => true]) {
      wait = wait.filter((x) => {
        const i = left.findIndex((y) => same(x, y));
        if (i < 0) return true;
        pairs.push({ in: x, out: left.splice(i, 1)[0] });
        return false;
      });
    }
    return pairs.concat(wait.map((x) => ({ in: x, out: null })));
  }
  function subsets(list, n) {
    if (n === 0) return [[]];
    if (list.length < n) return [];
    return subsets(list.slice(1), n - 1).map((x) => [list[0]].concat(x)).concat(subsets(list.slice(1), n));
  }

  // Time para treinar comida: quem recebe a XP fica, os doadores entram e o resto da equipe carrega.
  // ctx: {max, xp: multiplicador de boost e VIP, stages: medições da aba Farm, power}. cfg.count: quantos doadores (0 = escolher sozinho)
  // cfg.back: {party, s, auto, target, normal}, gravado quando a extensão montou o time. Vale enquanto houver na equipe alguém de fora dele.
  function activeBack(save, cfg) {
    const b = isObj(cfg) && isObj(cfg.back) ? cfg.back : null;
    return b && Array.isArray(b.party) && arr(save && save.party).some((id) => id && !b.party.includes(id)) ? b : null;
  }
  function squad(save, cfg0, advice, now, ctx) {
    const back = activeBack(save, cfg0);
    const p = plan(save, back ? Object.assign({}, cfg0, { target: back.target }) : cfg0, advice, now);
    if (!p || !Number.isInteger(ctx.max)) return null;
    const m = VCG.model(save), raws = new Map(rawHeroes(save).map((h) => [h.id, h]));
    const party = m.party.filter((h) => h.def && raws.has(h.id)), target = m.byId.get(p.target.id);
    const inParty = new Set(party.map((h) => h.id));
    const power = (h, eq) => VCG.heroPower(Object.assign({}, h, { ref: null }), VCG.SLOTS.map((s) => (eq && eq[s]) || h.eq[s] || null));
    const unit = (h, eq) => ({ role: h.def.role, power: power(h, eq) });
    const bonus = ctx.xp * (1 + VCG.partyBonus(m).xp);

    const base = bestStage(party.map((h) => unit(h)), ctx.max);
    // o ritmo medido da equipe de hoje corrige a conta (pets, guild, habilidades)
    const units = party.map((h) => unit(h)), ratios = [];
    for (const r of VCG.rankStages(ctx.stages, 'xp', { max: ctx.max, power: ctx.power })) {
      const e = pace(units, r.s);
      if (e) ratios.push(r.perHour / (e.mobs * mobXp(r.s) * VCG.frontMul(r.s, ctx.max)));
    }
    ratios.sort((a, b) => a - b);
    const measured = ratios.length > 0, fix = measured ? Math.min(2, Math.max(0.5, ratios[Math.floor(ratios.length / 2)])) : 1;
    const hourly = (x) => (x ? x.xp * bonus * fix : 0);

    // doadores: os com mais XP, um por personagem. Quem já está na equipe só entra se o jogador desmarcou Guardar.
    const free = settings(cfg0).keep;
    const foods = [], used = new Set([target.a]);
    for (const d of p.donors) {
      const h = m.byId.get(d.id);
      if (!h || !h.def || d.why || d.kept || d.id === target.id || d.teams.some((t) => t !== 'mapa') || used.has(h.a) || (inParty.has(d.id) && free[d.id] !== false)) continue;
      used.add(h.a);
      foods.push(h);
      if (foods.length === 4) break;
    }
    const option = (team, pairs, stage, isFood) => {
      const perHour = hourly(stage), n = team.filter((x) => isFood(x.h)).length;
      return {
        n, s: stage.s, win: stage.win, perHour, power: team.reduce((a, x) => a + x.power, 0),
        value: perHour * (1 + SHARE * n), // XP que chega a quem recebe: a dele mais 30% da de cada doador
        team: team.map((x) => ({ id: x.h.id, a: x.h.a, name: x.h.name, rarity: D.rarxp[x.h.ri][0], lv: x.h.lv, power: x.power, job: x.h === target ? 'target' : isFood(x.h) ? 'food' : 'carry' })),
        swaps: pairs.map((x) => ({ in: x.in.id, inName: x.in.name, inLv: x.in.lv, out: x.out ? x.out.id : null, outName: x.out ? x.out.name : null, gear: !!x.out && VCG.SLOTS.some((k) => x.out.eq[k]) })),
      };
    };
    const options = [];
    if (back) {
      // já montado: é a equipe de agora, na melhor fase para ela
      const team = party.map((h) => Object.assign({ h }, unit(h))), stage = bestStage(team, ctx.max);
      const isFood = (h) => h !== target && (!back.party.includes(h.id) || free[h.id] === false);
      if (stage) options.push(option(team, [], stage, isFood));
    } else for (let n = 1; n <= foods.length; n++) {
      const food = foods.slice(0, n), ids = new Set(food.map((h) => h.id)), taken = new Set(food.map((h) => h.a));
      const mates = party.filter((h) => h.id !== target.id && !ids.has(h.id) && !taken.has(h.a));
      const size = Math.min(mates.length, 4 - n);
      let best = null;
      for (const pick of subsets(mates, size)) {
        const stay = new Set(pick.concat(target).map((h) => h.id));
        const outs = party.filter((h) => !stay.has(h.id) && !ids.has(h.id)), pairs = pairUp(food.filter((h) => !inParty.has(h.id)), outs);
        const gear = new Map(pairs.filter((x) => x.out).map((x) => [x.in.id, x.out.eq]));
        const team = [target].concat(pick, food).map((h) => Object.assign({ h }, unit(h, gear.get(h.id))));
        const stage = bestStage(team, ctx.max);
        if (stage && (!best || stage.xp > best.stage.xp)) best = { n, team, pairs, stage };
      }
      if (!best) continue;
      options.push(option(best.team, best.pairs, best.stage, (h) => ids.has(h.id)));
    }
    const normal = back ? back.normal || null : base ? { s: base.s, perHour: hourly(base) } : null;
    const want = n0(isObj(cfg0) ? cfg0.count : 0);
    const auto = options.reduce((a, o) => (!a || o.value > a.value ? o : a), null);
    const chosen = options.find((o) => o.n === want) || auto;
    if (!chosen) return { target: p.target, foods: foods.length, normal, options, chosen: null, active: !!back };
    const donorsOf = chosen.team.filter((x) => x.job === 'food').map((x) => raws.get(x.id)).sort((a, b) => totalXp(b) - totalXp(a));
    const raw = raws.get(target.id);
    return {
      target: p.target, foods: foods.length, normal, options, chosen, auto: auto.n, measured, active: !!back,
      food: donorsOf.map((h) => ({
        id: h.id, name: VC.heroName(h), rarity: D.rarxp[h.r][0], lv: h.lv, xp: totalXp(h),
        next: levelTimes(h, chosen.perHour, 10), days: [1, 3, 7].map((d) => addXp(h, chosen.perHour * 24 * d).lv),
      })),
      // onde chega quem recebe, somando as transferências de 30% no fim, contra o time normal
      reach: [1, 3, 7].map((d) => {
        const own = chosen.perHour * 24 * d, fed = donorsOf.reduce((a, h) => a + Math.floor((totalXp(h) + own) * SHARE), 0);
        const plain = donorsOf.reduce((a, h) => a + Math.floor(totalXp(h) * SHARE), 0) + (normal ? normal.perHour * 24 * d : 0);
        return { days: d, with: addXp(raw, own + fed).lv, without: addXp(raw, plain).lv };
      }),
    };
  }

  // ---------- Mercado ----------
  // Herói à venda por ouro. O card só mostra o nível: a XP é a mínima daquele nível.
  function parseHero(data) {
    if (!isObj(data) || !data.id || data.kind !== 'hero' || data.mine || data.auction || data.cur !== 'gold') return null;
    const lv = String(data.slotName || '').match(/\bNv\s+(\d+)\b/), price = VCG.parseAmount(data.price);
    if (!lv || !(price > 0) || !Number.isInteger(data.r) || data.r < 0 || data.r >= DIVINE || /Brilhante/i.test(data.title)) return null;
    const level = Number(lv[1]);
    if (level < 2 || level > VC.MAX_LEVEL) return null;
    return { id: String(data.id), name: String(data.title || '').trim(), r: data.r, rarity: D.rarxp[data.r][0], lv: level, price, xp: Math.floor(levelXp(level, data.r)) };
  }
  // Ordena pelo que chega ao herói para cada ouro gasto, contando também a transferência quando for preciso comprá-la.
  function marketFood(list, save, now, min) {
    const opts = tokens(save, now).filter((t) => t.pct >= (min || 0) - 1e-9 && (t.have > 0 || t.left > 0));
    const gold = n0(save && save.gold);
    return arr(list).map((x) => {
      const uses = opts.map((t) => { const total = x.price + (t.have > 0 ? 0 : t.gold), amount = Math.floor(x.xp * t.pct); return { k: t.k, pct: t.pct, total, amount, perGold: amount / total }; });
      const use = uses.sort((a, b) => b.perGold - a.perGold)[0];
      return use ? Object.assign({}, x, { use, affordable: use.total <= gold }) : null;
    }).filter(Boolean).sort((a, b) => b.use.perGold - a.use.perGold);
  }

  const VCF = { bestStage, TOKENS, EXPED, DEFAULTS, levelXp, totalXp, addXp, teamsOf, blocked, donors, tokens, expedXp, expedTier, plan, pace, levelTimes, activeBack, squad, parseHero, marketFood };
  globalThis.VCF = VCF;
  if (typeof module !== 'undefined' && module.exports) module.exports = VCF;
})();
