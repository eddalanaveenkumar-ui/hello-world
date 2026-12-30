import {chromium} from 'playwright-core'
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
const p=await browser.newPage({viewport:{width:800,height:450}})
p.on('pageerror',console.error)
p.on('console',m=>{if(['error','warning'].includes(m.type())) console.log(m.text())})
{
await p.route('**/src/world/trees.js', async r=>{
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
await p.goto('http://127.0.0.1:8027/?local',{timeout:300000})
await p.waitForFunction(()=>window.testCity!==undefined,null,{timeout:300000})
const {writeFile}=await import('node:fs/promises')
await writeFile(process.argv[2]+'.network',await p.evaluate(()=>window.network))
console.log(await p.evaluate(async()=>{
 const {renderer}=window.testCity, gl=renderer.getContext()
 return gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL)
}))
if(!process.env.NET_ONLY) for(const view of ['pedestrian','vehicle','tree','building','shore','aerial']){
 const pic=await p.evaluate(async view=>{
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
 const c=camera.clone();renderer.info.autoReset=false;renderer.info.reset()
 const a=traffic.agents.filter(v=>v.walk===(view==='pedestrian')&&!v.bus&&!v.turn&&Math.abs(v.p.y-groundAt(v.p.x,v.p.z))<.08&&wAt(v.p.x,v.p.z)>2).sort((a,b)=>Math.hypot(a.p.x,a.p.z)-Math.hypot(b.p.x,b.p.z))[0]
 const {x,y,z,s,c:k}=a.p
 const [eye,to]=({
   aerial:[[120,335,42],[0,0,0]],
   tree:[[x+.5*k,y+.24,z-.5*s],[x+1*k,y+.42,z-1*s]],
   shore:[[177,-0+0.45,-67],[174.5,0,-68]],
   river:[[-88,7,-32],[-95,0,-36]],
   quay:[[67,13,57],[49,0,48]],
   pedestrian:[[x+.24*s+.055*k,y+.115,z+.24*k-.055*s],[x,y+.08,z]],
   vehicle:[[x+.43*s+.31*k,y+.15,z+.43*k-.31*s],[x,y+.07,z]],
   trees:[[175,1,-66],[170,.8,-67]],
   building:[[14,7,18],[5,3.5,4]]
 })[view]
 if(view==='tree'){
   const tree=window.pickTree()
   if(tree){eye.splice(0,3,tree.x+tree.height*1.4,tree.y+.48*tree.height,tree.z+.16*tree.height);to.splice(0,3,tree.x,tree.y+.55*tree.height,tree.z)}
 }
 c.position.set(...eye);c.lookAt(...to);c.near=view==="aerial"?1:.012;c.fov=view==="aerial"?40:53;c.updateProjectionMatrix()
 uniforms.time.value=1
 const start=performance.now(); motion(c,traffic.time,0);treeDetail(c);detailLevel(c);lighting(c,0);renderCity(c)
 return [renderer.domElement.toDataURL('image/jpeg',.94),renderer.getContext().getError(),renderer.info.render.triangles,Math.round(performance.now()-start),Object.entries(costs).sort((a,b)=>b[1]-a[1]).slice(0,5)]
 },view)
 console.log(view,pic.slice(1))
 await writeFile(process.argv[2]+'-'+view+'.jpg',Buffer.from(pic[0].split(',')[1],'base64'))
}
}
}finally{await browser.close()}
