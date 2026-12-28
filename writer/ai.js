// Edge can expose its default model even when explicit Japanese I/O is unavailable.
// CMS のタブでは閉じて開き直すたびに同じ場所へ読み込み直すので、const だと2回目で止まる
var writerLocalLanguages=/Edg\//.test(navigator.userAgent) ? {} : {
  expectedInputs:[{type:'text',languages:['ja']}],
  expectedOutputs:[{type:'text',languages:['ja']}]
};
// Keep offsets in the editor's original UTF-16 text, including paragraph breaks.
function writerProofUnits(source){
  const units=[];
  const sentences=new Intl.Segmenter('ja',{granularity:'sentence'});
  for(const line of source.matchAll(/[^\r\n]+/g)){
    for(const {segment,index} of sentences.segment(line[0])){
      const body=segment.trim();
      if(body)units.push({before:body,index:line.index+index+segment.indexOf(body)});
    }
  }
  return units;
}

function writerAnchoredProposals(units,answer){
  const data=JSON.parse(answer.trim().replace(/^```(?:json)?\s*|\s*```$/gi,''));
  if(!Array.isArray(data.edits))throw Error('校正案の形式を読み取れません。');
  const seen=new Set(), proposals=[];
  for(const item of data.edits){
    if(!Number.isInteger(item?.id)||item.id<1||item.id>units.length||typeof item.after!=='string')
      throw Error('校正案の文番号または本文を読み取れません。もう一度実行してください。');
    const unit=units[item.id-1];
    if(unit.before===item.after)continue;
    if(seen.has(item.id))throw Error('同じ文に複数の修正案が返りました。もう一度実行してください。');
    seen.add(item.id);
    proposals.push({...unit,after:item.after,reason:typeof item.reason==='string'?item.reason:''});
  }
  return proposals;
}
async function writerLocalReply(operation,instruction,source,status,dialogSignal){
  const rules={
    proof:'原稿は文番号idと本文textの配列です。筆者の口調を保ち誤字・脱字を校正してください。変更する文ごとに元のid、修正後のその文の全文after、短い日本語の理由reasonを1件だけ返します。文の一部だけをafterに書かず、文の結合・改行はしません。変更不要な文は省略し、回答は {"edits":[]} 形式のJSONのみにします。',
    style:'原稿は文番号idと本文textの配列です。指示にある筆者の文体のルールと実例に従い、当てはまる文だけを直してください。変更する文ごとに元のid、直したあとのその文の全文after、短い日本語の理由reasonを1件だけ返します。文の一部だけをafterに書かず、文の結合・改行はしません。変更不要な文は省略し、回答は {"edits":[]} 形式のJSONのみにします。',
    replace:'日本語で、指示に従って原稿を書き直し、置き換える文章だけを出力してください。',
    view:'選択された原稿について指示に日本語で答えてください。',
    continue:'日本語の原稿の【ここ】に入る文章を1文だけ書き、その文章だけを出力してください。'
  };
  const schema={type:'object',required:['edits'],properties:{edits:{type:'array',items:{
    type:'object',required:['id','after','reason'],properties:{id:{type:'integer',minimum:1},after:{type:'string'},reason:{type:'string'}}
  }}}};
  const listed=operation==='proof'||operation==='style';
  const units=listed?writerProofUnits(source):null;
  const input=units?JSON.stringify(units.map((u,i)=>({id:i+1,text:u.before}))):source;
  const controller=new AbortController();
  const signal=controller.signal;
  const cancel=()=>controller.abort(dialogSignal.reason);
  dialogSignal.throwIfAborted();
  dialogSignal.addEventListener('abort',cancel,{once:true});
  const stopped=new Promise((_,reject)=>{
    signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
  });
  let timer,session,stage='起動',lastLoaded=-1;
  function armTimer(seconds){
    clearTimeout(timer);
    timer=setTimeout(()=>controller.abort(new Error('内蔵モデルの'+stage+'で'+seconds+'秒間応答がなく、中断しました。再試行するか、送信先を変更してください。')),seconds*1000);
  }
  try{
    status('内蔵モデルを起動中です。進捗が90秒間なければ中断します。');
    armTimer(90);
    const createOptions={...writerLocalLanguages,signal,monitor(m){
      m.addEventListener('downloadprogress',e=>{
        if(signal.aborted || session || e.loaded<=lastLoaded)return;
        lastLoaded=e.loaded;
        stage='準備';
        armTimer(90);
        const progress=e.total>0 ? '（'+Math.min(100,Math.round(e.loaded/e.total*100))+'％）' : '';
        status('内蔵モデルを準備中'+progress+'。進捗が90秒間なければ中断します。');
      });
    }};
    const edge=/Edg\//.test(navigator.userAgent);
    if(!edge)createOptions.initialPrompts=[{role:'system',content:rules[operation]}];
    const creating=LanguageModel.create(createOptions).then(value=>{
      if(signal.aborted){value.destroy();throw signal.reason;}
      return value;
    });
    session=await Promise.race([creating,stopped]);
    stage='回答生成';
    armTimer(180);
    status('このPCで回答を生成しています。180秒以内に回答がなければ中断します。');
    const options={signal};
    if(listed)options.responseConstraint=schema;
    const request=(edge?rules[operation]+'\n':'')+'指示：'+instruction+'\n対象の原稿：\n'+input;
    const text=await Promise.race([session.prompt(request,options),stopped]);
    return {text,model:'ブラウザー内蔵',units};
  }finally{
    clearTimeout(timer);
    dialogSignal.removeEventListener('abort',cancel);
    session?.destroy();
  }
}

// Map the selected manuscript text back to DOM ranges without including editor controls.
function writerAISelection(blocks,range){
  let source='',hasBlocks=false,seen=false;
  const spans=[];
  for(const b of blocks.children){
    if(!range.intersectsNode(b))continue;
    const body=b.querySelector('.text');
    if(!body){hasBlocks=true;continue;}
    if(seen)source+='\n';seen=true;
    const walk=document.createTreeWalker(body,NodeFilter.SHOW_TEXT|NodeFilter.SHOW_ELEMENT);
    for(let node=walk.nextNode();node;node=walk.nextNode()){
      if(!range.intersectsNode(node))continue;
      if(node.nodeName==='BR'){source+='\n';continue;}
      if(node.nodeType!==3)continue;
      const from=node===range.startContainer?range.startOffset:0;
      const to=node===range.endContainer?range.endOffset:node.length;
      if(from===to)continue;
      const start=source.length;source+=node.data.slice(from,to);
      spans.push({start,end:source.length,node,from});
    }
  }
  function locate(start,end){
    const a=spans.find(v=>v.start<=start&&start<v.end);
    const z=spans.find(v=>v.start<end&&end<=v.end);
    if(!a||!z)return null;
    const r=document.createRange();r.setStart(a.node,a.from+start-a.start);r.setEnd(z.node,z.from+end-z.start);return r;
  }
  return {source,locate,hasBlocks};
}

