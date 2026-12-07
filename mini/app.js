'use strict'
const $=id=>document.getElementById(id),on=(id,f)=>$(id).onclick=f,el=(tag,t)=>{let n=document.createElement(tag);n.textContent=t;return n}
const key='hg3mini.01',body=$('body'),tabs=[...document.querySelectorAll('nav button')],id=()=>crypto.randomUUID()
let raw=localStorage.getItem(key),db=JSON.parse(raw)||{docs:[],shared:[],size:18},doc=db.docs.find(x=>x.id===db.last)||db.docs[0],common=!doc
function save(){
 try{if(localStorage.getItem(key)!==raw)throw Error();const data=JSON.stringify(db);localStorage.setItem(key,data);raw=data;$('status').textContent='端末に保存済み'}
 catch{$('status').textContent='未保存・別タブや容量を確認。書き出してください'}
}
function style(){document.body.classList.toggle('dark',!!db.dark);document.body.style.setProperty('--size',db.size+'px');$('size').value=db.size}
style();$('size').oninput=e=>{db.size=+e.target.value;style();save()};on('theme',()=>{db.dark=!db.dark;style();save()})
const title=d=>d.title||'無題',series=d=>d.series||'未分類'
function list(){
 const f=$('filter'),v=f.value;f.replaceChildren(new Option('すべて',''))
 for(const s of new Set(db.docs.map(series)))f.add(new Option(s,s))
 f.value=v;if(f.selectedIndex<0)f.selectedIndex=0
 const l=$('list');l.replaceChildren()
 for(const d of [...db.docs].sort((a,b)=>b.time-a.time)){
 if(f.value&&series(d)!==f.value||!(d.title+'\n'+d.text).toLowerCase().includes($('search').value.toLowerCase()))continue
 const b=el('button','');b.className='card';b.append(el('small',series(d)+'　'+new Date(d.time).toLocaleString('ja-JP')),el('strong',title(d)),el('p',d.text.slice(0,78)));b.onclick=()=>select(d);l.append(b)}
 if(!l.children.length)l.append(el('p',db.docs.length?'該当する原稿がありません。':'新しく書き始めるか、PC版の「本文.md」を開いてください。'))
}
$('filter').onchange=$('search').oninput=list
const marks=s=>s.split('\n').filter(l=>l.includes('<!-- hg3:'))
function count(){$('count').textContent=Array.from(body.value).length+' 字';$('state').textContent=doc.marks.length?'写真・付箋などの印がある行は変更しないでください。':'端末のキーボードから音声入力もできます。'}
function select(d){doc=d;db.last=d.id;common=false;$('title').value=d.title;$('series').value=d.series;body.value=d.text;body.setSelectionRange(0,0);save();count();show(1)}
function create(text='',name=''){let d={text,title:name,series:'',marks:marks(text),time:Date.now(),id:id(),notes:[]};db.docs.push(d);select(d)}
function show(i){
 if(i===1&&!doc)return create()
 document.querySelectorAll('section').forEach((s,j)=>{s.hidden=i!==j;tabs[j].classList.toggle('active',i===j)})
 if(!i)list();if(i===2)notes();window.scrollTo(0,0)
}
tabs.forEach((b,i)=>b.onclick=()=>show(i));if(doc)select(doc);show(0)
on('new',()=>{create();$('title').focus()})
function edit(){Object.assign(doc,{title:$('title').value,series:$('series').value,text:body.value,time:Date.now()});count();save()}
body.oninput=$('title').oninput=$('series').oninput=edit
on('h',()=>{let pos=body.value.slice(0,body.selectionStart).lastIndexOf('\n')+1;const old=body.value.slice(pos).startsWith('## ');body.setRangeText(old?'':'## ',pos,pos+(old?3:0),'end');edit();body.focus()})
function download(name,text){const a=el('a','');a.download=name;a.href=URL.createObjectURL(new Blob([text],{type:name.endsWith('json')?'application/json':'text/markdown;charset=utf-8'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
on('out',()=>{if(JSON.stringify(doc.marks)!==JSON.stringify(marks(doc.text)))return alert('写真や付箋の行が変わりました。元に戻してから保存してください。');download('本文.md','# '+doc.title+'\n'+doc.text+'\n')})
const items=()=>common?db.shared:doc.notes
function notes(){
 $('own').disabled=!doc;$('own').classList.toggle('active',!common);$('all').classList.toggle('active',common);$('which').textContent=common?'全記事で使えるメモ':title(doc)
 $('memo').value=(common?db:doc).draft||''
 const l=$('notes');l.replaceChildren()
 for(const item of items()){
 const c=el('div',''),b=el('button','本文に挿入'),r=el('button','削除');c.className='card';c.append(el('p',item.text),b,r);l.append(c)
 b.disabled=!doc;b.onclick=()=>{show(1);body.setRangeText(item.text,body.selectionEnd,body.selectionEnd,'end');edit();body.focus()}
 r.onclick=()=>{if(confirm('このメモを削除しますか？')){items().splice(items().indexOf(item),1);save();notes()}}
 }}
$('memo').oninput=()=>{(common?db:doc).draft=$('memo').value;save()}
on('own',()=>{common=false;notes()});on('all',()=>{common=true;notes()})
on('add',()=>{const text=$('memo').value;if(!text.trim())return;items().unshift({id:id(),text});(common?db:doc).draft='';save();notes()})
on('clip',()=>{const text=body.value.slice(body.selectionStart,body.selectionEnd);if(!text)return alert('控える文章を選択してください。');doc.notes.unshift({id:id(),text});common=false;save();show(2)})
on('send',()=>download('ポケット.json',JSON.stringify({format:'HG3mini1',common,title:common?'共通':title(doc),notes:items()})))
on('open',()=>$('input').click())
$('input').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return
 try{
 let s=new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()).replace(/\r\n?/g,'\n')
 if(/\.json$/i.test(f.name)){
 const a=JSON.parse(s);if(a.format!=='HG3mini1'||!Array.isArray(a.notes)||!a.notes.every(x=>typeof x.text==='string'&&typeof x.id==='string'))throw Error()
 if(!a.common&&!doc)return alert('先に対象の原稿を開いてください。')
 if(!confirm(a.title+' のメモを「'+(a.common?'共通':title(doc))+'」に追加しますか？'))return
 common=!!a.common;for(const n of a.notes.slice().reverse())if(!items().some(x=>x.id===n.id))items().unshift(n);save();show(2);return
 }
 let lines=s.replace(/\n$/,'').split('\n'),name=lines[0].startsWith('# ')?lines.shift().slice(2):f.name.replace(/\.[^.]*$/,'');create(lines.join('\n'),name)
 }catch{alert('UTF-8の本文.md、テキスト、またはmini用ポケットJSONを選んでください。')}
}
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>$('status').textContent='オフライン準備に失敗')
