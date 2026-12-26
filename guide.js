// Modo guiado: uma barrinha diz qual item colocar em qual herói e contorna o próximo lugar na tela do jogo.
// Normalmente quem equipa é o jogador. No modo "sozinho", que só começa por um clique dele, aperta os mesmos botões
// que seriam contornados: aba Heróis, herói, espaço, Equipar, espaço de habilidade e fechar a janela do herói. Nenhum outro botão.
(function () {
  'use strict';
  const VC = globalThis.VC, VCG = globalThis.VCG;
  const { h, fill, btn, note } = globalThis.VCDom;
  const CORNERS = ['br', 'tr', 'tl', 'bl'];
  const AUTO_MS = 350, AUTO_TRIES = 8; // espera entre toques; toques seguidos no mesmo passo antes de desistir
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const ST = { done: 'feito', manual: 'marcado por você', skip: 'pulado', '': '' };

  globalThis.VCGuide = function (S) {
    let plan = null, save = null, saveText = null, seenAt = 0, paused = false, timer = null;
    let auto = null, autoMsg = ''; // auto: objeto da execução atual, ou null parado
    let bar = null, content = null, markedEl = null, drag = null;
    const scrolled = new Set();

    const persist = () => chrome.storage.local.set({ vc_guide: plan }).catch(S.guard);

    function readPlanSave() {
      if (!plan || !VC.SAVE_KEY.test(plan.key)) return;
      const text = localStorage.getItem(plan.key);
      if (text === saveText) return;
      if (saveText !== null) seenAt = Date.now();
      saveText = text;
      try { save = JSON.parse(text); } catch (e) { save = null; }
    }

    // Só observa os toques do jogador: se foi no Equipar do plano, passa ao próximo sem esperar o save
    function onGameClick(e) {
      if (!plan || paused || !e.target || !e.target.closest) return;
      const b = e.target.closest('[data-act="equipTo"], [data-act="abilSet"]');
      if (b) {
        const d = b.dataset, ability = d.act === 'abilSet';
        const step = plan.steps.find((x) => x.st === '' && (ability ? x.ab !== undefined && String(x.ab) === d.i && String(x.hero) === d.id
          : x.ab === undefined && String(x.item) === d.id && String(x.hero) === d.h));
        if (step) { plan = VCG.planEquipped(plan, step, Date.now()); persist(); }
      }
      for (const ms of [80, 400]) setTimeout(update, ms); // o jogo troca a tela depois do toque
    }

    // ---------- modo sozinho ----------
    function stopAuto(message) {
      if (!auto) return;
      auto = null;
      autoMsg = message || '';
      update();
    }
    // Qualquer toque do jogador na página do jogo interrompe
    function onUserTouch(e) {
      if (auto && e.isTrusted && e.target !== S.shadow.host) stopAuto('Parei porque você tocou no jogo.');
    }
    async function runAuto() {
      if (!plan || auto) return;
      const me = auto = {};
      paused = false;
      autoMsg = '';
      let last = -1, tries = 0;
      try {
        while (auto === me) {
          if (!S.alive()) return stop();
          if (S.isOpen()) return stopAuto('Parei porque a janela do Companheiro foi aberta.');
          update();
          if (auto !== me || !plan) return;
          const step = plan.steps[plan.i];
          if (!step) return stopAuto('');
          if ([...document.querySelectorAll('.mode-tag')].some((x) => x.getClientRects().length)) return stopAuto('Não troco nada durante masmorra, PvP ou chefe. Tente depois da luta.');
          if (step.st) { apply(VCG.planForward(plan, Date.now())); continue; }
          if (plan.i !== last) { last = plan.i; tries = 0; }
          if (++tries > AUTO_TRIES) return stopAuto('Não consegui fazer este passo. Faça à mão ou toque em "Próximo".');
          const t = findTarget(step, true);
          if (t.kind === 'close' && !document.querySelector('#modal [data-act="slot"], #modal [data-act="equipTo"], #modal [data-act="partyToggle"], #modal [data-act="abPick"]')) {
            return stopAuto('Há outra janela do jogo aberta. Feche e tente de novo.');
          }
          const el = t.sel && [...document.querySelectorAll(t.sel)].find((x) => !x.disabled && x.getClientRects().length);
          if (el) el.click();
          await sleep(AUTO_MS);
        }
      } catch (e) {
        stopAuto('Parei por causa de um erro.');
        S.guard(e);
      }
    }

    function stop() {
      auto = null;
      document.removeEventListener('pointerdown', onUserTouch, true);
      document.removeEventListener('click', onGameClick, true);
      clearInterval(timer);
      timer = null;
      if (bar) bar.remove();
      bar = content = markedEl = drag = null;
    }
    function end(message) {
      stop();
      plan = null;
      save = saveText = null;
      seenAt = 0;
      autoMsg = '';
      S.clearOutline();
      chrome.storage.local.remove('vc_guide').catch(S.guard);
      if (message) S.showToast(message);
    }

    function start(result, heroId, alone, goal) {
      const next = VCG.makePlan(result, S.raw, { key: S.key, t: Date.now(), heroId, goal });
      if (!next.steps.length) { S.showToast('Não há nada para trocar.'); return; }
      end();
      plan = next;
      paused = false;
      scrolled.clear();
      persist();
      S.setOpen(false);
      run();
      if (alone) runAuto();
    }
    async function load() {
      const stored = await S.getStore('vc_guide');
      if (!stored || !S.raw) return;
      const why = VCG.planProblem(stored, S.key, S.raw, Date.now());
      if (why) { chrome.storage.local.remove('vc_guide').catch(S.guard); return; }
      plan = stored;
      paused = plan.i < plan.steps.length; // depois de recarregar, só volta a marcar quando o jogador pedir
      run();
    }
    function run() {
      clearInterval(timer);
      document.addEventListener('click', onGameClick, true);
      document.addEventListener('pointerdown', onUserTouch, true);
      timer = setInterval(() => update(), 1000);
      update();
    }

    // ---------- barra ----------
    function ensureBar() {
      if (bar) return;
      content = h('div', {});
      const grip = h('div', { class: 'grip', title: 'Arraste para mudar de canto' }, h('span', { text: 'Companheiro · equipar' }),
        btn('⇆', () => { S.ui.barCorner = CORNERS[(CORNERS.indexOf(S.ui.barCorner) + 1) % CORNERS.length]; S.saveUi(); place(); }, { 'aria-label': 'Mudar a barra de canto', title: 'Mudar de canto' }));
      bar = h('div', { class: 'guide', role: 'region', 'aria-label': 'Passo a passo para equipar' }, grip, content);
      grip.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || e.target.closest('button')) return;
        const r = bar.getBoundingClientRect();
        drag = { dx: e.clientX - r.left, dy: e.clientY - r.top };
        grip.setPointerCapture(e.pointerId);
      });
      grip.addEventListener('pointermove', (e) => {
        if (!drag) return;
        setPos({ left: e.clientX - drag.dx + 'px', top: e.clientY - drag.dy + 'px' });
      });
      const drop = () => {
        if (!drag) return;
        drag = null;
        const r = bar.getBoundingClientRect();
        S.ui.barCorner = (r.top + r.height / 2 < innerHeight / 2 ? 't' : 'b') + (r.left + r.width / 2 < innerWidth / 2 ? 'l' : 'r');
        S.saveUi();
        place();
      };
      grip.addEventListener('pointerup', drop);
      grip.addEventListener('pointercancel', drop);
      S.shadow.append(bar);
    }
    function setPos(pos) {
      for (const k of ['left', 'right', 'top', 'bottom']) bar.style[k] = pos[k] || 'auto';
    }
    const cornerPos = (c) => ({ [c[1] === 'l' ? 'left' : 'right']: '8px', [c[0] === 't' ? 'top' : 'bottom']: '8px' });
    // no canto escolhido; se cobrir o que está marcado, no primeiro canto que não cubra
    function place() {
      if (!bar || bar.hidden || drag) return;
      const first = CORNERS.includes(S.ui.barCorner) ? S.ui.barCorner : 'br';
      const target = markedEl && markedEl.isConnected ? markedEl.getBoundingClientRect() : null;
      for (const c of [first].concat(CORNERS.filter((x) => x !== first))) {
        const r = put(c);
        if (!target) return;
        if (!(r.left < target.right && r.right > target.left && r.top < target.bottom && r.bottom > target.top)) return;
      }
      put(target.top + target.height / 2 < innerHeight / 2 ? 'br' : 'tr');
    }
    // põe a barra no canto, sem tampar o botão VC
    function put(c) {
      setPos(cornerPos(c));
      let r = bar.getBoundingClientRect();
      const f = S.fab.getBoundingClientRect();
      if (f.width && r.left < f.right && r.right > f.left && r.top < f.bottom && r.bottom > f.top) {
        const pos = cornerPos(c);
        if (c[0] === 'b') pos.bottom = innerHeight - f.top + 6 + 'px';
        else pos.top = f.bottom + 6 + 'px';
        setPos(pos);
        r = bar.getBoundingClientRect();
      }
      return r;
    }

    // do mais perto do fim para o mais longe: Equipar, espaço, item, herói, aba Heróis
    // alone: sem o atalho pelo inventário, que abre outra janela
    function findTarget(step, alone) {
      const id = CSS.escape(String(step.item)), hid = CSS.escape(String(step.hero)), slot = CSS.escape(step.slot || '');
      const modal = document.getElementById('modal');
      const covered = !!modal && !modal.classList.contains('hidden') && modal.childElementCount > 0 && modal.getClientRects().length > 0;
      const list = [
        ['equip', `[data-act="equipTo"][data-id="${id}"][data-h="${hid}"]`],
        ['slot', `[data-act="slot"][data-id="${hid}"][data-slot="${slot}"]`],
        ['item', `.icard[data-id="${id}"]`],
        ['hero', `[data-act="agSel"][data-id="${hid}"]`],
        ['tab', '[data-act="tab"][data-tab="agentes"]:not(.pcard)'],
      ];
      if (alone) list.splice(2, 1);
      if (step.ab !== undefined) list.splice(0, alone ? 2 : 3, ['ability', `[data-act="abilSet"][data-id="${hid}"][data-i="${step.ab}"][data-s="${step.as}"]:not([disabled])`]);
      // com uma janela do jogo aberta, só vale o que está nela; se não ajuda, o caminho é fechar
      if (covered) list.splice(0, list.length, ...list.filter(([k]) => k === 'equip' || k === 'slot' || k === 'ability').map(([k, s]) => [k, '#modal ' + s]), ['close', '#modal [data-act="closeModal"]']);
      for (const [kind, sel] of list) {
        if ([...document.querySelectorAll(sel)].some((el) => el.getClientRects().length)) return { kind, sel };
      }
      return { kind: 'none', sel: null };
    }
    const HINT = {
      equip: () => 'Toque no botão contornado para equipar.',
      slot: (s) => `Toque no espaço ${s.slotName} de ${s.heroName} (contornado) e escolha ${s.label} na lista.`,
      item: (s) => `Toque no item contornado e escolha ${s.heroName} na janela que abrir.`,
      ability: (s) => `Toque no número contornado para colocar ${s.label} no espaço ${s.as + 1}.`,
      hero: (s) => `Toque em ${s.heroName} (contornado).`,
      tab: () => 'Toque na aba Heróis (contornada).',
      close: () => 'Feche esta janela do jogo no botão contornado.',
      none: (s) => `Não vejo o lugar na tela. No jogo, abra ${s.heroName} → ${s.slotName}.`,
    };
    function mark(step, force) {
      const t = findTarget(step);
      if (!t.sel) { S.clearOutline(); markedEl = null; return t.kind; }
      const seen = plan.i + ':' + t.kind;
      markedEl = S.outline(t.sel, { scroll: force || !scrolled.has(seen) });
      scrolled.add(seen);
      return t.kind;
    }
    function whereNow(step) {
      if (step.ab !== undefined) return 'na lista de habilidades do herói';
      const it = (save.items || []).find((x) => x && x.id === step.item);
      if (!it) return 'fora do inventário';
      if (!it.eq) return 'no inventário';
      const m = VCG.model(save);
      const owner = m.byId.get(it.eq);
      return owner ? 'em uso por ' + owner.name : 'em uso por outro herói';
    }

    function apply(next, forceMark) {
      plan = next;
      persist();
      update(forceMark);
    }

    function update(forceMark) {
      if (!plan) return;
      if (!S.alive()) return stop();
      try {
        readPlanSave();
        if (!save) return;
        const why = VCG.planProblem(plan, S.key, save, Date.now());
        if (why) return end('Guia encerrado: ' + why);
        if (!paused) {
          const res = VCG.syncPlan(plan, save);
          if (res.changed) { plan = res.plan; persist(); }
        }
        if (S.isOpen()) { if (bar) bar.hidden = true; return; }
        ensureBar();
        bar.hidden = false;
        const step = plan.steps[plan.i];
        if (paused) {
          fill(content, 'paused' + plan.i, () => [
            h('p', { class: 'what', text: `Guia pausado no passo ${plan.i + 1} de ${plan.steps.length}` }),
            note('Nada é marcado enquanto estiver pausado. Continue quando quiser.'),
            h('div', { class: 'acts' }, btn('Continuar', () => { paused = false; update(true); }, { class: 'btn primary', 'data-id': 'g-go' }),
              btn('Sair', () => end(), { 'data-id': 'g-exit' }))]);
        } else if (step) {
          const kind = mark(step, forceMark === true);
          const where = whereNow(step);
          fill(content, JSON.stringify([plan.i, step.st, kind, where, !!auto, autoMsg]), () => auto ? [
            h('p', { class: 'note', role: 'status', text: `Equipando sozinho · ${plan.i + 1} de ${plan.steps.length}` }),
            h('p', { class: 'what', text: `${step.heroName}: ${step.label}` }),
            h('div', { class: 'acts' }, btn('Parar', () => stopAuto('Parado por você.'), { class: 'btn primary', 'data-id': 'g-stop' })),
            note('Não mexa no jogo até terminar. Tocar no jogo também para.'),
          ] : [
            autoMsg ? h('p', { class: 'warn', role: 'status', text: autoMsg }) : null,
            h('p', { class: 'note', text: `Passo ${plan.i + 1} de ${plan.steps.length} · ${step.heroName} · ${step.slotName}` }),
            h('p', { class: 'what', text: step.ab !== undefined ? `Use a habilidade ${step.label}` : `Coloque ${step.label}` }),
            h('p', { class: 'note', text: `Onde está agora: ${where}.` }),
            step.st ? h('p', { class: step.st === 'skip' ? 'warn' : 'good', text: `Passo ${ST[step.st]}${step.why ? ': ' + step.why : '.'}` })
              : h('p', { class: 'hint', role: 'status', text: HINT[kind](step) }),
            h('div', { class: 'acts' },
              btn('Próximo', () => apply(VCG.planForward(plan, Date.now()), true), { class: 'btn primary', 'data-id': 'g-next' }),
              btn('Fazer sozinho', () => runAuto(), { 'data-id': 'g-auto' }),
              btn('Mostrar no jogo', () => update(true), { 'data-id': 'g-show' }),
              plan.i > 0 ? btn('Voltar', () => apply(VCG.planBack(plan)), { 'data-id': 'g-back' }) : null,
              btn('Sair', () => end(), { 'data-id': 'g-exit' })),
            note('Ao tocar em Equipar no jogo, passa sozinho. Se usar "Próximo" sem equipar, eu aviso no fim.'),
          ]);
        } else {
          S.clearOutline();
          markedEl = null;
          const now = VCG.teamPower(save);
          const skipped = plan.steps.filter((x) => x.st === 'skip');
          const missing = VCG.planMissing(plan, seenAt);
          const waiting = plan.steps.filter((x) => x.st === 'manual').length - missing.length;
          fill(content, JSON.stringify(['end', now, skipped.length, waiting, missing.length]), () => [
            h('p', { class: 'what', text: missing.length ? 'Quase lá!' : 'Pronto!' }),
            h('p', { class: 'big' }, `${VC.fmtNum(plan.before)} → `, h('b', { class: now > plan.before ? 'good' : '', text: VC.fmtNum(now) }), ' de poder'),
            waiting ? note(`${waiting} troca(s) ainda não apareceram no save (ele grava a cada 30 s)${plan.after ? '; o previsto é ' + VC.fmtNum(plan.after) : ''}.`) : null,
            missing.length ? [note('Ainda faltam:'), missing.map((x) => h('p', { class: 'warn', text: `${x.heroName} · ${x.label}` })),
              btn('Fazer os que faltam', () => apply(VCG.planRedo(plan, seenAt), true), { class: 'btn primary', 'data-id': 'g-redo' })] : null,
            skipped.length ? [note('Ficaram de fora:'), skipped.map((x) => h('p', { class: 'warn', text: `${x.heroName} · ${x.label}: ${x.why}` }))] : note('Nenhum passo pulado.'),
            h('div', { class: 'acts' }, btn('Fechar', () => end(), { class: 'btn primary', 'data-id': 'g-close' }),
              plan.i > 0 ? btn('Voltar', () => apply(VCG.planBack(plan)), { 'data-id': 'g-back' }) : null),
          ]);
        }
        place();
      } catch (e) {
        S.guard(e);
      }
    }

    return {
      start, load, stop,
      // a janela abriu ou fechou
      refresh() {
        if (!plan) return;
        if (S.isOpen()) { if (bar) bar.hidden = true; markedEl = null; } else update();
      },
      // o jogador pediu para marcar outra coisa (um anúncio): o guia espera
      pause() { if (plan && plan.i < plan.steps.length) { paused = true; markedEl = null; } },
    };
  };
})();