function writerAIProposals(source,answer){
  const parsed=JSON.parse(answer.trim().replace(/^\x60\x60\x60(?:json)?\s*|\s*\x60\x60\x60$/gi,''));
  if(!Array.isArray(parsed.edits))throw Error('校正案の形式を読み取れません。もう一度送信してください。');
  return parsed.edits.map(p=>{
    const {before,after,reason,occurrence}=p||{};
    if(typeof before!=='string'||!before.length||typeof after!=='string')throw Error('修正前後の文章を読み取れません。');
    let index=source.indexOf(before);
    if(occurrence==null && index>=0 && source.indexOf(before,index+before.length)>=0)index=-1;
    if(occurrence!=null){
      if(!Number.isSafeInteger(occurrence)||occurrence<1)index=-1;
      for(let n=1;index>=0 && n<occurrence;n++)index=source.indexOf(before,index+before.length);
    }
    return {before,after,reason:typeof reason==='string'?reason:'',index};
  }).filter(edit=>edit.before!==edit.after);
}

// 改行を含む案を、1行ずつの案に分ける。採用は1行の中の差し替えなので、行の対応が取れない案はそのまま返す。
function writerLineEdits(source,p){
  if(!/[\r\n]/.test(p.before+p.after))return [p];
  const lead=p.before.match(/^[\r\n]*/)[0].length,trim=s=>s.replace(/^[\r\n]+|[\r\n]+$/g,'');
  const before=trim(p.before),after=trim(p.after);
  if(!before)return [p];
  let index=p.index<0?-1:p.index+lead;
  // 選択範囲の最後の行など、前後の改行だけが原文と合わないときは探し直す。
  if(index<0&&before!==p.before){
    index=source.indexOf(before);
    if(index>=0&&source.indexOf(before,index+1)>=0)index=-1;
  }
  const from=before.split('\n');let to=after?after.split('\n'):from.map(()=>'');
  if(from.length===1&&to.length>1){
    // 1行に書き足した文は、同じ行に続ける。改行を入れるだけの案は分けられない。
    const joined=to.join('');if(joined===before)return [p];
    to=[joined];
  }
  if(from.length!==to.length||from.some((v,i)=>!v&&to[i]))return [p];
  let at=index;
  return from.map((v,i)=>{
    const edit={...p,before:v,after:to[i],index:at};
    if(at>=0)at+=v.length+1;
    return edit;
  }).filter(e=>e.before!==e.after);
}

// 「だ」と「である」の入れ替えや、読点の有無だけの案か（文体変更パターンで直すときに除く）。
function writerMinorEdit({before,after}){
  const plain=s=>s.replace(/[、，]/g,'').replace(/であ(?:る|(?=った|ろう))/g,'だ');
  return !!after&&plain(before)===plain(after);
}

// 媒体・連載ごとの記録（文体変更パターン・校正の方針）。保存先の「記事／連載」の直下に置き、
// 保存先がないときはブラウザーに置く。連載名はファイルに書かないので、ほかの連載へコピーしても使える。
globalThis.writerSeriesStore=(()=>{
  let queue=Promise.resolve();
  return (root,category)=>{
    const key=kind=>'writerSeries:'+kind+':'+category;
    async function inBrowser(kind){const v=(await chrome.storage.local.get(key(kind)))[key(kind)];return Array.isArray(v)?v:[];}
    async function inFolder(kind,valid){
      const name=kind+'.json',raw=root?await writerArchive.readSeries(root,category,name):null;
      if(raw===null)return [];
      let data;try{data=JSON.parse(raw.replace(/^\uFEFF/,''));}catch{}
      if(data?.hg3!==kind||!Array.isArray(data.items)||!data.items.every(valid))
        throw Error('「'+category+'」の「'+name+'」を読めません。同期の完了を待つか、ファイルの中身を確認してください。');
      return data.items;
    }
    async function load(kind,valid){
      const items=await inFolder(kind,valid),ids=new Set(items.map(v=>v.id));
      return [...items,...(await inBrowser(kind)).filter(v=>!ids.has(v.id))];
    }
    // 書く直前に読み直し、ほかのパソコンやタブで増えた分を残す。
    function update(kind,valid,fn){
      const job=async()=>{
        const next=fn(await load(kind,valid));
        if(!root){await chrome.storage.local.set({[key(kind)]:next});return next;}
        await writerArchive.writeSeries(root,category,kind+'.json',JSON.stringify({hg3:kind,version:1,items:next},null,2)+'\n');
        await chrome.storage.local.remove(key(kind));return next;
      };
      const run=queue.then(()=>navigator.locks?navigator.locks.request('hg3-'+key(kind),job):job());
      queue=run.catch(()=>{});return run;
    }
    return {category,load,update};
  };
})();

// 校正の方針：「修正の意図」から筆者が決めた「こう直す・直さない」。以後の校正の指示に添える。
globalThis.writerProofPolicies=(()=>{
  const KIND='校正の方針',valid=p=>!!p&&typeof p.id==='string'&&typeof p.text==='string';
  const load=store=>store.load(KIND,valid),update=(store,fn)=>store.update(KIND,valid,fn);
  const put=(store,item)=>update(store,list=>list.some(p=>p.id===item.id)?list.map(p=>p.id===item.id?{...p,...item}:p):[...list,{created:Date.now(),...item}]);
  const remove=(store,id)=>update(store,list=>list.filter(p=>p.id!==id));
  const cut=s=>s.length>200?s.slice(0,200)+'…':s;
  function instruction(list,local){
    const lines=[];let left=local?1200:12000;
    for(const p of [...list].reverse()){
      const line='- '+p.text.replace(/\s*\n\s*/g,' ')+(p.before?'\n  （この方針を決めたときの例。原文「'+cut(p.before)+'」に、修正案「'+(cut(p.after||'')||'削除')+'」が出た）':'');
      if(line.length>left)break;
      left-=line.length;lines.unshift(line);
    }
    return {count:lines.length,text:lines.length?'\n\n【筆者が決めた校正の方針】\n次の方針は、ほかの指示や一般的な校正の慣例より優先する。方針が「このようなケース」などと言うときは、添えた例と同じ種類の箇所すべてを指す。校正の対象としないと決めた種類の箇所は、直さず、修正案にも挙げない。\n'+lines.join('\n'):''};
  }
  return {load,put,remove,instruction};
})();

