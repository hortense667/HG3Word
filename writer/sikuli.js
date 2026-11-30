// Editable working file. Archived photos retain their asset and CMS identities.
globalThis.writerSikuli=(()=>{
  const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const entities=s=>s.replace(/&(amp|lt|gt|quot);/g,(_,k)=>({amp:'&',lt:'<',gt:'>',quot:'"'})[k]);
  const dialogue=/^([^=＝{}<>\/　\s][^=＝{}<>\/。！？\n]{0,39}?)(?:==|＝＝)(.+)$/u;
  function plain(s){
    return s.replace(/<a href="([^"]+)"( target="_blank" rel="noopener")?>([^<{}]*)<\/a>/g,(_,url,opt,label)=>'{link '+(opt?'newtab ':'')+url+';'+label+'}')
      .replace(/<strong>([^<{}]+)<\/strong>/g,'{b $1}');
  }
  function markup(s){
    return s.split(/(\{(?:bold|b) [^{}]*\}|\{link (?:newtab )?https?:\/\/[^;{}]+;[^{}]*\}|<br>|<strong>|<\/strong>|<\/a>|<a href="https?:\/\/[^"<>]*"(?: target="_blank" rel="noopener")?>)/g).map((v,i)=>{
      if(!(i%2))return esc(entities(v));
      if(v.startsWith('{link ')){const [,tab,url,label]=/^\{link (newtab )?([^;]+);(.*)\}$/.exec(v);return '<a href="'+esc(entities(url))+'"'+(tab?' target="_blank" rel="noopener"':'')+'>'+esc(entities(label))+'</a>';}
      if(v.startsWith('{'))return '<strong>'+esc(entities(v.slice(v.indexOf(' ')+1,-1)))+'</strong>';
      return v;
    }).join('');
  }
  function photoLine(p){
    const values=[p.file.name,p.caption||'',p.url||'',p.newtab?'newtab':'',p.alt||''];
    while(values.at(-1)==='')values.pop();
    return '{p}'+values.map(v=>v.replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/\r?\n/g,'\\n')).join(';');
  }
  function encode(d){
    const lines=['# '+d.title];
    for(const p of d.parts){
      if(p.cursorGap)lines.push(...p.cursorGap.split('\n').slice(0,-1));
      if(['text','heading','subheading'].includes(p.kind)){
        let value=plain(p.html).replace(/\r?\n/g,'<br>');
        if(p.kind!=='text')value=(p.kind==='heading'?'{h2}':'{h3}')+value;
        else if(/^(?:\\|#|\{[^}]+\}|==|＝＝|\/)/.test(value)&&!/^\{(?:b |bold |link )/.test(value)||dialogue.test(value))value='\\'+value;
        const speech=p.kind==='text' && /^<strong>([^<>&]+)<\/strong>　(.+)$/.exec(p.html);
        if(speech && dialogue.test(speech[1]+'=='+speech[2]))value=speech[1]+'=='+plain(speech[2]);
        lines.push(value);
      }else if(p.kind==='attachment')lines.push('{attach}'+p.key+' '+p.file.name);
      else if(p.kind==='photo')lines.push(photoLine(p));
      else if(p.kind==='legacy' && (/^\{(?:m|pdf|embed)\}[^\n]*$/.test(p.source)||/^\{(ul|ol|code)\+\}\n[\s\S]*\n\{\1-\}$/.test(p.source)||/^\{quote\+\}\n[\s\S]*\n\{quote-\}$/.test(p.source)))lines.push(p.source);
      else if(p.kind==='legacy')lines.push('#@旧記法開始',...p.source.split('\n').map(l=>l.replace(/^(#@|\\)/,'\\$1')),'#@旧記法終了');
      else lines.push(({blank:'{blank}',rule:'{line}',page:'{page}',boxStart:'{c+}'+(p.label||''),boxEnd:'{c-}'})[p.kind]);
    }
    return {body:lines.join('\n')+'\n'+(d.cursorTail||'')};
  }
  async function signature(d){
    const keys=d.parts.filter(p=>p.kind==='photo').map(p=>p.key);
    const buf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([d.uid,encode(d).body,keys])));
    return [...new Uint8Array(buf)].map(x=>x.toString(16).padStart(2,'0')).join('');
  }
  function decode(body,d){
    const lines=body.replace(/\r\n?/g,'\n').split('\n');if(lines.at(-1)==='')lines.pop();
    if(!lines[0]?.startsWith('# '))throw Error('先頭の「# タイトル」行を確認してください。');
    const title=lines.shift().slice(2),parts=[],photos=d.parts.filter(p=>p.kind==='photo'),used=new Set();
    let gap='';
    function add(p){
      const part={...p};delete part.cursorGap;
      if(gap)part.cursorGap=gap;
      parts.push(part);gap='';
    }
    function legacy(source){add({kind:'legacy',source});}
    for(let i=0;i<lines.length;i++){
      const l=lines[i];let m;
      if(!l.trim()){gap+=l+'\n';continue;}
      if(l==='#@旧記法開始'){
        const end=lines.indexOf('#@旧記法終了',i+1);if(end<0)throw Error('旧記法の終了行がありません。');
        legacy(lines.slice(i+1,end).map(v=>v.replace(/^\\(?=#@|\\)/,'')).join('\n'));i=end;continue;
      }
      if(/^\s*<p(?:\s[^>]*)?>/i.test(l)){
        const end=lines.findIndex((v,j)=>j>=i && /<\/p\s*>/i.test(v));
        if(end>=i){legacy(lines.slice(i,end+1).join('\n'));i=end;continue;}
      }
      if(l.startsWith('{attach}')){
        const match=d.parts.find(p=>p.kind==='attachment'&&l==='{attach}'+p.key+' '+p.file.name);
        if(!match)throw Error('添付ファイルの参照行を確認してください。');
        add({...match});continue;
      }
      if(l.startsWith('{p}')){
        // Split on unescaped semicolons, including an empty caption before a URL.
        const vals=[''];for(let j=3;j<l.length;j++){const c=l[j];if(c==='\\' && /[;\\]/.test(l[j+1]||'!'))vals[vals.length-1]+=l[++j];else if(c==='\\' && l[j+1]==='n' && vals.length===2){vals[1]+='\n';j++;}else if(c===';')vals.push('');else vals[vals.length-1]+=c;}
        const [name,caption='',url='',tab='',alt='']=vals;
        const p=photos.find(p=>p.file.name===name&&!used.has(p));
        if(!p){legacy(l);continue;}
        if(vals.length>5 || (tab && tab!=='newtab') || (url && !/^https?:\/\//i.test(url)))throw Error((i+2)+'行目の写真指定を確認してください。');
        used.add(p);add({...p,alt,caption,url,newtab:tab==='newtab'});continue;
      }
      if((m=/^\{(ul|ol|code)\+\}$/.exec(l))){
        const close='{'+m[1]+'-}',end=lines.indexOf(close,i+1);
        if(end<0)throw Error('終了行 '+close+' がありません。');
        legacy(lines.slice(i,end+1).join('\n'));i=end;continue;
      }
      if(l.startsWith('{embed}')){legacy(l);continue;}
      if((m=/^\{(code\+|c off|anno\+)\}/.exec(l))){
        const close={'code+':'{code-}','c off':'{c on}','anno+':'{anno-}'}[m[1]],end=lines.findIndex((v,j)=>j>i&&v.startsWith(close));
        const last=end<0?lines.length-1:end;legacy(lines.slice(i,last+1).join('\n'));i=last;continue;
      }
      if(l==='{quote+}'){
        const end=lines.indexOf('{quote-}',i+1);if(end<0)throw Error('引用の終了 {quote-} がありません。');
        legacy(lines.slice(i,end+1).join('\n'));i=end;continue;
      }
      if(l.startsWith('{pdf}')){legacy(l);continue;}
      if(l.startsWith('{h3}')){add({kind:'subheading',html:markup(l.slice(4))});continue;}
      if(l.startsWith('{h2}')){add({kind:'heading',html:markup(l.slice(4))});continue;}
      if(l.startsWith('{c+}')){add({kind:'boxStart',label:l.slice(4)});continue;}
      const kind={'{blank}':'blank','{line}':'rule','{page}':'page','{hr}':'page','{c-}':'boxEnd'}[l];
      if(typeof kind==='string'){add({kind});continue;}
      if(/^\{(?:pn2?|pp|p2|h3|hr|page|blank|m|jump|anno[=+-]|code[+-]|c (?:on|off))\}|^#/.test(l)){legacy(l);continue;}
      let html;
      if(l.startsWith('\\'))html=markup(l.slice(1));
      else if((m=dialogue.exec(l)))html='<strong>'+esc(entities(m[1]))+'</strong>　'+markup(m[2]);
      else if((m=/^(?:==|＝＝)(.*)$/.exec(l)))html='<strong>――'+markup(m[1])+'</strong>';
      else if((m=/^\/([^/]+)\/(.*)$/.exec(l)))html='<strong>'+esc(entities(m[1]))+'</strong>'+markup(m[2]);
      else html=markup(l);
      add({kind:'text',html});
    }
    if(used.size!==photos.length)throw Error('元の写真の {p} 行が見つかりません。ファイル名を確認してください。');
    return {...d,title,parts,cursorTail:gap};
  }
  return {encode,decode,signature};
})();
