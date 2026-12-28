globalThis.writerWorkspace=function({miniRoot,articleIndex,switchDraft,ui,edit,blocks,snapshot,modal,msg,selection,listener,revision,available,article}){
  const q=s=>ui.querySelector(s),header=q('header'),nav=q('nav'),scroll=q('#scroll');
  function make(tag,text){const el=document.createElement(tag);if(text)el.textContent=text;return el;}
  function button(text,fn){const b=make('button',text);b.type='button';b.onclick=fn;return b;}
  const style=make('style');
  style.textContent=`
    :host([data-theme="paper"]){
      --hg-paper:#fff9e9;--hg-panel:#f0e6cf;--hg-ink:#352d24;--hg-muted:#645843;--hg-line:#aa9977;--hg-accent:#785122;--hg-active:#eed8ae;color-scheme:light;
    }
    :host([data-theme="blue"]){
      --hg-paper:#f6faff;--hg-panel:#e4eef7;--hg-ink:#203247;--hg-muted:#495e74;--hg-line:#94adbf;--hg-accent:#205879;--hg-active:#d1e5f2;color-scheme:light;
    }
    :host([data-theme="night"]){
      --hg-paper:#22282c;--hg-panel:#181e22;--hg-ink:#e7edec;--hg-muted:#b9c6c4;--hg-line:#536664;--hg-accent:#92dbc9;--hg-active:#344f4c;color-scheme:dark;
    }
    :host([data-theme]) :is(main,article,dialog,.commands,.writerDeck,.inlineChoices,.clipBody,.researchPane blockquote,button,input,select,textarea){
      background-color:var(--hg-paper);color:var(--hg-ink);border-color:var(--hg-line);
    }
    :host([data-theme]) :is(#startDecks,#draftDrawer,#pocketPanel,.mapPane,.researchPane,figure,.richFields,.pendingPhoto,.notePreview blockquote,.comparison div){
      background-color:var(--hg-panel);color:var(--hg-ink);border-color:var(--hg-line);
    }
    :host([data-theme][data-start]) #startDecks{background-color:var(--hg-panel)}
    :host([data-theme]) :is(header,nav,.deckRow,.clipRow,.caption,aside){border-color:var(--hg-line)}
    :host([data-theme]) :is(#currentIds,#status,aside,.deckOpen small,.deckOpen span,.deckRow.done strong,.clipGrip,#draftDrawer small,.notePreview blockquote+p,.group summary::after){color:var(--hg-muted)}
    :host([data-theme]) :is(a,.richMarker .notePreview){color:var(--hg-accent)}
    :host([data-theme]) :is(button:hover,.group[open] summary,.group summary:hover,.mapPane button.inView,[aria-pressed=true],#pocketToggle[aria-expanded=true]){background-color:var(--hg-active);color:var(--hg-ink)}
    :host([data-theme]) .selectionTools{background:var(--hg-ink)}
    :host([data-theme]) .selectionTools button{background:transparent;color:var(--hg-paper)}
    :host([data-theme]) .selectionTools button:hover{background:var(--hg-active);color:var(--hg-ink)}
    :host([data-theme]) .selectionTools .selectionLines{color:var(--hg-active)}
    :host([data-theme]) :focus-visible{outline-color:var(--hg-accent)}
    :host([data-theme]) ::selection{background:var(--hg-selection,var(--hg-accent));color:var(--hg-selection-ink,var(--hg-paper))}
    :host([data-theme]) ::placeholder{color:var(--hg-muted);opacity:1}
    :host([data-theme]) .comparison mark{color:#352d24}
    :host([data-theme]) :is(.dropTarget,.received){color:#203b2d}
    #scroll article{position:relative}
    #scroll article.customMeasure{width:min(91%,max(710px,var(--writer-measure)))}
    .customMeasure #blocks>.block>.text{max-inline-size:var(--writer-measure)}
    #scroll article.numbered{max-width:calc(100% - 8em)}
    .writerLineNumbers{position:absolute;right:calc(100% + 29px);top:0;width:3em;pointer-events:none;user-select:none;text-align:right;font:11px system-ui;font-variant-numeric:tabular-nums;color:var(--hg-muted,#59645e);opacity:.74}
    .writerLineNumbers>span{position:absolute;right:0;white-space:pre}
    [hidden]{display:none!important}header{gap:6px;padding:8px clamp(10px,2vw,32px)}header .identity{flex:1 1 200px}
    .group{position:relative}.group summary{font-size:14px;list-style:none;padding:5px 9px;border-radius:6px;cursor:pointer}
    .group summary::after{content:' ▾';color:#67786e}.group[open] summary,.group summary:hover{background:#ecf1ee}
    .commands{position:absolute;top:100%;left:0;z-index:12;min-width:155px;padding:5px;background:white;box-shadow:0 4px 18px #0002;border:1px solid #cbd7d0;border-radius:8px}
    .commands button{display:block;width:100%;text-align:left;border:0;white-space:nowrap}
    #workspaceBody{display:flex;min-height:0;flex:1}#scroll{min-width:0}
    #pocketPanel{width:clamp(230px,30vw,410px);max-width:54%;overflow:auto;border-left:1px solid #d9e1dc;padding:14px;background:#f7f9f7;font:14px/1.55 system-ui;color:#23392c}
    #pocketPanel h2{font-size:16px;margin:0}.panelHead,.pocketActions{display:flex;align-items:center;justify-content:space-between;gap:6px}
    #pocketPanel textarea{width:100%;resize:vertical;min-height:60px;margin-top:14px;font:inherit}
    .clipList{margin-top:14px}.clipList button{display:block;text-align:left;width:100%;margin:5px 0;overflow-wrap:anywhere}
    .clipList [aria-pressed=true]{background:#e2eee7;border-color:#60917a}.clipBody{background:white;padding:10px;overflow-wrap:anywhere}.clipBody img{max-width:100%;max-height:280px}.clipBody p{margin:.45em 0;white-space:pre-wrap}
    .selectionTools{position:fixed;z-index:15;display:flex;flex-wrap:wrap;gap:3px;max-width:calc(100vw - 12px);padding:4px;background:#243a31;border-radius:8px;box-shadow:0 3px 12px #0003}
    .selectionTools button{background:transparent;color:white;border:0;padding:3px 8px}.selectionTools button:hover{background:#456052}
    .selectionTools .selectionLines{color:#ffd27d;padding:3px 8px;align-self:center;font:13px system-ui;font-variant-numeric:tabular-nums}
    nav{border:0;padding:0}.startOnly{display:none}:host([data-start]) .startOnly{display:inline-block}
    :host([data-start]) .editingOnly{display:none}
    #pocketToggle[aria-expanded=true]{background:#e2eee7;border-color:#60917a}
    .clipRow{border-bottom:1px solid #d5dfd9;padding:4px 0}.clipTop{display:flex;align-items:center;gap:4px}
    .clipList .clipTop button{width:auto;margin:0}.clipList .clipTitle{flex:1;min-width:0;border:0;background:transparent}
    .clipGrip{cursor:grab;font-size:20px;color:#426154;padding:0 6px;user-select:none}.clipGrip:active{cursor:grabbing}
    .pocketTabs{display:flex;gap:5px;margin:8px 0}.pocketTabs button{flex:1;font-size:13px;padding:4px}
    .pocketTabs button[aria-pressed=true]{font-weight:bold;background:var(--hg-active,#deeee6);box-shadow:inset 0 -2px var(--hg-accent,#38705a)}
    .clipList .compactActions{flex-wrap:wrap;margin-left:auto;display:flex;gap:4px}.clipList .compactActions button{font-size:12px;padding:2px 6px;line-height:1.5}
    .clipRow.before{box-shadow:0 -3px #11684f}.clipRow.after{box-shadow:0 3px #11684f}
    .panelHead h2{margin-right:auto!important}.panelHead{justify-content:flex-start}
    .edge{writing-mode:vertical-rl;align-self:center;padding:14px 4px;touch-action:none;min-width:27px}
    .sleeve{display:flex;flex:0 0 auto;flex-direction:column;align-items:stretch;gap:3px;overflow-y:auto;min-height:0;padding:2px;scrollbar-width:thin}
    .sleeve>.edge{flex:none;align-self:stretch;white-space:nowrap;padding:8px 3px;font-size:13px;touch-action:pan-y}
    .sleeve>.edge:first-child{margin-top:auto}.sleeve>.edge:last-child{margin-bottom:auto}
    .sleeve>.edge[aria-expanded=true]{background:var(--hg-active,#deeee6);box-shadow:inset 0 -2px var(--hg-accent,#38705a)}
    :host([data-start]) .sleeve-left{justify-content:center}:host([data-start]) .sleeve-left>.edge{margin:0}
    #draftDrawer{width:clamp(215px,22vw,330px);max-width:40%;padding:12px;overflow:auto;background:#f7f9f7;border-right:1px solid #d9e1dc}
    #draftDrawer h2,#draftDrawer h3{font-size:16px;margin:6px 0}#draftDrawer input[type=search],#draftDrawer select{width:100%;margin:5px 0;padding:6px}
    #draftDrawer button{display:block;width:100%;text-align:left;margin:4px 0;overflow-wrap:anywhere}#draftDrawer small{display:block;color:#50645b}
    #draftDrawer details{margin:8px 0}#draftDrawer p{font-size:13px}
    .received,.dropTarget{background:#ceeede!important;outline:2px solid #38705a}#pocketToggle.received::after{content:' ＋1'}
    .inlinePlus,.inlineChoices{position:fixed;z-index:14}.inlinePlus{padding:1px 5px}.inlineChoices{width:165px;padding:4px;border:1px solid #bdcdc4;border-radius:6px;background:white;box-shadow:0 4px 16px #0002}.inlineChoices button{display:block;width:100%;text-align:left;padding:3px 7px;border:0}
    .selectionTools button:focus-visible{outline:2px solid white;outline-offset:-2px}
    :host([data-start]) #pocketPanel{display:none}
  `;ui.append(style);
  function group(title,ids){
    const d=make('details');d.className='group';const list=make('div');list.className='commands';
    d.append(make('summary',title),list);
    for(const id of ids)list.append(q('#'+id));
    d.addEventListener('toggle',()=>{if(d.open)for(const other of header.querySelectorAll('details[open]'))if(other!==d)other.open=false;});
    list.addEventListener('click',()=>d.open=false);return d;
  }
  const file=group('ファイル',['fresh','library','importText','importWord','write','moveSeries','saveAs','newTab','emptyTrash','exit']);
  const settingsMenu=group('設定',['settings']);
  const periods=[1,3,7,14,30,90];
  const themes=new Map([['standard','標準（白）'],['paper','生成り'],['blue','淡い青'],['night','墨色（ダーク）']]);
  const palettes=new Map(writerThemes.presets);
  const importPrefix='writer-import-theme:';
  for(const [id,t] of palettes)themes.set(id,t.name);
  const prefs={recentDays:3,underlineCaret:false,lineNumbers:false,lineColumns:null,writerTheme:'standard'};
  const page=scroll.querySelector('article');
  const gutter=make('div');
  gutter.className='writerLineNumbers';
  gutter.setAttribute('aria-hidden','true');
  page.append(gutter);
  let lineFrame=0;
  function drawNumbers(){
    lineFrame=0;
    const fragment=document.createDocumentFragment();
    if(prefs.lineNumbers && page.getClientRects().length){
      const top=page.getBoundingClientRect().top;
      const zoom=page.currentCSSZoom || 1;
      let number=1;
      for(const line of blocks.querySelectorAll(':scope > .block > .text')){
        const rect=line.getBoundingClientRect();
        if(!rect.height)continue;
        const height=parseFloat(getComputedStyle(line).lineHeight);
        const count=Math.max(1,Math.round(rect.height/(zoom*height)));
        const label=make('span');
        label.style.top=(rect.top-top)/zoom+'px';
        label.style.lineHeight=rect.height/(zoom*count)+'px';
        label.textContent=Array.from({length:count},()=>number++).join('\n');
        fragment.append(label);
      }
    }
    gutter.replaceChildren(fragment);
  }
  function scheduleNumbers(){
    if(prefs.lineNumbers && !lineFrame)lineFrame=requestAnimationFrame(drawNumbers);
  }
  const numberResize=new ResizeObserver(scheduleNumbers);
  const numberChanges=new MutationObserver(scheduleNumbers);
  function watchNumbers(enabled){
    numberResize.disconnect();
    numberChanges.disconnect();
    if(enabled){
      for(const el of [page,blocks,scroll])numberResize.observe(el);
      numberChanges.observe(blocks,{subtree:true,attributes:true,childList:true,characterData:true});
      scheduleNumbers();
    }else gutter.replaceChildren();
  }
  scroll.addEventListener('load',scheduleNumbers,{...listener,capture:true});
  document.fonts.addEventListener('loadingdone',scheduleNumbers,listener);
  listener.signal.addEventListener('abort',()=>{
    numberResize.disconnect();numberChanges.disconnect();cancelAnimationFrame(lineFrame);
  },{once:true});
  function applyPrefs(values){
    prefs.recentDays=periods.includes(values.recentDays)?values.recentDays:3;
    prefs.underlineCaret=values.underlineCaret===true;
    prefs.lineNumbers=values.lineNumbers===true;
    prefs.lineColumns=Number.isInteger(values.lineColumns)&&values.lineColumns>0&&values.lineColumns<=300?values.lineColumns:null;
    page.classList.toggle('numbered',prefs.lineNumbers);
    page.classList.toggle('customMeasure',Boolean(prefs.lineColumns));
    page.style.setProperty('--writer-measure',(prefs.lineColumns || 1)+'ic');
    watchNumbers(prefs.lineNumbers);
    const wanted=String(values.writerTheme||''),old=wanted.startsWith(importPrefix)?writerThemes.similar[wanted.slice(importPrefix.length)]:null;
    prefs.writerTheme=themes.has(wanted)?wanted:old||'standard';
    writerThemes.apply(ui.host,palettes.get(prefs.writerTheme));
    if(prefs.writerTheme==='standard')ui.host.removeAttribute('data-theme');
    else ui.host.dataset.theme=prefs.writerTheme;
    ui.dispatchEvent(new Event('writer-display-changed'));
  }
  function periodSelect(){
    const select=make('select');select.setAttribute('aria-label','最近の原稿の表示期間');
    for(const days of periods)select.add(new Option(days+'日',String(days)));
    select.value=String(prefs.recentDays);
    select.onchange=()=>chrome.storage.local.set({recentDays:Number(select.value)}).catch(e=>{select.value=String(prefs.recentDays);msg(e.message);});
    return select;
  }
  settingsMenu.querySelector('.commands').append(button('表示設定…',()=>{
    const dlg=modal('表示設定','<label>画面の色テーマ　<select class="theme"></select></label><label class="period">最近の原稿の表示期間　</label><label><input type="checkbox"> カーソル行に下線を表示</label><label><input type="checkbox" class="numbers"> 本文に行番号を表示（折り返しを含む）</label><label>1行の文字数（全角の目安）　<input class="columns" type="number" min="1" max="300" step="1" placeholder="自動" style="width:6em"></label>');
    const days=periodSelect(),check=dlg.querySelector('input');dlg.querySelector('.period').append(days);
    const numbers=dlg.querySelector('.numbers'),columns=dlg.querySelector('.columns');
    numbers.onchange=()=>chrome.storage.local.set({lineNumbers:numbers.checked}).catch(e=>{sync();msg(e.message);});
    columns.onchange=()=>{
      if(!columns.reportValidity())return;
      chrome.storage.local.set({lineColumns:columns.value===''?null:columns.valueAsNumber}).catch(e=>{sync();msg(e.message);});
    };
    const theme=dlg.querySelector('.theme');
    const file=make('input');file.type='file';file.accept='.json,.jsonc';file.hidden=true;
    const load=button('VS Codeのテーマを読み込む…',()=>file.click());
    theme.closest('label').after(load,file);
    file.onchange=async()=>{
      try{
        const f=file.files[0];if(!f)return;
        if(f.size>8*1024*1024)throw Error('8MB以下のテーマファイルを選んでください。');
        const t=writerThemes.readTheme(await f.text(),f.name);
        const key=importPrefix+t.name;
        await chrome.storage.local.set({[key]:t,writerTheme:key});
        dlg.querySelector('[role=status]').textContent=t.name+' を読み込みました。';
      }catch(e){dlg.querySelector('[role=status]').textContent=e.message;}finally{file.value='';}
    };
    theme.onchange=()=>chrome.storage.local.set({writerTheme:theme.value}).catch(e=>{sync();msg(e.message);});
    const sync=()=>{theme.replaceChildren();for(const [id,name] of themes)theme.add(new Option(name,id));theme.value=prefs.writerTheme;days.value=String(prefs.recentDays);check.checked=prefs.underlineCaret;numbers.checked=prefs.lineNumbers;columns.value=prefs.lineColumns??'';};sync();
    ui.addEventListener('writer-display-changed',sync);
    dlg.addEventListener('close',()=>ui.removeEventListener('writer-display-changed',sync),{once:true});
    check.onchange=()=>chrome.storage.local.set({underlineCaret:check.checked}).catch(e=>{sync();msg(e.message);});
  }));
  const word=button('Wordに書き出す（.docx）',async()=>{
    if(!available()||word.disabled)return;
    word.disabled=true;
    try{
      const draft=snapshot();
      msg('Word文書を作成しています。');
      const blob=await writerWordFile(draft);
      const url=URL.createObjectURL(blob);
      const link=make('a');link.href=url;
      const name=(draft.title||'原稿').replace(/[\\/:*?"<>|]/g,'_').slice(0,100);
      link.download=name+'.docx';ui.append(link);
      try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
      msg('Word文書のダウンロードを開始しました。');
    }catch(error){msg(error.message);}finally{word.disabled=false;}
  });
  word.className='editingOnly';file.querySelector('#saveAs').after(word);
  const outputs=group('書き出し',[]);outputs.classList.add('editingOnly');
  outputs.querySelector('.commands').append(word);
  // Keep the original Word command in File as well.
  const oldWord=button('Wordに書き出す（.docx）',()=>word.click());oldWord.className='editingOnly';file.querySelector('#saveAs').after(oldWord);
  for(const [label,mode] of [['本文をコピー（画像番号つき）','copy'],['投稿セット（本文＋番号付き素材）','post'],['ウェブページ1ファイル（.html・写真入り）','single'],['静的サイト（HTML＋素材）','site'],['Markdown（.md）','md'],['プレーンテキスト（.txt）','txt'],['タグ付きテキスト','tagged']]){
    const item=button(label,async()=>{
      if(!available()||item.disabled)return;
      item.disabled=true;
      try{await writerPublish.output(snapshot(),mode);msg(mode==='copy'?'本文をコピーしました。投稿先に貼り付けてください。':'書き出しました。ダウンロード先を確認してください。');}
      catch(error){msg('書き出せません：'+error.message);}
      finally{item.disabled=false;}
    });outputs.querySelector('.commands').append(item);
  }
  const editMenu=group('編集',['undo','redo','heading','subheading','versions','styleLearn','stylePatterns','cursor']);
  const insert=group('挿入',['insertTextFile','photo','photoSlot','noteLayout','listUL','listOL','codeBlock','mediaEmbed','video','quotation','attach','pdfRef','box','rule','page','legacy']);
  const other=group('その他',['export','cmsSettings']);
  for(const el of [editMenu,insert,other])el.classList.add('editingOnly');
  for(const [id,name] of [['fresh','新規作成'],['library','開く']]){
    const b=button(name,()=>q('#'+id).click());b.className='startOnly';header.append(b);
  }
  header.append(file,button('＋ 原稿タブ',()=>q('#newTab').click()),editMenu,insert,outputs,other,settingsMenu);
  const stopVoice=writerVoice({ui,blocks,edit,menu:editMenu,header,msg,available,article,listener});
  ui.addEventListener("writer-stop-voice",stopVoice,listener);
  const toggle=button('ポケット',()=>setPanel(panel.hidden));toggle.id='pocketToggle';toggle.className='editingOnly';toggle.setAttribute('aria-expanded','false');
  const help=button('ヘルプ',()=>{
    const dialog=modal('HG3ワードの使い方',`
      <p><b>書く・保存する</b><br>「ファイル」から新規作成・開く。入力は自動保存されます。原稿はPCの保存フォルダーに保存します（最初に選び、次からは「再接続」だけ。変えるときは「設定」→「保存先設定」）。</p>
      <p><b>文章と写真を動かす</b><br>段落を選ぶか写真をつかみ、緑の線で離します。空行では Alt+F10 または＋で挿入メニューが開きます。上下キーで選び Enter で挿入します。本文の選択後は Alt+F10 → 左右キー → Enter で操作、Esc で本文に戻ります。</p>
      <p><b>写真をあとで入れる</b><br>「挿入」→「写真の位置を指定」で空の枠を置けます。原稿を開き直して、その枠の「写真を選ぶ」から追加できます。</p>
      <p><b>あとで使う・元に戻す</b><br>左端の「原稿」で最近開いた6本や媒体別の一覧を表示します。「控える」または右端へのドラッグで選択内容をコピーできます。直前の操作は Ctrl+Z、以前の原稿との比較は「編集」→「版の履歴」です。</p>
      <p><b>校正・書き換え</b><br>本文を選び、送信先に「ブラウザー内蔵」を選ぶと、このPCで処理します。Edgeの初回ダウンロードには、プロファイルのあるドライブに約20GBの空きが必要です。初回の準備が止まったときの確認方法とEdgeの設定手順は詳しいガイドの「Cursorで直す・AIに校正を頼む」にあります。</p>
      <p><b>仕上げる</b><br>「書き出し」で本文コピー・投稿セット・静的サイト・Word・Markdown・テキストを選べます。</p>`);
    const guide=button('詳しいガイド・操作動画を開く',async()=>{
      try{
        const result=await chrome.runtime.sendMessage({type:'writer-open-guide'});
        if(!result?.ok)throw Error('ガイドを開けません。writer フォルダー内の guide.html を開いてください。');
      }catch(error){dialog.querySelector('[role=status]').textContent=error.message;}
    });
    dialog.querySelector('.cancel').before(guide);
  });
  const note=button('noteへ反映',async e=>{
    if(!e.isTrusted||!available()||note.disabled)return;
    note.disabled=true;
    try{
      if(!await chrome.permissions.request({origins:['https://editor.note.com/*']}))throw Error('note編集タブへのアクセスを許可してください。');
      const list=await chrome.runtime.sendMessage({type:'writer-note-tabs'});
      if(list?.error)throw Error(list.error);
      if(!list?.tabs?.length)throw Error('先にnoteでテキスト記事の編集画面を開いてください。');
      let dest=list.tabs[0];
      if(list.tabs.length>1){
        const choice=modal('反映先のnote記事を選ぶ','');
        dest=await new Promise(resolve=>{
          for(const tab of list.tabs)choice.append(button((tab.title||'note')+'　'+new URL(tab.url).pathname,()=>{resolve(tab);choice.close();}));
          choice.addEventListener('close',()=>resolve(null),{once:true});
        });
        if(!dest)return;
      }
      const draft=snapshot();
      const parts=draft.parts.map(({kind,html,file,key,digest,media,audioTitle,author,alt,caption,url,label,source})=>({kind,html,file,key,digest,media,audioTitle,author,alt,caption,url,label,source}));
      msg('noteに反映中です。写真の登録が終わるまで編集をお待ちください。');
      const result=await chrome.runtime.sendMessage({type:'writer-note-send',id:dest.id,url:dest.url,title:draft.title,cover:draft.cover?.file,noteToc:draft.noteToc,parts});
      if(!result?.message)throw Error(result?.error||'noteから結果を受け取れませんでした。');
      msg(result.message);
    }catch(err){msg(err.message);}finally{note.disabled=false;}
  });
  note.className='editingOnly';
  other.querySelector('.commands').prepend(note);header.append(help);q('#export').textContent='ASCII CMS入稿…';q('#export').title='画像を登録して本文をコピー';
  const options=button('公開先の設定…',()=>{
    const dlg=modal('公開先の設定','<label>設定コード <input class="code" autocomplete="off"></label> <button class="enable">追加</button><div class="enabled"></div>');
    const status=dlg.querySelector('[role=status]'),enabled=dlg.querySelector('.enabled');
    async function show(){
      enabled.replaceChildren();
      for(const [id,label] of [['note','note'],['cms','ASCII CMS']]){
        if(!(await chrome.storage.local.get('publish-'+id))['publish-'+id])continue;
        enabled.append(button(label+'を非表示にする',async()=>{
          await chrome.storage.local.remove('publish-'+id);await updateDestinations();await show();
        }));
      }
    }
    dlg.querySelector('.enable').onclick=async()=>{
      try{
        const raw=dlg.querySelector('.code').value.trim();
        const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),b=>b.toString(16).padStart(2,'0')).join('');
        const id=({'3a8dfd52e8a4333e7ff875d2ce6b5a5496dd122428a052d254262869e8c31d6b':'note','95762c743de3ee13e6c10c76b18ee7998ab91101ba8066f1a0c8e59fdcc3357f':'cms'})[hash];
        if(!id)throw Error('設定コードを確認してください。');
        await chrome.storage.local.set({['publish-'+id]:true});dlg.querySelector('.code').value='';
        await updateDestinations();await show();status.textContent='公開先を追加しました。';
      }catch(e){status.textContent=e.message;}
    };show().catch(e=>status.textContent=e.message);
  });
  settingsMenu.querySelector('.commands').append(options);
  async function updateDestinations(){
    const prefs=await chrome.storage.local.get(['publish-note','publish-cms']);
    note.hidden=q('#noteLayout').hidden=!prefs['publish-note'];
    q('#export').hidden=q('#cmsSettings').hidden=!prefs['publish-cms'];
    other.hidden=!prefs['publish-note']&&!prefs['publish-cms'];
  }
  for(const el of [note,q('#noteLayout'),q('#export'),q('#cmsSettings'),other])el.hidden=true;
  updateDestinations().catch(e=>msg(e.message));
  async function readDisplay(){
    const keys=await chrome.storage.local.getKeys();
    const data=await chrome.storage.local.get([...Object.keys(prefs),...keys.filter(k=>k.startsWith(importPrefix))]);
    for(const [key,t] of Object.entries(data))if(key.startsWith(importPrefix)&&t?.palette){palettes.set(key,t);themes.set(key,t.name);}
    applyPrefs(data);
  }
  readDisplay().catch(e=>msg(e.message));
  const onPrefs=(changes,area)=>{
    if(area==='local'){
      let dirty=false;
      for(const [key,change] of Object.entries(changes))if(key.startsWith(importPrefix)){
        const t=change.newValue;
        if(t?.palette){palettes.set(key,t);themes.set(key,t.name);}else{palettes.delete(key);themes.delete(key);}
        dirty=true;
      }
      const next={...prefs};
      for(const key of Object.keys(prefs))if(key in changes){next[key]=changes[key].newValue;dirty=true;}
      if(dirty)applyPrefs(next);
    }
    if(area==='local'&&(changes['publish-note']||changes['publish-cms']))updateDestinations().catch(e=>msg(e.message));};
  chrome.storage.onChanged.addListener(onPrefs);listener.signal.addEventListener('abort',()=>chrome.storage.onChanged.removeListener(onPrefs),{once:true});
  ui.addEventListener('pointerdown',e=>{for(const d of header.querySelectorAll('details[open]'))if(!d.contains(e.target))d.open=false;});
  ui.addEventListener('keydown',e=>{if(e.key==='Escape')for(const d of header.querySelectorAll('details[open]'))d.open=false;});
  const body=make('div');body.id='workspaceBody';scroll.before(body);body.append(scroll);
  const rails={},sleeveEntries=new Map();
  for(const [side,label] of [['left','左のパネル'],['right','右のパネル']]){
    const rail=make('div');rail.className='sleeve sleeve-'+side+(side==='right'?' editingOnly':'');
    rail.setAttribute('role','group');rail.setAttribute('aria-label',label);rails[side]=rail;
    if(side==='left')body.prepend(rail);else body.append(rail);
  }
  function addSleeve(side,tab,pane,close){
    tab.classList.add('edge');tab.setAttribute('aria-controls',pane.id);
    tab.setAttribute('aria-expanded',String(!pane.hidden));
    rails[side].append(tab);sleeveEntries.set(pane,{side,tab,close});
  }
  function showSleeve(pane,on){
    const entry=sleeveEntries.get(pane);
    if(on)for(const [other,item] of sleeveEntries){
      if(other!==pane&&item.side===entry.side&&!other.hidden)item.close();
    }
    pane.hidden=!on;entry.tab.setAttribute('aria-expanded',String(on));
  }
  const panel=make('section');panel.id='pocketPanel';panel.hidden=true;rails.right.before(panel);
  addSleeve('right',toggle,panel,()=>setPanel(false));
  const head=make('div');head.className='panelHead';head.append(make('h2','ポケット'));
  let common=false;
  const tabs=make('div');tabs.className='pocketTabs';
  const ownTab=button('この記事',()=>changeScope(false)),commonTab=button('共通',()=>changeScope(true));
  tabs.append(ownTab,commonTab);
  const drafts=new Map();
  let pocketId=article();
  const scopeKey=()=>common?'':pocketId;
  function changeScope(next,id=article()){
    if(memo.value)drafts.set(scopeKey(),memo.value);else drafts.delete(scopeKey());
    common=next;pocketId=id;memo.value=drafts.get(scopeKey())||'';
    listTicket++;resetDrag();clearDetail();list.replaceChildren();feedback.textContent='';
    ownTab.textContent='この記事';commonTab.textContent='共通';
    ownTab.setAttribute('aria-pressed',String(!common));commonTab.setAttribute('aria-pressed',String(common));
    showForm(!!memo.value&&!panel.hidden);
    if(!panel.hidden)listClips().catch(e=>feedback.textContent=e.message);
  }
  ui.addEventListener('writer-pocket-article',()=>changeScope(false),listener);
  const memo=make('textarea');memo.placeholder='書いておきたいこと';memo.setAttribute('aria-label','ポケットのメモ');
  const list=make('div'),detail=make('div'),feedback=make('p');list.className='clipList';feedback.setAttribute('role','status');
  const controls=make('div');controls.className='pocketActions';const saveMemo=button('メモを追加',async()=>{
    const text=memo.value,dest=scopeKey();if(!text.trim())return;
    saveMemo.disabled=true;
    try{await store(edit.lines(text),text);if(dest===scopeKey()&&memo.value===text){memo.value='';showForm(false);}await listClips();}catch(e){feedback.textContent=e.message;}finally{saveMemo.disabled=false;}
  });
  const form=make('div'),add=button('＋追加',()=>showForm(form.hidden));
  function showForm(on){form.hidden=!on;add.setAttribute('aria-expanded',String(on));if(on)memo.focus();}
  head.append(add);controls.append(saveMemo,button('入力欄を畳む',()=>showForm(false)));
  form.append(memo,controls);showForm(false);panel.append(head,tabs,form,feedback,list);
  const actions=make('div');actions.className='compactActions';
  async function exportClips(){
    const scope=scopeKey(),zip=new JSZip(),clips=[];
    try{
      const {rows}=await request('list',{scope});
      if(!rows.length)return msg('このポケットは空です。');
      for(const row of rows){
        const payload=await request('get',{id:row.id,scope});
        const items=payload.items.map((item,i)=>{
          if(!item.file)return item;
          const path='files/'+clips.length+'-'+i;
          zip.file(path,item.file);
          return {...item,file:{path,name:item.file.name,type:item.file.type,lastModified:item.file.lastModified}};
        });
        clips.push({id:row.id,preview:row.preview,items,left:payload.left,right:payload.right});
      }
      zip.file('pocket.json',JSON.stringify({format:'HG3Pocket1',scope,clips}));
      const a=make('a');a.href=URL.createObjectURL(await zip.generateAsync({type:'blob'}));
      a.download='ポケット-'+(scope||'共通')+'.zip';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    }catch(e){msg(e.message);}
  }
  function importClips(){
    const input=make('input'),scope=scopeKey();input.type='file';input.accept='.zip';
    input.onchange=async()=>{
      try{
        const zip=await JSZip.loadAsync(await input.files[0].arrayBuffer());
        const data=JSON.parse(await zip.file('pocket.json').async('string'));
        if(data.format!=='HG3Pocket1'||data.scope!==scope)throw Error('元の記事または共通ポケットを選んでください。');
        const ids=new Set((await request('list',{scope})).rows.map(r=>r.id));
        const clips=data.clips.filter(c=>!ids.has(c.id));
        if(!clips.length)return msg('追加する項目はありません。');
        if(!confirm(clips.length+' 件を追加します。ご自身で保存したポケットですか？'))return;
        for(const c of clips.reverse()){
          const items=[];
          for(const item of c.items){
            if(item.html!=null)item.html=writerArchive.cleanInline(item.html);
            if(item.file){
              const f=item.file;
              item.file=new File([await zip.file(f.path).async('uint8array')],f.name,{type:f.type,lastModified:f.lastModified});
            }
            if(item.url&&!/^https?:\/\//i.test(item.url))item.url='';
            items.push(item);
          }
          await request('put',{id:c.id,scope,preview:String(c.preview),payload:{items,left:!!c.left,right:!!c.right}});
        }
        msg('ポケットに追加しました。');
      }catch(e){msg('ポケットの読込を中止しました。'+e.message);}finally{await listClips();}
    };
    input.click();
  }
  const portableMenu=make('details'),portableTitle=make('summary','ポケットの保存・読込');
  portableMenu.append(portableTitle,button('ZIPに保存',exportClips),button('ZIPから追加',importClips));
  const auto=make('input');auto.type='checkbox';auto.checked=localStorage.getItem('mini-auto')==='1';
  const label=make('label');label.append(auto,' PC保存先にメモを自動出力');
  async function pack(scope){
    const notes=[],title=scope?snapshot().title:'共通';
    const {rows}=await request('list',{scope});
    for(const {id} of rows){
      const payload=await request('get',{scope,id});
      const text=payload.items.map(x=>{
        if(x.file)return '';
        if(x.html===undefined)return x.value||'';
        const t=document.createElement('template');t.innerHTML=x.html;return t.content.textContent;
      }).join('\n');
      if(text.trim())notes.push({id,text});
    }
    return JSON.stringify({format:'HG3mini1',title,common:!scope,notes},null,2);
  }
  let serial=Promise.resolve();
  function mirror(scope){
    const root=miniRoot();
    if(!auto.checked||!root)return;
    serial=serial.then(async()=>{
      if(scope&&scope!==article())return;
      const content=await pack(scope);
      const dir=await root.getDirectoryHandle('ポケット',{create:true});
      const file=await dir.getFileHandle((scope||'共通')+'.mini.json',{create:true});
      if(await (await file.getFile()).text()===content)return;
      const stream=await file.createWritable();await stream.write(content);await stream.close();
    }).catch(e=>msg('ポケット自動出力失敗 '+e.message));
  }
  auto.onchange=()=>{
    if(auto.checked&&!miniRoot()){auto.checked=false;return msg('先に保存先を設定してください。');}
    localStorage.setItem('mini-auto',auto.checked?'1':'0');mirror(scopeKey());
  };
  const send=button('miniへ保存',async()=>{
    try{
      const a=make('a');a.download='ポケット.mini.json';
      a.href=URL.createObjectURL(new Blob([await pack(scopeKey())],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    }catch(e){msg(e.message);}
  });
  const receive=button('miniから追加',()=>{
    const file=make('input');file.type='file';file.accept='.json';const scope=scopeKey();
    file.onchange=async()=>{
      try{
        const data=JSON.parse(await file.files[0].text());
        if(data.format!=='HG3mini1'||data.common!==!scope||!Array.isArray(data.notes)||!data.notes.every(n=>typeof n.id==='string'&&typeof n.text==='string'))throw Error('形式またはポケットの種類が違います。');
        if(scope!==scopeKey()||!confirm(data.title+' のメモを「'+(scope?snapshot().title:'共通')+'」に追加しますか？'))return;
        const ids=new Set((await request('list',{scope})).rows.map(x=>x.id));
        for(const {id,text} of data.notes.reverse())if(!ids.has(id)){
          await request('put',{scope,id,preview:text.slice(0,46),payload:edit.lines(text)});ids.add(id);
        }
        await listClips();msg('メモを追加しました。同じIDは除外しました。');
      }catch(e){msg(e.message);}
    };file.click();
  });
  portableMenu.append(make('p','miniとの交換（文字のみ）'),send,receive,make('br'),label);
  list.before(portableMenu);
  const dragType='application/x-ascii-writer-pocket';
  let dragging=null;
  function resetDrag(){dragging=null;edit.clearPocketDrop();clearOrderLine();}
  function clearOrderLine(){for(const row of list.querySelectorAll('.before,.after'))row.classList.remove('before','after');}
  function hit(e){
    const row=e.target.closest('.clipRow');
    if(!row)return null;
    const rect=row.getBoundingClientRect();
    return {row,after:e.clientY>rect.top+rect.height/2};
  }
  list.addEventListener('dragover',e=>{
    if(!dragging)return;
    const dest=hit(e);clearOrderLine();if(!dest)return;
    e.preventDefault();e.dataTransfer.dropEffect='move';
    if(dest.row.dataset.id!==dragging)dest.row.classList.add(dest.after?'after':'before');
  });
  list.addEventListener('dragleave',e=>{if(!list.contains(e.relatedTarget))clearOrderLine();});
  list.addEventListener('drop',async e=>{
    if(!dragging)return;
    e.preventDefault();const dest=hit(e),id=dragging;resetDrag();
    if(!dest || dest.row.dataset.id===id)return;
    try{await request('move',{id,target:dest.row.dataset.id,after:dest.after});await listClips();}catch(err){feedback.textContent=err.message;}
  });
  function bodyTarget(e){return dragging && available() && !e.target.closest('input,textarea,button') && e.dataTransfer.types.includes(dragType);}
  scroll.addEventListener('dragover',e=>{
    if(!bodyTarget(e))return;e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect='copy';
    edit.showPocketDrop(edit.pocketDropPoint(e));
  },true);
  scroll.addEventListener('dragleave',e=>{if(dragging&&!scroll.contains(e.relatedTarget))edit.clearPocketDrop();});
  scroll.addEventListener('drop',async e=>{
    if(!bodyTarget(e))return;e.preventDefault();e.stopPropagation();
    const id=dragging,uid=article(),rev=revision(),r=edit.pocketDropPoint(e);
    resetDrag();
    try{
      const payload=await request('get',{id});
      if(!payload)throw Error('この項目は削除されています。');
      if(!available()||uid!==article()||rev!==revision()||!blocks.contains(r.commonAncestorContainer))throw Error('原稿が変わりました。もう一度ドラッグしてください。');
      edit.insertPocketAt(r,payload);msg('ポケットの内容を本文にコピーしました。');
    }catch(err){msg(err.message);}
  },true);
  let activeId=null,urls=[],listTicket=0;
  function clearDetail(){activeId=null;actions.replaceChildren();detail.replaceChildren();urls.forEach(u=>URL.revokeObjectURL(u));urls=[];}
  listener.signal.addEventListener('abort',clearDetail,{once:true});
  async function request(type,data={}){
    const reply=await chrome.runtime.sendMessage({type:'pocket-'+type,article:article(),scope:scopeKey(),...data});
    if(!reply||reply.error)throw Error(reply?.error||'ポケットに接続できません。');if(['put','move','transfer','delete'].includes(type)){
      const scope=data.scope??scopeKey();mirror(scope);if(type==='transfer')mirror(scope?'':article());
    }
    return reply.value;
  }
  let highlighted='',flashTimer;
  async function store(payload,text,scope=panel.hidden?article():scopeKey()){
    const id=crypto.randomUUID();
    await request('put',{id,scope,preview:Array.from(text.replace(/\s+/g,' ').trim()).slice(0,46).join('')||'原稿の一部',payload});
    clearTimeout(flashTimer);highlighted=id;toggle.classList.add('received');
    flashTimer=setTimeout(()=>{highlighted='';toggle.classList.remove('received');list.querySelector('.received')?.classList.remove('received');},2200);
  }
  function setPanel(on){
    showSleeve(panel,on);toggle.textContent='ポケット';
    if(on)changeScope(false);else{showForm(false);clearDetail();list.replaceChildren();listTicket++;}
  }
  async function listClips(){
    const ticket=++listTicket;const {rows,counts}=await request('list');if(ticket!==listTicket||panel.hidden)return;
    ownTab.textContent='この記事 '+counts[0];commonTab.textContent='共通 '+counts[1];
    list.replaceChildren();feedback.textContent=rows.length?'':'まだ項目がありません。';
    if(activeId&&!rows.some(r=>r.id===activeId))clearDetail();
    for(const row of rows){
      const wrap=make('div'),top=make('div');wrap.className='clipRow';wrap.dataset.id=row.id;if(row.id===highlighted)wrap.classList.add('received');top.className='clipTop';
      const grip=make('span','⠿');grip.className='clipGrip';grip.draggable=true;grip.title='つまんで並べ替え・本文へコピー';
      grip.ondragstart=e=>{dragging=row.id;e.dataTransfer.setData(dragType,row.id);e.dataTransfer.effectAllowed='copyMove';};
      grip.ondragend=resetDrag;
      const entry=button(row.preview,()=>openClip(row.id).catch(e=>feedback.textContent=e.message));entry.className='clipTitle';
      top.append(grip,entry);wrap.append(top);list.append(wrap);
    }
    showActive();
  }
  function showActive(){
    for(const row of list.children){
      const on=row.dataset.id===activeId;
      row.querySelector('.clipTitle').hidden=on;
      if(on){row.querySelector('.clipTop').append(actions);row.append(detail);}
    }
  }
  async function openClip(id){
    clearDetail();activeId=id;showActive();
    const payload=await request('get',{id});if(activeId!==id)return;
    if(!payload){clearDetail();await listClips();return;}
    const preview=make('div');preview.className='clipBody';
    const names={rule:'区切り線',page:'改ページ',legacy:'原稿の記号',boxStart:'囲み開始',boxEnd:'囲み終了',blank:'空行'};
    for(const item of payload.items){
      if(item.kind==='attachment'){preview.append(make('p',item.file.name));}
      else if(item.kind==='photo'){
        const img=make('img');img.loading='lazy';img.alt=item.file.name;img.src=URL.createObjectURL(item.file);urls.push(img.src);preview.append(img,make('p',item.caption));
      }else if(item.html!==undefined){const p=make('p');p.innerHTML=item.html;if(['heading','subheading'].includes(item.kind))p.style.fontWeight='bold';preview.append(p);}
      else preview.append(make('p',[names[item.kind],item.value].filter(Boolean).join('　')));
    }
    preview.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault();});
    const target=common?'この記事':'共通';
    async function transfer(copy){
      if(activeId!==id)return;
      try{
        await request('transfer',{id,copy});
        if(activeId!==id)return;
        clearDetail();await listClips();feedback.textContent=target+'に'+(copy?'コピー':'移動')+'しました。';
      }catch(e){feedback.textContent=e.message;}
    }
    detail.append(preview);actions.append(button(target+'へ移動',()=>transfer(false)),button(target+'にコピー',()=>transfer(true)),button('クリップボードにコピー',()=>edit.copyPocket(payload).then(()=>feedback.textContent='コピーしました。本文に Ctrl+V で貼り付けられます。').catch(e=>feedback.textContent=e.message)),button('削除',async()=>{
      if(!confirm('この項目をポケットから削除しますか？'))return;
      try{await request('delete',{id});clearDetail();await listClips();}catch(e){feedback.textContent=e.message;}
    }),button('畳む',()=>{clearDetail();showActive();}));
  }
  window.addEventListener('focus',()=>{if(!panel.hidden)listClips().catch(e=>feedback.textContent=e.message);},listener);
  const tools=make('div');tools.className='selectionTools';tools.hidden=true;tools.setAttribute('role','toolbar');tools.setAttribute('aria-label','選択範囲の操作');nav.append(tools);
  tools.append(q('#bold'),q('#link'),q('#ai'));q('#ai').textContent='校正・書き換え';
  const headings=[['heading','大見出し'],['subheading','小見出し']].map(([id,label])=>{
    const b=button(label,()=>q('#'+id).click());b.title='選択した段落を'+label+'／本文に切り替える';return b;
  });
  tools.prepend(...headings);
  async function stash(){
    const r=edit.current();if(!r||r.collapsed||!available())return;
    const payload=edit.portableSelection(r);
    if(!payload.items.length){msg('囲みは開始と終了を一緒に選んでください。');return;}
    tools.inert=true;
    try{
      await store(payload,edit.plain(payload));
      msg('選択内容をポケットに控えました。');
      if(!panel.hidden)await listClips();
    }catch(e){msg('ポケットへの保存に失敗しました。'+e.message);}finally{tools.inert=false;place();}
  }
  const lineBadge=make('span');lineBadge.className='selectionLines';
  tools.append(button('控える',stash),lineBadge);
  function countLines(r){
    const rects=Array.from(r.getClientRects()).filter(x=>x.width>0.5&&x.height>0.5);
    let count=0,last=null;
    for(const rect of rects){
      if(!last||rect.top>last.top+Math.min(last.height,rect.height)/2)count++;
      last=rect;
    }
    return count;
  }
  function place(){
    if(tools.contains(ui.activeElement)&&keyboardRange)return;
    const r=edit.current();
    tools.hidden=true;
    if(!available()||!r||r.collapsed||ui.querySelector('dialog[open]')||!blocks.contains(ui.activeElement))return;
    const rect=r.getBoundingClientRect(),view=scroll.getBoundingClientRect();
    if(rect.bottom<view.top||rect.top>view.bottom)return;
    const node=r.commonAncestorContainer,one=(node.nodeType===1?node:node.parentElement)?.closest('.text');
    q('#bold').hidden=q('#link').hidden=!one;
    q('#ai').hidden=!r.toString().trim();
    for(const b of headings)b.hidden=!r.toString().trim();
    lineBadge.textContent=countLines(r)+'行';
    tools.hidden=false;
    tools.style.left=Math.max(5,Math.min(rect.left,window.innerWidth-tools.offsetWidth-6))+'px';
    const top=rect.top-tools.offsetHeight-5;
    tools.style.top=Math.max(4,Math.min(top>=view.top?top:Math.min(rect.bottom+4,view.top+4),window.innerHeight-tools.offsetHeight-5))+'px';
  }
  const drawer=make('section'),left=button('原稿',()=>openDrawer(drawer.hidden));
  left.className='edge';toggle.classList.add('edge');drawer.id='draftDrawer';drawer.hidden=true;
  rails.left.after(drawer);addSleeve('left',left,drawer,()=>openDrawer(false));
  const pin=make('input');pin.type='checkbox';
  const pinLabel=make('label');pinLabel.append(pin,' 開いたまま');
  const search=make('input');search.type='search';search.placeholder='タイトル・本文を検索';search.setAttribute('aria-label',search.placeholder);
  const sort=make('select');sort.setAttribute('aria-label','作成順');
  sort.add(new Option('作成が新しい順','-1'));sort.add(new Option('作成が古い順','1'));
  const results=make('div'),notice=make('p');notice.setAttribute('role','status');
  drawer.append(make('h2','原稿'),pinLabel,search,sort,notice,results);
  let index=[],indexTicket=0;
  function renderDrafts(){
    results.replaceChildren();const query=search.value.trim().toLowerCase();
    const matches=index.filter(row=>row.search.includes(query));
    function entry(row){
      const b=button(row.name,async()=>{
        try{await switchDraft(row.id);if(!pin.checked)openDrawer(false);else await openDrawer(true,false);
          if(!blocks.contains(ui.activeElement))blocks.focus({preventScroll:true});}
        catch(error){notice.textContent=error.message;}
      });
      b.append(make('small',row.group));return b;
    }
    if(!query){
      results.append(make('h3','最近開いた原稿'));
      const recent=matches.filter(row=>row.recent).sort((a,b)=>b.recent-a.recent).slice(0,6);
      results.append(...recent.map(entry));
      if(!recent.length)results.append(make('p','次に開いた原稿から、ここに表示します。'));
    }
    const groups=new Map();
    for(const row of matches.sort((a,b)=>Number(sort.value)*(a.created-b.created))){
      if(!groups.has(row.group))groups.set(row.group,[]);groups.get(row.group).push(row);
    }
    for(const group of [...groups.keys()].sort((a,b)=>a.localeCompare(b,'ja'))){
      const section=make('details');section.open=!!query;
      const rows=groups.get(group);
      section.append(make('summary',group+'（'+rows.length+'）'));
      function populate(){if(section.open&&section.childElementCount===1)section.append(...rows.map(entry));}
      section.addEventListener('toggle',populate);populate();results.append(section);
    }
    notice.textContent=query&&!matches.length?'該当する原稿がありません。':'';
  }
  async function openDrawer(on,focus=true){
    const ticket=++indexTicket;showSleeve(drawer,on);
    if(!on)return;
    if(focus)search.focus();notice.textContent='読み込み中…';
    try{const rows=await articleIndex();if(ticket===indexTicket){index=rows;renderDrafts();}}
    catch(error){if(ticket===indexTicket)notice.textContent=error.message;}
  }
  ui.addEventListener('writer-index-changed',()=>{if(!drawer.hidden)openDrawer(true,false);},listener);
  search.oninput=sort.onchange=renderDrafts;
  q('#library').onclick=()=>openDrawer(true);
  left.setAttribute('aria-expanded','false');
  for(const [edge,target,open,direction] of [[left,drawer,openDrawer,1],[toggle,panel,setPanel,-1]]){
    edge.setAttribute('aria-controls',target.id);
    let start,swiped=false;
    edge.onpointerdown=e=>{start=e.clientX;swiped=false;edge.setPointerCapture(e.pointerId);};
    edge.onpointerup=e=>{if(start==null)return;const distance=(e.clientX-start)*direction;start=null;
      if(Math.abs(distance)>16){swiped=true;open(distance>0);}};
    edge.onpointercancel=()=>{start=null;};
    edge.addEventListener('click',e=>{if(swiped){swiped=false;e.stopImmediatePropagation();}},true);
  }
  for(const dest of [toggle,panel]){
    const internal=e=>e.dataTransfer.types.includes('application/x-ascii-writer-move');
    dest.addEventListener('dragover',e=>{if(internal(e)&&available()){e.preventDefault();e.dataTransfer.dropEffect='copy';dest.classList.add('dropTarget');}});
    dest.addEventListener('dragleave',e=>{if(!dest.contains(e.relatedTarget))dest.classList.remove('dropTarget');});
    dest.addEventListener('drop',async e=>{
      dest.classList.remove('dropTarget');if(!internal(e)||!available())return;e.preventDefault();
      const payload=edit.dragPayload();if(!payload?.items.length)return;
      try{await store(payload,edit.plain(payload));msg('ポケットに控えました。');if(!panel.hidden)await listClips();}
      catch(error){msg('ポケットへの保存に失敗しました。'+error.message);}
    });
  }

  let keyboardRange=null;
  function restoreKeyboard(){
    const r=keyboardRange;keyboardRange=null;
    if(r&&blocks.contains(r.commonAncestorContainer)){edit.show(r);selection();}
  }
  tools.setAttribute('aria-keyshortcuts','Alt+F10');
  tools.title='選択中に Alt+F10 で操作';
  tools.addEventListener('click',restoreKeyboard,true);
  ui.addEventListener('keydown',e=>{
    if(e.isComposing)return;
    if(e.altKey&&e.key==='F10'&&blocks.contains(ui.activeElement)){
      place();
      if(tools.hidden){
        placePlus();
        if(!plus.hidden){e.preventDefault();plus.click();}
        return;
      }
      e.preventDefault();keyboardRange=edit.current();tools.querySelector('button:not([hidden])').focus();return;
    }
    if(!tools.contains(e.target))return;
    const buttons=Array.from(tools.querySelectorAll('button:not([hidden]):not(:disabled)'));
    if(e.key==='Escape'){e.preventDefault();restoreKeyboard();return;}
    if(['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();buttons[(buttons.indexOf(e.target)+(e.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length].focus();
    }
  });
  tools.addEventListener('focusout',e=>{if(!tools.contains(e.relatedTarget))keyboardRange=null;});

  const plus=button('＋',()=>{if(!plusRange)return;choices.hidden=!choices.hidden;
    plus.setAttribute('aria-expanded',String(!choices.hidden));if(!choices.hidden){choices.firstChild.focus();placePlus();}});
  plus.setAttribute('aria-label','この行に挿入');plus.setAttribute('aria-keyshortcuts','Alt+F10');plus.title='この行に挿入（Alt+F10）';plus.hidden=true;
  const choices=make('div');choices.hidden=true;choices.className='inlineChoices';plus.className='inlinePlus';
  nav.append(plus,choices);
  let plusRange=null;
  function dismissPlus(){choices.hidden=true;plus.setAttribute('aria-expanded','false');}
  for(const [id,label] of [['photo','写真'],['heading','大見出し'],['subheading','小見出し'],['quotation','引用'],['listUL','箇条書き'],['listOL','番号付きリスト'],['rule','区切り線']]){
    choices.append(button(label,()=>{const r=plusRange;dismissPlus();
      if(r&&available()&&blocks.contains(r.commonAncestorContainer)){edit.show(r);selection();q('#'+id).click();}
    }));
  }
  choices.addEventListener('keydown',e=>{
    const buttons=Array.from(choices.children),at=buttons.indexOf(e.target);
    if(at<0||e.isComposing)return;
    const next={ArrowDown:(at+1)%buttons.length,ArrowUp:(at+buttons.length-1)%buttons.length,Home:0,End:buttons.length-1}[e.key];
    if(next!==undefined){e.preventDefault();buttons[next].focus();}
  });
  function placePlus(){
    const using=ui.activeElement===plus||choices.contains(ui.activeElement);
    const r=using?plusRange:edit.current(),n=r?.startContainer;
    const element=n?.nodeType===1?n:n?.parentElement;
    let line=element?.closest('.text');
    if(!line&&r?.collapsed){
      const block=n===blocks?(blocks.children[r.startOffset]||blocks.lastElementChild):element?.closest('.block');
      line=block?.querySelector('.text');
      if(line&&!line.textContent.trim()){r.selectNodeContents(line);r.collapse(true);}
    }
    if(!available()||(!using&&ui.activeElement!==blocks)||!r?.collapsed||!line||!blocks.contains(line)||line.textContent.trim()||ui.querySelector('dialog[open]')){
      plus.hidden=true;plusRange=null;dismissPlus();return;
    }
    const rect=line.getBoundingClientRect(),area=scroll.getBoundingClientRect();
    if(rect.top<area.top||rect.top+20>area.bottom){plus.hidden=true;dismissPlus();return;}
    plusRange=r;plus.hidden=false;
    const x=Math.max(area.left,rect.left-29);
    plus.style.left=x+'px';plus.style.top=rect.top+'px';
    choices.style.left=Math.max(2,Math.min(x,innerWidth-176))+'px';
    const height=choices.offsetHeight;
    choices.style.top=(rect.top+28+height<=innerHeight?rect.top+28:Math.max(2,rect.top-height-2))+'px';
  }
  ui.addEventListener('pointerdown',e=>{if(e.target!==plus&&!choices.contains(e.target))dismissPlus();});
  ui.addEventListener('keydown',e=>{if(e.key==='Escape'&&(choices.contains(e.target)||e.target===plus)){
    e.preventDefault();dismissPlus();if(plusRange)edit.show(plusRange);
  }});

  const guide=make('div');guide.hidden=true;guide.setAttribute('aria-hidden','true');
  guide.style.cssText='position:fixed;pointer-events:none;height:1px;background:var(--hg-accent,#58917c);z-index:2';ui.append(guide);
  function placeGuide(){
    guide.hidden=true;
    if(!prefs.underlineCaret||!available()||ui.activeElement!==blocks)return;
    const r=edit.current();if(!r?.collapsed)return;
    const node=r.startContainer,el=node.nodeType===1?node:node.parentElement;
    const line=el?.closest('.text')||(el?.closest('.block')?.querySelector('.text'));
    if(!line)return;
    const bounds=line.getBoundingClientRect(),area=scroll.getBoundingClientRect();
    const rect=r.getClientRects()[0];
    const bottom=rect?.height?rect.bottom:bounds.top+Math.min(bounds.height,parseFloat(getComputedStyle(line).lineHeight)||bounds.height);
    const left=Math.max(bounds.left,area.left),right=Math.min(bounds.right,area.right);
    if(bottom<area.top||bottom>=area.bottom||right<=left)return;
    Object.assign(guide.style,{left:left+'px',top:bottom+'px',width:(right-left)+'px'});guide.hidden=false;
  }
  const layoutObserver=new ResizeObserver(refresh);layoutObserver.observe(blocks);layoutObserver.observe(scroll);
  listener.signal.addEventListener('abort',()=>layoutObserver.disconnect(),{once:true});
  ui.addEventListener('writer-display-changed',refresh,listener);
  for(const event of ['input','focusout','compositionupdate','compositionend'])ui.addEventListener(event,refresh,listener);
  let scheduled=false;
  function refresh(){if(!scheduled){scheduled=true;requestAnimationFrame(()=>{scheduled=false;place();placePlus();placeGuide();});}}
  for(const event of ['selectionchange','pointerup','keyup','focusin'])document.addEventListener(event,refresh,{...listener,capture:true});
  scroll.addEventListener('scroll',refresh,listener);window.addEventListener('resize',refresh,listener);
  // Portable settings only. Never serialize drafts, credentials or directory handles.
  const localPrefs={
    'writer-pane-zoom':'{}','writer-cursor-keys':'{}','writer-research-delay':'3',
    'writer-research-cloud':'gpt','writer-research-local':'words','writer-continue-ai':'gpt'
  };
  const allowedPrefs=[...Object.keys(prefs),'aiProvider','cmsOriginalSize'];
  async function portableSettings(){
    const keys=await chrome.storage.local.getKeys();
    const values=await chrome.storage.local.get([...allowedPrefs,...keys.filter(k=>k.startsWith(importPrefix))]);
    const local=Object.fromEntries(Object.entries(localPrefs).map(([k,v])=>[k,localStorage.getItem(k)??v]));
    // The folder itself cannot be written to a file: keep its name, and choose it again after loading.
    const {saveFolderName}=await chrome.storage.local.get('saveFolderName');
    return {format:'HG3Word.settings',version:1,values:{...prefs,...values},local,...(saveFolderName?{folders:{root:saveFolderName}}:{})};
  }
  function validateSettings(data){
    // 引っかかった項目の名前をメッセージに添える（どこで止まったかがわかるように）
    let where='';
    const check=ok=>{if(!ok)throw Error('HG3ワードの設定ファイルを確認してください。'+(where?'（'+where+'）':''));};
    check(data?.format==='HG3Word.settings'&&data.version===1&&data.values&&data.local);
    const values={},local={};
    for(const [key,v] of Object.entries(data.values)){
      where=key;
      if(key.startsWith(importPrefix)){
        check(typeof v?.name==='string'&&key===importPrefix+v.name&&v.name.length<=100&&typeof v.dark==='boolean');
        const palette={};
        for(const id of ['paper','panel','ink','muted','line','accent','active','selection','selection-ink']){
          const color=v.palette?.[id];check(typeof color==='string'&&/^#(?:[a-f\d]{3,4}|[a-f\d]{6}|[a-f\d]{8})$/i.test(color));palette[id]=color;
        }
        values[key]={name:v.name,dark:v.dark,palette};continue;
      }
      check(allowedPrefs.includes(key));
      if(key==='writerTheme')check(typeof v==='string'&&(themes.has(v)||(v.startsWith(importPrefix)&&Object.hasOwn(data.values,v))));
      else if(key==='recentDays')check(periods.includes(v));
      else if(key==='lineColumns')check(v===null||(Number.isInteger(v)&&v>0&&v<=300));
      else if(key==='aiProvider')check(['local','gpt','gemini'].includes(v));
      else check(typeof v==='boolean');
      values[key]=v;
    }
    for(const [k,v] of Object.entries(data.local)){
      where=k;
      check(Object.hasOwn(localPrefs,k)&&typeof v==='string');
      if(k==='writer-research-delay')check(Number.isInteger(+v)&&+v>=1&&+v<=120);
      // ナレッジ（kb:ID、kb:*）は AIサーバーごとに違うが、形だけ確かめる。ない場合は復元後に既定の方法へ戻る
      else if(k==='writer-research-cloud')check(['gpt','gpt-fast','gemini','gemini-fast','gemini-free','web','ollama','ollama-big'].includes(v)||/^kb:(\*|[A-Za-z0-9_-]{1,100})$/.test(v));
      else if(k==='writer-continue-ai')check(['gemini-fast','gemini','gpt','server','local'].includes(v));
      else if(k==='writer-research-local')check(['words','semantic'].includes(v)||/^kb:(\*|[A-Za-z0-9_-]{1,100})$/.test(v));
      else{
        const obj=JSON.parse(v);check(obj&&typeof obj==='object'&&!Array.isArray(obj));
        for(const [name,val] of Object.entries(obj)){
          where=k+' の '+name;
          if(k==='writer-pane-zoom')check(['本文','原稿一覧','ポケット','インスピレーション','この記事の地図','原稿タイムマシン'].includes(name)&&Number.isFinite(val)&&val>=60&&val<=200);
          else check(['left','right','up','down','home','end','paraHome','paraEnd','back','forward','line','paragraph','ai','continue'].includes(name)&&[val].flat().every(x=>typeof x==='string'&&x.length<80&&/^(Ctrl\+|Alt\+|Meta\+|Arrow|Home|End|Backspace|Delete|F\d)/.test(x)));
        }
      }
      local[k]=v;
    }
    let folders=null;where='folders';
    if(data.folders!==undefined){check(typeof data.folders?.root==='string'&&data.folders.root.length>0&&data.folders.root.length<=255);folders={root:data.folders.root};}
    return {values,local,folders};
  }
  settingsMenu.querySelector('.commands').append(button('設定の保存・復元…',()=>{
    const dlg=modal('設定の保存・復元','<p>表示、配色、ペインの倍率、キー割り当て、資料検索の設定などをJSONで保存します。保存フォルダーの名前も入れます（読み込んだあとで、そのフォルダーを選び直します）。原稿、履歴、APIキー、公開先は含みません。PCごとにフォルダーの場所が違うときは、ファイル名や置き場所を分けて保存してください。</p><button class="backup">設定を保存…</button> <button class="restore">設定を読み込む…</button><p class="folderStep" hidden><button class="pickFolder"></button></p><input hidden type="file" accept=".json">');
    const file=dlg.querySelector('input'),status=dlg.querySelector('[role=status]');
    dlg.querySelector('.backup').onclick=async()=>{
      try{
        const data=await portableSettings();validateSettings(data);
        const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
        const suggestedName='HG3Word_settings'+(data.folders?'_'+data.folders.root.replace(/[<>:"/\\|?*]/g,'＿'):'')+'.json';
        if(window.showSaveFilePicker){
          let handle;
          try{handle=await showSaveFilePicker({suggestedName,id:'writer-settings',types:[{description:'HG3ワードの設定',accept:{'application/json':['.json']}}]});}
          catch(e){if(e.name==='AbortError')return;throw e;}
          const w=await handle.createWritable();await w.write(blob);await w.close();
          status.textContent='「'+handle.name+'」に保存しました。';
        }else{
          const a=make('a');a.href=URL.createObjectURL(blob);
          a.download=suggestedName;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
          status.textContent='設定ファイルのダウンロードを開始しました。';
        }
      }catch(e){status.textContent=e.message;}
    };
    dlg.querySelector('.restore').onclick=()=>{file.value='';file.click();};
    file.onchange=async()=>{
      if(!file.files.length)return;
      try{
        if(file.files[0].size>4000000)throw Error('設定ファイルが大きすぎます。');
        const {values,local,folders}=validateSettings(JSON.parse((await file.files[0].text()).replace(/^\uFEFF/,'')));
        if(!confirm('「'+file.files[0].name+'」の設定を適用しますか？ 現在の設定を上書きします。原稿は変更しません。'))return;
        const old=new Map(Object.keys(local).map(k=>[k,localStorage.getItem(k)]));
        try{
          for(const [k,v] of Object.entries(local))localStorage.setItem(k,v);
          await chrome.storage.local.set(values);
        }catch(e){for(const [k,v] of old)v===null?localStorage.removeItem(k):localStorage.setItem(k,v);throw e;}
        ui.dispatchEvent(new Event('writer-settings-restored'));
        status.textContent='設定を復元しました。他の原稿タブは保存してから開き直してください。';
        const step=dlg.querySelector('.folderStep'),pick=dlg.querySelector('.pickFolder');
        if(folders){
          const {saveFolderName}=await chrome.storage.local.get('saveFolderName');
          if(saveFolderName!==folders.root){
            step.hidden=false;pick.textContent='保存フォルダー「'+folders.root+'」を選ぶ…';
            pick.onclick=()=>ui.dispatchEvent(new CustomEvent('writer-pick-root',{detail:{expected:folders.root}}));
            status.textContent+=' 続けて、このPCで保存フォルダー「'+folders.root+'」を選んでください。';
          }
        }
      }catch(e){status.textContent='読み込めませんでした。'+e.message;}
    };
  }));
  async function keepResearch(text,toCommon=false){
    await store(edit.lines(text),text,toCommon?'':article());
    if(!panel.hidden)await listClips();
  }
  return {keepResearch,addSleeve,showSleeve,drawer,panel,editMenu,settingsMenu,prefs,periodSelect,help,make,button};
};
