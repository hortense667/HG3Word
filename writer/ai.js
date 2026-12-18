// Edge can expose its default model even when explicit Japanese I/O is unavailable.
const writerLocalLanguages=/Edg\//.test(navigator.userAgent) ? {} : {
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
    replace:'日本語で、指示に従って原稿を書き直し、置き換える文章だけを出力してください。',
    view:'選択された原稿について指示に日本語で答えてください。'
  };
  const schema={type:'object',required:['edits'],properties:{edits:{type:'array',items:{
    type:'object',required:['id','after','reason'],properties:{id:{type:'integer',minimum:1},after:{type:'string'},reason:{type:'string'}}
  }}}};
  const units=operation==='proof'?writerProofUnits(source):null;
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
    if(operation==='proof')options.responseConstraint=schema;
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

globalThis.writerAIDialog=async function({ui,blocks,edit,modal,msg,changed,checkpoint}){
  const sel=ui.getSelection?.()||window.getSelection();
  const range=sel.rangeCount && sel.getRangeAt(0).cloneRange();
  if(!range||range.collapsed||!blocks.contains(range.commonAncestorContainer)){msg('本文の文章を選択してから「校正・書き換え」を押してください。');return;}
  const {source,locate,hasBlocks}=writerAISelection(blocks,range);
  if(!source.trim()){msg('本文または見出しの文章を選択してください。');return;}
  const el=modal('校正・書き換え','<p>「使い方」を選ぶと指示が入ります。そのまま実行するか、目的に合わせて書き換えてください。</p><label>送信先 <select class="provider"><option value="gpt">GPT</option><option value="gemini">Gemini</option><option value="local">ブラウザー内蔵（キー不要）</option></select></label><label>使い方 <select class="mode"><option value="replace">選択範囲を置き換える</option><option value="view">結果だけ表示</option><option value="proof">校正案を個別に採用</option></select></label><details><summary>送信する文章</summary><pre class="source"></pre></details><label>指示（↑↓で履歴）<input class="prompt" style="width:100%"></label><details class="edgeSetup" hidden><summary>Edgeで初回の準備が進まないとき</summary><p>Edgeの初回ダウンロードには、プロファイルのあるドライブに約20GBの空きが必要です。</p><p>edge://on-device-internals を開き、「Broker State」の「Enough disk space to install」を確認します。false の行にはEdgeが認識した空き容量と必要量が表示されます。</p><p>Windows側に十分な空きがあるのに false のままなら、原稿を保存してWindowsを再起動し、同じ行を確認してください。true に変わったら、選択した短い一文で「このPCで実行」または「モデルをダウンロードして実行」を押します。</p></details><button class="send">送信</button><section class="result"></section><details class="host"><summary>初回の接続設定</summary>ai-host フォルダーの setup.cmd（Macは setup.command）を実行すると、ブラウザーへの登録とAPIキーの入力をまとめて行えます。次の段階（AI対応のPC、AIサーバー）に進むときも、もう一度実行してください。<p class="extid"></p></details>');
  const q=s=>el.querySelector(s),prompt=q('.prompt'),provider=q('.provider'),mode=q('.mode'),result=q('.result'),status=t=>q('[role=status]').textContent=t;
  el.addEventListener('cancel',()=>{el.addEventListener('close',()=>{
    if(blocks.contains(range.commonAncestorContainer))edit.show(range);
  },{once:true});});
  q('.extid').textContent=chrome.runtime.id;q('.source').style.whiteSpace='pre-wrap';q('.source').textContent=source;
  q('.send').disabled=true;let prefs={};
  try{prefs=await chrome.storage.local.get(['aiProvider','aiMode','aiHistory']);}catch{}
  if(!el.isConnected)return;
  let history=Array.isArray(prefs.aiHistory)?prefs.aiHistory:[],pos=-1,draft='';
  if(['gemini','gpt','local'].includes(prefs.aiProvider))provider.value=prefs.aiProvider;
  mode.value='proof';
  const hints={proof:'校正してください',replace:'読みやすい表現にしてください',view:'見出しを提案してください'};
  const instructions={...hints};
  let activeMode=mode.value;
  prompt.value=instructions[activeMode];
  mode.onchange=()=>{
    instructions[activeMode]=prompt.value;
    activeMode=mode.value;
    prompt.value=instructions[activeMode];
    pos=-1;
    result.replaceChildren();
  };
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
  provider.onchange=providerState;providerState();prompt.focus();prompt.select();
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
  function proof(answer,units){
    const proposals=units?writerAnchoredProposals(units,answer):writerAIProposals(source,answer);
    if(!proposals.length){paragraph(result,'修正候補はありません。');return;}
    paragraph(result,'修正の意図が実際の変更と食い違うことがあります。採用前に「修正前」と「修正後」を読み比べてください。');
    for(const p of proposals){
      const row=document.createElement('section');
      row.style.cssText='margin:12px 0;padding:12px;border:1px solid #cfd8d5;border-radius:8px;background:var(--hg-paper,white)';
      result.append(row);
      const fields=document.createElement('dl');
      fields.style.cssText='margin:0 0 10px';
      row.append(fields);
      const entries=[
        ['修正前',p.before,'#4b5563','#f3f4f6'],
        ['修正後',p.after||'（削除）','#176347','#edf7f1'],
        ['修正の意図',p.reason||'理由の記載はありません。','#684e24','#faf6ed']
      ];
      for(const [name,value,ink,background] of entries){
        const group=document.createElement('div');
        group.style.cssText='margin:0 0 6px;padding:8px 10px;background:var(--hg-panel,'+background+')';
        const label=document.createElement('dt');
        label.style.cssText='font: bold 13px/1.4 sans-serif;color:var(--hg-accent,'+ink+')';
        label.textContent=name;
        const content=document.createElement('dd');
        content.style.cssText='margin:4px 0 0;color:var(--hg-ink,#202824);line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere';
        content.textContent=value;
        group.append(label,content);
        fields.append(group);
      }
      const r=p.index<0||/[\r\n]/.test(p.before+p.after)?null:locate(p.index,p.index+p.before.length);
      // Leave matching text (and its inline formatting) in place when adopting a sentence.
      let change=r,replacement=p.after;
      if(r && units){
        const from=[...p.before],to=[...p.after];
        let left=0,right=0;
        while(left<from.length && left<to.length && from[left]===to[left])left++;
        while(right<from.length-left && right<to.length-left &&
              from[from.length-1-right]===to[to.length-1-right])right++;
        const start=p.index+from.slice(0,left).join('').length;
        const end=p.index+from.slice(0,from.length-right).join('').length;
        if(start===end){
          if(left){
            change=locate(p.index,start);
            change?.collapse(false);
          }else{change=r.cloneRange();change.collapse(true);}
        }else change=locate(start,end);
        replacement=to.slice(left,to.length-right).join('');
      }
      function done(label){for(const b of row.querySelectorAll('button'))b.disabled=true;row.append('　'+label);}
      const accept=button(row,'採用',()=>{
        if(!change || !r || !blocks.contains(r.commonAncestorContainer)||r.toString()!==p.before){done('原文が変わりました');return;}
        checkpoint('AI校正前');change.deleteContents();if(replacement)change.insertNode(document.createTextNode(replacement));changed();done('採用済み');
      });
      if(!r||r.toString()!==p.before){
        accept.disabled=true;
        paragraph(row,'この案は原文の一か所に対応付けられません。必要に応じて修正後の文をコピーできます。');
        if(p.after)button(row,'修正後をコピー',async()=>{
          try{await navigator.clipboard.writeText(p.after);status('修正後の文をコピーしました。');}
          catch{status('修正後の文を選択してコピーしてください。');}
        });
      }
      button(row,'見送り',()=>done('見送り'));
    }
  }
  q('.send').onclick=e=>{if(e.isTrusted)send();};
  async function send(){
    if(q('.send').disabled)return;
    const instruction=prompt.value.trim()||hints[mode.value],operation=mode.value;
    if(operation==='replace' && hasBlocks){status('写真・囲みなどを含む範囲です。置き換える本文だけを選んでください。');return;}
    if(!blocks.contains(range.commonAncestorContainer)||writerAISelection(blocks,range).source!==source){status('原文が変わりました。対象を選択し直してください。');return;}
    result.replaceChildren();status('回答を待っています…');
    const controls=[provider,mode,prompt,q('.send')];controls.forEach(c=>c.disabled=true);
    try{
      history=[instruction,...history.filter(x=>x!==instruction)].slice(0,50);pos=-1;
      const saved=chrome.storage.local.set({aiProvider:provider.value,aiHistory:history}).catch(()=>{});
      if(provider.value==='local')sendButton.textContent='実行中…';
      const reply=provider.value==='local' ? await writerLocalReply(operation,instruction,source,status,controller.signal) : await chrome.runtime.sendMessage({type:'writer-ai',provider:provider.value,mode:operation,prompt:instruction,text:source});
      if(!el.isConnected)return;
      await saved;
      if(provider.value==='local')sendButton.textContent='このPCで実行';
      if(!reply?.text)throw Error(reply?.error||'回答がありません。');
      status(reply.model||'');if(operation==='proof'){proof(reply.text,reply.units);return;}
      paragraph(result,reply.text);
      if(operation==='view'){
        button(result,'結果をコピー',async()=>{try{await navigator.clipboard.writeText(reply.text);status('コピーしました。');}catch{status('結果を選択してコピーしてください。');}});
      }else button(result,'この文で置き換える',()=>{
        if(!blocks.contains(range.commonAncestorContainer)||writerAISelection(blocks,range).source!==source){status('原文が変わりました。選択し直してください。');return;}
        checkpoint('AI置換前');el.close();edit.replaceText(range,reply.text);msg('選択範囲を置き換えました。');
      });
    }catch(e){if(el.isConnected)status(e.message);}finally{if(provider.value==='local')sendButton.textContent='このPCで実行';controls.forEach(c=>c.disabled=false);}
  };
};
