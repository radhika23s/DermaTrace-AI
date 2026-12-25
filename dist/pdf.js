// Draw locally so the browser shapes Devanagari and mixed-script notes exactly as on screen.
// A page is a JPEG inside a PDF. No external fonts, network requests or PDF text interpolation.
export function pdfPages(pages) {
  const chunks=[], offsets=[0]
  let size=0
  const add=value=>{ chunks.push(value); size+=typeof value==='string'?value.length:value.size }
  const start=id=>{ offsets[id]=size; add(`${id} 0 obj\n`) }
  add('%PDF-1.4\n')
  start(1)
  add('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')
  start(2)
  add(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_,i)=>3+i*3+' 0 R').join(' ')}] >>\nendobj\n`)
  pages.forEach(({jpeg,width,height},i)=>{
    const id=3+i*3
    start(id)
    add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /P ${id+1} 0 R >> >> /Contents ${id+2} 0 R >>\nendobj\n`)
    start(id+1)
    add(`<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.size} >>\nstream\n`)
    add(jpeg)
    add('\nendstream\nendobj\n')
    start(id+2)
    const draw='q 595 0 0 842 0 0 cm /P Do Q\n'
    add(`<< /Length ${draw.length} >>\nstream\n${draw}endstream\nendobj\n`)
  })
  const xref=size
  add(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`)
  for(const offset of offsets.slice(1)) add(String(offset).padStart(10,'0')+' 00000 n \n')
  add(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`)
  return new Blob(chunks,{type:'application/pdf'})
}

export function wrapText(text, fits) {
  const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null
  const lines=[]
  for(const paragraph of text.split('\n')){
    let line=''
    for(const word of paragraph.split(/(\s+)/u)){
      if(fits(line+word)){line+=word;continue}
      if(line) lines.push(line)
      line=''
      const chars=segmenter?Array.from(segmenter.segment(word),s=>s.segment):[...word]
      for(const char of chars){
        if(line && !fits(line+char)){lines.push(line);line=''}
        line+=char
      }
    }
    lines.push(line)
  }
  return lines
}

export async function makeReport(entries,{photos,t,date}){
  if(!entries.length) throw Error('empty')
  const canvas=document.createElement('canvas')
  canvas.width=1190
  canvas.height=1684
  const c=canvas.getContext('2d')
  const pages=[]
  const font=(size,bold=false)=>`${bold?700:400} ${size}px DM, Devanagari, sans-serif`
  await Promise.all([document.fonts.load(font(26),'Aअ'),document.fonts.load(font(36,true),'Aअ')])
  c.scale(2,2)
  const text=(s,y,size=13,bold=false,color='#352329')=>{
    c.fillStyle=color
    c.font=font(size,bold)
    c.fillText(s,40,y)
  }
  const lines=(s,size,bold=false)=>{
    c.font=font(size,bold)
    return wrapText(s,x=>c.measureText(x).width<=515)
  }
  const page=async()=>{
    c.fillStyle='#e9dfda'
    c.fillRect(40,755,515,1)
    lines(t('note'),10).forEach((line,i)=>text(line,776+i*15,10,false,'#65575a'))
    text(String(pages.length+1),818,10)
    const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.94))
    if(!jpeg || jpeg.type!=='image/jpeg') throw Error('encode')
    pages.push({jpeg,width:canvas.width,height:canvas.height})
  }
  for(const e of entries){
    let y
    function header(){
      c.fillStyle='white'
      c.fillRect(0,0,595,842)
      text('DermaTrace AI   /   '+t('report'),52,15,true,'#91352e')
      y=98
      for(const line of lines(e.name,21,true)){text(line,y,21,true);y+=31}
      text(date(e.date),y,13,false,'#65575a')
      y+=26
    }
    header()
    if(photos){
      const img=new Image()
      img.src=e.image
      await img.decode()
      const scale=Math.min(515/img.naturalWidth,342/img.naturalHeight)
      const w=img.naturalWidth*scale,h=img.naturalHeight*scale
      c.drawImage(img,40,y,w,h)
      y+=h+10
    }
    for(const [value,bold] of [[e.tags.map(t).join(' · '),true],[e.notes,false]]){
      if(!value) continue
      y+=20
      for(const line of lines(value,13,bold)){
        if(y>735){await page();header()}
        text(line,y,13,bold)
        y+=21
      }
    }
    await page()
  }
  return pdfPages(pages)
}
