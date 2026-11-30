// Read CMS-generated markup and require the same asset in the image and link.
globalThis.writerImageTemplate=async function({id,card}){
  if(!/^\d+$/.test(id)||!card.isConnected)throw Error('画像一覧を読み直してください。');
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const parse=value=>{
    if(!value||!/<a\b/i.test(value))return null;
    // Preserve the exact source for the standard ASCII template.
    for(const m of value.matchAll(/(<a\b[^>]*>)\s*(<img\b[^>]*>)/gi)){
      const href=/\shref=["']([^"']+)["']/i.exec(m[1])?.[1];
      const src=/\ssrc=["']([^"']+)["']/i.exec(m[2])?.[1];
      if(href?.startsWith('/elem/') && href.endsWith('/'+id+'/img.html') && src?.startsWith('/img/') && src.split('/').includes(id))return {anchor:m[1],img:m[2]};
    }
    const fragment=document.createElement('template');fragment.innerHTML=value;
    for(const a of fragment.content.querySelectorAll('a[href]')){
      const img=a.querySelector('img[src]');if(!img)continue;
      const path=(el,attr)=>{
        try{return new URL(el.getAttribute(attr),'https://ascii.jp').pathname.split('/');}catch{return [];}
      };
      const href=path(a,'href'),src=path(img,'src');
      if(!href.includes('elem')||!href.includes(id)||!src.includes('img')||!src.includes(id))continue;
      return {anchor:a.cloneNode(false).outerHTML.replace(/<\/a>$/i,''),img:img.outerHTML};
    }
    return null;
  };
  async function read(button,scope){
    if(!button)return null;
    const captured=[];
    const capture=e=>captured.push(e.clipboardData?.getData('text/html'),e.clipboardData?.getData('text/plain'),document.activeElement?.value,document.getSelection()?.toString());
    document.addEventListener('copy',capture,true);document.addEventListener('copy',capture,false);
    try{
      button.click();
      globalThis.navigator?.clipboard?.readText().then(v=>captured.push(v)).catch(()=>{});
      for(let i=0;i<12;i++){
        const inputs=scope.querySelectorAll('input[type=hidden],textarea');
        for(const v of [document.querySelector('#clip_bd')?.value,...captured,...Array.from(inputs,x=>x.value)]){
          const tag=parse(v);if(tag)return tag;
        }
        await wait(100);
      }
    }finally{document.removeEventListener('copy',capture,true);document.removeEventListener('copy',capture,false);}
    return null;
  }
  const fromList=await read(card.querySelector('.btn_tmp_cp'),card);
  if(fromList)return fromList;
  const trigger=card.querySelector('a[data-img_eid="'+id+'"]');
  let modal;
  try{
    trigger?.click();
    for(let i=0;i<60;i++){
      modal=document.querySelector('#modalImgEdit');
      const name=modal?.querySelector('#lbl-object')?.textContent.trim();
      let path=[];try{path=new URL(name,'https://ascii.jp').pathname.split('/');}catch{}
      if(modal?.getClientRects().length && path.includes(id)){
        const tag=await read(modal.querySelector('#copy_template'),modal);
        if(tag)return tag;
        // The detail screen supplies a real original URL, even if Chrome denies copying.
        const url=new URL(name,'https://ascii.jp');
        if(url.origin==='https://ascii.jp' && new RegExp('^/img/\\d{4}/\\d{2}/\\d{2}/'+id+'/original/[^/]+$').test(url.pathname)){
          const a=document.createElement('a'),img=document.createElement('img');
          // CMS paths group the thousands of the full ID in three 3-digit groups.
          const group=id.slice(0,-3).padStart(9,'0');
          a.setAttribute('href','/elem/'+group.match(/.{3}/g).join('/')+'/'+id+'/img.html');
          a.name=a.id='eid'+id;img.setAttribute('src',url.pathname);img.alt=modal.querySelector('#mdl-alt')?.value||'';img.width=596;
          a.append(img);return parse(a.outerHTML);
        }
        break;
      }
      await wait(100);
    }
  }finally{
    if(modal?.getClientRects().length){modal.querySelector('button[data-dismiss="modal"]')?.click();
      for(let i=0;i<30 && modal.getClientRects().length;i++)await wait(50);}
  }
  throw Error('画像ID '+id+' は登録済みです。画像詳細から同じIDのテンプレートまたは元画像URLを取得できませんでした。');
};
