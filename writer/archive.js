globalThis.writerArchive=(()=>{
 const safe=s=>('g-'+(s||'未分類').replace(/[<>:"/\\|?*\x00-\x1f]/g,'＿').trim().slice(0,80)).replace(/[. ]+$/,'_');
 async function directory(root,names,create=false){for(const name of names)root=await root.getDirectoryHandle(name,{create});return root;}
 const copies=new WeakMap();
 function ownFile(file){
   if(!copies.has(file)){
     const pending=file.arrayBuffer().then(bytes=>{
       const copy=new File([bytes],file.name,{type:file.type,lastModified:file.lastModified});
       copies.set(copy,Promise.resolve(copy));return copy;
     });
     copies.set(file,pending);pending.catch(()=>copies.delete(file));
   }
   return copies.get(file);
 }
 async function stableDraft(d){
   async function part(p){
     if(!p.file)return p;
     try{return {...p,file:await ownFile(p.file)};}
     catch{throw Error('写真「'+p.file.name+'」を読み込めません。元画像があることを確認してください。');}
   }
   return {...d,cover:d.cover?await part(d.cover):null,versionPhotos:await Promise.all((d.versionPhotos||[]).map(part)),parts:await Promise.all(d.parts.map(part)),history:await Promise.all(d.history.map(part))};
 }
 async function retryFile(operation){
   for(let i=0;;i++){
     try{return await operation();}catch(e){
       const stale=/state (?:had |has )?changed since it was read from disk/i.test(e.message||'');
       if(i>=2 || !(stale||['InvalidStateError','NotReadableError','NoModificationAllowedError'].includes(e.name)))throw e;
       await new Promise(resolve=>setTimeout(resolve,100*(i+1)));
     }
   }
 }
 async function atFile(name,operation){
   try{return await operation();}
   catch(e){const error=new Error(name+'（'+e.name+'）：'+e.message);error.name=e.name;throw error;}
 }
 async function sameSize(dir,name,size){
   return atFile(name,async()=>{
     try{return (await (await dir.getFileHandle(name)).getFile()).size===size;}
     catch(e){if(e.name==='NotFoundError')return false;throw e;}
   });
 }
 async function write(dir,name,data){
   let phase='ファイルを取得';
   let stream;
   try{
     const handle=await dir.getFileHandle(name,{create:true});
     phase='書き込みを開始';stream=await handle.createWritable();
     phase='データを書き込み';await stream.write(data);
     phase='書き込みを確定';await stream.close();
   }catch(e){
     if(stream)await stream.abort().catch(()=>{});
     const message=new Date().toLocaleTimeString()+' '+name+' ／ '+phase+'（'+e.name+'）：'+e.message;
     console.warn(message);
     const error=new Error(message);error.name=e.name;throw error;
   }
 }
 async function json(dir,name){return retryFile(async()=>JSON.parse(await (await (await dir.getFileHandle(name)).getFile()).text()));}
 const recoveryName=/^原稿-退避-(\d+)-[0-9a-f-]{36}\.json$/i;
 async function recoveryFiles(dir){
   const files=[];
   for await(const entry of dir.values()){
     const match=entry.kind==='file'&&recoveryName.exec(entry.name);
     if(match)files.push({name:entry.name,time:Number(match[1])});
   }
   return files.sort((a,b)=>b.time-a.time);
 }
 async function latestRecord(dir){
   let current,invalid;
   try{
     const raw=await retryFile(async()=>(await (await dir.getFileHandle('原稿.json')).getFile()).text());
     if(raw.length)current=JSON.parse(raw);
   }
   catch(e){if(e instanceof SyntaxError)invalid=e;else if(e.name!=='NotFoundError')throw e;}
   for(const file of await recoveryFiles(dir)){
     if(current && current.updated>=file.time)break;
     try{
       const d=await json(dir,file.name);
       if(d.updated===file.time && d.uid && Array.isArray(d.parts))return d;
     }catch(e){if(!(e instanceof SyntaxError)&&e.name!=='NotFoundError')throw e;}
   }
   if(!current&&invalid)throw invalid;
   return current;
 }
 async function writeRecord(dir,record,check){
   const content=JSON.stringify(record,null,2);
   try{await write(dir,'原稿.json',content);}
   catch(e){
     if(e.name!=='InvalidStateError')throw e;
     if(check)await check();
     const name='原稿-退避-'+record.updated+'-'+crypto.randomUUID()+'.json';
     await write(dir,name,content);
     const readBack=await retryFile(async()=>(await (await dir.getFileHandle(name)).getFile()).text());
     if(readBack!==content)throw Error(name+'の保存内容を確認できませんでした。');
     // Only discard older recovery copies produced by this editing session.
     try{
       for(const file of await recoveryFiles(dir)){
         if(file.time>=record.updated)continue;
         const old=await json(dir,file.name);
         if(record.writeSession && old.writeSession===record.writeSession && old.uid===record.uid)
           await dir.removeEntry(file.name);
       }
     }catch{/* Cleanup is optional after the new copy has been verified. */}
   }
 }
 function imgName(p){return p.key+'_'+p.file.name.replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').slice(-120);}
 function folderName(d){
   if(d.folder && d.folder.endsWith(' — '+d.uid) && !/[<>:"/\\|?*\x00-\x1f]/.test(d.folder))return d.folder;
   const prefix=Array.from((d.title||'').trim().replace(/[<>:"/\\|?*\x00-\x1f]/g,'＿')).slice(0,24).join('');
   return prefix?prefix+' — '+d.uid:d.uid;
 }
 function imagePath(media,group,leaf){
   return media?.layout==='direct'?[group,leaf]:['画像',group,leaf];
 }
 const mdName='本文.md';
 const digest=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),v=>v.toString(16).padStart(2,'0')).join('');
 async function readText(dir,name=mdName){
   try{return await (await (await dir.getFileHandle(name)).getFile()).text();}
   catch(e){if(e.name==='NotFoundError')return null;throw e;}
 }
 const conflict=()=>Error('本文.md が外部で変更または移動されました。上書きを中止しました。編集中の内容は別名で保存し、同期後に元の記事を開き直してください。');
 async function verify(dir,hash){
   const raw=await readText(dir);
   if((raw===null?'':await digest(raw))!==(hash||''))throw conflict();
   return raw;
 }
 const prefixes={text:'',heading:'## ',subheading:'### '};
 function line(p,i){
   const tag='<!-- hg3:'+i+':'+p.kind+' -->';
   if(!Object.hasOwn(prefixes,p.kind))return tag+' '+String(p.caption||p.filename||p.file?.name||p.label||p.source||p.kind).replace(/[\r\n]+/g,' ');
   let s=p.html||'';
   if(!s.includes('<')){
     const t=document.createElement('textarea');t.innerHTML=s;s=t.value;
     if(/^(?:#{2,3} |\\)|<!-- hg3:|<(?:br|strong|a\s)/i.test(s))s=p.html.replace(/^(?=#{2,3} |\\)/,'\\');
   }
   return (p.sticky!==undefined?tag+' ':'')+prefixes[p.kind]+s.replace(/\r?\n/g,'<br>');
 }
 function renderMD(d){return ['# '+(d.title||'').replace(/[\r\n]/g,' '),...d.parts.map(line)].join('\n')+'\n';}
 function cleanInline(s){
   const esc=x=>x.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
   if(!/<(?:strong>|br>|a )/.test(s))return esc(s);
   const t=document.createElement('template');t.innerHTML=s;
   function clean(n){
     if(n.nodeType===3)return esc(n.data);
     const body=Array.from(n.childNodes,clean).join('');
     if(n.nodeName==='BR')return '<br>';
     if(n.nodeName==='STRONG')return '<strong>'+body+'</strong>';
     if(n.nodeName==='A'&&/^https?:\/\//i.test(n.getAttribute('href')||''))return '<a href="'+esc(n.getAttribute('href')).replaceAll('"','&quot;')+'"'+(n.target==='_blank'?' target="_blank" rel="noopener"':'')+'>'+body+'</a>';
     throw Error('本文.md の書式を確認してください。');
   }
   return Array.from(t.content.childNodes,clean).join('');
 }
 function parseMD(d,raw){
   const lines=raw.replace(/\r\n?/g,'\n').replace(/\n$/,'').split('\n'),head=lines.shift();
   if(!head.startsWith('# ')||raw.includes('\uFFFD'))throw Error('本文.md は UTF-8 で、先頭に「# 題名」を残してください。');
   const bad=()=>Error('写真・付箋・囲みなどの hg3 行が変わっています。元の印と順序を復元してください。');
   const originals=new Map();
   d.parts.forEach((p,i)=>{if(Object.hasOwn(prefixes,p.kind)&&p.sticky===undefined)originals.set(line(p,i),p.html);});
   const markers=d.parts.map(line).filter(s=>s.startsWith('<!-- hg3:'));
   const parts=lines.map(s=>{
     if(originals.has(s))return {kind:s.startsWith('### ')?'subheading':s.startsWith('## ')?'heading':'text',html:originals.get(s)};
     let base={};
     if(s.startsWith('<!-- hg3:')){
       const m=s.match(/^<!-- hg3:(\d+):\w+ --> /),old=markers.shift();
       if(!m||!old?.startsWith(m[0]))throw bad();
       base=d.parts[Number(m[1])];
       if(!Object.hasOwn(prefixes,base.kind)){if(s!==old)throw bad();return base;}
       s=s.slice(m[0].length);
     }
     if(s.includes('<!-- hg3:'))throw bad();
     const kind=s.startsWith('### ')?'subheading':s.startsWith('## ')?'heading':'text';
     return {...base,kind,html:cleanInline(s.slice(prefixes[kind].length).replace(/^\\(?=#{2,3} |\\)/,''))};
   });
   if(markers.length)throw bad();
   return {...d,title:head.slice(2),parts,output:null};
 }
 async function commitMD(dir,record,old,expected,check){
   const before=await verify(dir,expected),text=renderMD(record);
   if(old&&!old.mdHash){
     const name='原稿-'+old.updated+'-'+crypto.randomUUID()+'.json';
     const content=JSON.stringify(old,null,2);
     try{
       await retryFile(async()=>{
         const backup=await directory(dir,['旧形式'],true);
         const prior=await readText(backup,name);
         if(prior===content)return;
         if(prior)throw Error('バックアップの内容が異なります。');
         try{await write(backup,name,content);}
         catch(e){
           // A sync provider can report a failed close even after committing.
           if(await readText(backup,name)===content)return;
           throw e;
         }
         if(await readText(backup,name)!==content)throw new DOMException('退避内容を確認できません。','NotReadableError');
       });
     }catch(e){
       throw Error('旧形式のバックアップを確認できず、本文の移行を中止しました。同期完了後に再実行してください。解除されない場合は保存先の空き容量と書き込み権限を確認してください。（'+e.name+'）');
     }
     const current=await retryFile(()=>latestRecord(dir));
     if(JSON.stringify(current)!==JSON.stringify(old))throw Error('移行中に元の原稿が変わりました。同期後に開き直してください。');
   }
   record.mdHash=await digest(text);record.hg3Format='0.38';
   if(check)await check();
   await verify(dir,expected);
   if(before!==text)await write(dir,mdName,text);
   await verify(dir,record.mdHash);
   try{await writeRecord(dir,record,check);}
   catch(e){
     if(before!==text && await readText(dir)===text){
       if(before===null)await dir.removeEntry(mdName);
       else await write(dir,mdName,before);
     }
     throw e;
   }
 }
 async function migrate(root,row){
   const dir=await directory(root,['記事',row.group,row.leaf]);
   const old=await latestRecord(dir);
   if(!old||old.uid!==row.d.uid||old.updated!==row.d.updated||old.mdHash)throw conflict();
   await commitMD(dir,{...old},old,'');
 }
 async function store(root,d,check,media){
   return retryFile(async()=>{
     const row=check?await check():null;
     return storeOnce(root,d,check,media,row);
   });
 }
 // Existing user-created category directories may have their literal name.
 async function groupName(parent,category){
   const group=safe(category);
   if(category && category!=='.' && category!=='..' && !/[\\/]/.test(category)){
     let literal=false,prefixed=false;
     for await(const entry of parent.values())if(entry.kind==='directory'){
       if(entry.name===category)literal=true;
       if(entry.name===group)prefixed=true;
     }
     if(literal&&!prefixed)return category;
   }
   return group;
 }
 // 媒体・連載のフォルダー直下に置くファイル。どの連載のものかは、置かれたフォルダーだけで決まる。
 async function readSeries(root,category,name){
   return retryFile(async()=>{
     try{
       const parent=await directory(root,['記事']);
       return await readText(await directory(parent,[await groupName(parent,category)]),name);
     }catch(e){if(e.name==='NotFoundError')return null;throw e;}
   });
 }
 async function writeSeries(root,category,name,text){
   return retryFile(async()=>{
     const parent=await directory(root,['記事'],true);
     await write(await directory(parent,[await groupName(parent,category)],true),name,text);
   });
 }
 async function storeOnce(root,d,check,media,row){
   const parent=await directory(root,['記事'],true);
   let group=await groupName(parent,d.category);
   // A series is an index label. Keep the verified on-disk location for this ID.
   if(row?.d?.uid===d.uid && row.group && row.leaf){
     group=row.group;
     d.folder=row.leaf;
     d.exportCategory=row.d.exportCategory||row.d.category;
   }
   const folder=row?.d?.uid===d.uid&&row.leaf?row.leaf:folderName(d),path=[group,folder], articles=await directory(root,['記事',...path],true);
   await verify(articles,d.mdHash);
   let images;
   const savedAssets=new Set();
   async function encode(p){
     if(!p.file)return p;
     const {file,...rest}=p,name=imgName(p);
     const dest=p.kind==='attachment'?await directory(articles,['添付'],true):(images??=await directory(media?.handle||root,imagePath(media,group,folder),true));
     if(!savedAssets.has(name)){
     if(!await sameSize(dest,name,file.size))await write(dest,name,file);
     savedAssets.add(name);
     }
     return {...rest,asset:name,filename:file.name,type:file.type,lastModified:file.lastModified};
   }
   const parts=[],history=[];
   for(const p of d.parts)parts.push(await encode(p));
   for(const p of d.history||[])history.push(await encode(p));
   const versionPhotos=[];for(const p of d.versionPhotos||[])versionPhotos.push(await encode(p));
   const record={...d,cover:d.cover?await encode(d.cover):null,versionPhotos,folder,diskRevision:d.updated,parts,history};
   if(d.output!=null)await write(articles,'本文.html',d.output);
   if(media)record.mediaStore={id:media.id,name:media.handle.name,layout:media.layout||'nested'};
   else delete record.mediaStore;
   await commitMD(articles,record,row?.d,d.mdHash,check);
   d.mdHash=record.mdHash;
   return ['記事',group,folder].join(' ／ ');
 }
 async function list(root,onIssue,all=false){
   const found=[];
   const latest=new Map();
   function issue(path,error){
     if(!onIssue)throw error;
     onIssue(path,error);
   }
   async function visit(dir,path,run){
     try{
       for await(const child of dir.values()){
         if(child.kind!=='directory')continue;
         const childPath=path+'/'+child.name;
         try{await run(child,childPath);}catch(error){issue(childPath,error);}
       }
     }catch(error){issue(path,error);}
   }
   let articles;
   try{articles=await directory(root,['記事']);}
   catch(error){
     if(error.name!=='NotFoundError')issue('記事',error);
     return [];
   }
   await visit(articles,'記事',(group,path)=>visit(group,path,async leaf=>{
     const d=await latestRecord(leaf);
     if(!d)return;
     if(!d.uid||!Array.isArray(d.parts))throw Error('原稿の形式を確認してください。');
     if(all)found.push({d,group:group.name,leaf:leaf.name});
     if(!latest.has(d.uid)||latest.get(d.uid).d.updated<d.updated)latest.set(d.uid,{d,group:group.name,leaf:leaf.name});
   }));
   return all?found:[...latest.values()];
 }
 async function load(root,{d,group,leaf},resolveMedia,getBackup){
   if(d.mdHash){
     const raw=await readText(await directory(root,['記事',group,leaf||d.uid]));
     if(raw===null)throw conflict();
     const hash=await digest(raw);
     if(hash!==d.mdHash)d={...parseMD(d,raw),mdHash:hash};
   }
   const loaded=new Map();
   let mediaRoot,backup;
   async function decode(p){
     if(!p.asset)return p;
     const attached=p.kind==='attachment';
     const location=attached?['記事',group,leaf||d.uid,'添付']:imagePath(d.mediaStore,group,leaf||d.uid);
     const key=JSON.stringify([attached,p.asset]);
     if(!loaded.has(key))loaded.set(key,(async()=>{
       const base=attached||!d.mediaStore?root:await (mediaRoot??=resolveMedia(d.mediaStore,location,p.asset));
       try{
         const bytes=await retryFile(async()=>{
           const dest=await directory(base,location);
           return (await (await dest.getFileHandle(p.asset)).getFile()).arrayBuffer();
         });
         const file=new File([bytes],p.filename,{type:p.type,lastModified:p.lastModified});
         copies.set(file,Promise.resolve(file));return file;
       }catch(error){
         if(!['NotFoundError','NotReadableError'].includes(error.name))throw error;
         if(getBackup){
           backup??=Promise.resolve(getBackup(d.uid)).then(item=>item?.uid===d.uid?
             new Map([item.cover,...item.parts,...(item.history||[]),...(item.versionPhotos||[])].filter(x=>x?.file&&x.key).map(x=>[x.key,x.file])):new Map());
           const cached=(await backup).get(p.key);
           if(cached&&cached.name===p.filename){
             try{return await ownFile(cached);}catch{}
           }
         }
         throw Error((attached?'添付':'原稿画像')+'「'+(p.filename||p.asset)+'」を読み込めません。確認先：'+[base.name,...location,p.asset].join(' ／ ')+'。保存時の場所と、Dropboxをお使いの場合は同期状態を確認してください。');
       }
     })());
     return {...p,file:await loaded.get(key)};
   }
   return {...d,savedPath:['記事',group,leaf||d.uid].join(' ／ '),cover:d.cover?await decode(d.cover):null,versionPhotos:await Promise.all((d.versionPhotos||[]).map(decode)),folder:leaf||d.uid,diskRevision:d.updated,parts:await Promise.all(d.parts.map(decode)),history:await Promise.all((d.history||[]).map(decode))};
 }
 async function saveEdited(root,d){return retryFile(()=>writeEdited(root,d));}
 async function writeEdited(root,d){
   const edits=[...d.parts,...d.history].filter(p=>p.edited && p.file);
   if(!edits.length)return;
   const folder=await directory(root,[safe(d.exportCategory||d.category),folderName(d)],true);
   for(const p of edits){
     const name=imgName(p);
     if(await sameSize(folder,name,p.file.size))continue;
     await write(folder,name,p.file);
   }
 }
 async function changeRecord(root,row,patch,purge=false){
   const dir=await directory(root,['記事',row.group,row.leaf]);
   const d=await latestRecord(dir);
   if(!d||d.uid!==row.d.uid||d.updated!==row.d.updated)throw Error('原稿が変更されました。再読込してください。');
   if(!purge){
     await writeRecord(dir,{...d,exportCategory:d.exportCategory||d.category,...patch,diskRevision:patch.updated});
     return;
   }
   if(!d.trashedAt)throw Error('くずかごにない記事です。');
   const files=[];
   if(d.mdHash)await verify(dir,d.mdHash);
   for await(const f of dir.values()){
     if(f.kind!=='file')continue;
     if(f.name==='原稿.json'||recoveryName.test(f.name)){
       const record=await json(dir,f.name);
       if(record.uid!==d.uid||record.updated>d.updated)throw Error('保存内容が変わりました。');
       files.push([f.name,record.updated]);
     }
   }
   // Remove only generated mirrors whose current contents still match this record.
   for(const name of ['本文（参照用）.md','本文.html']){
     try{
       const file=await (await dir.getFileHandle(name)).getFile();
       if(name==='本文.html' ? d.output!=null&&await file.text()===d.output :
         d.mirrorHash&&Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer())),x=>x.toString(16).padStart(2,'0')).join('')===d.mirrorHash)
         await dir.removeEntry(name);
     }catch(e){if(e.name!=='NotFoundError')throw e;}
   }
   if(d.mdHash){await verify(dir,d.mdHash);await dir.removeEntry(mdName);}
   for(const [name] of files.sort((a,b)=>a[1]-b[1]))await dir.removeEntry(name);
 }
 return {readSeries,writeSeries,cleanInline,migrate,renderMD,parseMD,changeRecord,folderName,imagePath,store,list,load,saveEdited,stableDraft,ownFile};
})();
