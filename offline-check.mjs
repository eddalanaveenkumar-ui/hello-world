import {chromium} from 'playwright-core'
import {browserOptions} from './browser-options.mjs'
import {pathToFileURL} from 'node:url'
import {createServer} from 'node:http'
import {writeFile,readFile} from 'node:fs/promises'
const [file,prefix]=process.argv.slice(2)
const hardware=process.env.HARDWARE==='1'
const browser=await chromium.launch({...browserOptions(),headless:!hardware,args:hardware?[]:['--enable-unsafe-swiftshader']})
let server
try {
 const query=process.env.DEV?'?dev&audit':'?audit'
 let url=pathToFileURL(file).href+query
 if(process.env.LOOPBACK){
   const html=await readFile(file)
   server=createServer((req,res)=>res.writeHead(200,{'Content-Type':'text/html'}).end(html))
   await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
   url='http://127.0.0.1:'+server.address().port+'/'+query
 }
 const page=await browser.newPage({viewport:hardware?{width:1920,height:1080}:{width:480,height:270}})
 page.setDefaultTimeout(900000)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}})
 await page.route(/^https?:/,r=>{if(r.request().url()===url)return r.continue();errors.push('Network dependency '+r.request().url());return r.abort()})
 await page.goto(url)
 await page.waitForFunction(()=>window.cityAudit?.report().intervals>=1)
 console.log('ready')
 const id=await page.evaluate(()=>{
   const gl=window.cityAudit.renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info')
   return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null
 })
 console.log(id)
 if(hardware){
   if(!id||/swiftshader|llvmpipe|software|basic render/i.test(id))throw Error('Hardware renderer required')
   for(const key of ['human','drive','angle','top','human']){
     if(!await page.locator('#'+key).isVisible())continue
     await page.locator('#'+key).click()
     await page.waitForFunction(()=>!window.cityAudit.flying)
     await page.evaluate(()=>new Promise(resolve=>{
       let n=90;function next(){if(--n)requestAnimationFrame(next);else resolve()}requestAnimationFrame(next)
     }))
   }
 }
 const data=await page.evaluate(()=>{
   const {renderer,report}=window.cityAudit
   renderer.setAnimationLoop(null)
   return {gl:renderer.getContext().getError(),...report()}
 })
 await page.screenshot({path:prefix+'-offline.jpg'})
 await writeFile(prefix+'.json',JSON.stringify({id,errors,...data},null,2))
 console.log(data.intervals,data.gpuSamples,errors)
 if(data.gl||errors.length||data.intervals<1)throw Error('Offline launch failed')
}finally{server?.close();await browser.close()}
