import test from 'node:test'
import assert from 'node:assert/strict'
import {quality,groupAreas,preparePhoto} from '../dist/journal.js'
import {translator} from '../dist/locale.js'
import fs from 'node:fs'
const app=fs.readFileSync(new URL('../dist/app.js',import.meta.url),'utf8')
const pixel = n=>[n,n,n,255]
const level=n=>quality(Array(9).fill(pixel(n)).flat(),3,800)
test('only coarse photo warnings',()=>{
  assert.equal(level(0),'dark')
  assert.equal(level(254),'light')
  assert.equal(level(140),'blur')
  const grid=[35,140,215,35,215,35,140,35,215].flatMap(pixel)
  assert.equal(quality(grid,3,800),'review')
  assert.equal(quality(grid,3,100),'blur')
})
test('group names without mixing sides or changing original order',()=>{
  const rows=['Left','right',' left '].map((name,i)=>({date:'2026-12-01',name,created:i}))
  const groups=groupAreas(rows)
  assert.deepEqual(groups.map(g=>g.map(r=>r.created)),[[2,0],[1]])
  assert.equal(rows[0].created,0)
})
test('dates take precedence over entry order',()=>{
  const rows=[{date:'2026-01-01',name:'A',created:3},{date:'2026-06-05',name:'A',created:1}]
  assert.equal(groupAreas(rows)[0][0].created,1)
})
test('reject active image formats and oversized inputs before decoding',async()=>{
  await assert.rejects(preparePhoto({type:'image/svg+xml',size:2}))
  await assert.rejects(preparePhoto({type:'image/png',size:21*1024*1024}))
})
test('every literal translation key has a value',()=>{
  for(const lang of ['en','hi','mr']){
    for (const [,key] of app.matchAll(/\bt\('([a-zA-Z]+)'\)/g)) assert.ok(translator(lang)(key))
  }
})
test('journal code has no outbound request function and denies connections',()=>{
  assert.doesNotMatch(app,/fetch\(|XMLHttpRequest|sendBeacon|WebSocket/)
  assert.match(fs.readFileSync(new URL('../dist/index.html',import.meta.url),'utf8'),/connect-src 'none'/)
})

import {strings} from '../dist/locale.js'
import {pdfPages,wrapText} from '../dist/pdf.js'

test('all labels including warnings and optional observations have three explicit translations',()=>{
  for(const [key,values] of Object.entries(strings)){
    assert.equal(values.length,3,key)
    assert.ok(values.every(v=>typeof v==='string' && v.trim()),key)
  }
  for(const key of ['blur','dark','light','review','document','itch','dry','bleed','change','pain','invalid','dimensions','tooBig','pdfError'])
    assert.ok(Object.hasOwn(strings,key),key)
})
test('no fixtures or automatic photo date on a fresh form',()=>{
  assert.doesNotMatch(app,/example-|demoEntries|sampleEntries/)
  assert.doesNotMatch(app,/existing\?\.date\s*\|\|\s*dateOf/)
})
test('reject disguised images, ordinary text and empty files',async()=>{
  for(const type of ['image/png','text/plain','image/webp'])
    await assert.rejects(preparePhoto(new Blob(['a plain text file'],{type})),/invalid/)
  await assert.rejects(preparePhoto(new Blob([],{type:'image/jpeg'})),/invalid/)
})
test('document warning follows repeated strokes on both dark and light backgrounds',()=>{
  for(const bg of [20,235]){
    const lines=Array.from({length:80*40},(_,i)=>Math.floor(i/80)%8<4 && i%4===0?255-bg:bg)
    assert.equal(quality(lines.flatMap(pixel),80,640),'document')
  }
})
test('changing hue at comparable luminance does not change the capture hint',()=>{
  for(const rgb of [[200,75,60,255],[60,105,175,255],[100,100,100,255]])
    assert.equal(quality(Array(200).fill(rgb).flat(),20,500),'blur')
})
test('wrap notes without losing Devanagari clusters or paragraphs',()=>{
  assert.deepEqual(wrapText('किकि\nमराठी',x=>x.length<=2),['कि','कि','म','रा','ठी'])
  const note='first note with a longword'
  assert.equal(wrapText(note,x=>x.length<=4).join(''),note)
})
test('PDF byte offsets point to each object and the cross reference table',async()=>{
  const jpeg=new Blob([new Uint8Array([255,216,255,217])],{type:'image/jpeg'})
  const page={jpeg,width:1,height:1}
  const doc=pdfPages([page,page])
  assert.equal(doc.type,'application/pdf')
  const bytes=Buffer.from(await doc.arrayBuffer()).toString('latin1')
  assert.match(bytes,/^%PDF-1.4/)
  assert.match(bytes,/\/Count 2 /)
  const start=Number(bytes.match(/startxref\n(\d+)\n%%EOF/)[1])
  assert.equal(bytes.slice(start,start+4),'xref')
  const offsets=[...bytes.matchAll(/^(\d+) 00000 n /gm)]
  assert.equal(offsets.length,8)
  offsets.forEach(([,raw],i)=>assert.ok(bytes.slice(+raw).startsWith((i+1)+' 0 obj\n')))
})