// 校正の記録：校正案ごとの「採用・見送り」の結果。見送った案を次から折りたたみ、くり返した直しを方針として提案するのに使う。
globalThis.writerProofLog=(()=>{
  const KIND='校正の記録',LIMIT=2000,valid=p=>!!p&&typeof p.id==='string'&&typeof p.before==='string';
  let saving=Promise.resolve();
  const load=async store=>{await saving;return store.load(KIND,valid);};
  // 直した所を「元の文字→新しい文字」で表す。数字は全角・半角の別と桁数だけを見る。
  const kind=s=>s.replace(/[０-９]/g,'０').replace(/[0-9]/g,'0');
  function pieces(before,after){
    const found=new Map();
    for(const [a,z,to] of writerTextHunks(before,after)){
      const from=before.slice(a,z),key=kind(from)+'→'+kind(to);
      // 助詞などのかな1文字の入れ替えと、長い書き換えは、ほかの文には当てはめられない。
      if(from.length>12||to.length>12||/^[ぁ-ん]?$/.test(from)&&/^[ぁ-ん]?$/.test(to))return null;
      if(!found.has(key))found.set(key,{key,from,to});
    }
    return [...found.values()];
  }
  // 直しが1種類だけの案なら、その種類を返す。
  function single(p){const all=p.after?pieces(p.before,p.after):null;return all?.length===1?all[0]:null;}
  const place=p=>p.near?JSON.stringify([p.near,p.before]):null;
  const adopted=r=>r.result==='採用'||r.result==='書き直して採用';
  // 同じ場所への同じ案を、最後に見送っていたか。
  function skipped(past){
    const last=new Map();
    for(const r of past)if(r.near&&(r.result==='見送り'||adopted(r))){
      const k=place(r)+r.after,old=last.get(k);if(!old||old.time<=r.time)last.set(k,r);
    }
    return p=>!!p.near&&last.get(place(p)+p.after)?.result==='見送り';
  }
  // 別々の場所で3回くり返した見送り・書き直しを、方針の候補にする。
  function offers(past){
    const no=new Map(),yes=new Map(),asked=new Set(past.filter(r=>r.decided).map(r=>r.decided)),took=new Set();
    const add=(map,piece,r)=>{const v=map.get(piece.key)||{places:new Set()};v.places.add(place(r)||r.before);map.set(piece.key,{...v,...piece,row:r});};
    for(const r of past){
      if(r.decided)continue;
      if(r.result==='見送り'){const one=single(r);if(one)add(no,one,r);}
      if(adopted(r))for(const v of pieces(r.before,r.final??r.after)||[])took.add(v.key);
      if(r.result==='書き直して採用'&&r.final)for(const v of pieces(r.after,r.final)||[])if(v.from&&(v.to||v.from.length>1))add(yes,v,r);
    }
    const digits=v=>v.key!==v.from+'→'+v.to&&/^[0０]+→[0０]+$/.test(v.key),out=[];
    for(const v of no.values())if(v.places.size>=3&&!took.has(v.key)&&!asked.has('見送り:'+v.key)){
      const what=digits(v)?'「'+v.from+'」を「'+v.to+'」にするような、数字の全角・半角だけを変える案':!v.from?'「'+v.to+'」を足すだけの案':!v.to?'「'+v.from+'」を取るだけの案':'「'+v.from+'」を「'+v.to+'」に直すだけの案';
      const text=what+'は出さない。このようなケースは校正の対象としない';
      out.push({id:'見送り:'+v.key,ask:what+'を、'+v.places.size+'か所で見送っています。今後は出さないようにしますか？',policy:{text,before:v.row.before,after:v.row.after,skip:{key:v.key,text}}});
    }
    for(const v of yes.values())if(v.places.size>=3&&!asked.has('書き直し:'+v.key)){
      const rule=digits(v)?'「'+v.from+'」のような数字は「'+v.to+'」のように書く':v.to?'「'+v.from+'」は「'+v.to+'」と書く':'「'+v.from+'」は書かない';
      out.push({id:'書き直し:'+v.key,ask:'修正案の「'+v.from+'」を、'+v.places.size+'か所で'+(v.to?'「'+v.to+'」に書き直しています。':'削っています。')+'方針にしますか？',policy:{text:rule}});
    }
    return out;
  }
  // 見送りから作った方針に当たる案か。方針の文を書き直したあとは、AIへの指示だけにする。
  function ruledOut(policies){
    const keys=new Set(policies.filter(p=>p.skip&&p.skip.text===p.text).map(p=>p.skip.key));
    return p=>keys.size>0&&keys.has(single(p)?.key);
  }
  const decide=(store,id,result)=>store.update(KIND,valid,list=>[...list,{id:crypto.randomUUID(),time:Date.now(),before:'',after:'',decided:id,result}].slice(-LIMIT));
  function start(store,base,failed){
    const run=crypto.randomUUID(),rows=[],changed=new Set();let timer=null,told=false,missed=0;
    function save(){
      clearTimeout(timer);timer=null;if(!changed.size)return Promise.resolve();
      const sent=[...changed],now=sent.map(r=>({...r}));changed.clear();
      return saving=store.update(KIND,valid,list=>{
        const fresh=new Map(now.map(r=>[r.id,r]));
        const next=list.map(r=>{const v=fresh.get(r.id);fresh.delete(r.id);return v||r;});
        return [...next,...fresh.values()].slice(-LIMIT);
      }).then(()=>{missed=0;},e=>{
        // 残せなかった分は持っておき、次の保存に含める。同期ソフトなどがファイルに触れている間は、間を空けて書き直す。
        for(const r of sent)changed.add(r);
        if(missed<5&&['InvalidStateError','NotReadableError','NoModificationAllowedError'].includes(e.name)){
          clearTimeout(timer);timer=setTimeout(save,2000*2**missed++);return;
        }
        if(!told){told=true;failed('校正の記録を残せませんでした（採用した内容はそのままです）。'+e.message);}
      });
    }
    return {
      add(p){
        const row={id:crypto.randomUUID(),run,time:Date.now(),...base,before:p.before,after:p.after,reason:p.reason||'',...p.extra,result:'未操作'};
        rows.push(row);
        return values=>{
          for(const [k,v] of Object.entries(values))if(v==null)delete row[k];else row[k]=v;
          row.time=Date.now();changed.add(row);clearTimeout(timer);timer=setTimeout(save,1000);
        };
      },
      // 画面を閉じる・送り直すときに、手を付けなかった案も残す。
      finish(){for(const r of rows)if(r.result==='未操作')changed.add(r);return save();}
    };
  }
  return {load,start,skipped,offers,ruledOut,decide};
})();

