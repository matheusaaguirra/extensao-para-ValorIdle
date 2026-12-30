// Não altera o save direto e não usa rede. Lê o save no localStorage, o texto de #pbPow e os anúncios que o jogo já mostra no Mercado.
// Não compra nem dá lance. A única parte que aperta botões do jogo é o "Fazer tudo sozinho" (guide.js), depois de
// confirmação do jogador e só para trocar itens e habilidades. Fora isso, na página do jogo só faz duas coisas,
// e só quando você clica num botão nosso: desenha um contorno num elemento e rola a tela até ele. Sem rede.
(function () {
  'use strict';
  if (window.top !== window) return;
  const VC = globalThis.VC, VCG = globalThis.VCG, VCF = globalThis.VCF, UI = globalThis.VCDom;
  const { h, btn, note, panel } = UI;
  const POLL_MS = 10000, MARKET_MS = 2000, OUTLINE_MS = 60000, DEAL_ALERT_MS = 2 * 60000, DEAL_MIN_PCT = 5;
  const TABS = [['inicio', 'Início'], ['kits', 'Kits'], ['itens', 'Itens'], ['herois', 'Heróis'], ['comida', 'Comida'], ['farm', 'Farm'], ['mercado', 'Mercado'], ['evolucao', 'Evolução'], ['ajustes', 'Ajustes']];

  // estado comum às telas (views.js) e ao modo guiado (guide.js)
  const S = {
    snap: null, key: null, acc: null, raw: null, gearSig: '', settings: { alerts: {} }, looked: false,
    ui: {
      tab: 'inicio', left: 12, bottom: 72, range: '24h', metric: 'xp',
      kitMode: 'power', useOthers: false, farmObj: 'gold', invHero: '', invSlot: '', mkSort: 'ganho', mkHero: '', mkSlot: '', mkPay: false, barCorner: 'br',
    },
    market: { open: false, sig: null, count: 0, incomplete: [], deals: [], heroes: [] },
  };
  let marketTimer = null, marketBusy = false, lastDealAlert = 0;
  const seenDeals = new Set();
  let dead = false, pollTimer = null, liveTimer = null, view = null, isOpen = false, guide = null, views = null;
  // ---------- extensão / armazenamento ----------
  const alive = () => { try { return !!chrome.runtime.id; } catch (e) { return false; } };
  function stop() {
    dead = true;
    clearInterval(pollTimer);
    clearInterval(liveTimer);
    clearInterval(marketTimer);
    if (guide) guide.stop();
    clearOutline();
    window.removeEventListener('keydown', onHotkey);
  }
  function guard(e) {
    if (!alive() || /context invalidated/i.test(String(e && e.message))) stop();
    else console.warn('[Companheiro Valor Idle]', e);
  }
  const getStore = async (k) => (await chrome.storage.local.get(k))[k];
  const setStore = (obj) => chrome.storage.local.set(obj);
  // Trava para duas abas do jogo não contarem em dobro
  const locked = (fn) => (navigator.locks ? navigator.locks.request('vc-valor-idle', fn) : fn());
  const emptyAcc = () => ({ pending: null, prev: null, alertState: null, stages: {}, goals: [], manual: { day: '', checks: {} }, food: {} });
  const emptyHist = () => ({ samples: [], hourly: [] });
  // O histórico fica numa chave à parte, regravada só a cada 5 min: o resto muda a cada save do jogo (30 s).
  async function loadAcc(k) {
    const r = await chrome.storage.local.get(['vc_acc:' + k, 'vc_hist:' + k]);
    return Object.assign(emptyAcc(), r['vc_acc:' + k], emptyHist(), r['vc_hist:' + k]);
  }
  function saveAcc(k, a, withHist) {
    const { samples, hourly, ...rest } = a;
    const out = { ['vc_acc:' + k]: rest };
    if (withHist) out['vc_hist:' + k] = { samples, hourly };
    return setStore(out);
  }
  // Registros + o que já foi medido e ainda não virou registro
  const recent = () => (S.acc.pending && S.acc.prev
    ? S.acc.samples.concat(Object.assign({ t: S.acc.prev.savedAt, power: S.snap ? S.snap.power : null }, S.acc.pending)) : S.acc.samples);
  async function mutate(fn, withHist) {
    if (!S.key || !alive()) return;
    const k = S.key;
    await locked(async () => {
      const a = await loadAcc(k);
      fn(a);
      await saveAcc(k, a, withHist);
      if (k === S.key) S.acc = a;
    });
    render(true);
  }
  const saveUi = () => setStore({ vc_ui: S.ui }).catch(guard);

  // ---------- leitura do jogo ----------
  function readSave() {
    const entries = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && VC.SAVE_KEY.test(k)) entries.push([k, localStorage.getItem(k)]);
    }
    return VC.pickSave(entries);
  }
  function readPower() {
    const el = document.getElementById('pbPow');
    return el ? VC.parsePower(el.textContent) : null;
  }

  function processSave(a, s, k, now, save) {
    const cur = Object.assign({ key: k }, s);
    if (!(s.savedAt > 0) || (a.prev && s.savedAt <= a.prev.savedAt)) return '';
    const d = VC.diffSample(a.prev, cur);
    const rec = {
      key: k, savedAt: s.savedAt, gold: s.gold, party: s.party, heroes: s.heroes.map((h) => ({ id: h.id, txp: h.txp })),
      cur: s.cur, max: s.max, farm: s.farm, itemCount: s.itemCount, heroCount: s.heroCount, bst: s.bst, vipEnd: s.vipEnd,
      pm: VCG.partyBonus(save), power: s.power !== null ? s.power : VCG.teamPower(save),
    };
    a.stages = VCG.measureStage(a.stages || {}, a.prev, rec, d);
    const p = a.pending || { xpGain: 0, goldGain: 0, net: 0, dur: 0 };
    for (const f of ['xpGain', 'goldGain', 'net', 'dur']) p[f] += d[f];
    a.pending = p;
    a.prev = rec;
    const last = a.samples[a.samples.length - 1];
    const sample = !last || s.savedAt - last.t >= VC.SAMPLE_MS;
    if (sample) {
      a.samples.push(Object.assign({ t: s.savedAt, gold: s.gold, dia: s.dia, frag: s.frag, power: s.power, max: s.max, cur: s.cur, play: s.play }, p));
      a.pending = null;
      Object.assign(a, VC.compactHistory(a.samples, a.hourly, now));
    }
    return sample ? 'hist' : 'acc';
  }

  async function tick() {
    if (dead) return;
    if (!alive()) return stop();
    try {
      const found = readSave();
      S.looked = true;
      if (!found) { S.snap = null; S.key = null; S.acc = null; S.raw = null; S.gearSig = ''; render(); return; }
      const now = Date.now();
      const s = VC.snapshot(found.save, readPower(), now);
      const k = found.key;
      let alerts = [];
      await locked(async () => {
        S.settings = Object.assign({ alerts: {} }, await getStore('vc_settings'));
        const a = await loadAcc(k);
        const changed = processSave(a, s, k, now, found.save);
        const res = VC.evaluateAlerts(a.alertState, s, { alerts: S.settings.alerts, goals: a.goals }, now);
        alerts = res.alerts;
        const stateChanged = JSON.stringify(res.state) !== JSON.stringify(a.alertState);
        a.alertState = res.state;
        if (changed || stateChanged) await saveAcc(k, a, changed === 'hist');
        S.acc = a;
      });
      S.snap = s;
      S.key = k;
      S.raw = found.save;
      S.gearSig = VCG.gearSignature(S.raw);
      for (const al of alerts) notify(al.title, al.message);
      render();
    } catch (e) {
      guard(e);
    }
  }
  function notify(title, message) {
    try { chrome.runtime.sendMessage({ type: 'notify', title, message }).catch(guard); } catch (e) { guard(e); }
  }

  // extrai só texto do card do anúncio
  function parseCard(el) {
    const text = (sel) => { const x = el.querySelector(sel); return x ? x.textContent.trim() : ''; };
    const lines = [];
    const box = el.querySelector('small.mkc-l');
    if (box) {
      let buf = '';
      for (const n of box.childNodes) {
        if (n.nodeName === 'BR') { lines.push(buf); buf = ''; } else buf += n.textContent;
      }
      lines.push(buf);
    }
    const cur = el.querySelector('.mkc-p .mk-cur');
    const chip = el.querySelector('.rchip');
    const rm = chip && chip.className.match(/\br(\d+)\b/);
    const vsr = el.getAttribute('data-vsr');
    const slotName = text('.mkc-n small');
    return {
      id: el.getAttribute('data-id'), title: text('.mkc-n b'), slotName,
      r: vsr !== null && vsr !== '' ? Number(vsr) : rm ? Number(rm[1]) : null,
      lines, price: cur ? cur.textContent.trim() : '',
      cur: cur && cur.classList.contains('gold') ? 'gold' : cur && cur.classList.contains('dia') ? 'dia' : '',
      mine: el.classList.contains('mine'),
      kind: el.querySelector('.mkc-art.hero') ? 'hero' : el.classList.contains('mkc-fr') ? 'frag' : slotName === 'Pet' ? 'pet' : 'item',
      auction: !!el.querySelector('.mkc-auc'), auctionText: text('.mkc-auc'), bidText: text('.mkc-p > small'),
    };
  }

  async function scanMarket() {
    if (dead || marketBusy || document.hidden) return;
    if (!alive()) return stop();
    const grid = document.querySelector('.mk-grid');
    if (!grid) {
      if (S.market.open) { S.market = { open: false, sig: null, count: 0, incomplete: [], deals: [], heroes: [] }; render(); }
      return;
    }
    if (!S.raw) return;
    const cards = [...document.querySelectorAll('.mk-grid .mkc[data-act="mkOpen"][data-id]')];
    let sig = S.gearSig + '|' + (S.snap ? S.snap.gold : '');
    for (const c of cards) { const p = c.querySelector('.mkc-p'); sig += '|' + c.getAttribute('data-id') + (p ? p.textContent : ''); }
    if (sig === S.market.sig) return;
    marketBusy = true;
    try {
      const read = cards.map(parseCard), all = read.map(VCG.parseListing).filter(Boolean), heroes = read.map(VCF.parseHero).filter(Boolean);
      const now = Date.now();
      let prices = {}, known = {};
      await locked(async () => {
        known = (await getStore('vc_prices')) || {};
        prices = VCG.observePrices(known, all, now);
        await setStore({ vc_prices: prices });
      });
      const deals = VCG.marketDeals(S.raw, all, prices, now);
      S.market = { open: true, sig, count: all.length, incomplete: all.filter((l) => l.incomplete), deals, heroes };
      // aviso de item melhor: só o que é novo, cabe no bolso e vale a pena
      const fresh = deals.filter((d) => !seenDeals.has(d.id) && !known[d.id] && d.affordable && d.pct >= DEAL_MIN_PCT);
      for (const d of deals) seenDeals.add(d.id);
      if (fresh.length && now - lastDealAlert >= DEAL_ALERT_MS && S.settings.alerts.deal !== false) {
        lastDealAlert = now;
        const d = fresh[0];
        notify(VC.ALERT_TYPES.deal, `${d.name} para ${d.hero}: +${d.pct.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% de poder por ${VC.fmtNum(d.price)} de ouro.`);
      }
      render();
    } catch (e) {
      guard(e);
    } finally {
      marketBusy = false;
    }
  }

  // ---------- kits: uma conta por conjunto de itens, em fatias ----------
  const kitCache = new Map();
  let kitBusy = null;
  // Devolve o resultado pronto ou null (e começa a calcular)
  function kits(mode, useOthers, only) {
    if (!S.raw) return null;
    const id = [S.key, S.gearSig, mode, !!useOthers, only].join('|');
    const hit = kitCache.get(id);
    if (hit) return hit;
    if (kitBusy) return null;
    kitBusy = id;
    const save = S.raw, sig = S.gearSig;
    // o "calculando…" aparece antes de a conta começar
    setTimeout(() => {
      VCG.buildKitsAsync(save, { mode, useOthers, only }, () => dead || S.gearSig !== sig).then((result) => {
        kitBusy = null;
        if (result) {
          kitCache.set(id, result);
          if (kitCache.size > 6) kitCache.delete(kitCache.keys().next().value);
        }
        render();
      }).catch((e) => { kitBusy = null; guard(e); });
    }, 30);
    return null;
  }

  // ---------- contorno na página do jogo (só depois de um clique nosso) ----------
  let mark = null;
  function clearOutline() {
    if (!mark) return;
    clearTimeout(mark.timeout);
    clearInterval(mark.follow);
    if (mark.sheet) document.adoptedStyleSheets = [...document.adoptedStyleSheets].filter((x) => x !== mark.sheet);
    if (mark.box) mark.box.remove();
    mark = null;
  }
  const visible = (sel) => [...document.querySelectorAll(sel)].find((el) => el.getClientRects().length) || null;
  const scrollTo = (el) => el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
  // opts.scroll: rolar até lá; opts.ms: some depois desse tempo (0 = fica)
  function outline(selector, opts) {
    const o = opts || {};
    const el = visible(selector);
    if (!el) { clearOutline(); return null; }
    if (!mark || mark.selector !== selector) {
      clearOutline();
      mark = { selector, sheet: null, box: null, timeout: null, follow: null };
      try {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(selector + '{outline:4px solid #ff2bd6 !important;outline-offset:1px !important;box-shadow:0 0 0 8px #000 !important}');
        document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
        mark.sheet = sheet;
      } catch (e) { /* usa a caixa abaixo */ }
      const style = getComputedStyle(el);
      if (!mark.sheet || style.outlineStyle !== 'solid' || style.outlineColor !== 'rgb(255, 43, 214)') {
        // a folha de estilo não pegou: caixa por cima, no nosso próprio painel
        const box = h('div', { class: 'mark' });
        shadow.append(box);
        const follow = () => {
          const now = visible(selector);
          box.hidden = !now;
          if (!now) return;
          const r = now.getBoundingClientRect();
          for (const [k, v] of [['left', r.left - 4], ['top', r.top - 4], ['width', r.width + 8], ['height', r.height + 8]]) box.style[k] = v + 'px';
        };
        follow();
        mark.box = box;
        mark.follow = setInterval(follow, 200);
      }
    }
    clearTimeout(mark.timeout);
    if (o.ms) mark.timeout = setTimeout(clearOutline, o.ms);
    if (o.scroll) scrollTo(el);
    return el;
  }

  // ---------- janela ----------
  const host = document.createElement('div');
  host.id = 'vc-companheiro-host';
  const shadow = host.attachShadow({ mode: 'open' });
  try {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(UI.CSS_TEXT);
    shadow.adoptedStyleSheets = [sheet];
  } catch (e) {
    shadow.append(h('style', { text: UI.CSS_TEXT }));
  }
  const fab = h('button', { class: 'fab', type: 'button', text: 'VC', title: 'Companheiro para Valor Idle (Alt+C)', 'aria-label': 'Abrir ou fechar o Companheiro para Valor Idle', 'aria-expanded': 'false' });
  const body = h('div', { class: 'body', role: 'tabpanel', id: 'vc-body' });
  const status = h('div', { class: 'status' });
  const tablist = h('div', { role: 'tablist', 'aria-label': 'Seções' }, TABS.map(([id, name]) =>
    h('button', { role: 'tab', type: 'button', id: 'vc-tab-' + id, 'aria-controls': 'vc-body', 'data-tab': id, text: name, onclick: () => selectTab(id), onkeydown: tabKeys })));
  const win = h('div', { class: 'win', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Companheiro para Valor Idle' },
    h('header', {}, h('h2', {}, 'Companheiro', h('small', { text: 'para Valor Idle · não oficial' })), status,
      h('button', { class: 'x', type: 'button', text: '×', 'aria-label': 'Fechar', onclick: () => setOpen(false) })),
    tablist, body);
  const dim = h('div', { class: 'dim', hidden: '' }, win);
  shadow.append(dim, fab);
  // fundo escurecido: fecha só se o clique começou e terminou nele
  let downOnDim = false;
  dim.addEventListener('pointerdown', (e) => { downOnDim = e.target === dim; });
  dim.addEventListener('click', (e) => { if (e.target === dim && downOnDim) setOpen(false); });
  // Eventos do painel não vazam para os atalhos do jogo
  for (const type of ['keydown', 'keyup', 'keypress', 'click', 'dblclick', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'wheel']) {
    host.addEventListener(type, (e) => {
      if (type === 'keydown') onHotkey(e);
      e.stopPropagation();
    });
  }
  win.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false); return; }
    if (e.key !== 'Tab') return;
    // o Tab não sai da janela
    const list = [...win.querySelectorAll('button,input,select,[tabindex]')].filter((x) => !x.disabled && x.getAttribute('tabindex') !== '-1' && x.getClientRects().length);
    const first = list[0], last = list[list.length - 1], at = shadow.activeElement;
    if (e.shiftKey && (at === first || !win.contains(at))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (at === last || !win.contains(at))) { e.preventDefault(); first.focus(); }
  });

  function onHotkey(e) {
    if (e.key === 'Escape' && isOpen && !host.contains(e.target)) { setOpen(false); return; }
    if (!e.altKey || e.ctrlKey || e.metaKey || e.code !== 'KeyC' || e.repeat) return;
    const t = e.composedPath()[0];
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    setOpen(!isOpen);
  }
  function tabKeys(e) {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    const i = TABS.findIndex((t) => t[0] === S.ui.tab);
    const next = TABS[(i + step + TABS.length) % TABS.length][0];
    selectTab(next);
    shadow.getElementById('vc-tab-' + next).focus();
  }

  function place() {
    const w = innerWidth, ht = innerHeight;
    S.ui.left = Math.max(4, Math.min(S.ui.left, w - 52));
    S.ui.bottom = Math.max(4, Math.min(S.ui.bottom, ht - 52));
    fab.style.left = S.ui.left + 'px';
    fab.style.bottom = S.ui.bottom + 'px';
  }

  let drag = null, dragged = false;
  fab.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    drag = { x: e.clientX, y: e.clientY, left: S.ui.left, bottom: S.ui.bottom };
    dragged = false;
    fab.setPointerCapture(e.pointerId);
  });
  fab.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!dragged && Math.hypot(dx, dy) < 5) return;
    dragged = true;
    S.ui.left = drag.left + dx;
    S.ui.bottom = drag.bottom - dy;
    place();
  });
  const endDrag = () => { if (drag && dragged) saveUi(); drag = null; };
  fab.addEventListener('pointerup', endDrag);
  fab.addEventListener('pointercancel', endDrag);
  fab.addEventListener('click', () => { if (dragged) { dragged = false; return; } setOpen(!isOpen); });

  function setOpen(open) {
    if (open === isOpen) return;
    isOpen = open;
    dim.hidden = !open;
    fab.hidden = open;
    fab.setAttribute('aria-expanded', String(open));
    if (open) {
      clearOutline();
      hideToast();
      view = null;
      render();
      shadow.getElementById('vc-tab-' + S.ui.tab).focus({ preventScroll: true });
    } else {
      // o foco volta para o nosso botão, nunca para a página do jogo
      fab.focus({ preventScroll: true });
    }
    if (guide) guide.refresh();
  }
  function selectTab(id) {
    S.ui.tab = id;
    view = null;
    body.scrollTop = 0;
    render();
    saveUi();
  }
  const setUi = (k, v) => { S.ui[k] = v; saveUi(); render(); };

  function renderStatus() {
    if (!S.snap) { status.textContent = S.looked ? 'Sem save encontrado' : 'Lendo o save…'; return; }
    const x = VC.stageInfo(S.snap.cur);
    const age = Math.max(0, Math.round((Date.now() - S.snap.savedAt) / 1000));
    status.textContent = `${x ? `${x.diffName} ${x.world}-${x.phase}` : '—'} · ${VC.fmtNum(S.snap.gold)} de ouro · save lido há ${age < 120 ? age + ' s' : VC.fmtDur(age * 1000)}`;
  }

  function render() {
    if (!isOpen) return;
    renderStatus();
    for (const b of tablist.children) {
      const on = b.getAttribute('data-tab') === S.ui.tab;
      b.setAttribute('aria-selected', String(on));
      b.setAttribute('tabindex', on ? '0' : '-1');
    }
    body.setAttribute('aria-labelledby', 'vc-tab-' + S.ui.tab);
    if (!S.snap || !S.acc) {
      view = null;
      body.replaceChildren(panel(S.looked ? 'Sem dados' : 'Carregando',
        note(S.looked ? 'Nenhum save do Valor Idle encontrado ainda. Entre no jogo e aguarde alguns segundos.' : 'Lendo o save do jogo…')));
      return;
    }
    if (!view || view.tab !== S.ui.tab || view.key !== S.key) {
      const banner = h('div', { class: 'banner', role: 'status' });
      const content = h('div', { class: 'stack' });
      body.replaceChildren(h('h1', { text: TABS.find((t) => t[0] === S.ui.tab)[1] }), banner, content);
      view = Object.assign({ tab: S.ui.tab, key: S.key, banner }, views[S.ui.tab](content));
    }
    view.banner.hidden = !(Date.now() - S.snap.savedAt > VC.STALE_MS);
    view.banner.textContent = view.banner.hidden ? '' : `Jogo parado ou save antigo (último save: ${VC.fmtTime(S.snap.savedAt)}).`;
    if (view.update) view.update();
  }

  // recado pequeno depois de fechar a janela
  let toast = null;
  function hideToast() { if (toast) toast.remove(); toast = null; }
  function showToast(text) {
    hideToast();
    toast = h('div', { class: 'toast', role: 'status' }, h('p', { text }),
      h('button', { class: 'x', type: 'button', text: '×', 'aria-label': 'Fechar recado', onclick: () => { hideToast(); clearOutline(); } }));
    toast.style.right = '12px';
    toast.style.bottom = '12px';
    shadow.append(toast);
  }

  // ---------- início ----------
  async function start() {
    Object.assign(S.ui, await getStore('vc_ui'));
    // abas das versões anteriores
    const old = { agora: 'inicio', hoje: 'inicio', metas: 'evolucao', historico: 'evolucao', mais: 'evolucao' };
    if (S.ui.tab === 'mais' && S.ui.sub === 'ajustes') S.ui.tab = 'ajustes';
    if (old[S.ui.tab]) S.ui.tab = old[S.ui.tab];
    if (!TABS.some(([id]) => id === S.ui.tab)) S.ui.tab = 'inicio';
    delete S.ui.sub;
    delete S.ui.open;
    Object.assign(S.settings, await getStore('vc_settings'));
    Object.assign(S, {
      shadow, fab, render, selectTab, setOpen, setUi, saveUi, kits, mutate, notify, guard, recent, locked, getStore, setStore,
      outline, clearOutline, showToast, readSave, isOpen: () => isOpen, alive, OUTLINE_MS,
    });
    views = globalThis.VCViews(S);
    guide = S.guide = globalThis.VCGuide(S);
    S.move = globalThis.VCMove(S);
    document.documentElement.append(host);
    place();
    window.addEventListener('keydown', onHotkey);
    window.addEventListener('resize', () => { place(); if (view && view.resize) view.resize(); });
    chrome.runtime.onMessage.addListener((msg, sender, reply) => {
      if (!msg || dead) return;
      if (msg.type === 'toggle') setOpen(!isOpen);
      else if (msg.type === 'open') setOpen(true);
      else if (msg.type !== 'ping') return;
      reply({ ok: true });
    });
    chrome.runtime.sendMessage({ type: 'hello' }).catch(guard);
    await tick();
    await guide.load();
    pollTimer = setInterval(tick, POLL_MS);
    marketTimer = setInterval(() => { scanMarket().catch(guard); }, MARKET_MS);
    // cronômetros visíveis
    liveTimer = setInterval(() => {
      if (!alive()) return stop();
      if (!isOpen) return;
      renderStatus();
      if (view && view.tick) view.tick();
    }, 1000);
  }
  start().catch(guard);
})();
