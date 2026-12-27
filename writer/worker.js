importScripts('evolve.js');
chrome.action.onClicked.addListener(async tab => {
  if (!tab.url || new URL(tab.url).origin !== 'https://admin.ascii.jp' ||
      new URL(tab.url).searchParams.get('mode') !== 'detail' || !(await chrome.storage.local.get('publish-cms'))['publish-cms']) {
    await chrome.tabs.create({windowId:tab.windowId,url:chrome.runtime.getURL('write.html')});
    return;
  }
  const [editor]=await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>!!document.querySelector('#ascii-writer')});
  if(editor?.result){
    await chrome.tabs.create({windowId:tab.windowId,url:chrome.runtime.getURL('write.html')});
    return;
  }
  await chrome.action.setBadgeText({tabId:tab.id,text:''});
  await chrome.scripting.executeScript({target:{tabId:tab.id},files:['convert.js','template.js','cms.js','publish.js','archive.js','photo.js','gestures.js','cursor.js','sikuli.js','versions.js','ai.js','style.js','vendor/docx.js','vendor/jszip.min.js','word-import.js','word.js','voice.js','themes.js','workspace.js','decks.js','research.js','continue.js','navigation.js','editor.js']});
});

chrome.runtime.onMessage.addListener((req,sender,reply)=>{
  if(req?.type!=='writer-ai' || sender.id!==chrome.runtime.id)return;
  const url=new URL(sender.url);
  url.search='';url.hash='';
  if(url.href!==chrome.runtime.getURL('write.html') && url.origin!=='https://admin.ascii.jp')return;
  chrome.runtime.sendNativeMessage('jp.ascii.writer_ai',req).then(reply).catch(()=>{
    reply({error:'AI接続用プログラムを起動できません。Windowsは ai-host/setup.cmd、Macは ai-host/setup.command を開き、今使っているブラウザーとその拡張機能IDを登録してください。'});
  });
  return true;
});

let editorQueue=Promise.resolve();
const clipDB=()=>{
  const request=indexedDB.open('writer-shared-clipboard',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('clips');
  return new Promise((resolve,reject)=>{
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
  });
};
async function sharedClip(req){
  const db=await clipDB();
  try{
    const write=req.type==='writer-copy';
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('clips',write?'readwrite':'readonly');
      const store=tx.objectStore('clips');
      if(write)store.clear();
      const op=write?store.put(req.payload,req.id):store.get(req.id);
      tx.oncomplete=()=>resolve(write?true:op.result);
      tx.onabort=()=>reject(tx.error);
    });
  }finally{db.close();}
}
async function articleLock(req,sender){
  const key='openArticle:'+req.id;
  const current=(await chrome.storage.session.get(key))[key];
  const mine=current && current.document===sender.documentId;
  if(req.type==='writer-release'){
    if(mine)await chrome.storage.session.remove(key);
    return;
  }
  if(current && !mine){
    const tab=await chrome.tabs.get(current.tab).catch(()=>null);
    if(tab){
      const frame=await chrome.webNavigation.getFrame({tabId:current.tab,frameId:0});
      if(frame?.documentId===current.document)throw Error('この原稿は別のタブで編集中です。そちらで「原稿を閉じる」と、ここで開けます。');
    }
  }
  await chrome.storage.session.set({[key]:{document:sender.documentId,tab:sender.tab.id}});
}
chrome.runtime.onMessage.addListener((req,sender,reply)=>{
  if(sender.id!==chrome.runtime.id || !sender.tab || sender.frameId!==0 ||
    !(sender.url===chrome.runtime.getURL('write.html') || new URL(sender.url).origin==='https://admin.ascii.jp'))return;
  if(req?.type==='writer-new-tab'){
    (async()=>{
      const url=chrome.runtime.getURL('write.html'),windowId=sender.tab.windowId;
      if(!req.task){await chrome.tabs.create({windowId,url});return;}
      const tab=await chrome.tabs.create({windowId,url:'about:blank',active:false});
      const key='writer-start-'+tab.id;
      try{
        await chrome.storage.session.set({[key]:req.task});
        await chrome.tabs.update(tab.id,{url,active:true});
      }catch(e){await chrome.storage.session.remove(key);throw e;}
    })().then(()=>reply(true),e=>reply({error:e.message}));return true;
  }
  if(['pocket-list','pocket-put','pocket-get','pocket-delete','pocket-move','pocket-transfer','pocket-release'].includes(req?.type)){
    pocketRequest(req).then(value=>reply({value}),err=>reply({error:err.message}));return true;
  }
  if(!['writer-lock','writer-release','writer-copy','writer-paste'].includes(req?.type))return;
  const job=editorQueue.then(()=>req.type==='writer-copy'||req.type==='writer-paste'?sharedClip(req):articleLock(req,sender));
  editorQueue=job.catch(()=>{});
  job.then(value=>reply({value}),err=>reply({error:err.message}));
  return true;
});

