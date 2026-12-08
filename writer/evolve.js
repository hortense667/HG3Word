self.HG3EVOLVE_CONFIG = {"button":"tab","lang":"ja","name":"HG3 Word","nameJa":"HG3ワード","native":"jp.ascii.writer_evolve","side":"","transport":"native","worlds":""};
// HG3 Evolve — the name tag and the "?" button.
// This file comes from the hg3evolve engine. The engine writes it again after
// every evolution, so changes made here do not last.
//
// Settings come from self.HG3EVOLVE_CONFIG, which the engine puts in front of
// this file: { transport: "http" | "native", native: "host.name", name, nameJa, lang }.
(() => {
  const CFG = self.HG3EVOLVE_CONFIG || {};
  const REOPEN = 'hg3evolve-reopen';
  const NOTICE = 'hg3evolve-notice';

  // ---- in an extension's service worker: only reopen the page after a full reload ----
  // (importScripts('evolve.js') in the service worker), and a way out when the page no longer opens:
  // "Undo" on the right-click menu of the extension's icon
  if (typeof document === 'undefined') {
    if (!self.chrome || !chrome.storage) return;
    const wlang = CFG.lang || ((self.navigator && navigator.language || '').toLowerCase().startsWith('ja') ? 'ja' : 'en');
    const wname = (wlang === 'ja' && CFG.nameJa) || CFG.name || 'App';
    const MENU = 'hg3evolve-undo';
    const reopen = async () => {
      const r = await chrome.storage.local.get(REOPEN);
      if (!r || !r[REOPEN]) return;
      await chrome.storage.local.remove(REOPEN);
      chrome.tabs.create({ url: r[REOPEN] });
    };
    reopen().catch(() => {});
    if (CFG.native && chrome.contextMenus && chrome.runtime.sendNativeMessage) {
      const setup = async () => {
        let ready = false;
        try { ready = (await chrome.runtime.sendNativeMessage(CFG.native, { cmd: 'status', lang: wlang }))?.type === 'status'; } catch {}
        chrome.contextMenus.remove(MENU, () => {
          void chrome.runtime.lastError;
          if (ready) chrome.contextMenus.create({ id: MENU, contexts: ['action'],
            title: wlang === 'ja' ? `${wname}：ひとつ前の世代に戻す` : `${wname}: back one generation` });
        });
      };
      chrome.runtime.onInstalled.addListener(setup);
      chrome.runtime.onStartup.addListener(setup);
      chrome.contextMenus.onClicked.addListener(async info => {
        if (info.menuItemId !== MENU) return;
        let r = null;
        try { r = await chrome.runtime.sendNativeMessage(CFG.native, { cmd: 'undo', lang: wlang }); } catch {}
        if (r && r.ok) {
          const [tab] = await chrome.tabs.query({ url: chrome.runtime.getURL('*') }).catch(() => []);
          if (tab) await chrome.storage.local.set({ [REOPEN]: tab.url });
          chrome.runtime.reload();
        }
      });
    }
    return;
  }
  if (window.__hg3evolve) return;
  window.__hg3evolve = true;

  // the language: fixed by evolve.json, or chosen in the panel, or the browser's
  const LANGKEY = 'hg3evolve-lang';
  let chosen = null;
  try {
    const q = new URLSearchParams(location.search).get('lang');  // ?lang=ja / ?lang=en
    if (q === 'ja' || q === 'en') localStorage.setItem(LANGKEY, q);
    chosen = localStorage.getItem(LANGKEY);
  } catch {}
  const LANG = CFG.lang === 'ja' || CFG.lang === 'en' ? CFG.lang
    : chosen === 'ja' || chosen === 'en' ? chosen
    : (navigator.language || '').toLowerCase().startsWith('ja') ? 'ja' : 'en';
  const WORLDS = !!CFG.worlds;
  const NAME = (LANG === 'ja' && CFG.nameJa) || CFG.name || 'App';
  const NATIVE = CFG.transport === 'native';
  const MODE = ['tab', 'button', 'hidden'].includes(CFG.button) ? CFG.button : 'tab';
  const LEFT = CFG.side === 'left';
  const PIN = 'hg3evolve-pin';

  const TEXT = {
    en: {
      history: 'History so far', evolveTitle: `Evolve ${NAME}`,
      ask: `How should ${NAME} evolve?`, now: g => `now generation ${g}`, gen: g => `gen ${g}`,
      placeholder: 'e.g. Show today\'s word count at the top',
      sendErrors: n => `Also send the current errors (${n}) and have them fixed`,
      go: 'Evolve (Ctrl+Enter)', cancel: 'Stop', undo: '↶ Undo', undoTip: 'Go back one generation', hist: 'History',
      export: 'Export evolutions', exportTip: 'Save the evolutions so far as a file others can load (Downloads folder)',
      import: 'Load an evolution pack', importTip: `Apply someone else's evolution pack to this ${NAME}`,
      note: 'The page reloads when an evolution is done. Save your work first.',
      pin: 'Always show the button (otherwise it hides at the edge; Ctrl+Shift+? opens this)',
      share: 'Export this app', shareTip: 'Save the app as it is now as a zip to hand to others (Downloads folder)',
      update: 'Carry over to the new version',
      confirmUndo: `Take ${NAME} back one generation?`,
      confirmUpdate: 'Your evolutions will be redone on top of the new version.\nThose that do not fit as they are will be redone by Claude Code (this uses your plan).\nStart?',
      confirmImport: f => `Apply the evolutions in "${f}" to this ${NAME}.\nThese are changes someone else made. Check the history and the log; if you do not like the result, use "Undo".\nStart?`,
      pending: v => `${NAME} ${v} was copied over this one. Carry your "?" evolutions over to the new version. Evolving and Undo wait until then.`,
      lost: '(Lost the connection to the engine)',
      stopped: '✖ Stopped. Still the same generation as before.',
      noChange: '(Nothing was changed)',
      risks: '⚠ What could go wrong', risksUndo: 'If you do not like it, "↶ Undo" takes you back one generation.',
      undone: g => `↶ Back to generation ${g}. Reloading…`,
      jobDone: (j, g) => `✔ ${j}: done (now generation ${g}). Reloading…`,
      evolved: g => `✔ This is generation ${g}. Reloading…`,
      other: '日本語', saveAs: 'Save as…', worlds: 'Worlds', newWorld: '+ New',
      askName: 'Name for this world:', confirmNew: 'Start a new world from Generation 0?\n(The world open now is kept if it has a name.)',
      confirmDelete: n => `Delete the world "${n}"?`, open: 'Open', del: 'Delete', unnamed: '(not saved)',
      noWorlds: 'No saved worlds yet.', switched: n => `Opened ${n ? '"' + n + '"' : 'a new world'}. Reloading…`,
      noRisk: /^(none|nothing|n\/a)/i,
    },
    ja: {
      history: 'これまでの系譜', evolveTitle: `${NAME}を進化させる`,
      ask: `${NAME}をどう進化させますか？`, now: g => `いま第${g}世代`, gen: g => `第${g}世代`,
      placeholder: '例：画面の上に、今日書いた文字数を出して',
      sendErrors: n => `発生中のエラー（${n}件）も伝えて直してもらう`,
      go: '進化させる（Ctrl+Enter）', cancel: '中止', undo: '↶ 戻す', undoTip: 'ひとつ前の世代に戻す', hist: '系譜',
      export: '進化を書き出す', exportTip: 'これまでの進化を、ほかの人も読み込めるファイルにする（ダウンロード フォルダー）',
      import: '進化パックを読み込む', importTip: `ほかの人の進化パックを、いまの${NAME}に当て直す`,
      note: '進化が終わると画面を読み直します。作業中のものは保存してから。',
      pin: 'ボタンをいつも出しておく（オフなら端に隠れます。Ctrl+Shift+? でも開けます）',
      share: 'アプリを書き出す', shareTip: 'いまのアプリを zip にして、ほかの人に渡せるようにする（ダウンロード フォルダー）',
      update: '新しい版に取り込む',
      confirmUndo: `${NAME}をひとつ前の世代に戻しますか？`,
      confirmUpdate: 'これまでの進化を、新しい版の上に当て直します。\n機械的に当たらないものは Claude Code が作り直します（その分の利用枠を使います）。\n始めますか？',
      confirmImport: f => `「${f}」の進化を、いまの${NAME}に当て直します。\nほかの人が作った変更です。中身（系譜とログ）を確かめ、気に入らなければ「戻す」で戻してください。\n始めますか？`,
      pending: v => `${NAME} ${v} が上書きされています。これまでの「？」の進化を、新しい版に取り込みましょう。取り込むまで進化と「戻す」は休みます。`,
      lost: '（エンジンとの接続が切れました）',
      stopped: '✖ 途中で止まりました。元の世代のままです。',
      noChange: '（変更はありませんでした）',
      risks: '⚠ 起こりうること', risksUndo: '気に入らなければ「↶ 戻す」で、ひとつ前の世代に戻せます。',
      undone: g => `↶ 第${g}世代に戻しました。読み直します…`,
      jobDone: (j, g) => `✔ ${j}：終わりました（いま第${g}世代）。読み直します…`,
      evolved: g => `✔ 第${g}世代になりました。読み直します…`,
      other: 'English', saveAs: '名前を付けて保存', worlds: 'ワールド', newWorld: '＋ 新規',
      askName: 'このワールドの名前：', confirmNew: '第0世代から新しいワールドを始めますか？\n（いまのワールドは、名前が付いていれば残ります）',
      confirmDelete: n => `ワールド「${n}」を削除しますか？`, open: '開く', del: '削除', unnamed: '（未保存）',
      noWorlds: '保存したワールドはまだありません。', switched: n => `${n ? '「' + n + '」' : '新しいワールド'}を開きました。読み直します…`,
      noRisk: /^(特になし|なし)/,
    },
  }[LANG];

  // ---- catch errors (load this script first in the page to catch the others' errors too) ----
  const errors = [];
  const noteError = s => { errors.push(String(s).slice(0, 500)); if (ui) ui.showErrors(); };
  addEventListener('error', e => noteError(`${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`));
  addEventListener('unhandledrejection', e => noteError('Promise: ' + (e.reason && e.reason.message || e.reason)));

  let ui = null, busy = false, gen = null, ver = '', pending = '', hovered = false, pinned = MODE === 'button';

  function isOpen() { return ui && ui.panel.classList.contains('open'); }
  function toggle(open = !isOpen()) {
    if (!ui) return;
    ui.panel.classList.toggle('open', open);
    if (open) ui.req.focus();
    updateDock();
  }
  // "tab": a sliver at the edge until needed; "hidden": nothing until opened; "button": always shown
  function updateDock() {
    if (!ui) return;
    const needed = isOpen() || busy || !!pending;
    ui.dock.classList.toggle('gone', MODE === 'hidden' && !pinned && !needed);
    ui.dock.classList.toggle('tucked', MODE !== 'hidden' && !pinned && !needed && !hovered);
  }
  // for the app: a menu item can call HG3Evolve.open()
  window.HG3Evolve = { open: () => toggle(true), close: () => toggle(false), toggle: () => toggle() };
  addEventListener('keydown', e => {
    if (e.ctrlKey && e.shiftKey && (e.key === '?' || e.code === 'Slash')) { e.preventDefault(); toggle(); }
  }, true);

  // ---- storage that survives the reload ----
  const store = {
    async get(k) {
      if (NATIVE && self.chrome && chrome.storage) return (await chrome.storage.local.get(k))[k];
      try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; }
    },
    async set(k, v) {
      if (NATIVE && self.chrome && chrome.storage) return chrome.storage.local.set({ [k]: v });
      try { localStorage.setItem(k, JSON.stringify(v)); } catch {}
    },
    async remove(k) {
      if (NATIVE && self.chrome && chrome.storage) return chrome.storage.local.remove(k);
      try { localStorage.removeItem(k); } catch {}
    },
  };

  // ---- the way to the engine: Native Messaging (extensions) or HTTP (served pages) ----
  let port = null, events = null;
  function connect() {
    if (NATIVE) {
      try { port = chrome.runtime.connectNative(CFG.native); } catch (e) { return notInstalled(e.message); }
      port.onMessage.addListener(onMessage);
      port.onDisconnect.addListener(() => {
        const err = chrome.runtime.lastError && chrome.runtime.lastError.message;
        port = null;
        if (err && /not found|forbidden|見つかりません/i.test(err)) notInstalled(err);
        else if (busy) ui.log_(TEXT.lost, 'error');
      });
    } else {
      events = new EventSource('/__hg3evolve/events');
      events.onmessage = e => { try { onMessage(JSON.parse(e.data)); } catch {} };
      events.onerror = () => { if (busy) ui.log_(TEXT.lost, 'error'); };
    }
    post({ cmd: 'status' });
  }
  function post(msg) {
    msg.lang = LANG;
    if (NATIVE) {
      if (!port) connect();
      if (port) port.postMessage(msg);
      return;
    }
    if (!events) return connect();
    fetch('/__hg3evolve/cmd', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'X-HG3-Evolve': '1' }, body: JSON.stringify(msg),
    }).catch(e => ui.log_(TEXT.lost + ' ' + e.message, 'error'));
  }
  function notInstalled(msg) {
    // the engine is not set up here (an ordinary user): no name tag, no "?"
    ui.host.style.display = 'none';
    console.info('HG3 Evolve: the engine is not set up (hg3evolve install-native).', msg);
  }

  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; font-family: system-ui, "Yu Gothic UI", "Hiragino Sans", sans-serif; }
    .dock { position: fixed; right: 18px; bottom: 18px; display: flex; align-items: center; gap: 8px;
      z-index: 2147483647; transition: transform .25s ease, opacity .25s ease; }
    .dock.left { right: auto; left: 18px; flex-direction: row-reverse; }
    /* tucked: only a sliver of the "?" peeks out at the edge of the window */
    .dock.tucked { transform: translateX(calc(100% + 18px - 9px)); opacity: .85; }
    /* a thin light ring, so the sliver shows on dark pages as well as light ones */
    .dock.tucked .q { box-shadow: 0 0 0 2px rgba(255,255,255,.9), 0 0 0 3px rgba(0,0,0,.25), 0 2px 8px rgba(0,0,0,.35); }
    .dock.left.tucked { transform: translateX(calc(-100% - 18px + 9px)); }
    .dock.gone { display: none; }
    .dock.tucked .name { display: none; }
    .q { position: relative; width: 44px; height: 44px; border-radius: 50%; flex: none;
      border: 0; background: #222; color: #fff; font: bold 22px/44px system-ui; cursor: pointer; padding: 0;
      box-shadow: 0 4px 14px rgba(0,0,0,.35); transition: transform .15s; }
    .dock:not(.tucked) .q:hover { transform: scale(1.08); }
    .q.busy { animation: spin 1.2s linear infinite; background: #c33; }
    .q .dot { position: absolute; top: -4px; right: -4px; width: 13px; height: 13px; border-radius: 50%;
      background: #f80; display: none; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .name { height: 28px; padding: 0 12px; border-radius: 14px;
      border: 0; cursor: pointer; background: rgba(34,34,34,.85); color: #fff;
      font: 600 12.5px/28px system-ui, "Yu Gothic UI", sans-serif; white-space: nowrap; letter-spacing: .03em;
      box-shadow: 0 2px 8px rgba(0,0,0,.25); }
    .name b { font-weight: 400; opacity: .75; margin-left: 6px; }
    .panel { position: fixed; right: 18px; bottom: 74px; width: min(460px, calc(100vw - 36px));
      max-height: calc(100vh - 100px); display: none; flex-direction: column; gap: 8px; padding: 14px;
      border-radius: 12px; background: #fff; color: #222; box-shadow: 0 10px 40px rgba(0,0,0,.35);
      font-size: 14px; z-index: 2147483647; }
    .panel.left { right: auto; left: 18px; }
    .panel.open { display: flex; }
    .pin { font-size: 12px; color: #777; }
    .lang { float: right; border: 0; background: none; color: #36c; font-size: 12px; cursor: pointer; padding: 0; }
    .worldrow { display: none; } .worldrow.on { display: flex; }
    .wname { font-size: 12px; color: #555; }
    .wlist { display: none; max-height: 160px; overflow: auto; margin: 0; padding: 0; list-style: none; font-size: 13px;
      border: 1px solid #eee; border-radius: 8px; }
    .wlist li { display: flex; gap: 6px; align-items: center; padding: 4px 8px; border-bottom: 1px solid #f2f2f2; }
    .wlist li.cur { background: #f4f8ff; } .wlist li span { flex: 1; } .wlist li small { color: #999; }
    .wlist button { padding: 2px 8px; border-radius: 6px; border: 1px solid #ccc; background: #f6f6f6; font-size: 12px; cursor: pointer; }
    h1 { margin: 0; font-size: 14px; font-weight: 700; }
    h1 small { font-weight: 400; color: #888; margin-left: 6px; }
    textarea { width: 100%; min-height: 84px; resize: vertical; padding: 8px; border: 1px solid #ccc;
      border-radius: 8px; font-size: 14px; color: #222; background: #fff; }
    .row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
    .row button { padding: 6px 12px; border-radius: 8px; border: 1px solid #ccc; background: #f6f6f6;
      color: #222; font-size: 13px; cursor: pointer; }
    .row button.primary { background: #222; color: #fff; border-color: #222; }
    .row button:disabled { opacity: .4; cursor: default; }
    .row.sub button { padding: 4px 10px; font-size: 12px; }
    .spacer { flex: 1; }
    .errs { display: none; font-size: 12px; color: #b50; }
    .note { font-size: 12px; color: #777; margin: 0; }
    .log { flex: 1; min-height: 60px; max-height: 40vh; overflow: auto; margin: 0; padding: 8px; border-radius: 8px;
      background: #111; color: #ddd; font: 12px/1.5 ui-monospace, Consolas, monospace; white-space: pre-wrap; }
    .log .tool { color: #8cf; } .log .error { color: #f88; } .log .sys { color: #8f8; } .log .risk { color: #fc6; }
    ol { display: none; max-height: 160px; overflow: auto; margin: 0; padding-left: 2.2em; font-size: 12px; }
    .update { display: none; padding: 8px 10px; border-radius: 8px; background: #fff4e0; color: #7a4a00; font-size: 13px; line-height: 1.5; }
    .update.on { display: block; }
    .update button { margin-top: 6px; padding: 5px 12px; border-radius: 8px; border: 1px solid #c80; background: #f90; color: #fff; font-size: 13px; cursor: pointer; }
  `;

  function build() {
    const host = document.createElement('hg3-evolve');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${CSS}</style>
      <div class="dock">
        <button class="name"><span class="nm"></span><b class="gen">…</b></button>
        <button class="q">?<span class="dot"></span></button>
      </div>
      <div class="panel">
        <h1><span class="ask"></span><small class="genlabel"></small><button class="lang"></button></h1>
        <div class="row sub worldrow">
          <span class="wname"></span><span class="spacer"></span>
          <button class="saveas"></button><button class="worldsbtn"></button><button class="newworld"></button>
        </div>
        <ul class="wlist"></ul>
        <div class="update"><span class="updtext"></span><br><button class="updbtn"></button></div>
        <textarea></textarea>
        <label class="errs"><input type="checkbox" class="senderr" checked> <span class="errtext"></span></label>
        <div class="row">
          <button class="primary go"></button>
          <button class="cancel" disabled></button>
          <span class="spacer"></span>
          <button class="undo"></button>
          <button class="histbtn"></button>
        </div>
        <div class="row sub">
          <button class="exportbtn"></button>
          <button class="importbtn"></button>
          <button class="sharebtn"></button>
          <input type="file" class="importfile" accept=".json,application/json" hidden>
        </div>
        <p class="note"></p>
        <label class="pin"><input type="checkbox" class="pinbox"> <span class="pintext"></span></label>
        <ol start="0"></ol>
        <pre class="log"></pre>
      </div>`;
    const $ = s => root.querySelector(s);
    const els = {
      host, dock: $('.dock'), pinbox: $('.pinbox'), sharebtn: $('.sharebtn'), q: $('.q'), name: $('.name'), gen: $('.gen'), genlabel: $('.genlabel'), panel: $('.panel'),
      req: $('textarea'), go: $('.go'), cancel: $('.cancel'), undo: $('.undo'), histbtn: $('.histbtn'),
      hist: $('ol'), log: $('.log'), errs: $('.errs'), errtext: $('.errtext'), dot: $('.dot'), senderr: $('.senderr'),
      update: $('.update'), updtext: $('.updtext'), updbtn: $('.updbtn'),
      exportbtn: $('.exportbtn'), importbtn: $('.importbtn'), importfile: $('.importfile'),
    };
    $('.nm').textContent = NAME;
    els.name.title = TEXT.history;
    els.q.title = TEXT.evolveTitle;
    $('.ask').textContent = TEXT.ask;
    const langBtn = $('.lang');
    if (CFG.lang === 'ja' || CFG.lang === 'en') langBtn.style.display = 'none';
    langBtn.textContent = TEXT.other;
    langBtn.onclick = () => { try { localStorage.setItem(LANGKEY, LANG === 'ja' ? 'en' : 'ja'); } catch {} location.reload(); };
    els.wname = $('.wname'); els.wlist = $('.wlist');
    els.saveas = $('.saveas'); els.worldsbtn = $('.worldsbtn'); els.newworld = $('.newworld');
    $('.worldrow').classList.toggle('on', WORLDS);
    els.saveas.textContent = TEXT.saveAs; els.worldsbtn.textContent = TEXT.worlds; els.newworld.textContent = TEXT.newWorld;
    els.saveas.onclick = () => {
      const n = prompt(TEXT.askName, world || '');
      if (n && n.trim()) post({ cmd: 'worldSave', name: n.trim() });
    };
    els.worldsbtn.onclick = () => {
      if (els.wlist.style.display === 'block') { els.wlist.style.display = 'none'; return; }
      post({ cmd: 'worlds' });
    };
    els.newworld.onclick = () => { if (confirm(TEXT.confirmNew)) post({ cmd: 'worldNew' }); };
    els.req.placeholder = TEXT.placeholder;
    els.go.textContent = TEXT.go;
    els.cancel.textContent = TEXT.cancel;
    els.undo.textContent = TEXT.undo; els.undo.title = TEXT.undoTip;
    els.histbtn.textContent = TEXT.hist;
    els.exportbtn.textContent = TEXT.export; els.exportbtn.title = TEXT.exportTip;
    els.importbtn.textContent = TEXT.import; els.importbtn.title = TEXT.importTip;
    els.updbtn.textContent = TEXT.update;
    els.sharebtn.textContent = TEXT.share; els.sharebtn.title = TEXT.shareTip;
    $('.pintext').textContent = TEXT.pin;
    if (LEFT) { els.dock.classList.add('left'); els.panel.classList.add('left'); }
    $('.note').textContent = TEXT.note;

    els.log_ = (text, cls) => {
      const d = document.createElement('div');
      if (cls) d.className = cls;
      d.textContent = text;
      els.log.appendChild(d);
      els.log.scrollTop = els.log.scrollHeight;
    };
    els.showErrors = () => {
      els.errtext.textContent = TEXT.sendErrors(errors.length);
      els.errs.style.display = errors.length ? 'block' : 'none';
      els.dot.style.display = errors.length || pending ? 'block' : 'none';
    };

    els.q.onclick = () => toggle();
    // tucked at the edge: comes out while the pointer is on it
    let leaveTimer = 0;
    els.dock.addEventListener('mouseenter', () => { clearTimeout(leaveTimer); hovered = true; updateDock(); });
    els.dock.addEventListener('mouseleave', () => { leaveTimer = setTimeout(() => { hovered = false; updateDock(); }, 700); });
    els.pinbox.onchange = () => { pinned = els.pinbox.checked; store.set(PIN, pinned); updateDock(); };
    els.sharebtn.onclick = () => post({ cmd: 'share' });
    els.name.onclick = () => { if (!els.panel.classList.contains('open')) els.q.click(); showHistory(true); };
    els.req.addEventListener('keydown', e => {
      e.stopPropagation();  // keep the app's own shortcuts from taking the keys
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) els.go.click();
    });
    els.go.onclick = () => {
      const request = els.req.value.trim();
      if (!request || busy) return;
      els.log.textContent = '';
      post({ cmd: 'evolve', request, errors: els.senderr.checked ? errors : [] });
    };
    els.cancel.onclick = () => post({ cmd: 'cancel' });
    els.undo.onclick = () => { if (confirm(TEXT.confirmUndo)) post({ cmd: 'undo' }); };
    els.histbtn.onclick = () => showHistory(els.hist.style.display !== 'block');
    els.updbtn.onclick = () => {
      if (!confirm(TEXT.confirmUpdate)) return;
      els.log.textContent = '';
      post({ cmd: 'update' });
    };
    els.exportbtn.onclick = () => post({ cmd: 'export' });
    els.importbtn.onclick = () => els.importfile.click();
    els.importfile.onchange = async () => {
      const f = els.importfile.files[0];
      els.importfile.value = '';
      if (!f || !confirm(TEXT.confirmImport(f.name))) return;
      els.log.textContent = '';
      post({ cmd: 'import', text: await f.text() });
    };
    return els;
  }

  function showHistory(show) {
    if (!show) { ui.hist.style.display = 'none'; return; }
    post({ cmd: 'history' });
  }
  let world = '';
  function setWorld(w) {
    world = w || '';
    if (!WORLDS) return;
    ui.wname.textContent = `${TEXT.worlds}: ${world || TEXT.unnamed}`;
    ui.name.querySelector('.nm').textContent = world ? `${NAME} · ${world}` : NAME;
  }
  function showWorlds(list) {
    const ul = ui.wlist;
    ul.innerHTML = '';
    if (!list.length) { const li = document.createElement('li'); li.textContent = TEXT.noWorlds; ul.appendChild(li); }
    for (const w of list) {
      const li = document.createElement('li');
      if (w.name === world) li.className = 'cur';
      const s = document.createElement('span'); s.textContent = w.name;
      const g = document.createElement('small'); g.textContent = TEXT.gen(w.generation);
      const o = document.createElement('button'); o.textContent = TEXT.open;
      o.disabled = busy || w.name === world;
      o.onclick = () => post({ cmd: 'worldOpen', name: w.name });
      const d = document.createElement('button'); d.textContent = TEXT.del;
      d.disabled = busy;
      d.onclick = () => { if (confirm(TEXT.confirmDelete(w.name))) post({ cmd: 'worldDelete', name: w.name }); };
      li.append(s, g, o, d);
      ul.appendChild(li);
    }
    ul.style.display = 'block';
  }
  function setGen(n, v) {
    if (n != null) gen = n;
    if (v) ver = v;
    ui.gen.textContent = (ver ? `v${ver} ` : '') + (gen == null ? '' : TEXT.gen(gen));
    ui.genlabel.textContent = gen == null ? '' : TEXT.now(gen);
  }
  function setBusy(b) {
    busy = b;
    ui.q.classList.toggle('busy', b);
    ui.go.disabled = b || !!pending; ui.undo.disabled = b || !!pending; ui.req.disabled = b; ui.cancel.disabled = !b;
    ui.updbtn.disabled = b; ui.exportbtn.disabled = b || !!pending; ui.importbtn.disabled = b || !!pending;
    ui.sharebtn.disabled = b || !!pending;
    ui.saveas.disabled = b || !!pending; ui.worldsbtn.disabled = b || !!pending; ui.newworld.disabled = b || !!pending;
    updateDock();
  }
  // a new version was copied over the app: ask to carry the evolutions over
  function setPending(v) {
    pending = v || '';
    ui.update.classList.toggle('on', !!pending);
    ui.updtext.textContent = pending ? TEXT.pending(pending) : '';
    if (pending) toggle(true);
    ui.showErrors();
    setBusy(busy);
  }

  function reloadSoon(full) {
    // the reload clears the log: keep the last report and show it again afterwards
    const lines = [...ui.log.children].slice(-60).map(d => ({ text: d.textContent, cls: d.className }));
    store.set(NOTICE, lines);
    setTimeout(async () => {
      if (full && NATIVE && self.chrome && chrome.runtime && chrome.runtime.reload) {
        await store.set(REOPEN, location.href);  // the service worker (importScripts of this file) opens it again
        chrome.runtime.reload();
      } else {
        location.reload();
      }
    }, 1500);
  }

  function onMessage(m) {
    if (m.type === 'status') {
      ui.host.style.display = '';  // the engine answered: show the name tag
      if (m.name) ui.name.querySelector('.nm').textContent = m.name;
      if ('world' in m) setWorld(m.world);
      if ('generation' in m) setGen(m.generation, m.version);
      if ('pendingUpdate' in m) setPending(m.pendingUpdate);
      setBusy(!!m.running);
      if (m.request) ui.log_('▶ ' + m.request, 'sys');
    } else if (m.type === 'log') {
      ui.log_(m.text, m.error ? 'error' : m.tool ? 'tool' : m.sys ? 'sys' : '');
    } else if (m.type === 'error') {
      ui.log_(m.text, 'error');
    } else if (m.type === 'worlds') {
      setWorld(m.current);
      showWorlds(m.worlds || []);
    } else if (m.type === 'history') {
      ui.hist.innerHTML = '';
      for (const l of m.log) { const li = document.createElement('li'); li.textContent = l; ui.hist.appendChild(li); }
      ui.hist.style.display = 'block';
      ui.hist.scrollTop = ui.hist.scrollHeight;
    } else if (m.type === 'done') {
      setBusy(false);
      if (m.generation != null) setGen(m.generation, m.version);
      if (!m.ok) { ui.log_(TEXT.stopped + (m.error ? '\n' + m.error : ''), 'error'); return; }
      if (m.job) setPending('');
      if (!m.changed) { ui.log_(TEXT.noChange, 'sys'); return; }
      if (m.risks && !TEXT.noRisk.test(m.risks.trim())) {
        ui.log_(TEXT.risks + '\n' + m.risks, 'risk');
        ui.log_(TEXT.risksUndo, 'risk');
      }
      if (m.switched) {
        ui.log_(TEXT.switched(m.world), 'sys');
        busy = true;
        reloadSoon(m.fullReload);
        return;
      }
      ui.log_(m.undo ? TEXT.undone(m.generation) : m.job ? TEXT.jobDone(m.job, m.generation) : TEXT.evolved(m.generation), 'sys');
      if (!m.undo) ui.req.value = '';
      busy = true;  // no second press before the reload
      reloadSoon(m.fullReload);
    }
  }

  addEventListener('beforeunload', e => {
    if (busy && ui && ui.q.classList.contains('busy')) { e.preventDefault(); e.returnValue = ''; }
  });

  function mount() {
    ui = build();
    ui.host.style.display = 'none';  // shown when the engine answers
    document.documentElement.appendChild(ui.host);
    ui.showErrors();
    store.get(PIN).then(v => { if (v != null && MODE !== 'button') pinned = !!v; ui.pinbox.checked = pinned; updateDock(); }).catch(() => {});
    updateDock();
    connect();
    store.get(NOTICE).then(lines => {
      if (!lines || !lines.length) return;
      store.remove(NOTICE);
      for (const l of lines) ui.log_(l.text, l.cls);
      toggle(true);
    }).catch(() => {});
    // if the app rebuilds the page and drops the name tag, put it back
    new MutationObserver(() => {
      if (!ui.host.isConnected) document.documentElement.appendChild(ui.host);
    }).observe(document.documentElement, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
