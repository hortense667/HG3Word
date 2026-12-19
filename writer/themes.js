// Import the workbench palette from a standalone VS Code color theme.
globalThis.writerThemes=(()=>{
  const paletteKeys=['paper','panel','ink','muted','line','accent','active','selection','selection-ink'];
  const hex=/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i;
  function readTheme(source,filename){
    // Keep quoted strings intact while stripping JSONC comments and trailing commas.
    const strings=/"(?:\\[\s\S]|[^"\\])*"|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g;
    let raw=source.replace(/^\uFEFF/,'').replace(strings,s=>s.startsWith('"')?s:' ');
    raw=raw.replace(/"(?:\\[\s\S]|[^"\\])*"|,(?=\s*[}\]])/g,s=>s===','?'':s);
    let data;
    try{data=JSON.parse(raw);}catch{throw Error('JSON／JSONC形式のテーマを選んでください。');}
    if(data?.include)throw Error('継承元を含むテーマです。VS Codeで現在の設定からテーマを生成して保存してください。');
    const colors=data?.colors;
    if(!colors||!Object.values(colors).some(v=>typeof v==='string'&&hex.test(v)))throw Error('画面の配色（colors）が見つかりません。VS Codeから生成したテーマを選んでください。');
    const dark=/dark/i.test(data.type||'')||(!data.type&&brightness(colors['editor.background']||'#ffffff')<0.4);
    const pick=(keys,fallback)=>keys.map(k=>colors[k]).find(v=>typeof v==='string'&&hex.test(v))||fallback;
    const paper=pick(['editor.background'],dark?'#1e1e1e':'#ffffff');
    const ink=pick(['editor.foreground','foreground'],dark?'#dddddd':'#333333');
    return {name:String(data.name||filename.replace(/(?:-color-theme)?\.jsonc?$/i,'')).slice(0,100),
      dark,palette:{paper,ink,panel:pick(['sideBar.background','panel.background'],paper),
        muted:pick(['descriptionForeground','sideBar.foreground'],ink),
        line:pick(['panel.border','sideBar.border','contrastBorder'],dark?'#555555':'#aaaaaa'),
        accent:pick(['textLink.foreground','focusBorder'],dark?'#89caff':'#235582'),
        active:pick(['list.hoverBackground','list.inactiveSelectionBackground'],dark?'#343a40':'#e6ebef'),
        selection:pick(['editor.selectionBackground'],dark?'#375776':'#bedcfa'),
        'selection-ink':pick(['editor.selectionForeground'],ink)}};
  }
  function brightness(c){
    if(!hex.test(c))return 1;
    let v=c.slice(1);if(v.length<5)v=[...v].map(x=>x+x).join('');
    return [0.2126,0.7152,0.0722].reduce((a,w,i)=>a+w*parseInt(v.slice(i*2,i*2+2),16)/255,0);
  }
  const presets=[
    ['forest','深緑','#182a24','#102019','#e1eee1','#acc4b6','#587868','#a5ddba','#304e3e'],
    ['indigo','藍','#1c2340','#141a30','#edf0ff','#bcc4e1','#566489','#a9c7ff','#333f64'],
    ['plum','葡萄','#302236','#231a2a','#f5eaf7','#d9c0df','#806385','#f4bdec','#513951'],
    ['amber','琥珀','#231e17','#191610','#ffe5b6','#d6bd97','#816947','#ffc876','#483822'],
    ['mint','薄荷','#f0faf4','#def0e5','#19392d','#466656','#92af9e','#205f42','#c8e6d6'],
    ['sakura','桜','#fff6f7','#f5e5e9','#422c36','#725864','#be9ca9','#91385f','#f1d7e1'],
    ['shiosai','潮騒','#213f52','#1b3546','#f4f8f5','#a9dcb4','#4f8296','#97ecf4','#35667a'],
    ['yoisumire','宵菫','#37316f','#2e295f','#f8f6f0','#dcdca0','#6f6ab0','#8be68a','#40627a'],
    ['natsuzora','夏空','#2f4f7d','#28446d','#f6f8f2','#b4dfae','#6688b8','#8fe693','#3b6b80']
  ].map(([id,name,paper,panel,ink,muted,line,accent,active])=>[id,{name,dark:brightness(paper)<0.4,palette:{paper,panel,ink,muted,line,accent,active,selection:accent,'selection-ink':paper}}]);
  // doki_ 系は一覧に出さない。選んでいた場合は、似た標準テーマ（なければ標準）で表示する。
  const hidden=name=>/^doki[_\s-]/i.test(name||'');
  const similar={doki_miku:'shiosai',doki_cinammon:'yoisumire',doki_konata:'natsuzora'};
  function apply(host,theme){
    for(const key of paletteKeys){
      const prop='--hg-'+key,value=theme?.palette?.[key];
      if(typeof value==='string'&&hex.test(value))host.style.setProperty(prop,value);
      else host.style.removeProperty(prop);
    }
    if(theme)host.style.colorScheme=theme.dark?'dark':'light';else host.style.removeProperty('color-scheme');
  }
  return {readTheme,apply,presets,hidden,similar};
})();
