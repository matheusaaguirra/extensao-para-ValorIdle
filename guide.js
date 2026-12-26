// Modo guiado: uma barrinha diz qual item colocar em qual herói e contorna o próximo lugar na tela do jogo.
// Quem equipa é o jogador. Aqui só se lê o save e se desenha o contorno (a rolagem vem depois de um clique nosso).
(function () {
  'use strict';
  const VC = globalThis.VC, VCG = globalThis.VCG;
  const { h, fill, btn, note } = globalThis.VCDom;
  const CORNERS = ['br', 'tr', 'tl', 'bl'];
  const ST = { done: 'feito', manual: 'marcado por você', skip: 'pulado', '': '' };

  globalThis.VCGuide = function (S) {
    let plan = null, save = null, saveText = null, paused = false, timer = null;
    let bar = null, content = null, markedEl = null, drag = null;
    const scrolled = new Set();

    const persist = () => chrome.storage.local.set({ vc_guide: plan }).catch(S.guard);

    function readPlanSave() {
      if (!plan || !VC.SAVE_KEY.test(plan.key)) return;
      const text = localStorage.getItem(plan.key);
      if (text === saveText) return;
      saveText = text;
      try { save = JSON.parse(text); } catch (e) { save = null; }
    }

    function stop() {
      clearInterval(timer);
      timer = null;
      if (bar) bar.remove();
      bar = content = markedEl = drag = null;
    }
    function end(message) {
      stop();
      plan = null;
      save = saveText = null;
      S.clearOutline();
      chrome.storage.local.remove('vc_guide').catch(S.guard);
      if (message) S.showToast(message);
    }

    function start(result, heroId) {
      const next = VCG.makePlan(result, S.raw, { key: S.key, t: Date.now(), heroId });
      if (!next.steps.length) { S.showToast('Não há nada para trocar.'); return; }
      end();
      plan = next;
      paused = false;
      scrolled.clear();
      persist();
      S.setOpen(false);
      run();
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
      timer = setInterval(update, 1000);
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

    // primeiro o botão de equipar, depois o espaço do herói, depois o item no inventário
    function findTarget(step) {
      const id = CSS.escape(String(step.item)), hid = CSS.escape(String(step.hero)), slot = CSS.escape(step.slot);
      const list = [
        ['equip', `[data-act="equipTo"][data-id="${id}"][data-h="${hid}"]`],
        ['slot', `[data-act="slot"][data-id="${hid}"][data-slot="${slot}"]`],
        ['item', `.icard[data-id="${id}"]`],
      ];
      for (const [kind, sel] of list) {
        if ([...document.querySelectorAll(sel)].some((el) => el.getClientRects().length)) return { kind, sel };
      }
      return { kind: 'none', sel: null };
    }
    const HINT = {
      equip: () => 'Toque no botão contornado para equipar.',
      slot: (s) => `Toque no espaço ${s.slotName} de ${s.heroName} (contornado) e escolha ${s.label} na lista.`,
      item: (s) => `Toque no item contornado e escolha ${s.heroName} na janela que abrir.`,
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
          fill(content, JSON.stringify([plan.i, step.st, kind, where]), () => [
            h('p', { class: 'note', text: `Passo ${plan.i + 1} de ${plan.steps.length} · ${step.heroName} · ${step.slotName}` }),
            h('p', { class: 'what', text: `Coloque ${step.label}` }),
            h('p', { class: 'note', text: `Onde está agora: ${where}.` }),
            step.st ? h('p', { class: step.st === 'skip' ? 'warn' : 'good', text: `Passo ${ST[step.st]}${step.why ? ': ' + step.why : '.'}` })
              : h('p', { class: 'hint', role: 'status', text: HINT[kind](step) }),
            h('div', { class: 'acts' },
              btn('Mostrar no jogo', () => update(true), { class: 'btn primary', 'data-id': 'g-show' }),
              btn('Já fiz / Próximo', () => apply(VCG.planForward(plan)), { 'data-id': 'g-next' }),
              plan.i > 0 ? btn('Voltar', () => apply(VCG.planBack(plan)), { 'data-id': 'g-back' }) : null,
              btn('Sair', () => end(), { 'data-id': 'g-exit' })),
            note('O jogo grava o save a cada 30 s; "Já fiz" passa na hora.'),
          ]);
        } else {
          S.clearOutline();
          markedEl = null;
          const now = VCG.teamPower(save);
          const skipped = plan.steps.filter((x) => x.st === 'skip');
          const waiting = plan.steps.filter((x) => x.st === 'manual').length;
          fill(content, JSON.stringify(['end', now, skipped.length, waiting]), () => [
            h('p', { class: 'what', text: 'Pronto!' }),
            h('p', { class: 'big' }, `${VC.fmtNum(plan.before)} → `, h('b', { class: now > plan.before ? 'good' : '', text: VC.fmtNum(now) }), ' de poder'),
            waiting ? note(`${waiting} troca(s) ainda não apareceram no save (ele grava a cada 30 s)${plan.after ? '; o previsto é ' + VC.fmtNum(plan.after) : ''}.`) : null,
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
