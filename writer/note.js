// Runs only in the isolated world of the chosen note editing tab.
(()=>{
  if(globalThis.writerNoteReady)return;
  globalThis.writerNoteReady=true;
  let running=false;
  let notice;
  function status(message){
    if(!notice?.isConnected){
      notice=document.createElement('aside');
      notice.style.cssText='position:fixed;bottom:14px;right:14px;max-width:32em;z-index:2147483647;padding:12px 16px;background:#203a31;color:white;border-radius:8px;font:14px/1.5 system-ui';
      notice.setAttribute('role','status');document.body.append(notice);
    }
    const close=document.createElement('button');close.textContent='閉じる';close.style.marginLeft='1em';close.onclick=()=>notice.remove();
    notice.replaceChildren(document.createTextNode(message),close);
  }
  function select(el,end=false){
    el.closest('[contenteditable=true]')?.focus();
    const r=document.createRange();r.selectNodeContents(el);
    if(end)r.collapse(true);
    const s=getSelection();s.removeAllRanges();s.addRange(r);
  }
  function paste(body,transfer){
    body.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:transfer}));
  }
  async function until(check,ms){
    const start=Date.now();
    do{if(check())return true;await new Promise(resolve=>setTimeout(resolve,150));}while(Date.now()-start<ms);
    return false;
  }
  function editor(){
    const candidates=[...document.querySelectorAll('.ProseMirror[contenteditable=true]')].filter(el=>el.getClientRects().length);
    const title=document.querySelector('textarea[placeholder*="タイトル"],input[placeholder*="タイトル"],[contenteditable=true][data-placeholder*="タイトル"]');
    const bodies=candidates.filter(el=>el!==title&&!el.querySelector('[data-placeholder*="タイトル"]'));
    if(bodies.length!==1 || !title)throw Error('noteの記事タイトル欄と本文欄を特定できませんでした。');
    return {body:bodies[0],title};
  }
  function postId(value){
    const match=/^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/(?:[a-z0-9_]+|i\/web)\/status\/(\d+)\/?(?:[?#][^\s]*)?$/i.exec(value.trim());
    if(match)return match[1];
    try{const {id}=asciiWriterFormat.video(value);if(id)return 'youtube:'+id;}catch{}

  }
  function embedKey(value){
    if(!value)return;
    const known=postId(value);if(known)return known;
    try{return 'url:'+asciiWriterFormat.embedURL(value);}catch{}
  }
  // Track uploaded photographs through note's replacement of the figure DOM.
  const photoAssets=new Set();
  function photoAsset(img){
    try{
      const url=new URL(img.currentSrc||img.src);
      if(url.hostname==='assets.st-note.com' && url.pathname.startsWith('/img/'))return url.origin+url.pathname;
    }catch{}
    return '';
  }
  function photoSignature(el){
    const figure=el.matches('figure')?el:el.querySelector('figure');
    const img=(figure||el).querySelector('img');
    if(!img)return '';
    if(el.matches('[embedded-service], [data-tweet-id]')||el.querySelector('[embedded-service],[data-tweet-id],iframe,video,audio'))return '';
    const key=photoAsset(img);
    if(key && photoAssets.has(key))return 'photo:'+key;
    return figure?.matches('figure.image')?'photo:'+(figure.id||el.id):'';
  }
  function embeddedPost(el){
    if(el.matches('figure.image'))return;
    const attr='[data-tweet-id],[data-src],[data-url],iframe,figure,[contenteditable=false]';
    if(!el.matches(attr)&&!el.querySelector(attr))return;
    const source=el.getAttribute('data-src')||el.querySelector('[embedded-service][data-src]')?.getAttribute('data-src');
    if(source&&embedKey(source))return embedKey(source);
    for(const node of [el,...el.querySelectorAll('[data-tweet-id],[data-src],[data-url],[src],a[href]')]){
      const id=node.getAttribute('data-tweet-id');
      if(id&&/^\d+$/.test(id))return id;
      for(const key of ['data-src','data-url','src','href']){
        const id=embedKey(node.getAttribute(key)||'');
        if(id)return id;
      }
    }
  }
  function groups(parts){
    const result=[];
    let box=document.createElement('div');
    let automaticList=null;
    for(const part of parts){
      // Preserve inline formatting in old-style paragraphs whose marker is plain text.
      if(part.kind==='text'){
        const item=document.createElement('p');item.innerHTML=part.html||'';
        const first=item.firstChild;
        const match=first?.nodeType===3 && /^(・(?!・)\s*|[-*]\s+|(\d{1,3})[.)]\s+)/.exec(first.data);
        if(match && item.textContent.slice(match[0].length).trim()){
          const tag=match[2]?'ol':'ul',ordinal=Number(match[2]||1);
          if(!automaticList||automaticList.localName!==tag||
            (tag==='ol'&&ordinal!==automaticList.start+automaticList.children.length)){
            automaticList=document.createElement(tag);
            if(tag==='ol')automaticList.start=ordinal;
            box.append(automaticList);
          }
          first.deleteData(0,match[0].length);
          const li=document.createElement('li');li.append(item);automaticList.append(li);continue;
        }
      }
      automaticList=null;
      let tag;
      switch(part.kind){
        case 'attachment':
          if(!(part.file instanceof File)||!part.file.size||!['audio','pdf'].includes(part.media))throw Error('添付の実ファイルを読み込めません。');
          if(part.media==='audio'&&(!part.audioTitle?.trim()||!part.author?.trim()))throw Error('音声のタイトル・作者を指定してください。');
          result.push({box,attachment:part});box=document.createElement('div');continue;
        case 'photo':
          if(!(part.file instanceof File)||!part.file.size)throw Error('写真ファイルを読み込めません。');
          result.push({box,photo:part});box=document.createElement('div');continue;
        case 'subheading':tag='h3';break;
        case 'heading':tag='h2';break;
        case 'text':case 'blank':tag='p';break;
        case 'rule':case 'page':tag='hr';break;
        case 'boxStart':if(!part.label)continue;tag='h3';break;
        case 'legacy':{
          const s=part.source||'';
          if(asciiWriterFormat.pendingPhotos(s).length)throw Error('本文に未挿入の写真があります。「写真を選ぶ」で追加してから送ってください。');
          const literal=asciiWriterFormat.readBlock(s);
          if(literal){
            const template=document.createElement('template');
            template.innerHTML=asciiWriterFormat.blockHTML(literal);
            box.append(template.content);continue;
          }
          if(/^\{(?:m|embed)\}[^\n]*$/.test(s)){
            const raw=s.slice(s.indexOf('}')+1);
            const url=asciiWriterFormat.video(raw).url||asciiWriterFormat.embedURL(raw);
            result.push({box,post:{url,id:embedKey(url)}});box=document.createElement('div');continue;
          }
          if(s.startsWith('{quote+}\n')){
            const {rows,credit}=asciiWriterFormat.quotation(s);
            asciiWriterFormat.appendQuotation(box,rows,credit);continue;
          }
          if(/^\{h[23]\}[^\n]*$/.test(s)){
            const h=document.createElement(s.slice(1,3));h.textContent=s.slice(4);box.append(h);continue;
          }
          if(s.startsWith('{pdf}')){const p=document.createElement('p');p.textContent='［PDF添付位置：'+s.slice(5)+'］';box.append(p);continue;}
        }if(part.source?.trim())throw Error('「原稿の記号」を本文に展開してから送ってください。');continue;
        default:continue;
      }
      const block=document.createElement(tag);
      if(part.kind==='boxStart')block.textContent=part.label;
      else if(part.html)block.innerHTML=part.html;
      const url=block.textContent.trim();
      const id=part.kind==='text'&&postId(url);
      if(id&&[...block.querySelectorAll('a')].every(a=>postId(a.href)===id)){
        result.push({box,post:{url,id}});
        box=document.createElement('div');
      }else box.append(block);
    }
    if(box.childElementCount)result.push({box});
    return result;
  }
  const clean=s=>s.replace(/[\s\u200b]/g,'');
  function signature(el){
    // note can wrap the quotation and its separate source field in a figure.
    const quote=el.matches('blockquote')?el:el.querySelector('blockquote');
    if(quote || el.matches('figure.quote,[data-type="blockquote"],[data-type="quote"]')){
      const content=(quote||el).cloneNode(true);
      for(const ui of content.querySelectorAll('figcaption,cite,input,textarea,button,[aria-hidden=true]'))ui.remove();
      return 'BLOCKQUOTE:'+clean(content.textContent);
    }
    for(const kind of ['pdf','audio'])if(mediaNode(el,kind))return kind+':'+(mediaResource(el,kind)||el.id);
    const photo=photoSignature(el);
    if(photo)return photo;
    const pre=el.tagName==='PRE'?el:el.querySelector(':scope > pre');
    if(pre)return 'code:'+pre.textContent;
    if(el.matches('ul,ol')){
      const items=Array.from(el.children,li=>{
        const nodes=Array.from(li.childNodes,n=>n.matches?.('ul,ol')?signature(n):n.textContent).join('');
        return clean(nodes);
      });
      return el.tagName+(el.tagName==='OL'?el.start:'')+':'+JSON.stringify(items);
    }
    const id=embeddedPost(el);
    if(id)return 'post:'+id;
    if(el.tagName==='HR')return 'rule';
    const text=clean(el.textContent);
    if(!text)return '';
    return (/^(?:H[1-6]|BLOCKQUOTE)$/.test(el.tagName)?el.tagName+':':'text:')+text;
  }
  const sequence=el=>Array.from(el.children,signature).filter(Boolean);
  async function caret(el){
    select(el);
    getSelection().collapseToEnd();
    document.dispatchEvent(new Event('selectionchange'));
    await new Promise(resolve=>setTimeout(resolve,60));
  }
  async function nextParagraph(body,figure){
    const id=figure.id;
    const anchor=()=>figure.parentElement===body?figure:
      (id?[...body.children].find(node=>node.id===id):null);
    function slot(){
      const last=body.lastElementChild;
      const current=anchor();
      if(!current||last===current||last?.tagName!=='P'||clean(last.textContent))return null;
      if(last.querySelector('img,figure,iframe,video,audio,[contenteditable=false]'))return null;
      return current.compareDocumentPosition(last)&Node.DOCUMENT_POSITION_FOLLOWING?last:null;
    }
    if(slot())return slot();
    if(!anchor()||body.lastElementChild!==anchor())throw Error('次の本文段落の位置を特定できません。');
    const caption=anchor().querySelector('figcaption');
    if(caption){
      await caret(caption);
      caption.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true,cancelable:true}));
      if(await until(slot,900))return slot();
    }
    // A handled Enter can leave the caret inside the caption. Insert outside
    // the current figure, then let the editor reconcile its paragraph.
    const current=anchor();
    if(current&&body.lastElementChild===current){
      const paragraph=document.createElement('p');paragraph.append(document.createElement('br'));
      current.after(paragraph);
      select(paragraph,true);
      body.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertParagraph'}));
      await new Promise(resolve=>setTimeout(resolve,150));
    }
    if(!await until(slot,2500))throw Error('写真・添付の直後に本文段落を確認できませんでした（末尾：'+(body.lastElementChild?.tagName||'なし')+'）。');
    return slot();
  }
  const visible=el=>el?.isConnected && el.getClientRects().length && getComputedStyle(el).visibility==='visible' && !el.closest('[data-active=false],[hidden],[aria-hidden=true]');
  function oneVisible(selector,root=document){
    const found=[...root.querySelectorAll(selector)].filter(visible);
    return found.length===1?found[0]:null;
  }
  async function setPhotoField(figure,photo,property){
    const alt=property==='alt',value=photo[property]?.trim();
    if(!value)return;
    const label=alt?'代替テキスト':'リンク',id=figure.id;
    const current=()=>document.getElementById(id);
    const verified=()=>{
      const f=current(),img=f?.querySelector('img');
      if(alt)return img?.getAttribute('alt')===value;
      const link=img?.closest('a[href]')?.href||f?.getAttribute('data-href')||f?.getAttribute('href')||img?.getAttribute('data-href');
      return link && new URL(link,location.href).href===new URL(value).href;
    };
    if(verified())return;
    const fail=()=>Error('写真「'+photo.file.name+'」の'+label+'を確認できませんでした。');
    const img=current()?.querySelector('img');if(!img)throw fail();
    img.click();
    const btn=()=>oneVisible('button[aria-label="'+label+'"]');
    if(!await until(btn,1800))throw fail();
    const fields='input:not([type]),input[type=text],input[type=url],textarea,[contenteditable=true][role=textbox]';
    const before=new Set([...document.querySelectorAll(fields)].filter(visible));
    btn().click();
    const field=()=>{
      const newFields=[...document.querySelectorAll(fields)].filter(e=>visible(e)&&!before.has(e));
      return newFields.length===1?newFields[0]:null;
    };
    if(!await until(field,2000))throw fail();
    const el=field();el.focus();
    if(el.isContentEditable){select(el);document.execCommand('insertText',false,value);}
    else{
      const proto=el instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto,'value').set.call(el,value);
      el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));
    }
    let scope=el.parentElement,apply;
    for(let depth=0;scope&&depth<6&&!apply&&scope!==document.body;depth++,scope=scope.parentElement){
      apply=[...scope.querySelectorAll('button')].filter(visible).find(b=>/^(適用|保存|設定|追加|決定|完了|OK)$/.test((b.textContent||b.ariaLabel||'').trim()));
    }
    if(apply)apply.click();
    else el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',bubbles:true,cancelable:true}));
    if(await until(verified,1800))return;
    // Some editor builds keep the link only in the image settings.
    if(visible(el))throw fail();
    current()?.querySelector('img')?.click();
    if(!await until(btn,1500))throw fail();
    const existing=new Set([...document.querySelectorAll(fields)].filter(visible));
    btn().click();
    let reopened;
    if(!await until(()=>{
      const candidates=[...document.querySelectorAll(fields)].filter(e=>visible(e)&&!existing.has(e));
      if(candidates.length!==1)return false;
      reopened=candidates[0];return (reopened.value??reopened.textContent)===value;
    },1500))throw fail();
    reopened.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
    if(visible(reopened))current()?.querySelector('figcaption')?.click();
  }
  function coverZone(){
    const main=document.querySelector('main'),title=main?.querySelector('[placeholder*="タイトル"]');
    if(!title)return null;
    const zones=[...main.querySelectorAll('[data-dragging]')].filter(z=>!z.contains(title)&&(z.compareDocumentPosition(title)&Node.DOCUMENT_POSITION_FOLLOWING));
    return zones.length===1?zones[0]:null;
  }
  async function applyCover(file){
    const zone=coverZone();
    if(!zone)throw Error('noteの見出し画像欄を特定できませんでした。');
    const sources=()=>Array.from(coverZone()?.querySelectorAll('img,[style*="background-image"]')||[],el=>el.currentSrc||el.src||el.style.backgroundImage).filter(Boolean);
    const old=new Set(sources()),dialogs=new Set(document.querySelectorAll('[role=dialog],dialog'));
    const files=new DataTransfer();files.items.add(file);
    for(const type of ['dragenter','dragover','drop'])zone.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer:files}));
    let committed=false;
    const received=()=>{
      const crop=[...document.querySelectorAll('[role=dialog],dialog')].find(el=>visible(el)&&!dialogs.has(el));
      if(crop){
        const ok=[...crop.querySelectorAll('button')].filter(visible).find(b=>/^(保存|完了|決定|適用)$/.test(b.textContent.trim()));
        if(!committed&&ok&&!ok.disabled){committed=true;ok.click();}
        return false;
      }
      return sources().some(src=>!old.has(src)&&/https?:/.test(src));
    };
    if(!await until(received,30000))throw Error('見出し画像「'+file.name+'」の設定結果を確認できませんでした。');
  }
  async function applyToc(body){
    const heading=body.querySelector(':scope > h2,:scope > h3');
    const slot=heading?.previousElementSibling;
    if(slot?.tagName!=='P'||slot.textContent.trim())throw Error('最初の見出しの前に目次の挿入位置を確認できませんでした。');
    await caret(slot);
    const menu=()=>oneVisible('button[aria-label="メニューを開く"]');
    if(!await until(menu,1800))throw Error('目次の挿入メニューを確認できませんでした。');
    menu().click();
    const toc=()=>oneVisible('#toc-setting');
    if(!await until(toc,1800))throw Error('noteの目次コマンドを確認できませんでした。');
    toc().click();
    const inserted=()=>{
      let node=body.querySelector(':scope > h2,:scope > h3')?.previousElementSibling;
      while(node?.tagName==='P'&&!node.textContent.trim())node=node.previousElementSibling;
      const selector='[data-type*="toc" i],[class*="table-of-contents" i],[class*="tableOfContents" i],[class~="toc"],nav,a[href^="#"]';
      return node && (node.matches(selector)||node.querySelector(selector)||node.textContent.trim().startsWith('目次')&&node.textContent.includes(heading.textContent));
    };
    if(!await until(inserted,4000))throw Error('最初の見出しの前にnoteの目次を確認できませんでした。');
  }
  function mediaResource(node,kind){
    const attrs=kind==='pdf'?['data-file-url','data-src','href','src']:['data-audio-url','data-src','src'];
    const nodes=[node,...node.querySelectorAll(kind==='pdf'?'a[href],[data-file-url],[data-src]':'audio,source,iframe,[data-audio-url],[data-src]')];
    for(const el of nodes)for(const attr of attrs){
      const raw=el.getAttribute(attr);
      if(raw&&/^https?:\/\//i.test(raw))return raw;
    }
    return '';
  }
  function mediaNode(node,kind){
    const selector=kind==='pdf'?'[download],.file,[data-type="file"],[data-file-url],figure.file,a[href*="/file/"]':
      'audio,.audio,[data-type="audio"],[data-audio-url],iframe[src*="audio"],figure.sound';
    return node.matches(selector)||!!node.querySelector(selector);
  }
  function cacheKey(p){return 'attachment:'+JSON.stringify([location.pathname,p.digest||p.key,p.file.name,p.audioTitle||'',p.author||'']);}
  async function preservedAssets(body,plan){
    const attachments=plan.map(g=>g.attachment).filter(Boolean),saved=new Map();
    if(!attachments.length)return saved;
    const records=await chrome.storage.local.get(attachments.map(cacheKey));
    for(const p of attachments){
      const record=records[cacheKey(p)];if(!record)continue;
      const node=[...body.children].find(n=>mediaNode(n,p.media)&&
        (record.src?mediaResource(n,p.media)===record.src:n.id&&n.id===record.id));
      if(!node)continue;
      // Ask the editor for its clipboard representation, retaining note's asset attributes.
      const selection=getSelection(),r=document.createRange();r.selectNode(node);selection.removeAllRanges();selection.addRange(r);
      const data=new DataTransfer();body.dispatchEvent(new ClipboardEvent('copy',{bubbles:true,cancelable:true,clipboardData:data}));
      saved.set(cacheKey(p),{html:data.getData('text/html')||node.outerHTML,...record});
    }
    return saved;
  }
  async function audioUpload(body,p,files){
    const menu=()=>oneVisible('button[aria-label="メニューを開く"]');
    if(!await until(menu,2000))throw Error('音声の挿入メニューが見つかりません。');
    menu().click();
    const choice=()=>[...document.querySelectorAll('button')].find(b=>visible(b)&&b.textContent.trim()==='音声');
    if(!await until(choice,2000))throw Error('noteの音声コマンドが見つかりません。');
    const previous=new Set(document.querySelectorAll('input[type=file]'));choice().click();
    const panel=()=>oneVisible('[role=dialog],dialog[open]')||[...document.querySelectorAll('h1,h2,h3')].find(el=>visible(el)&&el.textContent.trim()==='音声の投稿')?.parentElement?.parentElement;
    let input;
    if(!await until(()=>{
      const candidates=[...(panel()||document).querySelectorAll('input[type=file]')].filter(el=>!el.accept.includes('image')&&(panel()||!previous.has(el)));
      return candidates.length===1&&(input=candidates[0]);
    },3500))throw Error('音声ファイルのアップロード欄を特定できません。');
    input.files=files.files;input.dispatchEvent(new Event('change',{bubbles:true}));
    function field(label){
      const root=panel();if(!root)return;
      return [...root.querySelectorAll('input:not([type=file]),textarea')].find(el=>visible(el)&&
        [el.placeholder,el.ariaLabel,...[...(el.labels||[])].map(l=>l.textContent),el.parentElement?.previousElementSibling?.textContent,el.previousElementSibling?.textContent].some(t=>t?.trim().startsWith(label)));
    }
    if(!await until(()=>field('タイトル')&&field('作者'),180000))throw Error('音声のタイトル・作者欄を確認できませんでした。');
    for(const [label,value] of [['タイトル',p.audioTitle],['作者',p.author]]){
      const el=field(label),proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto,'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));
    }
    const save=()=>[...(panel()?.querySelectorAll('button')||[])].find(b=>visible(b)&&!b.disabled&&/^(保存|挿入)$/.test(b.textContent.trim()));
    if(!await until(save,180000))throw Error('音声の保存ボタンを確認できませんでした。');
    save().click();
  }
  async function insertAttachment(body,p,cached){
    const old=new Set([...body.children]);let target=body.lastElementChild;
    if(!target||target.tagName!=='P'||target.textContent.trim()){
      if(!target)throw Error('添付の挿入位置がありません。');
      await caret(target);document.execCommand('insertParagraph');target=body.lastElementChild;
    }
    if(target?.tagName!=='P'||target.textContent.trim())throw Error('添付用の空段落を作成できませんでした。');
    target.scrollIntoView({block:'center'});await caret(target);
    const data=new DataTransfer();
    if(cached){data.setData('text/html',cached.html);paste(body,data);}
    else{
      data.items.add(p.file);
      if(p.media==='audio')await audioUpload(body,p,data);
      else body.dispatchEvent(new DragEvent('drop',{dataTransfer:data,bubbles:true,cancelable:true,clientX:target.getBoundingClientRect().left+2,clientY:target.getBoundingClientRect().top+2}));
    }
    let inserted;
    if(!await until(()=>{
      const matches=[...body.children].filter(n=>!old.has(n)&&mediaNode(n,p.media));
      if(matches.length!==1)return false;
      const n=matches[0],src=mediaResource(n,p.media);
      if(cached && !(cached.src?src===cached.src:n.id===cached.id))return false;
      if(!cached && (n.querySelector('progress,[aria-busy=true]')||!(src||n.id&&n.textContent.includes(p.media==='pdf'?p.file.name:p.audioTitle))))return false;
      inserted=n;return true;
    },cached?3500:180000))throw Error((cached?'既存添付の再利用':'添付の登録')+'を確認できません：'+p.file.name);
    await chrome.storage.local.set({[cacheKey(p)]:{id:inserted.id,src:mediaResource(inserted,p.media)}});
    return inserted;
  }
  async function fingerprint(value){
    const bytes=new TextEncoder().encode(JSON.stringify(value));
    const hash=await crypto.subtle.digest('SHA-256',bytes);
    return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
  }
  async function textRevision(req,body){
    const hashes=await Promise.all(req.parts.map(({file,...part})=>fingerprint([part,file?.name,file?.size,file?.lastModified])));
    const options=await fingerprint([req.noteToc,req.cover?.name,req.cover?.size,req.cover?.lastModified]);
    const key='attachment-revision:'+location.pathname;
    const plain=p=>p.kind==='text'&&p.html&&!/[<&]|^(?:・|[-*]\s|\d+[.)]\s|https?:)/.test(p.html);
    const paragraphs=()=>[...body.children].filter(el=>el.tagName==='P'&&el.childNodes.length===1&&el.firstChild.nodeType===3);
    async function remember(){
      const nodes=paragraphs();
      const entries=req.parts.map((p,i)=>{
        const hits=plain(p)?nodes.filter(el=>el.textContent===p.html):[];
        return {hash:hashes[i],id:hits.length===1?hits[0].id:'',text:hits.length===1?p.html:''};
      });
      // Store only hashes and note's paragraph IDs.
      await Promise.all(entries.map(async e=>{e.text=await fingerprint(e.text);}));
      await chrome.storage.local.set({[key]:{options,entries,body:await fingerprint(sequence(body))}});
    }
    async function apply(){
      const record=(await chrome.storage.local.get(key))[key];
      if(!record||record.options!==options||record.entries.length!==hashes.length||record.body!==await fingerprint(sequence(body)))return false;
      const edits=[];
      for(let i=0;i<hashes.length;i++){
        const old=record.entries[i],p=req.parts[i];if(old.hash===hashes[i])continue;
        const el=document.getElementById(old.id);
        if(!plain(p)||!el||el.parentElement!==body||el.tagName!=='P'||el.children.length||old.text!==await fingerprint(el.textContent))return false;
        edits.push([el,p.html]);
      }
      if(!edits.length)return false;
      for(const [el,value] of edits){
        select(el);document.execCommand('insertText',false,value);
        if(!await until(()=>document.getElementById(el.id)?.textContent===value,1500))throw Error('本文の部分更新を確認できません。');
      }
      await remember();return true;
    }
    return {remember,apply};
  }
  async function transfer(req){
    if(location.href!==req.url)throw Error('送り先のnote記事が切り替わりました。');
    photoAssets.clear();
    const {body,title}=editor(),plan=groups(req.parts);
    for(const p of req.parts)if(p.kind==='photo'&&p.url?.trim())asciiWriterFormat.embedURL(p.url);
    if(req.noteToc){
      const h=plan.map(g=>g.box.querySelector('h2,h3')).find(Boolean);
      if(!h)throw Error('目次を入れるには原稿に大見出しまたは小見出しが必要です。');
      h.before(document.createElement('p'));
    }
    if(!plan.length)throw Error('送る本文がありません。');
    const pdf=req.parts.filter(p=>p.kind==='legacy' && p.source?.startsWith('{pdf}'));
    if(pdf.length&&!confirm('PDF '+pdf.length+'件は添付位置と名前を本文に記します。反映後、noteで添付してください。続けますか？'))throw Error('反映をキャンセルしました。');
    const oldTitle=title.value??title.textContent;
    if((oldTitle.trim()||body.textContent.trim()||body.querySelector('img,figure,iframe,hr,video')) &&
      !confirm('このnote記事「'+(oldTitle||'無題')+'」のタイトルと本文を「'+req.title+'」の内容で置き換えますか？'))throw Error('反映をキャンセルしました。');
    const revision=plan.some(g=>g.attachment)?await textRevision(req,body):null;
    let reused=0,uploaded=0;
    status('本文と写真を原稿順に反映しています。');
    if(title instanceof HTMLTextAreaElement || title instanceof HTMLInputElement){
      const proto=title instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto,'value').set.call(title,req.title);title.dispatchEvent(new Event('input',{bubbles:true}));
    }else{select(title);document.execCommand(req.title?'insertText':'delete',false,req.title);}
    if((title.value??title.textContent)!==req.title)throw Error('タイトルの反映を確認できませんでした。');
    if(revision && await revision.apply())return '本文を部分更新しました。添付はそのままです。';
    const preserved=await preservedAssets(body,plan);
    const total=plan.filter(g=>g.photo).length,expected=[];
    const inOrder=()=>JSON.stringify(sequence(body))===JSON.stringify(expected);
    let previous=null,done=0,postCount=0;
    for(const {box,photo,post,attachment} of plan){
      if(location.href!==req.url||!body.isConnected)throw Error('編集画面が切り替わりました。');
      let slot;
      if(previous)slot=await nextParagraph(body,previous);
      if(box.childElementCount||!previous){
        if(slot)await caret(slot);
        else{
          select(body);document.dispatchEvent(new Event('selectionchange'));
          await new Promise(resolve=>setTimeout(resolve,60));
        }
        if((photo||post||attachment)&&box.lastElementChild?.matches('ul,ol,pre'))box.append(document.createElement('p'));
        const data=new DataTransfer();
        data.setData('text/html',box.innerHTML||'<p><br></p>');data.setData('text/plain',box.textContent);
        paste(body,data);expected.push(...sequence(box));
        if(!await until(inOrder,2000)){
          const actual=sequence(body);
          let i=0;
          while(i<expected.length&&i<actual.length&&actual[i]===expected[i])i++;
          const preview=value=>value===undefined?'（項目なし）':value.slice(0,64);
          throw Error('原稿の'+(i+1)+'番目の項目で反映を停止しました。原稿「'+preview(expected[i])+'」／note「'+preview(actual[i])+'」');
        }
      }
      if(attachment){
        const cached=preserved.get(cacheKey(attachment));
        status((cached?'既存の添付を再利用中　':'添付を登録中　')+attachment.file.name);
        previous=await insertAttachment(body,attachment,cached);
        expected.push(signature(previous));if(!inOrder())throw Error('添付位置を確認できません：'+attachment.file.name);
        if(cached)reused++;else uploaded++;
        continue;
      }
      if(post){
        status('投稿・動画を埋め込み中　'+post.url);
        let target=body.lastElementChild;
        if(target?.tagName!=='P'||target.textContent.trim()){
          if(!target)throw Error('埋め込みの挿入位置が見つかりません。');
          await caret(target);
          document.execCommand('insertParagraph');
          target=body.lastElementChild;
        }
        if(target?.tagName!=='P'||target.textContent.trim())throw Error('埋め込み用の空行を作成できません。');
        await caret(target);
        const data=new DataTransfer();data.setData('text/plain',post.url);
        paste(body,data);
        expected.push('post:'+post.id);
        if(!await until(inOrder,900)&&target.isConnected&&target.textContent.trim()===post.url){
          await caret(target);
          const handled=!body.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',code:'Enter',keyCode:13,which:13,bubbles:true,cancelable:true}));
          if(!handled&&target.isConnected&&body.lastElementChild===target)document.execCommand('insertParagraph');
        }
        if(!await until(inOrder,20000))throw Error('投稿・動画の埋め込み位置を確認できませんでした。noteの下書きを確認してください。対象：'+post.url);
        previous=[...body.children].filter(el=>embeddedPost(el)===post.id).at(-1);
        postCount++;continue;
      }
      if(!photo)continue;
      status('写真 '+(done+1)+' / '+total+' 枚目を登録中　'+photo.file.name);
      const existing=new Set(body.querySelectorAll(':scope > figure.image'));
      const tail=body.lastElementChild;
      if(!tail)throw Error('写真の挿入位置が見つかりません。');
      await caret(tail);
      const data=new DataTransfer();data.items.add(photo.file);paste(body,data);
      let figure;
      const inserted=()=>{
        const fresh=[...body.querySelectorAll(':scope > figure.image')].filter(el=>!existing.has(el));
        if(fresh.length!==1)return false;
        figure=fresh[0];const img=figure.querySelector('img');
        return figure.id&&img?.complete&&img.naturalWidth>0&&/^https?:/.test(img.currentSrc||img.src);
      };
      if(!await until(inserted,90000))throw Error('写真「'+photo.file.name+'」の登録を確認できません。');
      const asset=photoAsset(figure.querySelector('img'));
      if(asset)photoAssets.add(asset);
      expected.push(signature(figure));
      if(!inOrder())throw Error('写真「'+photo.file.name+'」の位置が原稿と一致しません。');
      const caption=photo.caption||'';
      if(caption){
        const field=figure.querySelector('figcaption');
        if(!field)throw Error('写真のキャプション欄を特定できません。');
        await caret(field);document.execCommand('insertText',false,caption);
        if(field.textContent!==caption)throw Error('キャプションの反映を確認できません。');
      }
      const id=figure.id;
      await setPhotoField(figure,photo,'alt');
      await setPhotoField(figure,photo,'url');
      previous=document.getElementById(id)||figure;done++;
    }
    if(req.noteToc){status('目次を設定しています。');await applyToc(body);}
    if(req.cover){status('見出し画像を設定しています。');await applyCover(req.cover);}
    if(revision)await revision.remember();
    return 'noteの編集画面に本文と写真'+done+'枚'+(postCount?'、埋め込み'+postCount+'件':'')+(uploaded?'、新規添付'+uploaded+'件':'')+(reused?'、添付再利用'+reused+'件':'')+(req.noteToc?'、目次':'')+(req.cover?'、見出し画像':'')+'を反映しました。';
  }
  chrome.runtime.onMessage.addListener((req,sender,reply)=>{
    if(req?.type!=='writer-note-insert'||sender.id!==chrome.runtime.id)return;
    if(running){reply({error:'このnote記事への反映が進行中です。'});return;}
    running=true;transfer(req).then(message=>{status(message);reply({message});},err=>{status(err.message);reply({error:err.message});}).finally(()=>running=false);
    return true;
  });
})();
