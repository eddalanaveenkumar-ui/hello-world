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
 // Skip the three heavy developer camera warm-ups for the controlled render only.
 await page.route('**/src/main.js',async route=>{
   const response=await route.fetch()
   const src=(await response.text()).replace('if(!developer)motion(camera,0,0); renderCity(camera);','')
     .replace('renderer.setAnimationLoop(() => {','window.step = () => {')
     .replace('});\n\n// Optional','};\n\n// Optional')
   await route.fulfill({response,body:src})
 })
 page.setDefaultTimeout(600000)
 await page.goto((process.env.TERRIAN_PREVIEW_URL||'http://127.0.0.1:8027/?local'))
 await page.waitForSelector('#ready',{state:'attached'})
 await page.evaluate(async()=>{
   const ctx=document.querySelector('#sound')
   await ctx.onclick()
   if(ctx.getAttribute('aria-pressed')!=='true')throw Error('Audio context not enabled')
 })
 for(const view of ['spawn','run','falls']){
  const {image,...data}=await page.evaluate(async view=>{
    const cams=await import('/src/cameras.js')
    const {camera,update}=cams
    const {renderer,uniforms}=await import('/src/terrain.js')
    const {hero}=await import('/src/play.js')
    const {player}=await import('/src/drive.js')
    const {detailLevel}=await import('/src/materials.js')
    const {treeDetail}=await import('/src/world/trees.js')
    const {renderCity}=await import('/src/engine.js')
    const {lighting}=await import('/src/lighting.js')
    const {motion}=await import('/src/roads.js')
    const key=(code,on)=>dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code}))
    const ticks=n=>{for(let i=0;i<n;i++)update(1/60)}
    if(view==='spawn'){ticks(5)}
    if(view==='run'){key('KeyW',true);key('ShiftLeft',true);ticks(26)}
    if(view==='falls'){
      key('KeyW',false);key('ShiftLeft',false)
      document.querySelector('#find').click()
      const search=document.querySelector('#search')
      search.value='Cedar Falls';search.dispatchEvent(new Event('input'))
      document.querySelector('#results button').click()
      ticks(30)
      if(Math.abs(hero.p.x-158.03)>.025||Math.abs(hero.p.z+116.445)>.025)throw Error('Blocked bank '+JSON.stringify(hero.p))
      const sliders=document.querySelectorAll('#tuning input')
      if(sliders.length!==7)throw Error('Missing controls')
      sliders[6].value=22;sliders[6].dispatchEvent(new Event('input'))
    }
    if(view==='jump'){key('Space',true);ticks(19);for(const k of ['KeyW','ShiftLeft','Space'])key(k,false)}
    if(view==='crouch'){ticks(80);key('KeyC',true);ticks(30);key('KeyC',false)}
    if(view==='drive'){key('KeyF',true);key('KeyF',false);ticks(28);key('KeyW',true);ticks(18);key('KeyW',false)}
    if(view==='exit'){ticks(75);document.querySelector('#human').click();ticks(30)}
    renderer.info.reset();uniforms.time.value=2
    detailLevel(camera);treeDetail(camera);lighting(camera,0);motion(camera,2,0);renderCity(camera)
    const image=renderer.domElement.toDataURL('image/jpeg',.94)
    return {image,view,human:cams.human,driving:player.active,travel:player.travel,state:hero.state,feet:hero.p,
      camera:camera.position.toArray(),gl:renderer.getContext().getError(),triangles:renderer.info.render.triangles}
  },view)
  console.log(JSON.stringify(data))
  await writeFile(process.argv[2]+'-'+(view==='falls'?'bank':view)+'.jpg',Buffer.from(image.split(',')[1],'base64'))
  assert.equal(data.gl,0)
  assert.equal(data.driving,view==='drive')
  if(view==='drive')assert.ok(data.travel>0)
  else assert.ok(data.human)
  assert.equal(data.human,!data.driving)
  if(view!=='drive')assert.equal(data.state,({spawn:'idle',run:'sprint',falls:'idle',exit:'idle'})[view]||view)
 }
 if(process.env.WATER){
   const water=await import('./water-check.mjs')
   await water.capture(page,errors)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