// 本文の1ブロックの中で、文字の位置と範囲を行き来する（DOMを元に戻したあとも同じ場所を指せるように）。
function writerTextOffset(body,node,offset){
  const r=document.createRange();r.selectNodeContents(body);r.setEnd(node,offset);return r.toString().length;
}
function writerTextPoint(body,offset,end){
  const walk=document.createTreeWalker(body,NodeFilter.SHOW_TEXT);let at=0,last=null;
  for(let n=walk.nextNode();n;n=walk.nextNode()){
    if(n.length&&(end?offset>at||offset===0:offset>=at)&&(end?offset<=at+n.length:offset<at+n.length))return [n,offset-at];
    at+=n.length;last=n;
  }
  return last?[last,last.length]:[body,0];
}

// 直す前と後を文字単位で比べ、変わった所だけを [開始, 終了, 新しい文字] で返す。
function writerTextHunks(before,after){
  const from=[...before],to=[...after];
  let left=0,right=0;
  while(left<from.length && left<to.length && from[left]===to[left])left++;
  while(right<from.length-left && right<to.length-left && from[from.length-1-right]===to[to.length-1-right])right++;
  const a=from.slice(left,from.length-right),b=to.slice(left,to.length-right),w=b.length+1,found=[];
  if(!a.length&&!b.length)return [];
  if(a.length*b.length>1000000)found.push([0,a.length,0,b.length]);
  else{
    const same=new Uint32Array((a.length+1)*w);
    for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)
      same[i*w+j]=a[i]===b[j]?same[(i+1)*w+j+1]+1:Math.max(same[(i+1)*w+j],same[i*w+j+1]);
    let i=0,j=0;
    while(i<a.length||j<b.length){
      if(i<a.length&&j<b.length&&a[i]===b[j]){i++;j++;continue;}
      const x=i,y=j;
      while((i<a.length||j<b.length)&&!(i<a.length&&j<b.length&&a[i]===b[j])){
        if(j>=b.length||i<a.length&&same[(i+1)*w+j]>=same[i*w+j+1])i++;else j++;
      }
      // 1文字だけの偶然の一致は、まとめて1か所の直しとして扱う。
      const last=found.at(-1);
      if(last&&x-last[1]<2){last[1]=i;last[3]=j;}else found.push([x,i,y,j]);
    }
  }
  const at=n=>from.slice(0,left+n).join('').length;
  return found.map(([x,i,y,j])=>[at(x),at(i),b.slice(y,j).join('')]);
}
// 1か所を差し替える。新しい文字は、置き換える最初の文字の書式（リンクや太字）を引き継ぐ。
function writerReplaceText(body,start,end,text,first){
  let [node,offset]=writerTextPoint(body,start,start===end&&!first);
  if(start===end){
    // 書き足しただけの文字は、直前のリンクに含めない。
    const link=node.parentElement.closest('a');
    if(link&&!first&&body.contains(link)){
      const next=writerTextPoint(body,start,false);
      if(!link.contains(next[0]))[node,offset]=next;
      else if(writerTextOffset(body,next[0],next[1])===body.textContent.length&&next[1]===next[0].length){link.after(document.createTextNode(text));return;}
    }
    node.insertData(offset,text);return;
  }
  const cut=document.createRange();
  node.insertData(offset,text);
  cut.setStart(node,offset+text.length);cut.setEnd(...writerTextPoint(body,end+text.length,true));
  const full=[...body.querySelectorAll('*')].filter(n=>n.textContent);
  cut.deleteContents();
  for(const n of full)if(!n.textContent&&!n.querySelector('br,img'))n.remove();
}

// 校正画面の中だけの「元に戻す・やり直す」。文字の編集と、採用・見送りを、した順に戻す。
function writerDialogUndo(el,status){
  let past=[],future=[],replaying=false,composing=false,start=null;
  const tracked=t=>t instanceof HTMLTextAreaElement||t instanceof HTMLInputElement&&t.type==='text';
  const shot=t=>({value:t.value,from:t.selectionStart,to:t.selectionEnd});
  function push(entry){past.push(entry);future=[];}
  function show(t,s){
    replaying=true;try{t.value=s.value;t.dispatchEvent(new Event('input',{bubbles:true}));}finally{replaying=false;}
    t.focus();t.setSelectionRange(s.from,s.to);
  }
  function typed(t,type){
    const before=start?.field===t?start:null;start=null;if(!before||before.value===t.value)return;
    const after=shot(t),top=past.at(-1),now=Date.now();
    if(!future.length&&top?.field===t&&top.type===type&&/^(insertText|deleteContent(Backward|Forward))$/.test(type)&&now-top.time<800&&top.after.value===before.value){top.after=after;top.time=now;return;}
    const entry={field:t,type,time:now,after,undo:()=>show(t,before),redo:()=>show(t,entry.after)};push(entry);
  }
  function step(back){
    if(composing)return;
    const entry=(back?past:future).pop();
    if(!entry){status(back?'この画面で戻せる操作は、もうありません。':'やり直せる操作は、もうありません。');return;}
    (back?future:past).push(entry);status('');back?entry.undo():entry.redo();
  }
  el.addEventListener('beforeinput',e=>{
    if(['historyUndo','historyRedo'].includes(e.inputType)){e.preventDefault();step(e.inputType==='historyUndo');return;}
    if(tracked(e.target)&&!composing)start={field:e.target,...shot(e.target)};
  },true);
  el.addEventListener('compositionstart',e=>{if(tracked(e.target)){composing=true;start={field:e.target,...shot(e.target)};}},true);
  el.addEventListener('compositionend',e=>{if(tracked(e.target)){composing=false;typed(e.target,'composition');}},true);
  el.addEventListener('input',e=>{if(!replaying&&!composing&&tracked(e.target))typed(e.target,e.inputType);});
  // 採用するとボタンが無効になり、フォーカスが画面の外に出ることがあるので、windowで受ける。
  const key=e=>{
    if(!el.open||e.isComposing||composing||!(e.ctrlKey||e.metaKey)||e.altKey)return;
    const k=e.key.toLowerCase();if(k!=='z'&&k!=='y')return;
    e.preventDefault();e.stopPropagation();step(k==='z'&&!e.shiftKey);
  };
  window.addEventListener('keydown',key,true);
  el.addEventListener('close',()=>window.removeEventListener('keydown',key,true),{once:true});
  return {push,clear(){past=[];future=[];},forget(t){past=past.filter(v=>v.field!==t);future=future.filter(v=>v.field!==t);}};
}

