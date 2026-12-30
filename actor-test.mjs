// Isolated model inspection. The full city cameras live in visual-test.mjs.
import {browserOptions} from './browser-options.mjs'
import {chromium} from 'playwright-core'
import {writeFileSync} from 'node:fs'
const browser=await chromium.launch({...browserOptions(),args:process.env.SOFTWARE?['--enable-unsafe-swiftshader']:[]})
try{
 const p=await browser.newPage()
 p.on('console',m=>{if(m.type()==='error'){console.error(m.text());process.exitCode=1}})
 p.on('pageerror',e=>{console.error(e);process.exitCode=1})
 await p.route('**/src/main.js',r=>r.fulfill({contentType:'text/javascript',body:''}))
 await p.route('**/src/terrain.js',r=>r.fulfill({contentType:'text/javascript',body:"import * as T from 'three';export const scene=new T.Scene(),uniforms={time:{value:1},dark:{value:0}}"}))
 await p.goto('http://127.0.0.1:'+(process.env.PORT||8027)+'/?local',{timeout:120000})
 const results=await p.evaluate(async labels=>{
  const T=await import('three'),{scene}=await import('/src/terrain.js')
  const {startModels,drawAgent,endModels}=await import('/src/vehicles.js')
  const {climate}=await import('/src/photo.js')
  const render=new T.WebGLRenderer({antialias:true})
  render.setSize(540,520);render.toneMapping=T.ACESFilmicToneMapping
  scene.background=new T.Color(0x74818a)
  scene.environment=climate.panorama.value;scene.environment.mapping=T.EquirectangularReflectionMapping
  const key=new T.DirectionalLight(0xffead8,3.4)
  key.position.set(1,1.5,2)
  scene.add(key,new T.HemisphereLight(0xd0dffe,0xa49674,1.6))
  const camera=new T.PerspectiveCamera(38,540/520,.001,4)
  const results=[]
  for(const name of labels){
   const walk=['head','profile','full','stride','long'].includes(name),bus=name==='van'
   const seed=({long:.755,van:.95,pickup:.1,suv:.25,sedan:.56,sport:.74,front:.57})[name]??.32
   const a={walk,seed,travel:.015,v:name==='stride'?.13:0,p:{slope:0},bus}
   startModels();drawAgent(a,0,0,0,0,1,0,.13,0x7d858b,1,()=>0);endModels()
   const close=['head','profile','long'].includes(name)
   const y=close?.12:walk?.075:bus?.095:.069
   camera.position.set(name==='profile'?.065:close?.024:walk?.078:name==='front'?.01:bus?.63:.408,y+(walk?.021:.112),close?(name==='profile'?.021:.068):walk?.238:bus?.821:.531)
   camera.lookAt(0,y,0)
   render.render(scene,camera)
   results.push([name,render.domElement.toDataURL('image/jpeg',.96),render.info.render.triangles,render.getContext().getError()])
  }
  return results
 },process.argv.slice(3))
 for(const [name,url,tri,gl] of results){
  writeFileSync(process.argv[2]+'-'+name+'.jpg',Buffer.from(url.split(',')[1],'base64'))
  console.log(name,tri,gl);if(gl)process.exitCode=1
 }
}finally{await browser.close()}
