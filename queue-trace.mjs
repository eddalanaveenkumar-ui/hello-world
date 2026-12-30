import {checkMidpoints} from './interpolation.mjs'
import {trafficState} from './src/world/trafficState.js'
import {readFileSync} from 'node:fs'
const {simulation}=await import(process.argv[3]||'./src/world/traffic.js')
const {cars,walkers,network}=JSON.parse(readFileSync(process.argv[2]))
const locks=[]
for(const r of network){
  for(const name of ['x','y','z','s'])r[name]=Float64Array.from(r[name])
  for(const stop of r.controls){
    if(Number.isInteger(stop.lock))stop.lock=locks[stop.lock]??={owner:null,until:0}
    if(stop.exit){
      const road=network[stop.exit.road];stop.exit={road,stop:road.controls[stop.exit.stop]}
    }
  }
}
for(const a of [...cars,...walkers])a.r=network[a.r]
// Replay Chromium worker input without mutating its state layout. Keep turn
// progress separate from straight-line lane advance and reverse manoeuvres.
const reasons=[],blockers=new Uint32Array(cars.length+walkers.length+1)
function audit(a,reason,stop,limit,b){
  reasons[a.index]=reason
  blockers[a.index]=b?.index||0
}
const sim=simulation(cars.map(trafficState),walkers.map(trafficState),audit)
const fleet=sim.agents.filter(a=>!a.walk)
const midpoint=checkMidpoints(fleet)
let overlaps=0
const monitored=[1650,1776,1762,2728,1600,2573,1569,2110].map(i=>sim.agents[i-1])
const n=sim.agents.length+1,forward=new Float64Array(n),back=new Float64Array(n),turn=new Float64Array(n)
const previous=new Float64Array(n),lane=new Int32Array(n),turning=new Uint8Array(n)
const round=v=>Math.round(v*10000)/10000
const snapshot=a=>({id:a.index,road:a.r.id,side:a.side,d:round(a.d),travel:round(a.travel),reason:reasons[a.index]||(a.turn?'turn':'clear'),by:blockers[a.index],wait:round(a.wait),u:a.turn?round(a.turn.u):null,walk:a.walk})
let contacts=0
for(let t=1;t<=+(process.argv[4]||7800);t++){
  reasons.fill(null);blockers.fill(0)
  for(const a of fleet){
    const i=a.index
    previous[i]=a.d;lane[i]=(a.r.id+1)*a.side;turning[i]=!!a.turn
  }
  sim.update(1/30)
  contacts+=sim.collisions()
  overlaps+=midpoint()
  for(const a of fleet){
    const i=a.index
    if(turning[i])turn[i]+=Math.hypot(a.p.x-a.last.x,a.p.z-a.last.z)
    else if(lane[i]===(a.r.id+1)*a.side){
      const d=a.d-previous[i]
      if(d>0)forward[i]+=d
      else back[i]-=d
    }
  }
  if(t%30===0&&t>=4500){
    for(const a of monitored){
      const chain=[snapshot(a)]
      let b=a
      while(blockers[b.index]&&chain.length<6){
        b=sim.agents[blockers[b.index]-1]
        const loop=chain.some(row=>row.id===b.index)
        chain.push(snapshot(b))
        if(loop)break
      }
      console.log(JSON.stringify({time:t/30,chain}))
    }
  }
  if(t%600===0){
    const slow=fleet.filter(a=>forward[a.index]<1e-5||monitored.includes(a)).map(a=>({...snapshot(a),forward:round(forward[a.index]),reverse:round(back[a.index]),turn:round(turn[a.index])}))
    console.log(JSON.stringify({second:t/30,contacts,overlaps,metrics:sim.metrics,slow}))
    forward.fill(0);back.fill(0);turn.fill(0)
  }
}
