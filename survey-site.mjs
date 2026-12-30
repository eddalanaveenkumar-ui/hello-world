import {chromium} from 'playwright-core'
import {browserOptions} from './browser-options.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const browser=await chromium.launch({...browserOptions(),args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:800,height:450}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text())}})
await page.route('**/src/main.js',async r=>{const a=await r.fetch();await r.fulfill({response:a,body:(await a.text()).split('landscape(lots);')[0]+'window.complete=true'})})
await page.goto((process.env.TERRIAN_PREVIEW_URL||'http://127.0.0.1:8027/?local'),{timeout:300000})
await page.waitForFunction(()=>window.complete,null,{timeout:300000})
const data=await page.evaluate(async()=>{
 const {groundAt,wAt,roads,fields,districtsW,islands}=await import('/src/terrain.js')
 const {lots,themes}=await import('/src/fillers.js')
 const {trackAt}=await import('/src/transit.js')
 const grid=[]
 for(let z=-130;z<=130;z++)for(let x=-230;x<=230;x++)grid.push([+groundAt(x,z).toFixed(3),+wAt(x,z).toFixed(3),+!!trackAt(x,z,1)])
 return {grid,roads:roads.map(r=>[r.w,Array.from(r.x,(x,i)=>[x,r.z[i]])]),lots:lots.map(l=>[l.x,l.z,l.R,l.id]),fields,districts:districtsW.map((d,i)=>[themes[i][0],d.p]),islands}
})
await writeFile(process.argv[2]||'map.json',JSON.stringify(data))
}finally{await browser.close()}
