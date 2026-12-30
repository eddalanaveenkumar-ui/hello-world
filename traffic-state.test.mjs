import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {trafficState} from './src/world/trafficState.js'
import {simulation} from './src/world/traffic.js'
const input=readFileSync(process.argv[2])
function replay(compact){
  const {network,cars,walkers}=JSON.parse(input)
  const locks=[]
  for(const r of network)for(const stop of r.controls){
    if(Number.isInteger(stop.lock))stop.lock=locks[stop.lock]??={owner:null,until:0}
    if(stop.exit){
      const road=network[stop.exit.road]
      stop.exit={road,stop:road.controls[stop.exit.stop]}
    }
  }
  for(const a of [...cars,...walkers])a.r=network[a.r]
  return compact?simulation(cars.map(trafficState),walkers.map(trafficState)):simulation(cars,walkers)
}
const a=replay(false),b=replay(true),n=Number(process.argv[3]||150)
assert.equal(a.agents.length,b.agents.length)
const fields=['d','side','index','v','wait','travel','braking','idle','reverse']
const axes=['x','y','z','s','c','slope']
for(let i=0;i<n;i++){
  a.update(1/30);b.update(1/30)
  for(let j=0;j<a.agents.length;j++){
    const l=a.agents[j],r=b.agents[j]
    for(const field of fields)assert.equal(l[field],r[field])
    for(const axis of axes)assert.equal(l.p[axis],r.p[axis])
    assert.equal(l.r.id,r.r.id)
    assert.equal(l.turn?.u,r.turn?.u)
  }
  assert.deepEqual(a.metrics,b.metrics)
  assert.equal(b.collisions(),0)
}
console.log('Identical agent frames',a.agents.length*n,'agents',a.agents.length,'ticks',n,'zero contacts',b.metrics)
