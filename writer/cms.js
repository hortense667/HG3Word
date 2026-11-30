globalThis.asciiWriterCMS=(()=>{
const api=asciiWriterFormat;
  function catalog(){
    const map=new Map();
    for(const card of document.querySelectorAll('#img-list .img-parent-box')){
      const name=api.key(card.textContent), id=card.querySelector('a[data-img_eid]')?.getAttribute('data-img_eid');
      if(!name||!/^\d+$/.test(id))continue;
      const list=map.get(name)||[];list.push({id,card});map.set(name,list);
    }
    return map;
  }
  const getTemplate=globalThis.writerImageTemplate;
  const pause=ms=>new Promise(r=>setTimeout(r,ms));
  const visible=el=>el && el.getClientRects().length && getComputedStyle(el).visibility!=='hidden';
  function modal(){return document.querySelector('#addImageModal')}
  function buttons(){return Array.from(modal()?.querySelectorAll('button,input[type=button],input[type=submit],a.btn')||[]).filter(visible);}
  function label(el){return (el.value||el.textContent||'').trim();}
  function diagnostic(){return '画面のボタン：'+(buttons().map(label).filter(Boolean).join('、')||'なし');}
  async function openInput(){
    if(!visible(modal())){
      const trigger=document.querySelector('[data-target="#addImageModal"][data-watermark="0"]');
      if(!trigger)throw Error('CMSの「画像選択」が見つかりません。'); trigger.click();
    }
    for(let i=0;i<50;i++){
      const nativePicker=modal()?.querySelector('#InputFile[type=file]');
      if(nativePicker && !nativePicker.disabled)return {input:nativePicker,multiple:nativePicker.multiple};
      const inputs=Array.from(modal()?.querySelectorAll('input[type=file]')||[]).filter(e=>!e.disabled);
      if(inputs.length===1)return {input:inputs[0],multiple:inputs[0].multiple};
      const zone=modal()?.querySelector('#drag-and-drop-zone, .dropzone');
      if(visible(zone) && !inputs.length)return {zone,multiple:true};
      await pause(150);
    }
    throw Error('「画像選択」内のファイル欄を特定できません。'+diagnostic());
  }
  async function animatedPNG(file){
    let offset=8;
    while(offset+8<=file.size){
      const view=new DataView(await file.slice(offset,offset+8).arrayBuffer());
      const type=view.getUint32(4);
      if(type===0x6163544c)return true; // acTL precedes the first IDAT in APNG
      if(type===0x49444154 || type===0x49454e44)return false;
      offset+=12+view.getUint32(0);
    }
    return false;
  }
  async function uploadFile(file,limit){
    const mime=file.type || (/\.jpe?g$/i.test(file.name)?'image/jpeg':/\.png$/i.test(file.name)?'image/png':'');
    if(!limit || !['image/jpeg','image/png'].includes(mime))return file;
    const image=await createImageBitmap(file);
    try{
      if(image.width<=limit || (mime==='image/png' && await animatedPNG(file)))return file;
      const canvas=document.createElement('canvas');
      canvas.width=limit;canvas.height=Math.max(1,Math.round(image.height*limit/image.width));
      const ctx=canvas.getContext('2d');
      ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,mime,0.92));
      if(!blob || blob.type!==mime)throw Error('画像を書き出せません：'+file.name);
      return new File([blob],file.name,{type:mime,lastModified:file.lastModified});
    }finally{image.close();}
  }
  async function upload(pictures,save,status,limit=1200){
    const all=()=>Array.from(catalog().values()).flat();
    function reconcile(p){
      const rows=catalog().get(api.key(p.uploadName||p.file.name))||[];
      if(p.cmsID && rows.some(r=>r.id===p.cmsID))return true;
      if(p.sent){
        const added=rows.filter(r=>!p.before.includes(r.id));
        if(added.length>1)throw Error(p.file.name+'：新しい画像IDが複数あります。');
        if(added.length===1){p.cmsID=added[0].id;return true;}
      }
      return false;
    }
    const list=document.querySelector('#img-list');
    const emptyList=()=>list?.isConnected && !list.querySelector('.img-parent-box');
    const tracked=pictures.filter(p=>p.sent||p.cmsID);
    if(tracked.length && emptyList()){
      if(visible(modal()))throw Error('CMSの画像登録が完了したか確認し、画像選択を閉じてから入稿を再開してください。');
      if(!confirm('この記事のCMS画像一覧は空です。\n画像をすべて削除し、アップロード中の画像もないことを確認しましたか？\n\nOKで原稿内の画像（'+pictures.length+'点）を登録し直します。'))
        throw Error('再登録を中止しました。CMSの画像一覧を確認してから入稿を再開できます。');
      if(!emptyList())throw Error('画像一覧が変わりました。もう一度入稿してください。');
      for(const p of tracked){
        delete p.sent;delete p.before;delete p.cmsID;delete p.uploadName;
      }
      await save();
    }
    const pending=pictures.filter(p=>!reconcile(p));
    const uncertain=pending.find(p=>p.sent);
    if(uncertain)throw Error(uncertain.file.name+' の送信結果がまだ確認できません。画像一覧を確認してください。同じ画像は再送していません。');
    const used=new Set([...catalog().keys()]);
    for(const p of pending){
      let name=p.file.name;
      if(used.has(api.key(name)))name=p.key.slice(0,8)+'_'+name;
      p.uploadName=name;used.add(api.key(name));
    }
    while(pending.length){
      const picker=await openInput(),batch=pending.splice(0,picker.multiple?pending.length:1);
      const transfer=new DataTransfer(),before=all().map(r=>r.id);
      for(const p of batch){
        const file=await uploadFile(p.file,limit);
        transfer.items.add(new File([file],p.uploadName,{type:file.type,lastModified:file.lastModified}));
      }
      if(picker.input)picker.input.files=transfer.files;
      for(const p of batch){p.sent=true;p.before=before;}
      await save();
      status('CMSに画像を登録中：'+batch.map(p=>p.file.name).join('、'));
      if(picker.input){
        picker.input.dispatchEvent(new Event('input',{bubbles:true}));picker.input.dispatchEvent(new Event('change',{bubbles:true}));
      }else{
        picker.zone.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:transfer}));
      }
      const names=new Set(batch.map(p=>api.key(p.uploadName)));
      let ok=false, last='', lastProgress=Date.now();
      while(Date.now()-lastProgress<90000){
        const registered=batch.filter(reconcile).length;
        if(registered===batch.length){ok=true;break;}
        const rows=Array.from(modal()?.querySelectorAll('#files li[id^="uploaderFile"]')||[])
          .map(row=>({name:row.querySelector('strong')?.textContent.trim()||'',state:row.querySelector('.status')?.textContent.trim()||'',percent:row.querySelector('[role=progressbar]')?.getAttribute('aria-valuenow')||'0'}))
          .filter(row=>names.has(api.key(row.name)));
        const failed=rows.find(row=>/fail|error|cancel|失敗|エラー/i.test(row.state));
        if(failed)throw Error(failed.name+'：CMSの登録結果 '+failed.state);
        const progress=JSON.stringify([registered,rows]);
        if(progress!==last){
          last=progress;lastProgress=Date.now();
          const current=rows.find(r=>/uploading/i.test(r.state));
          status('画像登録 '+registered+' / '+batch.length+(current?'　'+current.name+' '+current.percent+'%':''));
        }
        await pause(300);
      }
      await save();
      if(!ok)throw Error('記事の画像一覧に登録結果が出ていません。'+diagnostic());
    }
    if(visible(modal())){
      const close=buttons().find(b=>b.matches('[data-dismiss="modal"]')&&/閉じる|×/.test(label(b)));close?.click();
    }
    const out=new Map();
    for(const p of pictures){
      const row=all().find(r=>r.id===p.cmsID);
      if(!row)throw Error('登録済み画像が見つかりません：'+p.file.name);
      status('画像タグを取得中：'+p.file.name);out.set(p.key,await getTemplate(row));
    }
    return out;
  }
  async function named(names,known){
    const index=catalog();
    for(const name of names){
      if(known.has(name))continue;
      const alt=name.replace(/\.(png|jpg)$/i,(_,e)=>e==='png'?'.jpg':'.png');
      const rows=index.get(name)||index.get(alt)||[];
      if(!rows.length)throw Error('本文で指定した写真が記事に未登録です：'+name);
      const id=rows.length===1?rows[0].id:prompt(name+' の画像IDを指定してください：'+rows.map(r=>r.id).join(' / '));
      const row=rows.find(r=>r.id===id);if(!row)throw Error(name+' の画像を選択できません。');
      known.set(name,await getTemplate(row));
    }
    return known;
  }
  return {upload,named};
})();
