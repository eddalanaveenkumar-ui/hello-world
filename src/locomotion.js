import {waterLevel} from './valley.js'
// World units are ~12 local metres. Integrate the player at 90 Hz independently
// of the render rate. The traffic worker owns a different, fixed 30 Hz clock.
export function character(){
  return {walk:true,seed:.613,travel:0,v:0,p:{x:0,y:0,z:0,s:0,c:-1,slope:0,l:.024,w:.024},
    vx:0,vz:0,vy:0,grounded:true,swim:false,crouch:0,carry:0,state:'idle',jumpHeld:false,
    landing:0,phase:0,air:0,stroke:0}
}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const approach=(v,t,d)=>v+clamp(t-v,-d,d)
export function advance(a,dt,keys,yaw,ground,blocked){
  a.carry=Math.min(.2,a.carry+dt)
  const h=1/90,p=a.p
  const key=k=>Number(keys.has(k))
  const f=key('KeyW')-key('KeyS'),s=key('KeyD')-key('KeyA')
  const norm=Math.max(1,Math.hypot(f,s))
  const x=(s*Math.cos(yaw)-f*Math.sin(yaw))/norm
  const z=(-s*Math.sin(yaw)-f*Math.cos(yaw))/norm
  for(;a.carry+1e-9>=h;a.carry-=h){
    const floor=ground(p.x,p.z,p.y)
    const level=waterLevel(p.x,p.z)
    a.swim=floor<level-.09 && p.y<level-.052
    const duck=!a.swim && (key('KeyC')||key('ControlLeft')||
      (a.crouch>0&&blocked(p.x,p.y,p.z,.024,.146)))
    a.crouch=approach(a.crouch,Number(duck),h*6)
    const height=.146-.044*a.crouch
    const speed=a.swim?.15:duck?.085:key('ShiftLeft')?.49:key('AltLeft')?.118:.244
    const accel=h*(a.swim?.42:a.grounded?1.35:.4)
    a.vx=approach(a.vx,x*speed,accel);a.vz=approach(a.vz,z*speed,accel)
    if(key('Space')&&!a.jumpHeld&&a.grounded&&!duck&&!a.swim){
      a.vy=.32;a.grounded=false
    }
    a.jumpHeld=!!key('Space')
    const ox=p.x,oz=p.z
    for(const axis of ['x','z']){
      const delta=h*(axis==='x'?a.vx:a.vz)
      if(!delta)continue
      const X=p.x+(axis==='x'?delta:0),Z=p.z+(axis==='z'?delta:0)
      const y=ground(X,Z,p.y)
      if(y>p.y+.029||blocked(X,Math.max(y,p.y),Z,.024,height))continue
      p[axis]+=delta
    }
    const next=ground(p.x,p.z,p.y)
    if(a.swim){
      a.vy=0;p.y=approach(p.y,level-.086,h*.34);a.grounded=false
    }else{
      a.vy-=.81*h
      const y=p.y+a.vy*h
      if(a.vy>0&&blocked(p.x,y,p.z,.024,height))a.vy=0
      else p.y=y
      if(p.y<=next||(a.grounded&&p.y-next<.026)){
        if(a.vy<-.15)a.landing=.13
        p.y=next;a.vy=0;a.grounded=true
      }else a.grounded=false
    }
    const distance=Math.hypot(p.x-ox,p.z-oz)
    a.v=approach(a.v,distance/h,2*h)
    if(distance>.000001){
      const delta=Math.atan2(p.x-ox,p.z-oz)-Math.atan2(p.s,p.c)
      const facing=Math.atan2(p.s,p.c)+Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-16*h))
      p.s=Math.sin(facing);p.c=Math.cos(facing)
    }
    a.travel+=distance
    a.phase+=a.swim?h*6:a.grounded?distance*(62-44*a.v):0
    a.landing=Math.max(0,a.landing-h)
    a.air=approach(a.air,Number(!a.grounded&&!a.swim),h*8)
    a.stroke=approach(a.stroke,Number(a.swim),h*4)
    a.state=a.swim?'swim':!a.grounded?(a.vy>0?'jump':'fall'):a.landing?'land':duck?'crouch':
      a.v>.34?'sprint':a.v>.16?'jog':a.v>.01?'walk':'idle'
  }
}

import {spatialIndex} from './world/solids.js'
export const developer=new URLSearchParams(globalThis.location?.search).has('dev')
export const solids=spatialIndex()
export const hero=character()
