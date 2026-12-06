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
 async function store(root,d,check,media){
   return retryFile(async()=>{
     const row=check?await check():null;
     return storeOnce(root,d,check,media,row);
   });
 }
 async function storeOnce(root,d,check,media,row){
   let group=safe(d.category);
   const parent=await directory(root,['記事'],true);
   // Existing user-created category directories may have their literal name.
   if(d.category && d.category!=='.' && d.category!=='..' && !/[\\/]/.test(d.category)){
     let literal=false,prefixed=false;
     for await(const entry of parent.values())if(entry.kind==='directory'){
       if(entry.name===d.category)literal=true;
       if(entry.name===group)prefixed=true;
     }
     if(literal&&!prefixed)group=d.category;
   }
   // A series is an index label. Keep the verified on-disk location for this ID.
   if(row?.d?.uid===d.uid && row.group && row.leaf){
     group=row.group;
     d.folder=row.leaf;
     d.exportCategory=row.d.exportCategory||row.d.category;
   }
   const folder=row?.d?.uid===d.uid&&row.leaf?row.leaf:folderName(d),path=[group,folder], articles=await directory(root,['記事',...path],true);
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
   // Only refresh our own reference copy. Preserve edits made in Cursor.
   const markdown=writerPublish.render(d).md;
   let previousText=null;
   try{previousText=await retryFile(async()=>(await (await articles.getFileHandle('本文（参照用）.md')).getFile()).text());}
   catch(e){if(e.name!=='NotFoundError')throw e;}
   const digest=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),v=>v.toString(16).padStart(2,'0')).join('');
   if(previousText===null||previousText===markdown||(await latestRecord(articles))?.mirrorHash===await digest(previousText)){
     if(previousText!==markdown)await write(articles,'本文（参照用）.md',markdown);
     record.mirrorHash=await digest(markdown);
   }
   await writeRecord(articles,record,check);
   return ['記事',group,folder].join(' ／ ');
 }
 async function list(root,onIssue){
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
     if(!latest.has(d.uid)||latest.get(d.uid).d.updated<d.updated)latest.set(d.uid,{d,group:group.name,leaf:leaf.name});
   }));
   return [...latest.values()];
 }
 async function load(root,{d,group,leaf},resolveMedia,getBackup){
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
 return {folderName,imagePath,store,list,load,saveEdited,stableDraft,ownFile};
})();
