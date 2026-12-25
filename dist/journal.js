// Local capture hints only. No colour or skin categories, face analysis, OCR or medical inference.
export function quality(pixels, width, shortEdge) {
  const count = pixels.length / 4
  const gray = new Float32Array(count)
  let clipped = 0, glare = 0, edges = 0, high = 0
  for (let i=0; i<count; i++) {
    const j = 4*i
    const y = gray[i] = .2126*pixels[j]+.7152*pixels[j+1]+.0722*pixels[j+2]
    if (y<12) clipped++
    if (y>245) glare++
    high = Math.max(y,high)
    if (i>=width && i%width) edges += Math.abs(y-gray[i-1])+Math.abs(y-gray[i-width])
  }
  // Near-black clipping across the frame, not the average shade of a subject.
  if (clipped/count > .75 && high < 85) return 'dark'
  // Repeated rows of short, sharp strokes separated by blank rows.
  // Use local contrast in either direction so the page need not be white.
  let bands=0, lines=0, gap=3
  for(let y=0;y<count/width;y++){
    let jumps=0
    for(let i=y*width+1;i<(y+1)*width;i++)
      if(Math.abs(gray[i]-gray[i-1])>48) jumps++
    if(jumps>=Math.max(10,width*.055)){
      if(gap>=2) bands++
      lines++
      gap=0
    }else gap++
  }
  if(bands>=4 && lines>=10) return 'document'
  if(glare/count>.65) return 'light'
  if(shortEdge<300 || edges/count<2.5) return 'blur'
  return 'review'
}

export async function preparePhoto(file) {
  if(file.size>20*1024*1024) throw Error('tooBig')
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || !file.size) throw Error('invalid')
  const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer())
  const sig=String.fromCharCode(...bytes)
  if(!(sig.startsWith('\xff\xd8\xff') || sig.startsWith('\x89PNG\r\n\x1a\n') ||
    (sig.startsWith('RIFF') && sig.slice(8)==='WEBP'))) throw Error('invalid')
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src=url
    await img.decode()
    const w=img.naturalWidth, h=img.naturalHeight
    if (!w || !h || w*h>65000000 || Math.max(w/h,h/w)>12) throw Error('dimensions')
    const canvas=document.createElement('canvas')
    const ctx=canvas.getContext('2d')
    function draw(max) {
      const s=Math.min(1,max/Math.max(w,h))
      canvas.width=Math.max(1,Math.round(w*s))
      canvas.height=Math.max(1,Math.round(h*s))
      ctx.fillStyle='white'
      ctx.fillRect(0,0,canvas.width,canvas.height)
      ctx.drawImage(img,0,0,canvas.width,canvas.height)
    }
    draw(320)
    const tip=quality(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,Math.min(w,h))
    draw(1600)
    const image=canvas.toDataURL('image/jpeg',.91)
    if (!image.startsWith('data:image/jpeg;')) throw Error('encode')
    return {image,tip}
  } finally { URL.revokeObjectURL(url) }
}

export function groupAreas(data) {
  const groups=new Map()
  const sorted=[...data].sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created)
  for (const e of sorted) {
    const key=e.name.trim().toLowerCase().normalize()
    if(!groups.has(key)) groups.set(key,[])
    groups.get(key).push(e)
  }
  return [...groups.values()]
}

export function openJournal() {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('dermatrace-journal',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('entries',{keyPath:'id'})
    req.onerror=()=>reject(req.error)
    req.onblocked=()=>reject(Error('blocked'))
    req.onsuccess=()=>{
      const db=req.result
      db.onversionchange=()=>db.close()
      resolve((method,value)=>new Promise((done,fail)=>{
        const tx=db.transaction('entries',method==='getAll'?'readonly':'readwrite')
        const store=tx.objectStore('entries')
        const request=method==='getAll'?store.getAll():store[method](value)
        tx.oncomplete=()=>done(request.result)
        tx.onabort=()=>fail(tx.error)
      }))
    }
  })
}
