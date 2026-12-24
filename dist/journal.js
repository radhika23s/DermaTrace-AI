// Non-clinical helpers. Only inspect pixels for coarse exposure and sharpness hints.
export function quality(pixels, width, shortEdge) {
  const count = pixels.length / 4
  let dark = 0, light = 0, edges = 0
  const gray = new Float32Array(count)
  for (let i=0; i<count; i++) {
    const j = 4*i
    const y = gray[i] = .2126*pixels[j]+.7152*pixels[j+1]+.0722*pixels[j+2]
    if (y<15) dark++
    if (y>245) light++
    if (i>=width && i%width) edges += Math.abs(y-gray[i-1])+Math.abs(y-gray[i-width])
  }
  if (dark/count > .55) return 'dark'
  if (light/count > .55) return 'light'
  if (shortEdge<300 || edges/count < 2.5) return 'blur'
  return 'review'
}

export async function preparePhoto(file) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>20*1024*1024) throw Error('format')
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src=url
    await img.decode()
    const w=img.naturalWidth, h=img.naturalHeight
    if (!w || !h || w*h>65000000 || Math.max(w/h,h/w)>12) throw Error('size')
    const canvas=document.createElement('canvas')
    const ctx=canvas.getContext('2d')
    function draw(max) {
      const s=Math.min(1,max/Math.max(w,h))
      canvas.width=Math.round(w*s)
      canvas.height=Math.round(h*s)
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
