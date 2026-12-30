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
const sim=simulation(cars,walkers), fleet=sim.agents.filter(a=>!a.walk)
const last=new Float64Array(fleet.length)
const sample=checkMidpoints(fleet)
let contacts=0,midpointOverlaps=0,deadlocks=0
for(let tick=1;tick<=Number(process.argv[3]||1800);tick++){
 sim.update(1/30)
 contacts+=sim.collisions()
 midpointOverlaps+=sample()
 if(tick%600===0){
 const slow=fleet.filter((a,i)=>a.travel-last[i]<1)
 const zero=fleet.filter((a,i)=>a.travel===last[i]).length
 deadlocks+=zero
 console.log({tick,contacts,midpointOverlaps,vehicles:fleet.length,slow:slow.length,zero,...sim.metrics})
 console.log(slow.slice(0,4).map(a=>[a.index,a.r.id,a.r.type,a.d,a.wait,a.idle,a.turn?.u,a.travel]))
 fleet.forEach((a,i)=>last[i]=a.travel)
 }
}
if(contacts||midpointOverlaps||deadlocks||sim.metrics.redViolations)process.exitCode=1
