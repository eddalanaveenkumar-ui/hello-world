import { chromium } from 'playwright-core'
import { browserOptions } from './browser-options.mjs'
import {writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
const [prefix,file]=process.argv.slice(2)
const browser=await chromium.launch({...browserOptions(),args:['--enable-unsafe-swiftshader']})
try {
 const page=await browser.newPage({viewport:{width:640,height:360}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 if(process.env.STILLS)await page.route('**/src/main.js',async r=>{const response=await r.fetch();await r.fulfill({response,body:(await response.text()).split('// Prime both')[0]+'document.body.id="ready"; export const profile={};'})})
 await page.goto(file?pathToFileURL(file).href:'http://127.0.0.1:8027/?local',{timeout:900000})
 await page.waitForSelector('#ready',{state:'attached',timeout:900000})
 console.log('ready',errors)
 if(file){await page.screenshot({path:prefix+'-launch.jpg'});if(errors.length)throw Error(errors);process.exitCode=0}
 else{
 console.log(await page.evaluate(async()=>{
 const {renderer}=await import('/src/terrain.js'),{profile}=await import('/src/main.js')
 const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
 const ticks=[]
 for(let i=0;document.querySelector("#loading")===null && i<4;i++)ticks.push(await new Promise(r=>requestAnimationFrame(()=>r([performance.now(),profile.cpu,renderer.info.render.triangles]))))
 renderer.setAnimationLoop(null)
 return {ticks,gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),webgpu:ticks.length?!!navigator.gpu&&!!await navigator.gpu.requestAdapter():null,memory:renderer.info.memory}
 }))
 for(const [name,eye,target] of [['atlas',[120,335,42],[0,0,0]],['street',[177,.45,-67],[174.5,0,-68]],['road',[-88,7,-32],[-95,0,-36]],['return',[177,.45,-67],[174.5,0,-68]]]){
 const [img,stats]=await page.evaluate(async({name,eye,target})=>{
 const [{renderer,uniforms},{camera},{detailLevel},{treeDetail},{renderCity},{lighting},{motion},{traffic}]=await Promise.all(['terrain','cameras','materials','world/trees','engine','lighting','roads','roads'].map(n=>import('/src/'+n+'.js')))
 renderer.info.autoReset=false;const c=camera.clone();c.position.set(...eye);c.lookAt(...target);c.near=name==='atlas'?1:.012;c.fov=name==='atlas'?40:53;c.updateProjectionMatrix()
 uniforms.time.value=1;renderer.info.reset()
 const t=performance.now()
 detailLevel(c);const detail=performance.now()-t
 treeDetail(c);motion(c,traffic.time,0);lighting(c,0);renderCity(c)
 const cpu=performance.now()-t,gl=renderer.getContext(),data=renderer.domElement.toDataURL('image/jpeg',.94)
 return [data,{cpu,detail,readbackTotal:performance.now()-t,gl:gl.getError(),...renderer.info.render,...renderer.info.memory}]
 },{name,eye,target})
 console.log(name,JSON.stringify(stats))
 await writeFile(prefix+'-'+name+'.jpg',Buffer.from(img.split(',')[1],'base64'))
 if(stats.gl)throw Error(stats.gl)
 }
 }
 console.log({errors});if(errors.length)throw Error(errors)
}finally{await browser.close()}
