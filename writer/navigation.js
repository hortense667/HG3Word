globalThis.writerNavigation=function({ui,blocks,edit,desk,changed,modal,msg,listener,available,article}){
  const {make,button,drawer,help,panel,editMenu}=desk;
  const menu=editMenu.querySelector('.commands'),scroll=ui.querySelector('#scroll');
  const textNode=n=>n?.nodeType===1?n:n?.parentElement;
  function pref(key,fallback){try{return JSON.parse(localStorage.getItem('writer-'+key))??fallback;}catch{return fallback;}}
  function save(key,value){try{localStorage.setItem('writer-'+key,JSON.stringify(value));}catch{msg('このブラウザーに設定を保存できません。');}}
  const style=make('style');style.textContent=`
    :host #scroll .stickyCard{display:block;max-width:100%;margin:5px 0 3px auto;background:#ffe365;color:#382a0b;border:0;border-left:4px solid #bd8617;box-shadow:0 2px 3px #0003;border-radius:2px;padding:5px 10px;text-align:left;font:600 13px/1.5 system-ui;white-space:pre-wrap;overflow-wrap:anywhere;user-select:none}
    .stickyCard::before{content:attr(data-label)}:host #scroll .stickyCard:is(:hover,:focus-visible){background:#ffda47;color:#382a0b}
    .mapPane{flex:0 1 clamp(105px,13vw,220px);min-width:65px;overflow:auto;overflow-anchor:none;background:#f7f9f7;border-left:1px solid #dae2dc;padding:6px 3px}
    .mapPane button{display:block;width:100%;text-align:left;font:12px/1.4 system-ui;white-space:normal;overflow-wrap:anywhere;border:0;border-left:3px solid transparent;background:transparent;padding:3px 5px;margin:0}
    .mapPane button.inView{border-left-color:#3a866b;background:#e9f2ed}
    .mapPane .mapGap{height:6px}
    #scroll article{position:relative}
    .continueGhost{position:absolute;box-sizing:border-box;margin:0;padding:0;pointer-events:none;user-select:none;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--hg-muted,#62736b);opacity:.75}
    .mapPane img{max-width:65px;max-height:44px;vertical-align:middle}.mapPane .mapText{display:block;height:1px;margin-block:3px;background:#a8b4ad}
    .mapPane .stickyLabel{color:#382a0b;background:#ffe365;border-left:3px solid #bd8617;font-weight:600;padding:1px 4px}.keyRow{display:flex;justify-content:space-between;gap:8px}
  `;ui.append(style);
  const map=make('section');map.className='mapPane editingOnly';map.id='articleMap';map.setAttribute('aria-label','この記事の地図');map.hidden=true;
  scroll.after(map);
  const panes=[
    [scroll.querySelector('article'),'本文'],[drawer,'原稿一覧'],[panel,'ポケット'],
    [ui.querySelector('#inspirationPane'),'インスピレーション'],
    [map,'この記事の地図'],[ui.querySelector('#manuscriptTimeMachine'),'原稿タイムマシン']
  ];
  const zoom=pref('pane-zoom',{});
  function setZoom(el,name,v){zoom[name]=Math.max(60,Math.min(200,v));el.style.zoom=zoom[name]+'%';}
  for(const [el,name] of panes){
    setZoom(el,name,Number(zoom[name])||100);
    el.addEventListener('wheel',e=>{
      if(!e.altKey||!e.deltaY)return;e.preventDefault();setZoom(el,name,zoom[name]-Math.sign(e.deltaY)*10);save('pane-zoom',zoom);
    },{...listener,passive:false});
  }
  desk.settingsMenu.querySelector('.commands').append(button('ペインの表示倍率…',()=>{
    const dlg=modal('表示倍率','<p>各ペインで Alt＋ホイールでも変更できます。</p>');
    for(const [el,name] of panes){
      const label=make('label',name+'　'),sel=make('select');
      for(let n=60;n<=200;n+=10)sel.add(new Option(n+'%',n));
      sel.value=zoom[name];sel.onchange=()=>{setZoom(el,name,Number(sel.value));save('pane-zoom',zoom);};
      label.append(sel);dlg.querySelector('.cancel').before(label);
    }
  }));
  const actions={left:'左へ1文字',right:'右へ1文字',up:'表示の1行上',down:'表示の1行下',home:'表示行の先頭',end:'表示行の末尾',
    paraHome:'段落の先頭',paraEnd:'段落の末尾',back:'直前の1文字を削除',forward:'カーソル位置の1文字を削除',line:'表示の1行を削除',paragraph:'段落を削除',
    ai:'インラインAI呼び出し（選択範囲を書き換える）',continue:'続きの1文をAIに出してもらう'};
  const proposal=writerContinue({ui,blocks,edit,msg,listener,article});
  const stored=pref('cursor-keys',{}) || {};
  const keys={};
  for(const id of Object.keys(actions)){
    const old=stored[id];
    keys[id]=Array.isArray(old)?[...new Set(old.filter(key=>typeof key==='string' && key))]:typeof old==='string' && old?[old]:[];
  }
  ui.addEventListener('writer-settings-restored',()=>{
    const sizes=pref('pane-zoom',{}),bindings=pref('cursor-keys',{});
    for(const [el,name] of panes)setZoom(el,name,sizes[name]||100);
    for(const id of Object.keys(actions))keys[id]=[bindings[id]||[]].flat();
  },listener);
  function chord(e){return [e.ctrlKey?'Ctrl':'',e.altKey?'Alt':'',e.metaKey?'Meta':'',e.code].filter(Boolean).join('+');}
  desk.settingsMenu.querySelector('.commands').append(button('キーの割り当て…',()=>{
    const dlg=modal('キーの割り当て','<p>各操作の「＋追加」を押してキーを入力します。同じ操作に複数登録でき、登録済みのキーは × で個別に解除できます。英字キーには Ctrl または Alt を組み合わせます。移動時は Shift を加えると範囲を選択します。</p>');
    for(const [id,name] of Object.entries(actions)){
      const row=make('div');row.className='keyRow';row.append(make('span',name));
      const list=make('div');list.style.cssText='display:flex;flex-wrap:wrap;justify-content:flex-end;gap:4px';
      const key=button('＋追加',()=>{key.textContent='キーを入力…';key.dataset.listen='1';});
      key.setAttribute('aria-label',name+'にキーを追加');
      const status=dlg.querySelector('[role=status]');
      function render(){
        list.replaceChildren();
        for(const value of keys[id]){
          const remove=button(value+' ×',()=>{
            keys[id]=keys[id].filter(k=>k!==value);save('cursor-keys',keys);render();key.focus();
            status.textContent=value+' を解除しました。';
          });
          remove.setAttribute('aria-label',name+'の '+value+' を解除');list.append(remove);
        }
        list.append(key);
      }
      key.onblur=()=>{delete key.dataset.listen;key.textContent='＋追加';};
      key.onkeydown=e=>{
        if(!key.dataset.listen)return;e.preventDefault();e.stopPropagation();
        if(e.key==='Escape'){key.blur();return;}
        if(e.isComposing||['Shift','Alt','Control','Meta'].includes(e.key))return;
        const value=chord(e);
        if(keys[id].includes(value)){status.textContent='この操作には登録済みです。';return;}
        if(e.shiftKey||(!e.ctrlKey&&!e.altKey&&!e.metaKey&&!/^(Arrow|Home$|End$|Backspace$|Delete$|F\d+$)/.test(e.code))||
           Object.keys(keys).some(k=>k!==id&&keys[k].includes(value))||['Alt+F10','Ctrl+KeyS','Ctrl+KeyZ','Ctrl+KeyY'].includes(value)){
          status.textContent='この組み合わせは割り当てられません。';return;
        }
        keys[id].push(value);save('cursor-keys',keys);key.blur();render();key.focus();status.textContent='設定しました。';
      };
      render();row.append(list);dlg.querySelector('.cancel').before(row);
      if(id==='continue')row.after(proposal.picker());
    }
  }));
  // Empty editable divs have height but Chromium can skip them in line navigation.
  function moveAcrossBlank(sel,line,down,extend){
    const block=line.closest('.block');
    const neighbor=down?block.nextElementSibling:block.previousElementSibling;
    const target=neighbor?.querySelector(':scope > .text');
    if(!target)return false;
    const blank=t=>!t.textContent&&t.querySelectorAll('br').length<=1;
    const fromBlank=blank(line),toBlank=blank(target);
    if(!fromBlank&&!toBlank)return false;
    const land=(node,offset)=>{
      if(extend)sel.extend(node,offset);
      else sel.collapse(node,offset);
    };
    if(!fromBlank){
      // Let the browser resolve soft wraps and the affinity at a wrap boundary.
      const node=sel.focusNode,offset=sel.focusOffset;
      sel.modify(extend?'extend':'move',down?'forward':'backward','line');
      if(line.contains(sel.focusNode)&&(node!==sel.focusNode||offset!==sel.focusOffset))return true;
    }
    if(toBlank)land(target,0);
    else{
      land(target,down?0:target.childNodes.length);
      if(!down)sel.modify(extend?'extend':'move','backward','lineboundary');
    }
    bringCaret(sel,target);
    return true;
  }
  function bringCaret(sel,target){
    const pos=target.ownerDocument.createRange();
    pos.setStart(sel.focusNode,sel.focusOffset);pos.collapse(true);
    const box=pos.getBoundingClientRect(),rect=box.height?box:target.getBoundingClientRect();
    const viewport=scroll.getBoundingClientRect();
    if(rect.top<viewport.top)scroll.scrollTop+=rect.top-viewport.top-5;
    else if(rect.bottom>viewport.bottom)scroll.scrollTop+=rect.bottom-viewport.bottom+5;
  }
  // 写真どうしの間や原稿の端には段落がないので、矢印キーで来たときに書き込むための行を出す。
  let clickedPhoto=null;
  blocks.addEventListener('pointerdown',e=>{clickedPhoto=e.target.matches('figure img')?e.target.closest('.block'):null;},listener);
  function moveToGap(sel,r,line,dir,photo){
    const down=dir==='down'||dir==='right',vertical=dir==='down'||dir==='up';
    const step=b=>(down?b?.nextElementSibling:b?.previousElementSibling)||null;
    const lineOf=b=>b?.querySelector(':scope > .text');
    let next;
    if(photo)next=step(photo); // クリックして選んだ写真から動く。
    else{
      if(!r||!line)return false;
      const block=line.closest('.block'),wall=step(block);
      if(!r.collapsed||!wall||lineOf(wall))return false;
      next=step(wall);
      // 写真の向こうが文章なら、これまでどおりブラウザーに任せる。
      if(lineOf(next)&&!block.dataset.gapLine)return false;
      if(vertical&&line.textContent){
        const node=sel.focusNode,offset=sel.focusOffset;
        sel.modify('move',down?'forward':'backward','line');
        if(line.contains(sel.focusNode)&&(node!==sel.focusNode||offset!==sel.focusOffset))return true;
        edit.show(r);
      }else if(!vertical){
        const rest=r.cloneRange();rest.selectNodeContents(line);
        if(down)rest.setStart(r.startContainer,r.startOffset);else rest.setEnd(r.startContainer,r.startOffset);
        if(rest.toString()||rest.cloneContents().querySelector('br'))return false;
      }
    }
    let target=lineOf(next);
    if(target){
      sel.collapse(target,down?0:target.childNodes.length);
      if(dir==='up')sel.modify('move','backward','lineboundary');
      edit.sweepGaps();
    }else{
      edit.gapLine(down?next:next?next.nextElementSibling:blocks.firstElementChild);
      target=textNode(sel.focusNode)?.closest('.text');
    }
    if(target)bringCaret(sel,target);
    return true;
  }
  blocks.addEventListener('keydown',e=>{
    const photo=clickedPhoto?.isConnected?clickedPhoto:null;
    if(!['Shift','Control','Alt','Meta'].includes(e.key))clickedPhoto=null;
    if(!available()||e.target!==blocks||e.isComposing||e.keyCode===229)return;
    if(e.defaultPrevented)return;
    const value=chord(e),id=Object.keys(keys).find(k=>keys[k].includes(value));
    if(id==='ai'){
      e.preventDefault();e.stopPropagation();
      // 何も選んでいなければ、カーソルのある段落を選ぶ（「段落の先頭」「段落の末尾」と同じ範囲）。
      // 何も選んでいなければ、原稿は渡さず、指示（質問）だけを送る画面で開く。答えはカーソルの位置に入れられる。
      const sel=ui.getSelection(),ask=sel.rangeCount>0&&sel.isCollapsed;
      ui.dispatchEvent(new CustomEvent('writer-inline-ai',{detail:{ask}}));return;
    }
    if(id==='continue'){
      e.preventDefault();e.stopPropagation();if(!e.repeat)proposal.run();return;
    }
    const dir=['left','right','up','down'].includes(id)?id:id||e.ctrlKey||e.metaKey||e.altKey?null:({ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down'})[e.key];
    if(dir&&!e.shiftKey){
      const sel=ui.getSelection(),r=edit.current();
      if(moveToGap(sel,r,textNode(sel.focusNode)?.closest('.text'),dir,photo)){e.preventDefault();e.stopPropagation();return;}
    }
    const vertical=id||(e.ctrlKey||e.metaKey||e.altKey?null:({ArrowDown:'down',ArrowUp:'up'})[e.key]);
    if(!vertical)return;
    const sel=ui.getSelection(),r=edit.current(),line=textNode(sel.focusNode)?.closest('.text');
    if(!r||!line)return;
    if((vertical==='up'||vertical==='down')&&(r.collapsed||e.shiftKey)&&
       moveAcrossBlank(sel,line,vertical==='down',e.shiftKey)){
      e.preventDefault();e.stopPropagation();return;
    }
    if(!id)return;
    const movement={left:['left','character'],right:['right','character'],up:['backward','line'],down:['forward','line'],
      home:['backward','lineboundary'],end:['forward','lineboundary'],paraHome:['backward','paragraphboundary'],paraEnd:['forward','paragraphboundary']};
    e.preventDefault();e.stopPropagation();
    if(movement[id]){sel.modify(e.shiftKey?'extend':'move',...movement[id]);return;}
    if(e.shiftKey)return;
    if(id==='forward'){
      if(!r.collapsed){edit.cutSelection(r);return;}
      const after=r.cloneRange();
      after.selectNodeContents(line);after.setStart(r.startContainer,r.startOffset);
      if(after.toString() || after.cloneContents().querySelector('br')){
        document.execCommand('forwardDelete');
      }else{
        const next=line.closest('.block')?.nextElementSibling?.querySelector(':scope > .text');
        if(next){const join=r.cloneRange();join.setEnd(next,0);edit.cutSelection(join);}
      }
      return;
    }
    if(!r.collapsed){
      if(id==='back'&&line.contains(r.commonAncestorContainer))document.execCommand('delete');
      return;
    }
    if(id==='back'){
      const before=r.cloneRange();before.selectNodeContents(line);before.setEnd(r.startContainer,r.startOffset);
      if(before.toString()||line.parentElement.previousElementSibling?.querySelector('.text'))document.execCommand('delete');
      return;
    }
    const block=line.closest('.block');
    if(id==='paragraph'||!line.textContent){
      const dest=block.nextElementSibling?.querySelector('.text')||block.previousElementSibling?.querySelector('.text');
      if(dest){block.remove();edit.caret(dest);}else{line.replaceChildren();edit.caret(line);}
    }else{
      // Resolve each visual boundary from the original caret, including at soft wraps.
      sel.modify('move','backward','lineboundary');const start=sel.getRangeAt(0).cloneRange();edit.show(r);
      sel.modify('move','forward','lineboundary');const end=sel.getRangeAt(0);
      if(!line.contains(start.startContainer)||!line.contains(end.endContainer)){edit.show(r);return;}
      start.setEnd(end.endContainer,end.endOffset);start.deleteContents();edit.show(start);
    }
    changed();
  },{...listener,capture:true});

  function sticky(block){
    if(!available()||!blocks.contains(block)){msg('付箋を付けたい段落か写真をクリックしてください。');return;}
    const dlg=modal('この段落の付箋','<label>メモ（任意）<textarea></textarea></label>');
    const field=dlg.querySelector('textarea');field.value=block.dataset.sticky||'';
    function finish(){writerStickyCard(block);changed();dlg.close();refreshMap();}
    dlg.querySelector('.cancel').before(button('付ける・更新',()=>{block.dataset.sticky=field.value;delete block.dataset.cursorPlaceholder;finish();}));
    if(block.dataset.sticky!==undefined)dlg.querySelector('.cancel').before(button('付箋を外す',()=>{delete block.dataset.sticky;finish();}));
    field.focus();
  }
  let selectedBlock=null;
  blocks.addEventListener('pointerdown',e=>{selectedBlock=e.target.closest('.block');},listener);
  blocks.addEventListener('keyup',()=>{selectedBlock=textNode(ui.getSelection()?.focusNode)?.closest('.block');},listener);
  blocks.addEventListener('click',e=>{
    const card=e.target.closest('.stickyCard');
    if(card){e.preventDefault();sticky(card.closest('.block'));}
  },listener);
  menu.append(button('この段落に付箋…',()=>sticky(selectedBlock?.isConnected?selectedBlock:textNode(ui.getSelection()?.focusNode)?.closest('.block'))));
  const mapButton=button('この記事の地図',()=>{
    desk.showSleeve(map,map.hidden);
    if(!map.hidden)refreshMap();
  });
  mapButton.className='editingOnly';mapButton.setAttribute('aria-controls',map.id);mapButton.setAttribute('aria-expanded','false');
  desk.addSleeve('right',mapButton,map,()=>desk.showSleeve(map,false));
  function jump(block){
    block.scrollIntoView({block:'center'});selectedBlock=block;
    const t=block.querySelector('.text');if(t)edit.caret(t);
    else block.querySelector('input:not([type=hidden]),textarea:not([hidden]),button')?.focus({preventScroll:true});
  }
  let entries=[],mapTimer,frame,visible=new Set();
  function indicate(){frame=0;if(map.hidden)return;
    const box=scroll.getBoundingClientRect(),next=new Set();
    let lo=0,hi=entries.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(entries[mid][0].getBoundingClientRect().bottom<=box.top)lo=mid+1;else hi=mid;}
    for(let i=lo;i<entries.length;i++){const [block,entry]=entries[i];if(block.getBoundingClientRect().top>=box.bottom)break;next.add(entry);}
    for(const entry of visible)if(!next.has(entry))entry.classList.remove('inView');
    for(const entry of next)if(!visible.has(entry))entry.classList.add('inView');
    visible=next;
    const first=next.values().next().value;
    if(first){const rect=first.getBoundingClientRect(),view=map.getBoundingClientRect();
      if(rect.top<view.top||rect.bottom>view.bottom)map.scrollTop+=rect.top-view.top-map.clientHeight/3;
    }
  }
  function refreshMap(){
    if(map.hidden)return;
    entries=[];map.replaceChildren();if(!available())return;
    for(const block of blocks.children){
      const kind=block.dataset.kind,t=block.querySelector('.text')?.textContent||'',img=block.querySelector('figure img');
      const empty=kind==='blank'||(kind==='text'&&!t.replace(/[\s\u200B]/gu,''));
      if(empty&&!img&&block.dataset.sticky===undefined){
        const gap=make('div');gap.className='mapGap';gap.setAttribute('aria-hidden','true');
        map.append(gap);continue;
      }
      const entry=button('',()=>jump(block));entry.title=t.slice(0,80)||kind;
      if(img){const thumb=make('img');thumb.src=img.src;thumb.alt='写真';entry.append(thumb);}
      else if(kind==='text'&&!empty){const bar=make('span');bar.className='mapText';bar.style.width=Math.min(100,Math.max(9,t.length*1.3))+'%';entry.append(bar);}
      else if(block.hasAttribute('data-pending-photo'))entry.append('写真をあとで追加');
      else if(!empty)entry.append(t||({legacy:'引用・リストなど',page:'改ページ',rule:'区切り線',boxStart:'囲み開始',boxEnd:'囲み終了',attachment:'添付'}[kind]||kind));
      if(block.dataset.sticky!==undefined){const label=make('span',block.dataset.sticky||'あとで');label.className='stickyLabel';entry.append(label);}
      entry.setAttribute('aria-label',entry.textContent||t.slice(0,40)||'段落');entries.push([block,entry]);map.append(entry);
    }
    indicate();
  }
  const observer=new MutationObserver(()=>{
    if(map.hidden)return;clearTimeout(mapTimer);mapTimer=setTimeout(refreshMap,220);
  });
  observer.observe(blocks,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-sticky','data-kind']});
  scroll.addEventListener('scroll',()=>{if(!frame&&!map.hidden)frame=requestAnimationFrame(indicate);},listener);
  listener.signal.addEventListener('abort',()=>{observer.disconnect();clearTimeout(mapTimer);cancelAnimationFrame(frame);},{once:true});
};


// Keep the note outside the editable text so exports and paragraph selection use only the manuscript.
globalThis.writerStickyCard=function(block){
  let card=block.querySelector(':scope > .stickyCard');
  const memo=block.dataset.sticky;
  if(memo===undefined){card?.remove();return;}
  if(!card){
    card=document.createElement('button');card.type='button';card.className='stickyCard';
    card.contentEditable='false';block.append(card);
  }
  card.dataset.label=memo.trim()?memo:'あとで';
  card.setAttribute('aria-label','付箋を編集：'+card.dataset.label);card.title='クリックして付箋を編集';
};
