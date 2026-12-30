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
const sim=process.env.COMPACT?simulation(cars.map(trafficState),walkers.map(trafficState)):simulation(cars,walkers)
const count=+(process.argv[4]||150)
console.log('live agents',sim.agents.length)
for(let round=0;round<3;round++){
 const start=performance.now(),before=process.cpuUsage()
 for(let i=0;i<count/3;i++)sim.update(1/30)
 const elapsed=process.cpuUsage(before)
 console.log('wall/CPU per tick',3*(performance.now()-start)/count,3*(elapsed.user+elapsed.system)/1000/count)
}
console.log(sim.metrics,'contacts at end',sim.collisions())
