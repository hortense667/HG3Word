(async()=>{
  if(document.querySelector('#ascii-writer'))return;
  const host=document.createElement('div');host.id='ascii-writer';document.body.append(host);
  host.style.cssText='position:fixed;inset:0;z-index:2147483600;background:white';
  const ui=host.attachShadow({mode:'open'});
  host.setAttribute('data-start','');
  ui.innerHTML=`<style>
    *{box-sizing:border-box}
.pendingPhoto{border:1px dashed #88978d;border-radius:8px;padding:12px;background:#f5f7f4}.pendingPhoto div{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.pendingPhoto span:empty{display:none}
.richMarker{border:0;color:inherit}.richMarker .notePreview{padding:4px;cursor:text;color:#242927;overflow-wrap:anywhere}
.notePreview blockquote{background:#f5f6f6;border-left:3px solid #b7bfbb;padding:.7em 1em;margin:0;white-space:pre-wrap}
.notePreview p{margin:.25em 0}.notePreview blockquote+p{font-size:.9em;color:#525e57}
.notePreview :is(ul,ol){margin:.25em 0;padding-left:1.8em}.notePreview li p{white-space:pre-wrap}
.richFields{padding:10px;background:#f7f9f7}.richFields textarea{field-sizing:content;min-height:3em;font:inherit}
.richMarker>button{font-size:12px;opacity:0}.richMarker:hover>button,.richMarker:focus-within>button{opacity:1}main{font:16px/1.8 system-ui,sans-serif;color:#242927;background:white;height:100vh;display:flex;flex-direction:column}header,nav{display:flex;align-items:center;gap:8px;padding:10px clamp(12px,4vw,60px);flex-wrap:wrap;border-bottom:1px solid #e4e8e6}header .identity{flex:1 1 230px;min-width:0}#title[hidden]{display:none}#currentTitle{display:block;max-width:100%;white-space:normal;overflow-wrap:anywhere}#currentIds{font:12px/1.4 system-ui;color:#50645b;user-select:all}button{font:inherit;font-size:14px;border:1px solid #d2d9d5;border-radius:6px;background:white;color:#263630;padding:5px 11px;cursor:pointer}button:hover{background:#eff6f2}header .meta{display:flex;align-items:baseline;gap:1em;min-width:0;white-space:nowrap;overflow:hidden}header .meta>#currentIds{flex:none}header .meta>#folderHint{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis}#status{font:12px/1.4 system-ui;color:#375647;white-space:pre-wrap;cursor:pointer}#status:empty{display:none}.identity:has(#status:not(:empty)) .meta{display:none}#scroll{overflow:auto;flex:1}article{width:min(710px,91%);margin:40px auto 24vh}#title{display:block;box-sizing:border-box;width:100%;field-sizing:content;min-height:1.5em;resize:none;overflow-wrap:anywhere;font:bold 32px/1.5 system-ui;border:0;outline:0;margin-bottom:18px}.block{position:relative;margin:12px 0}.text{min-height:1.8em;white-space:pre-wrap;overflow-wrap:anywhere;outline:0}.heading{font-size:25px;font-weight:bold}figure{margin:0;background:#f5f7f5;padding:12px}figure img{display:block;max-width:100%;max-height:420px;margin:auto}figure input:not([type=checkbox]){width:100%;font:inherit;border:0;border-bottom:1px solid #d7dfda;background:transparent}details,label{font-size:13px}summary{cursor:pointer}aside{margin:8px 0;color:#577065;border-top:1px dashed #a4b2a9;padding:4px}#fallback{width:100%;height:90px}a{color:#087859}button:disabled{opacity:.5}#blocks{outline:0}figure img{cursor:grab;-webkit-user-drag:element}.block.drop-before{box-shadow:0 -3px #11684f}.block.drop-after{box-shadow:0 3px #11684f}.caption{display:block;width:100%;field-sizing:content;min-height:1.8em;resize:none;overflow:hidden;overflow-wrap:anywhere;font:inherit;background:transparent;border:0;border-bottom:1px solid #d7dfda}.compactNext{margin-bottom:0}.compactNext+.block{margin-top:0}[hidden]{display:none!important}:host([data-start]) nav,:host([data-start]) #scroll,:host([data-start]) .doc,:host([data-start]) #export,:host([data-start]) #versions,:host([data-start]) #cursor{display:none}dialog{font:15px/1.55 system-ui;color:#24352e;border:1px solid #bdcdc4;border-radius:10px;padding:24px;width:min(700px,94vw);max-height:85vh;overflow:auto}dialog h2{margin:0 0 16px}dialog label{display:block;margin:10px 0}dialog input:not([type=checkbox]),dialog select{padding:6px;font:inherit;max-width:100%}.entry{display:block;text-align:left;width:100%;margin:6px 0}.filters{display:flex;gap:6px;flex-wrap:wrap}.comparison{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr));gap:8px;margin:6px 0}.comparison div{padding:8px;background:#f6f6f6}.comparison b{display:block}.comparison img{max-width:100%;max-height:150px;display:block}.comparison mark{background:#ffe39b}:host([data-start]) header{max-width:650px;margin:12vh auto;padding:32px;border:1px solid #d2d9d5;border-radius:10px}:host([data-start]) .identity{flex-basis:100%;font-size:24px;margin-bottom:12px}:host([data-start]) #fresh{background:#11684f;color:white}.text.subheading{font-size:1.12em;font-weight:bold}.text.heading{font-size:1.4em;font-weight:bold}</style>
    <main><header><div class="identity"><b id="currentTitle"></b><div class="meta"><div id="currentIds"></div><small id="folderHint" class="editingOnly" style="color:var(--hg-muted,#62736b);font-size:11px"></small></div><div id="status" role="status" title="クリックで消す"></div></div><button id="resume" hidden>編集を再開</button><button id="newTab">別タブを開く</button><button id="fresh">新規作成</button><button id="importText">テキスト・Markdownを新規原稿として開く…</button><button id="insertTextFile">テキスト・Markdownを本文に挿入…</button><button id="importWord">Wordから取り込む…</button><button id="library">開く</button><button id="write" class="doc">保存</button><button id="moveSeries" class="doc editingOnly">連載を変更…</button><button id="emptyTrash">くずかごを空にする…</button><button id="saveAs" class="doc">別名で保存</button><button id="settings">保存先設定</button><button id="versions">版の履歴</button><button id="cursor">外部エディター連携</button><button id="cmsSettings">CMS画像サイズ…</button><button id="export">画像を登録して本文をコピー</button><button id="exit">閉じる</button></header>
    <nav><button id="undo" title="Ctrl+Z">元に戻す</button><button id="redo" title="Ctrl+Y / Ctrl+Shift+Z">やり直す</button><button id="ai">校正・書き換え</button><button id="styleLearn">文体の学習を始める</button><button id="stylePatterns">文体変更パターン…</button><button id="heading">大見出し／本文</button><button id="subheading">小見出し／本文</button><button id="listUL">箇条書き</button><button id="listOL">番号付きリスト</button><button id="codeBlock">コード枠</button><button id="mediaEmbed">URL埋め込み</button><button id="noteLayout">noteの見出し画像・目次</button><button id="video">動画</button><button id="quotation">引用と出典</button><button id="attach">PDF・音声ファイル</button><button id="pdfRef">PDF添付メモ</button><button id="bold">太字</button><button id="link">リンク</button><button id="photo">＋ 写真</button><button id="box">＋ 囲み</button><button id="rule">＋ 区切り線</button><button id="photoSlot">写真の位置を指定</button><button id="legacy">原稿の記号を入力</button><button id="page">＋ 改ページ</button><input type="file" id="files" accept="image/*" multiple hidden></nav>
    <textarea id="fallback" readonly hidden></textarea><div id="scroll"><article><textarea id="title" rows="1" wrap="soft" placeholder="下書きのタイトル" aria-label="下書きのタイトル"></textarea><div id="blocks" contenteditable="true" role="textbox" aria-multiline="true" aria-label="本文"></div></article></div></main>`;
  const $=s=>ui.querySelector(s),blocks=$('#blocks');
  let statusTimer;
  // メッセージは見出しの2行目に出す。クリックで消すと、原稿IDと保存先の行に戻る
  $('#status').addEventListener('click',()=>{clearTimeout(statusTimer);$('#status').textContent='';});
  function msg(text){
    clearTimeout(statusTimer);$('#status').textContent=text;
    if(/^PCに保存しました：/.test(text)||['保存しました。','選択内容をポケットに控えました。','ポケットに控えました。','ポケットへ切り取りました。','ポケットの内容を本文にコピーしました。'].includes(text)){
      statusTimer=setTimeout(()=>{if($('#status').textContent===text)$('#status').textContent='';},3000);
    }
  }
  const title=$('#title'),savedURL=location.href, params=new URL(location.href).searchParams;
  const offline=location.protocol==='chrome-extension:';
  let db,active,range,busy=false,timer,queue=Promise.resolve();
  let rootDir=null,uid=crypto.randomUUID(),created=Date.now(),category='未分類',history=[],output=null,linkedPage=savedURL;
  let cover=null,noteToc=false;
  let versions=[],versionPhotos=[];
  const archivedKey='writer-folder-handle-v03';
  let savedPath='';
  let mediaChoice=null;
  let mdHash='',articleFolder='',cursorTail='',cursorState=null,editDir=null, lastDisk=0, dirty=false;
  const recoveryKey='ascii-writer-resume:'+savedURL;
  const lifecycle=new AbortController();
  const writeSession=crypto.randomUUID();
  let revision=0,saveTicket=0,opened=false,diskTimer=null;
  let heldArticle=null;
  async function lockMessage(type,id){
    const reply=await chrome.runtime.sendMessage({type,id});
    if(!reply || reply.error)throw Error(reply?.error||'原稿の使用状況を確認できません。');
  }
  let refreshDecks=()=>{},rootPermissionMissing=false,rememberedRoot=null;
  let lastMark=null,positionTimer;
  function persistPosition(){
    clearTimeout(positionTimer);
    if(!opened||heldArticle!==uid)return;
    const mark=ui.activeElement===title||blocks.contains(ui.activeElement)?bookmark():null;
    if(mark&&(mark.index>=0||mark.field==='#title'))lastMark=mark;
    try{localStorage.setItem('writer-position:'+uid,JSON.stringify({mark:lastMark,top:$('#scroll').scrollTop}));}catch{}
  }
  function deferPosition(){
    if(!opened)return;
    clearTimeout(positionTimer);positionTimer=setTimeout(persistPosition,350);
  }
  let editedSinceDisk=false;
  function question(heading,description,choices){
    const el=modal(heading,'<p class="detail"></p>');
    el.querySelector('.detail').textContent=description;
    const cancel=el.querySelector('.cancel');
    cancel.textContent='キャンセル';
    for(const [key,label] of choices){
      const button=document.createElement('button');
      button.textContent=label;button.onclick=()=>el.close(key);cancel.before(button);
    }
    if(choices.some(([key])=>key==='delete'))cancel.focus();else el.querySelector('button').focus();
    return new Promise(resolve=>el.addEventListener('close',()=>resolve(el.returnValue),{once:true}));
  }
  async function sameTab(task){
    if(!opened)return true;
    const result=await question('新しいタブで開きますか？','編集中の「'+(title.value.trim()||'無題の原稿')+'」を残したまま作業できます。',[['new','新しいタブで開く'],['here','このタブで開く']]);
    if(result==='new'){
      const reply=await chrome.runtime.sendMessage({type:'writer-new-tab',task});
      if(reply!==true)throw Error(reply?.error||'タブを開けませんでした。');
    }
    return result==='here';
  }
  async function beforeSwitch(){
    if(opened&&(dirty||editedSinceDisk)){
      const choices=[['save',rootDir?'保存して続ける':'保存フォルダーを選んで保存']];
      if(!rootDir)choices.push(['local','ブラウザーの下書きだけ残す']);
      const answer=await question('編集中の記事を保存しますか？','「'+(title.value.trim()||'無題の原稿')+'」'+(rootDir?' の変更を「'+rootDir.name+'」に保存します。':' の変更はまだPCの原稿フォルダーに保存されていません。'),choices);
      if(!answer)return false;
      if(answer==='save'){
        if(!rootDir&&!await ensureRoot())return false;
        await save();
      }
    }
    await flush();return true;
  }
  // Drafts are edited only with a save folder on disk. The browser keeps the last folder;
  // after a restart Chrome asks again for permission, so reconnect instead of picking again.
  async function useRoot(dir){
    await setting(dir);rootDir=rememberedRoot=dir;rootPermissionMissing=false;
    try{await chrome.storage.local.set({saveFolderName:dir.name});}catch{}
    if(opened)showIdentity();else refreshDecks();
    countRoot(dir);
  }
  // 保存フォルダーの中身を数える（「記事」の下の記事フォルダーの数と、画像の保存先らしいか）。名前が同じフォルダーを見分けるため
  let rootCount=null;
  async function inspectRoot(dir){
    let articles=null,imageLike=false;
    try{
      const top=await dir.getDirectoryHandle('記事');articles=0;
      for await(const group of top.values())if(group.kind==='directory')for await(const leaf of group.values())if(leaf.kind==='directory')articles++;
    }catch(e){if(e.name!=='NotFoundError'&&e.name!=='TypeMismatchError')throw e;}
    if(articles===null)for await(const entry of dir.values())if(entry.kind==='directory'&&/^g-/.test(entry.name)){imageLike=true;break;}
    return {articles,imageLike};
  }
  async function countRoot(dir){
    try{const {articles}=await inspectRoot(dir);if(rootDir===dir){rootCount=articles||0;if(opened)showIdentity();}}catch{}
  }
  // 選んだフォルダーが原稿の保存先として変でないかを確かめる。画像の保存先を取り違えたときに止める
  async function confirmRoot(dir){
    let info;try{info=await inspectRoot(dir);}catch{return true;}
    if(info.articles!==null)return true;
    return confirm(info.imageLike
      ?'選んだ「'+dir.name+'」には「記事」フォルダーがなく、記事ごとの画像フォルダー（g-…）があります。画像の保存先かもしれません。\n\nこのフォルダーを原稿の保存先にしますか？'
      :'選んだ「'+dir.name+'」には、まだ原稿（「記事」フォルダー）がありません。\n\nこのフォルダーを新しく原稿の保存先にしますか？');
  }
  async function reconnectRoot(){
    if(rootDir)return true;
    if(!rememberedRoot)return false;
    let state='denied';
    try{state=await rememberedRoot.requestPermission({mode:'readwrite'});}catch{} // needs a click; fails quietly otherwise
    if(state!=='granted')return false;
    await useRoot(rememberedRoot);msg('保存フォルダー「'+rootDir.name+'」に接続しました。');return true;
  }
  // 開いている記事の媒体・連載の、文体変更パターンと校正の方針の置き場所。
  async function series(){await reconnectRoot();return writerSeriesStore(rootDir,category||'未分類');}
  async function ensureRoot(expected){
    if(rootDir)return true;
    if(await reconnectRoot())return true;
    const answer=await question('保存フォルダーを選んでください',
      (rememberedRoot?'前回の保存フォルダー「'+rememberedRoot.name+'」に接続できませんでした。':'HG3ワードでは、原稿をPCのフォルダーに保存しながら編集します。')+
      (expected?'設定ファイルでは「'+expected+'」です。':'')+'別のPCでも、同じフォルダー（Dropbox などで同期したもの）を選べば続きを書けます。',
      rememberedRoot?[['again','「'+rememberedRoot.name+'」に再接続'],['pick','フォルダーを選ぶ']]:[['pick','保存フォルダーを選ぶ']]);
    if(answer==='again')return reconnectRoot();
    if(answer!=='pick')return false;
    let dir;
    try{dir=await showDirectoryPicker({mode:'readwrite',id:'writer-root'});}
    catch(e){if(e.name==='AbortError')return false;throw e;}
    if(expected&&dir.name!==expected&&!confirm('選んだ「'+dir.name+'」は、設定ファイルの「'+expected+'」と名前が違います。このフォルダーを使いますか？'))return false;
    if(!await confirmRoot(dir))return false;
    await useRoot(dir);return true;
  }
  async function startTask(task){
    try{
      if(busy||!await sameTab(task))return;
      if(opened&&!await beforeSwitch())return;
      const confirmed={uid,revision,opened};
      if(task.kind==='text'){
        if(navigator.userActivation?.isActive===false){
          const el=modal('テキスト・Markdownを開く','<button class="pick">ファイルを選ぶ…</button>');
          el.querySelector('.pick').onclick=()=>{el.close();pickTextFile(false,confirmed);};
        }else pickTextFile(false,confirmed);
      }else await choose(task.kind==='word'?'Wordから取り込む':'新規作成',confirmed);
    }catch(e){msg(e.message);}
  }
  async function openArticle(id,load){
    persistPosition();
    const previous=heldArticle,rev=revision,source=uid;
    await lockMessage('writer-lock',id);
    try{
      const data=await load();
      if(source!==uid||rev!==revision||previous!==heldArticle)
        throw Error('原稿が更新されたため切り替えを中止しました。もう一度お試しください。');
      display({...data,uid:id});
    }catch(e){if(id!==heldArticle)await lockMessage('writer-release',id);throw e;}
    heldArticle=id;lastMark=null;
    try{
      const pos=JSON.parse(localStorage.getItem('writer-position:'+id));
      if(pos)requestAnimationFrame(()=>{if(uid!==id||!opened)return;lastMark=pos.mark;place(pos.mark);$('#scroll').scrollTop=pos.top||0;});
    }catch{}
    try{localStorage.setItem('writer-opened:'+id,String(Date.now()));}catch{}
    if(previous && previous!==id)await lockMessage('writer-release',previous);
  }
  async function releaseArticle(){
    if(heldArticle)await lockMessage('writer-release',heldArticle);
    heldArticle=null;
  }
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();},{signal:lifecycle.signal});
  $('#newTab').onclick=async()=>{
    try{
      const reply=await chrome.runtime.sendMessage({type:'writer-new-tab'});
      if(reply!==true)throw Error(reply?.error||'タブを開けませんでした。');
    }catch(e){msg(e.message);}
  };
  function readRecovery(){try{return JSON.parse(sessionStorage.getItem(recoveryKey));}catch{return null;}}
  function leaveSnapshot(){
    if(!opened)return;
    try{
      // Image bytes are stored in IndexedDB; only synchronous text/metadata goes here.
      const info={uid,title:title.value,time:Date.now()};
      if(dirty)info.draft=snapshot();
      try{sessionStorage.setItem(recoveryKey,JSON.stringify(info,(k,v)=>k==='file'?undefined:v));}
      catch{delete info.draft;sessionStorage.setItem(recoveryKey,JSON.stringify(info));}
    }catch{/* Storage may be unavailable; beforeunload still protects pending edits. */}
  }
  function beforeLeave(e){
    if(!opened)return;
    persistPosition();leaveSnapshot();
    if(dirty||busy){e.preventDefault();e.returnValue='';}
  }
  function saveWhenHidden(){
    if(!opened || document.visibilityState!=='hidden')return;
    persistPosition();leaveSnapshot();
    if(dirty && (timer!=null||diskTimer!=null))save().catch(err=>msg(err.message));
  }
  const listener={signal:lifecycle.signal};
  window.addEventListener('beforeunload',beforeLeave,listener);
  window.addEventListener('pagehide',leaveSnapshot,listener);
  document.addEventListener('visibilitychange',saveWhenHidden,listener);
  function setting(value,key=archivedKey){
    return new Promise((res,rej)=>{const tx=db.transaction('drafts',value?'readwrite':'readonly'),store=tx.objectStore('drafts'),req=value?store.put(value,key):store.get(key);
      tx.oncomplete=()=>res(req.result);tx.onabort=()=>rej(tx.error);});
  }
  const browserBackup=id=>setting(undefined,'article:'+id);
  async function resolveMedia(ref,location,asset){
    const key='media-store:'+ref.id,stored=await setting(undefined,key);
    async function containsAsset(base){
      if(!base)return false;
      try{
        if(await base.queryPermission({mode:'read'})!=='granted')return false;
        let dir=base;for(const segment of location)dir=await dir.getDirectoryHandle(segment);
        await dir.getFileHandle(asset);return true;
      }catch(e){if(['NotFoundError','NotAllowedError','NotReadableError'].includes(e.name))return false;throw e;}
    }
    if(await containsAsset(stored))return stored;
    const current=mediaChoice?.handle;
    if(current&&await containsAsset(current)){await setting(current,key);return current;}
    if(stored&&await stored.queryPermission({mode:'read'})!=='granted'&&await stored.requestPermission({mode:'read'})==='granted'&&await containsAsset(stored))return stored;
    const expected=[ref.name,...location,asset].join(' ／ ');
    if(!confirm('この記事の画像を確認できません。保存時の場所：'+expected+'。画像の親フォルダーを選びますか？')){
      if(stored||current)return stored||current; // Allow the archive loader to try its matching browser backup.
      throw Error('画像の保存先を確認してください：'+expected);
    }
    const picked=await showDirectoryPicker({mode:'read',id:'writer-images'});
    if(await containsAsset(picked))await setting(picked,key);
    return picked; // A missing file can still be recovered from the browser copy.
  }
  const pictures=new Map(),objectURLs=[];
  function openDB(){return new Promise((resolve,reject)=>{
    const q=indexedDB.open('ascii-writer-drafts-01',1);
    q.onupgradeneeded=()=>q.result.createObjectStore('drafts');
    q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error);
  });}
  const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  function linkURL(s){const url=new URL(s);if(!['https:','http:'].includes(url.protocol))throw Error('リンク先は https:// または http:// で指定してください。');return url.href;}
  function inline(node){
    if(node.nodeType===3)return esc(node.data);
    const children=Array.from(node.childNodes,inline).join('');
    switch(node.nodeName){
      case 'BR':return '<br>';
      case 'B':case 'STRONG':return '<strong>'+children+'</strong>';
      case 'A':return '<a href="'+esc(linkURL(node.href))+'"'+(node.target==='_blank'?' target="_blank" rel="noopener"':'')+'>'+children+'</a>';
      case 'DIV':return (node.previousSibling?'<br>':'')+children;
      default:return children;
    }
  }
  function snapshot(){return {mdHash,writeSession,savedPath,cover,noteToc,versions:[...versions],versionPhotos:[...versionPhotos],uid,folder:articleFolder,created,cursorState,cursorTail,diskRevision:lastDisk,updated:Date.now(),category,history:[...history],output,linkedPage,title:title.value,parts:Array.from(blocks.children,b=>{
    if(b.dataset.kind==='attachment')return {...b.attachment};
    if(b.dataset.kind==='photo')return {...pictures.get(b),alt:b.querySelector('.alt').value,caption:b.querySelector('.caption').value,url:b.querySelector('.url').value,newtab:b.querySelector('.newtab').checked};
    if(b.dataset.kind==='legacy')return {kind:'legacy',source:b.querySelector('textarea').value};
    if(b.dataset.kind==='boxStart')return {kind:'boxStart',label:b.querySelector('input').value};
    return {kind:b.dataset.kind,html:b.querySelector('.text')?inline(b.querySelector('.text')):''};
  }).map((p,i)=>{
    const sticky=blocks.children[i].dataset.sticky;
    if(sticky!==undefined)p={...p,sticky};
    const gap=blocks.children[i].dataset.cursorGap;
    if(gap)return {...p,cursorGap:gap};
    if(p.cursorGap){const clean={...p};delete clean.cursorGap;return clean;}
    return p;
  }).filter((p,i)=>!(blocks.children[i].dataset.cursorPlaceholder && p.kind==='text' && !p.html && p.sticky===undefined))};}
  function storeBrowserDraft(data){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('drafts','readwrite');
      tx.objectStore('drafts').put(data,'article:'+data.uid);
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error('ブラウザーへの保存に失敗しました。'));
    });
  }
  async function saveCopy(id,name,group){
    // A failed save of the original must not prevent saving the current edits as a copy.
    clearTimeout(diskTimer);diskTimer=null;clearTimeout(timer);timer=null;await queue.catch(()=>{});
    const source=snapshot();
    function independent(part){
      const copy={...part};
      for(const key of ['cmsID','uploadName','before','sent'])delete copy[key];
      return copy;
    }
    const now=Date.now();
    const copy=await writerArchive.stableDraft({...source,mdHash:"",uid:id,title:name,category:group,
      created:now,updated:now,diskRevision:0,folder:'',savedPath:'',linkedPage:'',output:null,cursorState:null,
      cover:source.cover?independent(source.cover):null,parts:source.parts.map(independent),
      versionPhotos:source.versionPhotos.map(independent),history:source.history.map(independent)});
    copy.folder=writerArchive.folderName(copy);
    if(editDir)await writerArchive.saveEdited(editDir,copy);
    if(rootDir){
      copy.savedPath=await writerArchive.store(rootDir,copy,null,mediaChoice);
      copy.diskRevision=copy.updated;
    }
    await storeBrowserDraft(copy);
    return copy;
  }
  function save(localOnly=false){
    const deferDisk=localOnly===true && !!(rootDir||editDir);
    if(!deferDisk){clearTimeout(diskTimer);diskTimer=null;}
    clearTimeout(timer);timer=null;dirty=true;
    const ticket=++saveTicket,rev=revision;
    let data=snapshot();const dest=rootDir,edits=editDir,media=mediaChoice;
    queue=queue.catch(()=>{}).then(async()=>{
      data=await writerArchive.stableDraft(data);
      if(data.uid===uid){data.mdHash=mdHash;data.diskRevision=lastDisk;data.folder=articleFolder;}
      data.folder=writerArchive.folderName(data);
      data.updated=Math.max(data.updated,data.diskRevision+1);
      await storeBrowserDraft(data);
    });
    if(dest&&!deferDisk)queue=queue.then(async()=>{
      async function checkRevision(){
        const row=(await writerArchive.list(dest)).find(r=>r.d.uid===data.uid);
        const latest=row?.d;
        if(latest && latest.updated>data.diskRevision && latest.writeSession!==writeSession){
          throw Error('PCの原稿が、編集中の下書きの保存基準より新しくなっています。現在の編集はブラウザーに保存しました。「ファイル」→「別名で保存」で、この内容を別の原稿として残せます。');
        }
        return row;
      }
      try{data.savedPath=await writerArchive.store(dest,data,checkRevision,media);}
      catch(e){throw Error('ブラウザーに下書きを保存済み。PCフォルダー「'+dest.name+'」への保存に失敗しました。'+e.message);}
      data.diskRevision=data.updated;
      if(uid===data.uid){mdHash=data.mdHash;articleFolder=data.folder;lastDisk=data.updated;savedPath=data.savedPath;showIdentity();}
      await storeBrowserDraft(data);
    });
    if(edits&&!deferDisk)queue=queue.then(async()=>{try{await writerArchive.saveEdited(edits,data);}catch(e){throw Error('下書き保存済み。加工画像の書き出し先「'+edits.name+'」への保存に失敗しました。'+e.message);}});
    queue=queue.then(()=>{if(!deferDisk && uid===data.uid && ticket===saveTicket && rev===revision){dirty=false;if(dest)editedSinceDisk=false;}});
    return queue;
  }
  let pairs=[], states=[],position=-1,composing=false;
  function layout(){
    for(const [start,end] of pairs){
      if(start.isConnected!==end.isConnected)(start.isConnected?start:end).remove();
    }
    const open=[],nodes=Array.from(blocks.children);
    pairs=[];
    const rows=nodes.map(b=>{
      if(b.dataset.kind==='boxStart')open.push(b);
      if(b.dataset.kind==='boxEnd' && open.length)pairs.push([open.pop(),b]);
      const line=b.dataset.kind==='text'?b.querySelector('.text')?.textContent:null;
      b.classList.remove('compactNext');
      return {inline:line,html:line,bullet:!!line && asciiWriterFormat.isBullet(line)};
    });
    asciiWriterFormat.groupBullets(rows,i=>nodes[i].classList.add('compactNext'));
  }
  const signatureOf=({title,parts,cover,noteToc})=>JSON.stringify([title,parts,cover?.key,noteToc],(k,v)=>['file','before','sent','cmsID','asset','uploadName'].includes(k)?undefined:v);
  function record(){
    const {title,parts,history,cover,noteToc}=snapshot();
    const signature=signatureOf({title,parts,cover,noteToc});
    if(states[position]?.signature!==signature){
      states.splice(position+1);states.push({title,parts,history,cover,noteToc,signature,mark:bookmark(),after:bookmark()});
      if(states.length>100)states.shift();
      position=states.length-1;
    }
    $('#undo').disabled=position<=0;$('#redo').disabled=position>=states.length-1;
  }
  function bookmark(){
    const focus=ui.activeElement,sel=ui.getSelection?.(),node=sel?.focusNode;
    const block=focus?.closest('.block')||node?.parentElement?.closest('.block');
    const index=Array.from(blocks.children).filter(b=>b===block||!unusedLine(b)).indexOf(block);
    if(focus===title||focus?.matches('textarea,input')){
      const field=focus===title?'#title':focus.tagName+(focus.className?'.'+focus.className:'');
      return {index,field,offset:focus.selectionStart,end:focus.selectionEnd};
    }
    const text=block?.querySelector('.text');
    if(!text?.contains(node))return null;
    if(unusedLine(block))return {index,path:[],offset:0,gap:true};
    const path=[];let n=node;while(n!==text){path.unshift(Array.from(n.parentNode.childNodes).indexOf(n));n=n.parentNode;}
    const before=document.createRange();before.selectNodeContents(text);before.setEnd(node,sel.focusOffset);
    const part=before.cloneContents();
    // at は段落の先頭からの文字数。本文を作り直して、文字のまとまり方が変わっても同じ場所を指せる。
    return {index,path,offset:sel.focusOffset,at:part.textContent.length+part.querySelectorAll('br').length};
  }
  function caretPoint(text,at){
    const walk=document.createTreeWalker(text,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);
    for(let n=walk.nextNode();n;n=walk.nextNode()){
      if(n.nodeType===3){if(at<=n.length)return [n,at];at-=n.length;}
      else if(n.nodeName==='BR'){if(!at)return [n.parentNode,Array.from(n.parentNode.childNodes).indexOf(n)];at--;}
    }
    return [text,text.childNodes.length];
  }
  // 写真どうしの間や、写真で始まる・終わる原稿の端に、書き込むための行を出す。何も書かなければ原稿には残らない。
  const lineOf=b=>b?.querySelector(':scope > .text');
  function unusedLine(b){return !!b.dataset.cursorPlaceholder&&b.dataset.sticky===undefined&&!!lineOf(b)&&!inline(lineOf(b));}
  function gapLine(next){
    const b=textBlock();blocks.insertBefore(b,next);b.dataset.cursorPlaceholder=b.dataset.gapLine='1';edit.caret(lineOf(b));
  }
  function sweepGaps(){
    const node=ui.getSelection?.()?.focusNode;
    if(!node||!blocks.contains(node))return;
    for(const b of blocks.querySelectorAll('[data-gap-line]')){
      if(!unusedLine(b)){delete b.dataset.gapLine;delete b.dataset.cursorPlaceholder;}
      else if(!b.contains(node))b.remove();
    }
  }
  let pressed=null;
  $('#scroll').addEventListener('mousedown',e=>{pressed=e;});
  $('#scroll').addEventListener('click',e=>{
    const down=pressed,edge=12;pressed=null;
    const onEdge=e.target.matches('#scroll,article,#blocks,#blocks > .block > figure');
    if(opened&&!busy&&onEdge&&down&&e.detail===1&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)<4){
      const next=Array.from(blocks.children).find(b=>{const r=b.getBoundingClientRect();return r.top+r.height/2>e.clientY;})||null;
      const prev=next?next.previousElementSibling:blocks.lastElementChild;
      const between=(!prev||prev.getBoundingClientRect().bottom-edge<=e.clientY)&&(!next||next.getBoundingClientRect().top+edge>=e.clientY);
      if((prev||next)&&between&&!lineOf(prev)&&!lineOf(next))gapLine(next);
    }
  });
  ui.addEventListener('click',sweepGaps);blocks.addEventListener('keyup',sweepGaps);
  function place(mark){
    if(!mark)return;
    const b=blocks.children[mark.index];
    if(mark.field){
      const input=mark.field==='#title'?title:b?.querySelector(mark.field);
      if(input){const form=input.closest('.richFields');if(form)form.hidden=false;input.focus({preventScroll:true});if(mark.offset!=null)input.setSelectionRange(mark.offset,mark.end);}
      return;
    }
    if(mark.gap){
      const only=blocks.childElementCount===1&&lineOf(blocks.firstElementChild);
      const next=b||null,prev=next?next.previousElementSibling:blocks.lastElementChild;
      if(only)edit.caret(only);
      else if(lineOf(next))edit.caret(lineOf(next));
      else if(lineOf(prev))place({index:Array.from(blocks.children).indexOf(prev),at:Infinity});
      else gapLine(next);
      return;
    }
    if(mark.at!=null){
      if(!lineOf(b))return;
      blocks.focus({preventScroll:true});(ui.getSelection?.()||window.getSelection()).collapse(...caretPoint(lineOf(b),mark.at));selection();return;
    }
    let node=b?.querySelector('.text');for(const i of mark.path)node=node?.childNodes[i];
    if(!node)node=b?.querySelector('.text');if(!node)return;
    blocks.focus({preventScroll:true});const sel=ui.getSelection?.()||window.getSelection();
    sel.collapse(node,Math.min(mark.offset,node.nodeType===3?node.length:node.childNodes.length));selection();
  }
  function step(delta){
    const target=states[position+delta];if(!target||busy)return;
    const spot=changedSpot(states[position],target),here=bookmark(),scroll=$('#scroll'),top=scroll.scrollTop;
    const heights=new Map(Array.from(pictures,([b,p])=>[p.key,b.querySelector('figure img').offsetHeight]));
    position+=delta;
    display({...snapshot(),...target,history:[...target.history],parts:target.parts.map(p=>({...p})),output:null},false);
    // 写真は読み直されるので、出るまで前の高さを保ち、画面が動かないようにする。
    const pending=[];
    for(const [b,p] of pictures){
      const img=b.querySelector('figure img'),height=heights.get(p.key);
      if(height)img.style.minHeight=height+'px';else pending.push(img);
      for(const ev of ['load','error'])img.addEventListener(ev,()=>{img.style.minHeight='';},{once:true});
    }
    scroll.scrollTop=top;
    const mark=delta<0?target.mark:target.after;
    const near=mark&&spot&&(mark.field==='#title'?spot.title:mark.index>=spot.from-1&&mark.index<=spot.to);
    place(spot?near?mark:spot.mark:here);changed();
    if(!spot)return;
    const block=spot.from<spot.to?blocks.children[spot.from]:null,rev=revision;
    showSpot(block);
    for(const img of pending)img.addEventListener('load',()=>{if(rev===revision)showSpot(block);},{once:true});
  }
  // 2つの状態で中身が違う段落の範囲と、その場所を指す印。控えた印が離れた場所を指すときに使う。
  function changedSpot(now,target){
    const key=p=>signatureOf({parts:[p]}),a=now.parts.map(key),z=target.parts.map(key);
    let from=0,tail=0;
    while(from<a.length&&from<z.length&&a[from]===z[from])from++;
    while(tail<a.length-from&&tail<z.length-from&&a[a.length-1-tail]===z[z.length-1-tail])tail++;
    const to=z.length-tail,title=now.title!==target.title;
    if(from===a.length&&from===z.length)return title?{title,from:Infinity,to:-1,mark:{index:-1,field:'#title',offset:target.title.length,end:target.title.length}}:null;
    const isText=p=>['text','heading','subheading'].includes(p?.kind);
    const plain=p=>{const t=document.createElement('template');t.innerHTML=(p.html||'').replace(/<br>/g,'\n');return t.content.textContent;};
    let mark;
    if(from<to&&isText(target.parts[from])){
      const text=plain(target.parts[from]);let at=text.length;
      if(isText(now.parts[from])&&a.length===z.length){
        const old=plain(now.parts[from]);let left=0;
        while(left<old.length&&left<at&&old[left]===text[left])left++;
        for(let i=old.length;i>left&&at>left&&old[i-1]===text[at-1];i--)at--;
      }
      mark={index:from,at};
    }else{
      const next=from<to?from+1:from;
      mark=isText(target.parts[next])?{index:next,at:0}:{index:next,gap:true};
    }
    return {title,from,to,mark};
  }
  function showSpot(block){
    const scroll=$('#scroll'),view=scroll.getBoundingClientRect();
    const bring=r=>{
      if(r.top<view.top+10)scroll.scrollTop+=r.top-view.top-view.height/3;
      else if(r.bottom>view.bottom-10)scroll.scrollTop+=r.bottom-view.bottom+view.height/3;
    };
    if(block?.isConnected&&block.offsetHeight<view.height*.6)bring(block.getBoundingClientRect());
    const focus=ui.activeElement,range=edit.current();
    if(focus?.matches('textarea,input')){if(focus!==title)bring(focus.getBoundingClientRect());return;}
    if(!range)return;
    const box=range.getBoundingClientRect(),n=range.startContainer;
    bring(box.height?box:(n.nodeType===1?n:n.parentElement).getBoundingClientRect());
  }
  // 校正画面が自分で本文を戻したとき、新しい変更にせず履歴の位置だけを合わせる。
  function rewind(delta){
    const now=signatureOf(snapshot());
    if(states[position]?.signature!==now&&states[position+delta]?.signature===now)position+=delta;
    changed();
  }
  ui.addEventListener('beforeinput',e=>{
    if(e.target.closest?.('#pocketPanel')||ui.querySelector('dialog[open]'))return;
    if(['historyUndo','historyRedo'].includes(e.inputType)){
      e.preventDefault();e.stopPropagation();step(e.inputType==='historyUndo'?-1:1);
      return;
    }
    keepMark();
    const line=e.target===blocks&&ui.getSelection()?.focusNode?.parentElement?.closest('.block');
    if(line&&line.dataset.gapLine&&unusedLine(line)){
      // 出しただけの行では、削除キーで隣の写真を消さない。改行は空の段落として残す。
      if(e.inputType.startsWith('delete')){e.preventDefault();e.stopPropagation();}
      else if(e.inputType==='insertParagraph'){delete line.dataset.gapLine;delete line.dataset.cursorPlaceholder;}
    }
  },true);
  // 変更の直前のカーソル位置を控える。貼り付け・日本語入力・ボタンでは beforeinput だけでは足りない。
  function keepMark(){if(states[position]&&!composing)states[position].mark=bookmark();}
  for(const ev of ['paste','cut','dragstart','compositionstart'])ui.addEventListener(ev,keepMark,true);
  ui.addEventListener('keydown',e=>{if(!((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())))keepMark();},true);
  ui.querySelector('nav').addEventListener('mousedown',e=>{if(!e.target.matches('#undo,#redo'))keepMark();});
  $('#undo').onclick=()=>step(-1);$('#redo').onclick=()=>step(1);
  const undoKey=e=>{
    if(e.target.closest?.("#pocketPanel")||e.isComposing||composing||ui.querySelector('dialog[open]')||!(e.ctrlKey||e.metaKey)||e.altKey)return;
    const key=e.key.toLowerCase();if(key!=='z'&&key!=='y')return;
    e.preventDefault();e.stopPropagation();step(key==='y'||e.shiftKey?1:-1);
  };
  ui.addEventListener('keydown',undoKey,true);
  // 写真を外したあとなど、押したボタンが消えてどこにもフォーカスがないときも取り消せるようにする。
  document.addEventListener('keydown',e=>{if(opened&&document.activeElement===document.body)undoKey(e);},listener);
  ui.addEventListener('compositionstart',e=>{if(blocks.contains(e.target))composing=true});
  ui.addEventListener('compositionend',e=>{if(blocks.contains(e.target)){composing=false;changed();}});
  function changed(){
    revision++;editedSinceDisk=true;dirty=true;layout();if(!composing)record();
    clearTimeout(timer);clearTimeout(diskTimer);diskTimer=null;
    const id=uid,rev=revision;
    timer=setTimeout(()=>save(true).then(()=>{
      if(uid===id && revision===rev && (!rootDir&&!editDir||diskTimer!=null))
        msg(rootDir||editDir?'ブラウザーに下書き保存済み。PCへの保存待ちです。':'ブラウザーに下書きを保存しました。');
    }).catch(e=>msg('下書き保存エラー：'+e.message)),400);
    if(rootDir||editDir)diskTimer=setTimeout(()=>save().then(()=>{
      if(uid===id && revision===rev)msg('PCに保存しました：'+(rootDir||editDir).name);
    }).catch(e=>msg(e.message)),5000);
  }
  function part(kind,after){
    const b=document.createElement('div');b.className='block';b.dataset.kind=kind;if(!['text','heading','subheading'].includes(kind))b.contentEditable='false';
    if(after)after.after(b);else blocks.append(b);return b;
  }
  function textBlock(html='',kind='text',after=null){
    const b=part(kind,after),t=document.createElement('div');t.className='text'+(kind==='text'?'':' '+kind);t.innerHTML=html;b.append(t);return b;
  }
  function pickAttachment(after,old){
    const dlg=modal(old?'添付の変更':'PDF・音声ファイルを挿入','<input type="file" accept=".pdf,.mp3,.aac,.m4a"><p class="filename"></p><fieldset hidden><legend>音声プレーヤー</legend><label>タイトル <input class="at" maxlength="256"></label> <label>作者 <input class="author" maxlength="256"></label></fieldset><button class="insert">設定する</button>');
    const q=s=>dlg.querySelector(s),pick=q('[type=file]'),audio=q('fieldset'),at=q('.at'),author=q('.author');
    const media=f=>/\.pdf$/i.test(f?.name||'')?'pdf':'audio';
    function refresh(){const f=pick.files[0]||old?.file;q('.filename').textContent=f?.name||'';audio.hidden=!f||media(f)!=='audio';if(f&&!audio.hidden&&!at.value)at.value=f.name.replace(/\.[^.]+$/,'');}
    at.value=old?.audioTitle||'';author.value=old?.author||'';refresh();pick.onchange=refresh;
    action(dlg,q('.insert'),async()=>{
      const file=pick.files[0]||old?.file;
      if(!file||!file.size||! /\.(pdf|mp3|aac|m4a)$/i.test(file.name))throw Error('PDF・MP3・AAC（M4Aを含む）を選んでください。');
      const type=media(file);
      if(file.size>(type==='pdf'?50:100)*1024*1024)throw Error('noteの容量上限を超えています。');
      if(type==='audio'&&(!at.value.trim()||!author.value.trim()))throw Error('音声タイトルと作者を入力してください。');
      const blob=await writerArchive.ownFile(file);
      const digest=old&&file===old.file&&old.digest?old.digest:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
      const p={kind:'attachment',media:type,file:blob,digest,key:old&&file===old.file?old.key:crypto.randomUUID(),audioTitle:type==='audio'?at.value.trim():'',author:type==='audio'?author.value.trim():''};
      if(old){after.attachment=p;after.querySelector('strong').textContent=attachmentLabel(p);changed();}
      else insertAtCursor(anchor=>attachmentBlock(p,anchor));
      await save();dlg.close();
    });
  }
  function attachmentLabel(p){return (p.media==='audio'?'音声　'+p.audioTitle+' ／ '+p.author+'　':'PDF　')+p.file.name;}
  function attachmentBlock(p,after){
    const b=part('attachment',after);b.attachment=p;
    b.innerHTML='<aside><strong></strong> <button class="replace">変更・差し替え</button> <button class="remove">原稿から外す</button></aside>';
    b.querySelector('strong').textContent=attachmentLabel(p);
    b.querySelector('.replace').onclick=()=>pickAttachment(b,b.attachment);
    b.querySelector('.remove').onclick=()=>{b.remove();changed();};
    return b;
  }
  function imageBlock(p,after){
    const b=part('photo',after);b.innerHTML='<figure><img draggable="true" alt=""><textarea rows="1" class="caption" aria-label="キャプション" placeholder="キャプション"></textarea><details><summary>写真の設定</summary><label>代替テキスト（ALT）<input class="alt"></label><input class="url" placeholder="クリック先URL（空欄は拡大画像）"><label><input type="checkbox" class="newtab"> 新しいタブで開く</label> <button class="edit">写真を加工</button> <button class="replace">差し替え</button><input class="pick" type="file" accept="image/*" hidden></details><button class="remove">原稿から外す</button></figure>';
    pictures.set(b,p);const original=p.file;writerArchive.ownFile(original).then(file=>{if(p.file===original)p.file=file;}).catch(()=>msg('写真「'+original.name+'」を読み込めません。'));const src=URL.createObjectURL(p.file);objectURLs.push(src);b.querySelector('img').src=src;b.querySelector('img').alt=p.file.name;b.querySelector('.alt').value=p.alt||'';b.querySelector('.caption').value=p.caption||'';b.querySelector('.url').value=p.url||'';b.querySelector('.newtab').checked=!!p.newtab;
    async function replace(file,note,edited=false){if(!file)return;
      history.push({...p,time:Date.now(),action:note});const old=p.key;
      for(const field of ['cmsID','uploadName','before','sent','asset'])delete p[field];
      Object.assign(p,{file,edited,key:crypto.randomUUID(),previous:old});
      const url=URL.createObjectURL(file);objectURLs.push(url);b.querySelector('img').src=url;b.querySelector('img').alt=file.name;changed();await save();
    }
    b.querySelector('.edit').onclick=async()=>{try{const v=await writerPhoto(p.file,ui);if(v)await replace(v.file,v.note,true)}catch(e){msg(e.message)}};
    b.querySelector('.replace').onclick=()=>b.querySelector('.pick').click();
    b.querySelector('.pick').onchange=async e=>{try{await replace(e.target.files[0],'ファイル差し替え')}catch(err){msg(err.message)}};
    b.querySelector('.remove').onclick=()=>{history.push({...p,time:Date.now(),action:'原稿から外す'});pictures.delete(b);b.remove();active=null;range=null;changed()};return b;
  }
  function marker(kind,after,value=''){
    const b=part(kind,after);const aside=document.createElement('aside');b.append(aside);
    aside.append(({blank:'空行',page:'改ページ',rule:'区切り線',boxStart:'囲み開始　',boxEnd:'囲み終了',legacy:'原稿の記号　'})[kind]);
    if(kind==='legacy'||kind==='boxStart'){const input=document.createElement(kind==='legacy'?'textarea':'input');input.value=value;
      if(kind==='legacy'){input.style.cssText='width:100%;min-height:140px';input.placeholder='元の原稿にある記号や文章を貼り付け';}
      else input.placeholder='囲み見出し';aside.append(input);
      const slots=kind==='legacy'?asciiWriterFormat.pendingPhotos(value):[];
      if(slots.length){
        b.dataset.pendingPhoto='';input.hidden=true;aside.firstChild.textContent='写真をあとで追加';
        aside.classList.add('pendingPhoto');

        for(const [i,slot] of slots.entries()){
          const line=document.createElement('div'),label=document.createElement('span');
          label.textContent=[slot.name,slot.caption].filter(Boolean).join(' ／ ');
          const pick=document.createElement('input');pick.type='file';pick.accept='image/*';pick.hidden=true;
          const select=document.createElement('button');select.type='button';select.textContent='写真を選ぶ';
          select.onclick=()=>pick.click();
          pick.onchange=async()=>{
            const file=pick.files[0];if(!file)return;
            try{
              const owned=await writerArchive.ownFile(file);
              if(!blocks.contains(b))return;
              let after=b;
              for(const [j,photo] of slots.entries()){
                if(j===i){
                  after=imageBlock({kind:'photo',caption:photo.caption,alt:photo.alt,url:photo.url,newtab:photo.newtab,file:owned,key:crypto.randomUUID()},after);
                }else{
                  after=marker('legacy',after,asciiWriterFormat.photoReference(photo));
                }
                if(j===0){
                  for(const key of ['cursorGap','sticky'])if(b.dataset[key]!==undefined)after.dataset[key]=b.dataset[key];
                }
              }
              b.remove();changed();await save();
            }catch(error){msg(error.message);}
          };
          line.append(label,select,pick);aside.append(line);
          if(!slot.name && slots.length===1){
            const memo=document.createElement('input');memo.placeholder='写真の説明（任意）';
            memo.setAttribute('aria-label',memo.placeholder);memo.value=slot.caption;label.hidden=true;
            memo.oninput=()=>{slot.caption=memo.value;input.value=asciiWriterFormat.photoReference(slot);};
            line.prepend(memo);
          }
        }
      }
      if(kind==='legacy' && (/^\{(?:m|pdf|embed)\}[^\n]*$/.test(value)||/^\{(ul|ol|code)\+\}\n[\s\S]*\n\{\1-\}$/.test(value)||/^\{quote\+\}\n[\s\S]*\n\{quote-\}$/.test(value))){
        input.hidden=true;aside.firstChild.textContent='';
        const field=(label,initial,multi=false)=>{
          const wrap=document.createElement('label');wrap.textContent=label;
          const el=document.createElement(multi?'textarea':'input');el.value=initial;el.style.cssText='display:block;width:100%';
          wrap.append(el);aside.append(wrap);return el;
        };
        const literal=asciiWriterFormat.readBlock(value);
        if(literal?.type==='code'){
          const el=field('コード枠',literal.body,true);el.rows=5;el.style.fontFamily='monospace';el.spellcheck=false;
          el.oninput=()=>{input.value=asciiWriterFormat.writeBlock('code',el.value);};
        }else if(literal||value.startsWith('{quote+}')){
          const rows=value.split('\n').slice(1,-1);
          const credit=!literal&&rows.at(-1)?.startsWith('{source}')?rows.pop().slice(8):'';
          const name=literal?(literal.type==='ol'?'番号付きリスト':'箇条書き'):'引用';
          const body=field(name,literal?literal.body:rows.join('\n'),true);
          body.className='richBody';body.rows=2;
          if(literal)body.placeholder='1行に1項目。半角スペース2個で1段下げます。';
          const src=literal?null:field('出典（任意）',credit);
          if(src)src.className='richCredit';
          const preview=document.createElement('div');preview.className='notePreview';
          preview.tabIndex=0;preview.setAttribute('role','group');preview.setAttribute('aria-label',name+'。Enterで編集');
          const form=document.createElement('div');form.className='richFields';
          form.append(body.parentElement);
          if(literal){
            for(const [label,link] of [['太字',false],['リンク',true]]){
              const tool=document.createElement('button');tool.type='button';tool.textContent=label;
              tool.onmousedown=e=>e.preventDefault();
              tool.onclick=()=>{
                const start=body.selectionStart,end=body.selectionEnd;
                const selection=body.value.slice(start,end);
                if(!selection||/[{}\r\n]/.test(selection)){msg('項目内で装飾する文字列を選択してください。');body.focus();return;}
                let markup='{b '+selection+'}';
                if(link){
                  const raw=prompt('リンク先のURL（https:// または http://）');
                  if(!raw)return;
                  try{const url=asciiWriterFormat.embedURL(raw).replaceAll(';','%3B');markup='{link '+url+';'+selection+'}';}
                  catch(err){msg(err.message);return;}
                }
                body.setRangeText(markup,start,end,'end');body.focus();
                body.dispatchEvent(new Event('input',{bubbles:true}));
              };
              form.append(tool);
            }
          }
          if(src)form.append(src.parentElement);
          const done=document.createElement('button');done.type='button';done.textContent='編集を終える';form.append(done);
          aside.append(preview,form);aside.classList.add('richMarker');
          function renderPreview(){
            preview.replaceChildren();
            if(!body.value.trim()&&!src?.value){preview.textContent=name+'を入力';return;}
            if(!literal){asciiWriterFormat.appendQuotation(preview,body.value.split('\n'),src.value);return;}
            try{preview.innerHTML=asciiWriterFormat.blockHTML({type:literal.type,body:body.value});}
            catch(err){preview.textContent=err.message;}
          }
          function begin(){form.hidden=false;body.focus();}
          function end(focus){form.hidden=true;if(focus)preview.focus();}
          body.oninput=()=>{input.value=literal?asciiWriterFormat.writeBlock(literal.type,body.value):
            ['{quote+}',body.value,...(src.value?['{source}'+src.value]:[]),'{quote-}'].join('\n');renderPreview();};
          if(src)src.oninput=body.oninput;
          preview.onclick=begin;
          preview.onkeydown=e=>{if(e.target===preview&&['Enter',' '].includes(e.key)){e.preventDefault();e.stopPropagation();begin();}};
          form.onkeydown=e=>{if(e.key==='Escape'&&!e.isComposing){e.preventDefault();e.stopPropagation();end(true);}};
          form.onfocusout=e=>{if(!form.contains(e.relatedTarget))end(false);};
          done.onclick=()=>end(true);
          b.beginRichEdit=begin;
          form.hidden=true;renderPreview();
        }else{
          const tag=value.slice(0,value.indexOf('}')+1);
          const el=field(tag==='{m}'?'動画URL':tag==='{embed}'?'埋め込むURL':'PDF添付メモ（ファイル名）',value.slice(tag.length));
          el.oninput=()=>{input.value=tag+el.value;};
        }
      }
    }
    const remove=document.createElement('button');remove.textContent=['boxStart','boxEnd'].includes(kind)?'囲みを外す':'外す';remove.onclick=()=>{b.remove();changed()};aside.append(remove);return b;
  }
  const pageBlock=after=>marker('page',after);
  function selection(){
    const s=ui.getSelection?.()||window.getSelection();
    if(s.rangeCount){
      const r=s.getRangeAt(0),b=r.startContainer.parentElement?.closest('.block');
      if(b && blocks.contains(b)){active=b;range=b.querySelector('.text')?.contains(r.commonAncestorContainer)?r.cloneRange():null;}
    }
    return s;
  }
  function insertAtCursor(insert){
    let anchor=active?.isConnected?active:blocks.lastElementChild;
    const t=anchor?.querySelector('.text');
    let tail='';
    const original=anchor;
    if(t && range && t.contains(range.endContainer)){
      const r=range.cloneRange();r.collapse(false);r.setEnd(t,t.childNodes.length);
      const tmp=document.createElement('div');tmp.append(r.extractContents());tail=inline(tmp);
    }
    anchor=insert(anchor);
    if(original && unusedHeading(original.dataset,t))original.remove();
    active=textBlock(tail,'text',anchor);range=null;edit.caret(active.firstChild);changed();
  }
  function addFiles(files){const imgs=Array.from(files).filter(f=>f.type.startsWith('image/'));if(!imgs.length)return;
    insertAtCursor(a=>{for(const file of imgs)a=imageBlock({kind:'photo',file,key:crypto.randomUUID()},a);return a;});
  }
  function dispose(){lifecycle.abort();clearTimeout(diskTimer);clearTimeout(timer);objectURLs.forEach(u=>URL.revokeObjectURL(u));db?.close();host.remove();}
  function showIdentity(){
    const label=title.value.trim()||'無題の原稿';
    $('#currentTitle').textContent=label;$('#currentTitle').title=label;
    const eid=new URL(offline?(linkedPage||savedURL):savedURL,savedURL).searchParams.get('eid');
    $('#currentIds').textContent=category+'　原稿ID '+uid+(/^\d+$/.test(eid)&&Number(eid)>0?'　CMS記事ID '+eid:'');
    // CMS の上では、普通に開いた画面とは保存領域も保存先の指定も別になるので、そのことと記事の件数を出す
    $('#folderHint').textContent=(offline?'':'CMS上で編集中　')+(rootDir?'保存先　'+rootDir.name+(!offline&&rootCount!==null?'（記事 '+rootCount+'件）':'')+' ／ '+(savedPath||'記事'):offline?'保存先　このブラウザー内':'保存先　このCMSのページ内（普通に開いたHG3ワードからは見えません）');
    $('#folderHint').title=$('#folderHint').textContent;$('#currentIds').title=$('#currentIds').textContent;
    if(offline)document.title=label+'｜HG3ワード';
  }
  // Keep the stored title single-line, including text pasted from other apps.
  title.addEventListener('beforeinput',e=>{
    if(!e.isComposing && ['insertLineBreak','insertParagraph'].includes(e.inputType))e.preventDefault();
  });
  title.addEventListener('input',()=>{
    if(title.value.includes('\n')){
      const start=title.selectionStart,end=title.selectionEnd,direction=title.selectionDirection;
      title.value=title.value.replace(/\n/g,' ');
      title.setSelectionRange(start,end,direction);
    }
    showIdentity();
  });
  function unusedHeading(part,content){
    return ['heading','subheading'].includes(part.kind) && part.sticky===undefined &&
      !part.cursorGap && !content.textContent.trim();
  }
  function display(draft={},reset=true){
    ui.dispatchEvent(new Event("writer-stop-voice"));
    if(uid!==draft.uid)ui.dispatchEvent(new Event("writer-research-reset"));
    const changingArticle=uid!==draft.uid;
    if(changingArticle)editedSinceDisk=false;
    cover=draft.cover||null;noteToc=!!draft.noteToc;
    versions=draft.versions||[];versionPhotos=draft.versionPhotos||[];pairs=[];
    blocks.replaceChildren();pictures.clear();objectURLs.splice(0).forEach(u=>URL.revokeObjectURL(u));active=range=null;
    mdHash=draft.mdHash||'';savedPath=draft.savedPath||'';articleFolder=draft.folder||'';cursorTail=draft.cursorTail||'';cursorState=draft.cursorState||null;lastDisk=draft.diskRevision??draft.updated??0;dirty=false;uid=draft.uid||crypto.randomUUID();created=draft.created||Date.now();category=draft.category||'未分類';
    if(changingArticle)ui.dispatchEvent(new Event('writer-pocket-article'));
    output=draft.output??null;history=draft.history||[];linkedPage=draft.linkedPage||(offline?'':savedURL);title.value=draft.title||'';
    title.hidden=!title.value;
    showIdentity();
    for(const p of draft.parts||[]){
      if(p.kind==='attachment')attachmentBlock(p,null);
      else if(p.kind==='photo')imageBlock(p,null);
      else if(['blank','page','rule','legacy','boxStart','boxEnd'].includes(p.kind))marker(p.kind,null,p.source||p.label||'');
      else {const template=document.createElement('template');template.innerHTML=p.html||'';
        if(reset && unusedHeading(p,template.content))continue;
        textBlock(inline(template.content),p.kind);}
      if(p.sticky!==undefined){blocks.lastElementChild.dataset.sticky=p.sticky;writerStickyCard(blocks.lastElementChild);}
      if(p.cursorGap)blocks.lastElementChild.dataset.cursorGap=p.cursorGap;
    }
    if(!blocks.childElementCount){const b=textBlock();if(draft.parts?.length===0)b.dataset.cursorPlaceholder='1';}
    layout();if(reset){states=[];position=-1;record();if(!versions.length && draft.parts?.length)checkpoint('編集開始時');}
  }
  try{
    db=await openDB();
    mediaChoice=(await setting(undefined,'writer-media-default'))?.choice||null;
    const extra=await setting(undefined,'edited-folder');if(extra && await extra.queryPermission({mode:'readwrite'})==='granted')editDir=extra;
    const remembered=await setting();if(remembered){
      rememberedRoot=remembered;
      if(await remembered.queryPermission({mode:'readwrite'})==='granted'){rootDir=remembered;try{await chrome.storage.local.set({saveFolderName:remembered.name});}catch{}countRoot(remembered);}
      else rootPermissionMissing=true;
    }

  }catch(e){msg('下書きを開けません：'+e.message);$('#exit').onclick=dispose;$('#export').disabled=true;return;}
  ui.addEventListener('writer-reconnect-root',()=>{ensureRoot().catch(e=>msg(e.message));},listener);
  ui.addEventListener('writer-pick-root',async e=>{
    try{
      const expected=e.detail?.expected;
      if(rootDir&&rootDir.name===expected){msg('保存フォルダーは「'+expected+'」のままです。');return;}
      if(rememberedRoot?.name===expected&&await reconnectRoot())return;
      let dir;
      try{dir=await showDirectoryPicker({mode:'readwrite',id:'writer-root'});}catch(err){if(err.name==='AbortError')return;throw err;}
      if(expected&&dir.name!==expected&&!confirm('選んだ「'+dir.name+'」は、設定ファイルの「'+expected+'」と名前が違います。このフォルダーを使いますか？'))return;
      if(!await confirmRoot(dir))return;
      if(opened)await flush();
      await useRoot(dir);msg('保存フォルダーを「'+dir.name+'」にしました。');
    }catch(err){msg(err.message);}
  },listener);
  blocks.addEventListener('focusin',e=>{const b=e.target.closest('.block');if(b && b!==active){active=b;range=null;}});
  for(const ev of ['keyup','mouseup','input'])blocks.addEventListener(ev,selection);
  ui.querySelector('article').addEventListener('input',changed);
  ui.querySelector('nav').addEventListener('mousedown',e=>{if(e.target.tagName==='BUTTON'){selection();e.preventDefault()}});
  $('#photo').onclick=()=>$('#files').click();
  $('#files').onchange=e=>{addFiles(e.target.files);e.target.value='';};
  const edit=writerGestures({ui,listener,blocks,pictures,textBlock,imageBlock,attachmentBlock,marker,inline,changed,msg,selection,
    article:()=>uid, remember:(b,r)=>{active=b;range=r;},
    removed:b=>{const p=pictures.get(b);if(p){history.push({...p,time:Date.now(),action:'原稿から外す'});pictures.delete(b);}}});
  edit.gapLine=next=>{gapLine(next);sweepGaps();};edit.sweepGaps=sweepGaps;
  const openAI=start=>writerAIDialog({ui,blocks,edit,modal,msg,changed,checkpoint,rewind,series,start}).catch(e=>msg(e.message));
  $('#ai').onclick=()=>openAI();
  ui.addEventListener('writer-inline-ai',e=>{if(!ui.querySelector('dialog[open]'))openAI({mode:'replace',ask:e.detail?.ask===true});},listener);
  for(const kind of ['heading','subheading'])$('#'+kind).onclick=()=>{
    const r=edit.current()||range;
    const targets=r&&!r.collapsed?Array.from(blocks.querySelectorAll('.block > .text')).filter(t=>{
      const span=document.createRange();span.selectNodeContents(t);
      return r.compareBoundaryPoints(Range.END_TO_START,span)<0 && r.compareBoundaryPoints(Range.START_TO_END,span)>0;
    }):[active?.querySelector('.text')||blocks.querySelector('.text')].filter(Boolean);
    if(!targets.length)return;
    const next=targets.every(t=>t.parentElement.dataset.kind===kind)?'text':kind;
    for(const t of targets){t.parentElement.dataset.kind=next;t.className=next==='text'?'text':'text '+next;}
    if(r&&blocks.contains(r.commonAncestorContainer))edit.show(r);else edit.caret(targets[0]);
    changed();
  };
  function insertStructured(value){
    let block;insertAtCursor(anchor=>block=marker('legacy',anchor,value));
    block.beginRichEdit?.();
  }
  for(const [id,type] of [['listUL','ul'],['listOL','ol'],['codeBlock','code']])
    $('#'+id).onclick=()=>insertStructured(asciiWriterFormat.writeBlock(type,''));
  $('#mediaEmbed').onclick=()=>insertAtCursor(a=>marker('legacy',a,'{embed}'));
  $('#noteLayout').onclick=()=>{
    const dlg=modal('noteの見出し画像・目次','<p>見出し画像</p><select aria-label="見出し画像"></select> <input type="file" accept="image/*"><p><label><input type="checkbox"> 最初の見出しの前に目次を入れる</label></p><button class="apply">設定する</button>');
    const list=dlg.querySelector('select'),pick=dlg.querySelector('[type=file]'),toc=dlg.querySelector('[type=checkbox]');
    const choices=[null,...(cover?[cover]:[]),...snapshot().parts.filter(p=>p.kind==='photo'&&p.key!==cover?.key)];
    for(const p of choices)list.add(new Option(p?p.file.name:'指定なし',String(list.length)));
    list.selectedIndex=cover?1:0;toc.checked=noteToc;
    list.onchange=()=>{pick.value='';};
    pick.onchange=()=>{if(pick.files.length)list.selectedIndex=-1;};
    dlg.querySelector('.apply').onclick=async()=>{
      try{
        const file=pick.files[0];
        const selected=file?{key:crypto.randomUUID(),file:await writerArchive.ownFile(file)}:choices[list.selectedIndex];
        cover=selected?{key:selected.key,file:selected.file}:null;noteToc=toc.checked;
        changed();await save();dlg.close();
      }catch(e){dlg.querySelector('[role=status]').textContent=e.message;}
    };
  };
  $('#video').onclick=()=>insertAtCursor(a=>marker('legacy',a,'{m}'));
  $('#quotation').onclick=()=>insertStructured('{quote+}\n\n{source}\n{quote-}');
  $('#attach').onclick=()=>pickAttachment();
  $('#pdfRef').onclick=()=>insertAtCursor(a=>marker('legacy',a,'{pdf}'));
  $('#rule').onclick=()=>insertAtCursor(a=>marker('rule',a));
  $('#photoSlot').onclick=()=>insertAtCursor(a=>marker('legacy',a,'{p}'));
  $('#legacy').onclick=()=>insertAtCursor(a=>marker('legacy',a));
  $('#box').onclick=()=>{let inner;insertAtCursor(a=>{const begin=marker('boxStart',a);inner=textBlock('','text',begin);return marker('boxEnd',inner)});edit.caret(inner.firstChild)};
  $('#page').onclick=()=>insertAtCursor(pageBlock);
  function restore(){if(!range || !active?.contains(range.commonAncestorContainer))return false;blocks.focus();const s=ui.getSelection?.()||window.getSelection();s.removeAllRanges();s.addRange(range);return true;}
  $('#bold').onclick=()=>{if(restore()){document.execCommand('bold');changed();}};
  $('#link').onclick=()=>{if(!range||range.collapsed){msg('リンクにする文字を選択してください。');return;}
    const url=prompt('リンク先のURL');if(!url)return;
    try{const a=document.createElement('a');a.href=linkURL(url);if(confirm('リンクを新しいタブで開きますか？'))a.target='_blank';
      a.textContent=range.toString();range.deleteContents();range.insertNode(a);range=null;changed();}catch(e){msg(e.message);}
  };
  $('#export').onclick=async()=>{
    if(busy)return;busy=true;ui.querySelector('article').inert=true;ui.querySelector('nav').inert=true;$('#library').disabled=$('#exit').disabled=$('#export').disabled=true;
    const fallback=$('#fallback');fallback.hidden=true;
    try{
      let depth=0;for(const b of blocks.children){if(b.dataset.kind==='boxStart')depth++;if(b.dataset.kind==='boxEnd' && --depth<0)break;}if(depth!==0)throw Error('囲み開始と囲み終了の数・順序を確認してください。');
      if(location.href!==savedURL)throw Error('対象の記事が変わりました。');
      let data=snapshot();
      const pdf=p=>p.kind==='attachment'||p.kind==='legacy' && /^\{pdf\}[^\n]*$/.test(p.source);
      const omitted=data.parts.filter(pdf);
      if(omitted.length && !confirm('ASCII CMSでは次のファイルを添付できません。原稿には残ります。\n'+omitted.map(p=>'・'+(p.file?.name||p.source?.slice(5)||'名称未入力')).join('\n')+'\n添付を除いて入稿を続けますか？'))return;
      data={...data,parts:data.parts.filter(p=>!pdf(p))};
      const dest=rootDir,edits=editDir,media=mediaChoice;for(const p of data.parts)if(p.url?.trim())linkURL(p.url.trim());
      checkpoint('CMS入稿前');await save();const pics=Array.from(blocks.children).filter(b=>pictures.has(b)).map(b=>pictures.get(b));
      const assets=new Map();
      for(const p of pics)if(!assets.has(p.key)||p.cmsID)assets.set(p.key,p);
      const sync=()=>{for(const p of pics){const ref=assets.get(p.key);for(const k of ['cmsID','sent','before','uploadName'])if(k in ref)p[k]=ref[k];else delete p[k];}
        for(const group of [versionPhotos,...states.map(state=>state.parts)])for(const p of group){const ref=assets.get(p.key);if(ref)for(const k of ['cmsID','sent','before','uploadName'])if(k in ref)p[k]=ref[k];else delete p[k];}return save();};
      const {cmsOriginalSize=false}=await chrome.storage.local.get('cmsOriginalSize');
      const tags=await asciiWriterCMS.upload([...assets.values()],sync,msg,cmsOriginalSize?0:1200);await sync();
      const known=new Map();
      await asciiWriterCMS.named([...new Set(data.parts.filter(p=>p.kind==='legacy').flatMap(p=>asciiWriterFormat.refs(p.source)))],known);
      const rendered=data.parts.map(p=>{
        if(p.kind==='blank')return '<br/>';
        if(p.kind==='rule')return '<hr />';
        if(p.kind==='boxStart')return '<div class="column"><h2>'+esc(p.label)+'</h2><p></p>';
        if(p.kind==='boxEnd')return '<p></p></div>';
        if(p.kind==='legacy')return asciiWriterFormat.convert(p.source,known);
        if(p.kind==='page')return '<hr class="page" data-content="改ページ" /><!--next<>next-->';
        if(p.kind==='photo'){
          const html=asciiWriterFormat.renderImage('p',[p.key,esc(p.caption).replace(/\n/g,'<br>'),p.url.trim(),p.newtab?'newtab':''],tags);
          if(!p.alt)return html;
          const template=document.createElement('template');template.innerHTML=html;
          template.content.querySelector('img').setAttribute('alt',p.alt);
          return template.innerHTML;
        }
        if(!p.html.trim())return '';
        return p.kind==='subheading'?'<h3>'+p.html+'</h3>':p.kind==='heading'?'<h2>'+p.html+'</h2>':'<p>'+p.html+'</p>';
      });
      const rows=data.parts.map((p,i)=>{
        const bullet=p.kind==='text' && asciiWriterFormat.isBullet(p.html);
        return {inline:p.kind==='text'?p.html:null,html:bullet?p.html:rendered[i],bullet,spacer:p.kind==='text' && !p.html.trim()};
      });
      const html=asciiWriterFormat.groupBullets(rows).filter(Boolean).join('\n');
      output=html;linkedPage=savedURL;await save();
      try{await navigator.clipboard.writeText(html);msg('本文HTMLをコピーしました。「原稿を閉じる」を押し、CMSの本文ソース欄に Ctrl＋V で貼り付けてください。');}
      catch{fallback.hidden=false;fallback.value=html;fallback.select();msg('本文HTMLができました。選択済みのソースを Ctrl＋C でコピーしてください。');}
    }catch(e){msg(e.message)}finally{ui.querySelector('article').inert=false;ui.querySelector('nav').inert=false;$('#library').disabled=$('#exit').disabled=$('#export').disabled=busy=false;}
  };
  if(offline)$('#export').onclick=()=>modal('ASCII CMS入稿','<p>この原稿を保存して閉じ、VPN接続後、ASCII CMSで入稿先の記事編集画面を開いてください。</p><p>そのタブでHG3ワードの拡張アイコンを押し、「ファイル」→「開く」で同じ原稿を選びます。「その他」→「ASCII CMS入稿…」で写真を登録し、本文HTMLをコピーできます。</p>');
  function checkpoint(label){
    const d=snapshot(),v=writerVersions.capture(d,label);
    const latest=versions.at(-1);
    if(latest && latest.title===v.title && latest.cursorTail===v.cursorTail && JSON.stringify(latest.parts)===JSON.stringify(v.parts))return;
    const known=new Set(versionPhotos.map(p=>p.key));
    for(const p of d.parts)if((p.kind==='photo'||p.kind==='attachment')&&!known.has(p.key)){versionPhotos.push({...p});known.add(p.key);}
    versions.push(v);
  }
  $('#versions').onclick=()=>{
    if(busy)return;
    const dialog=document.createElement('dialog');ui.append(dialog);
    dialog.style.cssText='width:min(850px,92vw);max-height:85vh;overflow:auto';
    dialog.innerHTML='<h2>版の履歴</h2><p>版を選ぶと現在の原稿と比較できます。変更ごとに戻せます。</p><input class="name" placeholder="版の名前（任意）"> <button class="add">現在の版を保存</button> <button class="close">閉じる</button><p><select aria-label="比較する版"></select> <button class="all">この版を丸ごと復元</button></p><p role="status"></p><div class="diff"></div>';
    const q=s=>dialog.querySelector(s),list=q('select'),note=t=>q('[role=status]').textContent=t;
    function options(selected=versions.length-1){
      list.replaceChildren();
      versions.forEach((v,i)=>list.prepend(new Option(new Date(v.time).toLocaleString()+'　'+v.label,String(i))));
      list.value=String(selected);refresh();
    }
    function describe(p){
      if(!p)return '（なし）';
      if(p.kind==='attachment')return (p.audioTitle||'添付')+'　'+(assets.get(p.key)?.file?.name||'');
      if(p.kind==='photo')return '写真 '+(assets.get(p.key)?.file?.name||'')+'　'+(p.caption||'')+(p.url?'　'+p.url:'')+(p.newtab?'（新しいタブ）':'');
      if(p.html){const t=document.createElement('template');t.innerHTML=p.html;return t.content.textContent;}
      return p.label||p.source||({blank:'空行',page:'改ページ',rule:'区切り線',boxStart:'囲み開始',boxEnd:'囲み終了',text:'空の段落'})[p.kind]||p.kind;
    }
    const previews=[];function release(){for(const url of previews.splice(0))URL.revokeObjectURL(url);}
    let assets=new Map(),working=false;
    function materialize(p){if(!['photo','attachment'].includes(p.kind))return {...p};const asset=assets.get(p.key);if(!asset?.file)throw Error('過去版の写真ファイルを読み込めません。');return {...asset,...p};}
    async function run(fn){if(working)return;working=true;dialog.inert=true;try{await fn();}catch(e){note(e.message);}finally{working=false;dialog.inert=false;}}
    async function restoreVersion(v,item){
      const d=snapshot(),selected=Number(list.value);
      if(!item){d.title=v.title;d.parts=v.parts.map(materialize);d.cursorTail=v.cursorTail;}
      else if(item.title)d.title=v.title;
      else d.parts.splice(item.at,item.remove,...(item.old?[materialize(item.old)]:[]));
      if(!writerVersions.balanced(d.parts))throw Error('囲みの開始・終了を片方だけ戻すことはできません。版全体の復元を使えます。');
      checkpoint('復元前');await save();
      display({...d,versions:[...versions],versionPhotos:[...versionPhotos],output:null},false);changed();await save();
      options(selected);note('復元しました。復元前の原稿も履歴に残っています。');
    }
    function refresh(){
      const v=versions[Number(list.value)],d=snapshot(),area=q('.diff');release();area.replaceChildren();q('.all').disabled=!v;
      if(!v){note('「現在の版を保存」で、ここからの変更と比較できます。');return;}
      assets=new Map([...versionPhotos,...d.history,...d.parts].filter(p=>p.file).map(p=>[p.key,p]));
      const edits=writerVersions.changes(v,d);if(v.title!==d.title)edits.unshift({title:true});
      note(edits.length?'変更 '+edits.length+' 件':'本文・写真・タイトルはこの版と同じです。');
      for(const e of edits){
        const row=document.createElement('section');row.style.cssText='padding:10px 0;border-top:1px solid #ddd;white-space:pre-wrap;overflow-wrap:anywhere';
        const describeChange=p=>describe(p)+(p?.sticky!==undefined?'　［付箋］'+p.sticky:'');
        const old=e.title?v.title:describeChange(e.old),now=e.title?d.title:describeChange(e.current);
        row.append(e.title?'記事タイトル':'本文 '+(e.at+1)+'番目');
        const columns=document.createElement('div');columns.className='comparison';row.append(columns);
        let lead=0,tail=0;while(lead<old.length && lead<now.length && old[lead]===now[lead])lead++;
        while(tail<old.length-lead && tail<now.length-lead && old.at(-tail-1)===now.at(-tail-1))tail++;
        for(const [label,value,p] of [['修正前（選択した版）',old,e.old],['修正後（現在の原稿）',now,e.current]]){
          const cell=document.createElement('div'),heading=document.createElement('b');heading.textContent=label;cell.append(heading);
          const file=assets.get(p?.key)?.file;if(file){const img=document.createElement('img');img.src=URL.createObjectURL(file);previews.push(img.src);cell.append(img);}
          if(old===now && !e.title){cell.append(value,document.createElement('br'),p?.html||p?.kind||'');}
          else{const mark=document.createElement('mark');mark.textContent=value.slice(lead,value.length-tail);cell.append(value.slice(0,lead),mark,value.slice(value.length-tail));}
          columns.append(cell);
        }
        const btn=document.createElement('button');btn.textContent='この変更だけ戻す';btn.onclick=()=>run(()=>restoreVersion(v,e));row.append(btn);area.append(row);
      }
    }
    q('.add').onclick=()=>run(async()=>{checkpoint(q('.name').value.trim()||'手動保存');await save();q('.name').value='';options();});
    q('.all').onclick=()=>run(()=>restoreVersion(versions[Number(list.value)],null));
    q('.close').onclick=()=>dialog.close();dialog.oncancel=e=>{if(working)e.preventDefault()};dialog.onclose=()=>{release();dialog.remove()};list.onchange=refresh;options();dialog.showModal();
  };
  $('#cursor').onclick=()=>{
    const dialog=document.createElement('dialog');ui.append(dialog);
    dialog.innerHTML='<h2>外部エディター連携</h2><p>作業ファイルを書き出し、Cursor または VS Code で開いて編集・保存します。この画面に戻って「修正を取り込む」を押してください。</p><p class="file"></p><button class="out">作業ファイルを書き出す</button> <button class="in">修正を取り込む</button> <button class="close">閉じる</button><p role="status"></p>';
    const q=s=>dialog.querySelector(s),note=t=>q('[role=status]').textContent=t;
    const state=()=>{q('.file').textContent=cursorState?.name||'';q('.in').disabled=!cursorState;};
    const key='cursor-working-file:'+uid;
    async function run(work){
      dialog.querySelectorAll('button').forEach(b=>b.disabled=true);dialog.oncancel=e=>e.preventDefault();
      try{await work();}catch(e){if(e.name!=='AbortError')note(e.message);}
      finally{dialog.querySelectorAll('button').forEach(b=>b.disabled=false);dialog.oncancel=null;state();}
    }
    q('.out').onclick=()=>run(async()=>{
      const d=snapshot(),base=await writerSikuli.signature(d);
      const handle=await showSaveFilePicker({suggestedName:(d.title||'原稿').replace(/[<>:"/\\|?*]/g,'＿').slice(0,70)+'_作業用.txt',types:[{description:'原稿',accept:{'text/plain':['.txt']}}]});
      const previous=await (await handle.getFile()).text();
      if(previous.trim() && !confirm('「'+handle.name+'」の内容を現在の原稿で置き換えますか？'))return;
      const id=crypto.randomUUID(),w=await handle.createWritable();
      try{await w.write('ASCII-WRITER '+id+'\n'+writerSikuli.encode(d).body);await w.close();}catch(e){await w.abort().catch(()=>{});throw e;}
      await setting(handle,key);cursorState={id,base,format:"sikuli",name:handle.name};dirty=true;await save();note('Cursor または VS Code でこのファイルを開いて編集できます。');
    });
    q('.in').onclick=()=>run(async()=>{
      let handle=await setting(undefined,key);
      if(!handle || await handle.requestPermission({mode:'read'})!=='granted'){
        [handle]=await showOpenFilePicker({multiple:false});
      }
      const raw=(await (await handle.getFile()).text()).replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
      const split=raw.indexOf('\n');
      if(split<0 || raw.slice(0,split)!=='ASCII-WRITER '+cursorState.id)throw Error('この記事から書き出した作業ファイルを選んでください。');
      await queue.catch(()=>{});const current=snapshot();
      const codec=cursorState.format==='sikuli'?writerSikuli:writerCursor;
      if(await codec.signature(current)!==cursorState.base)throw Error('エディター側でも本文・写真の並びが変わりました。両方の原稿を残すため取り込みを中止しました。現在の原稿を別名で書き出し、外部エディターで比較できます。');
      const next=codec.decode(raw.slice(split+1),current);
      // Keep the original object for every photo/marker. Only the text blocks and title are replaced.
      for(const p of next.parts){
        if(!['text','heading','subheading'].includes(p.kind))continue;
        const template=document.createElement('template');template.innerHTML=p.html;p.html=inline(template.content);
      }
      const base=await codec.signature(next);
      const layoutChanged=codec===writerSikuli && (next.cursorTail!== (current.cursorTail||'') || next.parts.length!==current.parts.length || next.parts.some((p,i)=>p.kind!==current.parts[i]?.kind || p.cursorGap!==current.parts[i]?.cursorGap));
      if(base===cursorState.base && !layoutChanged){note('本文に変更はありません。');return;}
      next.cursorState={...cursorState,base};next.output=null;
      checkpoint('外部編集の取り込み前');next.versions=[...versions];next.versionPhotos=[...versionPhotos];
      display(next);editedSinceDisk=true;dirty=true;await save();note('外部エディターの修正を取り込みました。');
    });
    q('.close').onclick=()=>dialog.close();dialog.onclose=()=>dialog.remove();state();dialog.showModal();
  };

  function screen(on){
    if(!on)ui.dispatchEvent(new Event("writer-research-reset"));
    if(opened&&!on){try{sessionStorage.removeItem(recoveryKey);}catch{}$('#resume').hidden=true;}
    if(on)$('#resume').hidden=true;
    opened=on;ui.host.toggleAttribute('data-start',!on);
    if(!on){$('#currentTitle').textContent='HG3ワード';$('#currentIds').textContent='';if(offline)document.title='HG3ワード';}
    $('#exit').textContent=on?'原稿を閉じる':'終了';
    $('#fallback').hidden=true;msg('');if(!on)refreshDecks();
  }
  function modal(heading,body){
    const el=document.createElement('dialog');ui.append(el);
    el.innerHTML='<h2></h2>'+body+'<p role="status"></p><button class="cancel">閉じる</button>';
    el.querySelector('h2').textContent=heading;
    el.querySelector('.cancel').onclick=()=>el.close();
    el.onclose=()=>el.remove();el.showModal();
    return el;
  }
  function action(el,button,fn){
    button.onclick=async()=>{
      if(el.inert)return;el.inert=true;el.oncancel=e=>e.preventDefault();
      try{await fn();}catch(e){if(e.name!=='AbortError')el.querySelector('[role=status]').textContent=e.message;}
      finally{el.inert=false;el.oncancel=null;}
    };
  }
  function browserDrafts(){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('drafts'),req=tx.objectStore('drafts').openCursor(),out=[];
      req.onsuccess=()=>{const c=req.result;if(!c)return;const d=c.value;
        if(d?.uid && Array.isArray(d.parts))out.push({d});c.continue();};
      tx.oncomplete=()=>resolve(out);tx.onabort=()=>reject(tx.error);
    });
  }
  async function records(onIssue=(path)=>msg('読み込めない保存先：'+path+'。「設定」→「保存先設定」を確認してください。')){
    const merged=new Map();
    function merge(row){
      if(!merged.has(row.d.uid)||(merged.get(row.d.uid).d.updated||0)<=(row.d.updated||0))merged.set(row.d.uid,row);
    }
    try{for(const row of await browserDrafts())merge(row);}
    catch(error){onIssue('ブラウザー内の下書き',error);}
    if(rootDir){
      for(const row of await writerArchive.list(rootDir,onIssue))merge(row);
    }else if(rootPermissionMissing)onIssue('前回の保存フォルダー「'+(rememberedRoot?.name||'')+'」（「再接続」を押してください）');
    return [...merged.values()];
  }
  async function flush(){
    const source=uid,rev=revision;
    try{if(opened && dirty)await save();else await queue;}
    catch(e){throw Error('現在の原稿を保存できないため操作を中止しました。'+e.message);}
    if(source!==uid||rev!==revision||(opened&&dirty))
      throw Error('編集中に内容が変わりました。もう一度操作してください。');
  }
  function readable(d){
    if(d.title?.trim())return d.title.trim();
    const p=d.parts.find(p=>p.html?.trim()||p.caption||p.file?.name||p.filename);
    const t=document.createElement('template');t.innerHTML=p?.html||'';
    const excerpt=(t.content.textContent||p?.caption||p?.file?.name||p?.filename||'').trim().slice(0,40);
    return excerpt?'（無題）'+excerpt:'無題の原稿';
  }
  async function categories(){
    const names=new Set(['未分類',category||'未分類',...(await records()).map(r=>r.d.category||'未分類')]);
    if(rootDir){const dir=await rootDir.getDirectoryHandle('記事',{create:true});
      for await(const entry of dir.values())if(entry.kind==='directory')names.add(entry.name.replace(/^g-/,''));}
    return [...names].sort((a,b)=>a.localeCompare(b,'ja'));
  }
  async function finishSwitch(confirmed){
    if(!confirmed)return beforeSwitch();
    if(confirmed.uid!==uid||confirmed.opened!==opened)
      throw Error('編集中の記事が切り替わりました。もう一度操作してください。');
    if(confirmed.revision!==revision||dirty)return beforeSwitch();
    await flush();return true;
  }
  async function choose(mode,confirmed){
    if(busy)return;
    const importing=mode==='Wordから取り込む',isNew=importing||mode==='新規作成',copy=mode==='別名で保存';
    const el=modal(mode,'<label>記事名 <input class="name"></label><label>媒体・連載 <select class="cat"></select></label><label class="newlabel" hidden>新しい分類名 <input class="newcat"></label><p class="destination"></p><button class="go"></button>');
    const q=s=>el.querySelector(s),cat=q('.cat'),name=q('.name');
    const moving=mode==='連載を変更';
    if(moving){
      name.parentElement.hidden=true;
      cat.parentElement.firstChild.textContent='移動先の媒体・連載 ';
    }
    const copyId=copy?crypto.randomUUID():null;
    if(mode==='新規作成')name.placeholder='任意・あとから入力できます';
    if(importing){
      const fields=document.createElement('div');
      fields.innerHTML='<label>Word原稿 <input type="file" accept=".docx" class="wordFile"></label><label><input type="checkbox" class="captionRule" checked> 画像直後の1段落をキャプションにする</label><p>「図表番号」スタイルの段落は設定にかかわらず直前の写真のキャプションになります。</p>';
      el.querySelector('h2').after(fields);
      name.placeholder='省略すると文書タイトルまたはファイル名';
    }
    name.value=isNew?'':copy?(title.value||'原稿')+' のコピー':title.value;
    q('.destination').textContent=rootDir?'PC保存先　'+rootDir.name:isNew?'保存先　次に保存フォルダーを選びます'+(rememberedRoot?'（前回は「'+rememberedRoot.name+'」）':''):'保存先　このブラウザー（PC保存は「保存先設定」から）';
    if(moving)q('.destination').textContent='現在の連載　'+category+'　／　'+(title.value||'無題の原稿')+'。原稿IDはそのままです。PC上の原稿と画像の場所は変わりません。';
    q('.go').textContent=mode==='記事の設定'?'保存':mode;q('.go').disabled=true;
    try{for(const c of await categories())cat.add(new Option(c,c));}catch(e){q('[role=status]').textContent=e.message;if(!copy)return;cat.add(new Option(category,category));}
    cat.add(new Option('＋ 新しい媒体・連載',''));cat.value=isNew?'未分類':category;
    cat.onchange=()=>q('.newlabel').hidden=!!cat.value;cat.onchange();q('.go').disabled=false;(moving?cat:name).focus();
    action(el,q('.go'),async()=>{
      if(isNew&&!rootDir&&!await ensureRoot())throw Error('保存フォルダーを選ぶと書き始められます。');
      const group=cat.value||q('.newcat').value.trim();
      if(!group)throw Error('媒体・連載を選ぶか入力してください。');
      if(moving&&group===category&&!dirty){el.close();return;}
      if(copy && !name.value.trim())throw Error('新しい記事名を入力してください。');
      let imported={};
      if(importing){
        const file=q('.wordFile').files[0];
        if(!file)throw Error('取り込む .docx ファイルを選んでください。');
        imported=await writerReadWord(file,q('.captionRule').checked);
      }
      if(copy){
        for(const dir of [rootDir,editDir]){
          if(dir?.requestPermission && await dir.requestPermission({mode:'readwrite'})!=='granted')
            throw Error('保存先「'+dir.name+'」への書き込みを許可してください。');
        }
        await openArticle(copyId,()=>saveCopy(copyId,name.value.trim(),group));
        el.close();showIdentity();ui.dispatchEvent(new Event('writer-index-changed'));
        msg('「'+title.value+'」を別名で保存しました。この原稿を編集中です。');return;
      }
      if(isNew){if(!await finishSwitch(confirmed))return;}else await flush();
      if(isNew){await openArticle(crypto.randomUUID(),()=>({...imported,title:name.value.trim()||imported.title||'',category:group}));screen(true);}
      else{if(!moving){title.value=name.value.trim();title.hidden=!title.value;}category=group;showIdentity();record();}
      editedSinceDisk=!isNew||importing||!!title.value;dirty=true;
      try{await save();}
      catch(e){if(!isNew)throw e;el.close();msg('新しい原稿の保存に失敗しました。'+e.message);return;}
      el.close();
      showIdentity();ui.dispatchEvent(new Event('writer-index-changed'));
      msg(moving?'連載を「'+group+'」に変更しました。':'保存しました。');
      if(isNew){
        const first=blocks.firstElementChild?.querySelector('.text');
        if(first)edit.caret(first);else blocks.focus();
      }
    });
  }
  function forgetDraft(id){
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('drafts','readwrite');
      tx.objectStore('drafts').delete('article:'+id);
      tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
    });
  }
  async function updateCard(row,patch,purge=false,knownDisk){
    const id=row.id;
    if(id===heldArticle)throw Error('編集中の原稿を閉じてください。');
    await lockMessage('writer-lock',id);
    try{
      const backup=await browserBackup(id);
      const matches=(knownDisk|| (rootDir?await writerArchive.list(rootDir,undefined,true):[])).filter(x=>x.d.uid===id);
      if(matches.length>1)throw Error('同じ原稿IDの保存先が複数あります。');
      const disk=matches[0],latest=disk&&(!backup||disk.d.updated>=backup.updated)?disk.d:backup;
      if(!latest||latest.updated!==row.updated||latest.trashedAt!==row.trashedAt)throw Error('一覧が更新されました。もう一度お試しください。');
      if(!disk&&backup.savedPath)throw Error('元の保存フォルダーを確認してください。');
      if(purge){
        if(!latest.trashedAt)throw Error('削除対象ではありません。');
        const released=await chrome.runtime.sendMessage({type:'pocket-release',scope:id});
        if(!released||released.error)throw Error(released?.error||'ポケットを共通に移せません。');
        if(disk)await writerArchive.changeRecord(rootDir,disk,null,true);
        await forgetDraft(id);
        localStorage.removeItem('writer-opened:'+id);
        localStorage.setItem('writer-purged:'+id,'1');
        if(readRecovery()?.uid===id){sessionStorage.removeItem(recoveryKey);$('#resume').hidden=true;}
      }else{
        const updated=Math.max(Date.now(),latest.updated+1);
        if(disk)await writerArchive.changeRecord(rootDir,disk,{...patch,updated});
        if(backup){
          const stamp=!disk?updated:latest===backup?updated+1:backup.updated===disk.d.updated?updated:backup.updated;
          await storeBrowserDraft({...backup,...patch,updated:stamp,diskRevision:disk?(stamp<updated?backup.diskRevision:updated):0});
        }
      }
      if(purge||patch?.trashedAt)localStorage.removeItem('writer-workdeck:v1:'+id);
    }finally{await lockMessage('writer-release',id);}
  }
  async function cardAction(row,kind){
    if(busy||opened)return;
    if(kind==='move'){
      const el=modal('連載を変更','<p class="subject"></p><label>移動先 <select></select></label><input hidden placeholder="新しい媒体・連載名"><button class="go">変更する</button>');
      const cat=el.querySelector('select'),name=el.querySelector('input');
      el.querySelector('.subject').textContent=row.name+'　／　'+row.group;
      try{for(const c of await categories())cat.add(new Option(c,c));}
      catch(e){el.querySelector('[role=status]').textContent=e.message;return;}
      cat.add(new Option('＋ 新しい媒体・連載',''));cat.value=row.group;
      cat.onchange=()=>{name.hidden=!!cat.value;if(!cat.value)name.focus();};
      action(el,el.querySelector('.go'),async()=>{
        const category=cat.value||name.value.trim();
        if(!category)throw Error('連載名を入力してください。');
        if(category!==row.group)await updateCard(row,{category});
        el.close();await refreshDecks();ui.dispatchEvent(new Event('writer-index-changed'));
      });return;
    }
    await updateCard(row,{trashedAt:kind==='trash'?Date.now():null});
    await refreshDecks();ui.dispatchEvent(new Event('writer-index-changed'));
  }
  $('#emptyTrash').onclick=async()=>{
    if(busy)return;
    busy=true;
    try{
      const issues=[],items=(await articleIndex(path=>issues.push(path),true)).filter(x=>x.trashedAt);
      if(issues.length)throw Error('保存先をすべて確認できません。再接続してからお試しください。');
      if(!items.length){msg('くずかごは空です。');return;}
      const answer=await question('くずかごを空にしますか？',items.length+'件を完全に削除します。元に戻せません。ブラウザーの下書き、PCの本文.md、原稿データと未変更の参照用ファイルが対象です。旧形式のバックアップと別保存の画像・添付は残ります。 '+items.slice(0,4).map(x=>'「'+x.name+'」').join('、')+(items.length>4?' ほか'+(items.length-4)+'件':''),[['delete','完全に削除する']]);
      if(answer!=='delete')return;
      const disk=rootDir?await writerArchive.list(rootDir,undefined,true):[];
      const failures=[];
      for(const item of items)try{await updateCard(item,null,true,disk);}catch(e){failures.push(item.name+'（'+e.message+'）');}
      await refreshDecks();ui.dispatchEvent(new Event('writer-index-changed'));
      msg(failures.length?failures.length+'件は削除できませんでした。'+failures[0]:'くずかごを空にしました。');
    }catch(e){msg(e.message);}finally{busy=false;}
  };
  async function articleIndex(onIssue,includeTrash=false){
    const rows=await records(onIssue);
    return rows.filter(({d})=>includeTrash||!d.trashedAt).map(({d,group:diskGroup,leaf})=>{
      let recent=0;
      try{recent=Number(localStorage.getItem('writer-opened:'+d.uid))||0;}catch{}
      const name=readable(d),group=d.category||'未分類';
      const search=[name,group,...d.parts.map(p=>(p.html||p.source||p.caption||p.label||'').replace(/<[^>]+>/g,''))].join(' ').toLowerCase();
      const excerpt=document.createElement('template');
      const first=d.parts.find(p=>p.html?.trim()||p.caption?.trim());
      excerpt.innerHTML=first?.html||'';
      const snippet=Array.from((excerpt.content.textContent||first?.caption||'').trim()).slice(0,110).join('');
      const photo=d.cover||d.parts.find(p=>p.kind==='photo');
      const thumbnail=photo?async()=>{
        if(photo.file)return photo.file;
        const root=d.mediaStore?await setting(undefined,'media-store:'+d.mediaStore.id):rootDir;
        if(!root||!diskGroup||!photo.asset)return null;
        let dir=root;
        for(const segment of writerArchive.imagePath(d.mediaStore,diskGroup,leaf||d.uid))dir=await dir.getDirectoryHandle(segment);
        return (await dir.getFileHandle(photo.asset)).getFile();
      }:null;
      return {id:d.uid,trashedAt:d.trashedAt,name,group,search,thumbnail,created:d.created,updated:d.updated,recent,snippet};
    });
  }
  async function switchDraft(id){
    if(busy)throw Error('処理が終わってから原稿を開いてください。');
    if(opened&&uid===id)return;
    if(!offline&&opened){
      const answer=await question('新しいタブで開きますか？','CMS画面で保存した下書きは、この画面から開けます。新しいタブでは共通の保存フォルダーが必要です。',[['new','新しいタブで開く'],['here','このタブで開く']]);
      if(answer==='new'){
        if(!rootDir)throw Error('別タブで開くには、両方の画面で同じ保存フォルダーを設定してください。');
        const reply=await chrome.runtime.sendMessage({type:'writer-new-tab',task:{kind:'open',id}});
        if(reply!==true)throw Error(reply?.error||'タブを開けませんでした。');
        return;
      }
      if(answer!=='here')return;
    }else if(!await sameTab({kind:'open',id}))return;
    if(!rootDir&&!await ensureRoot())return msg('保存フォルダーを選ぶと原稿を開けます。');
    busy=true;
    const main=$('main');main.inert=true;
    try{
      if(!await beforeSwitch())return;
      const chosen=(await records()).find(x=>x.d.uid===id);
      if(!chosen||chosen.d.trashedAt)throw Error('原稿が見つかりません。原稿一覧を開き直してください。');
      if(!opened||uid!==id||(chosen.group && chosen.d.updated>lastDisk))
        await openArticle(id,()=>chosen.group?writerArchive.load(rootDir,chosen,resolveMedia,browserBackup):chosen.d);
      screen(true);showIdentity();
    }finally{busy=false;main.inert=false;}
  }
  $('#cmsSettings').onclick=async()=>{
    if(busy)return;
    const el=modal('CMS画像サイズ','<label>CMS新規登録時の写真サイズ <select class="cmsWidth"><option value="1200">横1200pxまで（静止JPEG・PNG）</option><option value="0">原寸</option></select></label>');
    const q=s=>el.querySelector(s);
    const width=q('.cmsWidth');width.disabled=true;
    try{
      width.value=(await chrome.storage.local.get('cmsOriginalSize')).cmsOriginalSize?'0':'1200';
      width.disabled=false;
      width.onchange=async()=>{
        width.disabled=true;
        try{await chrome.storage.local.set({cmsOriginalSize:width.value==='0'});}
        catch(e){width.value=width.value==='0'?'1200':'0';q('[role=status]').textContent=e.message;}
        finally{width.disabled=false;}
      };
    }catch(e){q('[role=status]').textContent=e.message;}
  };
  $('#settings').onclick=async()=>{
    if(busy)return;
    const el=modal('保存先設定','<p class="root"></p><button class="pickRoot">保存フォルダーを選ぶ</button><p>通常は、このフォルダーひとつに原稿と画像を保存できます。</p><details><summary>画像の保存先・加工画像の書き出し先</summary><p class="imagePath"></p><p class="relation"></p><small class="imageLayout"></small><br><button class="pickImages">原稿画像の保存フォルダーを直接選ぶ</button> <button class="sameImages">原稿と同じ親に戻す</button><p class="editPath"></p><button class="pickEdit">加工画像の書き出し先を選ぶ</button><p>加工後のコピーの出力先です。元写真は、本文で「写真を選ぶ」ときに指定します。</p></details>');
    const q=s=>el.querySelector(s);
    if(!rootDir&&rememberedRoot){
      const again=document.createElement('button');again.textContent='前回の「'+rememberedRoot.name+'」に再接続';q('.pickRoot').before(again,' ');
      action(el,again,async()=>{if(!await reconnectRoot())throw Error('接続を許可されませんでした。');again.remove();refresh();});
    }
    function refresh(){
      const mediaName=mediaChoice?.handle.name||rootDir?.name;
      q('.root').textContent='原稿の親フォルダー　'+(rootDir?rootDir.name+'　（原稿は「記事」の下）':rememberedRoot?'「'+rememberedRoot.name+'」（未接続）':'未設定');
      q('.imagePath').textContent='原稿画像の選択フォルダー　'+(mediaName||'ブラウザー内');
      q('.imageLayout').textContent=!mediaName?'':mediaChoice?.layout==='direct'?'保存時、この下に媒体別・原稿別のフォルダーを作ります。':'保存時、この下の「画像」に媒体別・原稿別のフォルダーを作ります。';
      const root=rootDir,images=mediaChoice?.handle,relation=q('.relation');
      relation.textContent='';
      if(root && images)root.isSameEntry(images).then(same=>{
        if(root===rootDir&&images===mediaChoice?.handle)relation.textContent=same?'原稿と画像には同じフォルダーを選択しています。':'原稿と画像には別々のフォルダーを選択しています。';
      }).catch(()=>{});
      q('.editPath').textContent='加工後のコピーの選択フォルダー　'+(editDir?.name||'指定なし');

    }
    if(opened){
      const change=document.createElement('button');change.textContent='この記事の名前・媒体・連載を変更';q('.root').before(change);
      change.onclick=()=>{el.close();choose('記事の設定');};
      if(history.length){const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='この記事の画像履歴';details.append(summary);
        for(const h of history){const row=document.createElement('div');row.textContent=new Date(h.time).toLocaleString()+'　'+h.file.name+'　'+h.action;details.append(row);}el.append(details);}
    }
    action(el,q('.pickImages'),async()=>{
      const handle=await showDirectoryPicker({mode:'readwrite',id:'writer-images'});
      await flush();
      const choice={id:crypto.randomUUID(),handle,layout:'direct'};
      await setting(handle,'media-store:'+choice.id);await setting({choice},'writer-media-default');mediaChoice=choice;refresh();
    });
    action(el,q('.sameImages'),async()=>{await flush();await setting({choice:null},'writer-media-default');mediaChoice=null;refresh();});
    action(el,q('.pickRoot'),async()=>{const dir=await showDirectoryPicker({mode:'readwrite',id:'writer-root'});if(!await confirmRoot(dir))return;await flush();await useRoot(dir);refresh();});
    action(el,q('.pickEdit'),async()=>{const dir=await showDirectoryPicker({mode:'readwrite',id:'edited-images'});await setting(dir,'edited-folder');editDir=dir;refresh();if(opened)await writerArchive.saveEdited(dir,snapshot());});refresh();
  };
  async function readTextImport(file,insert){
    const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if(insert && !raw)return null;
    const lines=raw.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n');
    const markdown=/\.m(?:d|arkdown)$/i.test(file.name);
    const title=!insert && markdown&&/^# /.test(lines[0])?lines.shift().slice(2):file.name.replace(/\.[^.]+$/,'');
    // Markdownの箇条書きは「・」の行に、**太字** は太字にする。「・」の行は行間を詰めて表示される。
    const listItem=/^([ \t]*)[-*+][ \t]+(?=\S)/,divider=/^[ \t]*([-*])(?:[ \t]*\1){2,}[ \t]*$/;
    const bold=s=>s.split(/(`[^`]*`)/).map((v,i)=>i%2?v:v.replace(/\*\*(?=\S)(.+?)(?<=\S)\*\*/g,'<strong>$1</strong>')).join('');
    if(markdown){
      let fence=false,previous=false;
      const item=line=>listItem.test(line)&&!divider.test(line);
      for(let i=0;i<lines.length;i++){
        const line=lines[i];
        if(/^[ \t]*(?:```|~~~)/.test(line)){fence=!fence;previous=false;continue;}
        if(fence)continue;
        if(!line.trim()){
          // 項目のあいだの空行は、行間が広がるので取り除く。
          let next=i;while(next<lines.length&&!lines[next].trim())next++;
          if(previous&&next<lines.length&&item(lines[next])){lines.splice(i,next-i);i--;}
          continue;
        }
        previous=item(line);
        const text=previous?line.replace(listItem,(_,indent)=>'　'.repeat(Math.floor(indent.replaceAll('\t','  ').length/2))+'・'):line;
        if(/^#{1,3} |^!\[/.test(line)||asciiWriterFormat.pendingPhotos(line).length)continue;
        lines[i]={html:bold(esc(text))};
      }
    }
    return {title,parts:lines.map(line=>{
      if(line.html!==undefined)return {kind:'text',html:line.html};
      if(asciiWriterFormat.pendingPhotos(line).length)return {kind:'legacy',source:line};
      const image=markdown && /^!\[([^\]]*)\]\((.+)\)\s*$/.exec(line);
      if(image){
        const quote=s=>s.replaceAll('\\','\\\\').replaceAll(';','\\;');
        return {kind:'legacy',source:'{p}'+quote(image[2])+';'+quote(image[1])};
      }
      const level=markdown&&/^(#{1,3}) (.*)$/.exec(line);
      return {kind:level?(level[1].length<=2?'heading':'subheading'):'text',html:esc(level?level[2]:line)};
    })};
  }
  // 「資料と対話」から渡された叩き原稿を、新しい原稿として開く（Markdownの見出しも読み取る）
  async function openDraftText(task){
    if(busy)return;
    try{
      const draft=await readTextImport(new File([String(task.text||'')],(task.title||'叩き原稿')+'.md'),false);
      if(!draft)return msg('空の原稿です。');
      if(!rootDir&&!await ensureRoot())return msg('保存フォルダーを選ぶと原稿を開けます。');
      busy=true;$('main').inert=true;
      try{await openArticle(crypto.randomUUID(),()=>({...draft,title:String(task.title||draft.title||'叩き原稿').slice(0,120),category:'未分類'}));}
      finally{busy=false;$('main').inert=false;}
      screen(true);showIdentity();editedSinceDisk=true;dirty=true;
      const first=blocks.firstElementChild?.querySelector('.text');
      if(first)edit.caret(first);else blocks.focus();
      $('#scroll').scrollTop=0;
      try{await save();}catch(e){msg('原稿を開きましたが保存できませんでした。'+e.message);return;}
      msg('叩き原稿を新しい原稿として開きました。【要確認】の箇所と出典を確かめてください。');
    }catch(e){msg(e.message);}
  }
  function pickTextFile(insert,confirmed){
    if(busy || (insert && !opened))return;
    const id=uid,rev=revision,wasOpen=opened;
    const at=insert?(edit.current()||range)?.cloneRange():null;
    const input=document.createElement('input');
    input.type='file';input.accept='.txt,.md,.markdown';
    input.onchange=async()=>{
      const file=input.files[0];if(!file)return;
      try{
        let draft;
        try{draft=await readTextImport(file,insert);}
        catch(e){throw Error('読み込めません。UTF-8のテキストか確認してください。 '+e.message);}
        if(!draft){msg('空のファイルです。');return;}
        const check=()=>{
          if(busy||uid!==id||revision!==rev||opened!==wasOpen)
            throw Error('編集中の原稿が変わりました。もう一度ファイルを選んでください。');
        };
        check();
        if(insert){
          const r=at||document.createRange();
          if(!at)r.selectNodeContents(blocks);
          if(!blocks.contains(r.commonAncestorContainer))throw Error('本文の挿入位置を選び直してください。');
          r.collapse(false);
          edit.insertPocketAt(r,{items:draft.parts.map(p=>p.kind==='legacy'?{kind:p.kind,value:p.source}:p)});
          active?.scrollIntoView({block:'nearest'});
          msg(file.name+' を本文に挿入しました。');return;
        }
        if(!rootDir&&!await ensureRoot())return msg('保存フォルダーを選ぶと原稿を開けます。');
        if(!await finishSwitch(confirmed))return;check();
        busy=true;$('main').inert=true;
        try{await openArticle(crypto.randomUUID(),()=>({...draft,category:'未分類'}));}
        finally{busy=false;$('main').inert=false;}
        screen(true);showIdentity();editedSinceDisk=true;dirty=true;
        const first=blocks.firstElementChild?.querySelector('.text');
        if(first)edit.caret(first);else blocks.focus();
        $('#scroll').scrollTop=0;
        try{await save();}
        catch(e){msg('原稿を開きましたが保存できませんでした。'+e.message);return;}
        msg(file.name+' を新しい原稿として開きました。元ファイルは変更しません。');
      }catch(e){msg(e.message);}
    };
    input.click();
  }
  $('#importText').onclick=()=>startTask({kind:'text'});
  $('#insertTextFile').onclick=()=>pickTextFile(true);
  $('#importWord').onclick=()=>startTask({kind:'word'});
  $('#fresh').onclick=()=>startTask({kind:'fresh'});$('#write').onclick=async()=>{if(busy)return;try{await save();msg('保存しました。');}catch(e){msg(e.message);}};$('#saveAs').onclick=()=>choose('別名で保存');
  $('#moveSeries').onclick=()=>choose('連載を変更');
  $('#exit').onclick=async()=>{if(busy)return;busy=true;$('main').inert=true;try{if(opened){persistPosition();if(!await beforeSwitch())return;await releaseArticle();if(!offline){screen(false);dispose();return;}display({});screen(false);}else{dispose();if(offline)window.close();}}catch(e){msg(e.message);}finally{busy=false;$('main').inert=false;}};
  ui.addEventListener('keydown',e=>{if(opened&&!busy&&!ui.querySelector('dialog[open]')&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();e.stopPropagation();$(e.shiftKey?'#saveAs':'#write').click();}});
  const resume=$('#resume');
  async function recover(){
    const info=readRecovery();if(!info || opened)return;
    const r=(await records()).find(x=>x.d.uid===info.uid);
    if(r?.d.trashedAt||(!r&&localStorage.getItem('writer-purged:'+info.uid)))throw Error('この記事はくずかごに移動または削除されています。');
    let d=r?.group?await writerArchive.load(rootDir,r,resolveMedia,browserBackup):r?.d;
    const journal=info.draft;let restoredEdits=false;
    if(journal && (!d || journal.updated>d.updated)){
      const assets=new Map([...(d?.history||[]),...(d?.versionPhotos||[]),...(d?.parts||[])].filter(p=>p.file).map(p=>[p.key,p.file]));
      const missing=new Set();
      const hydrate=p=>{if(p.kind!=='photo' && !p.key)return p;const file=assets.get(p.key);if(!file){missing.add(p.key);return p;}return {...p,file};};
      // A queued PC save from the interrupted editor may finish after the journal was captured.
      const confirmed=d && journal.writeSession && d.writeSession===journal.writeSession
        ? Math.max(journal.diskRevision||0,d.diskRevision||0) : journal.diskRevision;
      const candidate={...journal,diskRevision:confirmed,parts:journal.parts.map(hydrate),history:journal.history.map(hydrate),versionPhotos:journal.versionPhotos.map(hydrate)};
      if(missing.size){
        const el=modal('中断した原稿の復帰','<p>保存が終わっていない画像があります。直前の文章をここからコピーできます。</p><textarea readonly style="width:100%;height:14em"></textarea>');
        el.querySelector('textarea').value=[journal.title,...candidate.parts.map(p=>{
          if(p.kind==='photo')return '［写真］'+(p.caption||'');
          const t=document.createElement('template');t.innerHTML=p.html||'';return t.content.textContent||p.source||p.label||'';
        })].join('\n');
        if(d){const btn=document.createElement('button');btn.textContent='保存済みの版を開く';el.append(btn);action(el,btn,async()=>{await openArticle(d.uid,()=>d);screen(true);showIdentity();el.close();});}
        return;
      }
      d=candidate;restoredEdits=true;
    }
    if(!d)throw Error('保存済みの原稿を確認できません。「保存先設定」で執筆時と同じフォルダーを選んでください。');
    await openArticle(d.uid,()=>d);screen(true);showIdentity();
    if(restoredEdits){editedSinceDisk=true;dirty=true;await save();}
    msg('中断した原稿を開きました。');
  }
  resume.onclick=async()=>{resume.disabled=true;try{await recover();}catch(e){msg(e.message);}finally{resume.disabled=false;}};
  const recovery=readRecovery();resume.hidden=!recovery;if(recovery)resume.textContent='編集を再開　'+(recovery.title||'無題の原稿');
  const desk=writerWorkspace({miniRoot:()=>rootDir,articleIndex,switchDraft,ui,edit,blocks,snapshot,modal,msg,selection,listener,revision:()=>revision,available:()=>opened&&!busy,article:()=>uid});
  $('#saveAs').after(desk.button('本文.md を再読込',async()=>{
    if(busy)return;
    try{
      if(!opened||!rootDir||!mdHash)throw Error('保存先のある記事を開き、一度保存してください。');
      if(dirty||editedSinceDisk)throw Error('編集中です。別名で保存してから元の記事を開いてください。');
      busy=true;$('main').inert=true;await queue;
      const row=(await writerArchive.list(rootDir)).find(r=>r.d.uid===uid);
      if(!row)throw Error('記事が見つかりません。');
      const d=await writerArchive.load(rootDir,row,resolveMedia,browserBackup);
      display(d);msg('本文.md を読み込みました。');
    }catch(e){msg(e.message);}finally{busy=false;$('main').inert=false;}
  }),desk.button('旧原稿を Markdown に移行…',async()=>{
    if(busy)return;
    if(!rootDir||opened)return msg('保存先を設定し、原稿を閉じてトップ画面で実行してください。');
    busy=true;
    try{
      const rows=(await records()).filter(r=>r.group&&!r.d.mdHash&&!r.d.trashedAt);
      if(!rows.length)return msg('移行できる旧原稿はありません。');
      if(!confirm(rows.length+' 件に本文.md を作成します。元のデータは各記事の「旧形式」に残します。同期が完了していますか？'))return;
      let n=0;const failed=[];
      for(const r of rows){
        try{await lockMessage('writer-lock',r.d.uid);
          try{await writerArchive.migrate(rootDir,r);n++;}finally{await lockMessage('writer-release',r.d.uid);}
        }catch(e){failed.push(r.d.title+' '+e.message);}
      }
      msg(n+' 件移行しました。'+(failed.length?'未移行 '+failed.length+' 件。再実行時は移行済みの記事を除きます。'+failed.join(' ／ '):''));
    }catch(e){msg(e.message);}finally{busy=false;}
  }));
  writerStyle.setup({ui,modal,msg,listener,snapshot,available:()=>opened&&!busy,article:()=>uid,series});
  writerResearch({ui,blocks,edit,desk,setting,article:()=>uid,listener});
  writerNavigation({ui,blocks,edit,desk,changed,modal,msg,listener,available:()=>opened&&!busy,article:()=>uid});
  $('#scroll').addEventListener('scroll',deferPosition,listener);
  for(const ev of ['keyup','pointerup','input'])blocks.addEventListener(ev,deferPosition,listener);
  refreshDecks=writerDecks({ui,cardAction,articleIndex,switchDraft,msg,listener,prefs:desk.prefs,periodSelect:desk.periodSelect});
  screen(false);
  if(offline){
    try{
      const tab=await chrome.tabs.getCurrent();
      const key='writer-start-'+tab?.id;
      const task=(await chrome.storage.session.get(key))[key];
      if(task){
        await chrome.storage.session.remove(key);
        if(task.kind==='open')await switchDraft(task.id);
        else if(task.kind==='draft'){
          const el=modal('叩き原稿を開く','<p>「資料と対話」の回答を、新しい原稿として開きます。</p><button class="pick">新しい原稿として開く</button>');
          el.querySelector('.pick').onclick=()=>{el.close();openDraftText(task);};
        }
        else if(task.kind==='text'){
          const el=modal('テキスト・Markdownを開く','<button class="pick">ファイルを選ぶ…</button>');
          el.querySelector('.pick').onclick=()=>{el.close();pickTextFile(false);};
        }else await startTask(task);
      }else if(recovery)await recover();
    }catch(error){msg(error.message);}
  }
})();
