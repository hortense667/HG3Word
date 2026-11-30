// Render only the current article. History and editor metadata never enter a public package.
globalThis.writerPublish=(()=>{
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const safe=s=>Array.from(String(s||'原稿').replace(/[<>:"/\\|?*\x00-\x1f#%]/g,'_')).slice(-90).join('').replace(/[. ]+$/,'')||'原稿';
  function url(s){try{const u=new URL(s);return ['http:','https:'].includes(u.protocol)?u.href:'';}catch{return '';}}
  function inline(html,mode){
    const t=document.createElement('template');t.innerHTML=html||'';
    function read(n){
      if(n.nodeType===3)return mode==='html'?esc(n.data):n.data;
      const v=Array.from(n.childNodes,read).join('');
      if(n.nodeName==='BR')return mode==='html'?'<br>':'\n';
      if(['STRONG','B'].includes(n.nodeName))return mode==='html'?'<strong>'+v+'</strong>':mode==='md'?'**'+v+'**':v;
      if(n.nodeName==='A'){
        const dest=url(n.getAttribute('href'));if(dest)return mode==='html'?'<a href="'+esc(dest)+'">'+v+'</a>':mode==='md'?'['+v+'](<'+dest+'>)':v+'（'+dest+'）';
      }
      return v;
    }
    return read(t.content);
  }
  function render(d){
    const html=[],post=[],plain=[],md=[],files=[];
    function add(h,t,m=t,p=h){html.push(h);post.push(p);plain.push(t);md.push(m);}
    let image=0,attachment=0;
    function asset(p,isPhoto){
      const number=String(isPhoto?++image:++attachment).padStart(3,'0');
      const name=safe(p.file?.name||p.filename||p.label);
      const path=(isPhoto?'images/':'files/')+number+'_'+name;
      files.push({path,file:p.file});
      const ref=path.split('/').map(encodeURIComponent).join('/');
      const caption=p.caption||'', label='【'+(isPhoto?'画像':'添付')+number+'】';
      const dest=url(p.url),img='<img src="'+esc(ref)+'" alt="'+esc(p.alt||caption)+'">';
      const figure=isPhoto?'<figure>'+(dest?'<a href="'+esc(dest)+'">'+img+'</a>':img)+(caption?'<figcaption>'+esc(caption)+'</figcaption>':'')+'</figure>':'<p><a download href="'+esc(ref)+'">'+esc(name)+'</a></p>';
      const description=[label,caption||(!isPhoto?name:''),dest].filter(Boolean).join('\n');
      add(figure,description,[label+' '+name,caption,dest].filter(Boolean).join('\n'),'<p>'+esc(description).replaceAll('\n','<br>')+'</p>');
    }
    if(d.cover?.file||d.cover?.asset)asset(d.cover,true);
    for(const p of d.parts){
      if(['text','heading','subheading'].includes(p.kind)){
        const tag={text:'p',heading:'h2',subheading:'h3'}[p.kind];
        add('<'+tag+'>'+inline(p.html,'html')+'</'+tag+'>',inline(p.html,'txt'),({text:'',heading:'## ',subheading:'### '})[p.kind]+inline(p.html,'md'));
      }else if(p.kind==='photo'||p.kind==='attachment')asset(p,p.kind==='photo');
      else if(p.kind==='legacy'){
        const source=p.source||'';
        try{
          const pending=asciiWriterFormat.pendingPhotos(source);
          if(pending.length){
            for(const slot of pending){
              const label=['【写真をあとで追加】',slot.name,slot.caption].filter(Boolean).join(' ');
              add('<p>'+esc(label)+'</p>',label);
            }
            continue;
          }
          const block=asciiWriterFormat.readBlock(source);
          if(block){
            const {type,body}=block;
            const m=type==='code'?'    '+body.replaceAll('\n','\n    '):body.split('\n').map(line=>line.replace(/^(\s*)/,'$1'+(type==='ol'?'1. ':'- '))).join('\n');
            add(asciiWriterFormat.blockHTML(block),body,m);
          }else if(source.startsWith('{quote+}')){
            const {rows,credit}=asciiWriterFormat.quotation(source);const body=rows.join('\n');
            add('<blockquote>'+esc(body).replaceAll('\n','<br>')+'</blockquote><p>'+esc(credit)+'</p>',[body,credit].filter(Boolean).join('\n'),rows.map(x=>'> '+x).join('\n')+'\n'+credit);
          }else if(/^\{(?:m|embed|pdf)\}/.test(source)&&url(source.replace(/^\{[^}]+\}/,''))){
            const link=url(source.replace(/^\{[^}]+\}/,''));add('<p><a href="'+esc(link)+'">'+esc(link)+'</a></p>',link);
          }else add('<pre>'+esc(source)+'</pre>',source);
        }catch{add('<pre>'+esc(source)+'</pre>',source);}
      }else if(p.kind==='rule'||p.kind==='page')add('<hr>','――','---');
      else if(p.kind==='boxStart')add('<aside><strong>'+esc(p.label)+'</strong>',p.label||'');
      else if(p.kind==='boxEnd')add('</aside>','');
      else if(p.kind==='blank')add('<p><br></p>','');
    }
    const title=d.title||'無題';
    return {title,files,post:post.join('\n'),body:plain.join('\n\n'),txt:[title,...plain].join('\n\n')+'\n',md:['# '+title,...md].join('\n\n')+'\n',
      site:'<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+'</title><style>body{max-width:48em;margin:3em auto;padding:0 1.2em;font:17px/1.9 system-ui;color:#232522;overflow-wrap:anywhere}img{max-width:100%;height:auto}figure{margin:2em 0}figcaption{font-size:.88em}pre{white-space:pre-wrap}@media print{body{margin:0;max-width:none}figure{break-inside:avoid}h1,h2,h3{break-after:avoid}}aside,blockquote{border-left:3px solid #999;padding-left:1em}</style><main><h1>'+esc(title)+'</h1>'+html.join('\n')+'</main></html>'};
  }
  function download(blob,name){
    const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),60000);
  }
  async function output(d,mode){
    const r=render(d),name=safe(r.title);
    if(mode==='tagged'){download(new Blob([writerSikuli.encode(d).body],{type:'text/plain;charset=utf-8'}),name+'_タグ付き.txt');return;}
    if(mode==='copy'){
      await navigator.clipboard.write([new ClipboardItem({'text/plain':new Blob([r.body],{type:'text/plain'}),'text/html':new Blob([r.post],{type:'text/html'})})]);return;
    }
    if(mode==='md'||mode==='txt'){download(new Blob([r[mode]],{type:'text/plain;charset=utf-8'}),name+'.'+mode);return;}
    const zip=new JSZip();
    if(mode==='site'){zip.file('index.html',r.site);zip.file('.nojekyll','');}
    else{zip.file('本文.txt',r.body);zip.file('本文.html','<!doctype html><meta charset="utf-8">'+r.post);}
    for(const {file,path} of r.files){
      if(!file)throw Error('素材を読み込めません：'+path);
      zip.file(path,await file.arrayBuffer());
    }
    download(await zip.generateAsync({type:'blob'}),name+(mode==='site'?'_サイト':'_投稿セット')+'.zip');
  }
  return {render,output};
})();
