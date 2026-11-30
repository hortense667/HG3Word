function writerVoice({ui,blocks,edit,menu,header,msg,available,article,listener}){
  const toggle=document.createElement('button');
  toggle.textContent='音声入力を開始…';
  toggle.title='Chromeの音声認識を使用します。音声は認識サービスで処理される場合があります。';
  menu.querySelector('.commands').append(toggle);
  const stop=document.createElement('button');
  stop.textContent='● 音声入力を停止';
  stop.hidden=true;
  header.append(stop);
  let session=null,composing=false,pending='',restart=0;
  function finish(message){
    const old=session;
    session=null;
    clearTimeout(restart);
    pending='';
    composing=false;
    old?.recognition.abort();
    stop.hidden=true;
    toggle.disabled=false;
    if(message)msg(message);
  }
  function dictationText(raw,left){
    // Include the preceding manuscript character only as context for a leading space.
    const prefix=left.slice(-2);
    const japanese=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}々〆ー、。！？「」『』（）・]/u;
    const text=prefix+raw;
    const cleaned=raw.replace(/[\p{Zs}\t\u200b]+/gu,(space,offset)=>{
      const before=text.slice(0,prefix.length+offset);
      const after=raw.slice(offset+space.length);
      if(!before||japanese.test(Array.from(before).pop())||japanese.test(Array.from(after)[0]||''))return '';
      return ' ';
    });
    return cleaned;
  }
  function insert(){
    if(!pending||composing)return;
    const sel=ui.getSelection?.()||window.getSelection();
    const node=sel?.focusNode;
    const line=(node?.nodeType===1?node:node?.parentElement)?.closest('.text');
    if(ui.activeElement!==blocks||!line||!blocks.contains(line)){
      finish('音声入力を停止しました。本文にカーソルを置いて再開してください。');return;
    }
    const caret=document.createRange();
    caret.setStart(node,sel.focusOffset);caret.collapse(true);
    const preceding=caret.cloneRange();
    preceding.setStart(line,0);
    const text=dictationText(pending,preceding.toString());pending='';
    if(text)edit.replaceText(caret,text);
  }
  blocks.addEventListener('compositionstart',()=>{composing=true;},listener);
  blocks.addEventListener('compositionend',()=>{
    composing=false;
    const current=session;
    setTimeout(()=>{if(current&&current===session)insert();},0);
  },listener);
  stop.onclick=()=>finish('音声入力を停止しました。');
  listener.signal.addEventListener('abort',()=>finish(),{once:true});
  document.addEventListener('visibilitychange',()=>{if(session&&document.hidden)finish('音声入力を停止しました。');},listener);
  window.addEventListener('pagehide',()=>finish(),listener);
  ui.addEventListener('focusin',e=>{
    if(session&&e.target!==blocks&&!blocks.querySelector('.text:focus')&&e.target!==stop)finish('音声入力を停止しました。');
  },listener);
  toggle.onclick=()=>{
    if(!available()||session)return;
    const Recognition=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;
    if(!Recognition){msg('このブラウザーでは音声入力を利用できません。');return;}
    const sel=ui.getSelection?.()||window.getSelection();
    const range=sel.rangeCount?sel.getRangeAt(0).cloneRange():null;
    if(!range||!blocks.contains(range.endContainer)){
      msg('先に本文の入力位置をクリックしてから「音声入力を開始…」を選んでください。');return;
    }
    range.collapse(false);
    blocks.focus();sel.removeAllRanges();sel.addRange(range);
    const recognition=new Recognition();
    recognition.lang='ja-JP';recognition.continuous=true;recognition.interimResults=false;
    const current={recognition,article:article()};
    session=current;stop.hidden=false;toggle.disabled=true;
    function valid(){return current===session&&available()&&article()===current.article&&!document.hidden;}
    recognition.onresult=e=>{
      if(!valid())return;
      for(let i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal)pending+=e.results[i][0].transcript;
      insert();
    };
    recognition.onerror=e=>{
      if(session!==current||e.error==='no-speech')return;
      finish('音声入力を停止しました（'+e.error+'）。マイクの許可と接続を確認してください。');
    };
    function start(){
      if(!valid()){if(session===current)finish();return;}
      try{recognition.start();}catch(e){finish('音声入力を開始できません：'+e.message);}
    }
    recognition.onend=()=>{if(session===current)restart=setTimeout(start,350);};
    recognition.onstart=()=>{if(valid())msg('音声入力中。本文にはキーボードでも入力できます。');};
    start();
  };
  // Opening the menu with the mouse should preserve the manuscript caret.
  for(const element of [menu.querySelector('summary'),toggle])
    element.addEventListener('mousedown',e=>e.preventDefault(),listener);
  return ()=>{if(session)finish();};
}
