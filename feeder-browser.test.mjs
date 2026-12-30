import {chromium} from 'playwright-core'
import {browserOptions} from './browser-options.mjs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({...browserOptions(),args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:640,height:360}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text())}})
 // Keep normal startup, then take manual control of the gameplay clock.
 await page.route('**/src/main.js',async route=>{
   const response=await route.fetch()
   const src=(await response.text())
     .replace('renderer.setAnimationLoop(() => {','window.step = () => {')
     .replace('});\n\n// Optional','};\n\n// Optional')
   await route.fulfill({response,body:src})
 })
 page.setDefaultTimeout(600000)
 await page.goto(process.env.ENTRY||'http://127.0.0.1:8027/?local')
 await page.waitForSelector('#ready',{state:'attached'})
 const trace=await page.evaluate(async()=>{
   const {hero,follow,turn}=await import('/src/play.js')
   const {character,solids}=await import('/src/locomotion.js')
   const {renderer,groundAt}=await import('/src/terrain.js')
   const {camera,human,droneView}=await import('/src/cameras.js')
   const {point}=await import('/src/valley.js')
   if(!human||droneView)throw Error('Walk is not the default')
   const [x,z]=point(0,-1.2)
   turn(Math.atan2(-hero.p.s,-hero.p.c)/.002,0)
   Object.assign(hero,character())
   Object.assign(hero.p,{x,z,y:groundAt(x,z)})
   const inputs=new Set(),states=[],problems=[]
   for(let i=0;i<780;i++){
     if(i===60)inputs.add('KeyW')
     follow(camera,inputs,1/60)
     const p=hero.p,q=camera.position
     if(hero.state!==states.at(-1)?.state)states.push({t:i/60,state:hero.state,x:p.x,y:p.y,z:p.z})
     if(q.y<groundAt(q.x,q.z)||solids.blocked(q.x,q.y-.012,q.z,.012,.024))problems.push(i)
   }
   return {states,problems,gl:renderer.getContext().getError()}
 })
 console.log(JSON.stringify({trace,errors}))
 assert.equal(trace.gl,0)
 assert.deepEqual(errors,[])
 assert.deepEqual(trace.states.map(s=>s.state),['swim','fall','swim'])
 assert.ok(trace.states.at(-1).y<0)
 assert.deepEqual(trace.problems,[])
}finally{await browser.close()}
