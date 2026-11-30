// A working copy contains prose and numbered references to the original non-text blocks.
globalThis.writerCursor=(()=>{
  const escape=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  function encode(d){
    let index=0;const refs=new Map(),lines=[];
    for(const p of d.parts){
      if(['text','heading','subheading'].includes(p.kind)){
        const value=p.html.replace(/\r\n?|\n/g,'<br>');
        const content=value===''?'［空段落］':value.replace(/^(?=#|［|\\)/,'\\');
        lines.push((p.kind==='heading'?'## ':p.kind==='subheading'?'### ':'')+content);
      }else{
        const label={attachment:'添付',photo:'写真',legacy:'旧記法',rule:'区切り線',page:'改ページ',boxStart:'囲み開始',boxEnd:'囲み終了'}[p.kind];
        if(!label)throw Error('未対応のブロックがあります。');
        const name=p.kind==='photo'?' '+p.file.name.replace(/[\r\n]/g,' '):'';
        const line='［'+label+' '+(++index)+name+'］';refs.set(line,p);lines.push(line);
      }
    }
    return {refs,body:'# '+d.title+'\n\n'+lines.join('\n\n')+'\n'};
  }
  async function signature(d){
    const {body,refs}=encode(d);
    const payload=JSON.stringify([d.uid,body,Array.from(refs.values(),p=>p.key||p.kind)]);
    const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload));
    return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
  }
  function decode(body,d){
    const {refs}=encode(d),seen=new Set(),lines=body.replace(/\r\n?/g,'\n').split('\n');
    if(!lines[0]?.startsWith('# '))throw Error('先頭の「# タイトル」行を確認してください。');
    const title=lines.shift().slice(2),parts=[];
    for(let line of lines){
      if(!line.trim())continue;
      if(refs.has(line)){
        if(seen.has(line))throw Error('参照行が重複しています：'+line);
        seen.add(line);parts.push(refs.get(line));continue;
      }
      if(/^［(写真|旧記法|区切り線|改ページ|囲み開始|囲み終了) /.test(line))throw Error('参照行が変更されています：'+line);
      const kind=line.startsWith('### ')?'subheading':line.startsWith('## ')?'heading':'text';
      if(kind!=='text')line=line.slice(kind==='subheading'?4:3);
      // Recognize only markup emitted by the existing inline serializer. Quote all other markup.
      const html=line==='［空段落］'?'':line.replace(/^\\(?=[#［\\])/,'').split(/(<br>|<strong>|<\/strong>|<\/a>|<a href="https?:\/\/[^"<>]*"(?: target="_blank" rel="noopener")?>|&(?:amp|lt|gt|quot);)/gi)
        .map((token,i)=>i%2?token:escape(token)).join('');
      parts.push({kind,html});
    }
    const markers=parts.filter(p=>!['text','heading','subheading'].includes(p.kind)), original=[...refs.values()];
    if(markers.length!==original.length || markers.some((p,i)=>p!==original[i]))throw Error('写真・囲みなどの参照行は元の順序で残してください。');
    return {...d,title,parts};
  }
  return {encode,decode,signature};
})();
