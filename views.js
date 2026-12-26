// As telas da janela. Só montam o nosso painel a partir dos dados lidos; o único efeito na página do jogo
// (contorno e rolagem) acontece em "Ir para o anúncio", depois do clique.
(function () {
  'use strict';
  const VC = globalThis.VC, D = globalThis.VC_DATA, VCG = globalThis.VCG;
  const { h, s, fill, btn, note, panel, stat, row } = globalThis.VCDom;

  const MANUAL = [['torre', 'Torre do Infinito'], ['travessia', 'Travessia'], ['pvp', 'PvP'], ['guild', 'Guild'], ['passe', 'Missões do Passe'], ['mercado', 'Mercado']];
  const CHEST_NAME = { branco: 'Branco', azul: 'Azul', dourado: 'Dourado', vermelho: 'Vermelho' };
  const ALERT_HELP = {
    dourado: 'Quando a recarga do Baú Dourado termina e ele pode voltar a cair.',
    vermelho: 'Quando a recarga do Baú Vermelho termina e ele pode voltar a cair.',
    boost: 'Faltando 5 minutos para um boost de XP, ouro ou fragmentos acabar.',
    vip: 'Faltando 24 horas para o seu VIP acabar.',
    lost: 'Quando a equipe perde uma fase e volta a treinar na anterior.',
    bag: 'Quando a mochila de itens ou a coleção de heróis passa de 90% do limite.',
    boss: 'Quando você repete um chefe tão fácil que ele não dá mais Baú Dourado nem Vermelho.',
    goal: 'Quando uma meta que você criou é alcançada.',
    deal: 'Quando aparece no Mercado aberto um item que melhora a equipe em 5% ou mais e você pode pagar (no máximo um a cada 2 minutos).',
  };
  const TEST_MIN = 5;

  const goldText = (v) => VC.fmtNum(v) + ' de ouro';
  const pct = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
  const stageShort = (i) => { const x = VC.stageInfo(i); return x ? `${x.diffName} ${x.world}-${x.phase}` : '—'; };
  const worldName = (i) => { const x = VC.stageInfo(i); return x ? x.worldName : ''; };
  const isBoss = (i) => i % 10 === 9;
  const bossTag = (i) => (isBoss(i) ? h('span', { class: 'tag', text: 'CHEFE' }) : null);
  const minutes = (ms) => Math.floor(ms / VC.MIN);
  const clock = (sec) => (sec === null ? '—' : sec <= 0 ? 'liberado' : VC.fmtDur(sec * 1000));

  globalThis.VCViews = function (S) {
    const teamPowerNow = () => (S.snap.power !== null ? S.snap.power : VCG.teamPower(S.raw));
    const hourRates = () => VC.rates(S.recent(), VC.HOUR, Date.now());
    const rate = (rt, v) => (rt.ready ? VC.fmtNum(v) : '…');
    const go = (tab, patch) => () => { if (patch) Object.assign(S.ui, patch); S.selectTab(tab); };
    const ctx = () => ({ max: S.snap.max, power: teamPowerNow(), pm: VCG.partyBonus(S.raw), mult: VCG.boostMult(S.snap.bst, S.snap.vipEnd, Date.now()) });
    const gear = (hero) => VCG.SLOTS.map((k) => hero.eq[k] || null);

    // ---------- Início ----------
    function advice(k) {
      const snap = S.snap, now = Date.now(), list = [];
      const add = (text, label, action) => list.push({ text, label, action });
      if (snap.farm > 0) add('A equipe perdeu e está treinando na fase anterior. Fortaleça o time ou farme uma fase mais fácil.', 'Ver onde farmar', go('farm'));
      if (k && k.before > 0 && k.after >= k.before * 1.01) {
        add(`Seus itens livres dão +${pct((k.after / k.before - 1) * 100)} de poder.`, 'Ver kits', go('kits', { kitMode: 'power', useOthers: false }));
      }
      const deals = S.market.open ? S.market.deals.filter((d) => d.affordable) : [];
      if (deals.length) add(`${deals.length === 1 ? '1 oferta no Mercado melhora' : `${deals.length} ofertas no Mercado melhoram`} o time e ${deals.length === 1 ? 'cabe' : 'cabem'} no seu ouro.`, 'Ver ofertas', go('mercado'));
      if (VC.bossTooEasy(snap)) add('Este chefe ficou fácil demais: repetir aqui não dá mais Baú Dourado nem Vermelho.', 'Ver outro chefe', go('farm', { farmObj: 'bau' }));
      const t = VC.chestTimers(snap, now);
      const ready = ['dourado', 'vermelho'].filter((c) => t[c].ready);
      if (ready.length && !(snap.cur !== null && isBoss(snap.cur) && snap.auto === false)) {
        add(`Baú ${ready.map((c) => CHEST_NAME[c]).join(' e ')} liberado: repita um chefe para tentar.`, 'Ver chefe', go('farm', { farmObj: 'bau' }));
      }
      const stages = S.acc.stages || {};
      const ranked = VCG.rankStages(stages, 'gold', ctx());
      const cur = ranked.find((r) => r.s === snap.cur);
      if (cur && ranked[0].s !== snap.cur && ranked[0].perHour > cur.perHour * 1.05) {
        add(`${stageShort(ranked[0].s)} rende mais ouro que a fase atual: ${VC.fmtNum(ranked[0].perHour)}/h contra ${VC.fmtNum(cur.perHour)}/h (medido).`, 'Ver farm', go('farm', { farmObj: 'gold' }));
      }
      const left = VC.dungeonsLeft(snap.dung, now), weak = VCG.weakestSlot(S.raw);
      if (left > 0 && weak && weak.dungeon) add(`${left === 1 ? 'Falta 1 entrada' : `Faltam ${left} entradas`} de masmorra hoje: faça ${weak.dungeon} (${weak.name} é a peça mais fraca).`, 'Ver peças', go('farm', { farmObj: 'peca' }));
      if (snap.invCap > 0 && snap.itemCount / snap.invCap >= 0.9) add(`Mochila quase cheia: ${snap.itemCount}/${snap.invCap}. Equipe o que presta e libere espaço.`, 'Ver kits', go('kits'));
      if (snap.heroCap > 0 && snap.heroCount / snap.heroCap >= 0.9) add(`Coleção de heróis quase cheia: ${snap.heroCount}/${snap.heroCap}. Libere espaço no jogo.`, null, null);
      return list.slice(0, 4);
    }

    // ouro das batalhas por hora, pela média que o jogo grava; null se o save ainda não tem
    const farmGold = () => (S.snap.goldRate > 0 ? S.snap.goldRate * 3600 : null);

    function inicio(el) {
      const adv = h('div', {}), stats = h('div', {}), team = h('div', {}), extra = h('div', {}), today = h('div', {});
      el.append(adv, stats, team, extra, today);
      let live = [];
      return {
        update() {
          const snap = S.snap, now = Date.now(), k = S.kits('power', false), rt = hourRates();
          const list = advice(k);
          fill(adv, JSON.stringify([list.map((a) => a.text), !!k]), () => h('section', { class: 'advice' }, h('h3', { text: 'Faça agora' }),
            list.length ? h('ol', {}, list.map((a, i) => h('li', {}, h('span', { text: a.text }), a.label ? btn(a.label, a.action, { class: 'btn primary', 'data-id': 'adv' + i }) : null)))
              : h('p', { text: k ? 'Tudo em dia.' : 'Conferindo seus itens…' })));
          const chests = VC.CHEST_KEYS.map((c) => snap.chests[c] || 0);
          const power = teamPowerNow();
          fill(stats, JSON.stringify([power, snap.gold, rt.ready, rt.xpPerHour, rt.goldPerHour, snap.goldRate, chests, snap.cur, snap.max]), () => h('div', { class: 'grid stats' },
            stat('Poder da equipe', VC.fmtNum(power), `soma dos ${snap.party.length} heróis`),
            stat('Ouro', VC.fmtNum(snap.gold), 'na sua conta agora'),
            stat('XP por hora', rate(rt, rt.xpPerHour), rt.ready ? 'por herói da equipe, na última hora' : 'coletando dados (precisa de 5 min)'),
            stat('Ouro farmado por hora', farmGold() === null ? '—' : VC.fmtNum(farmGold()),
              (farmGold() === null ? 'o jogo ainda não mediu; deixe batalhando 1 minuto' : 'só das batalhas, sem vendas') + (rt.ready ? ` · com vendas e baús: ${rate(rt, rt.goldPerHour)}` : ''), 'good'),
            stat('Baús guardados', String(chests.reduce((a, b) => a + b, 0)), VC.CHEST_KEYS.map((c, i) => `${chests[i]} ${c}`).join(' · ')),
            stat('Fase atual', stageShort(snap.cur), `máxima: ${stageShort(snap.max)}`)));
          const m = VCG.model(S.raw);
          fill(team, S.gearSig, () => [h('h3', { text: 'Seu time' }), h('div', { class: 'grid' }, m.party.map((hero) => {
            const items = gear(hero), empty = VCG.SLOTS.filter((x) => !hero.eq[x]).map((x) => VCG.SLOT_NAME[x]);
            const sets = VCG.activeSets(items);
            return h('section', { class: 'stat' },
              h('span', { class: 'lbl', text: `${D.rarxp[hero.ri] ? D.rarxp[hero.ri][0] : ''} · nível ${hero.lv}` }),
              h('h4', { text: hero.name }),
              h('b', { class: 'big', text: hero.def ? VC.fmtNum(VCG.heroPower(hero, items)) : '—' }),
              h('p', { class: 'note', text: sets.length ? 'Conjuntos: ' + sets.join(', ') : 'Sem conjunto ativo' }),
              h('p', { class: 'note' + (empty.length ? ' warn' : ''), text: empty.length ? 'Vazio: ' + empty.join(', ') : 'Todas as peças equipadas' }));
          }))]);
          const boosts = [['xp', 'Boost de XP'], ['frag', 'Boost de fragmentos'], ['gold', 'Boost de ouro']].map(([key, n]) => [n, snap.bst[key]]).concat([['VIP', snap.vipEnd]])
            .filter(([, end]) => end > now);
          fill(extra, JSON.stringify([boosts, VC.CHEST_KEYS.map((c) => [VC.chestTimers(snap, now)[c].ready, snap.chests[c]])]), () => {
            live = [];
            const timer = (label, read) => {
              const r = row(label, read(), '');
              const b = r.querySelector('b');
              live.push(() => { const v = read(); b.textContent = v; b.className = v === 'liberado' ? 'good' : ''; });
              b.className = read() === 'liberado' ? 'good' : '';
              return r;
            };
            return h('div', { class: 'grid wide' },
              panel('Recarga dos baús', VC.CHEST_KEYS.map((c) => timer(CHEST_NAME[c], () => clock(VC.chestTimers(S.snap, Date.now())[c].remaining)))),
              panel('Boosts e VIP', boosts.length ? boosts.map(([n, end]) => timer(n, () => (end > Date.now() ? VC.fmtDur(end - Date.now()) : 'acabou')))
                : note('Nenhum boost ou VIP ativo agora.')));
          });
          const day = VC.dayKeyBR(now);
          const checks = S.acc.manual && S.acc.manual.day === day ? S.acc.manual.checks : {};
          const left = VC.dungeonsLeft(snap.dung, now);
          fill(today, JSON.stringify([day, checks, left]), () => panel('Hoje',
            note('As masmorras são lidas do save; o resto o jogo não grava, então marque você mesmo (zera à meia-noite de Brasília).'),
            row('Masmorras (automático)', left === null ? 'sem dados' : `${2 - left} de 2 feitas`, left === 0 ? 'good' : 'warn'),
            h('div', { class: 'grid' }, MANUAL.map(([id, name]) => h('label', { class: 'check' },
              h('input', {
                type: 'checkbox', 'data-id': id, checked: !!checks[id],
                onchange: (e) => {
                  const on = e.target.checked;
                  S.mutate((a) => {
                    const t = VC.dayKeyBR(Date.now());
                    if (a.manual.day !== t) a.manual = { day: t, checks: {} };
                    a.manual.checks[id] = on;
                  }).catch(S.guard);
                },
              }), name)))));
        },
        tick() { for (const f of live) f(); },
      };
    }

    // ---------- Kits ----------
    const MODES = [['power', 'Avançar de fase', 'itens com mais poder e habilidades para vencer fases difíceis'], ['gold', 'Farmar ouro', 'itens com bônus de ouro e habilidades para limpar rápido'], ['xp', 'Farmar XP', 'itens com bônus de EXP e habilidades para limpar rápido']];
    function kits(el) {
      const top = h('div', {}), list = h('div', { class: 'stack' });
      el.append(top, list);
      top.append(h('div', { class: 'choices', role: 'group', 'aria-label': 'Objetivo do kit' }, MODES.map(([v, t, d]) =>
        h('button', { class: 'btn', type: 'button', 'data-id': 'mode-' + v, 'aria-pressed': String(v === S.ui.kitMode), onclick: (e) => {
          for (const b of e.currentTarget.parentNode.children) b.setAttribute('aria-pressed', String(b === e.currentTarget));
          S.setUi('kitMode', v);
        } }, h('b', { text: t }), h('small', { text: d })))),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!S.ui.useOthers, onchange: (e) => S.setUi('useOthers', e.target.checked) }),
          'Usar também itens de heróis que estão fora da equipe'),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !S.ui.keepAb, onchange: (e) => S.setUi('keepAb', !e.target.checked) }),
          'Trocar também as habilidades'));
      return {
        update() {
          const r = S.kits(S.ui.kitMode, S.ui.useOthers);
          fill(list, r ? JSON.stringify([S.gearSig, S.ui.kitMode, S.ui.useOthers, S.ui.keepAb, abKey()]) : 'calc', () => (r ? kitBlocks(r) : panel('Kits', note('calculando…'))));
        },
      };
    }
    const abGoal = () => (S.ui.keepAb ? null : S.ui.kitMode === 'power' ? 'adv' : 'farm');
    const abKey = () => (S.raw.heroes || []).filter((x) => x && S.snap.party.includes(x.id)).map((x) => [x.id, x.ab]);
    const abOf = (id) => (abGoal() ? VCG.abilityPlan(S.raw, id, abGoal()) : null);
    const itemsToMove = (x) => x.changes.filter((c) => c.toId !== null);
    const howMany = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    // pede confirmação no segundo clique
    // o: { label, id, itemsOnly }
    function autoBtn(r, heroId, o = {}) {
      const label = o.label || (heroId === undefined ? '⚡ Fazer tudo sozinho' : '⚡ Sozinho');
      const abOf_ = (id) => (o.itemsOnly ? null : abOf(id));
      const list = r.heroes.filter((x) => heroId === undefined || x.id === heroId);
      let armed = null;
      const b = btn(label, () => {
        if (armed) { clearTimeout(armed); S.guide.start(r, heroId, true, o.itemsOnly ? null : abGoal()); return; }
        const n = list.reduce((t, x) => t + itemsToMove(x).length, 0), a = list.reduce((t, x) => t + ((abOf_(x.id) || { changes: [] }).changes.length), 0);
        b.textContent = `Confirmar: trocar ${[n && howMany(n, 'item', 'itens'), a && howMany(a, 'habilidade', 'habilidades')].filter(Boolean).join(' e ')}?`;
        armed = setTimeout(() => { armed = null; b.textContent = label; }, 5000);
      }, { class: heroId === undefined ? 'btn big-btn' : 'btn', 'data-id': o.id || heroId === undefined ? o.id || 'auto-all' : 'auto-' + heroId });
      return b;
    }
    const abText = (ab, i) => `${ab.names[i][0]} (${ab.names[i][1].toLowerCase()})`;
    function abBlock(ab) {
      if (!ab) return null;
      return h('div', { class: 'change' }, h('p', {}, h('b', { text: 'Habilidades' })),
        ab.changes.length ? h('p', { class: 'old', text: ab.cur.map((i) => abText(ab, i)).join(' + ') }) : null,
        h('p', { class: 'new', text: (ab.changes.length ? '→ ' : '✓ já certas: ') + ab.want.map((i) => abText(ab, i)).join(' + ') }));
    }
    function kitBlocks(r) {
      const bonus = r.mode === 'gold' ? 'Bônus de ouro dos acessórios' : r.mode === 'xp' ? 'Bônus de EXP dos acessórios' : null;
      const changing = r.heroes.filter((x) => itemsToMove(x).length || (abOf(x.id) || { changes: [] }).changes.length);
      const out = [panel('Equipe inteira',
        h('p', { class: 'big' }, `${VC.fmtNum(r.before)} → `, h('b', { class: r.after > r.before + 0.5 ? 'good' : '', text: VC.fmtNum(r.after) }), ' de poder'),
        bonus && row(bonus, `${pct((r.bonusBefore || 0) * 100)} → ${pct((r.bonusAfter || 0) * 100)}`, r.bonusAfter > r.bonusBefore ? 'good' : ''),
        changing.length ? [
          btn('Começar passo a passo', () => S.guide.start(r, undefined, false, abGoal()), { class: 'btn primary big-btn', 'data-id': 'start-all' }),
          autoBtn(r),
          note('Passo a passo: uma barrinha mostra cada passo e você toca.'),
          note('Fazer tudo sozinho: aperta os botões do jogo por você, só no seu inventário: itens e habilidades. Nunca compra nem vende.'),
        ] : note(r.heroes.length ? 'Nada para trocar: a equipe já está com os melhores itens e habilidades que encontrei para este objetivo.' : 'Sem heróis na equipe.'),
        note('A conta não inclui pets nem bônus de guild, então o número pode ser menor que o da tela. Efeitos especiais de conjunto não entram no Poder.'))];
      out.push(h('div', { class: 'grid wide' }, changing.map((hero) => {
        const before = hero.setsBefore.join(', ') || 'nenhum', after = hero.setsAfter.join(', ') || 'nenhum';
        return panel(hero.name,
          h('p', { class: 'big' }, `${VC.fmtNum(hero.before)} → `, h('b', { class: hero.gainPct >= 0 ? 'good' : 'warn', text: VC.fmtNum(hero.after) })),
          note(`${hero.gainPct >= 0 ? '+' : ''}${pct(hero.gainPct)} de poder · conjuntos: ${before === after ? before : `${before} → ${after}`}`),
          hero.changes.filter((c) => c.toId !== null).map((c) => h('div', { class: 'change' },
            h('p', {}, h('b', { text: c.slotName }), h('span', { class: 'note', text: c.where ? ` · ${c.where}` : '' })),
            h('p', { class: 'old', text: c.from }),
            h('p', { class: 'new', text: '→ ' + c.to }))),
          abBlock(abOf(hero.id)),
          btn('Fazer só este herói', () => S.guide.start(r, hero.id, false, abGoal()), { 'data-id': 'start-' + hero.id }),
          autoBtn(r, hero.id));
      })));
      return out;
    }

    // ---------- Itens ----------
    const signed = (v) => (v > 0 ? '+' : '') + pct(v);
    const INV_MAX = 40;
    function itens(el) {
      const top = h('div', { class: 'grid' }), list = h('div', { class: 'stack' });
      el.append(top, list);
      return {
        update() {
          const party = VCG.model(S.raw).party.filter((x) => x.def), strong = VCG.strongestHero(S.raw);
          const chosen = party.find((x) => String(x.id) === S.ui.invHero), id = chosen ? chosen.id : strong;
          const name = (x) => (party.find((y) => y.id === x) || {}).name || '';
          fill(top, JSON.stringify([party.map((x) => [x.id, x.name]), strong, S.ui.invHero, S.ui.invSlot]), () => [
            select('Herói que quero fortalecer', [['', `Meu mais forte (${name(strong)})`]].concat(party.map((x) => [String(x.id), x.name])), chosen ? S.ui.invHero : '', (v) => S.setUi('invHero', v)),
            select('Peça', [['', 'Todas']].concat(VCG.SLOTS.map((k) => [k, VCG.SLOT_NAME[k]])), S.ui.invSlot, (v) => S.setUi('invSlot', v))]);
          if (id === null) { fill(list, 'none', () => panel('Itens', note('Sem heróis na equipe.'))); return; }
          const kit = S.kits('power', false, id);
          fill(list, kit ? JSON.stringify([S.gearSig, id, S.ui.invSlot]) : 'calc', () => (kit ? itemBlocks(kit, id) : panel('Itens', note('analisando seu inventário…'))));
        },
      };
    }
    function itemBlocks(kit, id) {
      const hero = kit.heroes[0], all = VCG.inventoryAdvice(S.raw, id, kit), moves = itemsToMove(hero);
      const out = [panel(`Melhor equipamento para ${hero.name}`,
        h('p', { class: 'big' }, `${VC.fmtNum(hero.before)} → `, h('b', { class: moves.length ? 'good' : '', text: VC.fmtNum(hero.after) }), ` de poder${moves.length ? ` (${signed(hero.gainPct)})` : ''}`),
        moves.length ? [
          moves.map((c) => h('div', { class: 'change' }, h('p', {}, h('b', { text: c.slotName })), h('p', { class: 'old', text: 'tira: ' + c.from }), h('p', { class: 'new', text: '→ coloca: ' + c.to }))),
          autoBtn(kit, id, { label: '⚡ Equipar sozinho', id: 'inv-auto', itemsOnly: true }),
          btn('Passo a passo', () => S.guide.start(kit, id, false, null), { 'data-id': 'inv-start' }),
          note('Os itens contam juntos, por causa dos bônus de conjunto. Equipe todos para chegar a esse poder.'),
        ] : note(`${hero.name} já usa o melhor que encontrei no seu inventário.`),
        note('Só usa itens que estão livres no inventário. Não tira nada dos outros heróis, nunca compra e nunca vende. Itens fixados ficam de fora.'))];
      const shown = all.filter((x) => !S.ui.invSlot || x.slot === S.ui.invSlot);
      const count = (st) => shown.filter((x) => x.st === st).length;
      const why = (t) => [t.lost.length && 'perde ' + t.lost.join(', '), t.won.length && 'ganha ' + t.won.join(', ')].filter(Boolean).join(' · ');
      const card = (x) => {
        const t = x.st === 'other' ? x.to : x.focus, sets = why(t);
        const head = { use: `✓ Coloque em ${hero.name}`, other: `→ Melhor em ${t.hero}`, spare: 'Reserva: você tem outro melhor', no: '✕ Não compensa na equipe atual' }[x.st];
        return h('section', { class: 'stat', 'data-id': 'item-' + x.id },
          h('span', { class: 'lbl', text: x.slotName }), h('h4', { text: x.label }),
          h('b', { class: x.st === 'use' || x.st === 'other' ? 'good' : '', text: head }),
          x.st === 'use' ? note('Faz parte da melhor combinação acima.')
            : t.fixed ? note(`A peça atual de ${t.hero} está fixada no jogo.`)
              : note(`Em ${t.hero}: ${signed(t.pct)} de poder no lugar de ${t.replaces}${sets ? ` · ${sets}` : ''}`),
          x.st === 'other' ? h('p', {}, autoBtn(VCG.itemResult(x), t.heroId, { label: `⚡ Equipar em ${t.hero}`, id: 'inv-item-' + x.id, itemsOnly: true })) : null);
      };
      out.push(h('div', {}, h('h3', { text: 'Item por item' }),
        shown.length ? note(`${howMany(shown.length, 'item livre', 'itens livres')}: ${count('use')} para ${hero.name}, ${count('other')} para outros heróis da equipe, ${count('spare')} de reserva e ${count('no')} que não compensam.`) : note('Nenhum item livre aqui.'),
        h('div', { class: 'grid' }, shown.slice(0, INV_MAX).map(card)),
        shown.length > INV_MAX ? note(`Mostrando os ${INV_MAX} primeiros. Escolha uma peça em cima para ver as outras.`) : null,
        note('"Não compensa" vale para a equipe e os níveis de agora. O item ainda pode servir para um herói que está fora da equipe.')));
      return out;
    }

    // ---------- Heróis ----------
    const ROLE_JOB = {
      tank: ['Fica na frente e segura o dano.', 'Defesa vale muito mais que o resto. Ataque ajuda pouco.'],
      dps: ['Derruba os inimigos.', 'Ataque primeiro. Depois Crítico e Vel. de Ataque.'],
      healer: ['Cura a equipe.', 'Suporte primeiro. Depois Vel. de Ataque.'],
      buffer: ['Fortalece a equipe.', 'Suporte primeiro. Depois Vel. de Ataque.'],
      debuffer: ['Enfraquece os inimigos.', 'Suporte e Vel. de Ataque, quase iguais.'],
    };
    const fases = (v) => { const n = Math.round(Math.abs(v)); return `${n} ${n === 1 ? 'fase' : 'fases'}`; };
    const full = (x) => `${x.name} (${x.rarity} nv ${x.lv})`;
    function reasons(s) {
      const a = s.from, b = s.to;
      const text = {
        level: (up) => `nível ${up ? 'maior' : 'menor'} (${b.lv} contra ${a.lv})`,
        rar: (up) => `raridade ${up ? 'maior' : 'menor'} (${b.rarity} contra ${a.rarity})`,
        attr: (up) => (a.role === b.role ? `atributos ${up ? 'melhores' : 'piores'} para ${b.roleName} (${b.fit}% contra ${a.fit}%)` : `atributos que ${up ? 'rendem mais' : 'rendem menos'} na função dele`),
        agent: (up) => `habilidades que ${up ? 'ajudam mais' : 'ajudam menos'} a equipe`,
        comp: (up) => (up ? `equipe mais equilibrada com ${b.roleName}` : 'equipe um pouco menos equilibrada'),
      };
      const parts = Object.entries(s.parts).filter(([, v]) => Math.abs(v) >= 1.5).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1]));
      return [parts.filter(([, v]) => v > 0).map(([k]) => text[k](true)), parts.filter(([, v]) => v < 0).map(([k]) => text[k](false))];
    }
    function herois(el) {
      const list = h('div', { class: 'stack' });
      el.append(list);
      return {
        update() {
          fill(list, JSON.stringify([S.gearSig, (S.raw.heroes || []).map((x) => x && x.ex)]), () => heroBlocks(VCG.teamAdvice(S.raw)));
        },
      };
    }
    function heroBlocks(t) {
      if (!t) return panel('Heróis', note('Sem heróis na equipe.'));
      const out = [panel('Melhor time para avançar',
        t.swaps.length ? [
          h('p', { class: 'big' }, h('b', { class: 'good', text: `${howMany(t.swaps.length, 'troca', 'trocas')} · cerca de ${fases(t.gain)} a mais` })),
          t.swaps.map((s) => {
            const [pro, con] = s.from ? reasons(s) : [['há uma vaga vazia na equipe'], []];
            return h('div', { class: 'change' },
              s.from ? h('p', { class: 'old', text: 'tira: ' + full(s.from) + ' · ' + s.from.roleName }) : null,
              h('p', { class: 'new', text: '→ coloca: ' + full(s.to) + ' · ' + s.to.roleName }),
              pro.length ? note('Por quê: ' + pro.join('; ') + '.') : null,
              con.length ? note('Apesar de: ' + con.join('; ') + '.') : null);
          }),
          note('No jogo: abra a aba Heróis, toque em quem vai entrar, depois em Equipar herói, e escolha quem sai. Depois volte em Kits, em Avançar de fase, para acertar os itens e as habilidades: sem as habilidades recomendadas, o ganho é menor.'),
        ] : h('p', { class: 'good', text: 'Seu time atual já é o melhor que encontrei com os heróis que você tem.' }),
        note('Todos são comparados com o mesmo equipamento, porque item passa de um para outro. A conta vem de batalhas simuladas: é uma estimativa.'))];
      out.push(h('div', {}, h('h3', { text: 'Os 5 e o que cada um faz' }), h('div', { class: 'grid' }, t.best.map((x) => h('section', { class: 'stat', 'data-id': 'best-' + x.id },
        h('span', { class: 'lbl', text: x.roleName + (x.inParty ? '' : ' · ENTRA') }), h('h4', { text: full(x) }),
        note(ROLE_JOB[x.role][0]),
        x.stats.map(([n, v]) => row(n, `${v}/100`, v >= 80 ? 'good' : v < 50 ? 'warn' : '')),
        row('Combina com a função', x.fit + '%', x.fit >= 75 ? 'good' : x.fit < 50 ? 'warn' : ''))))));
      const verdict = (x) => {
        const y = x.vs, rarer = x.ri > y.ri;
        if (x.away) return ['Em expedição', 'Só pode entrar quando voltar.'];
        if (x.loss < 2) return ['Praticamente empata', `Rende quase o mesmo que ${full(y)}. Não precisa trocar.`];
        const why = `${rarer ? 'É mais raro, mas hoje' : 'Hoje'} rende cerca de ${fases(x.loss)} a menos que ${full(y)}.`;
        if (x.sameLevel > 1) return ['Vale treinar', `${why} Passa na frente por volta do nível ${x.need}.`];
        return ['Deixe na reserva', `${why} ${x.sameLevel < -1 ? 'Mesmo no nível dele, continuaria atrás.' : 'No mesmo nível, os dois empatam.'}`];
      };
      const shown = t.bench.slice(0, INV_MAX);
      out.push(h('div', {}, h('h3', { text: 'Quem fica de fora' }),
        shown.length ? h('div', { class: 'grid' }, shown.map((x) => {
          const [head, body] = verdict(x);
          return h('section', { class: 'stat', 'data-id': 'bench-' + x.id }, h('span', { class: 'lbl', text: x.roleName }), h('h4', { text: full(x) }),
            h('b', { class: head === 'Vale treinar' ? 'good' : '', text: head }), note(body), note(`Combina ${x.fit}% com a função.`));
        })) : note('Todos os seus heróis estão na equipe.'),
        t.bench.length > INV_MAX ? note(`Mostrando os ${INV_MAX} mais próximos de entrar, de ${t.bench.length}.`) : null));
      out.push(panel('O que cada função precisa', D.roles.map((r) => h('div', { class: 'change' }, h('p', {}, h('b', { text: r.name })), note(ROLE_JOB[r.k].join(' ')))),
        note('Velocidade de movimento quase não mudou o resultado em nenhuma função, nem no tanque. E o nível pesa muito: cerca de 6 níveis valem um degrau de raridade.')));
      return out;
    }

    // ---------- Farm ----------
    const OBJ = [['gold', 'Ouro'], ['xp', 'XP'], ['bau', 'Baús'], ['peca', 'Peças']];
    function farmData() {
      const snap = S.snap, stages = S.acc.stages || {};
      if (S.ui.farmObj === 'gold' || S.ui.farmObj === 'xp') {
        const metric = S.ui.farmObj, field = metric + 'Dur';
        const ranked = VCG.rankStages(stages, metric, ctx());
        const base = ranked.length ? ranked[0].s : snap.cur;
        const saved = S.acc.tests && S.acc.tests[metric];
        const done = (i) => Math.min(TEST_MIN, minutes((stages[i] || {})[field] || 0));
        return {
          metric, ranked: ranked.slice(0, 8).map((r) => [r.s, VC.fmtNum(r.perHour), minutes(r.dur)]), base,
          suggested: VCG.testCandidates(stages, metric, snap.max, base, teamPowerNow()),
          test: saved ? saved.list.map((i) => [i, done(i), (ranked.find((r) => r.s === i) || {}).perHour || null]) : null,
          cur: snap.cur, curMin: done(snap.cur), farmGold: farmGold() === null ? null : VC.fmtNum(farmGold()),
        };
      }
      if (S.ui.farmObj === 'bau') { const power = teamPowerNow(); const i = VCG.worthyBoss(snap.max, power); return { s: i, power, rec: i === null ? null : D.refPow[i] }; }
      return { weak: VCG.weakestSlot(S.raw), left: VC.dungeonsLeft(snap.dung, Date.now()) };
    }
    const bigCard = (label, stage, lines) => h('section', { class: 'advice' }, h('span', { class: 'lbl', text: label }),
      h('p', { class: 'big' }, h('b', { text: stage === null ? '—' : stageShort(stage) }), stage === null ? null : bossTag(stage)),
      stage === null ? null : h('p', { class: 'note', text: worldName(stage) }), lines);
    const howTo = 'No jogo: abra o mapa, escolha a fase e desligue o avanço automático para repetir.';
    const saveTest = (metric, list) => S.mutate((a) => {
      a.tests = Object.assign({}, a.tests);
      if (list) a.tests[metric] = { list, t: Date.now() };
      else delete a.tests[metric];
    }).catch(S.guard);

    function lapBlocks(f) {
      const unit = f.metric === 'xp' ? 'XP' : 'ouro';
      const best = f.ranked[0];
      const out = [best
        ? bigCard(`Melhor fase medida para ${unit}`, best[0], [h('p', { class: 'hero-num good', text: `${best[1]} ${unit}/h` }), note(`Medido por ${best[2]} min, com seus bônus atuais. ${howTo}`)])
        : bigCard(`Ainda sem fase medida para ${unit}`, f.suggested.length ? f.suggested[0].s : null, [
          note('Sugestão para começar. Só dá para saber o ganho por hora medindo: fique 5 minutos repetindo a fase com o jogo aberto.'), note(howTo)])];
      if (f.metric === 'gold' && f.farmGold) out.push(panel('Você está farmando agora', h('p', { class: 'big good', text: `${f.farmGold} ouro/h` }),
        note('Só das batalhas, pela média do próprio jogo. Ao trocar de fase, espere uns 3 minutos para o número acompanhar.')));
      out.push(note(`Medindo agora: ${stageShort(f.cur)} (${f.curMin} de ${TEST_MIN} min${f.curMin >= TEST_MIN ? ', já vale' : ''}).`));
      if (f.ranked.length) {
        out.push(panel('Ranking das fases medidas', h('div', { class: 'scroll' }, h('table', {},
          h('thead', {}, h('tr', {}, h('th', { text: '#' }), h('th', { text: 'Fase' }), h('th', { class: 'n', text: `${unit}/h` }), h('th', { class: 'n', text: 'min' }))),
          h('tbody', {}, f.ranked.map(([i, v, m], n) => h('tr', {}, h('td', { text: String(n + 1) }), h('td', {}, stageShort(i), bossTag(i)), h('td', { class: 'n', text: v }), h('td', { class: 'n', text: String(m) })))))),
          note('Medido entre saves: só conta enquanto a fase não muda e a equipe não perde.')));
      }
      if (f.test) {
        const all = f.test.every(([, m]) => m >= TEST_MIN);
        const winner = f.test.filter(([, , v]) => v !== null).sort((a, b) => b[2] - a[2])[0];
        out.push(panel('Testando estas fases',
          all && winner ? h('p', { class: 'summary good', text: `Vencedora do teste: ${stageShort(winner[0])}, com ${VC.fmtNum(winner[2])} ${unit}/h.` })
            : note('Repita cada fase por 5 minutos com o jogo aberto, em qualquer ordem. O tempo é contado sozinho.'),
          f.test.map(([i, m, v]) => {
            const bar = h('i', {});
            bar.style.width = (m / TEST_MIN) * 100 + '%';
            return h('div', { class: 'change' }, h('div', { class: 'row' }, h('span', {}, stageShort(i), bossTag(i)),
              h('b', { class: m >= TEST_MIN ? 'good' : '', text: m >= TEST_MIN ? (v === null ? 'medida' : `${VC.fmtNum(v)} ${unit}/h`) : `${m} de ${TEST_MIN} min` })),
              h('div', { class: 'bar' }, bar));
          }),
          h('div', { class: 'line' }, btn('Encerrar o teste', () => saveTest(f.metric, null), { 'data-id': 'test-end' }))));
      } else if (f.suggested.length) {
        out.push(panel('Vale testar',
          note('Um chefe mais fácil pode render mais por hora, porque a volta termina mais rápido. O tempo da volta só o jogo sabe: por isso é preciso medir.'),
          h('div', { class: 'grid tests' }, f.suggested.map((t) => h('section', { class: 'stat' },
            h('b', { class: 'big' }, stageShort(t.s), bossTag(t.s)), h('p', { class: 'note', text: worldName(t.s) }),
            h('p', { class: 'note', text: t.extra >= 0 ? `Vence ${stageShort(f.base)} se a volta demorar até ${pct(t.extra * 100)} mais.`
              : `Só vence ${stageShort(f.base)} se a volta durar pelo menos ${pct(-t.extra * 100)} a menos.` })))),
          h('p', {}, btn('Testar estas fases', () => saveTest(f.metric, f.suggested.map((t) => t.s)), { class: 'btn primary', 'data-id': 'test-start' }))));
      }
      return out;
    }
    function farmBlocks(f) {
      let out;
      if (S.ui.farmObj === 'gold' || S.ui.farmObj === 'xp') out = lapBlocks(f);
      else if (S.ui.farmObj === 'bau') {
        out = [f.s === null
          ? bigCard('Baús Dourado e Vermelho', null, [note(f.power ? 'Nenhum chefe de mundo que você já alcançou está à sua altura: todos ficaram fáceis demais (seu poder é mais que 2× o recomendado) ou você ainda não chegou a um. Avance para chefes mais fortes.' : 'Não consegui ver o poder da equipe.')])
          : bigCard('Repita este chefe para Dourado e Vermelho', f.s, [
            note(`É o chefe mais fácil que ainda dá esses baús: seu poder (${VC.fmtNum(f.power)}) não passa de 2× o recomendado (${VC.fmtNum(f.rec)}). Mais fácil = volta mais rápida = mais tentativas.`), note(howTo)])];
      } else {
        const w = f.weak;
        out = [!w ? panel('Peças', note('Sem heróis na equipe.')) : h('section', { class: 'advice' }, h('span', { class: 'lbl', text: 'Peça mais fraca da equipe' }),
          h('p', { class: 'big' }, h('b', { text: w.name })),
          h('p', { text: w.empty ? (w.empty === 1 ? '1 herói sem essa peça.' : `${w.empty} heróis sem essa peça.`) : `Média ${w.rarityName}, +${w.refine.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}.` }),
          w.dungeon && row('Masmorra que dá essa peça', w.dungeon),
          w.cleared !== null && row('Níveis já vencidos nela', String(w.cleared)),
          row('Entradas de masmorra hoje', f.left === null ? 'sem dados' : `${f.left} de 2`, f.left ? 'good' : ''))];
      }
      out.push(panel('Bônus da equipe', VCG.teamTips(S.raw, Date.now()).map((t) => h('p', { text: '• ' + t }))));
      return out;
    }
    function farm(el) {
      const list = h('div', { class: 'stack' });
      el.append(h('div', { class: 'line', role: 'group', 'aria-label': 'Objetivo do farm' }, OBJ.map(([v, t]) =>
        h('button', { class: 'btn', type: 'button', 'data-id': 'obj-' + v, 'aria-pressed': String(v === S.ui.farmObj), text: t, onclick: (e) => {
          for (const b of e.target.parentNode.children) b.setAttribute('aria-pressed', String(b === e.target));
          S.setUi('farmObj', v);
        } }))), list);
      return {
        update() {
          const f = farmData();
          fill(list, JSON.stringify([S.ui.farmObj, f, VCG.teamTips(S.raw, Date.now())]), () => farmBlocks(f));
        },
      };
    }

    // ---------- Mercado ----------
    function showDeal(d, msg) {
      const sel = `.mkc[data-act="mkOpen"][data-id="${CSS.escape(d.id)}"]`;
      if (!document.querySelector(sel)) { msg.textContent = 'Esse anúncio saiu da lista.'; msg.hidden = false; return; }
      S.guide.pause();
      S.setOpen(false);
      if (S.outline(sel, { scroll: true, ms: S.OUTLINE_MS })) {
        S.showToast(`Marquei o anúncio de ${d.name} (…${d.id.slice(-6)}), ${goldText(d.price)}. Toque nele para ver e comprar.`);
      }
    }
    function dealCards(msg) {
      const market = S.market;
      if (!market.open) {
        return panel('Como usar', h('p', { text: '1. Abra o Mercado no jogo.' }), h('p', { text: '2. Filtre por Itens e moeda Ouro.' }),
          h('p', { text: '3. Volte aqui: as ofertas que melhoram o seu time aparecem sozinhas.' }),
          note('Só leio os anúncios que já estão carregados na página. Nada é comprado por mim.'));
      }
      let list = market.deals.filter((d) => (!S.ui.mkHero || String(d.heroId) === S.ui.mkHero) && (!S.ui.mkSlot || d.slot === S.ui.mkSlot) && (!S.ui.mkPay || d.affordable));
      list = VCG.sortDeals(list, S.ui.mkSort).slice(0, 24);
      return [
        note(`Li ${market.count} itens à venda por ouro; ${market.deals.length} melhoram alguém da equipe. "Ver mais anúncios" no jogo carrega mais.`),
        market.incomplete.length ? h('p', { class: 'warn', text: `${market.incomplete.length} anúncio(s) com linha que não entendi ficaram fora: ${market.incomplete.slice(0, 3).map((x) => x.name).join(', ')}.` }) : null,
        list.length ? h('div', { class: 'grid wide' }, list.map((d) => panel(`${d.name} · ${d.rarity}`,
          h('p', {}, 'Para ', h('b', { text: d.hero }), ` (${d.slotName})`),
          h('p', { class: 'big good', text: `+${VC.fmtNum(d.gain)} poder` }),
          note(`+${pct(d.pct)} · troca: ${d.replaces}${d.replacesStored ? ' (que você já tem no inventário)' : ''}`),
          row(d.auction ? (d.bidText || 'Lance') : 'Preço pedido', goldText(d.price), d.affordable ? '' : 'warn'),
          !d.affordable && row('Falta', goldText(d.missing), 'warn'),
          row('Comparação', d.verdict.label + (d.verdict.median ? ` (mediana ${VC.fmtNum(d.verdict.median)})` : '')),
          d.auction && note(d.auctionText),
          h('div', { class: 'row' }, h('span', { text: 'anúncio …' + d.id.slice(-6) }),
            btn('Ir para o anúncio', () => showDeal(d, msg), { class: 'btn primary', 'data-id': 'm' + d.id })))))
          : panel('Ofertas', note(market.deals.length ? 'Nenhuma oferta com esses filtros.' : 'Nenhum anúncio desta lista melhora a sua equipe.'))];
    }
    const select = (label, opts, value, onchange) => h('label', { class: 'field' }, label,
      h('select', { onchange: (e) => onchange(e.target.value) }, opts.map(([v, t]) => h('option', { value: v, text: t, selected: v === value ? '' : null }))));
    function mercado(el) {
      const msg = h('p', { class: 'banner', role: 'status', hidden: '' });
      const heroBox = h('div', { class: 'field' });
      const list = h('div', { class: 'stack' });
      el.append(h('div', { class: 'line' },
        select('Ordenar por', [['ganho', 'Maior ganho'], ['custo', 'Ganho por ouro']], S.ui.mkSort, (v) => S.setUi('mkSort', v)),
        heroBox,
        select('Peça', [['', 'Todas']].concat(VCG.SLOTS.map((k) => [k, VCG.SLOT_NAME[k]])), S.ui.mkSlot, (v) => S.setUi('mkSlot', v)),
        h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!S.ui.mkPay, onchange: (e) => S.setUi('mkPay', e.target.checked) }), 'Só o que posso pagar')), msg, list);
      return {
        update() {
          const party = S.snap.party.map((id) => S.snap.heroes.find((x) => x.id === id)).filter(Boolean);
          if (S.ui.mkHero && !party.some((x) => String(x.id) === S.ui.mkHero)) S.ui.mkHero = '';
          fill(heroBox, party.map((x) => x.id + ':' + x.a).join(), () =>
            select('Herói', [['', 'Todos']].concat(party.map((x) => [String(x.id), VC.heroName(x)])), S.ui.mkHero, (v) => S.setUi('mkHero', v)));
          fill(list, JSON.stringify([S.market.open, S.market.sig, S.ui.mkSort, S.ui.mkHero, S.ui.mkSlot, S.ui.mkPay]), () => dealCards(msg));
        },
      };
    }

    // ---------- Evolução ----------
    function goalsForm() {
      const form = h('form', { class: 'box', novalidate: '' });
      const msg = h('p', { class: 'warn', role: 'alert' });
      const type = h('select', { onchange: () => fields() }, [['hero', 'Herói chegar a um nível'], ['gold', 'Juntar ouro'], ['power', 'Poder da equipe'], ['stage', 'Alcançar uma fase']].map(([v, t]) => h('option', { value: v, text: t })));
      const area = h('div', { class: 'line' });
      const field = (label, input) => h('label', { class: 'field' }, label, input);
      let hero, level, amount, diff, world, phase;
      function fields() {
        msg.textContent = '';
        area.replaceChildren();
        const snap = S.snap;
        if (type.value === 'hero') {
          const party = new Set(snap.party);
          const list = snap.heroes.filter((x) => x.lv !== null && x.lv < VC.MAX_LEVEL && D.rarxp[x.r])
            .sort((a, b) => Number(party.has(b.id)) - Number(party.has(a.id)) || b.lv - a.lv);
          level = h('input', { type: 'number', min: '2', step: '1' });
          hero = h('select', { onchange: () => limit() }, list.map((x) => h('option', { value: String(x.id), text: `${VC.heroName(x)} · ${D.rarxp[x.r][0]} · nv ${x.lv}${party.has(x.id) ? ' (equipe)' : ''}` })));
          const limit = () => {
            const x = list.find((y) => String(y.id) === hero.value);
            if (!x) return;
            level.max = String(VC.MAX_LEVEL);
            level.value = String(Math.min(VC.MAX_LEVEL, x.lv + 5));
          };
          limit();
          area.append(field('Herói', hero), field('Nível alvo', level));
        } else if (type.value === 'stage') {
          const i = VC.stageInfo(snap.max || 0);
          const sel = (n, label, cur) => h('select', {}, Array.from({ length: n }, (_, x) => h('option', { value: String(x), text: label(x), selected: x === cur ? '' : null })));
          diff = sel(D.diffs.length, (x) => D.diffs[x], Math.min(i.diff, D.diffs.length - 1));
          world = sel(D.worlds.length, (x) => `${x + 1}. ${D.worlds[x]}`, i.world - 1);
          phase = sel(10, (x) => (x === 9 ? '10 (chefe)' : String(x + 1)), 9);
          area.append(field('Dificuldade', diff), field('Mundo', world), field('Fase', phase));
        } else {
          amount = h('input', { type: 'text', placeholder: 'ex.: 500K ou 1,5M' });
          area.append(field(type.value === 'gold' ? 'Ouro alvo' : 'Poder alvo', amount));
        }
      }
      form.append(h('h3', { text: 'Nova meta' }), h('div', { class: 'line' }, field('Tipo', type)), area,
        h('p', {}, h('button', { class: 'btn primary', type: 'submit', text: 'Adicionar meta' })), msg);
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const goal = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), type: type.value };
        if (goal.type === 'hero') {
          const x = S.snap.heroes.find((y) => String(y.id) === hero.value);
          const t = Number(level.value);
          if (!x || !Number.isInteger(t) || t <= x.lv || t > VC.MAX_LEVEL) {
            msg.textContent = x ? `Escolha um nível entre ${x.lv + 1} e ${VC.MAX_LEVEL}.` : 'Escolha um herói.';
            return;
          }
          Object.assign(goal, { heroId: x.id, name: VC.heroName(x), target: t });
        } else if (goal.type === 'stage') {
          goal.target = Number(diff.value) * 200 + Number(world.value) * 10 + Number(phase.value);
        } else {
          goal.target = VC.parsePower(amount.value);
          if (!(goal.target > 0)) { msg.textContent = 'Digite um número, como 500K ou 1,5M.'; return; }
        }
        msg.textContent = '';
        S.mutate((a) => { a.goals.push(goal); }).catch(S.guard);
      });
      fields();
      return form;
    }

    const RANGES = { '6h': [6 * VC.HOUR, 'Últimas 6 h'], '24h': [VC.DAY, 'Últimas 24 h'], '7d': [7 * VC.DAY, 'Últimos 7 dias'], '30d': [30 * VC.DAY, 'Últimos 30 dias'] };
    const METRICS = { xp: 'XP por hora', gold: 'Ouro por hora', power: 'Poder da equipe' };
    function evolucao(el) {
      const list = h('div', {}), summary = h('p', { class: 'summary' }), chart = h('div', {}), foot = h('div', {});
      const history = panel('Histórico',
        h('div', { class: 'line' },
          select('Período', Object.entries(RANGES).map(([k, v]) => [k, v[1]]), S.ui.range, (v) => S.setUi('range', v)),
          select('Gráfico', Object.entries(METRICS), S.ui.metric, (v) => S.setUi('metric', v))),
        summary, chart, foot,
        note('XP por hora é quanta experiência cada herói da equipe ganha em uma hora de jogo, medida entre os saves.'));
      el.append(h('h3', { text: 'Metas' }), list, goalsForm(), history);
      const update = () => {
        const now = Date.now(), snap = S.snap, rt1 = hourRates();
        const items = S.acc.goals.map((g) => [g, VC.goalStatus(g, snap, rt1)]);
        const eta = (st) => (st.done ? 'concluída!' : st.etaMs !== null ? 'faltam cerca de ' + VC.fmtDur(Math.ceil(st.etaMs / 60000) * 60000).replace(/ 00 s$/, '') : st.note);
        fill(list, JSON.stringify(items.map(([g, st]) => [g.id, st.title, st.detail, eta(st), Math.round(st.progress * 1000)])), () =>
          (items.length ? h('div', { class: 'grid wide' }, items.map(([g, st]) => {
            const bar = h('i', {});
            bar.style.width = (st.progress * 100).toFixed(1) + '%';
            return h('section', { class: 'box' }, h('h4', { text: st.title }),
              h('div', { class: 'bar', role: 'progressbar', 'aria-label': st.title, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(Math.floor(st.progress * 100)) }, bar),
              h('p', { class: 'note', text: `${Math.floor(st.progress * 100)}%${st.detail ? ' · ' + st.detail : ''}` }),
              h('p', { class: st.done ? 'good' : '', text: eta(st) }),
              btn('Remover', () => S.mutate((a) => { a.goals = a.goals.filter((x) => x.id !== g.id); }).catch(S.guard), { 'data-id': g.id, 'aria-label': 'Remover meta: ' + st.title }));
          })) : note('Nenhuma meta ainda. Crie uma abaixo e veja quanto falta.')));
        const [range, label] = RANGES[S.ui.range] || RANGES['24h'], metric = METRICS[S.ui.metric] ? S.ui.metric : 'xp';
        const all = S.acc.hourly.concat(S.recent());
        const rt = VC.rates(all, range, now);
        const powers = all.filter((r) => r.t > now - range && r.power !== null && r.power !== undefined);
        summary.textContent = rt.coveredMs
          ? `${label.startsWith('Últimos') ? 'Nos ' + label.toLowerCase() : 'Nas ' + label.toLowerCase()}: +${VC.fmtNum(rt.xp)} XP por herói da equipe, +${VC.fmtNum(rt.gold)} de ouro${powers.length ? `, poder ${VC.fmtNum(powers[0].power)} → ${VC.fmtNum(powers[powers.length - 1].power)}` : ''}.`
          : 'Ainda não há histórico neste período. Deixe o jogo aberto alguns minutos.';
        const width = Math.max(260, Math.floor(chart.clientWidth || 600));
        fill(chart, [S.key, S.ui.range, metric, all.length, all.length ? all[all.length - 1].t : 0, width].join('|'), () =>
          drawChart(VC.series(all, range, now, metric, S.ui.range === '6h' ? 36 : 72), range, now, METRICS[metric], width));
        fill(foot, String(Math.round(rt.coveredMs / VC.MIN)) + S.ui.range, () => note(
          `Tempo acompanhado no período: ${rt.coveredMs ? VC.fmtDur(rt.coveredMs) : '—'}. Jogo fechado não conta; o ouro inclui vendas e ignora gastos.`));
      };
      return { update, resize: update };
    }

    function drawChart(points, range, now, label, W) {
      const H = 240, L = 62, R = 12, T = 12, B = 26;
      const vals = points.filter((p) => p.v !== null);
      if (!vals.length) return note('Coletando dados… o gráfico aparece depois de alguns minutos de jogo.');
      const max = Math.max(...vals.map((p) => p.v), 1) * 1.08;
      const x = (t) => L + ((t - (now - range)) / range) * (W - L - R);
      const y = (v) => T + (1 - v / max) * (H - T - B);
      const svg = s('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: 'img', 'aria-label': `${label}: máximo ${VC.fmtNum(Math.max(...vals.map((p) => p.v)))}`, tabindex: '0' });
      for (const f of [0, 0.5, 1]) {
        svg.append(s('line', { x1: L, x2: W - R, y1: y(max * f), y2: y(max * f), stroke: '#454d7c' }));
        svg.append(s('text', { x: L - 6, y: y(max * f) + 4, 'text-anchor': 'end' }, VC.fmtNum(max * f)));
      }
      for (const [f, anchor] of [[0, 'start'], [0.5, 'middle'], [1, 'end']]) {
        const t = now - range + range * f;
        svg.append(s('text', { x: x(t), y: H - 8, 'text-anchor': anchor }, VC.fmtTime(t).replace(',', '')));
      }
      let d = '', pen = false;
      points.forEach((p, i) => {
        if (p.v === null) { pen = false; return; }
        d += `${pen ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`;
        pen = true;
        const lonely = (i === 0 || points[i - 1].v === null) && (i === points.length - 1 || points[i + 1].v === null);
        if (lonely) svg.append(s('circle', { cx: x(p.t), cy: y(p.v), r: 3, fill: '#ffd873' }));
      });
      svg.append(s('path', { d, fill: 'none', stroke: '#ffd873', 'stroke-width': 2.5, 'stroke-linejoin': 'round' }));
      const dot = s('circle', { r: 5, fill: '#ffd873', stroke: '#0d1125', 'stroke-width': 2, visibility: 'hidden' });
      svg.append(dot);
      const hover = h('p', { class: 'note hover', text: 'Passe o mouse no gráfico (ou use as setas) para ver os valores.' });
      const show = (p) => {
        dot.setAttribute('cx', x(p.t));
        dot.setAttribute('cy', y(p.v));
        dot.setAttribute('visibility', 'visible');
        hover.textContent = `${VC.fmtTime(p.t)} — ${label}: ${VC.fmtNum(p.v)}`;
      };
      svg.addEventListener('pointermove', (e) => {
        const box = svg.getBoundingClientRect();
        const px = ((e.clientX - box.left) / box.width) * W;
        show(vals.reduce((a, b) => (Math.abs(x(b.t) - px) < Math.abs(x(a.t) - px) ? b : a)));
      });
      let idx = vals.length - 1;
      svg.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        idx = Math.max(0, Math.min(vals.length - 1, idx + (e.key === 'ArrowLeft' ? -1 : 1)));
        show(vals[idx]);
      });
      return [svg, hover];
    }

    // ---------- Ajustes ----------
    function exportCsv() {
      const blob = new Blob(['\ufeff' + VC.toCSV(S.acc.hourly.concat(S.recent()))], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      // link fora do documento: o clique não passa pela página do jogo
      h('a', { href: url, download: `valor-idle-historico-${VC.dayKeyBR(Date.now())}.csv` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    }
    function ajustes(el) {
      const status = h('p', { class: 'note', role: 'status' });
      const toggles = Object.entries(VC.ALERT_TYPES).map(([type, name]) => h('label', { class: 'check' },
        h('input', {
          type: 'checkbox', 'data-id': 'al-' + type, checked: S.settings.alerts[type] !== false,
          onchange: (e) => {
            const on = e.target.checked;
            S.locked(async () => {
              const next = Object.assign({ alerts: {} }, await S.getStore('vc_settings'));
              next.alerts[type] = on;
              await S.setStore({ vc_settings: next });
              S.settings = next;
            }).catch(S.guard);
          },
        }), h('span', {}, h('b', { text: name }), h('p', { class: 'note', text: ALERT_HELP[type] || '' }))));
      let armed = null;
      const clear = btn('Apagar histórico desta conta', () => {
        if (!armed) {
          clear.textContent = 'Clique de novo para apagar';
          armed = setTimeout(() => { armed = null; clear.textContent = 'Apagar histórico desta conta'; }, 5000);
          return;
        }
        clearTimeout(armed);
        armed = null;
        clear.textContent = 'Apagar histórico desta conta';
        S.mutate((a) => { a.samples = []; a.hourly = []; a.pending = null; a.stages = {}; a.tests = {}; }, true).then(() => { status.textContent = 'Histórico apagado.'; }).catch(S.guard);
      }, { 'data-id': 'clear' });
      el.append(
        panel('Avisos', note('Aparecem como notificação do Windows, sem som, e só com a aba do jogo aberta.'), h('div', { class: 'grid wide' }, toggles),
          h('p', {}, btn('Testar notificação', () => { S.notify('Teste', 'As notificações do Companheiro estão funcionando.'); status.textContent = 'Notificação de teste enviada. Se não aparecer, confira as notificações do Windows e do Chrome.'; }))),
        panel('Seus dados', note('Tudo fica só neste navegador. O histórico guarda um ponto a cada 5 minutos por 48 h e um por hora por 60 dias.'),
          h('p', {}, btn('Exportar CSV', () => { exportCsv(); status.textContent = 'Arquivo CSV gerado.'; })),
          note('Exportar CSV: baixa o histórico para abrir no Excel.'),
          h('p', {}, clear),
          note('Apagar: remove o histórico e as fases medidas desta conta. Metas, ajustes e preços vistos ficam.')),
        status);
      return {};
    }

    return { inicio, kits, itens, herois, farm, mercado, evolucao, ajustes };
  };
})();
