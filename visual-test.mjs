import {chromium} from 'playwright-core'
import {browserOptions} from './browser-options.mjs'
const browser=await chromium.launch({...browserOptions(),args:process.env.SOFTWARE?['--enable-unsafe-swiftshader']:[]})
try{
const p=await browser.newPage({viewport:{width:960,height:540}})
p.on('pageerror',e=>{console.error(e);process.exitCode=1})
p.on('console',m=>{if(m.type()==='error')process.exitCode=1;if(['error','warning'].includes(m.type())) console.log(m.text().slice(0,1300))})
{
if(!process.env.PORT){
 await p.addInitScript({path:"geometry-probe.js"})
 for(const [name,code] of [["vehicles","window.modelBatches={startModels,endModels,batches,drawAgent}"],["roads","window.supportAt=footHeight"]]){
  await p.route("**/src/"+name+".js",async r=>{
    const a=await r.fetch()
    await r.fulfill({response:a,body:(await a.text())+"\n"+code})
  })
 }
}
await p.route('**/src/world/trees.js' , async r=>{
 const a=await r.fetch(); await r.fulfill({response:a,body:await a.text()+'\nwindow.pickTree=()=>Array.from(cells.values()).flat().filter(t=>t.height>0.6 && t.type>=2).sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))[0];'})
})
await p.route('**/src/main.js', async r=>{
  const a=await r.fetch()
  await r.fulfill({response:a,body:(await a.text()).split('// Prime both')[0]+'window.testCity={treeDetail,detailLevel,renderCity,lighting,motion,renderer,camera,uniforms};'})
})
await p.addInitScript(()=>{
 const send=Worker.prototype.postMessage
 Worker.prototype.postMessage=function(data,...rest){
   if(data.network){
     const locks=new Map()
     window.network=JSON.stringify(data,(key,value)=>{
       if(key==='lock' && value){
         if(!locks.has(value)) locks.set(value,locks.size)
         return locks.get(value)
       }
       return ArrayBuffer.isView(value)?Array.from(value):value
     })
   }
   return send.call(this,data,...rest)
 }
})
await p.goto('http://127.0.0.1:'+(process.env.PORT||8027)+'/?local',{timeout:300000})
await p.waitForFunction(()=>window.testCity!==undefined,null,{timeout:300000})
const {writeFile}=await import('node:fs/promises')
await writeFile(process.argv[2]+'.network',await p.evaluate(()=>window.network))
console.log(await p.evaluate(async()=>{
 const {renderer}=window.testCity, gl=renderer.getContext()
 return gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL)
}))
let prefix=process.argv[2]
const review=!!process.env.REVIEW
for(;;){
console.log('Rendering',prefix,await p.evaluate(async()=> (await import('/src/grade.js')).grade))
if(!process.env.NET_ONLY) for(const view of process.argv.slice(3).length?process.argv.slice(3):['start','vehicle','pedestrian','tree','shop','shore','night','phone','phonePerson','phoneStart','phoneNight','rain','mist','building','sun']){
 const pic=await p.evaluate(async ([label,review])=>{
 const phone=label.startsWith('phone')
 const types={pickup:.12,suv:.25,van:.95,sport:.74,fascia:.52,saloon:.52}
 const kind=types[label]
 const view=({phone:'vehicle',phonePerson:'pedestrian',phoneStart:'start',phoneNight:'night'})[label]||(kind?"vehicle":["portrait","boulevard","face","walk"].includes(label)?"pedestrian":label==="seam"?"tree":label)
 const {traffic}=await import('/src/roads.js')
 const {street,wAt,groundAt}=await import('/src/terrain.js')
 const {treeDetail,detailLevel,renderCity,lighting,motion,renderer,camera,uniforms}=window.testCity
 const {scene}=await import('/src/terrain.js')
 const costs={}
 scene.traverse(m=>{
   if(!m.isMesh)return
   m.onAfterRender=()=>{
     const id=m.name||m.material.type
     costs[id]=(costs[id]||0)+(m.geometry.index||m.geometry.attributes.position).count*(m.count??1)/3
   }
 })
 renderer.setSize(phone?540:review?640:960,phone?960:review?360:540)
 const c=camera.clone();c.aspect=phone?540/960:960/540;renderer.info.autoReset=false;renderer.info.reset()
 const a=traffic.agents.filter(v=>v.walk===(view==='pedestrian'||view==='sunPerson')&&!v.bus&&!v.turn&&Math.abs(v.p.y-groundAt(v.p.x,v.p.z))<.08&&wAt(v.p.x,v.p.z)>2).sort((a,b)=>Math.hypot(a.p.x,a.p.z)-Math.hypot(b.p.x,b.p.z))[0]
 const saved={seed:a.seed,bus:a.bus,travel:a.travel,v:a.v}
 if(kind){a.seed=kind;a.bus=label==='van'}
 if(label==='walk'){a.v=.14;a.travel=.017}
 const {x,y,z,s,c:k}=a.p
 const {climate}=await import('/src/photo.js')
 climate.rain.value=+(view==='rain');climate.mist.value=+(view==='mist')
 const [eye,to]=({
   rain:[[x+.43*s+.31*k,y+.15,z+.43*k-.31*s],[x,y+.07,z]],
   mist:[[x+.43*s+.31*k,y+.15,z+.43*k-.31*s],[x,y+.07,z]],
   sun:[[x+.39,y+.1,z+.26],[x,y+.07,z]],
   sunPerson:[[x+.21,y+.071,z+.14],[x,y+.08,z]],
   impact:[[x+.43*s+.31*k,y+.15,z+.43*k-.31*s],[x,y+.07,z]],
   start:[[28,23,37],[5,3,2]],
   night:[[x+.43*s+.31*k,y+.15,z+.43*k-.31*s],[x,y+.07,z]],
   aerial:[[120,335,42],[0,0,0]],
   tree:[[x+.5*k,y+.24,z-.5*s],[x+1*k,y+.42,z-1*s]],
   shore:[[177,-0+0.45,-67],[174.5,0,-68]],
   ocean:[[217,1,-53.6],[213,0,-55]],
   beach:[[180,2,-66.25],[175,0,-68]],
   port:[[65,3,51.15],[56,0,48]],
   closeRiver:[[-89,2,-33.9],[-95,0,-36]],
   river:[[-88,7,-32],[-95,0,-36]],
   quay:[[67,13,57],[49,0,48]],
   pedestrian:[[x+.24*s+.055*k,y+.115,z+.24*k-.055*s],[x,y+.08,z]],
   vehicle:[[x+.43*s+.31*k,y+.15,z+.43*k-.31*s],[x,y+.07,z]],
   trees:[[175,1,-66],[170,.8,-67]],
   shop:[[0,0,0],[0,0,0]],
   building:[[14,7,18],[5,3.5,4]]
 })[view]||[[0,0,0],[0,0,0]]
 if(['shop','deco','oldtown','modern'].includes(view)){
   const {lots}=await import('/src/fillers.js')
   const f=lots.filter(p=>view==="deco"?p.di===3&&[64,66,59].includes(p.id):view==="oldtown"?p.di===1&&[57,63].includes(p.id):view==="modern"?p.di===0&&p.id===76:[49,50,56,57,58,59,60,63,64].includes(p.id)).sort((a,b)=>Math.hypot(a.x,a.z)-Math.hypot(b.x,b.z))[0]
   console.log("parcel",view,f?.id,f?.streetStyle)
   const local=(u,v,t)=>[f.x+f.r*(u*Math.cos(f.a)+t*Math.sin(f.a)),f.y+f.r*v,f.z+f.r*(t*Math.cos(f.a)-u*Math.sin(f.a))]
   eye.splice(0,3,...local(.56,view==="shop"?.27:.48,view==="shop"?1.82:2.31));to.splice(0,3,...local(0,view==="shop"?.43:.58,.36))
 }
 if(label==='portrait'){
   eye.splice(0,3,x+.043*s+.015*k,y+.125,z+.043*k-.015*s)
   to.splice(0,3,x,y+.119,z)
 }
 if(label==='boulevard'){
   eye.splice(0,3,x+.75*s-.27*k,y+.157,z+.75*k+.27*s)
   to.splice(0,3,x-.15*s-.088*k,y+.123,z-.15*k+.088*s)
 }
 if(label==='face'){
   eye.splice(0,3,x+.091*s+.029*k,y+.126,z+.091*k-.029*s)
   to.splice(0,3,x,y+.118,z)
 }
 if(label==='fascia')eye.splice(0,3,x+.347*s+.093*k,y+.091,z+.347*k-.093*s)
 if(label==='van')for(let j=0;j<3;j++)eye[j]=to[j]+1.26*(eye[j]-to[j])
 if(view==='tree'){
   const tree=window.pickTree()
   if(tree){eye.splice(0,3,tree.x+tree.height*1.4,tree.y+.48*tree.height,tree.z+.16*tree.height);to.splice(0,3,tree.x,tree.y+.55*tree.height,tree.z)}
 }
 if(phone && (view==='vehicle'||view==='night')) for(let i=0;i<3;i++)eye[i]=to[i]+(eye[i]-to[i])*1.55
 let seam
 if(label==='seam'){
   const {roads}=await import('/src/terrain.js')
   const options=[]
   for(const [id,r] of roads.entries()){
     for(let i=1;i<r.n-1;i++){
       if(!r.sidewalk?.[i-1]||!r.sidewalk?.[i])continue
       const a=j=>Math.atan2(r.x[j+1]-r.x[j],r.z[j+1]-r.z[j])
       const d=Math.sin(a(i)-a(i-1))
       if(Math.abs(d)>.97||Math.cos(a(i)-a(i-1))<0)continue
       const B=a(i)-Math.asin(d)/2,side=-Math.sign(d)
       const dx=side*Math.cos(B),dz=-side*Math.sin(B)
       const y=r.y[i]+(r.type==='art'?.027:.021)+.0145
       options.push({id,i,d,dx,dz,x:r.x[i]+dx*r.w*.5,z:r.z[i]+dz*r.w*.5,y})
     }
   }
   seam=options.sort((a,b)=>Math.abs(b.d)-Math.abs(a.d))[0]
   if(!seam)throw Error('No curved walks')
   const {x,y,z,dx,dz}=seam
   eye.splice(0,3,x+.495*dx+.027*dz,y+.123,z+.495*dz-.027*dx)
   to.splice(0,3,x+.123*dx,y-.008,z+.123*dz)
 }
 c.position.set(...eye);c.lookAt(...to);c.near=view==="aerial"?1:.012;c.fov=view==="aerial"?40:53;c.updateProjectionMatrix()
 uniforms.time.value=1
 if(view==='impact'){
   // Exercise the collision path against a fixed occupied pose in the test.
   const {drive,player}=await import('/src/drive.js')
   Object.assign(player.p,a.p)
   player.v=1
   drive(1/60,new Set(),camera.clone(),{agents:[a]})
   if(player.v!==0||!player.impact)throw Error('No impact')
   lighting(c,0);lighting(c,.15)
 }
 const lots=seam?(await import("/src/fillers.js")).lots:null
 const T=seam?await import("/node_modules/three/build/three.module.js"):null
 const start=performance.now(); uniforms.dark.value=view==='night'?1:0;lighting(c,0); motion(c,traffic.time,0);treeDetail(c);detailLevel(c);renderCity(c)
 Object.assign(a,saved)
 let audit
 if(seam){
   const spans=scene.children.filter(m=>m.visible&&/walk|Sidewalk/.test(m.name))
   const {x,y,z,dx,dz}=seam,missing=[],levels=[]
   const ray=new T.Raycaster()
   for(let j=0;j<=14;j++){
     const w=.037+j*.01
     ray.set(new T.Vector3(x+dx*w,y+.075,z+dz*w),new T.Vector3(0,-1,0))
     const h=ray.intersectObjects(spans,false)[0]?.point.y
     if(h===undefined||Math.abs(h-y)>.01)missing.push(j)
     levels.push(h??null)
   }
   audit={seam,eye,to,missing,levels,contacts:window.probeContacts?.(T,traffic,lots,seam,spans)}
 }
 return [renderer.domElement.toDataURL('image/jpeg',.94),renderer.getContext().getError(),renderer.info.render.triangles,Math.round(performance.now()-start),Object.entries(costs).sort((a,b)=>b[1]-a[1]).slice(0,5),audit]
 },[view,review])
 if(pic[5])await writeFile(prefix+'-seam.json',JSON.stringify(pic[5],null,2))
 console.log(view,pic.slice(1,5));if(pic[1])process.exitCode=1
 await writeFile(prefix+'-'+view+'.jpg',Buffer.from(pic[0].split(',')[1],'base64'))
}
if(!review)break
console.log('Ready for next round')
const fs=await import('node:fs/promises')
let options
while(!options){
  try{options=JSON.parse(await fs.readFile(prefix+'.next','utf8'))}
  catch{await new Promise(r=>setTimeout(r,800))}
}
if(!options.prefix)break
prefix=options.prefix
await p.evaluate(async params=>Object.assign((await import('/src/grade.js')).grade,params),options.params)
}
}
}finally{await browser.close()}
