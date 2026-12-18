globalThis.writerDecks=function({ui,cardAction,articleIndex,switchDraft,msg,listener,prefs,periodSelect}){
  const make=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
  const button=(label,run)=>{
    const el=make('button',label);
    el.type='button';
    el.onclick=async()=>{try{await run();}catch(error){msg(error.message);}};
    return el;
  };
  const prefix='writer-workdeck:v1:';
  const panel=make('section');
  panel.id='startDecks';
  const style=make('style',`
    #startDecks{display:none}
    :host([data-start]) header{max-width:none;margin:0;padding:12px clamp(12px,3vw,42px);border:0;border-bottom:1px solid #ddd;border-radius:0}
    :host([data-start]) header .identity{flex:1 1 220px;margin:0;font-size:21px}
    :host([data-start]) #startDecks{display:grid;align-content:start;align-items:start;grid-template-columns:repeat(auto-fit,minmax(min(100%,310px),1fr));gap:18px;min-width:0;flex:1;overflow:auto;padding:18px clamp(12px,3vw,42px) 48px;background:#f4f5f2}
    .writerDeck{min-width:0;background:white;border:1px solid #d5dcd6;border-radius:12px;padding:14px}
    .writerDeck h2{font-size:19px;margin:0}.deckHead{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:10px}.deckHead h2{margin-right:auto}
    .deckRow{display:flex;flex-wrap:wrap;align-items:center;row-gap:5px;padding:9px 0;border-top:1px solid #e4e8e4}.deckOpen{display:block;width:100%;text-align:left;border:0;background:transparent;padding:2px;font:inherit}
    .deckOpen img{float:left;width:clamp(64px,8vw,104px);height:72px;object-fit:cover;border-radius:6px;margin-right:12px}.deckOpen{display:flow-root}
    .deckOpen strong,.deckOpen small,.deckOpen span{display:block;overflow-wrap:anywhere;white-space:normal}.deckOpen small{font-size:12px;color:#526355}.deckOpen span{font-size:14px;color:#515951}
    .deckRow>button:not(.deckOpen),.deckHead button{font-size:12px;margin-right:5px}.deckRow>button.deckTrash:not(.deckOpen){margin-left:auto;margin-right:0}.deckRow>.deckOpen{flex:0 0 100%;min-width:0;box-sizing:border-box}.deckRow.done .deckOpen strong{color:#65736a}
    #deckPicker{max-height:78vh;width:min(550px,90vw)}#deckPicker input{width:100%;padding:8px}#deckPicker .deckChoices{max-height:45vh;overflow:auto}#deckPicker .deckChoices button{display:block;width:100%;text-align:left;margin-top:4px;overflow-wrap:anywhere}
  `);
  ui.append(style);
  ui.querySelector('#workspaceBody').append(panel);
  let filterValue="all";
  let rows=[],ticket=0,issues=[];
  function shown(){return ui.host.hasAttribute('data-start')&&ui.host.isConnected;}
  function pins(){
    const result=new Map();
    for(const key of Object.keys(localStorage)){
      if(!key.startsWith(prefix))continue;
      const data=JSON.parse(localStorage.getItem(key));
      if(data)result.set(key.slice(prefix.length),data);
    }
    return result;
  }
  function pin(row){
    if(!localStorage.getItem(prefix+row.id)) localStorage.setItem(prefix+row.id,JSON.stringify({name:row.name,time:Date.now(),done:false}));
    draw();
  }
  function picker(){
    const dlg=make('dialog');dlg.id='deckPicker';
    const search=make('input');search.type='search';search.placeholder='原稿名・媒体・本文で検索';search.setAttribute('aria-label',search.placeholder);
    const list=make('div');list.className='deckChoices';
    function filter(){
      const query=search.value.trim().toLowerCase(),saved=pins();
      list.replaceChildren();
      for(const row of rows.filter(r=>!r.trashedAt&&!saved.has(r.id)&&r.search.includes(query))){
        list.append(button(row.name+'　／　'+row.group,()=>{pin(row);dlg.close();}));
      }
      if(!list.childElementCount)list.append(make('p',issues.length?'読み込めた範囲に追加候補がありません。':'追加できる原稿がありません。'));
    }
    search.oninput=filter;dlg.append(make('h2','作業中に追加'),search,list,button('閉じる',()=>dlg.close()));
    dlg.onclose=()=>dlg.remove();ui.append(dlg);filter();dlg.showModal();search.focus();
  }
  function section(label){
    const wrap=make('section');wrap.className='writerDeck';
    const head=make('div');head.className='deckHead';head.append(make('h2',label));wrap.append(head);panel.append(wrap);return {head,wrap};
  }
  const previews=new Map(),urls=[];
  function clearPreviews(){observer.disconnect();previews.clear();for(const u of urls)URL.revokeObjectURL(u);urls.length=0;}
  const observer=new IntersectionObserver(entries=>{
    for(const {target:cardButton,isIntersecting} of entries){
      if(!isIntersecting)continue;
      observer.unobserve(cardButton);
      const img=cardButton.querySelector("img");
      const row=img.deckRow;
      if(!previews.has(row.id))previews.set(row.id,row.thumbnail().then(file=>{
        if(!file||!panel.contains(img))return null;
        const url=URL.createObjectURL(file);urls.push(url);return url;
      }).catch(()=>null));
      previews.get(row.id).then(url=>{if(url&&panel.contains(img)){img.onload=()=>img.hidden=false;img.src=url;}});
    }
  },{root:panel});
  listener.signal.addEventListener('abort',clearPreviews,{once:true});
  function card(row,meta,open=true){
    const div=make('div');div.className='deckRow';
    const b=button('',()=>switchDraft(row.id));b.className='deckOpen';b.disabled=!open;
    if(row.thumbnail){
      const img=make('img');img.alt='';img.hidden=true;img.deckRow=row;b.append(img);observer.observe(b);
    }
    b.append(make('small',meta),make('strong',row.name));
    if(row.snippet)b.append(make('span',row.snippet));
    div.append(b);return div;
  }
  function actions(div,row){
    if(row.trashedAt)div.append(button('元の連載に戻す',()=>cardAction(row,'restore')));
    else{
      const trash=button('くずかごへ',()=>cardAction(row,'trash'));trash.className='deckTrash';
      div.append(button('連載を変更',()=>cardAction(row,'move')),trash);
    }
  }
  function draw(){
    clearPreviews();panel.replaceChildren();
    const groups=[...new Set(rows.map(r=>r.group))].filter(g=>g!=='未分類').sort((a,b)=>a.localeCompare(b,'ja'));
    const label=make('label','媒体・連載　'),select=make('select');
    select.style.maxWidth='min(240px,55vw)';
    select.add(new Option('すべて','all'));
    for(const g of [...groups,'未分類'])select.add(new Option(g,'group:'+g));
    select.add(new Option('くずかご','trash'));
    select.value=filterValue;
    if(select.selectedIndex<0)select.value=filterValue='all';
    select.onchange=()=>{filterValue=select.value;draw();panel.scrollTop=0;};
    label.append(select);
    const trash=filterValue==='trash';
    const recent=section(trash?'くずかご（'+rows.filter(r=>r.trashedAt).length+'件）':'最近'+prefs.recentDays+'日'),work=section('作業中'),saved=pins(),now=Date.now();
    recent.head.append(label);if(!trash)recent.head.append(periodSelect());
    const byId=new Map(rows.map(r=>[r.id,r]));
    const activity=r=>Math.max(r.recent||0,r.updated||0,r.created||0);
    const latest=trash?rows.filter(r=>r.trashedAt).sort((a,b)=>b.trashedAt-a.trashedAt):rows.filter(r=>!r.trashedAt&&(filterValue==="all"||filterValue==="group:"+r.group)&&activity(r)>=now-prefs.recentDays*86400000).sort((a,b)=>activity(b)-activity(a));
    for(const row of latest){
      const when=row.trashedAt||activity(row),kind=trash?'移動':when===row.recent?'参照':when===row.created?'作成':'更新';
      const div=card(row,row.group+'　'+kind+' '+new Date(when).toLocaleString('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}),!trash);
      if(!trash&&!saved.has(row.id))div.append(button('＋ 作業中へ',()=>pin(row)));
      actions(div,row);recent.wrap.append(div);
    }
    if(issues.length){
      recent.wrap.append(make('p','一部の保存先を確認できません：'+issues.slice(0,3).join('、')+(issues.length>3?' ほか'+(issues.length-3)+'件':'')+'。元の保存先が開ける状態で再読込してください。'),button('再接続',()=>ui.dispatchEvent(new Event('writer-reconnect-root'))),button('再読込',refresh),button('保存先設定',()=>ui.querySelector('#settings').click()));
    }
    if(!latest.length&&!issues.length)recent.wrap.append(make('p',trash?'くずかごは空です。':'この'+prefs.recentDays+'日間に作成・更新・参照した原稿はありません。'));
    work.head.append(button('＋ 原稿を追加',picker));
    if(saved.size)work.head.append(button('空にする',()=>{
      if(!confirm('作業中のカードをすべて外しますか？ 原稿ファイルは残ります。'))return;
      for(const id of saved.keys())localStorage.removeItem(prefix+id);draw();
    }));
    for(const [id,mark] of [...saved].sort((a,b)=>Number(a[1].done)-Number(b[1].done)||b[1].time-a[1].time)){
      if(byId.get(id)?.trashedAt)continue;
      const row=byId.get(id),div=card(row||{id,name:mark.name},(mark.done?'✓ 完了':'作業中')+'　'+(row?.group||'保存先を確認してください'),!!row);
      if(mark.done)div.classList.add('done');
      div.append(button(mark.done?'作業中に戻す':'完了にする',()=>{
        const current=JSON.parse(localStorage.getItem(prefix+id));if(current)localStorage.setItem(prefix+id,JSON.stringify({...current,done:!mark.done}));draw();
      }),button('外す',()=>{localStorage.removeItem(prefix+id);draw();}));
      if(row)actions(div,row);work.wrap.append(div);
    }
    if(!saved.size)work.wrap.append(make('p','ここに置いた原稿は、表示期間を過ぎても残ります。'));
  }
  async function refresh(){
    if(!shown())return;
    const current=++ticket;
    const missed=[];
    try{const list=await articleIndex(path=>missed.push(path),true);if(current===ticket&&shown()){rows=list;issues=missed;draw();}}
    catch(error){if(current===ticket&&shown()){issues=['原稿一覧'];draw();msg('デックを更新できません。再読込してください。');}}
  }
  ui.addEventListener('writer-display-changed',()=>{if(shown())draw();},listener);
  window.addEventListener('focus',refresh,listener);
  window.addEventListener('storage',e=>{if(shown()&&e.key?.startsWith(prefix))draw();},listener);
  return refresh;
};
