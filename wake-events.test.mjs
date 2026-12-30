import assert from 'node:assert/strict'
import * as T from 'three'
import {hero} from './src/locomotion.js'
import {wakes} from './src/wakes.js'
import {routes,path} from './src/launchRoutes.js'
import {site} from './src/valley.js'
const field=new T.DataTexture(new Uint8Array(16*4),4,4)
for(let i=0;i<16;i++)field.image.data.set([240,120,190,128],4*i)
const U={field:{value:field},uData:{value:new T.DataTexture(null,160,160)},uOrigin:{value:new T.Vector2()},
  time:{value:0},uLive:{value:0},uW:{value:[new T.Vector4(.8,.6,.13,8)]}}
let hit
const canvas={addEventListener(k,cb){if(k==='pointerdown')hit=cb},getBoundingClientRect:()=>({left:0,top:0,width:400,height:300})}
const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,4/3,.01,100)
const tick=wakes(scene,canvas,U,()=>-.5,576,362)
function frame(x,z,rain=0){
  camera.position.set(x,.61,z)
  camera.lookAt(x,0,z-1)
  camera.updateMatrixWorld()
  U.time.value+=1/30
  tick(camera,-2,rain)
  const p=U.uData.value.image.data
  let foam=0,height=0
  for(let i=0;i<p.length;i+=4){foam+=p[i+1];height+=Math.abs(p[i]-128)}
  return {foam,height}
}
for(const route of routes){
  const m=scene.getObjectByName(route.name)
  const a=frame(route.x,route.z),before=m.position.clone()
  let b
  for(let i=0;i<30;i++)b=frame(route.x,route.z)
  const end=path(route,U.time.value)
  assert.ok(m.visible&&Math.hypot(end.x-m.position.x,end.z-m.position.z)<1e-6)
  assert.ok(m.position.distanceTo(before)>.25&&m.position.y!==before.y)
  assert.ok(a.foam>0&&b.foam>a.foam&&b.height>0)
  console.log(route.name,{a,b,heave:m.position.y-before.y,pitch:m.rotation.x,roll:m.rotation.z})
}
const pool=frame(site.x,site.z-2)
assert.ok(pool.foam>0&&pool.height>0)
const quiet=frame(-30,-30)
assert.equal(quiet.foam,0)
hit({clientX:200,clientY:150,button:0})
const click=frame(-30,-30)
assert.ok(click.foam>0&&click.height>0)
hero.swim=true;Object.assign(hero.p,{x:20,z:20})
const swim=frame(20,20)
hero.swim=false
assert.ok(swim.foam>0&&swim.height>0)
const rain=frame(35,35,1)
assert.ok(rain.foam>0&&rain.height>0)
U.time.value+=8;frame(0,0)
assert.equal(U.uLive.value,0)
console.log({pool,quiet,click,swim,rain},'idle suspension passed')
