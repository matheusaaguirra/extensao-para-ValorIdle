// Funções puras: sem DOM, sem chrome.*, sem rede.
(function () {
  'use strict';
  if (!globalThis.VC_DATA && typeof require === 'function') require('./data.js');
  const D = globalThis.VC_DATA;

  const MIN = 60000, HOUR = 3600000, DAY = 86400000;
  const GAP_MS = 5 * MIN;
  const MIN_COVERED_MS = 5 * MIN;
  const RAW_KEEP_MS = 48 * HOUR;
  const HOURLY_KEEP_MS = 60 * DAY;
  const SAMPLE_MS = 5 * MIN;
  const MAX_LEVEL = D.xp.length + 1; // limite da tabela, não do jogo
  const STALE_MS = 3 * MIN;
  const SAVE_KEY = /^valor-idle-save-v1(:[^:]+)?$/;
  const CHEST_KEYS = ['branco', 'azul', 'dourado', 'vermelho'];

  const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const n0 = (v) => num(v) || 0;
  const arr = (v) => (Array.isArray(v) ? v : []);

  // entries: [[chave, textoJSON], ...]
  function pickSave(entries) {
    let best = null;
    for (const [key, raw] of arr(entries)) {
      if (!SAVE_KEY.test(key)) continue;
      let save;
      try { save = JSON.parse(raw); } catch (e) { continue; }
      if (!isObj(save) || !Array.isArray(save.heroes)) continue;
      if (!best || n0(save.savedAt) > n0(best.save.savedAt)) best = { key, save };
    }
    return best;
  }

  // Texto pt-BR: "104K", "1,2M", "980", "1.234"
  function parsePower(text) {
    if (typeof text !== 'string') return null;
    const m = text.replace(/\s+/g, '').match(/^(\d[\d.,]*)([KMBT])?$/i);
    if (!m) return null;
    let s = m[1];
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const v = Number(s);
    if (!Number.isFinite(v)) return null;
    const mult = m[2] ? { K: 1e3, M: 1e6, B: 1e9, T: 1e12 }[m[2].toUpperCase()] : 1;
    return Math.round(v * mult);
  }

  function stageInfo(s) {
    if (!Number.isInteger(s) || s < 0) return null;
    const diff = Math.floor(s / 200);
    const world = Math.floor((s % 200) / 10) + 1;
    const phase = (s % 10) + 1;
    return {
      index: s, diff, world, phase, boss: phase === 10,
      diffName: D.diffs[diff] || `Dificuldade ${diff + 1}`,
      worldName: D.worlds[world - 1] || `Mundo ${world}`,
    };
  }
  function stageLabel(s) {
    const i = stageInfo(s);
    if (!i) return '—';
    return `${i.diffName} ${i.world}-${i.phase} · ${i.worldName}${i.boss ? ' (chefe)' : ''}`;
  }

  const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });
  const dayKeyBR = (ms) => dayFmt.format(new Date(ms));

  function heroName(h) {
    return (h && D.agents[h.a]) || `Herói #${h && h.a !== null && h.a !== undefined ? h.a : '?'}`;
  }

  function snapshot(save, power, now) {
    const s = isObj(save) ? save : {};
    const prog = isObj(s.prog) ? s.prog : {};
    const heroes = arr(s.heroes).filter((h) => isObj(h) && h.id !== undefined && h.id !== null).map((h) => ({
      id: h.id, a: num(h.a), r: num(h.r), lv: num(h.lv), xp: num(h.xp), txp: num(h.txp),
    }));
    const obj = (v) => (isObj(v) ? v : {});
    const chests = obj(s.chests), cd = obj(s.cd), bst = obj(s.bst);
    const savedAt = n0(s.savedAt);
    return {
      savedAt,
      stale: now - savedAt > STALE_MS,
      gold: num(s.gold), dia: num(s.dia), frag: num(s.frag),
      power: num(power),
      max: num(prog.max), cur: num(prog.cur),
      auto: typeof prog.auto === 'boolean' ? prog.auto : null,
      farm: num(prog.farm) !== null ? prog.farm : (typeof prog.farm === 'boolean' ? Number(prog.farm) : null),
      play: num(s.play),
      // médias que o próprio jogo grava, por segundo e só das batalhas (sem vendas nem baús)
      goldRate: isObj(s.stats) ? num(s.stats.goldRate) : null,
      heroes,
      party: arr(s.party).filter((id) => id !== null && id !== undefined),
      itemCount: Array.isArray(s.items) ? s.items.length : null,
      invCap: num(s.invCap),
      heroCount: Array.isArray(s.heroes) ? s.heroes.length : null,
      heroCap: num(s.heroCap),
      chests: Object.fromEntries(CHEST_KEYS.map((k) => [k, num(chests[k])])),
      dchests: Array.isArray(s.dchests) ? s.dchests.length : null,
      cd: Object.fromEntries(CHEST_KEYS.map((k) => [k, num(cd[k])])),
      dung: isObj(s.dung) ? { day: s.dung.day, n: s.dung.n } : null,
      bst: { xp: num(bst.xp), frag: num(bst.frag), gold: num(bst.gold) },
      vipEnd: num(s.vipEnd),
    };
  }

  // Ganhos entre dois saves consecutivos (prev/cur têm .key, .savedAt, .gold, .party, .heroes)
  function diffSample(prev, cur) {
    const zero = { xpGain: 0, goldGain: 0, net: 0, dur: 0 };
    if (!prev || !cur || prev.key !== cur.key) return zero;
    const dt = n0(cur.savedAt) - n0(prev.savedAt);
    if (!prev.savedAt || dt <= 0 || dt > GAP_MS) return zero;
    const before = new Map(arr(prev.heroes).map((h) => [h.id, h.txp]));
    const party = new Set(arr(cur.party)), after = new Set(arr(cur.heroes).map((h) => h.id));
    const gains = [];
    for (const h of arr(cur.heroes)) {
      if (!party.has(h.id)) continue;
      const a = num(before.get(h.id)), b = num(h.txp);
      if (a !== null && b !== null) gains.push(Math.max(0, b - a));
    }
    // Sumiu um herói: pode ter virado comida, e quem recebeu a XP não conta como farm. Na batalha todos ganham igual, então vale o menor.
    const eaten = [...before.keys()].some((id) => !after.has(id));
    const xpGain = !gains.length ? 0 : !eaten ? Math.max(...gains) : gains.length > 1 ? Math.min(...gains) : 0;
    const both = num(prev.gold) !== null && num(cur.gold) !== null;
    const net = both ? cur.gold - prev.gold : 0;
    return { xpGain, goldGain: Math.max(0, net), net, dur: dt };
  }

  // Cada registro carrega os ganhos e o tempo coberto (dur) desde o registro anterior.
  function rates(samples, windowMs, now) {
    const list = arr(samples);
    const end = num(now) !== null ? now : (list.length ? list[list.length - 1].t : 0);
    let xp = 0, gold = 0, net = 0, coveredMs = 0;
    for (const s of list) {
      if (s.t <= end - windowMs || !(s.dur > 0)) continue;
      xp += n0(s.xpGain); gold += n0(s.goldGain); net += n0(s.net); coveredMs += s.dur;
    }
    const per = (v) => (coveredMs > 0 ? (v * HOUR) / coveredMs : null);
    return {
      xp, gold, net, coveredMs, ready: coveredMs >= MIN_COVERED_MS,
      xpPerHour: per(xp), goldPerHour: per(gold), netGoldPerHour: per(net),
    };
  }

  // Divide o período em faixas para o gráfico. metric: 'xp' | 'gold' | 'power'
  function series(records, rangeMs, now, metric, bins) {
    const count = bins || 72;
    const width = rangeMs / count, start = now - rangeMs;
    const acc = Array.from({ length: count }, () => ({ gain: 0, dur: 0, last: null }));
    for (const r of arr(records)) {
      if (r.t <= start || r.t > now) continue;
      const b = acc[Math.min(count - 1, Math.floor((r.t - start) / width))];
      if (metric === 'power') { if (num(r.power) !== null) b.last = r.power; }
      else if (r.dur > 0) { b.gain += n0(metric === 'xp' ? r.xpGain : r.goldGain); b.dur += r.dur; }
    }
    return acc.map((b, i) => ({
      t: start + (i + 0.5) * width,
      v: metric === 'power' ? b.last : (b.dur > 0 ? (b.gain * HOUR) / b.dur : null),
    }));
  }

  function needXp(lv, r) {
    const base = D.xp[lv - 1], rar = D.rarxp[r];
    return base === undefined || !rar ? null : Math.ceil(base * rar[1]);
  }
  // XP que falta até o nível alvo; null se não der para calcular.
  function xpToLevel(hero, target) {
    if (!hero || !Number.isInteger(hero.lv) || hero.lv < 1 || !Number.isInteger(target)) return null;
    if (target > MAX_LEVEL || !D.rarxp[hero.r]) return null;
    if (target <= hero.lv) return 0;
    let total = 0;
    for (let l = hero.lv; l < target; l++) {
      const n = needXp(l, hero.r);
      if (n === null) return null;
      total += n;
    }
    return Math.max(0, total - n0(hero.xp));
  }

  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  function goalStatus(goal, snap, rt) {
    const out = { title: 'Meta', progress: 0, done: false, known: false, etaMs: null, note: '' };
    if (!goal || !snap) return out;
    const target = num(goal.target);
    if (target === null) return out;
    const collecting = !rt || !rt.ready;
    if (goal.type === 'hero') {
      const h = arr(snap.heroes).find((x) => x.id === goal.heroId);
      out.title = `${h ? heroName(h) : (goal.name || 'Herói')} até o nível ${target}`;
      if (!h || h.lv === null) { out.note = 'herói não encontrado'; return out; }
      out.known = true;
      if (h.lv >= target) { out.done = true; out.progress = 1; return out; }
      const rem = xpToLevel(h, target);
      out.progress = clamp01(rem !== null && h.txp !== null ? h.txp / (h.txp + rem || 1) : h.lv / target);
      out.detail = `nível ${h.lv} de ${target}`;
      if (rem === null) out.note = 'não dá para calcular a XP desta meta';
      else if (!snap.party.includes(h.id)) out.note = 'coloque o herói na equipe';
      else if (collecting) out.note = 'coletando dados…';
      else if (!(rt.xpPerHour > 0)) out.note = 'sem XP ganha recentemente';
      else out.etaMs = (rem / rt.xpPerHour) * HOUR;
    } else if (goal.type === 'gold') {
      out.title = `Juntar ${fmtNum(target)} de ouro`;
      if (snap.gold === null) { out.note = 'ouro indisponível'; return out; }
      out.known = true;
      out.progress = clamp01(snap.gold / (target || 1));
      out.done = snap.gold >= target;
      out.detail = `${fmtNum(snap.gold)} de ${fmtNum(target)}`;
      if (out.done) return out;
      if (collecting) out.note = 'coletando dados…';
      else if (!(rt.netGoldPerHour > 0)) out.note = 'seu ouro não está subindo';
      else out.etaMs = ((target - snap.gold) / rt.netGoldPerHour) * HOUR;
    } else if (goal.type === 'power') {
      out.title = `Chegar a ${fmtNum(target)} de poder`;
      if (snap.power === null) { out.note = 'poder indisponível na tela agora'; return out; }
      out.known = true;
      out.progress = clamp01(snap.power / (target || 1));
      out.done = snap.power >= target;
      out.detail = `${fmtNum(snap.power)} de ${fmtNum(target)}`;
    } else if (goal.type === 'stage') {
      const i = stageInfo(target);
      out.title = i ? `Alcançar ${i.diffName} ${i.world}-${i.phase}` : 'Alcançar fase';
      if (snap.max === null) { out.note = 'fase indisponível'; return out; }
      out.known = true;
      out.progress = clamp01((snap.max + 1) / (target + 1));
      out.done = snap.max >= target;
      const m = stageInfo(snap.max);
      out.detail = m ? `máximo: ${m.diffName} ${m.world}-${m.phase}` : '';
    }
    return out;
  }

  function chestTimers(snap, now) {
    const elapsed = Math.min(60, Math.max(0, (now - n0(snap.savedAt)) / 1000));
    const out = {};
    for (const k of CHEST_KEYS) {
      const at = snap.cd ? num(snap.cd[k]) : null;
      const remaining = at === null || num(snap.play) === null ? null : Math.max(0, at - snap.play - elapsed);
      out[k] = { remaining, ready: remaining === 0, count: snap.chests ? snap.chests[k] : null };
    }
    return out;
  }

  function dungeonsLeft(dung, now) {
    if (!isObj(dung)) return null;
    const used = dung.day === dayKeyBR(now) ? (num(dung.n) || 1) : 0;
    return Math.max(0, 2 - used);
  }

  // Repetindo um chefe de mundo: já está tentando os baús Dourado e Vermelho
  const farmingBoss = (snap) => snap.cur !== null && snap.cur % 10 === 9 && snap.auto === false;

  function bossTooEasy(snap) {
    if (snap.cur === null || snap.auto === null) return null;
    if (!farmingBoss(snap)) return false;
    const rec = D.rec[Math.floor(snap.cur / 10)];
    if (snap.power === null || rec === undefined) return null;
    return snap.power > 2 * rec;
  }

  const ALERT_TYPES = {
    dourado: 'Baú Dourado liberado',
    vermelho: 'Baú Vermelho liberado',
    boost: 'Boost acabando (5 min)',
    vip: 'VIP acabando (24 h)',
    lost: 'Equipe perdeu (voltou a treinar)',
    bag: 'Mochila ou coleção de heróis em 90%',
    boss: 'Chefe fácil demais (sem Dourado/Vermelho)',
    goal: 'Meta alcançada',
    deal: 'Item melhor no mercado',
  };
  const BOOSTS = { xp: 'XP', frag: 'fragmentos', gold: 'ouro' };

  function conditions(snap, settings, now) {
    const list = [];
    const add = (key, type, value, message) => list.push({ key, type, value, message });
    const timers = chestTimers(snap, now);
    for (const k of ['dourado', 'vermelho']) {
      const r = timers[k].remaining;
      // folga para a extrapolação não repetir o aviso
      add(k, k, r === null ? null : r === 0 ? true : r > 45 ? false : null,
        'A recarga acabou. Repita um chefe de mundo à sua altura para tentar ganhar.');
    }
    for (const k of Object.keys(BOOSTS)) {
      const end = snap.bst[k];
      add(`boost_${k}`, 'boost', end !== null && end - now > 0 && end - now <= 5 * MIN, `O boost de ${BOOSTS[k]} acaba em menos de 5 minutos.`);
    }
    add('vip', 'vip', snap.vipEnd !== null && snap.vipEnd - now > 0 && snap.vipEnd - now <= DAY, 'Seu VIP acaba em menos de 24 horas.');
    add('lost', 'lost', snap.farm === null ? null : snap.farm > 0, 'A equipe perdeu e está treinando na fase anterior.');
    const full = (a, b) => (a === null || !(b > 0) ? null : a / b >= 0.9);
    add('bag_items', 'bag', full(snap.itemCount, snap.invCap), `Mochila quase cheia (${snap.itemCount}/${snap.invCap}). Cheia, o jogo vende os itens novos sozinho.`);
    add('bag_heroes', 'bag', full(snap.heroCount, snap.heroCap), `Vagas de heróis quase cheias (${snap.heroCount}/${snap.heroCap}). Cheias, o jogo vende os heróis novos sozinho.`);
    add('boss', 'boss', bossTooEasy(snap), 'Este chefe está fácil demais: repetir não dá mais baú Dourado/Vermelho.');
    for (const g of arr(settings && settings.goals)) {
      const st = goalStatus(g, snap, null);
      add(`goal_${g.id}`, 'goal', st.known ? st.done : null, `Meta alcançada: ${st.title}`);
    }
    return list;
  }

  // settings: { alerts: {tipo: bool}, goals: [] }
  function evaluateAlerts(prevState, snap, settings, now) {
    const first = !isObj(prevState) || !isObj(prevState.on);
    const prevOn = first ? {} : prevState.on;
    const state = { on: {}, lastLost: first ? 0 : n0(prevState.lastLost) };
    const alerts = [];
    const enabled = (type) => !(settings && settings.alerts && settings.alerts[type] === false);
    for (const c of conditions(snap, settings, now)) {
      const before = prevOn[c.key];
      const value = c.value === null ? (before === undefined ? false : before) : c.value;
      // "desconhecido" na primeira observação não vira base para aviso
      if (c.value === null && before === undefined && c.type !== 'dourado' && c.type !== 'vermelho') continue;
      state.on[c.key] = value;
      if (first || before !== false || value !== true) continue;
      if (c.type === 'lost') {
        if (now - state.lastLost < HOUR) continue;
        state.lastLost = now;
      }
      // quem já repete um chefe ganha o baú sozinho: avisar a cada recarga só atrapalha
      if ((c.type === 'dourado' || c.type === 'vermelho') && farmingBoss(snap)) continue;
      if (enabled(c.type)) alerts.push({ key: c.key, type: c.type, title: ALERT_TYPES[c.type], message: c.message });
    }
    return { alerts, state };
  }

  function compactHistory(samples, hourly, now) {
    const keep = [];
    const hours = new Map(arr(hourly).map((h) => [Math.floor(h.t / HOUR), Object.assign({}, h)]));
    for (const s of arr(samples)) {
      if (s.t >= now - RAW_KEEP_MS) { keep.push(s); continue; }
      const id = Math.floor(s.t / HOUR);
      const h = hours.get(id);
      if (!h) { hours.set(id, Object.assign({}, s)); continue; }
      const sum = {};
      for (const k of ['xpGain', 'goldGain', 'net', 'dur']) sum[k] = n0(h[k]) + n0(s[k]);
      const last = s.t >= h.t ? s : h, other = last === s ? h : s;
      const merged = Object.assign({}, last, sum);
      if (num(merged.power) === null) merged.power = other.power;
      hours.set(id, merged);
    }
    const out = [...hours.values()].filter((h) => h.t >= now - HOURLY_KEEP_MS).sort((a, b) => a.t - b.t);
    return { samples: keep, hourly: out };
  }

  function fmtNum(v) {
    if (num(v) === null) return '—';
    const a = Math.abs(v);
    for (const [lim, suf] of [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']]) {
      if (a >= lim) {
        const x = v / lim;
        const digits = Math.abs(x) >= 100 ? 0 : Math.abs(x) >= 10 ? 1 : 2;
        return x.toLocaleString('pt-BR', { maximumFractionDigits: digits }) + suf;
      }
    }
    return Math.round(v).toLocaleString('pt-BR');
  }
  function fmtDur(ms) {
    if (num(ms) === null || ms < 0) return '—';
    const s = Math.ceil(ms / 1000);
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
    if (d) return `${d} d ${h} h`;
    if (h) return `${h} h ${String(m).padStart(2, '0')} min`;
    if (m) return `${m} min ${String(s % 60).padStart(2, '0')} s`;
    return `${s % 60} s`;
  }
  const timeFmt = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const fmtTime = (ms) => timeFmt.format(new Date(ms));

  function toCSV(records) {
    const cols = ['t', 'dur', 'gold', 'dia', 'frag', 'power', 'max', 'cur', 'play', 'xpGain', 'goldGain', 'net'];
    const lines = [['data_hora_utc', 'tempo_coberto_ms', 'ouro', 'diamantes', 'fragmentos', 'poder', 'fase_max', 'fase_atual', 'tempo_jogado_s', 'xp_ganha', 'ouro_ganho', 'ouro_liquido'].join(';')];
    for (const r of arr(records)) {
      lines.push(cols.map((c) => (c === 't' ? new Date(r.t).toISOString() : num(r[c]) === null ? '' : Math.round(r[c]))).join(';'));
    }
    return lines.join('\r\n');
  }

  const VC = {
    MIN, HOUR, DAY, GAP_MS, STALE_MS, SAMPLE_MS, MAX_LEVEL, SAVE_KEY, CHEST_KEYS, ALERT_TYPES,
    pickSave, parsePower, stageInfo, stageLabel, dayKeyBR, heroName, snapshot, diffSample, rates, series,
    needXp, xpToLevel, goalStatus, chestTimers, dungeonsLeft, bossTooEasy, evaluateAlerts, compactHistory,
    fmtNum, fmtDur, fmtTime, toCSV,
  };
  globalThis.VC = VC;
  if (typeof module !== 'undefined' && module.exports) module.exports = VC;
})();