globalThis.writerAIDialog=async function({ui,blocks,edit,modal,msg,changed,checkpoint,rewind,series,start}){
  const sel=ui.getSelection?.()||window.getSelection();
  const range=sel.rangeCount && sel.getRangeAt(0).cloneRange();
  // 空の行でショートカットを押したときは、原稿を渡さず、指示（質問）だけを送る。答えはカーソルの位置に入れられる。
  const asking=start?.ask===true&&!!range&&range.collapsed&&blocks.contains(range.commonAncestorContainer);
  if(!asking&&(!range||range.collapsed||!blocks.contains(range.commonAncestorContainer))){msg('本文の文章を選択してから「校正・書き換え」を押してください。');return;}
  let {source,locate,hasBlocks}=asking?{source:'',locate:()=>null,hasBlocks:false}:writerAISelection(blocks,range);
  if(!asking&&!source.trim()){msg('本文または見出しの文章を選択してください。');return;}
  const unchanged=()=>blocks.contains(range.commonAncestorContainer)&&(asking||writerAISelection(blocks,range).source===source);
  const el=modal('校正・書き換え','<p>「使い方」を選ぶと指示が入ります。そのまま実行するか、目的に合わせて書き換えてください。</p><label>送信先 <select class="provider"><option value="gemini">Gemini</option><option value="gpt">GPT</option><option value="local">ブラウザー内蔵（キー不要）</option></select></label><label>使い方 <select class="mode"><option value="replace">選択範囲を置き換える</option><option value="view">結果だけ表示</option><option value="proof">校正案を個別に採用</option><option value="style">文体変更パターンで直す</option></select></label><label class="patternRow" hidden>パターン <select class="pattern"></select></label><details><summary>送信する文章</summary><pre class="source"></pre></details><label>指示（↑↓で履歴）<input class="prompt" type="text" style="width:100%"></label><details class="policies" hidden><summary></summary><p>校正のたびに、この方針をAIに伝えます。ここで書き直したり、削除したりできます。</p><div class="policyList"></div></details><details class="edgeSetup" hidden><summary>Edgeで初回の準備が進まないとき</summary><p>Edgeの初回ダウンロードには、プロファイルのあるドライブに約20GBの空きが必要です。</p><p>edge://on-device-internals を開き、「Broker State」の「Enough disk space to install」を確認します。false の行にはEdgeが認識した空き容量と必要量が表示されます。</p><p>Windows側に十分な空きがあるのに false のままなら、原稿を保存してWindowsを再起動し、同じ行を確認してください。true に変わったら、選択した短い一文で「このPCで実行」または「モデルをダウンロードして実行」を押します。</p></details><button class="send">送信</button><section class="result"></section><details class="host"><summary>初回の接続設定</summary>ai-host フォルダーの setup.cmd（Macは setup.command）を実行すると、ブラウザーへの登録とAPIキーの入力をまとめて行えます。次の段階（AI対応のPC、AIサーバー）に進むときも、もう一度実行してください。<p class="extid"></p></details>');
  const q=s=>el.querySelector(s),prompt=q('.prompt'),provider=q('.provider'),mode=q('.mode'),result=q('.result'),status=t=>q('[role=status]').textContent=t;
  el.addEventListener('cancel',()=>{el.addEventListener('close',()=>{
    if(blocks.contains(range.commonAncestorContainer))edit.show(range);
  },{once:true});});
  q('.extid').textContent=chrome.runtime.id;q('.source').style.whiteSpace='pre-wrap';q('.source').textContent=source;
  q('.send').disabled=true;let prefs={};
  try{prefs=await chrome.storage.local.get(['aiProvider','aiMode','aiHistory']);}catch{}
  const store=await series();let trouble='';
  const readable=p=>p.catch(e=>{trouble=e.message;return [];});
  const patterns=await readable(writerStyle.load(store));
  let policies=await readable(writerProofPolicies.load(store));
  if(!el.isConnected)return;
  const undo=writerDialogUndo(el,status);
  let log=null;
  function finishLog(){log?.finish();log=null;}
  el.addEventListener('close',finishLog,{once:true});
  function clearResult(){finishLog();result.replaceChildren();undo.clear();}
  // 方針の書き直しは、打つ手が止まってからまとめて保存する。送信・画面を閉じる前には待たずに保存する。
  const edits=new Map();
  async function settleEdits(){for(const e of [...edits.values()]){clearTimeout(e.timer);await e.run();}}
  el.addEventListener('close',settleEdits,{once:true});
  function policySummary(){
    q('.policies').hidden=!policies.length||!['proof','style'].includes(mode.value);
    q('.policies summary').textContent='「'+store.category+'」の校正の方針（'+policies.length+'件）';
  }
  function showPolicies(){
    policySummary();
    const list=q('.policyList');for(const t of list.querySelectorAll('textarea'))undo.forget(t);list.replaceChildren();
    for(const p of [...policies].reverse()){
      const box=document.createElement('div');box.style.cssText='margin:0 0 12px';
      const field=area(box,p.text,'校正の方針');
      field.oninput=()=>{
        clearTimeout(edits.get(p.id)?.timer);
        const run=async()=>{
          edits.delete(p.id);if(!field.value.trim())return;
          try{policies=await writerProofPolicies.put(store,{id:p.id,text:field.value.trim()});}catch(e){if(el.isConnected)status(e.message);else msg(e.message);}
        };
        edits.set(p.id,{run,timer:setTimeout(run,800)});
      };
      if(p.before){const s=document.createElement('small');s.style.cssText='display:block;overflow-wrap:anywhere';s.textContent='きっかけ：'+p.before+' → '+(p.after||'（削除）');box.append(s);}
      button(box,'この方針を削除',async()=>{
        if(!confirm('この方針を削除しますか？\n\n'+p.text))return;
        clearTimeout(edits.get(p.id)?.timer);edits.delete(p.id);await settleEdits();
        try{policies=await writerProofPolicies.remove(store,p.id);showPolicies();status('方針を削除しました。');}catch(e){status(e.message);}
      });
      list.append(box);
    }
  }
  const pattern=q('.pattern');
  pattern.append(...[...patterns].sort((a,b)=>b.updated-a.updated).map(p=>new Option(p.name+'（'+p.pairs.length+'件）',p.id)));
  let history=Array.isArray(prefs.aiHistory)?prefs.aiHistory:[],pos=-1,draft='';
  if(['gemini','gpt','local'].includes(prefs.aiProvider))provider.value=prefs.aiProvider;
  // ショートカット（インラインAI呼び出し）からは「選択範囲を置き換える」で開く。
  mode.value=start?.mode==='replace'?'replace':'proof';
  const hints={proof:'校正してください',replace:'読みやすい表現にしてください',view:'見出しを提案してください',style:'文体変更パターンに従って直してください'};
  const instructions={...hints};
  let activeMode=mode.value;
  if(asking){
    for(const o of mode.options)o.disabled=!['replace','view'].includes(o.value);
    mode.options[0].textContent='カーソルの位置に入れる';
    instructions.replace=instructions.view='';prompt.placeholder='AIへの質問や、書いてほしいことを入力してください';
    q('.source').textContent='（なし。原稿は送らず、指示だけを送ります）';
  }
  prompt.value=instructions[activeMode];
  mode.onchange=()=>{
    instructions[activeMode]=prompt.value;
    activeMode=mode.value;
    prompt.value=instructions[activeMode];
    pos=-1;
    clearResult();policySummary();
    q('.patternRow').hidden=activeMode!=='style';
    if(activeMode==='style'&&!patterns.length)status('文体変更パターンがまだありません。「編集」→「文体の学習を始める」で、直し方を覚えさせてください。');
  };
  showPolicies();
  prompt.oninput=()=>{pos=-1;};const sendButton=q('.send');
  const controller=new AbortController();
  el.addEventListener('close',()=>controller.abort(),{once:true});
  let revision=0;
  async function providerState(){
    const current=++revision;
    const local=provider.value==='local';
    q('.host').hidden=local;
    q('.edgeSetup').hidden=!(local && /Edg\//.test(navigator.userAgent));
    sendButton.textContent=local?'このPCで実行':'送信';
    sendButton.disabled=local;
    status('');
    if(!local)return;
    try{
      const api=globalThis.LanguageModel;
      if(typeof api?.availability!=='function'){
        const tip=/Edg\//.test(navigator.userAgent)
          ? 'Edgeの新しいタブから拡張アイコンで開いてください。同じ表示なら、原稿を保存し、edge://flags の「Prompt API」を Enabled にしてEdgeを再起動してください。'
          : '新しいタブから拡張アイコンで開き、ブラウザーのバージョンを確認してください。';
        status('この編集画面にはPrompt APIが提供されていません。'+tip);return;
      }
      const usable=value=>['available','downloadable','downloading'].includes(value);
      const state=await api.availability(writerLocalLanguages);
      if(current!==revision)return;
      if(!usable(state)){
        if(!writerLocalLanguages.expectedInputs){
          status('Edgeの標準モデルを利用できません。edge://on-device-internals でモデルの状態を確認してください。');return;
        }
        const base=await api.availability();
        if(current!==revision)return;
        status(usable(base)
          ? '内蔵AIは利用できますが、日本語を入出力に指定すると利用できません。'
          : '内蔵AIは言語を指定しなくても利用できません。ブラウザーの on-device-internals でモデルと端末の状態を確認してください。');
        return;
      }
      if(state==='downloadable'){
        sendButton.textContent='モデルをダウンロードして実行';
        status('初回はモデルのダウンロードに時間がかかります。ボタンを押すと、準備が整い次第このPCで処理します。');
      }else if(state==='downloading'){
        sendButton.textContent='モデルの準備後に実行';
        status('ブラウザーがモデルをダウンロード中です。ボタンを押すと、準備の完了を待って処理します。');
      }
      sendButton.disabled=false;
    }catch(e){if(current===revision)status('内蔵モデルを確認できません：'+e.message);}
  }
  provider.onchange=providerState;providerState();if(trouble)status(trouble);prompt.focus();prompt.select();
  prompt.onkeydown=e=>{
    if(e.isComposing || e.keyCode===229)return;
    if(e.key==='Enter' && e.isTrusted){e.preventDefault();send();return;}
    if(!['ArrowUp','ArrowDown'].includes(e.key)||!history.length)return;
    e.preventDefault();if(pos<0)draft=prompt.value;
    pos=Math.max(-1,Math.min(history.length-1,pos+(e.key==='ArrowUp'?1:-1)));
    prompt.value=pos<0?draft:history[pos];
  };
  function button(parent,label,fn){
    const b=document.createElement('button');b.textContent=label;b.onclick=fn;parent.append(b);return b;
  }
  function paragraph(parent,value){
    const p=document.createElement('p');p.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere';p.textContent=value;parent.append(p);
  }
  function area(parent,value,name){
    const t=document.createElement('textarea');t.value=value;t.rows=1;t.setAttribute('aria-label',name);
    t.style.cssText='display:block;box-sizing:border-box;width:100%;min-height:2.6em;margin:4px 0 0;padding:6px 8px;field-sizing:content;resize:vertical;font:inherit;line-height:1.55;overflow-wrap:anywhere';
    parent.append(t);return t;
  }
  // 記録から見つけた方針の候補を、結果の上に出す。
  const offerBox=document.createElement('div');result.before(offerBox);
  let past=[];
  async function readPast(){try{past=await writerProofLog.load(store);}catch(e){past=[];if(el.isConnected)status(e.message);}}
  function showOffers(){
    offerBox.replaceChildren();
    for(const offer of writerProofLog.offers(past).slice(0,3)){
      const box=document.createElement('section');box.style.cssText='margin:12px 0;padding:10px 12px;border:1px solid var(--hg-line,#cfd8d5);border-radius:8px';
      paragraph(box,offer.ask);
      const small=document.createElement('small');small.style.cssText='display:block;margin:0 0 8px';small.textContent='方針：'+offer.policy.text;box.append(small);
      const id=crypto.randomUUID(),answer=async yes=>{
        for(const b of box.querySelectorAll('button'))b.disabled=true;
        try{
          if(yes){await settleEdits();policies=await writerProofPolicies.put(store,{id,...offer.policy});showPolicies();}
          await writerProofLog.decide(store,offer.id,yes?'方針にした':'方針にしない');
          await readPast();box.remove();
          status(yes?'「'+store.category+'」の校正の方針に加えました。次の送信から反映します。':'この提案は、もう出しません。');
        }catch(e){for(const b of box.querySelectorAll('button'))b.disabled=false;status(e.message);}
      };
      button(box,'はい、方針にする',()=>answer(true));button(box,'いいえ',()=>answer(false));
      offerBox.append(box);
    }
  }
  readPast().then(()=>{if(el.isConnected&&!log)showOffers();});
  function proof(answer,units,style,origin){
    const proposals=(units?writerAnchoredProposals(units,answer):writerAIProposals(source,answer)).flatMap(p=>writerLineEdits(source,p));
    if(!proposals.length){paragraph(result,style?'パターンに当てはまる文はありませんでした。':'修正候補はありません。');return;}
    paragraph(result,'修正の意図が実際の変更と食い違うことがあります。採用前に「修正前」と「修正後」を読み比べてください。「修正後」は、その場で書き直してから採用できます（Ctrl+Zで戻せます）。');
    log=writerProofLog.start(store,origin,t=>{if(el.isConnected)status(t);else msg(t);});const keeping=log;
    const note=document.createElement('p'),small=document.createElement('small');small.textContent='採用・見送りの結果は、「'+store.category+'」の「校正の記録」に残し、同じ案を折りたたむのと、方針を提案するのに使います。';note.append(small);result.append(note);
    const waiting=[],places=[range];
    // 前後12文字までを、同じ場所かどうかの目印にする（同じ行の中だけを見る）。
    for(const p of proposals)if(p.index>=0){
      const end=p.index+p.before.length;
      p.near=[source.slice(Math.max(0,p.index-12),p.index).split('\n').pop(),source.slice(end,end+12).split('\n')[0]];
    }
    const seen=writerProofLog.skipped(past),ruled=writerProofLog.ruledOut(policies),folds=new Map();
    for(const p of proposals){
      const why=ruled(p)?'方針で出さないことにした案':seen(p)?'前に見送ったのと同じ案':style&&writerMinorEdit(p)?'「だ／である」の入れ替えや読点だけの案':'';
      if(why)folds.set(p,why);
    }
    const main=proposals.filter(p=>!folds.has(p));
    if(!main.length)paragraph(result,'下に折りたたんだ案のほかに、直す案はありませんでした。');
    if(main.length>1&&style){
      const all=button(result,'残りをすべて採用',()=>{
        const rest=waiting.filter(x=>!x.accept.disabled);if(!rest.length)return;
        checkpoint('AI校正前');
        const run=()=>{const steps=rest.map(x=>x.apply(true)).filter(Boolean);all.disabled=true;return steps;};
        let steps=run();if(steps.length)changed();
        status(steps.length+'件を採用しました。Ctrl+Zでまとめて戻せます。');
        if(steps.length)undo.push({
          undo(){for(const back of [...steps].reverse())back();all.disabled=false;rewind(-1);status('まとめて採用したのを取り消しました。');},
          redo(){steps=run();rewind(1);status(steps.length+'件を採用しました。');}
        });
      });
    }
    const folded=new Map();
    for(const why of new Set(folds.values())){
      const box=document.createElement('details'),label=document.createElement('summary');
      label.textContent=why+'を除きました（'+[...folds.values()].filter(v=>v===why).length+'件）';box.append(label);folded.set(why,box);
    }
    for(const p of [...main,...folds.keys()]){
      const row=document.createElement('section');
      row.style.cssText='margin:12px 0;padding:12px;border:1px solid #cfd8d5;border-radius:8px;background:var(--hg-paper,white)';
      (folded.get(folds.get(p))||result).append(row);
      const fields=document.createElement('dl');
      fields.style.cssText='margin:0 0 10px';
      row.append(fields);
      const entries=[
        ['修正前',p.before,'#4b5563','#f3f4f6'],
        ['修正後',p.after,'#176347','#edf7f1'],
        ['修正の意図',p.reason||'理由の記載はありません。','#684e24','#faf6ed']
      ];
      const oneLine=!/[\r\n]/.test(p.before+p.after);let field;
      for(const [name,value,ink,background] of entries){
        const group=document.createElement('div');
        group.style.cssText='margin:0 0 6px;padding:8px 10px;background:var(--hg-panel,'+background+')';
        const label=document.createElement('dt');
        label.style.cssText='font: bold 13px/1.4 sans-serif;color:var(--hg-accent,'+ink+')';
        label.textContent=name;
        const content=document.createElement('dd');
        content.style.cssText='margin:4px 0 0;color:var(--hg-ink,#202824);line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere';
        if(name==='修正後'){
          field=area(content,value,'修正後');field.placeholder='（削除）';
          if(oneLine){
            field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&e.keyCode!==229)e.preventDefault();};
            field.oninput=()=>{
              if(!/[\r\n]/.test(field.value))return;
              const at=field.value.slice(0,field.selectionStart).replace(/[\r\n]+/g,'').length;
              field.value=field.value.replace(/[\r\n]+/g,'');field.setSelectionRange(at,at);
            };
          }
        }else content.textContent=value;
        group.append(label,content);
        fields.append(group);
        if(name==='修正の意図')policyEditor(label,content,p);
      }
      const r=p.index<0||!oneLine?null:locate(p.index,p.index+p.before.length);
      if(r)places.push(r);
      const usableRange=!!r&&r.toString()===p.before;
      const mark=keeping.add({...p,extra:{...(p.near?{near:p.near}:{}),...(folds.has(p)?{folded:folds.get(p)}:{}),...(usableRange?{}:{unusable:true})}});
      p.onPolicy=text=>mark({policy:text});
      const controls=[];let note=null;
      function done(label){for(const b of controls)b.disabled=true;field.readOnly=true;note=document.createElement('span');note.textContent='　'+label;row.append(note);}
      function reopen(){for(const b of controls)b.disabled=false;field.readOnly=false;note?.remove();note=null;row.scrollIntoView({block:'nearest'});}
      function usable(){
        if(r && blocks.contains(r.commonAncestorContainer)&&r.toString()===p.before)return true;
        done('原文が変わりました');return false;
      }
      // 採用して、その採用だけを取り消す関数を返す。
      function apply(bulk){
        if(!usable())return null;
        const at=r.startContainer,body=(at.nodeType===1?at:at.parentElement).closest('.text');
        const saved=[...body.childNodes].map(n=>n.cloneNode(true));
        const marks=places.map(v=>[v,body.contains(v.startContainer)?writerTextOffset(body,v.startContainer,v.startOffset):null,
          body.contains(v.endContainer)?writerTextOffset(body,v.endContainer,v.endOffset):null]);
        const base=writerTextOffset(body,r.startContainer,r.startOffset),tail=base+p.before.length,grown=field.value.length-p.before.length;
        // 変わった所だけを後ろから差し替え、リンクや太字を残す。
        for(const [x,y,text] of writerTextHunks(p.before,field.value).reverse())writerReplaceText(body,base+x,base+y,text,!x);
        // ほかの案が指す場所を、増減した文字数だけずらす。
        for(const [v,a,z] of marks){
          if(v===r||a!=null&&a>base&&a<tail||z!=null&&z>base&&z<tail)continue;
          if(a!=null)v.setStart(...writerTextPoint(body,a>=tail?a+grown:a,false));
          if(z!=null)v.setEnd(...writerTextPoint(body,z>=tail?z+grown:z,true));
        }
        done('採用済み');
        const edited=field.value!==p.after;
        mark({result:edited?'書き直して採用':'採用',final:edited?field.value:null,bulk:bulk===true||null});
        return ()=>{
          mark({result:'未操作',final:null,bulk:null});
          body.replaceChildren(...saved);
          for(const [v,a,z] of marks){
            if(a!=null)v.setStart(...writerTextPoint(body,a,false));
            if(z!=null)v.setEnd(...writerTextPoint(body,z,true));
          }
          reopen();
        };
      }
      const accept=button(row,'採用',()=>{
        if(!usable())return;
        checkpoint('AI校正前');let back=apply();changed();status('採用しました。Ctrl+Zで戻せます。');
        undo.push({
          undo(){back();rewind(-1);status('採用を取り消しました。');},
          redo(){back=apply();rewind(1);status('採用しました。');}
        });
      });
      controls.push(accept);
      if(!folds.has(p))waiting.push({accept,apply});
      if(!r||r.toString()!==p.before){
        accept.disabled=true;controls.length=0;
        paragraph(row,'この案は原文の一か所に対応付けられません。必要に応じて修正後の文をコピーできます。');
        if(p.after)button(row,'修正後をコピー',async()=>{
          try{await navigator.clipboard.writeText(field.value);mark({result:'コピー',final:field.value!==p.after?field.value:null});status('修正後の文をコピーしました。');}
          catch{status('修正後の文を選択してコピーしてください。');}
        });
      }
      controls.push(button(row,'見送り',()=>{
        const skip=()=>{done('見送り');mark({result:'見送り'});};
        skip();undo.push({undo(){reopen();mark({result:'未操作'});status('見送りを取り消しました。');},redo:skip});
      }));
    }
    result.append(...folded.values());
  }
  // 「修正の意図」の右のボタン。意図を書き直すと、今後の校正の方針として残る。
  function policyEditor(label,content,p){
    label.style.cssText+=';display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap';
    let id=null,shown=content.textContent,field=null;
    const toggle=button(label,'修正方針の変更',async()=>{
      if(!field){
        content.replaceChildren();field=area(content,shown,'修正方針');
        const tip=document.createElement('small');tip.textContent='これからの校正でどうしてほしいかを書き、「変更終了」を押してください。例：「１つ」のような算用数字は、このようなケースでは校正の対象としない';
        content.append(tip);toggle.textContent='変更終了';field.focus();field.setSelectionRange(shown.length,shown.length);return;
      }
      const text=field.value.trim();toggle.disabled=true;
      try{
        await settleEdits();
        if(text===shown||!text&&!id)status('校正の方針は変えていません。');
        else if(!text){policies=await writerProofPolicies.remove(store,id);id=null;p.onPolicy?.(null);shown=p.reason||'理由の記載はありません。';showPolicies();status('この方針を取り消しました。');}
        else{
          const next=id||crypto.randomUUID();
          policies=await writerProofPolicies.put(store,{id:next,text,before:p.before,after:p.after});
          id=next;p.onPolicy?.(text);shown=text;showPolicies();status('「'+store.category+'」の校正の方針に加えました。次の校正から反映します。');
        }
        undo.forget(field);field=null;content.textContent=shown;
        if(id){const s=document.createElement('small');s.style.display='block';s.textContent='（今後の校正の方針）';content.append(s);}
        toggle.textContent='修正方針の変更';
      }catch(e){status(e.message);}finally{toggle.disabled=false;}
    });
    toggle.style.flex='none';
  }
  q('.send').onclick=e=>{if(e.isTrusted)send();};
  async function send(){
    if(q('.send').disabled)return;
    const instruction=prompt.value.trim()||(asking?'':hints[mode.value]),operation=mode.value;
    if(!instruction){status('AIへの質問や、書いてほしいことを入力してください。');prompt.focus();return;}
    const chosen=operation==='style'?patterns.find(p=>p.id===pattern.value):null;
    if(operation==='style'&&!chosen){status('文体変更パターンがまだありません。「編集」→「文体の学習を始める」で、直し方を覚えさせてください。');return;}
    if(operation==='replace' && hasBlocks){status('写真・囲みなどを含む範囲です。置き換える本文だけを選んでください。');return;}
    if(!unchanged()){status('原文が変わりました。対象を選択し直してください。');return;}
    if(!asking)({locate}=writerAISelection(blocks,range));clearResult();status('回答を待っています…');
    const controls=[provider,mode,pattern,prompt,q('.send')];controls.forEach(c=>c.disabled=true);
    try{
      await settleEdits();
      history=[instruction,...history.filter(x=>x!==instruction)].slice(0,50);pos=-1;
      const saved=chrome.storage.local.set({aiProvider:provider.value,aiHistory:history}).catch(()=>{});
      if(provider.value==='local')sendButton.textContent='実行中…';
      const local=provider.value==='local',policy=['proof','style'].includes(operation)?writerProofPolicies.instruction(await writerProofPolicies.load(store),local):{count:0,text:''};
      const request=asking?instruction+(operation==='replace'?'\n\n（選んだ原稿はありません。原稿のいまの位置にそのまま入れる文章だけを書いてください。前置きや説明は書かないでください。）':''):(chosen?writerStyle.instruction(chosen,instruction===hints.style?'':instruction,local):instruction)+policy.text;
      const reply=provider.value==='local' ? await writerLocalReply(operation,request,source,status,controller.signal) : await chrome.runtime.sendMessage({type:'writer-ai',provider:provider.value,mode:chosen?'proof':operation,prompt:request,text:asking?'（選んだ原稿はありません。指示だけに答えてください。）':source});
      if(!el.isConnected)return;
      await saved;await readPast();if(!el.isConnected)return;showOffers();
      if(provider.value==='local')sendButton.textContent='このPCで実行';
      if(!reply?.text)throw Error(reply?.error||'回答がありません。');
      status([reply.model,policy.count?'校正の方針'+policy.count+'件を反映':''].filter(Boolean).join('　'));if(operation==='proof'||chosen){proof(reply.text,reply.units,!!chosen,{provider:provider.value,model:reply.model||'',mode:chosen?'文体変更パターン':'校正',...(chosen?{pattern:chosen.name}:{}),policies:policy.count});return;}
      paragraph(result,reply.text);
      if(operation==='view'){
        button(result,'結果をコピー',async()=>{try{await navigator.clipboard.writeText(reply.text);status('コピーしました。');}catch{status('結果を選択してコピーしてください。');}});
      }else button(result,asking?'この位置に入れる':'この文で置き換える',()=>{
        if(!unchanged()){status('原文が変わりました。選択し直してください。');return;}
        checkpoint(asking?'AI挿入前':'AI置換前');el.close();edit.replaceText(range,reply.text);msg(asking?'AIの答えを入れました。':'選択範囲を置き換えました。');
      });
    }catch(e){if(el.isConnected)status(e.message);}finally{if(provider.value==='local')sendButton.textContent='このPCで実行';controls.forEach(c=>c.disabled=false);}
  };
};
