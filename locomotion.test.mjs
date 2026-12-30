import assert from 'node:assert/strict'
import {character,advance} from './src/locomotion.js'
import {spatialIndex} from './src/world/solids.js'
const world=spatialIndex()
world.insert(0,.2,-1,2,.4,.025)
const flat=()=>0
function run(hz,keys,floor=flat,seconds=2,a=character()){
 const states=new Set(),k=new Set(keys)
 for(let i=0;i<hz*seconds;i++){
   advance(a,1/hz,k,0,floor,world.blocked)
   states.add(a.state)
 }
 return {a,states}
}
const forward=['KeyW']
const dist=[30,60,120].map(hz=>run(hz,forward).a.travel)
assert.ok(Math.max(...dist)-Math.min(...dist)<1e-9)
const stop=run(60,['ShiftLeft','KeyW'],flat,5).a
assert.ok(stop.p.z>-.965 && stop.p.z<-.95)
const jump=run(60,['Space'])
assert.ok(['jump','fall','land','idle'].every(s=>jump.states.has(s)))
assert.equal(jump.a.p.y,0)
assert.equal(run(60,['KeyC']).a.crouch,1)
const steps=run(60,forward,(x,z)=>.018*Math.floor(-z/.1))
assert.ok(steps.a.p.y>=.072)
const water=run(60,forward,(x,z)=>z*.6,3)
assert.equal(water.a.state,'swim')
const land=run(60,['KeyS'],(x,z)=>Math.min(0,z*.6),4,water.a)
assert.ok(land.a.grounded&&!land.a.swim)
console.log('Movement at 30/60/120 Hz',dist,'wall stop',stop.p.z,'stairs',steps.a.p.y,'jump',...jump.states,'shore round trip passed')
