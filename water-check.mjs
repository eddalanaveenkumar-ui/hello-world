import {chromium} from 'playwright-core'
import {browserOptions} from './browser-options.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
if(import.meta.url===pathToFileURL(process.argv[1]).href){
const browser=await chromium.launch({...browserOptions(),args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:640,height:360}})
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
 await capture(page,errors)
}finally{await browser.close()}
}
export async function capture(page,errors){
 const soundings=await page.evaluate(async()=>{
   const {routes,path}=await import('/src/launchRoutes.js')
   const {groundAt}=await import('/src/terrain.js')
   const {point}=await import('/src/valley.js')
   const channel=Array.from({length:56},(_,i)=>{
     const v=.51+i*.1
     return groundAt(...point(v<2?0:.53*Math.sin(v*1.4),v))
   })
   return {shallowest:Math.max(...channel),deepest:Math.min(...channel),routes:routes.map(r=>{
     let bed=-Infinity
     for(let i=0;i<720;i++){
       const {x,z,yaw}=path(r,i*Math.PI/360/r.speed)
       for(const a of [-.35,0,.35])for(const b of [-.11,.11])
         bed=Math.max(bed,groundAt(x+a*Math.sin(yaw)+b*Math.cos(yaw),z+a*Math.cos(yaw)-b*Math.sin(yaw)))
     }
     return [r.name,bed]
   })}
 })
 console.log('bed clearance',soundings)
 const scenes=[
 ["wake",[212.91,.70,-54.84],[214.3,0,-55.4]],
 ["boat",[215,0.48,-54],[214,0,-55]],["splash",[213,.55,-46],[213,0,-47.2]],
 ['falls',[158.2,1.05,-116.25],[160,.71,-113]],['lip',[161,2.5,-114],[160,1,-112.9]],['pool',[158.8,4.1,-118.6],[160,0,-114]],
 ['beach',[177,.45,-67],[174.5,0,-68]],['harbour',[65,1.25,52],[56,0,48]],['river',[-91,1.6,-34],[-95,0,-36]],['ocean',[217,1,-54],[213,0,-55]]]
 let frame=0
 for(const [name,eye,look] of scenes){
 if(process.env.SCENES&&!process.env.SCENES.split(",").includes(name))continue
 const {image,...result}=await page.evaluate(async({eye,look,name,frame})=>{
 const {renderer,uniforms,groundAt,scene}=await import('/src/terrain.js')
 const {camera:c}=await import('/src/cameras.js')
 const {detailLevel}=await import('/src/materials.js')
 const {treeDetail}=await import('/src/world/trees.js')
 const {motion}=await import('/src/roads.js')
 const {renderCity}=await import('/src/engine.js')
 const {lighting}=await import('/src/lighting.js')
 c.position.set(...eye);c.lookAt(...look);c.near=.008;c.fov=55;c.updateProjectionMatrix()
 renderer.info.reset();uniforms.time.value=2+frame/30
 detailLevel(c);treeDetail(c);lighting(c,0);motion(c,2,0);renderCity(c)
 if(name==='splash'){
   renderer.domElement.dispatchEvent(new PointerEvent('pointerdown',{clientX:320,clientY:180}))
   uniforms.time.value+=.1
   renderCity(c)
 }
 const foam=uniforms.uLive.value*uniforms.uData.value.image.data.reduce((sum,b,k)=>k%4===1?sum+b:sum,0)
 const image=renderer.domElement.toDataURL('image/jpeg',.95)
 return {image,foam,particles:scene.getObjectByName('Cedar Falls').children.slice(4).map(m=>m.geometry.instanceCount),gl:renderer.getContext().getError(),half:uniforms.uDepth.value.image.width===renderer.domElement.width>>1,bed:uniforms.hasBed.value,...renderer.info.render}
 },{eye,look,name,frame:++frame})
 console.log(name,result)
 await writeFile(process.argv[2]+'-'+name+'.jpg',Buffer.from(image.split(',')[1],'base64'))
 if(['wake','boat','falls','splash','harbour','river'].includes(name))assert.ok(result.foam>0)
 if(name==='falls')assert.deepEqual(result.particles,[3500,1600,80])
 assert.ok(result.half && result.bed && result.gl===0)
 }
 assert.deepEqual(errors,[])
 assert.ok(soundings.shallowest<0&&soundings.deepest<-.5)
 assert.ok(soundings.routes.every(([,bed])=>bed<-.10))
}
