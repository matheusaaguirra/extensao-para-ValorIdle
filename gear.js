// Contas de equipamento, kits, mercado e farm. Funções puras: sem DOM, sem chrome.*, sem rede.
// As fórmulas de poder são as do jogo (como publicadas na wiki dele), sem bônus de guild nem pets.
(function () {
  'use strict';
  if (!globalThis.VC && typeof require === 'function') require('./core.js');
  const VC = globalThis.VC, D = globalThis.VC_DATA;

  const STATS = D.stats.map((x) => x.k); // atk, def, as, ms, crit, sup
  const SLOTS = D.slots.map((x) => x.s);
  const SLOT_NAME = Object.fromEntries(D.slots.map((x) => [x.s, x.name]));
  const STAT_NAME = Object.fromEntries(D.stats.map((x) => [x.k, x.name]));
  const R = D.rar, B = D.bal, A3 = D.at3;
  const ROLE = Object.fromEntries(D.roles.map((r) => [r.k, r]));
  const SUPROLE = { healer: 1, buffer: 1, debuffer: 1 };
  const SET_K = Object.fromEntries(D.sets.map((x) => [x.k, x]));
  const SET_FLAT = new Set(D.setFlat), SET_TIERS = D.setTiers;
  const XP_IDOL_CAP = 0.3; // XPF.IDOL do jogo: só o maior bônus de EXP da equipe conta, até 30%
  const BOOST_MUL = { xp: 1.25, gold: 1.25 }, VIP_XP = 1.25;
  const FRONT = { FULL: 30, FAR: 150, MIN: 0.3 };

  // conjunto de cada peça, por espaço + nome interno
  const SET_OF = {}; // "arma|Cajado Arcano" -> "runico"
  const KEY_OF = {}; // "arma|Cajado Rúnico" (nome mostrado) -> nome interno
  const SHOWN = {}; // "arma|Cajado Arcano" -> "Cajado Rúnico"
  for (const sl of D.slots) {
    sl.keys.forEach((key, i) => {
      const shown = sl.items[i];
      const set = D.sets.find((st) => st.pcs.some((p) => p.slot === sl.name && p.name === shown));
      SHOWN[sl.s + '|' + key] = shown;
      KEY_OF[sl.s + '|' + shown] = key;
      if (set) SET_OF[sl.s + '|' + key] = set.k;
    });
  }

  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const clampR = (r) => Math.max(0, Math.min(R.length - 1, r | 0));
  const arr = (v) => (Array.isArray(v) ? v : []);

  // ---------- item ----------
  // Item do save -> valores finais (refino e linha extra já somados). Itens quebrados viram null.
  function normItem(it) {
    if (!isObj(it) || it.id === undefined || it.id === null || !SLOT_NAME[it.s]) return null;
    const rf = Number.isInteger(it.rf) && it.rf > 0 ? Math.min(D.refine.max, it.rf) : 0;
    const bon = D.refine.bon[rf] || 0;
    const st = {}, md = {};
    const add = (o, k, v) => { if (num(v) !== null) o[k] = (o[k] || 0) + v; };
    for (const k in isObj(it.st) ? it.st : {}) if (STAT_NAME[k] && num(it.st[k]) !== null) add(st, k, Math.round(it.st[k] * (1 + bon)));
    for (const k in isObj(it.md) ? it.md : {}) if (num(it.md[k]) !== null) add(md, k, k === 'extraHits' ? it.md[k] : it.md[k] * (1 + bon / 2));
    for (const e of arr(it.idl)) if (isObj(e) && num(e.v) !== null) add(md, e.k, e.v * (1 + bon / 2));
    if (isObj(it.x) && rf >= D.refine.xlv) {
      if (it.x.t === 'st') { if (STAT_NAME[it.x.k]) add(st, it.x.k, it.x.v); } else add(md, it.x.k, it.x.v);
    }
    const nm = typeof it.nm === 'string' ? it.nm : '';
    return {
      id: it.id, s: it.s, r: clampR(it.r), rf, nm, st, md,
      set: SET_OF[it.s + '|' + nm] || null, pn: !!it.pn, lk: !!it.lk, eq: it.eq || null,
    };
  }
  function itemName(it) {
    if (!it) return 'vazio';
    const base = SHOWN[it.s + '|' + it.nm] || it.nm || SLOT_NAME[it.s];
    return base + (it.rf ? ' +' + it.rf : '');
  }
  const itemLabel = (it) => (it ? `${itemName(it)} (${R[it.r].name})` : 'vazio');

  // ---------- conjuntos (regras do jogo) ----------
  function setScaleOf(rs) {
    const S = R.map((r) => r.setScale), a = rs.reduce((t, e) => t + e, 0) / rs.length, n = Math.floor(a), o = a - n;
    return n >= S.length - 1 ? S[S.length - 1] : Math.round((S[n] + (S[n + 1] - S[n]) * o) * 1e3) / 1e3;
  }
  function setsOf(items) {
    const out = [];
    for (let i = 0; i < items.length; i++) {
      const k = items[i] && items[i].set;
      if (!k || out.some((x) => x.k === k)) continue;
      const rs = [];
      for (let j = i; j < items.length; j++) if (items[j] && items[j].set === k) rs.push(items[j].r);
      const raw = (SET_K[k] || {}).raw || {};
      let tier = 0, sc = 0;
      if (rs.length >= 2) {
        rs.sort((a, b) => b - a);
        for (const t of SET_TIERS) if (rs.length >= t && raw[t]) { tier = t; break; }
        if (tier) sc = setScaleOf(rs.slice(0, tier));
      }
      out.push({ k, n: rs.length, tier, sc });
    }
    return out;
  }
  const BONUS = new Map(); // o resultado é sempre o mesmo e não é alterado por quem usa
  function setBonusOf(k, tier, sc) {
    let byTier = BONUS.get(k);
    if (!byTier) BONUS.set(k, (byTier = [null, null, null, null, null, null, null]));
    const byScale = byTier[tier] || (byTier[tier] = new Map());
    let b = byScale.get(sc);
    if (!b) byScale.set(sc, (b = makeSetBonus(k, tier, sc)));
    return b;
  }
  function makeSetBonus(k, tier, sc) {
    const o = ((SET_K[k] || {}).raw || {})[tier], r = { st: {}, md: {} };
    if (!o) return r;
    for (const s in o.st || {}) r.st[s] = Math.round(o.st[s] * sc);
    for (const g of [o.md, o.fx]) for (const e in g || {}) r.md[e] = SET_FLAT.has(e) ? g[e] : Math.round(g[e] * sc * 1e3) / 1e3;
    return r;
  }
  const setLabel = (x) => `${(SET_K[x.k] || {}).n || x.k} ${x.n}/6${x.tier ? ` (bônus de ${x.tier})` : ''}`;
  const activeSets = (items) => setsOf(items).filter((x) => x.tier).map(setLabel).sort();

  // pares [chave, valor] de cada objeto, calculados uma vez (a busca de kits passa milhares de vezes aqui)
  const PAIRS = new WeakMap();
  function pairs(o) {
    let p = PAIRS.get(o);
    if (!p) PAIRS.set(o, (p = Object.entries(o)));
    return p;
  }
  function addAll(into, from) {
    const p = pairs(from);
    for (let i = 0; i < p.length; i++) into[p[i][0]] = (into[p[i][0]] || 0) + p[i][1];
  }
  // soma do equipamento: atributos crus, efeitos e conjuntos
  function gearSum(items) {
    const st = { atk: 0, def: 0, sup: 0, as: 0, ms: 0, crit: 0 }, md = {};
    for (const it of items) {
      if (!it) continue;
      addAll(st, it.st);
      addAll(md, it.md);
    }
    const sets = setsOf(items);
    for (const x of sets) {
      if (!x.tier) continue;
      const b = setBonusOf(x.k, x.tier, x.sc);
      addAll(st, b.st);
      addAll(md, b.md);
    }
    md.cdr = Math.min(0.5, md.cdr || 0);
    return { st, md, sets };
  }

  // ---------- poder ----------
  const smin = (g, A) => (g > 0 ? Math.pow(Math.pow(g, -A3.p) + Math.pow(A, -A3.p), -1 / A3.p) : 0);
  const linAt = (lv) => 1 + B.lin * (lv - 1);
  const linR = (lv) => ((1 + A3.s * (lv - 1)) * (1 + B.lin * (A3.Lp - 1))) / (1 + A3.s * (A3.Lp - 1));
  const critOf = (x) => smin(x / (x + 180), A3.crit), critDOf = (x) => 1.5 + smin(x / 400, A3.critD);
  const drOf = (d) => smin(d / (d + 250), A3.dr), supFOf = (x) => smin(1 + x / A3.sk, A3.supF);
  const ivOf = (int, as) => int / smin(1 + as / 120, int / 0.22);

  function gearCore(h, ri, lv, raw, md) {
    md = md || {};
    const role = ROLE[h.role], mult = R[ri].mult, c = Math.pow(B.growth, lv - 1), li = linAt(lv), lr = linR(lv), sup = !!SUPROLE[h.role];
    const eff = { atk: raw.atk * c, def: raw.def * c, sup: raw.sup * c, as: raw.as * lr, ms: (raw.ms || 0) * li, crit: raw.crit * lr };
    let dmgHit = (sup ? (eff.atk + A3.sa * eff.sup) / (1 + A3.sa) : eff.atk) * mult * (1 + (md.petDmg || 0)) * role.dmg, interval = ivOf(role.int, eff.as);
    const critC = critOf(eff.crit), critD = critDOf(eff.crit) + (md.critDmg || 0);
    const dr = drOf(raw.def * lr), maxHp = (80 + 2.4 * raw.def) * c * mult * role.hp * (1 + (md.petHp || 0));
    const supP = eff.sup * mult, supF = supFOf(raw.sup * lr);
    const dps = (dmgHit / interval) * (1 + critC * (critD - 1));
    return { dps, maxHp, dr, supP, supF };
  }
  function powComp(o, m) {
    const abf = 0.6 + (0.4 * (1 + (m.abilPow || 0))) / Math.max(0.5, 1 - Math.min(0.5, m.cdr || 0));
    return {
      dps: Math.max(1e-9, o.dps * abf * (1 + (m.bossDmg || 0) * 0.5)),
      ehp: Math.max(1e-9, (o.maxHp / (1 - o.dr) / (1 - Math.min(0.6, m.dodge || 0))) * (1 + Math.min(0.6, m.dmgRed || 0))),
      cura: Math.max(1e-9, o.supP * (1 + (m.abilPow || 0)) * (1 + (m.healPow || 0) * 0.5 + (m.shieldPow || 0) * 0.5)),
      forca: Math.max(1e-9, o.supF * (1 + (m.buffDur || 0) * 0.5)),
    };
  }
  const POW_REF = new Map();
  function powRef(role, ri, lv) {
    const key = role + '|' + ri + '|' + lv;
    let rf = POW_REF.get(key);
    if (!rf) {
      const r0 = gearCore({ role }, ri, lv, { atk: 100, def: 100, sup: 100, as: 100, ms: 100, crit: 100 }, {});
      rf = { p: r0.dps * 2 + r0.maxHp * 0.2 + (SUPROLE[role] ? r0.supP * 1.5 : 0), x: powComp(r0, {}) };
      POW_REF.set(key, rf);
    }
    return rf;
  }
  function powerOf(h, ri, lv, o, md, ref) {
    const rf = ref || powRef(h.role, ri, lv), x = powComp(o, md), w = D.powW[h.role] || { dps: 0.3, ehp: 0.03 };
    let lg = 0, W = 0;
    for (const k in w) { lg += w[k] * Math.log(x[k] / rf.x[k]); W += w[k]; }
    return rf.p * Math.exp(W ? lg / W : 0);
  }

  // hero: {base: {atk..}, def: D.heroes[a], ri, lv}; items: até 6 itens normalizados
  function heroEval(hero, items) {
    const g = gearSum(items), raw = {};
    for (const k of STATS) raw[k] = Math.max(0, hero.base[k] + g.st[k]);
    const core = gearCore(hero.def, hero.ri, hero.lv, raw, g.md);
    if (!hero.ref) hero.ref = powRef(hero.def.role, hero.ri, hero.lv);
    return { power: powerOf(hero.def, hero.ri, hero.lv, core, g.md, hero.ref), md: g.md, sets: g.sets };
  }
  const heroPower = (hero, items) => heroEval(hero, items).power;

  // ---------- modelo do save ----------
  function model(save) {
    const s = isObj(save) ? save : {};
    const items = new Map();
    for (const raw of arr(s.items)) { const it = normItem(raw); if (it) items.set(it.id, it); }
    const owner = new Map(); // id do item -> id do herói
    const heroes = [];
    for (const h of arr(s.heroes)) {
      if (!isObj(h) || h.id === undefined || h.id === null) continue;
      const eq = {};
      for (const slot of SLOTS) {
        const it = isObj(h.eq) ? items.get(h.eq[slot]) : null;
        if (it && it.s === slot && !owner.has(it.id)) { eq[slot] = it; owner.set(it.id, h.id); }
      }
      const def = D.heroes[h.a] || null, base = {};
      STATS.forEach((k, i) => { base[k] = +(arr(h.b)[i]) || 0; });
      heroes.push({ id: h.id, a: h.a, def, name: VC.heroName(h), ri: clampR(h.r), lv: Math.max(1, h.lv | 0), base, eq });
    }
    // item marcado como em uso por alguém que não aparece em heroes[].eq: não mexer
    for (const it of items.values()) if (!owner.has(it.id) && it.eq) owner.set(it.id, it.eq);
    const byId = new Map(heroes.map((h) => [h.id, h]));
    const party = arr(s.party).map((id) => byId.get(id)).filter(Boolean);
    return { items, owner, heroes, byId, party, gold: num(s.gold) };
  }
  const gearList = (eq) => SLOTS.map((s) => eq[s] || null);
  const powerNow = (hero) => (hero.def ? heroPower(hero, gearList(hero.eq)) : null);

  function teamPower(save) {
    const m = model(save);
    const list = m.party.map(powerNow).filter((p) => p !== null);
    return list.length ? Math.round(list.reduce((a, b) => a + b, 0)) : null;
  }

  // Bônus de acessório que a equipe usa agora
  function partyBonus(mOrSave) {
    const m = mOrSave && mOrSave.byId ? mOrSave : model(mOrSave);
    let gold = 0, xp = 0, xpCount = 0, goldCount = 0;
    for (const h of m.party) {
      const md = gearSum(gearList(h.eq)).md;
      gold += md.goldGain || 0;
      if (md.goldGain) goldCount++;
      if (md.xpGain) xpCount++;
      xp = Math.max(xp, md.xpGain || 0);
    }
    return { gold, xp: Math.min(XP_IDOL_CAP, xp), xpCount, goldCount };
  }

  // ---------- kits ----------
  const BIG = 1000; // nos modos ouro/XP o bônus vem antes do poder

  // Gerador: cede o controle de tempos em tempos para a página não travar.
  function* kitSearch(save, opts) {
    const mode = opts && opts.mode === 'gold' ? 'gold' : opts && opts.mode === 'xp' ? 'xp' : 'power';
    const useOthers = !!(opts && opts.useOthers);
    const m = model(save);
    const only = opts && opts.only; // só um herói: usa o inventário e não tira nada dos colegas de equipe
    const heroes = m.party.filter((h) => h.def && (only === undefined || h.id === only));
    const H = heroes.length, N = SLOTS.length;
    if (!H) return { mode, heroes: [], changed: false, before: 0, after: 0 };
    const inParty = new Set(heroes.map((h) => h.id));
    const orig = heroes.map((h) => gearList(h.eq));
    const fixed = orig.map((g) => g.map((it) => !!(it && it.pn)));
    const pool = SLOTS.map(() => []);
    for (const it of m.items.values()) {
      const o = m.owner.get(it.id);
      if (it.pn) continue;
      if (o !== undefined && !inParty.has(o) && (!useOthers || !m.byId.has(o) || m.party.some((h) => h.id === o))) continue;
      pool[SLOTS.indexOf(it.s)].push(it);
    }

    const bonusOf = (md) => (mode === 'gold' ? md.goldGain || 0 : mode === 'xp' ? md.xpGain || 0 : 0);
    let byPower = false; // plano B: soma do poder, para nunca piorar a equipe
    const score = (h, g) => {
      const e = heroEval(heroes[h], g);
      return { v: byPower ? e.power : Math.log(Math.max(1e-9, e.power)), p: e.power, b: bonusOf(e.md) };
    };
    const total = (sc) => {
      let v = 0, b = 0;
      for (const s of sc) { v += s.v; b = mode === 'xp' ? Math.max(b, s.b) : b + s.b; }
      if (mode === 'xp') b = Math.min(XP_IDOL_CAP, b);
      return v + BIG * b;
    };
    const sumP = (sc) => sc.reduce((a, s) => a + s.p, 0);

    // candidatos por herói e espaço: todos, ou os melhores sozinhos + o melhor de cada conjunto
    const solo = heroes.map(() => SLOTS.map(() => null));
    function candidates(h, s) {
      if (solo[h][s]) return solo[h][s];
      const ranked = [];
      for (const it of pool[s]) {
        const g = [null, null, null, null, null, null];
        g[s] = it;
        const x = score(h, g);
        ranked.push({ it, v: x.v + BIG * x.b });
      }
      ranked.sort((a, b) => b.v - a.v);
      let list = ranked;
      if (ranked.length > 40) {
        const seen = new Set(), keep = [];
        ranked.forEach((x, i) => {
          const bySet = x.it.set && !seen.has(x.it.set);
          if (bySet) seen.add(x.it.set);
          if (i < 30 || bySet) keep.push(x);
        });
        list = keep;
      }
      return (solo[h][s] = list.map((x) => x.it));
    }

    function* search(start) {
      const cur = start.map((g) => g.slice());
      const used = new Map(); // item -> herói
      cur.forEach((g, h) => g.forEach((it) => { if (it) used.set(it, h); }));
      const sc = cur.map((g, h) => score(h, g));
      let best = total(sc);

      // moves: [[espaço, item]] para o herói h. Quem perde a peça recebe a antiga de h (troca) ou outra livre.
      function attempt(h, moves, refill) {
        const touched = new Map([[h, cur[h].slice()]]);
        const incoming = new Set(moves.map((x) => x[1]));
        let changed = false;
        for (const [s, it] of moves) {
          const g = touched.get(h), old = g[s];
          if (fixed[h][s]) return false;
          if (old === it) continue;
          changed = true;
          const k = used.get(it);
          if (k !== undefined && k !== h) {
            if (!touched.has(k)) touched.set(k, cur[k].slice());
            let give = old;
            if (refill) {
              give = candidates(k, s).find((c) => !used.has(c) && !incoming.has(c)) || old;
            }
            touched.get(k)[s] = give;
          }
          g[s] = it;
        }
        if (!changed) return false;
        const next = sc.slice();
        for (const [k, g] of touched) next[k] = score(k, g);
        const t = total(next);
        if (!(t > best + 1e-9)) return false;
        for (const k of touched.keys()) for (const it of cur[k]) if (it) used.delete(it);
        for (const [k, g] of touched) { cur[k] = g; sc[k] = next[k]; }
        for (const k of touched.keys()) for (const it of cur[k]) if (it) used.set(it, k);
        best = t;
        return true;
      }

      for (let pass = 0; pass < 12; pass++) {
        let improved = false;
        for (let h = 0; h < H; h++) {
          for (let s = 0; s < N; s++) {
            if (fixed[h][s]) continue;
            for (const it of candidates(h, s)) {
              if (attempt(h, [[s, it]])) improved = true;
              else if (used.has(it) && used.get(it) !== h && attempt(h, [[s, it]], true)) improved = true;
            }
          }
          yield;
          // conjuntos: várias peças de uma vez, porque o bônus só aparece com 2, 4 ou 6
          const sets = new Map();
          for (let s = 0; s < N; s++) {
            if (fixed[h][s]) continue;
            for (const it of candidates(h, s)) {
              if (!it.set) continue;
              if (!sets.has(it.set)) sets.set(it.set, []);
              const list = sets.get(it.set);
              if (!list[s]) list[s] = it;
            }
            const own = cur[h][s];
            if (own && own.set && sets.has(own.set) && sets.get(own.set)[s] && own.r >= sets.get(own.set)[s].r) sets.get(own.set)[s] = own;
          }
          for (const list of sets.values()) {
            const slots = [];
            for (let s = 0; s < N; s++) if (list[s]) slots.push(s);
            if (slots.length < 2) continue;
            for (let mask = 1; mask < 1 << slots.length; mask++) {
              const moves = [];
              for (let i = 0; i < slots.length; i++) if (mask & (1 << i)) moves.push([slots[i], list[slots[i]]]);
              if (moves.length < 2) continue;
              const held = moves.some(([, it]) => used.has(it) && used.get(it) !== h);
              if (attempt(h, moves) || (held && attempt(h, moves, true))) improved = true;
            }
            yield;
          }
        }
        if (improved) continue;
        // pares de peças (quando uma só não melhora)
        for (let h = 0; h < H; h++) {
          const top = SLOTS.map((_, s) => (fixed[h][s] ? [] : candidates(h, s).slice(0, 5)));
          for (let a = 0; a < N; a++) {
            for (let b = a + 1; b < N; b++) {
              for (const x of top[a]) for (const y of top[b]) if (attempt(h, [[a, x], [b, y]])) improved = true;
            }
            yield;
          }
        }
        if (!improved) break;
      }
      return { cur, sc, total: best };
    }

    // começo alternativo: esvazia tudo o que pode e cada herói escolhe na sua vez
    function greedy(order) {
      const g = orig.map((x, h) => x.map((it, s) => (fixed[h][s] ? it : null)));
      const used = new Set(g.flat().filter(Boolean));
      for (const h of order) {
        for (let s = 0; s < N; s++) {
          if (fixed[h][s]) continue;
          let top = null, tv = -Infinity;
          for (const it of pool[s]) {
            if (used.has(it)) continue;
            g[h][s] = it;
            const x = score(h, g[h]);
            const v = x.v + BIG * x.b;
            if (v > tv) { tv = v; top = it; }
          }
          g[h][s] = top;
          if (top) used.add(top);
        }
      }
      return g;
    }

    const before = orig.map((g, h) => score(h, g));
    const beforeP = sumP(before);
    const order = heroes.map((_, h) => h).sort((a, b) => before[b].p - before[a].p);
    let result = null;
    const consider = (r) => {
      if (mode === 'power' && sumP(r.sc) < beforeP - 1e-6) return;
      if (!result || r.total > result.total + 1e-9) result = r;
    };
    consider(yield* search(orig));
    consider(yield* search(greedy(order)));
    if (pool.reduce((a, x) => a + x.length, 0) <= 150) consider(yield* search(greedy(order.slice().reverse()))); // terceiro começo só quando é barato
    if (!result) { // só piorava a soma: refaz maximizando a própria soma, a partir do atual
      byPower = true;
      solo.forEach((x) => x.fill(null));
      result = yield* search(orig);
    }

    // desfaz trocas que não fazem diferença
    const cur = result.cur.map((g) => g.slice());
    let sc = cur.map((g, h) => score(h, g));
    let again = true;
    while (again) {
      again = false;
      for (let h = 0; h < H; h++) {
        for (let s = 0; s < N; s++) {
          const want = orig[h][s], has = cur[h][s];
          if (want === has || fixed[h][s]) continue;
          const next = cur.map((g) => g.slice());
          next[h][s] = want;
          if (want) {
            const k = next.findIndex((g, i) => i !== h && g[s] === want);
            if (k >= 0) next[k][s] = has;
          }
          const nsc = next.map((g, i) => score(i, g));
          const same = total(nsc) >= total(sc) - 1e-9 && (mode !== 'power' || sumP(nsc) >= sumP(sc) - 1e-6);
          if (same) {
            next.forEach((g, i) => { cur[i] = g; });
            sc = nsc;
            again = true;
          }
        }
      }
    }

    // ---------- relatório ----------
    const where = (it) => {
      const o = m.owner.get(it.id);
      return o === undefined ? 'inventário' : `em uso por ${m.byId.has(o) ? m.byId.get(o).name : 'outro herói'}`;
    };
    const bonusTeam = (list) => {
      const vals = list.map((x) => x.b);
      return mode === 'xp' ? Math.min(XP_IDOL_CAP, Math.max(0, ...vals)) : vals.reduce((a, b) => a + b, 0);
    };
    const out = heroes.map((hero, h) => {
      const changes = [];
      for (let s = 0; s < N; s++) {
        const from = orig[h][s], to = cur[h][s];
        if (from === to) continue;
        let dest = null;
        if (!to && from) {
          const k = cur.findIndex((g) => g[s] === from);
          dest = k >= 0 ? `vai para ${heroes[k].name}` : 'vai para o inventário';
        }
        changes.push({
          slot: SLOTS[s], slotName: SLOT_NAME[SLOTS[s]], fromId: from ? from.id : null, toId: to ? to.id : null,
          from: itemLabel(from), to: itemLabel(to), where: to ? where(to) : dest,
        });
      }
      return {
        id: hero.id, name: hero.name, before: before[h].p, after: sc[h].p,
        gainPct: before[h].p > 0 ? (sc[h].p / before[h].p - 1) * 100 : 0,
        changes, setsBefore: activeSets(orig[h]), setsAfter: activeSets(cur[h]),
        pinned: fixed[h].filter(Boolean).length,
        gear: cur[h].map((it) => (it ? it.id : null)),
      };
    });
    return {
      mode, heroes: out, changed: out.some((h) => h.changes.length),
      before: beforeP, after: sumP(sc), bonusBefore: bonusTeam(before), bonusAfter: bonusTeam(sc),
    };
  }

  function buildKits(save, opts) {
    const g = kitSearch(save, opts);
    for (;;) { const r = g.next(); if (r.done) return r.value; }
  }
  // Em fatias, para não congelar o jogo. isCancelled() permite desistir.
  function buildKitsAsync(save, opts, isCancelled, budgetMs) {
    const g = kitSearch(save, opts), budget = budgetMs || 12;
    return new Promise((resolve, reject) => {
      const step = () => {
        if (isCancelled && isCancelled()) return resolve(null);
        try {
          const t0 = Date.now();
          do {
            const r = g.next();
            if (r.done) return resolve(r.value);
          } while (Date.now() - t0 < budget);
        } catch (e) { return reject(e); }
        setTimeout(step, 4);
      };
      step();
    });
  }
  // ---------- análise do inventário ----------
  function strongestHero(save) {
    let top = null, best = -1;
    for (const h of model(save).party) { const p = powerNow(h); if (p !== null && p > best) { best = p; top = h.id; } }
    return top;
  }
  // Uma resposta para cada item livre. kit = resultado de buildKits(..., { only: heroId }).
  // st: 'use' (faz parte da melhor combinação do herói), 'other' (melhor para um colega),
  //     'spare' (melhora alguém, mas há item livre melhor), 'no' (não melhora ninguém da equipe)
  function inventoryAdvice(save, heroId, kit) {
    const m = model(save), heroes = m.party.filter((h) => h.def), focus = heroes.find((h) => h.id === heroId);
    if (!focus) return [];
    const now = new Map(heroes.map((h) => [h.id, powerNow(h)]));
    const mine = kit && kit.heroes.find((x) => x.id === heroId), inKit = new Set(mine ? mine.gear : []);
    const list = [], gains = [];
    for (const it of m.items.values()) {
      if (it.pn || m.owner.has(it.id)) continue;
      const s = SLOTS.indexOf(it.s);
      const tryOn = (hero) => {
        const g = gearList(hero.eq), old = g[s], before = now.get(hero.id);
        const had = activeSets(g);
        g[s] = it;
        const after = heroPower(hero, g), has = activeSets(g);
        return {
          heroId: hero.id, hero: hero.name, before, after, gain: after - before, pct: before > 0 ? (after / before - 1) * 100 : 0,
          replaces: itemLabel(old), fixed: !!(old && old.pn), lost: had.filter((x) => !has.includes(x)), won: has.filter((x) => !had.includes(x)),
        };
      };
      const x = { id: it.id, label: itemLabel(it), r: it.r, slot: it.s, slotName: SLOT_NAME[it.s], st: 'no', focus: tryOn(focus), to: null };
      list.push(x);
      if (inKit.has(it.id)) { x.st = 'use'; continue; }
      for (const h of heroes) {
        const t = h === focus ? x.focus : tryOn(h);
        if (t.fixed || !(t.gain > t.before * 1e-6)) continue;
        x.st = 'spare';
        if (h !== focus) gains.push({ x, t });
      }
    }
    // cada colega recebe no máximo um item por espaço, começando pelo maior ganho
    const taken = new Set();
    for (const { x, t } of gains.sort((a, b) => b.t.gain - a.t.gain)) {
      const key = t.heroId + '|' + x.slot;
      if (x.to || taken.has(key)) continue;
      taken.add(key);
      x.to = t;
      x.st = 'other';
    }
    const rank = { use: 0, other: 1, spare: 2, no: 3 };
    return list.sort((a, b) => rank[a.st] - rank[b.st] || (b.to || b.focus).gain - (a.to || a.focus).gain);
  }
  // plano de um item só
  const itemResult = (x) => ({ heroes: [{ id: x.to.heroId, name: x.to.hero, gainPct: x.to.pct, changes: [{ slot: x.slot, slotName: x.slotName, toId: x.id }] }] });

  // ---------- melhor time ----------
  const SWAP_COST = 2; // em fases: cada troca precisa render pelo menos isso
  // Compara os heróis com o mesmo equipamento (a média do que a equipe usa), porque item muda de dono.
  function teamAdvice(save) {
    const T = globalThis.VC_TEAM, m = model(save), G = Math.log(B.growth);
    const exp = new Set(arr(save && save.heroes).filter((h) => h && h.ex).map((h) => h.id));
    const all = m.heroes.filter((h) => h.def), party = m.party.filter((h) => h.def);
    if (!T || !party.length) return null;
    const st = {};
    for (const h of party) for (const it of gearList(h.eq)) if (it) for (const k in it.st) st[k] = (st[k] || 0) + it.st[k] / party.length;
    const mean = { st, md: {}, set: null, r: 0 };
    const info = new Map(all.map((h) => {
      const role = h.def.role, rarity = T.slope[role] * Math.log(R[h.ri].mult);
      const quality = T.slope[role] * (Math.log(Math.max(1e-9, heroPower(h, [mean]))) - G * h.lv - T.mu);
      const w = T.stat[role], sum = Object.values(w).reduce((a, b) => a + b, 0);
      return [h.id, {
        id: h.id, a: h.a, name: h.name, role, roleName: ROLE[role].name, ri: h.ri, rarity: R[h.ri].name, lv: h.lv, inParty: party.includes(h), away: exp.has(h.id),
        level: T.lv * h.lv, rar: rarity, attr: quality - rarity, agent: T.agent[h.a] || 0,
        fit: Math.round((100 * Object.keys(w).reduce((a, k) => a + w[k] * Math.min(1, h.base[k] / 100), 0)) / sum),
        stats: Object.keys(w).sort((x, y) => w[y] - w[x]).slice(0, 2).map((k) => [STAT_NAME[k], h.base[k]]),
      }];
    }));
    const own = (x) => x.level + x.rar + x.attr + x.agent;
    const comp = (list) => {
      const n = {};
      for (const x of list) n[x.role] = (n[x.role] || 0) + 1;
      return Object.keys(T.comp).reduce((a, r) => a + T.comp[r][Math.min(3, n[r] || 0)], 0);
    };
    const score = (list) => list.reduce((a, x) => a + own(x), 0) + comp(list);
    const now = party.map((h) => info.get(h.id));

    // só a melhor cópia de cada personagem; um personagem não entra duas vezes
    const copies = new Map();
    for (const x of info.values()) {
      if (x.away && !x.inParty) continue;
      const v = own(x) + (x.inParty ? SWAP_COST : 0), c = copies.get(x.a);
      if (!c || v > c.v) copies.set(x.a, { v, x });
    }
    const pool = [...copies.values()].map((c) => c.x), size = Math.min(5, pool.length);
    let best = now, top = now.length < size ? -Infinity : score(now);
    const pick = [];
    (function go(i) {
      if (pick.length === size) {
        const v = score(pick) - SWAP_COST * pick.filter((x) => !x.inParty).length;
        if (v > top + 1e-9) { top = v; best = pick.slice(); }
        return;
      }
      for (let j = i; j <= pool.length - (size - pick.length); j++) { pick.push(pool[j]); go(j + 1); pick.pop(); }
    })(0);

    // pares sai -> entra: mesmo personagem, depois mesma função, depois o que sobrar
    const outs = now.filter((x) => !best.includes(x)), ins = best.filter((x) => !now.includes(x)), swaps = [];
    for (const same of [(a, b) => a.a === b.a, (a, b) => a.role === b.role, () => true]) {
      for (const y of ins.slice()) {
        const x = outs.find((o) => same(o, y));
        if (!x) continue;
        outs.splice(outs.indexOf(x), 1);
        ins.splice(ins.indexOf(y), 1);
        swaps.push({ from: x, to: y });
      }
    }
    for (const y of ins) swaps.push({ from: null, to: y });
    let team = now.slice();
    for (const s of swaps) {
      const next = team.filter((x) => x !== s.from).concat(s.to);
      if (s.from) {
        s.parts = { level: s.to.level - s.from.level, rar: s.to.rar - s.from.rar, attr: s.to.attr - s.from.attr, agent: s.to.agent - s.from.agent, comp: comp(next) - comp(team) };
      }
      s.gain = score(next) - score(team);
      team = next;
    }

    // quem ficou de fora: qual vaga chegaria mais perto de tomar e com que nível
    const base = score(best);
    const bench = [...info.values()].filter((x) => !best.includes(x)).map((x) => {
      const twin = best.find((y) => y.a === x.a);
      let near = null;
      for (const y of twin ? [twin] : best) {
        const loss = base - score(best.filter((z) => z !== y).concat(x));
        if (!near || loss < near.loss) near = { y, loss };
      }
      const need = x.lv + Math.max(0, Math.ceil(near.loss / T.lv));
      return Object.assign({}, x, { vs: near.y, loss: near.loss, need, sameLevel: T.lv * (near.y.lv - x.lv) - near.loss });
    }).sort((a, b) => a.loss - b.loss);
    const order = ['tank', 'dps', 'debuffer', 'buffer', 'healer'];
    return { now, best: best.slice().sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role)), swaps, gain: score(best) - score(now), bench };
  }

  // muda só quando algo que afeta os kits muda
  function gearSignature(save) {
    const s = isObj(save) ? save : {};
    return JSON.stringify([s.party,
      arr(s.heroes).map((h) => h && [h.id, h.a, h.r, h.lv, h.b, h.eq]),
      arr(s.items).map((i) => i && [i.id, i.s, i.r, i.nm, i.rf, i.st, i.md, i.idl, i.x, i.eq, i.pn])]);
  }

  // ---------- mercado ----------
  const SUFFIX = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];
  // "1.234", "950", "12,5K", "3,41Qa"
  function parseAmount(text) {
    const m = String(text === null || text === undefined ? '' : text).replace(/\s+/g, '').match(/^(\d{1,3}(?:\.\d{3})*|\d+)(,\d+)?([A-Za-z]{0,2})$/);
    if (!m) return null;
    const i = SUFFIX.indexOf(m[3]);
    if (i < 0) return null;
    const v = Number(m[1].replace(/\./g, '') + (m[2] ? m[2].replace(',', '.') : ''));
    return Number.isFinite(v) ? Math.round(v * Math.pow(1000, i)) : null;
  }

  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const ptNum = (s) => Number(String(s).replace(/\./g, '').replace(',', '.'));
  const IDOL_RE = D.idols.map((x) => {
    const [a, b] = x.d.split('{v}');
    return { k: x.k, re: new RegExp('^' + escRe(a) + '([\\d.,]+)%' + escRe(b) + '$') };
  });
  function parseLine(line) {
    if (/^Único\b/.test(line)) return {};
    const extra = line.startsWith('★');
    const t = extra ? line.slice(1).trim() : line;
    for (const e of IDOL_RE) {
      const m = t.match(e.re);
      if (m) return { g: 'md', k: e.k, v: ptNum(m[1]) / 100 };
    }
    const m = t.match(/^([+-])([\d.,]+)(%?)\s+(.+)$/);
    if (!m) return null;
    const [, sign, n, pct, name] = m;
    if (!pct && sign === '+') {
      const k = STATS.find((x) => STAT_NAME[x] === name);
      if (k) return { g: 'st', k, v: ptNum(n) };
    }
    const mod = D.mods.find((x) => x.name === name);
    if (mod && !!pct === mod.pct && (sign === '-') === !!mod.neg) return { g: 'md', k: mod.k, v: pct ? ptNum(n) / 100 : ptNum(n) };
    return null;
  }

  const SLOT_BY_NAME = Object.fromEntries(D.slots.map((x) => [x.name, x.s]));
  // data: o que o content.js tirou do card. Devolve null se não for um item à venda por ouro de outro jogador.
  function parseListing(data) {
    if (!isObj(data) || !data.id || data.kind !== 'item' || data.mine || data.cur !== 'gold') return null;
    const s = SLOT_BY_NAME[data.slotName];
    if (!s) return null;
    const title = String(data.title || '').trim();
    const rm = title.match(/^(.*?)\s*\+(\d+)$/);
    const base = rm ? rm[1] : title, rf = rm ? Number(rm[2]) : 0;
    const unknown = [];
    const key = KEY_OF[s + '|' + base];
    if (!key) unknown.push('nome: ' + base);
    const st = {}, md = {};
    const lines = arr(data.lines).map((x) => String(x).trim()).filter(Boolean);
    for (const line of lines) {
      const p = parseLine(line);
      if (!p) unknown.push(line);
      else if (p.g) { const o = p.g === 'st' ? st : md; o[p.k] = (o[p.k] || 0) + p.v; }
    }
    if (!lines.length) unknown.push('sem linhas');
    const price = parseAmount(data.price);
    if (price === null) unknown.push('preço: ' + data.price);
    const r = Number.isInteger(data.r) ? data.r : null;
    if (r === null || r < 0 || r >= R.length) unknown.push('raridade');
    const item = {
      id: 'mk:' + data.id, s, r: clampR(r), rf, nm: key || base, st, md,
      set: SET_OF[s + '|' + key] || null, pn: false, lk: false, eq: null,
    };
    return {
      id: String(data.id), s, r: item.r, rf, name: title, price, item,
      auction: !!data.auction, auctionText: data.auctionText || '', bidText: data.bidText || '',
      incomplete: unknown.length > 0, unknown,
    };
  }

  const PRICE_MAX = 1500, PRICE_TTL = 14 * VC.DAY;
  // prices: { id: [espaço, raridade, refinado(0/1), preço, primeira vez, última vez] }
  function observePrices(prices, listings, now) {
    const out = {};
    for (const [id, e] of Object.entries(isObj(prices) ? prices : {})) if (Array.isArray(e) && now - e[5] <= PRICE_TTL) out[id] = e;
    for (const l of arr(listings)) {
      if (!l || l.auction || !(l.price > 0) || l.incomplete) continue;
      out[l.id] = [l.s, l.r, l.rf > 0 ? 1 : 0, l.price, out[l.id] ? out[l.id][4] : now, now];
    }
    const ids = Object.keys(out);
    if (ids.length > PRICE_MAX) {
      ids.sort((a, b) => out[b][5] - out[a][5]);
      for (const id of ids.slice(PRICE_MAX)) delete out[id];
    }
    return out;
  }
  function priceVerdict(listing, prices) {
    if (listing.auction) return { label: 'leilão (preço ainda muda)', seen: 0, median: null };
    const rf = listing.rf > 0 ? 1 : 0;
    const vals = Object.entries(isObj(prices) ? prices : {})
      .filter(([id, e]) => id !== listing.id && e[0] === listing.s && e[1] === listing.r && e[2] === rf)
      .map(([, e]) => e[3]).sort((a, b) => a - b);
    if (vals.length < 5) return { label: 'poucos preços vistos', seen: vals.length, median: null };
    const mid = vals.length >> 1;
    const median = vals.length % 2 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;
    const label = listing.price <= 0.7 * median ? 'barato' : listing.price >= 1.4 * median ? 'caro' : 'na média';
    return { label, seen: vals.length, median };
  }

  function sortDeals(deals, sort) {
    return deals.slice().sort(sort === 'custo'
      ? (a, b) => b.gainPerGold - a.gainPerGold || b.gain - a.gain
      : (a, b) => b.gain - a.gain || a.price - b.price);
  }

  function marketDeals(save, listings, prices, now) {
    const m = model(save);
    const free = SLOTS.map((s) => [...m.items.values()].filter((it) => it.s === s && !m.owner.has(it.id)));
    const base = new Map(); // herói|espaço -> melhor que ele já consegue ter
    const bestOwned = (hero, s) => {
      const key = hero.id + '|' + s;
      let b = base.get(key);
      if (!b) {
        const g = gearList(hero.eq);
        b = { power: heroPower(hero, g), item: g[s], stored: false };
        for (const it of free[s]) {
          const t = g.slice();
          t[s] = it;
          const p = heroPower(hero, t);
          if (p > b.power + 1e-9) b = { power: p, item: it, stored: true };
        }
        base.set(key, b);
      }
      return b;
    };
    const out = [];
    for (const l of arr(listings)) {
      if (!l || l.incomplete) continue;
      const s = SLOTS.indexOf(l.s);
      let top = null;
      for (const hero of m.party) {
        if (!hero.def) continue;
        const b = bestOwned(hero, s), g = gearList(hero.eq);
        g[s] = l.item;
        const gain = heroPower(hero, g) - b.power;
        if (gain > b.power * 1e-6 && (!top || gain > top.gain)) top = { hero, gain, b };
      }
      if (!top) continue;
      const pct = (top.gain / top.b.power) * 100;
      const affordable = m.gold !== null && l.price <= m.gold;
      out.push({
        id: l.id, name: l.name, r: l.r, rarity: R[l.r].name, slot: l.s, slotName: SLOT_NAME[l.s],
        heroId: top.hero.id, hero: top.hero.name, gain: top.gain, pct,
        replaces: itemLabel(top.b.item), replacesStored: top.b.stored,
        price: l.price, affordable, missing: affordable || m.gold === null ? 0 : l.price - m.gold,
        gainPerGold: pct / Math.max(1, l.price), auction: l.auction, auctionText: l.auctionText, bidText: l.bidText,
        verdict: priceVerdict(l, prices),
      });
    }
    return sortDeals(out, 'ganho');
  }

  // ---------- farm ----------
  // uma volta na fase, sem bônus (mesma conta da calculadora de farm da wiki)
  function lap(s) {
    const phase = (s % 10) + 1, boss = phase === 10;
    const mobs = B.waves * (3.5 + Math.floor((phase - 1) / 3));
    return {
      s, mobs, boss,
      xp: B.xpBase * (1 + B.xpSlope * s) * (mobs + B.miniXP + (boss ? B.bossXP : 0)),
      gold: B.goldBase * (1 + B.goldSlope * s) * (mobs + B.miniGold + (boss ? B.bossGold : 0)),
    };
  }
  // XP menor em fases muito abaixo da máxima (regra do jogo)
  function frontMul(s, max) {
    const n = Math.max(0, (max || 0) - (s || 0));
    return n <= FRONT.FULL ? 1 : Math.max(FRONT.MIN, 1 - ((1 - FRONT.MIN) * (n - FRONT.FULL)) / (FRONT.FAR - FRONT.FULL));
  }
  function boostMult(bst, vipEnd, t) {
    const on = (k) => !!(bst && bst[k] > t);
    return {
      xp: 1 + (on('xp') ? BOOST_MUL.xp - 1 : 0) + (vipEnd > t ? VIP_XP - 1 : 0),
      gold: on('gold') ? BOOST_MUL.gold : 1,
    };
  }

  const MEASURE_MIN_MS = 5 * VC.MIN, POWER_DRIFT = 0.15, STAGES_KEEP = 200;
  const drifted = (a, b) => a > 0 && b > 0 && Math.abs(b - a) / a > POWER_DRIFT;

  // stages: {fase: {xp, xpDur, gold, goldDur, pw, last}}; prev/cur: registros de dois saves; d: VC.diffSample
  function measureStage(stages, prev, cur, d) {
    if (!prev || !cur || !d || !(d.dur > 0)) return stages;
    const s = cur.cur;
    if (!Number.isInteger(s) || s < 0 || prev.cur !== s || prev.farm !== 0 || cur.farm !== 0) return stages;
    const a = boostMult(prev.bst, prev.vipEnd, prev.savedAt), b = boostMult(cur.bst, cur.vipEnd, cur.savedAt);
    // boost que começou ou acabou no meio: não dá para normalizar
    const ended = (end) => end > prev.savedAt && end <= cur.savedAt;
    if (a.xp !== b.xp || a.gold !== b.gold || ended((prev.bst || {}).xp) || ended((prev.bst || {}).gold) || ended(prev.vipEnd)) return stages;
    const pa = prev.pm || { xp: 0, gold: 0 }, pb = cur.pm || { xp: 0, gold: 0 };
    if (Math.abs(pa.xp - pb.xp) > 1e-9 || Math.abs(pa.gold - pb.gold) > 1e-9) return stages;
    const dropped = (x, y) => num(x) !== null && num(y) !== null && y < x;
    if (dropped(prev.heroCount, cur.heroCount)) return stages; // vendeu ou usou um herói: XP e ouro distorcidos
    const out = Object.assign({}, stages);
    let e = out[s] ? Object.assign({}, out[s]) : null;
    if (e && drifted(e.pw, cur.power)) e = null;
    if (!e) e = { xp: 0, xpDur: 0, gold: 0, goldDur: 0, pw: cur.power || null, last: 0 };
    if (!e.pw) e.pw = cur.power || null;
    if (d.xpGain > 0) {
      e.xp += d.xpGain / (b.xp * (1 + pb.xp) * frontMul(s, cur.max));
      e.xpDur += d.dur;
    }
    if (d.net >= 0 && !dropped(prev.itemCount, cur.itemCount)) {
      e.gold += d.net / (b.gold * (1 + pb.gold));
      e.goldDur += d.dur;
    }
    e.last = cur.savedAt;
    out[s] = e;
    const keys = Object.keys(out);
    if (keys.length > STAGES_KEEP) for (const k of keys.sort((x, y) => out[y].last - out[x].last).slice(STAGES_KEEP)) delete out[k];
    return out;
  }

  // metric: 'xp' | 'gold'. Valor por hora com os bônus atuais.
  function rankStages(stages, metric, ctx) {
    const c = ctx || {};
    const mult = (metric === 'xp' ? (c.mult ? c.mult.xp : 1) * (1 + ((c.pm || {}).xp || 0)) : (c.mult ? c.mult.gold : 1) * (1 + ((c.pm || {}).gold || 0)));
    const rows = [];
    for (const [k, e] of Object.entries(isObj(stages) ? stages : {})) {
      const s = Number(k), dur = metric === 'xp' ? e.xpDur : e.goldDur;
      if (!(dur >= MEASURE_MIN_MS) || drifted(e.pw, c.power)) continue;
      const front = metric === 'xp' ? frontMul(s, c.max) : 1;
      rows.push({ s, dur, perHour: ((metric === 'xp' ? e.xp : e.gold) * VC.HOUR / dur) * mult * front });
    }
    return rows.sort((a, b) => b.perHour - a.perHour);
  }

  const perLap = (s, metric, max) => (metric === 'xp' ? lap(s).xp * frontMul(s, max) : lap(s).gold);
  // Fases não medidas que vale testar, comparadas com a fase base (a melhor medida, ou a atual).
  // Ouro: um chefe fácil pode render mais por hora por terminar mais rápido; então olha chefes numa faixa
  // larga de folga (seu poder / poder recomendado), além das fases da frente. XP: fica perto da frente.
  const GOLD_RATIO = [1.3, 3.5], GOLD_BOSSES = 4;
  function testCandidates(stages, metric, max, baseStage, power) {
    if (!Number.isInteger(max) || !Number.isInteger(baseStage)) return [];
    const field = metric === 'xp' ? 'xpDur' : 'goldDur';
    const measured = (s) => !!(stages && stages[s] && stages[s][field] >= MEASURE_MIN_MS);
    const world = Math.floor(max / 10) * 10;
    // chefes (rendem muito mais por volta) e fases comuns, alternados
    let wanted = [world + 9, world + 8, world - 1, world - 2, world - 11, world + 7, world - 12, world - 21, world - 22];
    let limit = 4;
    if (metric === 'gold' && power > 0) {
      const bosses = [];
      for (let s = 9; s <= max && s < D.refPow.length; s += 10) bosses.push(s);
      let band = bosses.filter((s) => power / D.refPow[s] >= GOLD_RATIO[0] && power / D.refPow[s] <= GOLD_RATIO[1]);
      if (!band.length && bosses.length && power / D.refPow[bosses[bosses.length - 1]] > GOLD_RATIO[1]) band = bosses.slice(-3);
      if (band.length > GOLD_BOSSES) band = Array.from({ length: GOLD_BOSSES }, (_, i) => band[Math.round((i * (band.length - 1)) / (GOLD_BOSSES - 1))]);
      const front = [bosses[bosses.length - 1], max % 10 === 9 ? max - 1 : max];
      wanted = band.concat(front.filter((s) => s !== undefined));
      limit = GOLD_BOSSES + 2;
    }
    const out = [];
    for (const s of wanted) {
      if (s < 0 || s > max || s === baseStage || measured(s) || out.some((x) => x.s === s)) continue;
      // quanto a volta pode demorar a mais (ou precisa ser mais rápida, se negativo)
      out.push({ s, extra: perLap(s, metric, max) / perLap(baseStage, metric, max) - 1 });
      if (out.length === limit) break;
    }
    return out;
  }

  // Chefe de mundo mais fácil que ainda dá Dourado/Vermelho ao repetir
  function worthyBoss(max, power) {
    if (!Number.isInteger(max) || !(power > 0)) return null;
    for (let s = 9; s <= max && s < D.refPow.length; s += 10) if (power <= 2 * D.refPow[s]) return s;
    return null;
  }

  function weakestSlot(save) {
    const m = model(save);
    if (!m.party.length) return null;
    const rows = SLOTS.map((s) => {
      const list = m.party.map((h) => h.eq[s] || null);
      return {
        slot: s, name: SLOT_NAME[s], empty: list.filter((x) => !x).length,
        rarity: list.reduce((a, x) => a + (x ? x.r : -1), 0) / list.length,
        refine: list.reduce((a, x) => a + (x ? x.rf : 0), 0) / list.length,
      };
    });
    rows.sort((a, b) => b.empty - a.empty || a.rarity - b.rarity || a.refine - b.refine);
    const top = rows[0];
    const i = D.dung.findIndex((x) => x[0] === top.slot);
    const lv = isObj(save) && isObj(save.dung) && isObj(save.dung.lv) ? num(save.dung.lv[top.slot]) : null;
    return Object.assign(top, { dungeon: i >= 0 ? D.dung[i][1] : null, cleared: lv, rarityName: top.rarity >= 0 ? R[Math.round(top.rarity)].name : 'vazio' });
  }

  function teamTips(save, now) {
    const m = model(save), s = isObj(save) ? save : {}, tips = [];
    const pm = partyBonus(m);
    if (pm.xpCount >= 2) tips.push('Dois ou mais heróis usam EXP da equipe: só o maior conta. Passe o outro para um acessório de ouro ou de combate.');
    for (const [k, label] of [['goldGain', 'ouro'], ['xpGain', 'EXP']]) {
      const free = [...m.items.values()].filter((it) => !m.owner.has(it.id) && it.md[k] > 0).sort((a, b) => b.md[k] - a.md[k])[0];
      if (!free) continue;
      if (k === 'xpGain' && Math.min(XP_IDOL_CAP, free.md[k]) <= pm.xp + 1e-9) continue;
      tips.push(`Acessório de ${label} parado no inventário: ${itemLabel(free)}, +${(free.md[k] * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%. Veja a aba Kits (Mais ${label === 'EXP' ? 'XP' : 'ouro'}).`);
    }
    const bst = isObj(s.bst) ? s.bst : {};
    for (const [k, label] of [['xp', 'XP'], ['gold', 'ouro']]) {
      tips.push(bst[k] > now ? `Boost de ${label} ligado (+25%).` : `Sem boost de ${label} agora (ele dá +25%).`);
    }
    tips.push(s.vipEnd > now ? 'VIP ativo (+25% de XP).' : 'Sem VIP (ele dá +25% de XP).');
    return tips;
  }

  // ---------- habilidades ----------
  // goal: 'adv' (avançar) ou 'farm'. Devolve as 2 atuais, as 2 recomendadas e as trocas [{i: habilidade, s: espaço}]
  function abilityPlan(save, heroId, goal) {
    const h = arr(save && save.heroes).find((x) => x && x.id === heroId);
    const B = globalThis.VC_BUILDS, score = h && B && B[goal] && B[goal][h.a], names = h && B && B.names[h.a];
    const cur = h ? arr(h.ab).filter((x) => Number.isInteger(x)) : [];
    if (!score || !names || cur.length !== 2) return null;
    let top = 0;
    score.forEach((v, k) => { if (v > score[top]) top = k; });
    const now = score[B.pairs.findIndex((p) => p.includes(cur[0]) && p.includes(cur[1]))];
    // diferença pequena nas simulações é empate: não vale mandar trocar
    const want = now !== undefined && score[top] - now < B.minGain ? cur.slice() : B.pairs[top];
    const free = [0, 1].filter((s) => !want.includes(cur[s]));
    const changes = want.filter((i) => !cur.includes(i)).map((i, k) => ({ i, s: free[k] }));
    return { cur, want, names, changes };
  }

  // ---------- modo guiado: passos para equipar um kit ----------
  // Estados do passo: '' pendente, 'done' confirmado pelo save, 'manual' marcado pelo jogador, 'skip' pulado.
  const PLAN_MS = 24 * 3600000;
  function makePlan(result, save, info) {
    const m = model(save);
    const heroes = result.heroes.filter((h) => info.heroId === undefined || h.id === info.heroId)
      .slice().sort((a, b) => b.gainPct - a.gainPct);
    const steps = [];
    for (const h of heroes) {
      for (const c of h.changes) {
        const it = c.toId === null ? null : m.items.get(c.toId);
        if (!it) continue; // esvaziar acontece sozinho quando o item vai para outro herói
        steps.push({ hero: h.id, heroName: h.name, slot: c.slot, slotName: c.slotName, item: c.toId, label: itemLabel(it), st: '', why: '' });
      }
      const ab = info.goal ? abilityPlan(save, h.id, info.goal) : null;
      if (ab) for (const c of ab.changes) steps.push({ hero: h.id, heroName: h.name, ab: c.i, as: c.s, slotName: 'Habilidade', label: ab.names[c.i][0], st: '', why: '' });
    }
    return {
      v: 1, key: info.key, t: info.t, party: m.party.map((h) => h.id), i: 0, steps, all: info.heroId === undefined,
      before: teamPower(save), after: info.heroId === undefined ? result.after : null,
    };
  }
  // null se o plano ainda vale; senão, o motivo
  function planProblem(plan, key, save, now) {
    if (!plan || plan.v !== 1 || !Array.isArray(plan.steps) || !plan.steps.length) return 'O plano salvo não é válido.';
    if (plan.key !== key) return 'A conta mudou.';
    if (now - plan.t > PLAN_MS) return 'O plano tem mais de 24 h.';
    const party = arr(save && save.party);
    if (party.length !== plan.party.length || plan.party.some((id) => !party.includes(id))) return 'A equipe mudou.';
    return null;
  }
  const rawEquipped = (save, heroId, slot) => {
    const h = arr(save.heroes).find((x) => x && x.id === heroId);
    return h && isObj(h.eq) ? h.eq[slot] : undefined;
  };
  const isAb = (step) => step.ab !== undefined;
  const stepSatisfied = (step, save) => {
    if (!isAb(step)) return rawEquipped(save, step.hero, step.slot) === step.item;
    const h = arr(save.heroes).find((x) => x && x.id === step.hero);
    return !!h && arr(h.ab).includes(step.ab);
  };
  // Por que o passo não dá mais para fazer (ou '' se dá)
  function stepProblem(step, save) {
    const items = arr(save.items), it = items.find((x) => x && x.id === step.item);
    if (!arr(save.heroes).some((x) => x && x.id === step.hero)) return step.heroName + ' não está mais na conta.';
    if (isAb(step)) return '';
    if (!it) return 'O item não está mais no inventário (vendido ou usado na fusão).';
    if (it.pn && it.eq !== step.hero) return 'O item foi fixado em outro herói.';
    const curId = rawEquipped(save, step.hero, step.slot), cur = curId ? items.find((x) => x && x.id === curId) : null;
    if (cur && cur.pn) return 'A peça que ' + step.heroName + ' usa agora foi fixada.';
    return '';
  }
  function nextPending(plan, from) {
    for (let k = from + 1; k < plan.steps.length; k++) if (plan.steps[k].st === '') return k;
    for (let k = 0; k <= from && k < plan.steps.length; k++) if (plan.steps[k].st === '') return k;
    return plan.steps.length;
  }
  // Compara o plano com o save. Devolve um plano novo e se algo mudou.
  function syncPlan(plan, save) {
    const p = Object.assign({}, plan, { steps: plan.steps.map((x) => Object.assign({}, x)) });
    const at = p.steps[p.i], wasPending = !!at && at.st === '';
    for (const step of p.steps) if ((step.st === '' || step.st === 'manual') && stepSatisfied(step, save)) step.st = 'done';
    if (wasPending && at.st !== '') p.i = nextPending(p, p.i);
    // o passo da vez tem de continuar possível
    while (p.i < p.steps.length && p.steps[p.i].st === '') {
      const why = stepProblem(p.steps[p.i], save);
      if (!why) break;
      p.steps[p.i].st = 'skip';
      p.steps[p.i].why = why;
      p.i = nextPending(p, p.i);
    }
    return { plan: p, changed: JSON.stringify(p) !== JSON.stringify(plan) };
  }
  // "Próximo" (ou o toque em Equipar no jogo) e "Voltar". at: quando foi marcado
  function planForward(plan, at) {
    const p = Object.assign({}, plan, { steps: plan.steps.map((x) => Object.assign({}, x)) });
    if (p.steps[p.i] && p.steps[p.i].st === '') Object.assign(p.steps[p.i], { st: 'manual', at: at || 0 });
    p.i = nextPending(p, p.i);
    return p;
  }
  // O jogador tocou em Equipar no jogo: marca o passo desse item, mesmo que não seja o da vez
  function planEquipped(plan, target, at) {
    const k = plan.steps.findIndex((x) => x.st === '' && x.hero === target.hero && (isAb(target) ? x.ab === target.ab : !isAb(x) && x.item === target.item));
    if (k < 0) return plan;
    if (k === plan.i) return planForward(plan, at);
    return Object.assign({}, plan, { steps: plan.steps.map((x, i) => (i === k ? Object.assign({}, x, { st: 'manual', at }) : x)) });
  }
  // Marcados que um save gravado depois (seenAt) mostra que não foram feitos
  const planMissing = (plan, seenAt) => plan.steps.filter((x) => x.st === 'manual' && seenAt > (x.at || 0) + 2000);
  function planRedo(plan, seenAt) {
    const miss = new Set(planMissing(plan, seenAt));
    const p = Object.assign({}, plan, { steps: plan.steps.map((x) => (miss.has(x) ? Object.assign({}, x, { st: '' }) : x)) });
    p.i = nextPending(p, -1);
    return p;
  }
  const planBack = (plan) => Object.assign({}, plan, { i: Math.max(0, Math.min(plan.i, plan.steps.length) - 1) });

  const VCG = {
    STATS, SLOTS, SLOT_NAME, XP_IDOL_CAP, SHOWN,
    normItem, itemName, itemLabel, setScaleOf, setsOf, setBonusOf, activeSets, gearSum, gearCore, powComp, powerOf, heroEval, heroPower,
    model, powerNow, teamPower, partyBonus, buildKits, buildKitsAsync, gearSignature,
    parseAmount, parseLine, parseListing, observePrices, priceVerdict, marketDeals, sortDeals,
    lap, frontMul, boostMult, measureStage, rankStages, testCandidates, worthyBoss, weakestSlot, teamTips,
    teamAdvice, strongestHero, inventoryAdvice, itemResult, abilityPlan, makePlan, planProblem, stepSatisfied, stepProblem, nextPending, syncPlan, planForward, planEquipped, planMissing, planRedo, planBack,
  };
  globalThis.VCG = VCG;
  if (typeof module !== 'undefined' && module.exports) module.exports = VCG;
})();
