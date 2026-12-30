import {site,point} from "./valley.js"
import * as T from 'three'
import { character,hero,solids,advance } from './locomotion.js'
import { clearFraction } from './world/solids.js'
import { closestRoadDeck } from "./world/roadDeck.js"
import { allRoads,groundAt,street,roads,wAt,clamp } from './terrain.js'
import { drive,enter,player } from './drive.js'
import { traffic,footHeight } from './roads.js'

export {developer,hero} from './locomotion.js'
const anchor=new T.Vector3(),end=new T.Vector3(),aim=new T.Vector3()
let yaw=0,pitch=.13,targetYaw=0,targetPitch=.13,length=.62,arm=.62,shoulder=.072,carBlend=0
let nearby=[]
function actors(p){
  nearby.length=0
  for(const a of traffic.agents)if(!a.inactive&&Math.abs(a.p.x-p.x)<2&&Math.abs(a.p.z-p.z)<2)nearby.push(a)
}
function blocked(x,y,z,r,h){
  if(Math.abs(x)>287.9||Math.abs(z)>180.9||solids.blocked(x,y,z,r,h))return true
  for(const {p,walk} of nearby){
    if(y>p.y+(walk?.147:.15)||y+h<p.y)continue
    const a=x-p.x,b=z-p.z
    if(Math.abs(a*p.c-b*p.s)<p.w+r&&Math.abs(a*p.s+b*p.c)<p.l+r)return true
  }
  return false
}
function floor(x,z,y){
  const ground=groundAt(x,z)
  const deck=closestRoadDeck(allRoads,x,z,y,0,.105)
  if(deck)return deck.y
  // The atlas clamps water to zero. Use the real bed away from bridge decks.
  if(ground<0 && street(x,z)===0)return ground
  return footHeight(x,z,Math.max(ground,y-.20))
}
function spawn(x,z,a,expected){
  actors({x,z})
  const y=expected===undefined?street(x,z):floor(x,z,expected)
  if(expected!==undefined&&Math.abs(y-expected)>.045)return false
  if(blocked(x,y,z,.026,.148))return false
  Object.assign(hero,character())
  Object.assign(hero.p,{x,y,z,s:-Math.sin(a),c:-Math.cos(a)})
  yaw=targetYaw=a;pitch=targetPitch=.13
  return true
}
export function place(x,z){
  if(x===site.x&&z===site.z)return spawn(...point(1.97,3.52),Math.atan2(-1.97,-3.52))
  const choices=[]
  for(const road of roads){
    if(!['art','street','col'].includes(road.type))continue
    for(let i=4;i<road.n-4;i++){
      const X=road.x[i],Z=road.z[i]
      const score=(X-x)**2+(Z-z)**2+(road.sidewalk?.[i]?0:60)+(road.type==='street'?32:0)
      if(score<2500)choices.push({road,i,score})
    }
  }
  choices.sort((a,b)=>a.score-b.score)
  for(const {road:r,i} of choices){
    if(wAt(r.x[i],r.z[i])<1)continue
    const a=Math.atan2(r.x[i-1]-r.x[i],r.z[i-1]-r.z[i])
    for(const sign of [1,-1]){
      const d=sign*(r.w*.5+.077)
      if(spawn(r.x[i]+Math.cos(a)*d-.15*Math.sin(a),r.z[i]-Math.sin(a)*d-.15*Math.cos(a),a))return true
    }
  }
  return spawn(x,z,yaw)
}
export function switchRide(){
  if(!player.active)return enter(hero.p,traffic)
  if(Math.abs(player.v)>.15)return false
  const p=player.p
  for(const side of [1,-1]){
    if(!spawn(p.x+side*p.c*.162,p.z-side*p.s*.162,Math.atan2(-p.s,-p.c),p.y))continue
    player.active=false
    traffic.obstacle(null)
    return true
  }
  return false
}
export function turn(dx,dy){
  targetYaw-=dx*.002
  targetPitch=clamp(targetPitch+dy*.002,-.22,.95)
}
export function zoom(delta){length=clamp(length+delta*.0005,.38,1.02)}
export function swap(){shoulder=-shoulder}
function obstacle(x,y,z,r,h){
  if(groundAt(x,z)>y||blocked(x,y,z,r,h))return true
  // Sweep both sides of the asphalt, including a ramp above the player.
  const deck=closestRoadDeck(allRoads,x,z,y+r,0,r+.035)
  return !!deck && deck.y>=y && deck.y-.035<=y+h
}
export function follow(camera,keys,dt){
  const a=player.active?player:hero,p=a.p
  actors(p)
  if(player.active){
    drive(dt,keys,camera,traffic)
    const back=Math.atan2(-p.s,-p.c)
    targetYaw+=Math.atan2(Math.sin(back-targetYaw),Math.cos(back-targetYaw))*(1-Math.exp(-5*dt))
    targetPitch=.235
  }else advance(hero,dt,keys,yaw,floor,blocked)
  const t=1-Math.exp(-15*dt)
  carBlend+=(Number(player.active)-carBlend)*(1-Math.exp(-8*dt))
  yaw+=(targetYaw-yaw)*t;pitch+=(targetPitch-pitch)*t
  const s=Math.sin(yaw),c=Math.cos(yaw)
  const side=(1-carBlend)*shoulder
  const dist=T.MathUtils.lerp(length,.68+.105*Math.abs(player.v),carBlend)
  anchor.set(p.x,p.y+.132-.035*hero.crouch+.045*carBlend+(player.active?player.collision.strength*.5:0),p.z)
  end.set(p.x+side*c+s*dist*Math.cos(pitch),anchor.y+Math.sin(pitch)*dist,p.z-side*s+c*dist*Math.cos(pitch))
  const safe=clearFraction(anchor,end,.016,obstacle)
  arm=Math.min(safe*dist,arm+dt*.84)
  camera.position.lerpVectors(anchor,end,arm/dist)
  aim.set(p.x+side*c-s*.30,anchor.y-Math.sin(pitch)*.30,p.z-side*s-c*.30)
  camera.lookAt(aim)
  camera.near=.006
  camera.fov+=((player.active?64:hero.state==='sprint'?66:56)-camera.fov)*(1-Math.exp(-7*dt))
  camera.updateProjectionMatrix()
}
