const run=document.querySelector('#run');
const report=document.querySelector('#report');
run.onclick=async()=>{
  run.disabled=true;
  report.textContent='';
  const log=text=>{report.textContent+=text+'\n'};
  const api=globalThis.LanguageModel;
  if(!api?.create){log('この画面にPrompt APIがありません。');run.disabled=false;return;}
  let session,finished=false,timer;
  function timed(task,stage){
    return Promise.race([task,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error(stage+'で90秒経過しました。')),90000);
    })]).finally(()=>clearTimeout(timer));
  }
  try{
    log('標準モデルを起動中…');
    // Preserve user activation and exercise the zero-argument API independently.
    const creating=api.create().then(value=>{
      if(finished){value.destroy();return;}
      return value;
    });
    Promise.resolve().then(()=>api.availability()).then(state=>{
      if(!finished)log('利用状態：'+state);
    }).catch(()=>{});
    session=await timed(creating,'モデルの起動');
    log('起動成功。テスト文を実行中…');
    const answer=await timed(session.prompt('Reply with the word OK.'),'回答生成');
    log('回答：'+answer);
  }catch(error){log('診断結果：'+error.message);}
  finally{finished=true;session?.destroy();run.disabled=false;}
};
