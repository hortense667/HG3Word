globalThis.writerPhoto=async function(file,mount){
 const image=await createImageBitmap(file);
 const d=document.createElement('dialog');mount.append(d);
 d.style.cssText='width:min(820px,90vw);max-height:90vh;overflow:auto;border:1px solid #abc;padding:20px';
 d.innerHTML='<b>写真を編集</b><p>残す範囲を写真上でドラッグしてください。</p><canvas style="width:100%;max-height:48vh;object-fit:fill;touch-action:none;cursor:crosshair"></canvas><p><label>傾き（度） <input class="angle" type="number" min="-180" max="180" step="0.1" value="0"></label>　<label>明るさ <input class="light" type="range" min="30" max="200" value="100"></label></p><p><label>余白を埋める <select class="pad"><option value="">しない</option><option value="1">正方形</option><option value="4/3">4：3</option><option value="edge5">外フチを付ける（5ピクセル）</option><option value="edge10">外フチを付ける（10ピクセル）</option></select></label>　<label>余白の色 <select class="padColor"><option value="#eeeeee">薄いグレー</option><option value="#ffffff">白</option><option value="#e3eefa">薄いブルー</option><option value="#e6f4ea">薄いグリーン</option><option value="#fdf6dc">薄いイエロー</option><option value="#fce8ec">薄いピンク</option><option value="#f3ede3">薄いベージュ</option></select></label></p><p class="padView" hidden><span style="font-size:12px;color:#555">仕上がり（余白込み）</span><br><canvas class="padPreview" style="border:1px solid #ccd"></canvas></p><label>仕上がりの横幅（px）<input class="width" type="number" min="1" max="16384" placeholder="切り抜いた幅（余白込み）"></label> <button class="reset">範囲を解除</button><p><button class="ok">加工版を使用</button> <button class="cancel">キャンセル</button></p><output></output>';
 const q=s=>d.querySelector(s),c=q('canvas'),angle=q('.angle'),light=q('.light'),pad=q('.pad'),padColor=q('.padColor');let rect=null,start=null;
 function geometry(){const r=Number(angle.value)*Math.PI/180;return {r,w:Math.ceil(Math.abs(image.width*Math.cos(r))+Math.abs(image.height*Math.sin(r))),h:Math.ceil(Math.abs(image.width*Math.sin(r))+Math.abs(image.height*Math.cos(r)))};}
 function paint(ctx,g){ctx.filter='brightness('+light.value+'%)';ctx.translate(g.w/2,g.h/2);ctx.rotate(g.r);ctx.drawImage(image,-image.width/2,-image.height/2);}
 function draw(){const g=geometry(),k=Math.min(1,820/g.w,450/g.h);c.width=Math.max(1,Math.round(g.w*k));c.height=Math.max(1,Math.round(g.h*k));c.style.width='min(100%,'+c.width+'px)';c.style.height='auto';c.style.maxHeight='none';const ctx=c.getContext('2d');ctx.save();ctx.scale(c.width/g.w,c.height/g.h);paint(ctx,g);ctx.restore();if(rect){ctx.strokeStyle='white';ctx.lineWidth=3;ctx.strokeRect(rect.x*c.width,rect.y*c.height,rect.w*c.width,rect.h*c.height);ctx.strokeStyle='#12634f';ctx.lineWidth=1;ctx.strokeRect(rect.x*c.width,rect.y*c.height,rect.w*c.width,rect.h*c.height);}preview();}
 function layout(g,a){const sw=g.w*a.w,sh=g.h*a.h,r=pad.value==='1'?1:pad.value==='4/3'?4/3:0;let W=sw,H=sh;if(r){if(sw/sh<r)W=sh*r;else H=sw/r;}return {sw,sh,W,H};}
 const edge=()=>pad.value.startsWith('edge')?Number(pad.value.slice(4)):0;
 // 仕上がりの大きさと、写真を置く位置。外フチは、横幅を指定しても仕上がりで決まった太さになる。
 function frame(g,a,width){
   const L=layout(g,a),e=edge();
   if(e){const cw=width?width-2*e:Math.max(1,Math.round(L.sw)),ch=Math.max(1,Math.round(cw*L.sh/L.sw));return {w:cw+2*e,h:ch+2*e,x:e,y:e,cw,ch,kx:cw/L.sw,ky:ch/L.sh};}
   const w=width||Math.max(1,Math.round(L.W)),k=w/L.W;
   return {w,h:Math.max(1,Math.round(w*L.H/L.W)),x:(L.W-L.sw)*k/2,y:(L.H-L.sh)*k/2,cw:L.sw*k,ch:L.sh*k,kx:k,ky:k};
 }
 function render(ctx,g,a,F){
   if(pad.value){
     ctx.fillStyle=padColor.value;ctx.fillRect(0,0,F.w,F.h);
     // 切り抜きで落とした部分が余白に出ないようにする。
     const x=Math.round(F.x),y=Math.round(F.y);ctx.beginPath();ctx.rect(x,y,Math.round(F.x+F.cw)-x,Math.round(F.y+F.ch)-y);ctx.clip();
   }
   ctx.translate(F.x,F.y);ctx.scale(F.kx,F.ky);ctx.translate(-a.x*g.w,-a.y*g.h);paint(ctx,g);
 }
 function preview(){
   const v=q('.padView'),p=q('.padPreview');v.hidden=!pad.value;if(!pad.value)return;
   const g=geometry(),a=rect||{x:0,y:0,w:1,h:1},width=Number(q('.width').value),e=edge();
   let F=frame(g,a,Number.isInteger(width)&&width>2*e&&width<=16384?width:0);
   const k=Math.min(200/F.w,150/F.h);
   if(e){
     // 縮小しても細いフチが見えるように、見本では1ピクセルより細くしない。
     const line=Math.max(1,Math.round(e*k)),cw=Math.max(1,Math.round(F.cw*k)),ch=Math.max(1,Math.round(F.ch*k));
     F={w:cw+2*line,h:ch+2*line,x:line,y:line,cw,ch,kx:F.kx*cw/F.cw,ky:F.ky*ch/F.ch};
   }else F={w:Math.max(1,Math.round(F.w*k)),h:Math.max(1,Math.round(F.h*k)),x:F.x*k,y:F.y*k,cw:F.cw*k,ch:F.ch*k,kx:F.kx*k,ky:F.ky*k};
   p.width=F.w;p.height=F.h;const ctx=p.getContext('2d');ctx.save();render(ctx,g,a,F);ctx.restore();
 }
 function pos(e){const b=c.getBoundingClientRect();return [Math.max(0,Math.min(1,(e.clientX-b.left)/b.width)),Math.max(0,Math.min(1,(e.clientY-b.top)/b.height))];}
 c.onpointerdown=e=>{start=pos(e);c.setPointerCapture(e.pointerId)};
 c.onpointermove=e=>{if(!start)return;const [x,y]=pos(e);rect={x:Math.min(start[0],x),y:Math.min(start[1],y),w:Math.abs(start[0]-x),h:Math.abs(start[1]-y)};draw()};
 c.onpointerup=c.onpointercancel=()=>{start=null;if(rect&&(!rect.w||!rect.h))rect=null;draw()};
 angle.oninput=()=>{rect=null;draw()};light.oninput=draw;pad.onchange=padColor.onchange=q('.width').oninput=preview;q('.reset').onclick=()=>{rect=null;draw()};draw();d.showModal();
 return new Promise(resolve=>{
   function end(v){image.close();d.close();d.remove();resolve(v)}
   q('.cancel').onclick=()=>end(null);d.oncancel=e=>{e.preventDefault();end(null)};
   q('.ok').onclick=async()=>{try{const g=geometry(),a=rect||{x:0,y:0,w:1,h:1},width=Number(q('.width').value);
     if(!Number.isInteger(width)||width<0||(q('.width').value&&width<=2*edge()))throw Error('仕上がりの横幅を確かめてください。');
     const F=frame(g,a,width),{w,h}=F;
     if(!Number.isInteger(w)||w<1||w>16384||h>16384||w*h>64000000)throw Error('仕上がりサイズを小さくしてください。');
     const out=document.createElement('canvas');out.width=w;out.height=h;const ctx=out.getContext('2d');render(ctx,g,a,F);
     const blob=await new Promise(r=>out.toBlob(r,'image/png'));if(!blob)throw Error('画像を書き出せません。');
     end({file:new File([blob],file.name.replace(/\.[^.]+$/,'')+'.png',{type:'image/png'}),note:'傾き '+angle.value+'°／明るさ '+light.value+'%／'+w+'×'+h+(rect?'／切り抜き':'')+(pad.value?(edge()?'／':'／余白 ')+pad.selectedOptions[0].text+'・'+padColor.selectedOptions[0].text:'')});
   }catch(e){q('output').textContent=e.message}};
 });
};
