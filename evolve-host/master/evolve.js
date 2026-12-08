// HG3ワード 進化ボタン（右下の名札と「？」）
// このファイルは evolve-host/master/evolve.js が原本。進化のたびに番人が上書きするので、ここを直しても戻る。
(() => {
  if (window.__hg3evolve) return;
  window.__hg3evolve = true;

  // ---- エラーを拾う（write.html の先頭で読み込まれるので、ほかのスクリプトのエラーも拾える）----
  const errors = [];
  const noteError = s => { errors.push(String(s).slice(0, 500)); ui && ui.showErrors(); };
  addEventListener('error', e => noteError(`${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`));
  addEventListener('unhandledrejection', e => noteError('Promise: ' + (e.reason && e.reason.message || e.reason)));

  let ui = null, port = null, busy = false, gen = null, ver = '', pending = '';
  const NOTICE = 'evolve-notice';  // 読み直しをまたいで、最後の報告（起こりうること・取り込みの結果）を見せる

  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; font-family: system-ui, "Yu Gothic UI", "Hiragino Sans", sans-serif; }
    .q { position: fixed; right: 18px; bottom: 18px; width: 44px; height: 44px; border-radius: 50%;
      border: 0; background: #222; color: #fff; font: bold 22px/44px system-ui; cursor: pointer; padding: 0;
      box-shadow: 0 4px 14px rgba(0,0,0,.35); transition: transform .15s; z-index: 2147483647; }
    .q:hover { transform: scale(1.08); }
    .q.busy { animation: spin 1.2s linear infinite; background: #c33; }
    .q .dot { position: absolute; top: -4px; right: -4px; width: 13px; height: 13px; border-radius: 50%;
      background: #f80; display: none; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .name { position: fixed; right: 70px; bottom: 26px; height: 28px; padding: 0 12px; border-radius: 14px;
      border: 0; cursor: pointer; background: rgba(34,34,34,.85); color: #fff; z-index: 2147483647;
      font: 600 12.5px/28px system-ui, "Yu Gothic UI", sans-serif; white-space: nowrap; letter-spacing: .03em;
      box-shadow: 0 2px 8px rgba(0,0,0,.25); }
    .name b { font-weight: 400; opacity: .75; margin-left: 6px; }
    .panel { position: fixed; right: 18px; bottom: 74px; width: min(460px, calc(100vw - 36px));
      max-height: calc(100vh - 100px); display: none; flex-direction: column; gap: 8px; padding: 14px;
      border-radius: 12px; background: #fff; color: #222; box-shadow: 0 10px 40px rgba(0,0,0,.35);
      font-size: 14px; z-index: 2147483647; }
    .panel.open { display: flex; }
    h1 { margin: 0; font-size: 14px; font-weight: 700; }
    h1 small { font-weight: 400; color: #888; margin-left: 6px; }
    textarea { width: 100%; min-height: 84px; resize: vertical; padding: 8px; border: 1px solid #ccc;
      border-radius: 8px; font-size: 14px; color: #222; background: #fff; }
    .row { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
    .row button { padding: 6px 12px; border-radius: 8px; border: 1px solid #ccc; background: #f6f6f6;
      color: #222; font-size: 13px; cursor: pointer; }
    .row button.primary { background: #222; color: #fff; border-color: #222; }
    .row button:disabled { opacity: .4; cursor: default; }
    .spacer { flex: 1; }
    .errs { display: none; font-size: 12px; color: #b50; }
    .note { font-size: 12px; color: #777; margin: 0; }
    .log { flex: 1; min-height: 60px; max-height: 40vh; overflow: auto; margin: 0; padding: 8px; border-radius: 8px;
      background: #111; color: #ddd; font: 12px/1.5 ui-monospace, Consolas, monospace; white-space: pre-wrap; }
    .log .tool { color: #8cf; } .log .error { color: #f88; } .log .sys { color: #8f8; }
    ol { display: none; max-height: 160px; overflow: auto; margin: 0; padding-left: 2.2em; font-size: 12px; }
    .log .risk { color: #fc6; }
    .update { display: none; padding: 8px 10px; border-radius: 8px; background: #fff4e0; color: #7a4a00; font-size: 13px; line-height: 1.5; }
    .update.on { display: block; }
    .update button { margin-top: 6px; padding: 5px 12px; border-radius: 8px; border: 1px solid #c80; background: #f90; color: #fff; font-size: 13px; cursor: pointer; }
    .row.sub button { padding: 4px 10px; font-size: 12px; }
  `;

  function build() {
    const host = document.createElement('hg3-evolve');
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = `<style>${CSS}</style>
      <button class="name" title="これまでの系譜">HG3ワード<b class="gen">…</b></button>
      <button class="q" title="HG3ワードを進化させる">？<span class="dot"></span></button>
      <div class="panel">
        <h1>HG3ワードをどう進化させますか？<small class="genlabel"></small></h1>
        <div class="update"><span class="updtext"></span><br><button class="updbtn">新しい版に取り込む</button></div>
        <textarea placeholder="例：デックの画面に、今日書いた文字数を出して"></textarea>
        <label class="errs"><input type="checkbox" class="senderr" checked> 発生中のエラー（<span class="errn">0</span>件）も伝えて直してもらう</label>
        <div class="row">
          <button class="primary go">進化させる（Ctrl+Enter）</button>
          <button class="cancel" disabled>中止</button>
          <span class="spacer"></span>
          <button class="undo" title="ひとつ前の世代に戻す">↶ 戻す</button>
          <button class="histbtn">系譜</button>
        </div>
        <div class="row sub">
          <button class="exportbtn" title="これまでの進化を、ほかの人も読み込めるファイルにする（ダウンロード フォルダー）">進化を書き出す</button>
          <button class="importbtn" title="ほかの人の進化パックを、いまの HG3ワードに当て直す">進化パックを読み込む</button>
          <input type="file" class="importfile" accept=".json,application/json" hidden>
        </div>
        <p class="note">進化が終わると画面を読み直します。書きかけの原稿は保存してから。</p>
        <ol start="0"></ol>
        <pre class="log"></pre>
      </div>`;
    const $ = s => root.querySelector(s);
    const els = {
      host, q: $('.q'), name: $('.name'), gen: $('.gen'), genlabel: $('.genlabel'), panel: $('.panel'),
      req: $('textarea'), go: $('.go'), cancel: $('.cancel'), undo: $('.undo'), histbtn: $('.histbtn'),
      hist: $('ol'), log: $('.log'), errs: $('.errs'), errn: $('.errn'), dot: $('.dot'), senderr: $('.senderr'),
      update: $('.update'), updtext: $('.updtext'), updbtn: $('.updbtn'),
      exportbtn: $('.exportbtn'), importbtn: $('.importbtn'), importfile: $('.importfile'),
    };
    els.log_ = (text, cls) => {
      const d = document.createElement('div');
      if (cls) d.className = cls;
      d.textContent = text;
      els.log.appendChild(d);
      els.log.scrollTop = els.log.scrollHeight;
    };
    els.showErrors = () => {
      els.errn.textContent = errors.length;
      els.errs.style.display = errors.length ? 'block' : 'none';
      els.dot.style.display = errors.length ? 'block' : 'none';
    };

    els.q.onclick = () => { els.panel.classList.toggle('open'); if (els.panel.classList.contains('open')) els.req.focus(); };
    els.name.onclick = () => { if (!els.panel.classList.contains('open')) els.q.click(); history(true); };
    els.req.addEventListener('keydown', e => {
      e.stopPropagation();  // HG3ワード側のショートカットに食われないように
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) els.go.click();
    });
    els.go.onclick = () => {
      const request = els.req.value.trim();
      if (!request || busy) return;
      els.log.textContent = '';
      post({ cmd: 'evolve', request, errors: els.senderr.checked ? errors : [] });
    };
    els.cancel.onclick = () => post({ cmd: 'cancel' });
    els.undo.onclick = () => { if (confirm('HG3ワードをひとつ前の世代に戻しますか？')) post({ cmd: 'undo' }); };
    els.histbtn.onclick = () => history(els.hist.style.display !== 'block');
    els.updbtn.onclick = () => {
      if (!confirm('これまでの進化を、新しい版の上に当て直します。\n機械的に当たらないものは Claude Code が作り直します（その分の利用枠を使います）。\n始めますか？')) return;
      els.log.textContent = '';
      post({ cmd: 'update' });
    };
    els.exportbtn.onclick = () => post({ cmd: 'export' });
    els.importbtn.onclick = () => els.importfile.click();
    els.importfile.onchange = async () => {
      const f = els.importfile.files[0];
      els.importfile.value = '';
      if (!f) return;
      if (!confirm(`「${f.name}」の進化を、いまの HG3ワードに当て直します。\nほかの人が作った変更です。中身（系譜とログ）を確かめ、気に入らなければ「戻す」で戻してください。\n始めますか？`)) return;
      els.log.textContent = '';
      post({ cmd: 'import', text: await f.text() });
    };
    return els;
  }

  function history(show) {
    if (!show) { ui.hist.style.display = 'none'; return; }
    post({ cmd: 'history' });
  }

  function setGen(n, v) {
    if (n != null) gen = n;
    if (v) ver = v;
    const label = gen == null ? '' : `第${gen}世代`;
    ui.gen.textContent = (ver ? `v${ver} ` : '') + label;
    ui.genlabel.textContent = label ? `いま${label}` : '';
  }
  function setBusy(b) {
    busy = b;
    ui.q.classList.toggle('busy', b);
    ui.go.disabled = b || !!pending; ui.undo.disabled = b || !!pending; ui.req.disabled = b; ui.cancel.disabled = !b;
    ui.updbtn.disabled = b; ui.exportbtn.disabled = b || !!pending; ui.importbtn.disabled = b || !!pending;
  }
  // writer フォルダーに新しい版が上書きされていたら、進化を取り込むよう促す
  function setPending(v) {
    pending = v || '';
    ui.update.classList.toggle('on', !!pending);
    ui.updtext.textContent = pending
      ? `HG3ワード ${pending} が上書きされています。これまでの「？」の進化を、新しい版に取り込みましょう。取り込むまで進化と「戻す」は休みます。`
      : '';
    if (pending) { ui.panel.classList.add('open'); ui.dot.style.display = 'block'; }
    setBusy(busy);
  }

  function connect() {
    try {
      port = chrome.runtime.connectNative('jp.ascii.writer_evolve');
    } catch (e) { return notInstalled(e.message); }
    port.onMessage.addListener(onMessage);
    port.onDisconnect.addListener(() => {
      const err = chrome.runtime.lastError && chrome.runtime.lastError.message;
      port = null;
      if (err && /not found|forbidden|見つかりません/i.test(err)) notInstalled(err);
      else if (busy) ui.log_('（進化ホストとの接続が切れました）', 'error');
    });
    port.postMessage({ cmd: 'status' });
  }
  function notInstalled(msg) {
    // 進化ホストを登録していない環境（ふつうに HG3ワードを使う人）では、名札も「？」も出さない
    ui.host.style.display = 'none';
    console.info('HG3ワード：進化ホストは未設定です（evolve-host/setup.cmd で登録できます）。', msg);
  }
  function post(msg) {
    if (!port) connect();
    if (port) port.postMessage(msg);
  }

  function reloadSoon(full) {
    // 読み直すとログが消えるので、最後の報告を取っておいて、読み直したあとに出す
    const lines = [...ui.log.children].slice(-60).map(d => ({ text: d.textContent, cls: d.className }));
    chrome.storage.local.set({ [NOTICE]: lines });
    setTimeout(async () => {
      if (full) {
        await chrome.storage.local.set({ 'evolve-reopen': true });
        chrome.runtime.reload();  // 拡張機能ごと読み直す。evolve-worker.js が write.html を開き直す
      } else {
        location.reload();
      }
    }, 1500);
  }

  function onMessage(m) {
    if (m.type === 'status') {
      ui.host.style.display = '';  // 進化ホストから返事があったので表示する
      if ('generation' in m) setGen(m.generation, m.version);
      if ('pendingUpdate' in m) setPending(m.pendingUpdate);
      setBusy(!!m.running);
      if (m.request) ui.log_('▶ ' + m.request, 'sys');
    } else if (m.type === 'log') {
      ui.log_(m.text, m.error ? 'error' : m.tool ? 'tool' : m.sys ? 'sys' : '');
    } else if (m.type === 'error') {
      ui.log_(m.text, 'error');
    } else if (m.type === 'history') {
      ui.hist.innerHTML = '';
      for (const l of m.log) { const li = document.createElement('li'); li.textContent = l; ui.hist.appendChild(li); }
      ui.hist.style.display = 'block';
      ui.hist.scrollTop = ui.hist.scrollHeight;
    } else if (m.type === 'done') {
      setBusy(false);
      if (m.generation != null) setGen(m.generation, m.version);
      if (!m.ok) { ui.log_('✖ 途中で止まりました。元の世代のままです。' + (m.error ? '\n' + m.error : ''), 'error'); return; }
      if (m.job) setPending('');
      if (!m.changed) { ui.log_('（変更はありませんでした）', 'sys'); return; }
      if (m.risks && !/^特になし/.test(m.risks.trim())) {
        ui.log_('⚠ 起こりうること\n' + m.risks, 'risk');
        ui.log_('気に入らなければ「↶ 戻す」で、ひとつ前の世代に戻せます。', 'risk');
      }
      ui.log_(m.undo ? `↶ 第${m.generation}世代に戻しました。読み直します…`
        : m.job ? `✔ ${m.job}：終わりました（いま第${m.generation}世代）。読み直します…`
        : `✔ 第${m.generation}世代になりました。読み直します…`, 'sys');
      if (!m.undo) ui.req.value = '';
      busy = true;  // 読み直すまでの間に二重に押させない
      reloadSoon(m.fullReload);
    }
  }

  addEventListener('beforeunload', e => { if (busy && ui && ui.q.classList.contains('busy')) { e.preventDefault(); e.returnValue = ''; } });

  function mount() {
    ui = build();
    ui.host.style.display = 'none';  // 進化ホストの返事を待ってから表示する
    document.documentElement.appendChild(ui.host);
    ui.showErrors();
    connect();
    chrome.storage.local.get(NOTICE).then(r => {
      const lines = r && r[NOTICE];
      if (!lines || !lines.length) return;
      chrome.storage.local.remove(NOTICE);
      for (const l of lines) ui.log_(l.text, l.cls);
      ui.panel.classList.add('open');
    }).catch(() => {});
    // HG3ワードが画面を作り直して名札が外れたら、付け直す
    new MutationObserver(() => {
      if (!ui.host.isConnected) document.documentElement.appendChild(ui.host);
    }).observe(document.documentElement, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', mount, { once: true });
  else mount();
})();
