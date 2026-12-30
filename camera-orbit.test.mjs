// Run the actual follow, entry/exit, road sampler and capsule sweep code.
// Only replace the city and vehicle providers with measured test fixtures.
import {build} from 'esbuild'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
const providers={
  'terrain.js':`
    export const roads=[],groundAt=()=>0,street=()=>0,wAt=()=>10,clamp=(x,l,h)=>Math.max(l,Math.min(x,h))
    export const allRoads={near(x,z,r,test){for(const road of roads)test(road,0)}}`,
  'drive.js':`
    export const player={active:false,v:0,p:{x:0,y:0,z:0,c:1,s:0},collision:{strength:0}}
    export const drive=()=>{},enter=()=>false`,
  'roads.js':'export const traffic={agents:[],obstacle(){}},footHeight=()=>0'
}
const {outputFiles}=await build({
  stdin:{contents:`export * from './src/play.js'
    export {solids} from './src/locomotion.js'
    export {player} from './src/drive.js'
    export {traffic} from './src/roads.js'
    export {roads} from './src/terrain.js'`,resolveDir:process.cwd()},
  plugins:[{name:'fixtures',setup(b){
    b.onResolve({filter:/\/(terrain|drive|roads)\.js$/},o=>({path:o.path.split('/').pop(),namespace:'provider'}))
    b.onLoad({filter:/.*/,namespace:'provider'},o=>({contents:providers[o.path]}))
    b.onResolve({filter:/^three$/},()=>({path:import.meta.resolve('three'),external:true}))
  }}],bundle:true,format:'esm',write:false
})
const code='data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64')
for(const fixture of ['thin rotated wall','car','bridge soffit']){
  const {hero,solids,player,traffic,roads,turn,follow,zoom,swap}=await import(code+'#'+encodeURIComponent(fixture))
  const cam=new PerspectiveCamera(),keys=new Set()
  const wall=fixture.startsWith('thin'),car=fixture==='car'
  if(wall)solids.insert(0,.19,.26,.56,.38,.003,.45)
  else if(car)traffic.agents.push({p:{x:.245,y:0,z:0,w:.095,l:.193,c:1,s:0}})
  else roads.push({type:'street',n:2,w:2,x:[-1,1],z:[0,0],y:[.207,.207]})
  let retracted=0,min=Infinity
  zoom(1000)
  for(let i=0;i<720;i++){
    if(i===360)swap()
    turn(-Math.PI/180/.002,i===0?car?-120:290:0)
    follow(cam,keys,1/60)
    const {x,y,z}=cam.position
    min=Math.min(min,Math.hypot(x,z))
    if(Math.hypot(x,z)<.35)retracted++
    assert.equal(hero.p.y,0)
    for(let j=1;j<=64;j++){
      const t=j/64,X=x*t,Y=.118+(y-.118)*t,Z=z*t
      assert.ok(!solids.blocked(X,Y-.006,Z,.006,.012))
      if(car)assert.ok(Y>.156||Math.abs(X-.245)>.101||Math.abs(Z)>.199)
      if(!wall&&!car)assert.ok(Y<.228-.035-.0059)
    }
  }
  console.log(fixture,{retracted,min})
  assert.ok(retracted>0&&min>.025)
}
for(const count of [0,1,2]){
  const {player,hero,solids,switchRide}=await import(code+'#exit'+count)
  player.active=true
  if(count)solids.insert(.162,.06,0,.05,.15,.05)
  if(count===2)solids.insert(-.162,.06,0,.05,.15,.05)
  assert.equal(switchRide(),count<2)
  assert.equal(player.active,count===2)
  if(count<2)assert.equal(hero.p.x,count?-.162:.162)
}
console.log('Exit with both sides free, passenger side only and no clearance passed')
