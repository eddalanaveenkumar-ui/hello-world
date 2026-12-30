import {simulation} from './src/world/traffic.js'
import {readFileSync,writeFileSync} from 'node:fs'
const {network,cars,walkers}=JSON.parse(readFileSync(process.argv[2]))
const locks=[]
for(const r of network)for(const c of r.controls){
 if(Number.isInteger(c.lock))c.lock=locks[c.lock]??={owner:null,until:0}
 if(c.exit){const road=network[c.exit.road];c.exit={road,stop:road.controls[c.exit.stop]}}
}
for(const a of [...cars,...walkers])a.r=network[a.r]
const sim=simulation(cars,walkers,(a,reason,stop,gap,b)=>{a.reason=reason;a.blocker=b?.index})
import {checkMidpoints} from './interpolation.mjs'
let contacts=0,midpoints=0
const trace=[],waits=[],focus=new Set([591,1191,2641,1482,1938])
const fleet=sim.agents.filter(a=>!a.walk)
const midpoint=checkMidpoints(fleet)
for(let t=1;t<=6000;t++){
 for(const a of fleet){a.reason='free';a.blocker=null}
 sim.update(1/30)
 contacts+=sim.collisions();midpoints+=midpoint()
 for(const a of fleet){
  const moved=Math.hypot(a.p.x-a.last.x,a.p.z-a.last.z)
  if(moved<.000001){
    if(!a.record)a.record={id:a.index,start:t,road:a.r.id,station:a.d,side:a.side,ticks:0,hist:{}}
    const b=a.record;b.ticks++
    const k=a.reason+' '+(a.blocker||'');b.hist[k]=(b.hist[k]||0)+1
    if(b.ticks===300)waits.push(b)
  }else a.record=null
  if(focus.has(a.index)&&t%30===0)trace.push([t/30,a.index,a.r.id,a.side,a.d,a.p.x,a.p.z,a.turn?'turn':a.reason,a.blocker])
 }
 if(t%600===0){
 console.log(t,sim.metrics.blocked,waits.length)
 writeFileSync(process.argv[3],JSON.stringify({contacts,midpoints,fields:['second','id','road','side','station','x','z','state','blocker'],trace,waits:waits.slice().sort((a,b)=>b.ticks-a.ticks),metrics:sim.metrics},null,1))
 }
}
if(contacts||midpoints||sim.metrics.redViolations)process.exitCode=1
