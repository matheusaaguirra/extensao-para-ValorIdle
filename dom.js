// Ajudantes de tela (só dentro do nosso painel) e a folha de estilo. Nada aqui lê ou toca a página do jogo.
(function () {
  'use strict';
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'value' || k === 'checked') el[k] = v;
      else el.setAttribute(k, v);
    }
    for (const c of kids.flat(Infinity)) if (c !== null && c !== undefined && c !== false) el.append(c);
    return el;
  }
  const SVG = 'http://www.w3.org/2000/svg';
  function s(tag, attrs, text) {
    const el = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
    if (text !== undefined) el.textContent = text;
    return el;
  }
  // Só troca o conteúdo quando muda, para não perder foco nem cliques
  function fill(box, sig, build) {
    if (box.dataset.sig === sig) return;
    const root = box.getRootNode(), active = root.activeElement;
    const id = active && box.contains(active) ? active.getAttribute('data-id') : null;
    box.dataset.sig = sig;
    box.replaceChildren(...[build()].flat(Infinity).filter(Boolean));
    if (id) {
      const again = box.querySelector(`[data-id="${CSS.escape(id)}"]`);
      if (again) again.focus({ preventScroll: true });
    }
  }
  const btn = (text, onclick, props) => h('button', Object.assign({ class: 'btn', type: 'button', text, onclick }, props));
  const note = (text, cls) => h('p', { class: 'note' + (cls ? ' ' + cls : ''), text });
  const panel = (title, ...kids) => h('section', { class: 'box' }, title ? h('h3', { text: title }) : null, kids);
  const stat = (label, big, small, cls) => h('section', { class: 'stat' }, h('span', { class: 'lbl', text: label }),
    h('b', { class: 'big' + (cls ? ' ' + cls : ''), text: big }), small ? h('p', { class: 'note', text: small }) : null);
  const row = (label, value, cls) => h('div', { class: 'row' }, h('span', { text: label }), h('b', { text: value, class: cls }));

  const CSS_TEXT = `
:host{all:initial;color-scheme:dark}
*{box-sizing:border-box;margin:0;padding:0;font-family:"Segoe UI",system-ui,Roboto,sans-serif}
[hidden]{display:none!important}
:focus-visible{outline:3px solid #ffe08a;outline-offset:2px}
.fab{position:fixed;z-index:2147483000;width:48px;height:48px;border:3px double #e0b255;background:#10152c;color:#ffd873;font:700 16px Georgia,"Times New Roman",serif;cursor:pointer;touch-action:none;box-shadow:0 4px 16px #000a}
.dim{position:fixed;inset:0;z-index:2147483001;background:rgba(3,5,14,.72);display:flex;align-items:center;justify-content:center}
.win{width:min(1180px,calc(100vw - 32px));height:min(860px,calc(100vh - 32px));display:flex;flex-direction:column;background:#0d1125;color:#eef0f8;border:4px double #b98a3a;box-shadow:0 0 0 2px #05070f,0 24px 70px #000d;font-size:14.5px;line-height:1.5;overflow:hidden}
header{display:flex;align-items:center;gap:16px;flex-wrap:wrap;padding:12px 20px 8px;background:#151b38}
header h2{font:700 22px Georgia,"Times New Roman",serif;letter-spacing:.06em;color:#ffd873;text-transform:uppercase}
header h2 small{display:block;font:400 13px "Segoe UI",sans-serif;letter-spacing:0;text-transform:none;color:#b9bfda}
.status{flex:1;min-width:200px;color:#d8dcef;font-size:13.5px}
button.x{width:36px;height:36px;border:2px solid #b4584c;background:#5a1f22;color:#fff;font-size:22px;line-height:1;cursor:pointer}
[role=tablist]{display:flex;flex-wrap:wrap;gap:8px;padding:6px 20px 12px;background:#151b38;border-bottom:3px double #b98a3a}
[role=tab]{background:#0d1125;border:2px solid #6c5a33;color:#dfe2f3;padding:7px 18px;font-size:14.5px;font-weight:600;cursor:pointer}
[role=tab][aria-selected=true]{background:#7a5a1e;border-color:#ffd873;color:#fff6dc}
.body{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;padding:20px;scrollbar-width:thin;scrollbar-color:#7a5a1e #0d1125}
h1{font:700 21px Georgia,"Times New Roman",serif;color:#ffd873;text-transform:uppercase;letter-spacing:.05em;border:3px double #b98a3a;background:#151b38;display:inline-block;padding:6px 18px;margin-bottom:14px}
h3{font:700 16px Georgia,"Times New Roman",serif;color:#ffd873;letter-spacing:.03em;margin-bottom:8px}
h4{font-size:15px;margin-bottom:4px}
.stack>*+*{margin-top:18px}
.grid{display:grid;gap:14px;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));align-items:start}
.grid.stats{grid-template-columns:repeat(3,minmax(0,1fr));align-items:stretch}
.grid.tests .big{font-size:23px}
.box>.btn,p>.btn{margin-top:10px}
.box>.btn{margin-bottom:4px;margin-right:10px}
.box>.grid{margin-top:10px}
form .line+.line{margin-top:10px}
.grid.wide{grid-template-columns:repeat(auto-fill,minmax(330px,1fr))}
.box,.stat{background:#161d3a;border:3px double #5d6491;padding:14px 16px;min-width:0;overflow-wrap:anywhere}
.stat .lbl{display:block;font-size:13px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#c5cae6}
.stat .big{display:block;font-size:28px;line-height:1.25;font-variant-numeric:tabular-nums}
.big{font-size:28px;line-height:1.25}
.hero-num{font-size:34px;font-weight:700}
.advice{border:3px double #b98a3a;border-left-width:8px;border-left-style:solid;background:#1c1a2e;padding:14px 18px}
.advice ol{list-style:none}
.advice li{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;padding:6px 0}
.advice li+li{border-top:1px solid #4b4560}
.advice li span{flex:1;min-width:220px}
.row{display:flex;justify-content:space-between;gap:12px;padding:3px 0}
.row span{color:#c5cae6}
.row b{text-align:right;font-variant-numeric:tabular-nums}
.good{color:#8cf0ae}.warn{color:#ffc06b}
.note{color:#bcc1dc;font-size:13.5px;margin-top:4px}
.banner{background:#43290f;border:2px solid #ffc06b;padding:10px 14px;margin-bottom:14px;color:#ffe6c4}
button.btn,select,input[type=text],input[type=number]{background:#1f2750;color:#f2f3fa;border:2px solid #6b74a8;padding:7px 12px;font-size:14px}
button.btn{cursor:pointer;font-weight:600}
button.btn.primary{background:#e3b04b;border-color:#ffe09a;color:#1b1204;font-weight:700}
button.btn.big-btn{font-size:17px;padding:11px 24px}
button.btn[aria-pressed=true]{background:#7a5a1e;border-color:#ffd873;color:#fff6dc}
label.field{display:flex;flex-direction:column;gap:4px;color:#c5cae6;font-size:13.5px;min-width:0}
label.field select,label.field input{width:100%;min-width:0}
label.check{display:flex;gap:10px;align-items:flex-start;padding:5px 0;cursor:pointer}
input[type=checkbox]{accent-color:#e3b04b;width:17px;height:17px;flex:none;margin-top:2px}
.line{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-end}
.line>label.field{flex:1;min-width:140px;max-width:260px}
.choices{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}
.choices .btn{text-align:left;font-weight:400}
.choices .btn b{display:block;font-size:15px}
.choices .btn small{display:block;font-size:13px;opacity:.9}
.bar{height:10px;background:#2b3358;overflow:hidden;margin:6px 0}
.bar i{display:block;height:100%;background:#e3b04b}
.change{border-top:1px solid #454d7c;padding:8px 0}
.change .new{color:#fff;font-weight:600}
.change .old{color:#bcc1dc;font-size:13.5px}
.tag{display:inline-block;border:1px solid #d9716a;background:#4a1d24;color:#ffd6d2;font-size:12px;padding:0 6px;margin-left:6px;vertical-align:middle;font-weight:700}
.scroll{overflow-x:auto}
table{border-collapse:collapse;width:100%;font-size:14px}
th,td{text-align:left;padding:7px 8px;border-bottom:1px solid #454d7c}
th{color:#c5cae6;font-size:13px}
td.n,th.n{text-align:right;font-variant-numeric:tabular-nums}
.summary{font-size:17px;margin-bottom:8px}
svg{display:block;max-width:100%;touch-action:none}
svg text{fill:#bcc1dc;font-size:12px}
.hover{min-height:21px;text-align:center}
.guide,.toast{position:fixed;z-index:2147483002;width:370px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);overflow:auto;background:#10152c;color:#eef0f8;border:4px double #e0b255;box-shadow:0 10px 36px #000c;font-size:14px;line-height:1.45;padding:10px 14px 12px}
.guide .grip{display:flex;justify-content:space-between;gap:8px;align-items:center;cursor:move;touch-action:none;color:#ffd873;font-weight:700;margin-bottom:4px}
.guide .what{font-size:16px;font-weight:700}
.advice h4{margin-top:18px}
.advice .big{margin-top:10px}
.advice .acts{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}
.guide .acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.guide .acts .btn{padding:6px 10px;font-size:13.5px}
.guide .hint{margin-top:6px;color:#ff9beb;font-weight:600}
.toast{display:flex;gap:10px;align-items:flex-start}
.mark{position:fixed;z-index:2147482999;border:4px solid #ff2bd6;box-shadow:0 0 0 3px #000;pointer-events:none}
@media (max-width:720px){
.win{width:100vw;height:100vh;height:100dvh;border-width:0}
header{padding:8px 12px 4px;gap:8px}
header h2{font-size:18px;flex:1}
header .status{order:3;flex-basis:100%;min-width:0}
[role=tablist]{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));padding:4px 12px 8px;gap:6px}
[role=tab]{padding:5px 10px;font-size:13.5px}
.body{padding:12px}
.grid,.grid.wide,.grid.stats{grid-template-columns:minmax(0,1fr)}
.stat .big{font-size:24px}
}
`;

  globalThis.VCDom = { h, s, fill, btn, note, panel, stat, row, CSS_TEXT };
})();
