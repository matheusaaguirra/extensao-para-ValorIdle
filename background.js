'use strict';
// Só mostra notificações e leva o jogador até a aba do jogo. Sem rede.
const GAME_URL = 'https://valoridle.com.br/';

async function knownTabs() {
  const r = await chrome.storage.session.get('vc_tabs');
  return Array.isArray(r.vc_tabs) ? r.vc_tabs : [];
}
async function remember(tabId) {
  const list = (await knownTabs()).filter((id) => id !== tabId);
  list.unshift(tabId);
  await chrome.storage.session.set({ vc_tabs: list.slice(0, 10) });
}
async function send(tabId, msg) {
  try {
    const r = await chrome.tabs.sendMessage(tabId, msg);
    return !!(r && r.ok);
  } catch (e) {
    return false;
  }
}
async function focusTab(tabId) {
  const tab = await chrome.tabs.update(tabId, { active: true });
  if (tab && tab.windowId !== undefined) await chrome.windows.update(tab.windowId, { focused: true });
}
async function goToGame(preferred, openPanel) {
  const ids = [preferred, ...(await knownTabs())].filter((id) => Number.isInteger(id));
  for (const id of ids) {
    if (await send(id, { type: openPanel ? 'open' : 'ping' })) {
      await focusTab(id);
      return;
    }
  }
  await chrome.tabs.create({ url: GAME_URL });
}

chrome.runtime.onMessage.addListener((msg, sender) => {
  const tabId = sender.tab && sender.tab.id;
  if (!msg || !Number.isInteger(tabId)) return;
  if (msg.type === 'hello') remember(tabId);
  if (msg.type === 'notify') {
    // O id da aba vai dentro do id da notificação: sobrevive ao reinício do service worker.
    const id = `vc|${tabId}|${Date.now()}|${Math.random().toString(36).slice(2, 8)}`;
    chrome.notifications.create(id, {
      type: 'basic',
      iconUrl: chrome.runtime.getURL('icons/icon128.png'),
      title: String(msg.title || 'Companheiro para Valor Idle').slice(0, 100),
      message: String(msg.message || '').slice(0, 250),
      silent: true,
    });
  }
});

chrome.notifications.onClicked.addListener((id) => {
  const parts = String(id).split('|');
  if (parts[0] !== 'vc') return;
  chrome.notifications.clear(id);
  goToGame(Number(parts[1]), false).catch(() => {});
});

chrome.action.onClicked.addListener(async (tab) => {
  if (tab && Number.isInteger(tab.id) && (await send(tab.id, { type: 'toggle' }))) return;
  goToGame(undefined, true).catch(() => {});
});