function orderedPocketRows(rows){
  return rows.sort((a,b)=>(b.rank??b.time)-(a.rank??a.time));
}
function movePocketRow(rows,id,target,after){
  orderedPocketRows(rows);
  const from=rows.findIndex(r=>r.id===id);
  if(from<0 || id===target || !rows.some(r=>r.id===target))return [];
  const [row]=rows.splice(from,1);
  rows.splice(rows.findIndex(r=>r.id===target)+(after?1:0),0,row);
  return rows.map((r,i)=>({...r,rank:-i}));
}
async function pocketRequest(req){
  const db=await new Promise((resolve,reject)=>{
    const open=indexedDB.open('writer-pocket',1);
    open.onupgradeneeded=()=>{open.result.createObjectStore('summary');open.result.createObjectStore('body');};
    open.onsuccess=()=>resolve(open.result);open.onerror=()=>reject(open.error);
  });
  try{return await new Promise((resolve,reject)=>{
    const scope=req.scope||'',write=!['pocket-get','pocket-list'].includes(req.type);
    const tx=db.transaction(['summary','body'],write?'readwrite':'readonly');
    const meta=tx.objectStore('summary'),body=tx.objectStore('body');
    let result,problem;
    const fail=()=>{problem=Error('項目が移動または削除されています。ポケットを開き直してください。');tx.abort();};
    if(req.type==='pocket-put'){
      meta.add({id:req.id,scope,preview:req.preview,time:Date.now()},req.id);
      body.add(req.payload,req.id);
    }else if(['pocket-list','pocket-move','pocket-release'].includes(req.type)){
      const read=meta.getAll();
      read.onsuccess=()=>{
        const rows=read.result.filter(r=>(r.scope||'')===scope);
        if(req.type==='pocket-list'){
          const counts=[req.article,''].map(key=>read.result.filter(r=>(r.scope||'')===key).length);
          result={rows:orderedPocketRows(rows),counts};
        }else if(req.type==='pocket-release'){
          if(scope)for(const row of rows)meta.put({...row,scope:''},row.id);
        }else for(const row of movePocketRow(rows,req.id,req.target,req.after))meta.put(row,row.id);
      };
    }else{
      const read=meta.get(req.id);
      read.onsuccess=()=>{
        const row=read.result;
        if(!row||(row.scope||'')!==scope)return fail();
        if(req.type==='pocket-delete'){meta.delete(req.id);body.delete(req.id);return;}
        const data=body.get(req.id);
        data.onsuccess=()=>{
          if(!data.result)return fail();
          if(req.type==='pocket-get'){result=data.result;return;}
          const id=req.copy?crypto.randomUUID():row.id;
          const target=scope?'':req.article;
          if(!scope&&!target)return fail();
          meta.put({id,scope:target,preview:row.preview,time:Date.now()},id);
          if(req.copy)body.add(data.result,id);
        };
      };
    }
    tx.oncomplete=()=>resolve(result);tx.onabort=()=>reject(problem||tx.error);
  });}finally{db.close();}
}

chrome.runtime.onMessage.addListener((req,sender,reply)=>{
  if(!['writer-note-tabs','writer-note-send'].includes(req?.type)||sender.id!==chrome.runtime.id||
    !(sender.url===chrome.runtime.getURL('write.html')||sender.url?.startsWith('https://admin.ascii.jp/')))return;
  async function route(){
    const tabs=(await chrome.tabs.query({url:'https://editor.note.com/notes/*'}))
      .filter(t=>/^\/notes\/[\w-]+\/edit\/?$/.test(new URL(t.url).pathname));
    if(req.type==='writer-note-tabs')return {tabs:tabs.map(t=>({id:t.id,url:t.url,title:t.title}))};
    const target=tabs.find(t=>t.id===req.id&&t.url===req.url);
    if(!target)throw Error('選択したnoteの編集タブが見つかりません。');
    const [frame]=await chrome.scripting.executeScript({target:{tabId:target.id},files:['convert.js','note.js']});
    await chrome.tabs.update(target.id,{active:true});await chrome.windows.update(target.windowId,{focused:true});
    return chrome.tabs.sendMessage(target.id,{type:'writer-note-insert',url:req.url,title:req.title,cover:req.cover,noteToc:req.noteToc,parts:req.parts},{documentId:frame.documentId});
  }
  route().then(reply,e=>reply({error:e.message}));return true;
});

chrome.runtime.onMessage.addListener((request,sender,reply)=>{
  if(request?.type!=='writer-open-guide'||sender.id!==chrome.runtime.id)return;
  chrome.tabs.create({url:chrome.runtime.getURL('guide.html')})
    .then(()=>reply({ok:true}),()=>reply({ok:false}));
  return true;
});
