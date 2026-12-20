// 文体変更パターン：学習をオンにしてからオフにするまでの原稿の直し方を覚え、「校正・書き換え」で使う。
globalThis.writerStyle=(()=>{
  const KIND='文体変更パターン',LEARN='writerStyleLearning:';
  const segmenter=new Intl.Segmenter('ja',{granularity:'sentence'});
  function sentences(lines){
    return lines.flatMap(line=>Array.from(segmenter.segment(line),s=>s.segment.trim()).filter(Boolean));
  }
  // 本文の段落だけを、装飾を除いた行の配列にする（見出し・写真・引用などは学習しない）。
  function lines(draft){
    return draft.parts.filter(p=>p.kind==='text').flatMap(p=>{
      const t=document.createElement('template');t.innerHTML=(p.html||'').replace(/<br\s*\/?>/gi,'\n');
      return t.content.textContent.split('\n').map(s=>s.trim()).filter(Boolean);
    });
  }
  function grams(s){
    const t=[...s.replace(/[\s、。「」『』（）()！？!?]/g,'')],map=new Map();
    if(t.length===1)map.set(t[0],1);
    for(let i=1;i<t.length;i++){const g=t[i-1]+t[i];map.set(g,(map.get(g)||0)+1);}
    return {map,size:Math.max(1,t.length-1),length:t.length};
  }
  function similar(a,b){
    let hit=0;for(const [g,n] of a.map)hit+=Math.min(n,b.map.get(g)||0);
    return 2*hit/(a.size+b.size);
  }
  // 変わっていない行を手がかりに、変わった範囲だけを取り出す。
  function gaps(a,b){
    let s=0,e=0;
    while(s<a.length&&s<b.length&&a[s]===b[s])s++;
    while(e<a.length-s&&e<b.length-s&&a[a.length-1-e]===b[b.length-1-e])e++;
    const x=a.slice(s,a.length-e),y=b.slice(s,b.length-e),w=y.length+1;
    const table=new Uint32Array((x.length+1)*w);
    for(let i=x.length-1;i>=0;i--)for(let j=y.length-1;j>=0;j--)
      table[i*w+j]=x[i]===y[j]?table[(i+1)*w+j+1]+1:Math.max(table[(i+1)*w+j],table[i*w+j+1]);
    const out=[];let i=0,j=0,old=[],now=[];
    const flush=()=>{if(old.length||now.length)out.push([old,now]);old=[];now=[];};
    while(i<x.length||j<y.length){
      if(i<x.length&&j<y.length&&x[i]===y[j]){flush();i++;j++;}
      else if(j>=y.length||(i<x.length&&table[(i+1)*w+j]>=table[i*w+j+1]))old.push(x[i++]);
      else now.push(y[j++]);
    }
    flush();return out;
  }
  // 漢字・カタカナ・英字を、話題が同じかどうかの目安にする。
  const words=s=>new Set(s.match(/[\p{Script=Han}\p{Script=Katakana}A-Za-z]/gu)||[]);
  const shared=(a,b)=>{const x=words(a);return [...words(b)].filter(c=>x.has(c)).length;};
  // 同じ場所で入れ替わった、似ていない文の組。同じ言葉を手がかりに分け、なければまとめて1組にする。
  function rewrites(gone,added){
    if(gone.length===added.length)return gone.map((before,i)=>({before,after:added[i],far:true}));
    const to=[];let from=0;
    for(const text of added){
      let best=-1,top=1;
      for(let i=from;i<gone.length;i++){const n=shared(gone[i],text);if(n>top){top=n;best=i;}}
      to.push(best);if(best>=0)from=best;
    }
    const before=gone.join(''),after=added.join('');
    if(to.every(i=>i<0))return before.length+after.length<=400?[{before,after,far:true}]:gone.map(v=>({before:v,after:''}));
    let last=to.find(i=>i>=0);const now=gone.map(()=>'');
    added.forEach((text,i)=>{if(to[i]>=0)last=to[i];now[last]+=text;});
    return gone.map((v,i)=>now[i]?{before:v,after:now[i],far:true}:{before:v,after:''});
  }
  // 文どうしを順番を保って対応付ける。1文を2文に分けた／2文を1文にまとめた直しも1組にする。
  function align(a,b){
    const n=a.length,m=b.length,w=m+1;
    const ga=a.map(grams),gb=b.map(grams);
    const ga2=a.slice(1).map((s,i)=>grams(a[i]+s)),gb2=b.slice(1).map((s,j)=>grams(b[j]+s));
    const best=new Float64Array((n+1)*w),move=new Uint8Array((n+1)*w);
    const band=n*m>90000?Math.max(60,Math.abs(n-m)+60):Infinity;
    for(let i=n;i>=0;i--)for(let j=m;j>=0;j--){
      if(i===n&&j===m)continue;
      let score=-1,way=0;
      const take=(v,k)=>{if(v>score){score=v;way=k;}};
      if(i<n)take(best[(i+1)*w+j],1);
      if(j<m)take(best[i*w+j+1],2);
      if(i<n&&j<m&&Math.abs(i-j)<=band){
        const one=similar(ga[i],gb[j]);
        if(one>=.25)take(one*(ga[i].length+gb[j].length)+best[(i+1)*w+j+1],3);
        if(j+1<m){const v=similar(ga[i],gb2[j]);if(v>=.4)take(v*(ga[i].length+gb2[j].length)+best[(i+1)*w+j+2],4);}
        if(i+1<n){const v=similar(ga2[i],gb[j]);if(v>=.4)take(v*(ga2[i].length+gb[j].length)+best[(i+2)*w+j+1],5);}
      }
      best[i*w+j]=score;move[i*w+j]=way;
    }
    const out=[];let i=0,j=0,gone=[],added=[];
    const flush=()=>{
      if(gone.length&&added.length)out.push(...rewrites(gone,added));
      else for(const v of gone)out.push({before:v,after:''});
      gone=[];added=[];
    };
    while(i<n||j<m){
      const way=move[i*w+j];
      if(way===1)gone.push(a[i++]);
      else if(way===2)added.push(b[j++]);
      else{
        flush();
        const di=way===5?2:1,dj=way===4?2:1;
        out.push({before:a.slice(i,i+di).join(''),after:b.slice(j,j+dj).join('')});i+=di;j+=dj;
      }
    }
    flush();return out;
  }
  function compare(old,now){
    const edits=[],kept=[];
    for(const [x,y] of gaps(old,now))for(const p of align(sentences(x),sentences(y))){
      if(p.before===p.after){if([...p.before].length>=10)kept.push(p.before);}
      else edits.push({...p,use:likely(p)});
    }
    return {edits,kept};
  }
  // 数字だけの訂正、文ごとの削除、別の話に差し替えた文は、はじめは外しておく。
  function likely(p){
    if(!p.after)return false;
    if(p.far)return shared(p.before,p.after)>=Math.max(1,Math.min(words(p.before).size,words(p.after).size)*.3);
    const bare=s=>s.normalize('NFKC').replace(/[0-9.,%]+/g,'#');
    return bare(p.before)!==bare(p.after);
  }
  // 媒体・連載ごとに記録する（置き場所は ai.js の writerSeriesStore）。
  const valid=p=>!!p&&typeof p.id==='string'&&typeof p.name==='string'&&Array.isArray(p.pairs);
  const load=store=>store.load(KIND,valid),update=(store,fn)=>store.update(KIND,valid,fn);
  function sample(list,limit,chars,size){
    const out=[];let used=0;
    for(const v of [...list].reverse()){
      const n=size(v);if(out.length>=limit)break;if(used+n>chars)continue;
      out.push(v);used+=n;
    }
    return out.reverse();
  }
  const example=p=>'- 前：'+p.before+'\n  後：'+(p.after||'（この文は削った）');
  function examples(pattern,small){
    const pairs=sample(pattern.pairs,small?8:40,small?900:8000,p=>p.before.length+p.after.length);
    const kept=sample(pattern.kept||[],small?3:12,small?200:1200,s=>s.length);
    return (pairs.length?'\n\n【筆者が実際に直した例】\n'+pairs.map(example).join('\n'):'')+
      (kept.length?'\n\n【筆者が直さなかった文】\n'+kept.map(s=>'- '+s).join('\n'):'');
  }
  function instruction(pattern,extra,local){
    return '選択原稿の言い回しを、筆者の文体に直してください。誤字探しではありません。下のルールと実例に当てはまる文だけを直します。'+
      '\n- 語尾を変えるだけで済ませず、実例で筆者が直しているのと同じくらい、言い回しごと直す。'+
      '\n- 当てはまらない文、すでに筆者らしい文は直さない。'+
      '\n- 事実・数字・固有名詞・引用の中身・文の意味は変えない。原稿にない情報や感想を足さない。'+
      '\n- 実例は直し方の手本であり、実例の中の話題や言葉を原稿に持ち込まない。'+
      (local?'':'\n- beforeには直す1文の全体をそのまま引用し、afterにはその文の直したあとの全体を書く。1文につき提案は1件だけにし、複数のルールが当てはまるときは1件にまとめる。')+
      '\n- 筆者が削っているような決まり文句だけの文は、afterを空にして削ってよい。'+
      '\n- reasonには、どのルールに従ったかを短く書く。'+
      (extra?'\n\n【追加の指示】\n'+extra:'')+
      (pattern.rules?'\n\n【筆者の文体のルール】\n'+pattern.rules:'')+examples(pattern,local);
  }
  // 記録した直し方と校正の方針を、AIに文章を書かせるときの指示文に組み替える。
  function brief(patterns,policies){
    const part=(title,list)=>list.length?'\n\n■ '+title+'\n'+list.join('\n'):'';
    const rules=patterns.map(p=>(p.rules||'').trim()).filter(Boolean),all=patterns.flatMap(p=>p.pairs);
    const size=p=>p.before.length+p.after.length;
    const pairs=sample(all.filter(p=>p.after),20,4000,size),cuts=sample(all.filter(p=>!p.after),8,600,size);
    const kept=sample(patterns.flatMap(p=>p.kept||[]),8,800,s=>s.length);
    const policy=p=>'- '+p.text.replace(/\s*\n\s*/g,' ')+(p.before?'\n  （きっかけ：筆者の原文「'+p.before+'」に、AIが「'+(p.after||'削除')+'」という修正案を出した）':'');
    const body=part('文体のルール',rules)+
      part('筆者の方針（校正のときに決めたもの。「校正の対象としない」「直さない」とある書き方は、筆者が好む書き方なので、そのまま使う）',policies.map(policy))+
      part('言い回しの手本（左のようには書かず、右のように書く）',pairs.map(p=>'- ×'+p.before+'\n  ○'+p.after))+
      part('書かない文（このような決まり文句の文は入れない）',cuts.map(p=>'- '+p.before))+
      part('筆者らしい文の例',kept.map(s=>'- '+s));
    return body&&'【文体の指示】\n文章を書くときは、はじめから次の文体で書いてください。書き終えたら全文を見直し、合わない所を直してから、完成した文章だけを出してください。\n例は書き方の手本です。例に出てくる話題・固有名詞・数字は、文章に持ち込まないでください。'+body+'\n';
  }
  async function ask(provider,operation,prompt,text,status,signal){
    const reply=provider==='local'?await writerLocalReply(operation,prompt,text,status,signal)
      :await chrome.runtime.sendMessage({type:'writer-ai',provider,mode:operation,prompt,text});
    if(!reply?.text)throw Error(reply?.error||'回答がありません。');
    return reply;
  }
  function summarize(provider,pattern,status,signal){
    const prompt='下の資料は、AIなどが書いた下書きを筆者が自分の文体に直した記録です。「前」が下書き、「後」が筆者の文です。'+
      'ほかの原稿にも使える、文体の直し方のルールを日本語の箇条書きにまとめてください。'+
      '\n- 言い回し、語尾、文の長さ、つなぎの言葉、記号、漢字とかなの使い分けを見る。事実の訂正や話題そのものは無視する。'+
      '\n- 「〜は〜にする（例：○○→○○）」の形で、1行に1つ。多くても12個。何度も出てくる直し方から順に並べる。'+
      '\n- 1例しかないものは、確かな場合だけ入れる。記録から読み取れないことは書かない。'+
      '\n- 箇条書きだけを出力し、前置きやまとめは書かない。'+
      (pattern.rules?'\n- 次は筆者が確かめた今のルールです。消さずに残し、足りないものを加え、重なるものはまとめる。\n'+pattern.rules:'');
    return ask(provider,'view',prompt,examples(pattern,provider==='local').trim(),status,signal).then(r=>r.text.trim());
  }
  function make(tag,text,css){const el=document.createElement(tag);if(text!=null)el.textContent=text;if(css)el.style.cssText=css;return el;}
  const providers='<label>まとめるAI <select class="provider"><option value="gemini">Gemini</option><option value="gpt">GPT</option><option value="local">ブラウザー内蔵（キー不要）</option></select></label> ';

  function setup({ui,modal,msg,listener,snapshot,available,article,series}){
    const q=s=>ui.querySelector(s),toggle=q('#styleLearn'),manage=q('#stylePatterns');
    const badge=make('button','● 文体を学習中','border-color:#c77;color:#a33;font-size:12px');
    badge.type='button';badge.id='styleBadge';badge.hidden=true;badge.className='editingOnly';badge.title='押すと学習を終えて、直し方を確かめます';
    q('header .identity').after(badge);
    const key=()=>LEARN+article();
    async function session(){const k=key();return (await chrome.storage.local.get(k))[k]||null;}
    let ticket=0;
    async function refresh(){
      const mine=++ticket,on=!!await session();if(mine!==ticket)return;
      badge.hidden=!on;toggle.textContent=on?'文体の学習を終える…':'文体の学習を始める';
    }
    async function start(){
      const before=lines(snapshot());
      if(!before.length){msg('先に、直す前の文章を本文に入れてください。そのあとで学習を始めます。');return;}
      await chrome.storage.local.set({[key()]:{time:Date.now(),lines:before}});
      await refresh();msg('文体の学習を始めました。いつもどおり直してください。終わったら「● 文体を学習中」を押します。');
    }
    async function finish(state){
      const k=key(),{edits,kept}=compare(state.lines,lines(snapshot())),store=await series(),list=await load(store);
      const stop=async()=>{await chrome.storage.local.remove(k);await refresh();};
      const el=modal('文体の学習を終える','<p class="lead"></p><div class="pairs"></div><fieldset class="keep"><legend></legend><label><select class="target"></select></label> <label class="naming">名前 <input class="name" maxlength="60"></label><p>'+providers+'<button class="rule">ルールをまとめる</button></p><label>文体のルール（自分で書き直せます）<textarea class="rules" rows="8" style="width:100%;font:inherit;font-size:14px"></textarea></label><p><small>「ルールをまとめる」と、あとで「校正・書き換え」で使うときに、印を付けた前後の文が、選んだAIに送られます（ブラウザー内蔵を除く）。</small></p><button class="save">学習を終えて記録する</button></fieldset><p><button class="drop">記録せずに学習をやめる</button></p>');
      const f=s=>el.querySelector(s),status=t=>f('[role=status]').textContent=t;
      f('.cancel').textContent='学習を続ける';
      f('.lead').textContent=edits.length?'直した文が'+edits.length+'件ありました。文体と関係のない直し（事実の訂正など）は、印を外してください。':'直した文は見つかりませんでした。';
      f('.keep').hidden=!edits.length;f('.keep legend').textContent='記録先（媒体・連載「'+store.category+'」）';
      f('.pairs').style.cssText='max-height:38vh;overflow:auto';
      const checks=edits.map(p=>{
        const row=make('label',null,'display:flex;gap:10px;align-items:flex-start;padding:8px 4px;border-bottom:1px solid var(--hg-line,#dde3e0)');
        const box=make('input');box.type='checkbox';box.checked=p.use;box.style.marginTop='6px';
        const body=make('span',null,'flex:1;line-height:1.55;overflow-wrap:anywhere');
        body.append(make('span',p.before,'display:block;color:var(--hg-muted,#6b7280)'),make('span','→ '+(p.after||'（文を削った）'),'display:block;color:var(--hg-ink,#176347)'));
        if(p.far)body.append(make('small','大きく書き直した文です。'+(p.use?'話の中身を変えたのなら、印を外してください。':'言い回しの直しなら、印を付けてください。')));
        else if(!p.after)body.append(make('small','決まり文句だから削ったのなら、印を付けてください。'));
        row.append(box,body);f('.pairs').append(row);return box;
      });
      f('.target').append(new Option('新しいパターンを作る',''),...list.map(p=>new Option('「'+p.name+'」に加える',p.id)));
      if(list.length)f('.target').value=[...list].sort((a,b)=>b.updated-a.updated)[0].id;
      const old=()=>list.find(p=>p.id===f('.target').value);
      const sync=()=>{f('.naming').hidden=!!old();f('.name').value=list.some(p=>p.name==='私の文体')?'':'私の文体';f('.rules').value=old()?.rules||'';};
      f('.target').onchange=sync;sync();
      const {aiProvider}=await chrome.storage.local.get('aiProvider');
      if(['gpt','gemini','local'].includes(aiProvider))f('.provider').value=aiProvider;
      function merged(){
        const pairs=edits.filter((p,i)=>checks[i].checked).map(({before,after})=>({before,after}));
        const base=old()||{pairs:[],kept:[]},seen=new Set(pairs.map(p=>JSON.stringify([p.before,p.after])));
        return {...base,rules:f('.rules').value.trim(),
          pairs:[...base.pairs.filter(p=>!seen.has(JSON.stringify([p.before,p.after]))),...pairs].slice(-300),
          kept:[...new Set([...(base.kept||[]),...kept])].slice(-60),picked:pairs.length};
      }
      const controller=new AbortController();el.addEventListener('close',()=>controller.abort(),{once:true});
      f('.rule').onclick=async()=>{
        const next=merged();if(!next.pairs.length){status('印の付いた直しがありません。');return;}
        const locked=[f('.rule'),f('.save'),f('.target'),f('.provider'),f('.drop')];locked.forEach(b=>b.disabled=true);status('直し方をまとめています…');
        try{const text=await summarize(f('.provider').value,next,status,controller.signal);if(el.isConnected){f('.rules').value=text;status('まとめました。違うところは書き直してください。');}}
        catch(e){if(el.isConnected)status(e.message);}finally{locked.forEach(b=>b.disabled=false);}
      };
      f('.save').onclick=async()=>{
        const {picked,...next}=merged(),name=old()?.name||f('.name').value.trim();
        if(!picked){status('印の付いた直しがありません。');return;}
        if(!name){status('パターンの名前を入れてください。');return;}
        try{
          const item={...next,id:next.id||crypto.randomUUID(),name,created:next.created||Date.now(),updated:Date.now()};
          await update(store,now=>now.some(p=>p.id===item.id)?now.map(p=>p.id===item.id?item:p):[...now,item]);
          await stop();el.close();msg('「'+store.category+'」の「'+name+'」に'+picked+'件の直し方を記録しました。「校正・書き換え」の「文体変更パターンで直す」で使えます。');
        }catch(e){status(e.message);}
      };
      f('.drop').onclick=async()=>{if(!edits.length||confirm('直し方を記録せずに、学習をやめますか？（原稿はそのままです）')){await stop();el.close();msg('文体の学習をやめました。');}};
    }
    async function press(){
      if(!available())return;
      try{const state=await session();await(state?finish(state):start());}catch(e){msg(e.message);}
    }
    toggle.onclick=press;badge.onclick=press;
    manage.onclick=async()=>{
      if(!available())return;
      let store;try{store=await series();}catch(e){msg(e.message);return;}
      const el=modal('文体変更パターン（'+store.category+'）','<p>この媒体・連載で覚えた直し方を、確かめたり書き直したりできます。</p><div class="list"></div><fieldset class="brief"><legend>AIに文章を書かせるときの文体指示</legend><p>保存してある文体変更パターンと校正の方針を、1つの指示文にまとめます。ChatGPTなどに原稿を頼むとき、依頼文の後ろに貼り付けてください。直した例の文も入るので、渡す前に中身を確かめてください。</p><label class="which">使うパターン <select></select></label> <button class="make">文体指示を作る</button><div class="made" hidden><textarea rows="12" aria-label="文体指示" style="width:100%;font:inherit;font-size:14px"></textarea><button class="copy">コピー</button></div></fieldset>'),box=el.querySelector('.list');
      const status=t=>el.querySelector('[role=status]').textContent=t;
      const b=s=>el.querySelector('.brief '+s),which=b('select'),text=b('textarea');
      function choices(list){
        const now=which.value;which.replaceChildren(new Option('すべて',''),...list.map(p=>new Option(p.name,p.id)));
        if(list.some(p=>p.id===now))which.value=now;
        b('.which').hidden=list.length<2;
      }
      which.onchange=()=>{b('.made').hidden=true;};
      b('.make').onclick=async()=>{
        try{
          const list=await load(store),chosen=which.value?list.filter(p=>p.id===which.value):list;
          text.value=brief(chosen,await writerProofPolicies.load(store));b('.made').hidden=!text.value;
          status(text.value?'文体指示を作りました（'+[...text.value].length+'字）。ここで書き直してからコピーできます。':'文体変更パターンも校正の方針も、まだありません。');
        }catch(e){status(e.message);}
      };
      b('.copy').onclick=async()=>{
        try{await navigator.clipboard.writeText(text.value);status('文体指示をコピーしました。');}
        catch{text.focus();text.select();status('文体指示を選択しました。Ctrl+Cでコピーしてください。');}
      };
      async function show(){
        const list=await load(store);box.replaceChildren();choices(list);
        if(!list.length)box.append(make('p','まだありません。「編集」→「文体の学習を始める」を選び、原稿を直してから学習を終えると、ここに入ります。'));
        for(const p of list){
          const d=make('details',null,'margin:8px 0;padding:8px;border:1px solid var(--hg-line,#d2d9d5);border-radius:8px');
          const name=make('input');name.value=p.name;name.maxLength=60;name.setAttribute('aria-label','名前');
          const rules=make("textarea",null,"width:100%;font:inherit;font-size:14px");rules.rows=8;rules.value=p.rules||'';rules.setAttribute('aria-label','文体のルール');
          const pairs=make('div',null,'max-height:30vh;overflow:auto');let rest=[...p.pairs];
          for(const pair of p.pairs){
            const row=make('p',null,'margin:4px 0;line-height:1.5'),cut=make('button','外す');
            cut.onclick=()=>{rest=rest.filter(x=>x!==pair);row.remove();status('「変更を保存」を押すと反映されます。');};
            row.append(make('span',p.pairs.length?pair.before:'','color:var(--hg-muted,#6b7280)'),' → '+(pair.after||'（文を削った）')+' ',cut);pairs.append(row);
          }
          const keep=make('button','変更を保存'),drop=make('button','このパターンを削除');
          keep.onclick=async()=>{if(!name.value.trim()){status('名前を入れてください。');return;}try{await update(store,now=>now.map(x=>x.id===p.id?{...x,name:name.value.trim(),rules:rules.value.trim(),pairs:rest,updated:Date.now()}:x));await show();status('保存しました。');}catch(e){status(e.message);}};
          drop.onclick=async()=>{if(confirm('「'+p.name+'」を削除しますか？'))try{await update(store,now=>now.filter(x=>x.id!==p.id));await show();}catch(e){status(e.message);}};
          d.append(make('summary',p.name+'（'+p.pairs.length+'件）'),make('p','ルール'),rules,make('p','直した例'),pairs,name,keep,drop);box.append(d);
        }
      }
      show().catch(e=>status(e.message));
    };
    ui.addEventListener('writer-pocket-article',()=>setTimeout(refresh),listener);
    refresh().catch(()=>{});
  }
  return {setup,load,compare,instruction,brief,lines};
})();
