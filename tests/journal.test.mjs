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
