globalThis.writerVersions=(()=>{
  function shape(p){
    switch(p.kind){
      case 'attachment':return {kind:p.kind,key:p.key,media:p.media,audioTitle:p.audioTitle,author:p.author,cursorGap:p.cursorGap};
      case 'photo':return {kind:p.kind,key:p.key,alt:p.alt||'',caption:p.caption||'',url:p.url||'',newtab:!!p.newtab,cursorGap:p.cursorGap};
      case 'boxStart':return {kind:p.kind,label:p.label||'',cursorGap:p.cursorGap};
      case 'legacy':return {kind:p.kind,source:p.source||'',cursorGap:p.cursorGap};
      default:return {kind:p.kind,html:p.html||'',cursorGap:p.cursorGap};
    }
  }
  function part(p){const result=shape(p);if(p.sticky!==undefined)result.sticky=p.sticky;return result;}
  function capture(d,label){
    return {title:d.title,parts:d.parts.map(part),cursorTail:d.cursorTail||'',label,time:Date.now()};
  }
  // Find unchanged paragraphs in order. Only two rows of the LCS table are kept.
  function scores(a,b){
    let row=new Uint32Array(b.length+1);
    for(const v of a){
      let diagonal=0;
      for(let j=1;j<=b.length;j++){
        const prev=row[j];
        row[j]=v===b[j-1]?diagonal+1:Math.max(prev,row[j-1]);diagonal=prev;
      }
    }
    return row;
  }
  function anchors(a,b,x,y,out){
    while(a.length && b.length && a[0]===b[0]){
      let n=0;while(n<a.length && n<b.length && a[n]===b[n]){out.push([x+n,y+n]);n++;}
      a=a.slice(n);b=b.slice(n);x+=n;y+=n;
    }
    if(!a.length||!b.length)return;
    if(a.length===1){const j=b.indexOf(a[0]);if(j>=0)out.push([x,y+j]);return;}
    const mid=Math.floor(a.length/2),left=a.slice(0,mid),right=a.slice(mid);
    const forward=scores(left,b),back=scores([...right].reverse(),[...b].reverse());
    let split=0;for(let j=1;j<=b.length;j++)if(forward[j]+back[b.length-j]>forward[split]+back[b.length-split])split=j;
    anchors(left,b.slice(0,split),x,y,out);anchors(right,b.slice(split),x+mid,y+split,out);
  }
  function changes(old,current){
    const hits=[],result=[];
    anchors(old.parts.map(p=>JSON.stringify(part(p))),current.parts.map(p=>JSON.stringify(part(p))),0,0,hits);
    let a=0,b=0;
    for(const [i,j] of [...hits,[old.parts.length,current.parts.length]]){
      const length=Math.max(i-a,j-b);
      for(let n=0;n<length;n++)result.push({at:b+Math.min(n,j-b),remove:n<j-b?1:0,old:n<i-a?old.parts[a+n]:null,current:n<j-b?current.parts[b+n]:null});
      a=i+1;b=j+1;
    }
    return result;
  }
  function balanced(parts){let n=0;for(const p of parts){if(p.kind==='boxStart')n++;if(p.kind==='boxEnd' && --n<0)return false;}return n===0;}
  return {capture,changes,balanced};
})();
