// One editing host allows Chrome to select and drag text across paragraph boundaries.
globalThis.writerGestures=function({ui,blocks,pictures,textBlock,imageBlock,attachmentBlock,marker,inline,changed,msg,article,remember,removed,listener}){
  const doc=blocks.ownerDocument, clipType='application/x-ascii-writer-selection', dragType='application/x-ascii-writer-move';
  let clipboard,drag,highlight;
  const sel=()=>ui.getSelection?.()||window.getSelection();
  const element=n=>n?.nodeType===1?n:n?.parentElement;
  const field=e=>!!e.target.closest?.('input,textarea,select,button,summary');
  const text=b=>b?.querySelector?.('.text');
  function current(){
    const s=sel();if(!s.rangeCount)return null;
    const r=s.getRangeAt(0);return blocks.contains(r.commonAncestorContainer)?r.cloneRange():null;
  }
  function point(n,i){const r=doc.createRange();r.setStart(n,i);r.collapse(true);return r;}
  function show(r){
    blocks.focus({preventScroll:true});const s=sel();s.removeAllRanges();s.addRange(r);
    remember(element(r.startContainer)?.closest('.block'),r.cloneRange());
  }
  function caret(t){show(point(t,0));}
  function boundary(r){
    const n=r.startContainer, i=r.startOffset, t=element(n)?.closest('.text');
    if(t)return {t,r};
    if(n===blocks)return {before:blocks.childNodes[i]||null};
    const b=element(n)?.closest('.block');
    if(!b)return {before:null};
    if(n===b && text(b)){const t=text(b);return {t,r:point(t,i?t.childNodes.length:0)};}
    return {before:i?b.nextSibling:b};
  }
  const edge=(r,end)=>{const x=r.cloneRange();x.collapse(!end);return boundary(x);};
  function sample(r){
    const a=edge(r,false),z=edge(r,true), items=[];
    for(const b of blocks.children){
      if(!r.intersectsNode(b))continue;
      const t=text(b);
      if(t){
        const section=doc.createRange();section.selectNodeContents(t);
        if(a.t===t)section.setStart(a.r.startContainer,a.r.startOffset);
        if(z.t===t)section.setEnd(z.r.startContainer,z.r.startOffset);
        const fragment=section.cloneContents();
        // Cloning a range inside one inline element omits its outer formatting.
        let content=fragment, ancestor=element(section.commonAncestorContainer);
        while(ancestor && ancestor!==t && t.contains(ancestor)){
          const wrap=ancestor.cloneNode(false);wrap.append(content);content=wrap;ancestor=ancestor.parentElement;
        }
        const holder=doc.createDocumentFragment();holder.append(content);
        items.push({kind:b.dataset.kind,html:inline(holder),plain:holder.textContent});
      }else if(b.attachment){items.push({...b.attachment,node:b});
      }else if(pictures.has(b)){
        items.push({...pictures.get(b),alt:b.querySelector('.alt').value,caption:b.querySelector('.caption').value,url:b.querySelector('.url').value,newtab:b.querySelector('.newtab').checked,node:b});
      }else items.push({kind:b.dataset.kind,value:b.querySelector('input,textarea')?.value||'',node:b});
    }
    // Only complete pairs belong in copied or dragged content.
    const opens=[],paired=new Set();
    for(const item of items){
      if(item.kind==='boxStart')opens.push(item);
      if(item.kind==='boxEnd' && opens.length){paired.add(opens.pop());paired.add(item);}
    }
    return {items:items.filter(x=>!['boxStart','boxEnd'].includes(x.kind)||paired.has(x)),left:!!a.t,right:!!z.t,article:article()};
  }
  // A comment between blocks stays bound to the insertion point while siblings move.
  function split(pos){
    const mark=doc.createComment('boundary');
    if(!pos.t){blocks.insertBefore(mark,pos.before);return mark;}
    const t=pos.t,b=t.parentElement,r=pos.r.cloneRange();r.setEnd(t,t.childNodes.length);
    const tail=r.extractContents(),right=textBlock('',b.dataset.kind,b);text(right).append(tail);
    right.before(mark);return mark;
  }
  function render(item,moving){
    if(item.html!==undefined)return textBlock(item.html,item.kind);
    if(moving && item.node)return item.node;
    if(item.kind==='attachment'){const {node,...p}=item;return attachmentBlock(p,null);}
    if(item.kind==='photo')return imageBlock({...Object.fromEntries(Object.entries(item).filter(([k])=>k!=='node'))},null);
    return marker(item.kind,null,item.value);
  }
  function join(left,right){
    const t=text(left);while(text(right).firstChild)t.append(text(right).firstChild);right.remove();
  }
  function splice(r,payload={items:[]},moving=false,notify=true){
    const a=edge(r,false),z=edge(r,true);
    const collapsed=r.collapsed;
    const end=split(z),start=collapsed?end:split(a);
    if(start!==end){
      while(start.nextSibling && start.nextSibling!==end){
        const b=start.nextSibling;if(!moving)removed(b);b.remove();
      }
      end.remove();
    }
    const prev=start.previousSibling,next=start.nextSibling;
    const nodes=payload.items.map(item=>render(item,moving));
    for(const b of nodes)start.before(b);
    let first=nodes[0],last=nodes.at(-1);
    const cursor=doc.createComment('caret');
    if(last && text(last))text(last).append(cursor);
    else if(z.t && text(next))text(next).prepend(cursor);
    else start.before(cursor);
    if(a.t && payload.left && text(first)){join(prev,first);if(first===last)last=prev;}
    if(z.t && payload.right && text(last))join(last,next);
    if(!nodes.length && a.t && z.t){join(prev,next);}
    start.remove();
    if(!blocks.querySelector('.block'))textBlock();
    const endRange=doc.createRange();endRange.setStartBefore(cursor);endRange.collapse(true);cursor.remove();
    if(!element(endRange.startContainer)?.closest('.text') && !nodes.length && blocks.children.length===1 && text(blocks.firstElementChild))caret(text(blocks.firstElementChild));
    else show(endRange);
    if(notify)changed();
  }
  function plain(p){
    return p.items.map(x=>x.file?(x.caption||x.file.name):x.html!==undefined?x.plain:x.value||'').join('\n');
  }
  function portable(p){
    return {...p,items:p.items.map(item=>{
      if(item.kind==='photo')return {kind:'photo',file:item.file,alt:item.alt,caption:item.caption,url:item.url,newtab:item.newtab,edited:item.edited};
      const {node,...data}=item;
      return data;
    })};
  }
  function copy(e){
    if(field(e))return;const r=current();if(!r||r.collapsed)return;
    const p=sample(r),id=crypto.randomUUID();clipboard={id,p};
    e.preventDefault();e.clipboardData.setData('text/plain',plain(p));e.clipboardData.setData(clipType,id);
    const payload=portable(p);
    chrome.runtime.sendMessage({type:'writer-copy',id,payload}).then(reply=>{
      if(!reply || reply.error)throw Error(reply?.error||'コピーできませんでした。');
    }).catch(err=>msg('別タブへのコピーに失敗しました。'+err.message));
    if(e.type==='cut')splice(r);
  }
  function lines(str){return {items:str.replace(/\r\n?/g,'\n').split('\n').map(s=>({kind:'text',html:s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')})),left:true,right:true};}
  const filesPayload=files=>({items:Array.from(files).filter(f=>f.type.startsWith('image/')).map(file=>({kind:'photo',file,key:crypto.randomUUID()}))});
  // HG3トレイ（別の拡張機能）は目印だけを渡すので、写真の本体はトレイに問い合わせて受け取る。
  const trayType='application/x-photobridge-v2',trayPrefix='photobridge-v2:';
  const fromTray=e=>!drag && e.dataTransfer.types.includes(trayType);
  function trayMarker(d){
    const plain=d.getData('text/plain');
    const raw=d.getData(trayType)||(plain.startsWith(trayPrefix)?plain.slice(trayPrefix.length):'');
    if(!raw)return null;
    try{return JSON.parse(raw)||{};}catch{return {};}
  }
  async function trayFiles({ids,token,from}){
    if(!from || !Array.isArray(ids))throw Error('HG3トレイを新しい版に更新してください。');
    async function ask(type,data){
      let reply;
      try{reply=await chrome.runtime.sendMessage(from,{type,mode:'drag',token,...data});}
      catch{throw Error('HG3トレイに接続できません。HG3トレイを再読み込みしてください。');}
      if(!reply?.ok)throw Error(reply?.error||'HG3トレイから応答がありません。');
      return reply.data;
    }
    const files=[];
    for(const id of ids){
      const info=await ask('getTransferMeta',{id}),parts=[],step=4*1024*1024;
      for(let offset=0;offset<info.size;offset+=step){
        const {dataUrl}=await ask('getTransferChunk',{id,offset,length:Math.min(step,info.size-offset)});
        parts.push(Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',')+1)),c=>c.charCodeAt(0)));
      }
      files.push(new File(parts,info.name,{type:info.mime}));
    }
    return files;
  }
  async function dropTray(dest,info){
    // dest は本文の編集に追従する。待つ間に本文が作り直されたときは、隣の段落が外れるので分かる。
    const target=article(),near=boundary(dest).before||blocks.lastElementChild;
    try{
      msg('HG3トレイから写真を受け取っています…');
      const p=filesPayload(await trayFiles(info));
      if(article()!==target || (near && !blocks.contains(near)) || !blocks.contains(dest.startContainer))throw Error('原稿が変わりました。もう一度ドラッグしてください。');
      if(!p.items.length)throw Error('写真がありません。');
      splice(dest,p);msg('HG3トレイから写真を'+p.items.length+'枚入れました。');
    }catch(err){msg('HG3トレイの写真を入れられません。'+err.message);}
  }
  blocks.oncopy=blocks.oncut=copy;
  blocks.addEventListener('click',e=>{
    if(e.target.matches('figure img')){
      const r=doc.createRange();r.selectNode(e.target.closest('.block'));show(r);
    }
  });
  blocks.onpaste=async e=>{
    if(field(e))return;const r=current();if(!r)return;e.preventDefault();
    const d=e.clipboardData;
    if(clipboard && d.getData(clipType)===clipboard.id && clipboard.p.article===article())splice(r,clipboard.p);
    else if(d.getData(clipType)){
      const target=article(),id=d.getData(clipType);
      try{
        const reply=await chrome.runtime.sendMessage({type:'writer-paste',id});
        if(!reply?.value)throw Error(reply?.error||'コピー元でもう一度コピーしてください。');
        const payload=reply.value;
        const now=current();
        if(article()!==target || !now || now.compareBoundaryPoints(Range.START_TO_START,r)!==0 ||
          now.compareBoundaryPoints(Range.END_TO_END,r)!==0)throw Error('貼り付け位置を選び直してください。');
        for(const item of payload.items)if(item.kind==='photo'){
          if(!(item.file instanceof Blob))throw Error('写真データを読み込めません。');
          item.key=crypto.randomUUID();
        }
        splice(r,payload);
      }catch(err){msg('貼り付けできません。'+err.message);}
    }
    else if(d.files.length){const p=filesPayload(d.files);if(p.items.length)splice(r,p);}
    else if(d.types.includes('text/plain'))splice(r,lines(d.getData('text/plain')));
  };
  function beside(b,after){
    const r=doc.createRange();if(after)r.setStartAfter(b);else r.setStartBefore(b);r.collapse(true);return r;
  }
  function wholeParagraphs(r){
    const nodes=[];
    for(const b of blocks.children){
      if(!r.intersectsNode(b))continue;
      const t=text(b);if(!t)return null;
      const outside=(prefix,node,offset)=>{
        const rest=doc.createRange();rest.selectNodeContents(t);
        if(prefix)rest.setEnd(node,offset);else rest.setStart(node,offset);
        const f=rest.cloneContents();return !!(f.textContent || f.querySelector('br'));
      };
      if(t.contains(r.endContainer) && !outside(true,r.endContainer,r.endOffset) && nodes.length)break;
      if(t.contains(r.startContainer) && outside(true,r.startContainer,r.startOffset))return null;
      if(t.contains(r.endContainer) && outside(false,r.endContainer,r.endOffset))return null;
      nodes.push(b);
    }
    return nodes.length?nodes:null;
  }
  const bar=doc.createElement('div');bar.hidden=true;bar.setAttribute('aria-hidden','true');
  bar.style.cssText='position:fixed;pointer-events:none;z-index:20;width:3px;background:#11684f;border-radius:2px';ui.append(bar);
  function dropPoint(e,whole){
    const b=e.target.closest?.('.block');
    if(!b){
      const next=Array.from(blocks.children).find(el=>el.getBoundingClientRect().top>e.clientY);
      if(!blocks.lastElementChild)return point(blocks,0);
      return beside(next||blocks.lastElementChild,!next);
    }
    const rect=b.getBoundingClientRect(),after=e.clientY>=rect.top+rect.height/2;
    if(!whole && text(b)){
      const t=text(b),pos=doc.caretPositionFromPoint?.(e.clientX,e.clientY,{shadowRoots:[ui]});
      if(pos && t.contains(pos.offsetNode))return point(pos.offsetNode,pos.offset);
      return point(t,after?t.childNodes.length:0);
    }
    return beside(b,after);
  }
  function clear(){highlight?.classList.remove('drop-before','drop-after');highlight=null;bar.hidden=true;}
  function indicate(dest){
    const pos=boundary(dest);
    if(!pos.t){
      highlight=pos.before||blocks.lastElementChild;
      highlight?.classList.add(pos.before?'drop-before':'drop-after');return;
    }
    let rect=dest.getBoundingClientRect(),x=rect.left;
    if(!rect.height){
      const child=dest.startContainer.childNodes[dest.startOffset]||dest.startContainer.childNodes[dest.startOffset-1];
      const probe=doc.createRange();
      if(child){probe.selectNodeContents(child);const boxes=Array.from(probe.getClientRects());const first=child===dest.startContainer.childNodes[dest.startOffset];rect=(first?boxes[0]:boxes.at(-1))||rect;x=first?rect.left:rect.right;}
      if(!rect.height){rect=pos.t.getBoundingClientRect();x=rect.left;}
    }
    const clip=ui.querySelector('#scroll').getBoundingClientRect();
    const top=Math.max(rect.top,clip.top),bottom=Math.min(rect.bottom,clip.bottom);
    if(bottom>top){Object.assign(bar.style,{left:x+'px',top:top+'px',height:(bottom-top)+'px'});bar.hidden=false;}
  }
  const scroll=ui.querySelector('#scroll');
  let frame=0,speed=0,previousTime=0,pointer=null;
  function stopScroll(){
    cancelAnimationFrame(frame);frame=0;previousTime=0;speed=0;pointer=null;
  }
  function scrollFrame(now){
    frame=0;
    const elapsed=previousTime?Math.min(now-previousTime,40):16;
    previousTime=now;
    const top=scroll.scrollTop;
    scroll.scrollTop+=Math.sign(speed)*Math.max(1,Math.round(Math.abs(speed)*elapsed/1000));
    if(scroll.scrollTop===top){stopScroll();return;}
    frame=requestAnimationFrame(scrollFrame);
  }
  scroll.addEventListener('dragover',e=>{
    if(!drag && !e.dataTransfer.types.some(type=>type==='Files'||type===trayType||type==='application/x-ascii-writer-pocket')){stopScroll();return;}
    const rect=scroll.getBoundingClientRect(),edge=Math.min(72,rect.height/4);
    const y=e.clientY-rect.top;
    if(!edge || y<0 || y>rect.height){stopScroll();return;}
    const amount=y<edge?y/edge-1:y>rect.height-edge?1-(rect.height-y)/edge:0;
    if(!amount){stopScroll();return;}
    speed=amount*750;pointer={clientX:e.clientX,clientY:e.clientY};
    if(!frame)frame=requestAnimationFrame(scrollFrame);
  },true);
  scroll.addEventListener('scroll',()=>{
    clear();
    if(pointer && drag){
      const target=ui.elementFromPoint(pointer.clientX,pointer.clientY);
      if(target && scroll.contains(target))markMove({...pointer,target});
    }
  });
  scroll.addEventListener('dragleave',e=>{if(!scroll.contains(e.relatedTarget))stopScroll();});
  ui.addEventListener('drop',stopScroll,true);
  ui.addEventListener('dragend',stopScroll,true);
  window.addEventListener('blur',stopScroll,listener);
  listener.signal.addEventListener('abort',stopScroll,{once:true});
  function markMove(e){
    const dest=dropPoint(e,!!(drag?.b || drag?.paragraphs || !drag));
    if(!drag?.r || drag.r.comparePoint(dest.startContainer,dest.startOffset)!==0)indicate(dest);
  }
  // The manuscript's margins are part of the drag surface as well.
  scroll.addEventListener('dragover',e=>{
    if((!drag && !fromTray(e)) || blocks.contains(e.target) || field(e))return;
    e.preventDefault();e.dataTransfer.dropEffect=drag?'move':'copy';clear();markMove(e);
  });
  scroll.addEventListener('drop',e=>{
    if((drag || fromTray(e)) && !blocks.contains(e.target) && !field(e))blocks.ondrop(e);
  });
  blocks.ondragstart=e=>{
    if(field(e))return;
    const img=e.target.closest?.('figure img'),b=img?.closest('.block'),r=current();
    if(!b && (!r || r.collapsed))return;
    drag=b?{b}:{r,p:sample(r),paragraphs:wholeParagraphs(r)};e.dataTransfer.clearData();e.dataTransfer.setData(dragType,'move');e.dataTransfer.effectAllowed='copyMove';
  };
  blocks.ondragover=e=>{
    clear();if(!drag && !fromTray(e) && !e.dataTransfer.types.includes('Files'))return;
    e.preventDefault();e.dataTransfer.dropEffect=drag?'move':'copy';markMove(e);
  };
  blocks.ondragend=()=>{drag=null;clear();};
  blocks.ondragleave=e=>{if(!blocks.contains(e.relatedTarget))clear();};
  blocks.ondrop=e=>{
    const moving=drag;drag=null;clear();
    // トレイの写真には縮小画像のファイルが付くことがあるので、目印を先に見る。
    const tray=moving?null:trayMarker(e.dataTransfer);
    if(tray){e.preventDefault();e.stopPropagation();dropTray(dropPoint(e,true),tray);return;}
    // An image dragged within Chrome may also offer a file. Internal moves take precedence.
    if(!moving && !e.dataTransfer.files.length){
      if(field(e))return;e.preventDefault();
      const str=e.dataTransfer.getData('text/plain');if(str)splice(dropPoint(e,false),lines(str));clear();return;
    }
    e.preventDefault();e.stopPropagation();const dest=dropPoint(e,!!(moving?.b || moving?.paragraphs || !moving));clear();
    if(moving?.paragraphs){
      const before=boundary(dest).before,nodes=moving.paragraphs;
      if(nodes.includes(before)||nodes.at(-1).nextSibling===before)return;
      for(const node of nodes)blocks.insertBefore(node,before);
      if(text(nodes[0]))caret(text(nodes[0]));else remember(nodes[0],null);
      changed();return;
    }
    if(moving?.b){
      const pos=boundary(dest);if(pos.before!==moving.b)blocks.insertBefore(moving.b,pos.before);
      remember(moving.b,null);changed();return;
    }
    if(moving){
      if(moving.r.comparePoint(dest.startContainer,dest.startOffset)===0)return;
      const pin=doc.createComment('drop');dest.insertNode(pin);
      splice(moving.r,{items:[]},true,false);const target=beside(pin,false);pin.remove();splice(target,moving.p,true);return;
    }
    const p=filesPayload(e.dataTransfer.files);if(p.items.length)splice(dest,p);
  };
  blocks.onbeforeinput=e=>{
    if(field(e))return;const r=current();if(!r)return;
    const type=e.inputType;
    if(type==='insertParagraph'){
      e.preventDefault();
      const first=blocks.firstElementChild,t=text(first);
      if(r.collapsed && ['heading','subheading'].includes(first?.dataset.kind) && t?.contains(r.startContainer)){
        const before=r.cloneRange();before.setStart(t,0);
        const fragment=before.cloneContents();
        if(!fragment.textContent && !fragment.querySelector('br')){
          const paragraph=textBlock();first.before(paragraph);caret(t);changed();return;
        }
      }
      splice(r,lines('\n'));return;
    }
    if(!r.collapsed){
      if(type.startsWith('delete')){e.preventDefault();splice(r);}
      else if(type==='insertText'){e.preventDefault();splice(r,lines(e.data||''));}
      else if(type==='insertCompositionText' && !text(element(r.startContainer)?.closest('.block'))?.contains(r.endContainer))splice(r);
      return;
    }
    const pos=edge(r,false);
    if(!pos.t && (type==='insertText'||type==='insertCompositionText')){
      const b=textBlock();blocks.insertBefore(b,pos.before);caret(text(b));if(type==='insertText'){e.preventDefault();splice(current(),lines(e.data||''));}return;
    }
    if(!['deleteContentBackward','deleteContentForward'].includes(type) || !pos.t)return;
    const back=type==='deleteContentBackward',part=doc.createRange();part.selectNodeContents(pos.t);
    if(back)part.setEnd(r.startContainer,r.startOffset);else part.setStart(r.startContainer,r.startOffset);
    if(part.cloneContents().textContent || part.cloneContents().querySelector('br'))return;
    const b=pos.t.parentElement,other=back?b.previousElementSibling:b.nextElementSibling;e.preventDefault();
    if(!other)return;
    if(text(other)){
      const t=text(other);if(back)r.setStart(t,t.childNodes.length);else r.setEnd(t,0);splice(r);
    }else{removed(other);other.remove();changed();}
  };
  function copyPocket(payload){
    const id=crypto.randomUUID();
    function write(e){
      e.preventDefault();e.stopImmediatePropagation();
      e.clipboardData.setData('text/plain',plain(payload));
      e.clipboardData.setData(clipType,id);
    }
    const focus=ui.activeElement;
    const field=doc.createElement('textarea');
    field.style.cssText='position:fixed;left:-10000px;top:0';
    field.value=plain(payload)||' ';
    ui.append(field);field.select();
    document.addEventListener('copy',write,true);
    try{if(!document.execCommand('copy'))throw Error('コピーできませんでした。');}
    finally{document.removeEventListener('copy',write,true);field.remove();focus?.focus({preventScroll:true});}
    return chrome.runtime.sendMessage({type:'writer-copy',id,payload}).then(reply=>{
      if(!reply || reply.error)throw Error(reply?.error||'コピーできませんでした。');
    });
  }
  function blockRange(block){const r=doc.createRange();r.selectNode(block);return r;}
  function insertPocketAt(r,payload){
    const items=payload.items.map(item=>item.kind==='photo'?{...item,key:crypto.randomUUID()}:item);
    const inText=!!boundary(r).t;
    splice(r,{...payload,items,left:payload.left||(inText&&items[0]?.kind==='text'),
      right:payload.right||(inText&&items.at(-1)?.kind==='text')});
  }
  return {show,dragPayload:()=>drag?.b?portable(sample(blockRange(drag.b))):drag?.p?portable(drag.p):null,pocketDropPoint:e=>dropPoint(e,!e.target.closest?.('.text')),showPocketDrop:r=>{clear();indicate(r);},clearPocketDrop:clear,insertPocketAt,current,portableSelection:r=>portable(sample(r)),plain,lines,copyPocket,
    cutSelection:r=>splice(r),caret,replaceText:(r,value)=>splice(r,lines(value))};
};
