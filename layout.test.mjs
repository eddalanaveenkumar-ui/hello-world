import {chromium} from 'playwright-core'
import {browserOptions} from './browser-options.mjs'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const browser=await chromium.launch(browserOptions())
try{
 const tab=await browser.newPage()
 const html=await readFile('index.html','utf8')
 await tab.setContent(html.replace(/<script[\s\S]*?<\/script>/g,''))
 await tab.evaluate(()=>{
  document.querySelector('#loading').remove()
  for(const id of ['top','angle'])document.getElementById(id).style.display='none'
  document.querySelector('#info').textContent='60 FPS　100 KM/H'
 })
 for(const [width,height] of [[480,270],[375,667],[540,960],[800,450],[1920,1080]]){
  await tab.setViewportSize({width,height})
  const collisions=await tab.evaluate(()=>{
   const boxes=[...document.querySelectorAll('header,#info,nav,#map,#expand,#railMap,footer')].filter(e=>e.offsetWidth).map(e=>[e.id||e.tagName,e.getBoundingClientRect()])
   return boxes.flatMap(([a,b],i)=>boxes.slice(i+1).filter(([name,c])=>Math.min(b.right,c.right)>Math.max(b.left,c.left)&&Math.min(b.bottom,c.bottom)>Math.max(b.top,c.top)).map(([name])=>[a,name]))
  })
  console.log(width,height,collisions)
  assert.deepEqual(collisions,[])
 }
}finally{await browser.close()}
