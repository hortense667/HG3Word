// Read body paragraphs and embedded pictures from a Word .docx package.
globalThis.writerReadWord = async function(file, automatic) {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const all = (node, name) => Array.from(node.getElementsByTagNameNS('*',name));
  const attr = (node, name) => Array.from(node?.attributes || []).find(a=>a.localName===name)?.value || '';
  const child = (node, name) => Array.from(node?.children || []).find(el=>el.localName===name);
  const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  async function xml(path) {
    const entry=zip.file(path);
    if(!entry)return null;
    const doc=new DOMParser().parseFromString(await entry.async('string'),'application/xml');
    if(all(doc,'parsererror').length)throw Error('Word文書のXMLを読み取れません。');
    return doc;
  }
  const [doc,rels,styles,types]=await Promise.all(['word/document.xml','word/_rels/document.xml.rels','word/styles.xml','[Content_Types].xml'].map(xml));
  const body=doc&&all(doc,'body')[0];
  if(!body)throw Error('Word文書（.docx）を選んでください。');
  const relationships=new Map((rels?all(rels,'Relationship'):[]).map(r=>[attr(r,'Id'),r]));
  const styleMap=new Map((styles?all(styles,'style'):[]).map(s=>[attr(s,'styleId'),s]));
  function role(id){
    const visited=new Set();
    while(id&&!visited.has(id)){
      visited.add(id);const style=styleMap.get(id);
      for(const name of [id,attr(child(style,'name'),'val')]){
        if(/^(caption|図表番号)$/i.test(name))return 'caption';
        if(/^(heading|見出し)\s*[3-9]$/i.test(name))return 'subheading';
        if(/^(heading|見出し)\s*[1-9]$/i.test(name))return 'heading';
        if(/^(title|表題|タイトル)$/i.test(name))return 'title';
      }
      if(child(child(style,'pPr'),'outlineLvl')&&+attr(child(child(style,'pPr'),'outlineLvl'),'val')<9)return 'heading';
      id=attr(child(style,'basedOn'),'val');
    }
    return 'text';
  }
  const parts=[];let title='',lastPhoto=null;
  const mimeTypes=new Map((types?all(types,'Default'):[]).map(t=>[attr(t,'Extension').toLowerCase(),attr(t,'ContentType')]));
  async function photo(node){
    const ref=relationships.get(attr(node,'embed')||attr(node,'id'));
    const target=attr(ref,'Target');
    if(!target||attr(ref,'TargetMode')==='External')throw Error('リンク画像はWordに埋め込んでから取り込んでください。');
    const path=decodeURIComponent(new URL(target,'https://package.invalid/word/document.xml').pathname.slice(1));
    const entry=zip.file(path),name=path.split('/').pop(),type=mimeTypes.get(name.split('.').pop().toLowerCase());
    if(!entry||!['image/jpeg','image/png','image/gif','image/webp','image/bmp'].includes(type))throw Error('画像「'+name+'」を読み込めません。WordでPNGまたはJPEGにしてお試しください。');
    return {kind:'photo',key:crypto.randomUUID(),file:new File([await entry.async('uint8array')],name,{type}),caption:''};
  }
  for(const p of body.children){
    if(p.localName==='sectPr')continue;
    if(p.localName!=='p')throw Error('段落以外の要素（表など）を含む文書です。本文と写真の原稿にしてから取り込んでください。');
    const props=child(p,'pPr'),kind=role(attr(child(props,'pStyle'),'val'));
    const eligible=lastPhoto;let html='',text='',mixed=false;
    function flush(){
      if(text){parts.push({kind:['heading','subheading'].includes(kind)?kind:'text',html});html='';text='';lastPhoto=null;}
    }
    async function walk(node,bold=false,href=''){
      switch(node.localName){
        case 'pPr':case 'rPr':case 'del':case 'instrText':case 'fallback':case 'Fallback':return;
        case 'r':{
          const b=child(child(node,'rPr'),'b');
          if(b)bold=!['0','false','off'].includes(attr(b,'val'));
          break;
        }
        case 'hyperlink':{
          const raw=attr(relationships.get(attr(node,'id')),'Target');
          if(/^https?:\/\//i.test(raw))href=raw;
          break;
        }
        case 't':case 'tab':case 'br':case 'cr':{
          const t=node.localName==='t'?node.textContent:node.localName==='tab'?'\t':'\n';
          let h=t==='\n'?'<br>':esc(t);if(bold)h='<strong>'+h+'</strong>';
          if(href)h='<a href="'+esc(href)+'">'+h+'</a>';
          text+=t;html+=h;return;
        }
        case 'imagedata':case 'blip':
          flush();lastPhoto=await photo(node);parts.push(lastPhoto);mixed=true;return;
      }
      for(const el of node.children)await walk(el,bold,href);
    }
    await walk(p);
    if(!mixed&&text.trim()&&eligible&&(kind==='caption'||(automatic&&kind==='text'&&!child(props,'numPr')))){
      eligible.caption=text;lastPhoto=null;
    }else if(!mixed&&kind==='title'&&!title&&!parts.length){
      title=text;lastPhoto=null;
    }else if(text){flush();}
    else if(!mixed){parts.push({kind:'text',html:''});lastPhoto=null;}
  }
  return {title:title||file.name.replace(/\.docx$/i,''),parts};
};
