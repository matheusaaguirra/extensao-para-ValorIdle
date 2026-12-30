// Monta o time de comida e vai para a fase, no jogo aberto. Só começa por um clique do jogador e para ao menor toque dele.
// Botões que aperta: abas Heróis e Jogar, herói, Equipar herói, quem sai, Passar os itens, fechar janela, "Avançar sozinho",
// dificuldade, mundo e fase. Nenhum outro: não transfere EXP, não vende, não compra e não usa nada.
(function () {
  'use strict';
  const STEP_MS = 250, WAIT_MS = 4000, ASK_MS = 900;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const shown = (el) => !!el && !el.disabled && el.getClientRects().length > 0;
  const find = (sel) => [...document.querySelectorAll(sel)].find(shown) || null;
  const esc = (v) => CSS.escape(String(v));

  // Trocas para o time "now" virar o time "want", vaga por vaga. Herói que não existe mais fica de fora.
  function swapsBack(now, want, exists) {
    const out = [];
    for (let i = 0; i < want.length; i++) {
      const id = want[i];
      if (id && exists(id) && !now.includes(id)) out.push({ in: id, out: now[i] && !want.includes(now[i]) ? now[i] : null });
    }
    return out;
  }

  globalThis.VCMove = function (S) {
    let job = null;
    const stop = (why) => { if (job && !job.why) job.why = why; };
    const onTouch = (e) => { if (job && e.isTrusted && e.target !== S.shadow.host) stop('Parei porque você tocou no jogo.'); };

    function check(me) {
      if (!me.why && !S.alive()) me.why = 'A extensão foi atualizada. Recarregue a página.';
      if (!me.why && S.isOpen()) me.why = 'Parei porque a janela do Companheiro foi aberta.';
      if (!me.why && find('.mode-tag')) me.why = 'Não mexo no time durante masmorra, PvP ou chefe. Tente depois da luta.';
      if (me.why) throw new Error('parar');
    }
    const fail = (me, why) => { me.why = why; throw new Error('parar'); };
    // espera um dos seletores aparecer; devolve o elemento ou null
    async function wait(me, sel, ms) {
      const end = Date.now() + (ms || WAIT_MS);
      for (;;) {
        check(me);
        const el = find(sel);
        if (el || Date.now() > end) return el;
        await sleep(80);
      }
    }
    async function press(me, el) {
      check(me);
      el.click();
      await sleep(STEP_MS);
    }
    async function closeWindow(me) {
      const open = '#modal:not(.hidden)', x = find(open + ' [data-act="closeModal"]');
      if (x) await press(me, x);
      if (find(open)) fail(me, 'Há uma janela do jogo aberta. Feche e tente de novo.');
    }

    async function swap(me, s) {
      const id = esc(s.in), join = `[data-act="agEquip"][data-id="${id}"], [data-act="partyToggle"][data-id="${id}"]`;
      await closeWindow(me);
      const tab = await wait(me, '[data-act="tab"][data-tab="agentes"]:not(.pcard)');
      if (!tab) fail(me, 'Não achei a aba Heróis do jogo.');
      await press(me, tab);
      const card = await wait(me, `[data-act="agSel"][data-id="${id}"]`);
      if (!card) fail(me, `Não achei ${s.inName} na aba Heróis. Tire os filtros da lista e tente de novo.`);
      await press(me, card);
      const put = await wait(me, join);
      if (!put) fail(me, `Não achei o botão de equipar ${s.inName}.`);
      if (/^\s*(Remover|Tirar)/i.test(put.textContent)) return; // já está na equipe
      await press(me, put);
      const pick = await wait(me, `#modal:not(.hidden) [data-act="partySwap"][data-id="${id}"]`, ASK_MS);
      if (pick) {
        const slot = me.party.indexOf(s.out), b = slot < 0 ? null : find(`#modal:not(.hidden) [data-act="partySwap"][data-id="${id}"][data-slot="${slot}"]`);
        // confere o nome antes de tirar alguém: a equipe pode ter mudado
        if (!b || !b.textContent.includes(s.outName)) fail(me, 'A equipe do jogo mudou. Espere 30 segundos e tente de novo.');
        await press(me, b);
        me.party[slot] = s.in;
      } else {
        const at = me.party.indexOf(s.out);
        me.party[at < 0 ? Math.max(0, me.party.findIndex((x) => !x)) : at] = s.in;
      }
      if (s.out !== null) {
        const pass = await wait(me, `#modal:not(.hidden) [data-act="eqPass"][data-in="${id}"][data-out="${esc(s.out)}"]`, ASK_MS);
        if (pass) await press(me, pass);
        else if (s.gear) me.noGear = true;
      }
      await closeWindow(me);
      const now = await wait(me, join, 1500);
      if (now && !/^\s*(Remover|Tirar)/i.test(now.textContent)) fail(me, `O jogo não aceitou ${s.inName} na equipe.`);
    }

    async function goStage(me, stage, auto) {
      await closeWindow(me);
      const tab = await wait(me, '[data-act="tab"][data-tab="jogar"]:not(.mini-stage)');
      if (!tab) fail(me, 'Não achei a aba Jogar do jogo.');
      await press(me, tab);
      const box = await wait(me, 'input[data-chg="auto"]');
      if (box && box.checked !== auto) await press(me, box);
      const node = `[data-act="goStage"][data-s="${stage}"]`;
      if (!find(node)) {
        const tier = await wait(me, `[data-act="mapTier"][data-v="${Math.floor(stage / 200)}"]`);
        if (tier) await press(me, tier);
        const world = await wait(me, `[data-act="mapWorld"][data-v="${Math.floor((stage % 200) / 10)}"]`);
        if (world) await press(me, world);
      }
      const go = await wait(me, node);
      if (!go) fail(me, 'O time está pronto, mas não achei a fase no mapa. Escolha a fase à mão.');
      await press(me, go);
      if (!(await wait(me, node + '.here'))) fail(me, 'O time está pronto, mas o jogo não confirmou a fase. Confira no mapa.');
    }

    // plan: {swaps: [{in, inName, out, outName, gear}], party, stage, auto, done}
    async function run(plan) {
      if (job) return false;
      const me = job = { why: '', party: plan.party.slice(), noGear: false };
      document.addEventListener('pointerdown', onTouch, true);
      S.guide.pause();
      S.setOpen(false);
      try {
        for (let i = 0; i < plan.swaps.length; i++) {
          S.showToast(`Montando o time: ${i + 1} de ${plan.swaps.length} (${plan.swaps[i].inName}). Tocar no jogo para tudo.`);
          await swap(me, plan.swaps[i]);
        }
        S.showToast('Indo para a fase…');
        await goStage(me, plan.stage, plan.auto);
        S.showToast(plan.done + (me.noGear ? ' O jogo não ofereceu passar os itens: ligue isso em Ajustes, Equipe, ou equipe à mão.' : ''));
        return true;
      } catch (e) {
        S.showToast(me.why || 'Parei por causa de um erro. Confira a equipe e a fase no jogo.');
        if (!me.why) S.guard(e);
        return false;
      } finally {
        document.removeEventListener('pointerdown', onTouch, true);
        job = null;
      }
    }
    return { run, busy: () => !!job };
  };
  globalThis.VCMove.swapsBack = swapsBack;
  if (typeof module !== 'undefined' && module.exports) module.exports = { swapsBack };
})();
