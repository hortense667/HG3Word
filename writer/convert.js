globalThis.asciiWriterFormat = (() => {
  const picture = /^\{(p|pn|p2|pn2|pp)\}(.*)$/;
  const key = s => s.trim().toLowerCase();
  const attr = s => s.replace(/&/g,'&amp;').replace(/"/g,'&quot;');
  const newTabAttributes = ' target="_blank" rel="noopener"';
  function imageInNewTab(anchor) {
    const target = /\s+target\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i;
    const rel = /\s+rel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;
    let tag = anchor.replace(target, '');
    if (!rel.test(tag)) return tag.replace(/>$/, newTabAttributes + '>');
    tag = tag.replace(rel, (_, double, single, bare) => {
      const tokens = (double ?? single ?? bare).split(/\s+/).filter(Boolean);
      if (!tokens.some(token => token.toLowerCase() === 'noopener')) tokens.push('noopener');
      return ' rel="' + tokens.join(' ') + '"';
    });
    return tag.replace(/>$/, ' target="_blank">');
  }
  function lines(text) {
    const data = text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').split('\n');
    if (data.at(-1)==='') data.pop();
    return data;
  }
  function pendingPhotos(line) {
    const match=picture.exec(line);
    if(!match)return [];
    const fields=[''];
    for(let i=0;i<match[2].length;i++){
      const c=match[2][i], next=match[2][i+1];
      if(c==='\\' && [';','\\','n'].includes(next)){
        fields[fields.length-1]+=next==='n'?'\n':next;i++;
      }else if(c===';')fields.push('');
      else fields[fields.length-1]+=c;
    }
    const count=match[1].endsWith('2')?2:1;
    return Array.from({length:count},(_,i)=>({name:fields[i]||'',caption:fields[count+i]||'',
      url:fields[2*count+i]||'',newtab:fields[3*count+i]==='newtab',alt:fields[4*count+i]||''}));
  }
  function photoReference(photo) {
    const fields=[photo.name,photo.caption,photo.url,photo.newtab?'newtab':'',photo.alt];
    while(fields.length && !fields.at(-1))fields.pop();
    return '{p}'+fields.map(s=>s.replaceAll('\\','\\\\').replaceAll(';','\\;').replaceAll('\n','\\n')).join(';');
  }
  function refs(text) {
    const names=new Set();
    let quoting=false,end=null;
    for (const line of lines(text)) {
      if(end){if(line===end)end=null;continue;}
      const start=!quoting && startBlock.exec(line);
      if(start){end='{'+start[1]+'-}';continue;}
      if(line==='{quote+}')quoting=true;
      if(quoting){if(line==='{quote-}')quoting=false;continue;}
      const m=picture.exec(line);
      if (m) for(const name of m[2].split(';').slice(0,m[1].endsWith('2')?2:1)) names.add(key(name));
    }
    return [...names];
  }
  function renderImage(kind,args,images) {
    const pair=kind.endsWith('2'), linked=!kind.startsWith('pn');
    function one(i) {
      const name=key(args[i]||''), item=images.get(name);
      if (!item) throw Error('画像が未登録です：'+name);
      const caption=args[(pair?2:1)+i]||'';
      let img=item.img;
      if(pair||kind==='pp') img=img.replace(/width="596"/,'width="282"');
      let markup=img;
      const url=(args[(pair?4:2)+i]||'').trim();
      if(linked || url) {
        const anchor=url?item.anchor.replace(/\shref\s*=\s*(?:"[^"]*"|'[^']*')/i,()=> ' href="'+attr(url)+'"'):item.anchor;
        const newTab=key(args[(pair?6:3)+i]||'')==='newtab';
        markup=(newTab?imageInNewTab(anchor):anchor)+img+'\n</a>';
      }
      return markup+'\n<p class="caption">'+caption+'</p>';
    }
    if(!pair)return '<!--  画像が1つの場合  -->\n<div class="photo single">'+(linked?'\n':'')+one(0)+'\n</div>';
    return '<!--  画像が2つの場合  -->\n<div class="photo">\n<div class="rows2">\n'+one(0)+'\n<p class="copyright"></p>\n</div>\n<div class="rows2">'+(linked?'\n':'')+one(1)+'\n</div>\n</div>';
  }
  // Paragraph markup matches the existing CMS body style for hand-written lists.
  function isBullet(line){
    if(/<br\s*\/?\s*>/i.test(line))return false;
    const middleDot=/^・(?![・.．…])\s*\S/u;
    // Require a space after a numeric full stop to distinguish decimals and versions.
    const numbered=/^(?:[0-9０-９]{1,3}[.．][ \t　]+|(?:\([0-9０-９]{1,3}\)|（[0-9０-９]{1,3}）|[0-9０-９]{1,3}[)）]|[①-⑳])[ \t　]*)\S/u;
    const letter=/^(?:[a-zA-Zａ-ｚＡ-Ｚ][.．][ \t　]+|(?:\([a-zA-Z]\)|（[a-zA-Zａ-ｚＡ-Ｚ]）|[a-zA-Zａ-ｚＡ-Ｚ][)）])[ \t　]*)\S/u;
    return middleDot.test(line) || numbered.test(line) || letter.test(line);
  }
  function markdownLink(value){
    const m=/^\[([^\]<>&]+)\]\((https?:\/\/[^\s<>"()]+)\)$/.exec(value);
    return m?'<a href="'+m[2].replace(/&(?!amp;)/g,'&amp;')+'">'+m[1]+'</a>':'';
  }
  function overviewField(value){
    const split=value.search(/[：:]/)+1,label=value.slice(0,split),body=value.slice(split).trim();
    const md=markdownLink(body);
    if(md)return label+md;
    if(/^https?:\/\/[^\s<>"']+$/i.test(body)){
      const url=body.replace(/&(?!amp;)/g,'&amp;');
      return label+'<a href="'+url+'">'+url+'</a>';
    }
    return value;
  }
  function groupBullets(rows,join=()=>{}) {
    const out=[];
    let items=[];
    function flush(){if(items.length){out.push('<p>'+items.join('<br>')+'</p>');items=[];}}
    for(let i=0;i<rows.length;i++){
      const row=rows[i];
      const field=/^(?:■[ \t　]*)?[^\s■<:：]{1,24}[ \t　]*[：:](?!\/\/)/u;
      const first=row.inline||'';
      const markedField=first.startsWith('■') && field.test(first);
      const heading=!markedField && /^■[ \t　]*\S/u.test(first) && (field.test(rows[i+1]?.inline||'') || /^■/.test(rows[i+1]?.inline||''));
      if(heading || markedField){
        flush();
        const info=heading?['<strong>'+first+'</strong>']:[overviewField(first)];
        while(i+1<rows.length){
          const value=rows[i+1].inline||'';
          if(field.test(value))info.push(overviewField(value));
          else if(/^■/.test(value))info.push('<strong>'+value+'</strong>');
          else if(/^[ \t　]*(?:[0-9０-９]{2,4}年)?[0-9０-９]{1,2}月[0-9０-９]{1,2}日/u.test(value))info.push(value);
          else if(/^<a\s[^>]+>.*<\/a>$/i.test(value))info.push(value);
          else if(markdownLink(value.trim()))info.push(markdownLink(value.trim()));
          else break;
          join(i);i++;
        }
        out.push('<p>'+info.join('<br>')+'</p>');continue;
      }
      if(row.bullet){if(i && rows[i-1].bullet)join(i-1);items.push(row.html);}
      else if(!row.spacer || !items.length){flush();out.push(row.html);}
    }
    flush();return out;
  }

  function video(value){
    let u;
    try{u=new URL(value.trim());}catch{throw Error('動画のURLを確認してください。');}
    if(!['http:','https:'].includes(u.protocol))throw Error('動画にはHTTPまたはHTTPSのURLを指定してください。');
    const host=u.hostname.toLowerCase().replace(/^www\./,'');
    const id=host==='youtu.be'?u.pathname.slice(1):
      ['youtube.com','m.youtube.com','youtube-nocookie.com'].includes(host)?
        (u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)\/?$/)?.[1]):null;
    if(!/^[\w-]{11}$/.test(id||''))return {embed:u.href};
    const embed=new URL('https://www.youtube.com/embed/'+id);
    for(const [key,val] of u.searchParams)if(key!=='v')embed.searchParams.set(key,val);
    return {id,embed:embed.href,url:'https://www.youtube.com/watch?v='+id+(embed.search?'&'+embed.search.slice(1):'')};
  }
  function quotation(source){
    const rows=source.split('\n');
    if(rows.shift()!=='{quote+}'||rows.pop()!=='{quote-}')throw Error('引用は {quote+} と {quote-} で囲んでください。');
    const credit=rows.at(-1)?.startsWith('{source}')?rows.pop().slice(8):'';
    if(!rows.some(line=>line.trim()))throw Error('引用本文を入力してください。');
    return {rows,credit};
  }
  function appendQuotation(parent,rows,credit){
    const doc=parent.ownerDocument,quote=doc.createElement('blockquote'),p=doc.createElement('p');
    rows.forEach((row,index)=>{if(index)p.append(doc.createElement('br'));p.append(row);});
    quote.append(p);parent.append(quote);
    if(credit){const source=doc.createElement('p');source.textContent='出典：'+credit;parent.append(source);}
  }
  const quoteEscape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');

  // Blocks whose contents are literal, including original code whitespace.
  const startBlock=/^\{(ul|ol|code)\+\}$/;
  function readBlock(source){
    const rows=source.split('\n'),match=startBlock.exec(rows[0]);
    if(!match)return null;
    const type=match[1],end='{'+type+'-}';
    if(rows.at(-1)!==end)throw Error('終了行 '+end+' がありません。');
    return {type,body:rows.slice(1,-1).map(row=>row.replace(new RegExp('^\\\\(?=\\\\|\\{'+type+'-\\}$)'),'')).join('\n')};
  }
  function writeBlock(type,body){
    const end='{'+type+'-}';
    return ['{'+type+'+}',...body.split('\n').map(row=>row.startsWith('\\')||row===end?'\\'+row:row),end].join('\n');
  }
  function listInline(text){
    const token=/\{(?:bold|b) ([^{}]+)\}|\{link (newtab\s+)?(https?:\/\/[^\s;{}<>"]+);([^{}]+)\}/gi;
    let html='',offset=0;
    for(const match of text.matchAll(token)){
      html+=quoteEscape(text.slice(offset,match.index));
      if(match[1])html+='<strong>'+quoteEscape(match[1])+'</strong>';
      else{
        let url;
        try{url=embedURL(match[3]);}catch{}
        html+=url?'<a href="'+attr(url)+'"'+(match[2]?newTabAttributes:'')+'>'+quoteEscape(match[4])+'</a>':quoteEscape(match[0]);
      }
      offset=match.index+match[0].length;
    }
    return html+quoteEscape(text.slice(offset));
  }
  function blockHTML({type,body},cms=false){
    if(type==='code')return '<pre class="src"><code>'+quoteEscape(body)+'</code></pre>';
    const roots=[],parents=[];
    for(const row of body.split('\n')){
      if(!row.trim())continue;
      const indent=row.match(/^[ \t]*/)[0],level=Math.floor(indent.replaceAll('\t','  ').length/2);
      if(level>parents.length)throw Error('リストの字下げは、直前の項目から1段ずつ増やしてください。');
      const item={text:row.slice(indent.length),children:[]};
      (level?parents[level-1].children:roots).push(item);
      parents.length=level;parents.push(item);
    }
    if(!roots.length)throw Error('リストに項目を入力してください。');
    if(cms){
      const lines=[];
      function append(items,level){
        items.forEach((item,i)=>{
          const marker=type==='ol'?(i+1)+'. ':'・';
          lines.push('　'.repeat(level)+marker+listInline(item.text));
          append(item.children,level+1);
        });
      }
      append(roots,0);
      return '<p>'+lines.join('<br>')+'</p>';
    }
    const render=items=>'<'+type+'>'+items.map(item=>'<li><p>'+listInline(item.text)+'</p>'+(item.children.length?render(item.children):'')+'</li>').join('')+'</'+type+'>';
    return render(roots);
  }
  function embedURL(value){
    let u;try{u=new URL(value.trim());}catch{}
    if(!u||!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('埋め込みには公開用のHTTPまたはHTTPSのURLを指定してください。');
    return u.href;
  }
  function convert(text,images) {
    let paragraphs=true,column=false,source=false;
    let rawDepth=0,comment=false,quote=null;
    let literal=null,end='';
    const rows=lines(text).map((line,n)=>{
      const start=!quote&&!rawDepth&&!comment&&startBlock.exec(line);
      if(literal||start){
        if(!literal){literal=[];end='{'+start[1]+'-}';}
        literal.push(line);
        if(line!==end)return null;
        const html=blockHTML(readBlock(literal.join('\n')),true);literal=null;
        return {html};
      }
      line=line.trimEnd();
      if(quote || (!source && !rawDepth && !comment && line==='{quote+}')){
        if(!quote)quote=[];
        quote.push(line);
        if(line!=='{quote-}')return {html:''};
        const {rows,credit}=quotation(quote.join('\n'));quote=null;
        return {html:'<blockquote style="margin-bottom:1em"><p>'+rows.map(quoteEscape).join('<br>')+'</p>'+(credit?'<footer>出典：<cite>'+quoteEscape(credit)+'</cite></footer>':'')+'</blockquote>'};
      }
      if(!source && !rawDepth && !comment && line.startsWith('{pdf}'))throw Error('ASCII CMSはPDF添付に未対応です：'+line.slice(5));
      const inRaw=rawDepth>0 || comment;
      const tags=line.match(/<!--|-->|<\/?(?:p|ul|ol|li|pre|code|table|div|blockquote|script|style)\b[^>]*>/gi)||[];
      for(const t of tags){
        if(t==='<!--'){comment=true;continue;}
        if(t==='-->'){comment=false;continue;}
        if(!comment)rawDepth=Math.max(0,rawDepth+(t.startsWith('</')?-1:t.endsWith('/>')?0:1));
      }
      const bullet=paragraphs && !source && !inRaw && !tags.length && isBullet(line);
      const spacer=!inRaw && !source && paragraphs && !line.trim();
      const match=/^\{([^}]+)\}(.*)$/.exec(line);
      const tag=match?.[1], tail=match?.[2]||'';
      if(picture.test(line)) {
        try{line=renderImage(tag,tail.split(';'),images)}catch(e){throw Error((n+1)+'行目：'+e.message)}
      } else switch(tag){
        case 'c on':case 'c off': paragraphs=tag==='c on';line='';break;
        case 'h2':case 'h3':line='<'+tag+'>'+tail+'</'+tag+'>';break;
        case 'hr':case 'page':line='<hr class="page" data-content="改ページ" /><!--next<'+tail+'>next-->';break;
        case 'jump':{const [page,...title]=tail.split(';');line='<a href="./'+attr(page)+'/"><strong>'+title.join(';')+'</strong></a>';break;}
        case 'line':line='<hr />';break;
        case 'blank':line='<br/>';break;
        case 'embed':{
          const url=embedURL(tail);
          return {html:'<p><a href="'+attr(url)+'">'+quoteEscape(url)+'</a></p>'};
        }
        case 'm':line='<p align="center"><iframe allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowfullscreen="" frameborder="0" height="315" src="'+attr(video(tail).embed)+'" width="560"></iframe></p>';break;
        case 'c+':column=true;line='<div class="column"><h2>'+tail+'</h2><p></p>';break;
        case 'c-':column=false;line='<p></p></div>'+tail;break;
        case 'code+':source=true;line='<pre class="src"><code>';break;
        case 'code-':source=false;line='</code></pre>';break;
        case 'anno+':line='<h2>注釈</h2><ol start="'+attr(tail||'1')+'">';break;
        case 'anno=':line=tail.replace(/^([^;]+);(.*)$/,'<li id="fn$1">$2<a href="#fnref$1">&#8617;</a></li>');break;
        case 'anno-':line='</ol>';break;
        default:
          if(bullet)break;
          if(!source && line.startsWith('#'))line='';
          else if(paragraphs && /^[　「]/.test(line))line='<p>'+line+'</p>';
          else if(paragraphs && /^(==|＝＝)/.test(line))line='<p><strong>――'+line.replace(/==|＝＝/g,'')+'</strong></p>';
          else if(paragraphs && /^\/[^/]*\//.test(line))line=line.replace(/^\/([^/]*)\/(.*)$/,'<p><strong>$1</strong>$2</p>');
          else if(paragraphs && !source && /^([^=＝{}<>\/　\s][^=＝{}<>\/。！？\n]{0,39}?)(?:==|＝＝)(.+)$/.test(line))line=line.replace(/^([^=＝{}<>\/　\s][^=＝{}<>\/。！？\n]{0,39}?)(?:==|＝＝)(.+)$/,'<p><strong>$1</strong>　$2</p>');
          else if(column||source)line=line.replace(/^ {2,}/,s=>' '.repeat(s.length%2)+'&#8194;'.repeat(s.length-s.length%2));
      }
      const html=line.replace(/\{link (newtab\s+)?([^;{}]*);([^}]*)\}/g,
        (_, option, url, label) => '<a href="'+url+'"'+(option?newTabAttributes:'')+'>'+label+'</a>')
        .replace(/\{(?:bold|b) ([^}]*)\}/g,'<strong>$1</strong>')
        .replace(/\{anno ([^}]*)\}/g,'<a href="#fn$1" class="footnoteRef" id="fnref$1"><sup>※$1</sup></a>');
      return {html,bullet,spacer,inline:paragraphs && !source && !inRaw && !tags.length && (!tag || tag.startsWith('link '))?html:null};
    });
    if(literal)throw Error('終了行 '+end+' がありません。');
    if(quote)throw Error('引用の終了 {quote-} がありません。');
    const out=groupBullets(rows.filter(Boolean));
    return out.length?out.join('\n')+'\n':'';
  }
  return {photoReference,pendingPhotos,appendQuotation,readBlock,writeBlock,blockHTML,embedURL,video,quotation,renderImage,key,convert,refs,groupBullets,isBullet};
})();
