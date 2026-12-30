import {createServer} from 'node:http'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {browserOptions} from './browser-options.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const file=process.env.GAME||'Terrian-realistic.html'
const html=await readFile(file)
const dir=process.argv[2]||'validation'
await mkdir(dir,{recursive:true})
const server=createServer((req,res)=>{
  if(req.url.startsWith('/'+file+'?'))res.writeHead(200,{'Content-Type':'text/html'}).end(html)
  else res.writeHead(404).end()
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const url=process.env.DIRECT?pathToFileURL(resolve(file)).href+'?audit':
  'http://127.0.0.1:'+server.address().port+'/'+file+'?audit'
const browser=await chromium.launch({...browserOptions(),headless:!process.env.HEADED,
  args:process.env.SOFTWARE?['--enable-unsafe-swiftshader']:[]})
const errors=[],requests=[]
const width=Number(process.env.WIDTH)||800,height=Number(process.env.HEIGHT)||450
try{
  const page=await browser.newPage({viewport:{width,height}})
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  page.on('console',m=>{
    if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,1024))}
    else if(m.type()==='warning'||m.text().startsWith('Measured '))console.log(m.text().slice(0,400))
  })
  page.on('request',r=>{if(!/^(blob|data):/.test(r.url()))requests.push(r.url())})
  page.setDefaultTimeout(600000)
  await page.goto(url)
  console.log('Loaded',url,html.length)
  await page.waitForFunction(()=>!!window.cityAudit)
  console.log('Ready')
  const result=await page.evaluate(async()=>{
    const game=window.cityAudit, gl=game.renderer.getContext()
    const ext=gl.getExtension('WEBGL_debug_renderer_info')
    const adapter=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
    const next=()=>new Promise(r=>requestAnimationFrame(()=>r(performance.now())))
    const frames={}
    for(const id of ['top','angle']){
      let t=await next()
      document.getElementById(id).click()
      if(!game.flying)throw Error('Camera did not move')
      const ms=[]
      do{
        const end=await next()
        ms.push(end-t); t=end
      }while(game.flying)
      console.log("Measured "+id+" "+JSON.stringify(ms))
      frames[id]={ms,fps:1000*ms.length/ms.reduce((a,b)=>a+b),maxMs:Math.max(...ms),glError:gl.getError()}
    }
    const click=id=>document.getElementById(id).click()
    click('drive');await next()
    const drive=game.player.active
    click('weather');await next()
    const mist=document.getElementById('weather').textContent
    click('weather');click('night');await next()
    const rain=document.getElementById('weather').textContent
    const night=document.getElementById('night').classList.contains('active')
    await next()
    return {adapter,frames,drive,mist,rain,night,glError:gl.getError(),contextLost:gl.isContextLost()}
  })
  await writeFile(dir+'/flights.json',JSON.stringify(result,null,2))
  // Trigger sound in a new user gesture after the long software render.
  await page.locator('#sound').click({timeout:90000})
  await page.waitForFunction(()=>document.querySelector('#sound').getAttribute('aria-pressed')==='true',null,{timeout:45000}).catch(()=>{})
  result.audio=await page.locator('#sound').getAttribute('aria-pressed')
  if(result.audio==='true')await page.locator('#sound').click({timeout:90000})
  Object.assign(result,{errors,requests,width,height})
  result.functional=!errors.length && requests.length===1 && result.drive && result.night &&
    result.audio==='true'&&result.mist==='Mist'&&result.rain==='Rain'&&!result.glError&&
    !result.contextLost&&Object.values(result.frames).every(x=>x.glError===0)
  result.speed=Object.values(result.frames).every(x=>x.fps>=60 && x.maxMs<=16.6)
  console.log(JSON.stringify(result,null,2))
  await writeFile(dir+'/standalone.json',JSON.stringify(result,null,2))
  if(!result.functional || !result.speed)process.exitCode=1
}finally{await browser.close();server.close()}
