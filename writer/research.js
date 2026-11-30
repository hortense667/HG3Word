globalThis.writerResearch=function({ui,blocks,edit,title,desk,setting,article,listener}){
  const {make,button}=desk,scroll=ui.querySelector('#scroll');
  const style=make('style');style.textContent=`
    .researchPane{width:clamp(210px,23vw,360px);max-width:30%;flex-shrink:0;overflow:auto;padding:12px;background:#f6f8f5;border-inline:1px solid #d7dfd8}
    .researchPane h2{font-size:16px;margin:0;flex:1}.researchPane h3{font-size:15px;overflow-wrap:anywhere}
    .researchPane .controls{display:flex;align-items:center;flex-wrap:wrap;gap:5px;margin-bottom:8px}
    .researchPane p,.researchPane blockquote{white-space:pre-wrap;overflow-wrap:anywhere;font-size:14px}.researchPane blockquote{margin:8px 0;padding:8px 10px;border-left:3px solid #96ad9c;background:white}
    .researchPane a{display:block;font-size:13px;overflow-wrap:anywhere}.researchPane iframe{width:100%;border:0}
    :host([data-start]) .researchPane{display:none}
  `;ui.append(style);
  let remembered=null,folder=null;
  const segmenter=new Intl.Segmenter('ja',{granularity:'word'});
  const stop=new Set('する いる ある なる これ それ ため ます です した から こと よう さん という れる れた して その この'.split(' '));
  function terms(s){
    const normalized=s.normalize('NFKC').toLowerCase();
    const identifiers=normalized.match(/[a-z0-9]+(?:[-.][a-z0-9]+)+/g)||[];
    return [...new Set(identifiers.concat([...segmenter.segment(normalized)]
      .filter(x=>x.isWordLike&&x.segment.length>=2&&!stop.has(x.segment)).map(x=>x.segment)))];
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
    const passage=((valid?range.toString():'')||line?.textContent||'').trim();
    const query=[title.value.trim().slice(0,300),passage.slice(0,4500)].filter(Boolean).join('\n');
    if(!query)throw Error('本文にカーソルを置くか、調べる範囲を選択してください。');
    return query;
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
  const selectors=[];
  desk.settingsMenu.querySelector('.commands').append(button('資料検索の設定…',()=>{
    const dlg=make('dialog');dlg.append(make('h2','資料検索の設定'));
    for(const [name,original] of selectors){
      const label=make('label',name+'　'),copy=original.cloneNode(true);copy.value=original.value;
      copy.onchange=()=>{original.value=copy.value;original.onchange();};label.append(copy);dlg.append(label);
    }
    dlg.append(button('閉じる',()=>dlg.close()));dlg.onclose=()=>dlg.remove();ui.append(dlg);dlg.showModal();
  }));
  function pane(isLocal){
    const label=isLocal?'原稿タイムマシン':'インスピレーション';
    const section=make('section');section.id=isLocal?'manuscriptTimeMachine':'inspirationPane';section.className='researchPane';section.hidden=true;
    isLocal?scroll.after(section):scroll.before(section);
    const top=make('div');top.className='controls';
    const controls=make('div');controls.className='controls';
    const select=make('select');select.setAttribute('aria-label',label+'の検索方法');
    for(const [name,value] of isLocal?[['文字検索','words'],['意味＋文字（Ollama）','semantic']]:[['GPT＋ウェブ検索','gpt'],['Gemini＋Google検索','gemini']])select.add(new Option(name,value));
    const prefKey=isLocal?'writer-research-local':'writer-research-cloud';
    const saved=localStorage.getItem(prefKey);if([...select.options].some(o=>o.value===saved))select.value=saved;
    selectors.push([label,select]);
    select.onchange=()=>localStorage.setItem(prefKey,select.value);
    const note=make('p'),status=make('p');status.setAttribute('role','status');
    note.textContent=isLocal?'対象は指定したフォルダー以下の .txt・.md です。':'押すと題名と選択範囲（またはカーソル段落）を選んだAPIに送ります。';
    const output=make('div'),nav=make('div');nav.className='controls';
    let cards=[],index=-1,ticket=0;
    function close(){ticket++;desk.showSleeve(section,false);status.textContent='';}
    function reset(){close();cards=[];index=-1;output.replaceChildren();nav.replaceChildren();status.textContent='';}
    ui.addEventListener('writer-research-reset',()=>{remembered=null;reset();});
    function draw(){
      output.replaceChildren();nav.replaceChildren();const card=cards[index];if(!card)return;
      const prev=button('戻る',()=>{index--;draw();}),next=button('次へ',()=>{index++;draw();});
      prev.disabled=index<=0;next.disabled=index===cards.length-1;nav.append(prev,make('small',(index+1)+' / '+cards.length),next);
      output.append(make('small',card.query.slice(0,100)),make('h3',card.path||card.provider));
      const excerpt=make(isLocal?'blockquote':'p',card.text);output.append(excerpt);
      if(!isLocal && card.marks?.length){
        const chars=Array.from(card.text);let pos=0;excerpt.replaceChildren();
        for(const mark of card.marks){
          if(!Number.isInteger(mark.start)||!Number.isInteger(mark.end)||mark.start<pos||mark.end<=mark.start||mark.end>chars.length||!/^https?:\/\//i.test(mark.url))continue;
          excerpt.append(chars.slice(pos,mark.start).join(''));
          const a=make('a',chars.slice(mark.start,mark.end).join(''));a.style.display='inline';a.href=mark.url;a.target='_blank';a.rel='noopener noreferrer';
          excerpt.append(a);pos=mark.end;
        }
        excerpt.append(chars.slice(pos).join(''));
      }
      const connection=make('p',card.connection);if(isLocal)output.append(connection);
      if(isLocal&&card.semantic){
        const explain=button('今回の原稿とのつながり（ローカルAI）',async()=>{
          explain.disabled=true;
          try{const result=await native({mode:'local-connection',text:card.query,excerpt:card.text});
            card.connection=result.text;connection.textContent=result.text;
          }catch(e){connection.textContent=e.message;}finally{explain.disabled=false;}
        });output.append(explain);
      }
      for(const ref of card.sources||[]){
        if(!/^https?:\/\//i.test(ref.url))continue;
        const a=make('a',ref.title||ref.url);a.href=ref.url;a.target='_blank';a.rel='noopener noreferrer';output.append(a);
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
      output.append(insert);
    }
    const choose=async()=>{
      const h=await showDirectoryPicker({mode:'read',id:'hg3-research'});
      await setting(h,'research-folder');folder=h;cards=[];index=-1;draw();note.textContent='検索フォルダー　'+h.name;
    };
    async function run(){
      remember();desk.showSleeve(section,true);
      const mine=++ticket,id=article(),live=()=>ticket===mine&&article()===id&&!section.hidden&&ui.host.isConnected;
      try{
        const query=context(),method=select.value;status.textContent='検索中…';
        if(!isLocal){
          localStorage.setItem(prefKey,method);
          const last=cards.filter(c=>c.query===query).slice(-4).map(c=>c.text.slice(0,160)).join('\n');
          const result=await native({mode:'research',provider:method,text:query,prompt:'一次資料を優先して検索し、今回の原稿とのつながりを示してください。既出の着眼点：'+last});
          if(!live())return;cards.push({...result,provider:method==='gpt'?'GPT＋ウェブ検索':'Gemini＋Google検索',query});index=cards.length-1;status.textContent='';draw();return;
        }
        if(!folder)folder=await setting(undefined,'research-folder');
        if(!live())return;
        if(!folder){await choose();if(!live())return;}
        if(await folder.requestPermission({mode:'read'})!=='granted')throw Error('対象フォルダーの読み取りを許可してください。');
        const root=folder;note.textContent='検索フォルダー　'+root.name;
        const semantic=method==='semantic',words=terms(query),best=new Map(),state={files:0,failed:0};
        let batch=[];
        async function score(){
          const scores=semantic?(await native({mode:'local-rank',text:query,passages:batch.map(c=>c.text)})).scores:[];
          for(const [i,c] of batch.entries()){
            const hay=(c.path+' '+c.text).normalize('NFKC').toLowerCase();
            const hits=words.filter(w=>hay.includes(w));
            const relevance=semantic?scores[i]+Math.min(0.15,0.025*hits.length):hits.length;
            if(!semantic&&!hits.length||best.has(c.path)&&best.get(c.path).relevance>=relevance)continue;
            best.set(c.path,{...c,query,semantic,relevance,connection:hits.length?'共通する言葉　'+hits.slice(0,8).join('・'):'意味の近さから選んだ一節です。'});
          }
          batch=[];
        }
        for await(const c of scan(root,'',state,live)){
          batch.push(c);if(batch.length>=24){await score();if(!live())return;status.textContent=state.files+' 件の原稿を検索中…';}
        }
        if(!live())return;if(batch.length)await score();if(!live())return;
        const results=[...best.values()].sort((a,b)=>b.relevance-a.relevance).slice(0,12);
        if(results.length){index=cards.length;cards.push(...results);draw();}
        status.textContent=state.files+' ファイルを検索、候補 '+results.length+' 件'+(state.failed?'（読めない項目 '+state.failed+' 件）':'');
      }catch(e){if(live())status.textContent=e.name==='AbortError'?'検索を取り消しました。':e.message;}
    }
    const toggle=button(label,()=>{
      if(!section.hidden){close();return;}
      if(cards.length){desk.showSleeve(section,true);return;}
      if(!isLocal&&!localStorage.getItem(prefKey)){
        remember();desk.showSleeve(section,true);
        status.textContent='初回は送信先を選び、「調べる」を押してください。';return;
      }
      run();
    });
    toggle.title=isLocal?'手元の過去原稿を検索':'題名と選択範囲またはカーソル段落をクラウドに送ってウェブ検索';
    toggle.className='editingOnly';toggle.onmousedown=e=>{remember();e.preventDefault();};
    desk.addSleeve(isLocal?'right':'left',toggle,section,close);
    top.append(make('h2',label),button('閉じる',close));
    controls.append(select,button('調べる',run));
    if(isLocal)controls.append(button('フォルダーを選ぶ',async()=>{ticket++;try{await choose();status.textContent='「調べる」で検索します。';}catch(e){if(e.name!=='AbortError')status.textContent=e.message;}}));
    section.append(top,controls,note,status,nav,output);
  }
  pane(false);pane(true);
};
