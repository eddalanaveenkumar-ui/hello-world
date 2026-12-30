import {createServer} from 'node:http'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {browserOptions} from './browser-options.mjs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const file=process.env.GAME||'Terrian-boulevard-realistic.html'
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

  // Independent control probe. M is the application's native sound shortcut.
  await page.keyboard.press('m')
  await page.waitForFunction(()=>document.querySelector('#sound').getAttribute('aria-pressed')==='true')
  const result=await page.evaluate(async()=>{
    const game=window.cityAudit, gl=game.renderer.getContext()
    const next=()=>new Promise(r=>requestAnimationFrame(r))
    const click=id=>document.getElementById(id).click()
    const adapter=gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL)
    const timing={}
    for(const mode of ['top','angle']){
      await next()
      let t=performance.now()
      click(mode)
      const samples=[]
      for(let i=0;i<3;i++){
        await next()
        const now=performance.now()
        samples.push(now-t);t=now
      }
      timing[mode]={samples,fps:3000/samples.reduce((a,b)=>a+b,0)}
    }
    const audio=document.querySelector('#sound').getAttribute('aria-pressed')
    click('drive'); click('weather'); await next()
    const mist=document.getElementById('weather').textContent
    click('weather');click('night');await next()
    const rain=document.getElementById('weather').textContent
    const night=document.getElementById('night').classList.contains('active')
    await next()
    return {adapter,timing,audio,drive:game.player.active,mist,rain,night,glError:gl.getError(),contextLost:gl.isContextLost()}
  })
  await page.keyboard.press('m')
  await page.waitForFunction(()=>document.querySelector('#sound').getAttribute('aria-pressed')==='false')
  Object.assign(result,{errors,requests,width,height,mutedAgain:true})
  result.functional=!errors.length && requests.length===1 && result.drive && result.night &&
    result.audio==='true'&&result.mist==='Mist'&&result.rain==='Rain'&&!result.glError&&!result.contextLost
  console.log(JSON.stringify(result,null,2))
  await writeFile(dir+'/controls.json',JSON.stringify(result,null,2))
  if(!result.functional)process.exitCode=1
}finally{await browser.close();server.close()}
