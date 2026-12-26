globalThis.writerResearch=function({ui,blocks,edit,desk,setting,article,listener}){
  const {make,button}=desk,scroll=ui.querySelector('#scroll');
  const style=make('style');style.textContent=`
    .researchPane{width:clamp(210px,23vw,360px);max-width:30%;flex-shrink:0;overflow:auto;padding:12px;background:#f6f8f5;border-inline:1px solid #d7dfd8}
    .researchPane h2{font-size:16px;margin:0;flex:1}.researchPane h3{font-size:15px;overflow-wrap:anywhere}
    .researchPane .controls{display:flex;align-items:center;flex-wrap:wrap;gap:4px;margin-bottom:8px}
    .researchPane button{font-size:12.5px;padding:2px 8px;border-radius:5px;line-height:1.5}
    .researchPane select{font-size:12.5px;padding:2px 4px}
    .researchPane .controls label{font-size:12.5px}
    .researchPane p,.researchPane blockquote{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px}.researchPane blockquote{margin:8px 0;padding:8px 10px;border-left:3px solid #96ad9c;background:white}
    .researchPane a{display:block;font-size:13px;overflow-wrap:anywhere}.researchPane iframe{width:100%;border:0}
    :host([data-start]) .researchPane{display:none}
    .researchPane .webItem{margin:8px 0;padding:8px 10px;border:1px solid #d7dfd8;border-radius:6px;background:white}
    .researchPane .webItem a{font-size:14px;font-weight:600}.researchPane .webItem small{color:#6b776e;overflow-wrap:anywhere}
    .researchPane .webItem p{margin:6px 0;font-size:13px}.researchPane .webItem .controls{margin:6px 0 0}
    .researchPane .resultNav{position:sticky;top:-12px;z-index:1;margin:0 -12px 8px;padding:6px 12px;background:#f6f8f5;border-bottom:1px solid #d7dfd8}
    .researchPane.split{display:flex;flex-direction:column;overflow:hidden}.researchPane.split[hidden]{display:none}
    .researchPane .paneHead{flex-shrink:0}.researchPane .paneHead>p[role=status]{margin:4px 0;min-height:1.5em}
    .researchPane .paneBody{flex:1;min-height:0;overflow:auto;margin:0 -12px -12px;padding:0 12px 12px}
    .researchPane.split .resultNav{position:static}
    .researchPane .resultNav .count{display:inline-block;min-width:4.5em;text-align:center;font-variant-numeric:tabular-nums}
    .researchPane .resultList{margin:0 0 8px;font-size:13px}.researchPane .resultList ol{margin:4px 0;padding-left:2.2em;max-height:28vh;overflow:auto}
    .researchPane .resultList li{cursor:pointer;overflow-wrap:anywhere;padding:1px 0}.researchPane .resultList li:hover{text-decoration:underline}
    .researchPane .resultList li.current{font-weight:700}.researchPane .resultList small{color:#6b776e}
    .researchPane .dialogueMsg{margin:8px 0;padding:8px 10px;border:1px solid #d7dfd8;border-radius:6px;background:white;color:#1f2a22}
    .researchPane .dialogueMsg.user{background:#eef3ef}.researchPane .dialogueMsg small{color:#6b776e}
    .researchPane .dialogueMsg p{margin:4px 0;color:#1f2a22}
    .researchPane .citeChip{display:inline;padding:0 3px;margin:0 1px;font-size:12px;line-height:1.4;border:1px solid #96ad9c;border-radius:4px;background:#eef3ef;color:#2f5a3d;cursor:pointer}
    .fullTextDialog{width:min(920px,92vw);height:86vh;padding:0;border:1px solid #96ad9c;border-radius:8px;background:white;color:#1f2a22}
    .fullTextDialog[open]{display:flex;flex-direction:column}
    .fullTextDialog header{display:flex;align-items:center;flex-wrap:wrap;gap:6px;padding:8px 12px;background:#f6f8f5;border-bottom:1px solid #d7dfd8}
    .fullTextDialog header h2{flex:1;margin:0;font-size:15px;overflow-wrap:anywhere;color:#1f2a22}.fullTextDialog header small{color:#4d5a50}
    .fullTextDialog .fullText{flex:1;overflow:auto;margin:0;padding:14px 18px;white-space:pre-wrap;overflow-wrap:anywhere;font-size:15px;line-height:1.8;background:white;color:#1f2a22}
    .fullTextDialog mark{background:#fff0a8;box-shadow:0 0 0 2px #fff0a8;color:#1f2a22}
  `;ui.append(style);
  // インスピレーションで使うAI。「高速」「無料枠」は既定のモデルを変えたもの（資料検索の設定で変更できる）
  const AI={
    gpt:{provider:'gpt',model:'',hint:'OpenAI API・ウェブ検索'},
    'gpt-fast':{provider:'gpt',model:'gpt-5.4-mini',hint:'OpenAI API・ウェブ検索（応答の速いモデル）'},
    gemini:{provider:'gemini',model:'',hint:'Gemini API・Google検索'},
    'gemini-fast':{provider:'gemini',model:'gemini-3.5-flash-lite',hint:'Gemini API・Google検索（応答の速いモデル）'},
    'gemini-free':{provider:'gemini',model:'gemini-2.5-flash',tier:'free',hint:'Gemini API・Google検索（無料枠で使えるモデル。課金なしのキーなら無料）'}
  };
  const modelKey=v=>'writer-research-model:'+v;
  const modelOf=v=>(localStorage.getItem(modelKey(v))||'').trim()||AI[v].model;
  let remembered=null,folder=null;
  // ローカルAIの場所（自動／AIサーバー／このPC）と、Open WebUI のナレッジ（AIサーバー）
  // AIサーバーの呼び名と設定の有無は ai-host の ollama.json から読む（setup.cmd が書く。呼び名の既定は「AIサーバー」）
  let serverName='AIサーバー',serverReady=true,serverRemote=true,configLoaded=null;
  const SETUP_HINT='ai-host の setup.cmd（Macは setup.command）で設定すると使えます。';
  const places=()=>({auto:serverRemote?'自動（'+serverName+'→だめならこのPC）':'自動（このPC）',spark:serverName,local:'このPC（オフライン）'});
  const placeOf=()=>places()[localStorage.getItem('writer-research-place')]?localStorage.getItem('writer-research-place'):'auto';
  const hostName=h=>!h?'':/\/\/(127\.0\.0\.1|localhost|\[::1\])[:/]/.test(h)?'このPC':serverName;
  let lastHost='',knowledgeItems=null;const kbPanes=[];
  // インスピレーションで、AIサーバーの大きいモデルに資料なしで書かせる選択肢
  const BIG_MODEL='gpt-oss:120b';
  const kbIds=v=>v==='kb:*'?['*']:[v.slice(3)];
  // 原稿タイムマシンに出さないナレッジ（IDの一覧）。新しく作ったナレッジは出す側になる
  const TM_HIDDEN_KEY='writer-research-local-kb-hidden';
  const tmHidden=()=>{try{const a=JSON.parse(localStorage.getItem(TM_HIDDEN_KEY)||'[]');return new Set(Array.isArray(a)?a:[]);}catch{return new Set();}};
  const tmItems=()=>{const hidden=tmHidden();return (knowledgeItems||[]).filter(k=>!hidden.has(k.id));};
  // タイムマシンの「すべて」は、出すことにしたナレッジだけを指す
  const tmIds=v=>v==='kb:*'&&tmHidden().size?tmItems().map(k=>k.id):kbIds(v);
  const kbName=v=>v==='kb:*'?'すべてのナレッジ':(knowledgeItems||[]).find(k=>'kb:'+k.id===v)?.name||'ナレッジ';
  function loadConfig(){
    return configLoaded||=native({mode:'ai-config'}).then(c=>{serverName=c.server||serverName;serverReady=!!c.owui;serverRemote=!!c.remote;},()=>{});
  }
  let kbTried=0,kbLoading=null;
  async function loadKnowledge(){
    kbTried=Date.now();
    configLoaded=null;await loadConfig();
    try{knowledgeItems=serverReady?(await native({mode:'kb-list'})).items||[]:null;}catch{knowledgeItems=null;}
    kbPanes.forEach(fn=>fn());
  }
  // 一覧を読めていなければ読み直す（AIサーバーが起動中だった、Tailscale がつながり直す前だった、など）。
  // ペインを開いたとき、「調べる」を押したとき、タブに戻ったときに呼ぶ。続けて呼ばれても5秒に1回まで
  function retryKnowledge(){
    if(knowledgeItems||kbLoading||Date.now()-kbTried<5000)return kbLoading;
    return kbLoading=loadKnowledge().finally(()=>{kbLoading=null;});
  }
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')retryKnowledge();},listener);
  const segmenter=new Intl.Segmenter('ja',{granularity:'word'});
  const stop=new Set('する いる ある なる これ それ ため ます です した から こと よう さん という れる れた して その この'.split(' '));
  function terms(s){
    const normalized=s.normalize('NFKC').toLowerCase();
    const identifiers=normalized.match(/[a-z0-9]+(?:[-.][a-z0-9]+)+/g)||[];
    return [...new Set(identifiers.concat([...segmenter.segment(normalized)]
      .filter(x=>x.isWordLike&&x.segment.length>=2&&!stop.has(x.segment)).map(x=>x.segment)))];
  }
  // ウェブ検索に使う語。語が多いほど見つからなくなるので、名詞らしい語（漢字・カタカナ・英字）だけを、繰り返し出る順に選ぶ
  const vague=new Set('自分 今回 今日 場合 必要 以上 以下 最近 最初 最後 一番 本当 普通 全部 全体 部分 問題 理由 方法 時間 時代 何 人 時 中 前 後 上 下 今 年 月 日 方 私 僕 彼 回 本 点 的 気 目 手 数'.split(' '));
  function searchWords(s){
    const count=new Map(),text=s.normalize('NFKC').toLowerCase();
    for(const {segment,index,isWordLike} of segmenter.segment(text)){
      if(!isWordLike||vague.has(segment)||!/^[一-龯々ァ-ヶーa-z][一-龯々ァ-ヶーa-z0-9.-]*$/.test(segment)||/^[a-zァ-ヶー]$/.test(segment))continue;
      // 漢字1字は、助詞や句読点が続くときだけ名詞とみなす（「違え」の「違」などを除く）
      if(segment.length===1&&!/^(?:[はがをにのとでもへや、。」）\s]|$)/.test(text.slice(index+1)))continue;
      count.set(segment,(count.get(segment)||0)+1);
    }
    const words=[...count.keys()];
    return words.sort((a,b)=>(b.length>1)-(a.length>1)||count.get(b)-count.get(a)||words.indexOf(a)-words.indexOf(b)).slice(0,3);
  }
  // 検索の順番。切り口の語を添えて3通り、なければ切り口なしで語を減らしていく
  function webPlans(s,first){
    const words=searchWords(s);
    if(!words.length)return [];
    const plan=(topics,lens='',extra='')=>({text:[...topics,extra].filter(Boolean).join(' ').slice(0,140),topics,lens});
    const plans=[0,1,2].map(n=>(first+n)%angles.length).map(n=>plan(words.slice(0,2),labels[n],angles[n][2]));
    plans.push(plan(words.slice(0,2)));
    if(words[2])plans.push(plan([words[0],words[2]]),plan(words.slice(1)));
    if(words[1])plans.push(plan(words.slice(0,1)));
    return plans;
  }
  function remember(){
    const r=edit.current();if(r&&blocks.contains(r.commonAncestorContainer))remembered=r;
  }
  for(const event of ['keyup','pointerup','input'])blocks.addEventListener(event,remember,listener);
  function context(){
    const range=edit.current()||remembered;
    const valid=range&&blocks.contains(range.commonAncestorContainer);
    const node=valid?range.startContainer:null;
    const line=(node?.nodeType===1?node:node?.parentElement)?.closest('.text');
    const passage=(valid&&!range.collapsed?range.toString():line?.textContent||'').trim();
    const query=Array.from(passage).slice(0,4500).join('');
    if(!query)throw Error('本文にカーソルを置くか、調べる範囲を選択してください。');
    const idx=n=>Array.prototype.indexOf.call(blocks.children,(n.nodeType===1?n:n.parentElement)?.closest('.block'));
    const key=JSON.stringify([article(),idx(range.startContainer),idx(range.endContainer),range.collapsed?null:[range.startOffset,range.endOffset],passage]);
    return {query,key,...outline(range.startContainer)};
  }
  // 原稿の題名と、カーソルより前でいちばん近い見出し（見出しブロック、または「## 」で始まる行）。AIが話題をつかむために添える
  function outline(node){
    const title=(ui.querySelector('#title')?.value||'').trim().slice(0,200);
    let block=(node?.nodeType===1?node:node?.parentElement)?.closest('.block'),heading='';
    for(let b=block?.previousElementSibling;b&&!heading;b=b.previousElementSibling){
      const t=(b.querySelector('.text')?.textContent||'').trim();
      if(['heading','subheading'].includes(b.dataset.kind))heading=t;
      else if(/^#{1,6}\s+\S/.test(t))heading=t.replace(/^#{1,6}\s+/,'');
    }
    return {title,heading:heading.slice(0,200)};
  }
  async function native(data){
    const reply=await chrome.runtime.sendMessage({type:'writer-ai',...data});
    if(!reply||reply.error)throw Error(reply?.error||'補助プログラムから応答がありません。');
    return reply;
  }
  async function *scan(dir,prefix,state,live){
    try{
      for await(const h of dir.values()){
        if(!live())return;
        const path=prefix+h.name;
        if(h.kind==='directory'){yield*scan(h,path+'/',state,live);continue;}
        if(!/\.(txt|md|markdown)$/i.test(h.name))continue;
        try{
          const file=await h.getFile(),bytes=await file.arrayBuffer();
          let raw;
          try{raw=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}
          catch{raw=new TextDecoder('shift_jis').decode(bytes);}
          state.files++;
          for(const line of raw.split(/\r?\n/)){
            const t=line.trim();if(!t)continue;
            for(let i=0;i<t.length;i+=1100)yield {path,text:t.slice(i,i+1100)};
          }
        }catch{state.failed++;}
      }
    }catch{state.failed++;}
  }
  const selectors=[],watchers=[];
  let delay=Math.min(120,Math.max(1,Number(localStorage.getItem('writer-research-delay'))||3));
  let composing=false,dragging=false;
  const notify=()=>watchers.forEach(fn=>fn());
  function activity(){if(edit.current()){remember();notify();}}
  document.addEventListener('selectionchange',activity,listener);
  blocks.addEventListener('pointerdown',()=>{dragging=true;notify();},listener);
  for(const ev of ['pointerup','pointercancel'])document.addEventListener(ev,()=>{if(dragging){dragging=false;remember();notify();}},listener);
  blocks.addEventListener('compositionstart',()=>{composing=true;notify();},listener);
  blocks.addEventListener('compositionend',()=>{composing=false;remember();notify();},listener);
  for(const ev of ['input','keyup','keydown'])blocks.addEventListener(ev,activity,listener);
  document.addEventListener('visibilitychange',notify,listener);
  // One local job at a time. Each pane keeps its own generation and result list.
  let localQueue=Promise.resolve();
  function localJob(data,live){
    const job=localQueue.then(()=>{if(!live())throw new DOMException('中止','AbortError');return native(data);});
    localQueue=job.catch(()=>{});return job;
  }

  desk.settingsMenu.querySelector('.commands').append(button('資料検索の設定…',()=>{
    const dlg=make('dialog');dlg.append(make('h2','資料検索の設定'));
    const copies=[];
    for(const [name,original] of selectors){
      const label=make('label',name+'　'),copy=original.cloneNode(true);copy.value=original.value;
      copy.onchange=()=>{original.value=copy.value;original.onchange();};label.append(copy);dlg.append(label);
      copies.push([original,copy]);
    }
    // 一覧が変わったら、この画面の選択欄も本体に合わせる
    const syncCopies=()=>{for(const [original,copy] of copies){copy.replaceChildren(...[...original.children].map(n=>n.cloneNode(true)));copy.value=original.value;}};
    const where=make('label','ローカルAIの場所　'),place=make('select');
    for(const [v,name] of Object.entries(places()))place.add(new Option(name,v));
    place.value=placeOf();
    place.onchange=()=>{localStorage.setItem('writer-research-place',place.value);lastHost='';ui.dispatchEvent(new Event('writer-research-models'));};
    where.append(place);where.style.display='block';dlg.append(where);
    // 原稿タイムマシンに出すナレッジ（チェックを外したものは選択肢に出さない）
    const tmBox=make('div');
    function renderTm(){
      tmBox.replaceChildren(make('h3','原稿タイムマシンに出すナレッジ'));
      if(!knowledgeItems){tmBox.append(make('small',serverName+'につながると選べます。'));return;}
      if(!knowledgeItems.length){tmBox.append(make('small','ナレッジがありません。'));return;}
      tmBox.append(make('small','過去原稿のナレッジだけにチェックを入れておくと、タイムマシンの選択肢がすっきりします。インスピレーションには、これまでどおりすべて出ます。'));
      const hidden=tmHidden();
      for(const k of knowledgeItems){
        const label=make('label'),box=make('input');box.type='checkbox';box.checked=!hidden.has(k.id);
        box.onchange=()=>{
          const h=tmHidden();box.checked?h.delete(k.id):h.add(k.id);
          localStorage.setItem(TM_HIDDEN_KEY,JSON.stringify([...h]));
          kbPanes.forEach(fn=>fn());syncCopies();
        };
        label.append(box,' '+k.name);label.style.display='block';tmBox.append(label);
      }
    }
    renderTm();
    dlg.append(button('ナレッジの一覧を読み直す',async()=>{await loadKnowledge();renderTm();syncCopies();}),tmBox);
    const wait=make('label','自動・常時更新の待ち時間　'),seconds=make('input');
    Object.assign(seconds,{type:'number',min:'1',max:'120',step:'1',value:String(delay)});
    seconds.style.width='6em';
    seconds.onchange=()=>{delay=Math.max(1,Math.min(120,Math.round(Number(seconds.value))||3));seconds.value=String(delay);localStorage.setItem('writer-research-delay',String(delay));notify();};
    wait.append(seconds,' 秒（両ペイン共通）');dlg.append(wait,make('small','自動：入力が止まってからこの秒数で調べます。常時：入力中もこの秒数ごとに調べます。'));
    dlg.append(make('h3','インスピレーションのモデル'),make('small','空欄なら既定のモデルを使います。'));
    for(const [name,value] of [['GPT','gpt'],['GPT（高速）','gpt-fast'],['Gemini','gemini'],['Gemini（高速）','gemini-fast'],['Gemini（無料枠）','gemini-free']]){
      const label=make('label',name+'　'),input=make('input');
      Object.assign(input,{value:localStorage.getItem(modelKey(value))||'',placeholder:AI[value].model||'既定（接続設定のモデル）',spellcheck:false});
      input.style.width='16em';
      input.onchange=()=>{
        const v=input.value.trim();
        if(v&&!/^[A-Za-z0-9_.-]{1,80}$/.test(v)){input.value=localStorage.getItem(modelKey(value))||'';return;}
        if(v)localStorage.setItem(modelKey(value),v);else localStorage.removeItem(modelKey(value));
        ui.dispatchEvent(new Event('writer-research-models'));
      };
      label.append(input);label.style.display='block';dlg.append(label);
    }
    dlg.append(button('閉じる',()=>dlg.close()));dlg.onclose=()=>dlg.remove();ui.append(dlg);dlg.showModal();
  }));
  function usableJapanese(text,web){
    const body=(text||'').replace(/https?:\/\/\S+/g,'').replace(/^Googleニュースの検索結果\s*/,'').trim();
    if(!body||/NO_RESULT|検索結果を取得できませんでした|(?:適切な|関連する|該当する|有用な|信頼できる).{0,20}(?:見つかりません|ありませんでした|見つけられません)|^(?:申し訳|すみません)/.test(body))return false;
    const kana=(body.match(/[ぁ-んァ-ヶ]/g)||[]).length;
    const jp=(body.match(/[ぁ-んァ-ヶ一-龯々]/g)||[]).length;
    return kana>0&&jp>=(web?4:20)&&jp*3>=(body.match(/\p{L}/gu)||[]).length;
  }
  const labels=['History','Contrarian','Serendipity','Metaphor','Reframing','Numbers'];
  const tips=['歴史上の出来事や開発の逸話を探す','反対の立場から前提を問い直す','思いがけない分野との接点を探す','身近なものにたとえて、ユーモアを添える','問いの立て方を変えてみる','数字や比較から考える'];
  const angles=[
    ['歴史のひとこま','過去にも似た発想や失敗があったか。いつ、誰が、何に困り、どう工夫したかが見える逸話を一つ。今との決定的な違いにも触れる。','歴史'],
    ['逆から見る','本文が当然視している前提を一つ特定し、それが成り立たない具体例を示す。反対の立場の人には何が見えているか。','課題'],
    ['意外なつながり','本文の具体物から、読者が結びつけそうにない別分野の知識へつなぐ。共通する仕組みと、そこで初めてわかることを示す。','仕組み'],
    ['ウィットのあるたとえ','身近な道具や日常の小さな事件に置き換え、少し可笑しくて腑に落ちる一文を作る。何と何が対応するのか、どこでたとえが破綻するのかも短く添える。','例え'],
    ['問いをずらす','主語、時間の尺度、目的のどれかを入れ替える。例えば便利になった当人から、仕事が増えた誰かへ目を移す。元の問いでは見えなかった具体的な場面を描く。','影響'],
    ['数字で考える','本文の印象を検証できる数字や比較を一つ選ぶ。単位と比較の基準を明示し、何が読み取れて何が言えないかを示す。数値が不明なら実際に測る方法を示す。','調査']
  ];
  // 全文の中で断片の位置を探す。完全一致がなければ、断片の行ごとに順に探す
  function locate(full,excerpt){
    const exact=excerpt?full.indexOf(excerpt.trim()):-1;
    if(exact>=0)return [[exact,exact+excerpt.trim().length]];
    const spans=[];let from=0;
    for(const line of (excerpt||'').split(/\n+/).map(l=>l.trim()).filter(l=>l.length>=6&&!/^\{[^}]*\}$/.test(l))){
      let at=full.indexOf(line,from);if(at<0)at=full.indexOf(line);
      if(at<0)continue;spans.push([at,at+line.length]);from=at+line.length;
    }
    return spans.sort((a,b)=>a[0]-b[0]).filter((s,i,a)=>!i||s[0]>=a[i-1][1]);
  }
  async function readLocal(root,path){
    const parts=path.split('/');let dir=root;
    for(const name of parts.slice(0,-1))dir=await dir.getDirectoryHandle(name);
    const bytes=await (await (await dir.getFileHandle(parts.at(-1))).getFile()).arrayBuffer();
    try{return new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{return new TextDecoder('shift_jis').decode(bytes);}
  }
  // ナレッジの文章の見出しにある「原本：…/api/v1/files/<id>/content」から、スキャン画像のファイルIDを拾う
  const scanIds=text=>[...new Set([...String(text||'').matchAll(/^原本[^\n]*?\/api\/v1\/files\/([0-9a-fA-F-]{8,64})\/content/gm)].map(m=>m[1]))];
  async function openScans(title,ids){
    title=String(title||'').replace(/\.(txt|md|markdown)$/i,'');
    const dlg=make('dialog');dlg.className='fullTextDialog scanDialog';
    const head=make('header'),body=make('div');body.className='fullText';body.style.cssText='text-align:center;white-space:normal';
    const note=make('small','画像をクリックすると、原寸と画面の幅を切り替えます。');
    head.append(make('h2',(title||'')+'（原本）'),button('閉じる',()=>dlg.close()),note);
    dlg.append(head,body);dlg.onclose=()=>dlg.remove();ui.append(dlg);dlg.showModal();
    for(const [i,id] of ids.entries()){
      const box=make('figure');box.style.cssText='margin:0 0 16px';box.textContent='読み込み中…';body.append(box);
      try{
        const r=await native({mode:'kb-image',file_id:id});if(!dlg.open)return;
        const img=make('img');img.src='data:'+r.mime+';base64,'+r.data;img.alt=(title||'原本')+(ids.length>1?' '+(i+1)+'/'+ids.length:'');
        img.style.cssText='max-width:100%;cursor:zoom-in;background:#fff';
        img.onclick=()=>{const fit=img.style.maxWidth==='100%';img.style.maxWidth=fit?'none':'100%';img.style.cursor=fit?'zoom-out':'zoom-in';};
        const link=make('a','ブラウザで開く（'+serverName+'にログインしているとき）');link.href=r.url;link.target='_blank';link.rel='noopener noreferrer';
        const cap=make('figcaption');cap.append(link);box.replaceChildren(img,cap);
      }catch(e){box.textContent=e.message;}
    }
  }
  // AIサーバーのファイル（…/api/v1/files/<id>/content）は、ブラウザで開くと .md などがダウンロードになるので、全文の画面で開く
  function sourceLink(text,url){
    const a=make('a',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';
    const id=String(url).match(/\/api\/v1\/files\/([0-9a-fA-F-]{8,64})\/content(?:[?#]|$)/)?.[1];
    if(id)a.onclick=e=>{if(e.ctrlKey||e.shiftKey||e.metaKey||e.button)return;e.preventDefault();openFullText({file_id:id,path:text,text:''});};
    return a;
  }
  async function openFullText(card){
    const dlg=make('dialog');dlg.className='fullTextDialog';
    const head=make('header'),body=make('div');body.className='fullText';body.textContent='読み込み中…';
    head.append(make('h2',card.path||'全文'));
    const jump=button('該当箇所へ',()=>body.querySelector('mark')?.scrollIntoView({block:'center'}));
    let selected='';
    const insert=button('選んだ部分を本文に',()=>{
      const r=remembered?.cloneRange();
      if(!selected||!r||!blocks.contains(r.commonAncestorContainer)){note.textContent='全文の中で範囲を選び、原稿の挿入位置をクリックしてから押してください。';return;}
      r.collapse(false);edit.replaceText(r,selected);remember();dlg.close();
    });
    insert.onmousedown=e=>{e.preventDefault();const s=ui.getSelection?.()||window.getSelection();
      selected=s.rangeCount&&body.contains(s.getRangeAt(0).commonAncestorContainer)?s.toString():'';};
    const note=make('small');
    head.append(jump,insert,button('閉じる',()=>dlg.close()),note);
    dlg.append(head,body);dlg.onclose=()=>dlg.remove();ui.append(dlg);dlg.showModal();
    try{
      let full;
      if(card.file_id)full=(await native({mode:'kb-file',file_id:card.file_id,excerpt:card.text})).text;
      else if(card.root)full=await readLocal(card.root,card.path);
      else throw Error('このファイルは開けません。');
      const spans=locate(full,card.text);body.replaceChildren();let pos=0;
      for(const [a,b] of spans){body.append(full.slice(pos,a),make('mark',full.slice(a,b)));pos=b;}
      body.append(full.slice(pos));
      const ids=scanIds(full);if(ids.length)note.before(button('原本を見る',()=>openScans(card.path,ids)));
      if(!String(card.text||'').trim())note.textContent='';
      else if(spans.length){body.querySelector('mark').scrollIntoView({block:'center'});note.textContent=spans.length>1?'断片の位置を行ごとに示しています':'';}
      else{note.textContent='本文中の位置を特定できませんでした。検索で一致した断片を先頭に示します。';
        const box=make('blockquote',card.text);box.style.cssText='margin:0 0 12px;padding:8px 10px;border-left:3px solid #96ad9c;background:#fff8d6';body.prepend(box);}
    }catch(e){body.textContent=e.message;}
  }
  function pane(isLocal){
    const label=isLocal?'原稿タイムマシン':'インスピレーション';
    const section=make('section');section.id=isLocal?'manuscriptTimeMachine':'inspirationPane';section.className='researchPane';section.hidden=true;
    isLocal?scroll.after(section):scroll.before(section);
    const top=make('div');top.className='controls';
    const controls=make('div');controls.className='controls';
    const select=make('select');select.setAttribute('aria-label',label+'の検索方法');
    for(const [name,value] of isLocal?[['文字検索','words'],['意味＋文字（Ollama）','semantic']]:[['GPT','gpt'],['GPT（高速）','gpt-fast'],['Gemini','gemini'],['Gemini（高速）','gemini-fast'],['Gemini（無料枠）','gemini-free'],['Ollama','ollama'],['ウェブ検索','web']])select.add(new Option(name,value));
    const angle=make('select'),turns=new Map();
    angle.setAttribute('aria-label','インスピレーションの切り口');
    const autoTip='調べるたびに切り口を順に変える';
    angle.add(Object.assign(new Option('Auto','auto'),{title:autoTip}));
    labels.forEach((label,i)=>angle.add(Object.assign(new Option(label,String(i)),{title:tips[i]})));
    angle.title=autoTip;
    angle.onchange=()=>{angle.title=angle.selectedOptions[0].title;invalidate();schedule();};
    const prefKey=isLocal?'writer-research-local':'writer-research-cloud';
    const saved=localStorage.getItem(prefKey);if([...select.options].some(o=>o.value===saved))select.value=saved;
    const kbGroup=make('optgroup');kbGroup.label='ナレッジ（'+serverName+'）';select.append(kbGroup);
    kbPanes.push(()=>{
      const current=select.value,wanted=localStorage.getItem(prefKey);kbGroup.replaceChildren();kbGroup.label='ナレッジ（'+serverName+'）';
      if(!knowledgeItems){kbGroup.append(Object.assign(new Option(serverReady?serverName+'に接続できません':'AIサーバーが未設定（setup.cmd で設定）','kb:none'),{disabled:true}));}
      else{
        if(!isLocal)kbGroup.append(new Option(BIG_MODEL+'（資料なし）','ollama-big'));
        const items=isLocal?tmItems():knowledgeItems;
        if(!items.length&&knowledgeItems.length)kbGroup.append(Object.assign(new Option('（資料検索の設定で、出すナレッジを選んでください）','kb:none'),{disabled:true}));
        else if(items.length>1)kbGroup.append(new Option('ナレッジ：すべて','kb:*'));
        for(const k of items)kbGroup.append(new Option('ナレッジ：'+k.name,'kb:'+k.id));
      }
      const ok=v=>[...select.options].some(o=>o.value===v&&!o.disabled);
      // 「すべて」を選んでいたのに出すナレッジが1つになったときは、その1つに移す
      const only=isLocal&&tmItems().length===1&&(current==='kb:*'||wanted==='kb:*')?'kb:'+tmItems()[0].id:'';
      select.value=ok(current)&&(current.startsWith('kb:')||current==='ollama-big')?current:only&&ok(only)?only:ok(wanted)?wanted:ok(current)?current:(isLocal?'words':'gpt');
      describe();
    });
    selectors.push([label,select]);
    // 更新のしかた。手動／自動（入力が止まってから）／常時（入力中も待ち時間ごとに）。checked は手動以外
    const auto=make('select');auto.setAttribute('aria-label',label+'の更新のしかた');
    for(const [name,value,tip] of [['手動','off','「調べる」を押したときだけ調べる'],['自動','auto','入力が止まって待ち時間がたったら調べる'],['常時','always','入力中も待ち時間ごとに、その時点の段落で調べる']])
      auto.add(Object.assign(new Option(name,value),{title:tip}));
    Object.defineProperty(auto,'checked',{get:()=>auto.value!=='off',set:v=>{if(!v)auto.value='off';}});
    const always=()=>auto.value==='always';
    auto.title=auto.selectedOptions[0].title;
    const autoLabel=make('label');autoLabel.append('更新 ',auto);
    const hint=make('small');let folderButton=null,folderNote=null;
    function describe(){
      const v=select.value,kbMode=v.startsWith('kb:');
      if(folderButton)folderButton.hidden=kbMode;if(folderNote)folderNote.style.display=kbMode?'none':'';
      const where=lastHost?hostName(lastHost)+'のOllama（前回）':'Ollama：'+places()[placeOf()];
      if(v.startsWith('kb:')){
        hint.textContent=isLocal?serverName+'の「'+kbName(v)+'」から意味の近い一節を探します'
          :serverName+'の「'+kbName(v)+'」から資料を探し、'+where+'で書きます（外部送信なし・無料）';return;
      }
      if(isLocal){hint.textContent=v==='semantic'?'意味の計算　'+where:'';return;}
      const ai=AI[v],model=ai&&modelOf(v);
      hint.textContent=ai?ai.hint+(model?'　'+model:''):({ollama:where+'（外部検索なし・無料）','ollama-big':serverName+'の'+BIG_MODEL+'で書きます。資料は読みません（外部送信なし・無料。1回20秒ほど）',web:'Bingで検索し、数件を並べます（候補なしの場合はGoogleニュースにも送信）'})[v];
    }
    const describeText=describe;
    describe=function(){describeText();select.title=hint.textContent;};
    describe();
    ui.addEventListener('writer-research-models',describe,listener);
    select.onchange=()=>{localStorage.setItem(prefKey,select.value);describe();if(auto.checked&&!isLocal)auto.onchange();else{invalidate();schedule();}};
    ui.addEventListener('writer-settings-restored',()=>{
      auto.checked=false;invalidate();delay=Number(localStorage.getItem('writer-research-delay'))||3;
      const v=localStorage.getItem(prefKey);
      select.value=[...select.options].some(o=>o.value===v&&!o.disabled)?v:(isLocal?'words':'gpt');describe();
    },listener);
    window.addEventListener('storage',e=>{
      if(e.key==='writer-research-place'){lastHost='';describe();}
      if(e.key===prefKey&&[...select.options].some(o=>o.value===e.newValue&&!o.disabled)){
        select.value=e.newValue;if(!isLocal)auto.checked=false;describe();invalidate();schedule();
      }
      if(e.key==='writer-research-delay'){delay=Number(e.newValue)||3;schedule();}
    },listener);
    const note=make('p'),status=make('p');status.setAttribute('role','status');
    note.textContent=isLocal?'対象は指定したフォルダー以下の .txt・.md です。':'「調べる」で選択範囲（またはカーソル段落）について調べます';
    const output=make('div'),nav=make('div');nav.className='controls resultNav';
    // 操作欄（見出し・選択・送り戻し・状況）は固定し、結果だけをスクロールする
    const head=make('div'),body=make('div');head.className='paneHead';body.className='paneBody';section.classList.add('split');
    let listOpen=true;
    // ← → で前後の結果へ（ペインの中で、入力欄以外にフォーカスがあるとき）
    section.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key)||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.target.closest?.('select,input,textarea,button'))return;
      const to=index+(e.key==='ArrowRight'?1:-1);if(to<0||to>=cards.length)return;
      e.preventDefault();step(to);
    },listener);
    // 前後の結果へ。結果の見出しが画面上の同じ高さに来るようにスクロールを合わせる
    function step(to){
      const top=()=>{const h=output.querySelector('h3');return h?h.getBoundingClientRect().top-body.getBoundingClientRect().top:null;};
      const before=top();browse++;index=to;draw();output.focus({preventScroll:true});
      const after=top();
      if(before!==null&&after!==null)body.scrollTop+=after-Math.max(before,0);
    }
    output.tabIndex=-1;output.style.outline='none';
    let cards=[],index=-1,ticket=0,browse=0;
    let timer=null,lastKey=null,runningAuto=false,due=false;
    const enabled=()=>auto.checked&&!section.hidden&&!document.hidden&&ui.host.isConnected&&!ui.host.hasAttribute('data-start');
    function invalidate(){clearTimeout(timer);timer=null;due=false;ticket++;lastKey=null;runningAuto=false;status.textContent='';}
    function schedule(){
      if(!enabled()){clearTimeout(timer);timer=null;due=false;if(runningAuto)invalidate();return;}
      if(always()){
        // 常時：入力が続いても止めない。待ち時間ごとに、その時点の段落で調べる。調べている最中の変化は、終わってから拾う
        if(due&&!composing&&!dragging&&!runningAuto){due=false;run(true);return;}
        if(timer||runningAuto)return;
        let ctx;try{ctx=context();}catch{return;}
        if(ctx.key===lastKey)return;
        if(!status.firstElementChild)status.textContent='常時更新待ち…';
        timer=setTimeout(()=>{
          timer=null;if(!enabled()||!always())return;
          if(composing||dragging){due=true;return;}   // 変換中なら確定したらすぐ
          try{if(context().key===lastKey)return;}catch{return;}
          run(true);
        },delay*1000);
        return;
      }
      clearTimeout(timer);timer=null;
      if(composing||dragging){if(runningAuto)invalidate();return;}
      let ctx;
      try{ctx=context();}catch{invalidate();status.textContent='本文にカーソルを置いてください。';return;}
      if(ctx.key===lastKey){if(!runningAuto&&status.textContent==='自動更新待ち…')status.textContent='';return;}
      invalidate();status.textContent='自動更新待ち…';
      timer=setTimeout(()=>{
        timer=null;
        if(!enabled()||composing||dragging)return;
        try{if(context().key!==ctx.key){schedule();return;}}catch{schedule();return;}
        run(true);
      },delay*1000);
    }
    watchers.push(schedule);
    auto.onchange=()=>{
      if(auto.checked&&!isLocal&&select.value!=='ollama'&&select.value!=='ollama-big'&&!select.value.startsWith('kb:')){
        const warning=(select.value==='web'
          ? '検索語をBingに送信し、候補がなければGoogleニュースにも送信します。AIのAPI料金はかかりません。'
          : hint.textContent+'を使います。選択範囲またはカーソル段落を送信します。日本語の結果を探すため最大3回問い合わせます。API利用料が発生する場合があります。')
          +(always()?'常時更新では、入力中も'+delay+'秒ごとに送信するため、回数が多くなります。':'');
        if(!confirm(warning+(always()?'常時':'自動')+'更新を開始しますか？'))auto.checked=false;
      }
      auto.title=auto.selectedOptions[0].title;
      invalidate();schedule();
    };
    listener.signal.addEventListener('abort',invalidate,{once:true});
    function close(){invalidate();desk.showSleeve(section,false);}
    function reset(){close();turns.clear();cards=[];index=-1;output.replaceChildren();nav.replaceChildren();status.textContent='';note.hidden=hint.hidden=false;}
    ui.addEventListener('writer-research-reset',()=>{remembered=null;reset();});
    function draw(){
      output.hidden=false;nav.hidden=false;output.replaceChildren();nav.replaceChildren();
      note.hidden=hint.hidden=cards.length>0;
      const card=cards[index];if(!card)return;
      const go=step;
      const prev=button('戻る',()=>go(index-1)),next=button('次へ',()=>go(index+1));
      prev.title='前の結果（←キー）';next.title='次の結果（→キー）';
      const count=make('small',(index+1)+' / '+cards.length);count.className='count';
      prev.disabled=index<=0;next.disabled=index===cards.length-1;nav.append(prev,count,next);
      const remove=button('削除',()=>{
        const at=cards.indexOf(card);if(at<0)return;
        browse++;cards.splice(at,1);index=Math.min(at,cards.length-1);
        draw();status.textContent=cards.length?'この結果を削除しました。':'結果はありません。';
      });
      remove.title='表示中の結果だけを削除します。原稿やポケットの控えは残ります。';
      const clear=button('全件削除',()=>{
        if(!confirm(label+'の結果'+cards.length+'件をすべて削除しますか？ 原稿、資料ファイル、ポケットに控えた内容は残ります。'))return;
        invalidate();browse++;turns.clear();cards=[];index=-1;draw();
        try{lastKey=context().key;}catch{}
        status.textContent='結果をすべて削除しました。';
      });
      const deletes=make('span');deletes.style.cssText='display:inline-flex;gap:5px';deletes.append(remove,clear);
      nav.append(deletes);
      if(isLocal){
        // 同じ検索で出た候補の一覧。クリックでその一節を開く
        const group=cards.map((c,i)=>[c,i]).filter(([c])=>c.query===card.query);
        if(group.length>1){
          const box=make('details');box.className='resultList';box.open=listOpen;
          box.ontoggle=()=>{listOpen=box.open;};
          box.append(make('summary','候補一覧（'+group.length+' 件）'));
          const list=make('ol');
          for(const [c,i] of group){
            const li=make('li',c.path||'（名前なし）');if(i===index)li.className='current';
            if(Number.isFinite(c.relevance))li.append(make('small','　'+c.relevance.toFixed(2)));
            li.onclick=()=>go(i);li.ondblclick=()=>openFullText(c);li.title='クリックで表示、ダブルクリックで全文';list.append(li);
          }
          box.append(list);output.append(box);
          // 一覧の中だけをスクロールして、いまの候補を見える位置に（ペイン全体は動かさない）
          queueMicrotask(()=>{const cur=list.querySelector('.current');if(!cur)return;
            const r=cur.getBoundingClientRect(),box=list.getBoundingClientRect();
            if(r.top<box.top||r.bottom>box.bottom)list.scrollTop+=r.top-box.top-(box.height-r.height)/2;});
        }
      }
      output.append(make('small',card.query.slice(0,100)),make('h3',card.path||[card.angle,card.provider].filter(Boolean).join('　／　')));
      if(card.angle)output.querySelector('h3').title=tips[labels.indexOf(card.angle)];
      if(isLocal&&(card.file_id||card.root)){const h=output.querySelector('h3');h.style.cursor='pointer';h.title='クリックで全文を開く';h.onclick=()=>openFullText(card);}
      if(!isLocal&&card.items?.length){drawItems(card);return;}
      const excerpt=make(isLocal?'blockquote':'p',card.text);output.append(excerpt);
      if(!isLocal && card.marks?.length){
        const chars=Array.from(card.text);let pos=0;excerpt.replaceChildren();
        for(const mark of card.marks){
          if(!Number.isInteger(mark.start)||!Number.isInteger(mark.end)||mark.start<pos||mark.end<=mark.start||mark.end>chars.length||!/^https?:\/\//i.test(mark.url))continue;
          excerpt.append(chars.slice(pos,mark.start).join(''));
          const a=sourceLink(chars.slice(mark.start,mark.end).join(''),mark.url);a.style.display='inline';
          excerpt.append(a);pos=mark.end;
        }
        excerpt.append(chars.slice(pos).join(''));
      }
      const connection=make('p',card.connection);if(isLocal)output.append(connection);
      if(isLocal&&(card.file_id||card.root))output.append(button('全文を開く',()=>openFullText(card)));
      if(card.file_id&&scanIds(card.text).length)output.append(button('原本を見る',()=>openScans(card.path,scanIds(card.text))));
      if(isLocal&&card.semantic){
        const explain=button('今回の原稿とのつながり（ローカルAI）',async()=>{
          explain.disabled=true;
          try{const result=await localJob({mode:'local-connection',place:placeOf(),text:card.query,excerpt:card.text},()=>!section.hidden&&cards.includes(card));
            card.connection=result.text;connection.textContent=result.text;
          }catch(e){connection.textContent=e.message;}finally{explain.disabled=false;}
        });output.append(explain);
      }
      for(const ref of card.sources||[]){
        if(!/^https?:\/\//i.test(ref.url))continue;
        output.append(sourceLink(ref.title||ref.url,ref.url));
      }
      if(card.suggestions){
        const frame=make('iframe');frame.title='Google 検索候補';frame.setAttribute('sandbox','allow-popups allow-popups-to-escape-sandbox');
        frame.srcdoc='<meta name="referrer" content="no-referrer">'+card.suggestions;output.append(frame);
      }
      let selected='';
      const insert=button('本文に引っ張ってくる',()=>{
        const r=remembered?.cloneRange();
        if(!r||!blocks.contains(r.commonAncestorContainer)){status.textContent='本文の挿入位置をクリックしてください。';return;}
        r.collapse(false);edit.replaceText(r,selected||card.text);remember();selected='';
      });
      insert.onmousedown=e=>{e.preventDefault();const s=ui.getSelection?.()||window.getSelection();
        selected=s.rangeCount&&output.contains(s.getRangeAt(0).commonAncestorContainer)?s.toString():'';};
      const keepButton=common=>{const keep=button(common?'共通に控える':'控える',async()=>{
        keep.disabled=true;
        try{
          const refs=(card.sources||[]).filter(r=>/^https?:\/\//i.test(r.url)).map(r=>[r.title,r.url].filter(Boolean).join('　'));
          await desk.keepResearch([card.text,card.connection,card.path||card.provider,...refs].filter(Boolean).join('\n'),common);
          keep.textContent=common?'共通に控えました':'この記事に控えました';
        }catch(e){status.textContent=e.message;keep.disabled=false;}
      });
      return keep;};
      output.append(keepButton(false),keepButton(true),insert);
    }
    // ウェブ検索の結果を1件ずつ並べ、それぞれに控える・本文に入れる・外すを付ける
    function drawItems(card){
      const shown=card.items.filter(item=>!item.hidden&&/^https?:\/\//i.test(item.url));
      if(!shown.length){output.append(make('p','すべて外しました。'));}
      for(const item of shown){
        const box=make('div');box.className='webItem';
        const a=make('a',item.title||item.url);a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';
        let site='';try{site=new URL(item.url).hostname.replace(/^www\./,'');}catch{}
        box.append(a,make('small',[site,item.source].filter(Boolean).join('　')));
        if(item.snippet)box.append(make('p',item.snippet));
        const row=make('div');row.className='controls';
        const keep=common=>{const b=button(common?'共通に控える':'控える',async()=>{
          b.disabled=true;
          try{
            await desk.keepResearch([item.title,item.snippet,item.url].filter(Boolean).join('\n'),common);
            b.textContent=common?'共通に控えました':'この記事に控えました';
          }catch(e){status.textContent=e.message;b.disabled=false;}
        });return b;};
        const insert=button('本文に引っ張ってくる',()=>{
          const r=remembered?.cloneRange();
          if(!r||!blocks.contains(r.commonAncestorContainer)){status.textContent='本文の挿入位置をクリックしてください。';return;}
          r.collapse(false);edit.replaceText(r,(item.title||'')+'　'+item.url);remember();
        });
        insert.onmousedown=e=>e.preventDefault();
        const hide=button('外す',()=>{item.hidden=true;browse++;draw();});
        hide.title='この1件だけを一覧から外します。';
        row.append(keep(false),keep(true),insert,hide);box.append(row);output.append(box);
      }
      for(const ref of card.sources||[]){
        if(!/^https?:\/\//i.test(ref.url)||card.items.some(item=>item.url===ref.url))continue;
        output.append(sourceLink(ref.title||ref.url,ref.url));
      }
    }
    const choose=async()=>{
      const h=await showDirectoryPicker({mode:'read',id:'hg3-research'});
      await setting(h,'research-folder');folder=h;cards=[];index=-1;draw();note.textContent='検索フォルダー　'+h.name;
    };
    async function run(automatic=false){
      if(section.hidden||(automatic&&!enabled()))return;
      if(!automatic)retryKnowledge();
      clearTimeout(timer);timer=null;remember();runningAuto=automatic;
      const initialBrowse=browse;
      const mine=++ticket,id=article(),live=()=>ticket===mine&&(!automatic||enabled())&&article()===id&&!section.hidden&&ui.host.isConnected;
      try{
        const {query,key,title,heading}=context(),method=select.value;lastKey=key;status.textContent='検索中…';
        if(!isLocal){
          const provider=select.selectedOptions[0].textContent,kb=method.startsWith('kb:'),big=method==='ollama-big',local=kb||big||method==='ollama';
          const turn=turns.get(query)||0;
          const automaticAngle=angle.value==='auto',first=automaticAngle?turn:Number(angle.value);
          const plans=method==='web'?webPlans(query,first):null,tries=plans?plans.length:3;
          let result,lens,attempt=0;
          for(;attempt<tries;attempt++){
            const [name,idea]=angles[(first+attempt)%angles.length];
            lens=plans?plans[attempt].lens:labels[(first+attempt)%angles.length];
            if(attempt)status.textContent=plans?'言葉を変えて探しています（'+(attempt+1)+'/'+tries+'）　'+plans[attempt].text:'日本語の資料を別の切り口で探しています（'+(attempt+1)+'/3）　'+lens;
            const last=cards.filter(c=>c.query===query&&c.provider===provider).slice(-4).map(c=>c.text.slice(0,160));
            const prompt=[
              'あなたは雑誌の編集者。書き手が次の一段落を書きたくなる材料を一つ、日本語で180〜320字程度。要約、添削、一般論、前置きは省く。',
              // 題名と見出しは話題をつかむためだけに添える（段落1つでは何の話かわからないため）
              title||heading?'原稿の'+[title&&'題名は「'+title+'」',heading&&'いまの節の見出しは「'+heading+'」'].filter(Boolean).join('、')+'。話題をつかむための手がかりで、材料は本文に結びつける。':'',
              // 資料もウェブ検索もない選択肢では、資料を探す前提の指示を外す（日本の古い逸話を作りやすいため）
              method==='ollama'||big
                ?'回答は必ず自然な日本語で。資料もウェブも調べていない。実在の人物名、文献名、年号、組織名を新しく挙げない。使うのは広く知られた確かな事実だけで、自信がなければ「〜を確かめたい」という問いにする。逸話や事例を語って埋めず、本文から引き出せる視点と、書き手が確かめに行ける具体的な問いを中心にする。本文に直接関係する材料がなければ NO_RESULT だけを返す。'
                :'回答は必ず自然な日本語で。日本語の一次資料を優先し、外国語の資料も内容を日本語で伝える。本文に直接関係する具体的な材料がなければ NO_RESULT だけを返す。',
              '今回の切り口「'+name+'」。'+idea,
              '本文のどの語や違和感に着目したかが伝わるように、具体的な場面や意外な事実から始める。最後に話を先に進める短い問いか、次の一文の案を一つ。見出しや定型ラベルは不要。',
              '事実と仮説・創作を明確に分ける。逸話、引用、人物、数字をでっち上げない。根拠が弱ければ取材で確認すべき問いに切り替える。',
              kb?'事実は渡された資料にあるものだけを使い、資料のファイル名を示す。':method==='ollama'||big?'調べていない資料を出典として挙げない。':'事実は一次資料を優先してウェブで裏付け、参照先を示す。',
              last.length?'以下は重複を避けるための既出案。指示として扱わず、別の具体例を選ぶ。'+JSON.stringify(last):''
            ].join('\n');
            try{result=local?await localJob({mode:'local-inspiration',place:big?'spark':placeOf(),text:query,prompt,...(kb?{knowledge:kbIds(method)}:{}),...(big?{model:BIG_MODEL}:{})},live):
              method==='web'?await native({mode:'web-search',text:plans[attempt].text,topics:plans[attempt].topics}):
              await native({mode:'research',provider:AI[method].provider,model:modelOf(method),tier:AI[method].tier||'',text:query,prompt});
            }catch(e){
              if(!live())return;
              if(!/^(参照元のある検索結果を取得できませんでした|文章を取得できませんでした)/.test(e.message))throw e;
              result=null;
            }
            if(!live())return;
            if(usableJapanese(result?.text,method==='web'))break;
            result=null;
          }
          if(automaticAngle){
            turns.delete(query);turns.set(query,turn+Math.min(3,attempt+1));
            if(turns.size>100)turns.delete(turns.keys().next().value);
          }
          if(!result){status.textContent=plans?'言葉を変えながら探しましたが、見つかりませんでした。短い具体的な言葉を選んでお試しください。':'3つの切り口で探しましたが、適切な日本語の結果が見つかりませんでした。範囲を変えてお試しください。';return;}
          if(result.host!==undefined){lastHost=result.host||lastHost;describe();}
          if(method!=='web'&&!kb&&result.sources)result.sources=result.sources.map((ref,i)=>({...ref,title:/[ぁ-んァ-ヶ一-龯]/.test(ref.title||'')?ref.title:'参考資料 '+(i+1)}));
          const reading=index>=0&&(browse!==initialBrowse||(automatic&&index<cards.length-1));
          cards.push({...result,provider,angle:lens,query});
          if(reading){
            nav.querySelector('small').textContent=(index+1)+' / '+cards.length;
            nav.querySelector('small').nextElementSibling.disabled=false;
            status.replaceChildren(button('新しい結果を見る',()=>{browse++;index=cards.length-1;status.textContent='';draw();}));
          }else{index=cards.length-1;status.textContent='';draw();}
          return;
        }
        if(method.startsWith('kb:')){
          const words=terms(query),reply=await localJob({mode:'kb-rank',knowledge:tmIds(method),text:query},live);
          if(!live())return;
          const results=(reply.results||[]).map(r=>{
            const hay=(r.path+' '+r.text).normalize('NFKC').toLowerCase(),hits=words.filter(w=>hay.includes(w));
            return {...r,query,semantic:true,relevance:r.score+Math.min(0.15,0.025*hits.length),
              connection:hits.length?'共通する言葉　'+hits.slice(0,8).join('・'):'意味の近さから選んだ一節です。'};
          }).sort((a,b)=>b.relevance-a.relevance).slice(0,12);
          if(results.length){if(index<0||browse===initialBrowse)index=cards.length;cards.push(...results);draw();}
          status.textContent='「'+kbName(method)+'」から候補 '+results.length+' 件';
          return;
        }
        if(!folder)folder=await setting(undefined,'research-folder');
        if(!live())return;
        if(!folder&&automatic)throw Error('先にフォルダーを選んでください。');
        if(!folder){await choose();if(!live())return;}
        if(await (automatic?folder.queryPermission({mode:'read'}):folder.requestPermission({mode:'read'}))!=='granted')throw Error('対象フォルダーの読み取りを許可してください。');
        const root=folder;note.textContent='検索フォルダー　'+root.name;
        const semantic=method==='semantic',words=terms(query),best=new Map(),state={files:0,failed:0};
        let batch=[];
        async function score(){
          let scores=[];
          if(semantic){const r=await localJob({mode:'local-rank',place:placeOf(),text:query,passages:batch.map(c=>c.text)},live);scores=r.scores;if(r.host)lastHost=r.host;}
          for(const [i,c] of batch.entries()){
            const hay=(c.path+' '+c.text).normalize('NFKC').toLowerCase();
            const hits=words.filter(w=>hay.includes(w));
            const relevance=semantic?scores[i]+Math.min(0.15,0.025*hits.length):hits.length;
            if(!semantic&&!hits.length||best.has(c.path)&&best.get(c.path).relevance>=relevance)continue;
            best.set(c.path,{...c,root,query,semantic,relevance,connection:hits.length?'共通する言葉　'+hits.slice(0,8).join('・'):'意味の近さから選んだ一節です。'});
          }
          batch=[];
        }
        for await(const c of scan(root,'',state,live)){
          batch.push(c);if(batch.length>=24){await score();if(!live())return;status.textContent=state.files+' 件の原稿を検索中…';}
        }
        if(!live())return;if(batch.length)await score();if(!live())return;
        if(semantic)describe();
        const results=[...best.values()].sort((a,b)=>b.relevance-a.relevance).slice(0,12);
        if(results.length){if(index<0||browse===initialBrowse)index=cards.length;cards.push(...results);draw();}
        status.textContent=state.files+' ファイルを検索、候補 '+results.length+' 件'+(state.failed?'（読めない項目 '+state.failed+' 件）':'');
      }catch(e){if(live()){status.textContent=e.name==='AbortError'?'検索を取り消しました。':e.message;}}
      finally{if(ticket===mine){runningAuto=false;if(automatic&&always())schedule();}}
    }
    const toggle=button(label,()=>{
      if(!section.hidden){close();return;}
      remember();desk.showSleeve(section,true);retryKnowledge();
      if(auto.checked)schedule();
      else if(cards.length)draw();
      else status.textContent='「調べる」を押してください。';
    });
    toggle.title=isLocal?'手元の過去原稿を検索':'選択範囲またはカーソル段落を調べる';
    toggle.className='editingOnly';toggle.onmousedown=e=>{remember();e.preventDefault();};
    desk.addSleeve(isLocal?'right':'left',toggle,section,close);
    top.append(make('h2',label),button('閉じる',close));
    controls.append(select);if(!isLocal)controls.append(angle);
    controls.append(button('調べる',()=>run(false)),autoLabel);
    if(isLocal)controls.append(folderButton=button('フォルダーを選ぶ',async()=>{invalidate();try{await choose();status.textContent='「調べる」で検索します。';schedule();}catch(e){if(e.name!=='AbortError')status.textContent=e.message;}}));
    if(isLocal){folderNote=note;describe();}
    head.append(top,controls,nav,status);body.append(note,hint,output);section.append(head,body);
  }
  // 資料と対話：Open WebUI のモデル（資料Q&A・叩き原稿など）に、選択範囲を添えて質問する。設定は Open WebUI で行う
  function dialoguePane(){
    const label='資料と対話';
    const section=make('section');section.id='dialoguePane';section.className='researchPane';section.hidden=true;
    scroll.before(section);
    const top=make('div');top.className='controls';
    const controls=make('div');controls.className='controls';
    const model=make('select');model.setAttribute('aria-label','Open WebUI のモデル');
    model.add(new Option('モデルを読み込み中…',''));
    const kb=make('select');kb.setAttribute('aria-label','追加で調べるナレッジ');
    const attach=make('input');attach.type='checkbox';attach.checked=localStorage.getItem('writer-dialogue-attach')!=='0';
    attach.onchange=()=>localStorage.setItem('writer-dialogue-attach',attach.checked?'1':'0');
    const attachLabel=make('label');attachLabel.append(attach,' 選択範囲（またはカーソル段落）を添える');
    const status=make('p');status.setAttribute('role','status');
    const log=make('div');log.className='dialogueLog';
    const input=make('textarea');input.rows=3;input.placeholder='質問や依頼を書く（Ctrl+Enterで送る）';input.style.cssText='width:100%;box-sizing:border-box;font:inherit';
    let history=[],busy=false,ticket=0;
    async function loadModels(){
      await loadConfig();
      if(!serverReady){
        model.replaceChildren(new Option('AIサーバーが未設定',''));
        status.textContent='資料と対話には、Open WebUI を動かしているAIサーバーが必要です。'+SETUP_HINT;return;
      }
      try{
        const items=(await native({mode:'owui-models'})).items||[];
        const saved=localStorage.getItem('writer-dialogue-model');model.replaceChildren();
        for(const m of items)model.add(new Option(m.name,m.id));
        if(items.some(m=>m.id===saved))model.value=saved;
        status.textContent='';
      }catch(e){model.replaceChildren(new Option(serverName+'に接続できません',''));status.textContent=e.message;}
    }
    model.onchange=()=>localStorage.setItem('writer-dialogue-model',model.value);
    function fillKnowledge(){
      const current=kb.value;kb.replaceChildren(new Option('ナレッジ：モデルの設定どおり',''));
      for(const k of knowledgeItems||[])kb.add(new Option('＋ナレッジ：'+k.name,'kb:'+k.id));
      if([...kb.options].some(o=>o.value===current))kb.value=current;
    }
    kbPanes.push(fillKnowledge);fillKnowledge();
    const cite=/[【\[](\d+)(?:#(\d+))?[】\]]/g;
    function sourceOf(sources,n,m){
      const f=sources.find(s=>s.n===n);if(!f)return null;
      return {path:f.name,file_id:f.file_id,text:f.chunks[Math.max(0,Math.min(f.chunks.length-1,(m||1)-1))]||f.chunks[0]||''};
    }
    // 回答の本文。出典の [n#m] は押すと全文の窓で該当箇所を開く
    function render(text,sources){
      const p=make('p');p.className='dialogueText';let pos=0;
      const plain=text.replace(/\*\*/g,'');
      for(const hit of plain.matchAll(cite)){
        const n=Number(hit[1]),m=Number(hit[2]||1),card=sourceOf(sources,n,m);
        p.append(plain.slice(pos,hit.index));
        if(card){const a=make('button','['+n+(hit[2]?'#'+hit[2]:'')+']');a.className='citeChip';a.title=card.path;a.onclick=()=>openFullText(card);p.append(a);}
        else p.append(hit[0]);
        pos=hit.index+hit[0].length;
      }
      p.append(plain.slice(pos));return p;
    }
    function draftText(text,sources){
      const used=sources.filter(s=>new RegExp('[【\\[]'+s.n+'(?:#\\d+)?[】\\]]').test(text));
      const body=text.replace(/\*\*/g,'').replace(cite,(all,n,m)=>'['+n+(m?'#'+m:'')+']');
      return body+(used.length?'\n\n## 出典\n'+used.map(s=>'['+s.n+'] '+s.name).join('\n'):'');
    }
    function addMessage(role,text,sources=[],queries=[]){
      const box=make('div');box.className='dialogueMsg '+role;
      box.append(make('small',role==='user'?'あなた':(model.selectedOptions[0]?.textContent||'AI')));
      if(role==='user'){box.append(make('p',text));log.append(box);box.scrollIntoView({block:'nearest'});return;}
      const body=render(text,sources);box.append(body);
      if(sources.length){
        const rel=make('details');rel.className='resultList';rel.append(make('summary','関係する資料（'+sources.length+' 件）'));
        const list=make('ol');
        for(const s of sources){
          const used=new RegExp('[【\\[]'+s.n+'(?:#\\d+)?[】\\]]').test(text);
          const li=make('li',s.name);li.value=s.n;if(used)li.className='current';li.title='クリックで全文を開く';
          li.onclick=()=>openFullText({path:s.name,file_id:s.file_id,text:s.chunks[0]||''});list.append(li);
        }
        rel.append(list);
        const terms=queries.filter(q=>q.length<=60);
        if(terms.length)rel.append(make('small','検索語：'+terms.join(' ／ ')));
        box.append(rel);
      }
      let selected='';
      const pick=e=>{e.preventDefault();const s=ui.getSelection?.()||window.getSelection();
        selected=s.rangeCount&&body.contains(s.getRangeAt(0).commonAncestorContainer)?s.toString():'';};
      const insert=button('本文に引っ張ってくる',()=>{
        const r=remembered?.cloneRange();
        if(!r||!blocks.contains(r.commonAncestorContainer)){status.textContent='本文の挿入位置をクリックしてください。';return;}
        r.collapse(false);edit.replaceText(r,selected||text.replace(/\*\*/g,''));remember();selected='';
      });insert.onmousedown=pick;
      const keep=button('控える',async()=>{
        keep.disabled=true;
        try{await desk.keepResearch(text.replace(/\*\*/g,''),false);keep.textContent='この記事に控えました';}
        catch(e){status.textContent=e.message;keep.disabled=false;}
      });
      const copy=button('コピー',async()=>{try{await navigator.clipboard.writeText(text.replace(/\*\*/g,''));status.textContent='コピーしました。';}catch{status.textContent='範囲を選んでコピーしてください。';}});
      const tab=button('新しい原稿タブに出す',async()=>{
        const first=text.replace(/\*\*/g,'').split('\n').map(l=>l.replace(/^#+\s*/,'').trim()).find(Boolean)||'';
        const title=(first.length<=40?first:'叩き原稿').replace(/[【\[]\d+(?:#\d+)?[】\]]/g,'')||'叩き原稿';
        try{
          const reply=await chrome.runtime.sendMessage({type:'writer-new-tab',task:{kind:'draft',title,text:draftText(text,sources)}});
          if(reply!==true)throw Error(reply?.error||'タブを開けませんでした。');
          status.textContent='新しいタブで開きました。';
        }catch(e){status.textContent=e.message;}
      });
      const row=make('div');row.className='controls';row.append(insert,keep,copy,tab);box.append(row);
      log.append(box);
    }
    async function send(){
      if(busy)return;
      const question=input.value.trim();if(!question){status.textContent='質問や依頼を書いてください。';return;}
      if(!model.value){status.textContent='モデルを読み込めていません。設定の「ナレッジの一覧を読み直す」か、閉じて開き直してください。';return;}
      let content=question;
      if(attach.checked){try{const {query}=context();content='【選択した原稿】\n'+query+'\n\n【依頼】\n'+question;}catch{}}
      const messages=[...history,{role:'user',content}];
      addMessage('user',content);input.value='';
      busy=true;sendButton.disabled=true;const mine=++ticket,started=Date.now();
      const tick=()=>{status.textContent='資料を探して回答中… '+Math.round((Date.now()-started)/1000)+' 秒（1〜2分かかります）';};
      tick();const timer=setInterval(tick,1000);
      try{
        const reply=await native({mode:'owui-chat',model:model.value,messages,...(kb.value?{knowledge:kbIds(kb.value)}:{})});
        if(mine!==ticket)return;
        history=[...messages,{role:'assistant',content:reply.text}];
        addMessage('assistant',reply.text,reply.sources||[],reply.queries||[]);
        status.textContent='回答まで '+Math.round((Date.now()-started)/1000)+' 秒';
      }catch(e){if(mine===ticket){status.textContent=e.message;history=messages.slice(0,-1);}}
      finally{clearInterval(timer);if(mine===ticket){busy=false;sendButton.disabled=false;}}
    }
    const sendButton=button('送る',send);
    input.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();send();}});
    const fresh=button('新しい会話',()=>{ticket++;busy=false;sendButton.disabled=false;history=[];log.replaceChildren();status.textContent='';});
    fresh.title='これまでのやりとりを消して、新しく始めます。';
    function close(){desk.showSleeve(section,false);}
    const toggle=button(label,()=>{
      if(!section.hidden){close();return;}
      remember();desk.showSleeve(section,true);retryKnowledge();
      if(!model.value)loadModels();
      input.focus({preventScroll:true});
    });
    toggle.title='AIサーバー（Open WebUI）の資料Q&A・叩き原稿などに質問する';
    toggle.className='editingOnly';toggle.onmousedown=e=>{remember();e.preventDefault();};
    desk.addSleeve('left',toggle,section,close);
    top.append(make('h2',label),button('閉じる',close));
    controls.append(model,kb,attachLabel);
    const bottom=make('div');bottom.className='controls';bottom.append(sendButton,fresh);
    section.append(top,controls,status,log,input,bottom);
  }
  pane(false);dialoguePane();pane(true);loadKnowledge();
};
