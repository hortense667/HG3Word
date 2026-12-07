// HG3ワード 進化用の裏方（worker.js の1行目で importScripts される）
// 原本は evolve-host/master/evolve-worker.js。進化のたびに番人が上書きする。

// アイコンの右クリックメニュー「ひとつ前の世代に戻す」＝画面が壊れたときの非常口
chrome.runtime.onInstalled.addListener(async () => {
  // 進化ホストを登録している環境でだけメニューを出す
  let ready = false;
  try { ready = (await chrome.runtime.sendNativeMessage('jp.ascii.writer_evolve', { cmd: 'status' }))?.type === 'status'; } catch {}
  chrome.contextMenus.removeAll(() => {
    if (ready) chrome.contextMenus.create({ id: 'hg3-evolve-undo', title: 'HG3ワード：ひとつ前の世代に戻す', contexts: ['action'] });
  });
  // 拡張機能ごと読み直した直後なら、書く画面を開き直す
  const { 'evolve-reopen': reopen } = await chrome.storage.local.get('evolve-reopen');
  if (reopen) {
    await chrome.storage.local.remove('evolve-reopen');
    chrome.tabs.create({ url: chrome.runtime.getURL('write.html') });
  }
});

chrome.contextMenus.onClicked.addListener(async info => {
  if (info.menuItemId !== 'hg3-evolve-undo') return;
  let r;
  try {
    r = await chrome.runtime.sendNativeMessage('jp.ascii.writer_evolve', { cmd: 'undo' });
  } catch (e) {
    r = { type: 'error', text: String(e && e.message || e) };
  }
  if (r && r.type === 'done') {
    await chrome.storage.local.set({ 'evolve-reopen': true });
    chrome.runtime.reload();
  } else {
    console.warn('HG3ワード：戻せませんでした', r);
  }
});
