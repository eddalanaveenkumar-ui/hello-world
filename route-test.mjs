import {checkMidpoints} from './interpolation.mjs'
import {readFileSync} from 'node:fs'
import {simulation} from './src/world/traffic.js'
const {cars,walkers,network}=JSON.parse(readFileSync(process.argv[2]))
const locks=[]
for(const r of network) for(const stop of r.controls){
 if(Number.isInteger(stop.lock)) stop.lock=locks[stop.lock]??={owner:null,until:0}
 if(stop.exit){
 const road=network[stop.exit.road]; stop.exit={road,stop:road.controls[stop.exit.stop]}
 }
}
for(const a of [...cars,...walkers]) a.r=network[a.r]
import {writeFileSync} from 'node:fs'
const prefix=process.argv[3],n=+(process.argv[4]||3600)
const rows=[]
for(const r of network)for(const control of r.controls){
  const i=r.s.findIndex(d=>d>=control.at)
  const kind=control.merge?'merge':control.lock?'yield':'light'
  control.row={road:r.id,at:control.at,cross:control.exit?.road.id,kind,x:r.x[i],z:r.z[i],entries:0,queueSamples:0,maxQueue:0,now:0,blocks:0}
  rows.push(control.row)
}
const counts={},reasons={},follow=new Set([591,1191,2641,1482,1938]),trace=[],windows=[]
function log(a,reason,stop,limit,b,blocked=false){
  const row=stop?.row
  if(blocked){
    const k=(a.walk?'walker.':'car.')+reason
    counts[k]=(counts[k]||0)+1
    if(row&&limit<=1.5&&!a.walk)row.blocks++
  }
  if(a.walk)return
  reasons[reason]=(reasons[reason]||0)+1
  if(row&&reason==='enter')row.entries++
  a.reason=reason;a.blocker=b?.index;a.nextStop=stop?.at;a.gap=limit
}
const sim=simulation(cars,walkers,log),fleet=sim.agents.filter(a=>!a.walk)
const sample=checkMidpoints(fleet)
function reset(a){
  a.startX=a.p.x;a.startZ=a.p.z;a.startD=a.d;a.startR=a.r.id
  a.advance=a.retreat=a.turnDist=a.still=a.maxStill=a.stuck=0
  a.initial=a.travel
}
for(const a of fleet)reset(a)
let contacts=0,midpoint=0,t=0
for(t=1;t<=n;t++){
  for(const a of fleet){a.prevRoad=a.r;a.prevSide=a.side;a.prevD=a.d;a.wasTurning=!!a.turn;a.reason='free'}
  sim.update(1/30)
  contacts+=sim.collisions()
  midpoint+=sample()
  for(const a of fleet){
    const moved=a.prevRoad===a.r&&a.side===a.prevSide&&!a.wasTurning?a.d-a.prevD:0
    a.advance+=Math.max(0,moved);a.retreat+=Math.max(0,-moved)
    if(a.wasTurning)a.turnDist+=Math.hypot(a.p.x-a.last.x,a.p.z-a.last.z)
    a.still=Math.abs(moved)<1e-6&&!a.wasTurning?a.still+1:0
    a.maxStill=Math.max(a.maxStill,a.still)
    if(a.reason!=='free'&&a.reason!=='enter')a.stuck++
    if(t%30===0){
      let nearest=Infinity,stop
      for(const c of a.r.controls){
        const d=(c.at-(a.side>0?a.d:a.r.len-a.d))*a.side-c.margin-a.l
        if(d>=-1e-5&&d<nearest){nearest=d;stop=c}
      }
      if(stop&&nearest<1.5&&!a.turn&&a.v<.025)stop.row.now++
      if(follow.has(a.index))trace.push({t:t/30,id:a.index,r:a.r.id,side:a.side,d:a.d,x:a.p.x,z:a.p.z,reason:a.turn?'turn':a.reason,blocker:a.blocker,bReason:sim.agents[a.blocker-1]?.reason,bRoad:sim.agents[a.blocker-1]?.r.id,back:a.reverse,idle:a.idle,next:stop?.at,gap:nearest,forward:a.advance,reverse:a.retreat,turn:a.turnDist})
    }
  }
  if(t%30===0)for(const r of rows){r.queueSamples+=r.now;r.maxQueue=Math.max(r.maxQueue,r.now);r.now=0}
  if(t%600===0){
    const slow=[],stats={forward:0,reverse:0,turn:0,zero:0,nearStart:0}
    for(const a of fleet){
      const net=a.advance-a.retreat,d=Math.hypot(a.p.x-a.startX,a.p.z-a.startZ)
      stats.forward+=a.advance;stats.reverse+=a.retreat;stats.turn+=a.turnDist
      if(a.advance<1e-5)stats.zero++
      if(d<.1)stats.nearStart++
      if(net<1||d<.1)slow.push({id:a.index,from:a.startR,road:a.r.id,station:a.d,advance:a.advance,net,displacement:d,maxStill:a.maxStill/30,blockedSeconds:a.stuck/30,path:a.travel-a.initial})
      reset(a)
    }
    windows.push({second:t/30,...stats,slow,counts:{...counts},reasons:{...reasons},contacts,midpoint,metrics:{...sim.metrics}})
    console.log(t/30,sim.metrics.blocked,stats,slow.length,contacts,midpoint)
    writeFileSync(prefix+'.json',JSON.stringify({trace,windows,rows},null,1))
  }
}
if(contacts||midpoint||sim.metrics.redViolations)process.exitCode=1
