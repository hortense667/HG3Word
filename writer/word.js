globalThis.writerWordFile = async function makeWordFile(draft) {
  const {Document, Paragraph, TextRun, ImageRun, ExternalHyperlink, HeadingLevel, Packer} = docx;
  const paragraphs = [];
  let boxDepth = 0;

  function add(children, options = {}) {
    paragraphs.push(new Paragraph({
      indent: boxDepth ? {left: 360 * boxDepth} : undefined,
      ...options, children
    }));
  }
  function lines(text, options = {}) {
    return text.split(/\r?\n/).map((line, i) => new TextRun({...options, text: line, break: i ? 1 : undefined}));
  }
  function inline(node, style = {}) {
    if (node.nodeType === 3) return lines(node.data, style);
    if (node.nodeName === 'BR') return [new TextRun({break: 1})];
    const link = node.nodeName === 'A' && node.getAttribute('href');
    const next = {...style};
    if (node.nodeName === 'STRONG' || node.nodeName === 'B') next.bold = true;
    if (link) next.style = 'Hyperlink';
    const children = Array.from(node.childNodes).flatMap(child => inline(child, next));
    return link ? [new ExternalHyperlink({link, children})] : children;
  }
  async function picture(part) {
    const file = part.file;
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const w = image.naturalWidth, h = image.naturalHeight;
      const scale = Math.min(1, 595 / w, 790 / h);
      let data, type;
      if (['image/png', 'image/jpeg', 'image/gif'].includes(file.type)) {
        type = {'image/png':'png', 'image/jpeg':'jpg', 'image/gif':'gif'}[file.type];
        data = await file.arrayBuffer();
      } else {
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(image, 0, 0);
        const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
        if (!png) throw Error();
        type = 'png'; data = await png.arrayBuffer();
      }
      const photo = new ImageRun({type, data: new Uint8Array(data), transformation: {
        width: Math.max(1,Math.round(w*scale)), height: Math.max(1,Math.round(h*scale))
      }});
      add([photo], {keepNext: Boolean(part.caption)});
      if (part.caption) add(lines(part.caption), {style:'Caption'});
      if (part.url) add([new ExternalHyperlink({link:part.url,children:[new TextRun({text:part.url,style:'Hyperlink'})]})]);
    } catch {
      throw Error('写真「'+file.name+'」をWord用に読み込めませんでした。');
    } finally { URL.revokeObjectURL(url); }
  }

  if (draft.title) add(lines(draft.title), {heading:HeadingLevel.TITLE});
  for (const part of draft.parts) {
    switch(part.kind) {
      case 'attachment':throw Error('Word書き出しには添付未対応です：'+part.file.name);
      case 'photo': await picture(part); break;
      case 'text': case 'heading': case 'subheading': {
        const container = document.createElement('div');
        container.innerHTML = part.html || '';
        add(inline(container), part.kind==='heading' ? {heading:HeadingLevel.HEADING_2} : part.kind==='subheading' ? {heading:HeadingLevel.HEADING_3} : {});
        break;
      }
      case 'boxStart':
        boxDepth++;
        if(part.label) add(lines(part.label), {heading:HeadingLevel.HEADING_3});
        break;
      case 'boxEnd': boxDepth=Math.max(0,boxDepth-1); break;
      case 'blank': add([]); break;
      case 'page': add([], {pageBreakBefore:true}); break;
      case 'rule': add([], {border:{bottom:{style:'single',size:6,color:'7B8C84',space:1}}}); break;
      case 'legacy':
        if(asciiWriterFormat.pendingPhotos(part.source).length){
          for(const slot of asciiWriterFormat.pendingPhotos(part.source))add(lines(['【写真をあとで追加】',slot.name,slot.caption].filter(Boolean).join(' ')));
          break;
        }
        if(part.source?.trim()) throw Error('「原稿の記号」を本文や写真に展開してから書き出してください。');
        break;
      default: throw Error('Wordに変換できない原稿要素があります。');
    }
  }
  const documentFile = new Document({styles:{paragraphStyles:[{id:"Caption",name:"Caption",basedOn:"Normal",next:"Normal",run:{size:20,color:"4A5350"}}]},title:draft.title, sections:[{children:paragraphs}]});
  return Packer.toBlob(documentFile);
};
