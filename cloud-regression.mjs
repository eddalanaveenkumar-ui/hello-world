import {chromium} from 'playwright-core'
import {browserOptions} from './browser-options.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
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
 if(process.argv[2])await page.addInitScript(()=>{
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
 await page.goto((process.env.TERRIAN_PREVIEW_URL||'http://127.0.0.1:8027/?local'))
 await page.waitForSelector('#ready',{state:'attached'})
 if(process.argv[2])await writeFile(process.argv[2],await page.evaluate(()=>window.network))
const report=await page.evaluate(async()=>{
const {roads,groundAt}=await import('/src/terrain.js');const {footHeight,vehicleHeight}=await import('/src/roads.js');const {sampleRoadDeck,closestRoadDeck,ROAD_TOP}=await import('/src/world/roadDeck.js');const {allRoads}=await import('/src/terrain.js');const {lots}=await import('/src/fillers.js');
const garages=lots.filter(p=>/JADE BUS GARAGE/i.test(p.name||'')).map(p=>({name:p.name,x:p.x,z:p.z}));
let oldBad=0,newBad=0,samples=0,exact=0,oldMax=0,newMax=0,nearOld=0,nearNew=0,nearCount=0,nearMaxOld=0,nearMaxNew=0;const fixture=[];
for(const r of roads)for(let i=1;i<r.n-2;i++){
const dx=r.x[i+1]-r.x[i],dz=r.z[i+1]-r.z[i],len=Math.hypot(dx,dz);if(len<.001)continue;
const x=(r.x[i]+r.x[i+1])*.5,z=(r.z[i]+r.z[i+1])*.5,expected=(r.y[i]+r.y[i+1])*.5+ROAD_TOP[r.type];if(Math.abs(r.y[i+1]-r.y[i])/len<.015&&expected-groundAt(x,z)<.13)continue;
for(const dir of [-1,1]){const X=x+dz/len*r.w*.25*dir,Z=z-dx/len*r.w*.25*dir,h=sampleRoadDeck(r,i,X,Z);if(!h)continue;const old=footHeight(X,Z,expected),next=vehicleHeight(X,Z,expected,r);const oe=Math.abs(old-h.y),ne=Math.abs(next-h.y);samples++;oldMax=Math.max(oldMax,oe);newMax=Math.max(newMax,ne);if(oe>.035)oldBad++;if(ne>.035)newBad++;if(ne<1e-6)exact++;const near=Math.min(...garages.map(g=>Math.hypot(g.x-X,g.z-Z)));if(near<7){nearCount++;if(oe>.035)nearOld++;if(ne>.035)nearNew++;nearMaxOld=Math.max(nearMaxOld,oe);nearMaxNew=Math.max(nearMaxNew,ne);if(oe>.035&&r.type==='ramp')fixture.push({x:X,z:Z,y:h.y,old,next,oe,ne,k:r.type,i,s:dx/len,c:dz/len,near,roadIndex:roads.indexOf(r)})}}
}
fixture.sort((a,b)=>b.oe-a.oe);
const pairs=[[64.56001679713684,-41.24143123554243,455,432],[68.35940938657079,-42.40513549049961,452,459],[67.70943151508024,-40.744244399472436,452,459]];
const layerChecks=pairs.map(([x,z,roadIndex,otherIndex])=>{
  const heights=new Map();allRoads.near(x,z,.035,(r,i)=>{const h=sampleRoadDeck(r,i,x,z);if(h)heights.set(roads.indexOf(r),{...h,i});return false});
  const a=heights.get(roadIndex),b=heights.get(otherIndex);
  if(!a||!b)throw Error('Expected Fort Calder ramp overlap is missing; update fixture if the map changed');
  const r=roads[roadIndex],dx=r.x[a.i+1]-r.x[a.i],dz=r.z[a.i+1]-r.z[a.i],len=Math.hypot(dx,dz);
  if(!window.__bridgeFixture)window.__bridgeFixture={x,z,y:a.y,s:dx/len,c:dz/len,roadIndex,i:a.i};
  return {x,z,roadIndex,otherIndex,gap:Math.abs(a.y-b.y)};
});
return{layerChecks,samples,oldBad,newBad,exact,oldMax,newMax,nearCount,nearOld,nearNew,nearMaxOld,nearMaxNew,fixture:fixture.slice(0,4)}});
console.log('BRIDGE MEASURE '+JSON.stringify(report));assert.ok(report.samples>40000&&report.newBad===0&&report.nearNew===0);assert.ok(report.layerChecks.every(x=>x.gap>=.46));

const modes=await page.evaluate(async()=>{
 const cams=await import('/src/cameras.js'),{player}=await import('/src/drive.js'),{hero}=await import('/src/play.js')
 const names=['drone','human','drive','angle','top'].filter(k=>document.getElementById(k).offsetWidth>0)
 const start={...hero.p},walk=cams.human
 const press=k=>document.querySelector('#'+k).click()
 press('drone')
 for(let i=0;i<60;i++)cams.update(1/60)
 const altitude=cams.camera.position.y-start.y
 press('human')
 const delta=Math.hypot(start.x-hero.p.x,start.z-hero.p.z)
 press('drive')
 const driving=player.active
 press('human')
 return {names,walk,altitude,delta,driving,exit:cams.human&&!player.active}
})
console.log(modes)
assert.deepEqual(modes.names,['drone','human','drive'])
assert.ok(modes.walk&&modes.altitude>8&&modes.delta<.001&&modes.driving&&modes.exit)
const p=page,err=errors
await p.evaluate(async()=>{window.__testImpact={drive:await import('/src/drive.js'),solids:await import('/src/locomotion.js'),terrain:await import('/src/terrain.js')};});
await p.locator('#drive').click();await p.waitForFunction(()=>window.__testImpact.drive.player.active,{},{timeout:30000});
const initial=await p.evaluate(async()=>{const {drive:{player},solids:{solids},terrain:{scene}}=window.__testImpact;const T=await import('three');const q=player.p;const distance=.52;const X=q.x+q.s*distance,Z=q.z+q.c*distance,Y=q.y+.08;solids.insert(X,Y,Z,.20,.16,.10,Math.atan2(q.s,q.c));const mesh=new T.Mesh(new T.BoxGeometry(.20,.16,.10),new T.MeshStandardMaterial({color:0xe28b36}));mesh.position.set(X,Y,Z);mesh.rotation.y=Math.atan2(q.s,q.c);scene.add(mesh);return {start:{x:q.x,z:q.z},obstacle:{x:X,z:Z}};});

await p.keyboard.down('KeyW')
await p.evaluate(async()=>{const {update}=await import('/src/cameras.js');for(let i=0;i<180&&!window.__testImpact.drive.player.collision.events;i++)update(1/60)})
const drive=await page.evaluate(async()=>{const {player,playerRoad}=await import('/src/drive.js');const {vehicleHeight}=await import('/src/roads.js');return {active:player.active,travel:player.travel,y:player.p.y,support:vehicleHeight(player.p.x,player.p.z,player.p.y,playerRoad())}});console.log('DRIVE SMOKE '+JSON.stringify(drive));assert.equal(drive.active,true);assert.ok(Math.abs(drive.y-drive.support)<.035);
const impact=await p.evaluate(()=>{const {player}=window.__testImpact.drive;return {v:player.v,braking:player.braking,remaining:player.collision.remaining,events:player.collision.events,strength:player.collision.strength,travel:player.travel,x:player.p.x,z:player.p.z}});console.log('IMPACT '+JSON.stringify(impact));
assert.equal(impact.v,0);assert.equal(impact.braking,true);assert.ok(impact.remaining>0);assert.ok(impact.travel>0);

assert.equal(impact.events,1)
await p.keyboard.up('KeyW');await p.keyboard.down('KeyS')
await p.evaluate(async()=>{const {update}=await import('/src/cameras.js');for(let i=0;i<25;i++)update(1/60)})
await p.keyboard.up('KeyS')
const reverse=await p.evaluate(()=>{const {player}=window.__testImpact.drive;return{v:player.v,travel:player.travel,eventCount:player.collision.events,position:{x:player.p.x,z:player.p.z}}});console.log('REVERSE '+JSON.stringify(reverse));assert.ok(reverse.travel<impact.travel);assert.ok(Math.hypot(reverse.position.x-impact.x,reverse.position.z-impact.z)>.02);
assert.equal((await p.evaluate(()=>window.__testImpact.terrain.renderer.getContext().isContextLost())),false);assert.deepEqual(err,[]);
console.log('COLLISION BROWSER PASS: immediate stop/brake, reversal escape, zero console errors');
 if(process.env.WATER)await (await import('./water-check.mjs')).capture(page,errors)
}finally{await browser.close()}