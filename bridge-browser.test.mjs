import {chromium} from 'playwright-core';
import {browserOptions} from './browser-options.mjs';
import assert from 'node:assert/strict';
const errors=[], browser=await chromium.launch({...browserOptions(),headless:true,args:['--disable-extensions']});
try{const page=await browser.newPage({viewport:{width:1100,height:680}});
page.on('pageerror',e=>{errors.push(e.message);console.log('PAGE ERROR',e.message)});
page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log('CONSOLE ERROR',m.text())}});
await page.goto((process.env.TERRIAN_PREVIEW_URL || 'http://127.0.0.1:8027/?local'),{waitUntil:'domcontentloaded',timeout:90000});console.log('Bridge candidate loading');await page.waitForSelector('#ready',{state:'attached',timeout:150000});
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
await page.locator('#drive').click();await page.waitForFunction(async()=>{const {player}=await import('/src/drive.js');return player.active},{},{timeout:30000});
await page.keyboard.down('KeyW');await page.waitForTimeout(650);await page.keyboard.up('KeyW');
const drive=await page.evaluate(async()=>{const {player,playerRoad}=await import('/src/drive.js');const {vehicleHeight}=await import('/src/roads.js');return {active:player.active,travel:player.travel,y:player.p.y,support:vehicleHeight(player.p.x,player.p.z,player.p.y,playerRoad())}});console.log('DRIVE SMOKE '+JSON.stringify(drive));assert.equal(drive.active,true);assert.ok(Math.abs(drive.y-drive.support)<.035);
const visual=await page.evaluate(async()=>{const f=window.__bridgeFixture;const {renderer,roads}=await import('/src/terrain.js');const {player}=await import('/src/drive.js');const {camera}=await import('/src/cameras.js');const {motion}=await import('/src/roads.js');const {detailLevel}=await import('/src/materials.js');const {treeDetail}=await import('/src/world/trees.js');const {lighting}=await import('/src/lighting.js');const {renderCity}=await import('/src/engine.js');renderer.setAnimationLoop(null);Object.assign(player.p,{x:f.x,y:f.y,z:f.z,s:f.s,c:f.c,slope:0});camera.position.set(f.x-f.s*.78,f.y+.43,f.z-f.c*.78);camera.lookAt(f.x+f.s*.7,f.y+.10,f.z+f.c*.7);camera.fov=60;camera.updateProjectionMatrix();detailLevel(camera);treeDetail(camera);lighting(camera,0);motion(camera,0,0);renderCity(camera);return {fixture:f,contextLost:renderer.getContext().isContextLost()}});
console.log('BRIDGE VISUAL '+JSON.stringify(visual));await page.screenshot({path:'bridge-fixed-preview.jpg',type:'jpeg',quality:92});assert.equal(visual.contextLost,false);assert.deepEqual(errors,[]);console.log('BRIDGE CANDIDATE PASS, console errors '+errors.length);
}finally{await browser.close()}