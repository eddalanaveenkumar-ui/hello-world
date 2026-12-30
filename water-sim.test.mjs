import assert from 'node:assert/strict'
import {simulation,N,cell} from './src/water_sim.js'
let samples=0
const sim=simulation((x,z)=>{samples++;return x>2?1:-.8},(x,z,vx,vz,k)=>vx[k]=.12)
sim.move(0,0)
assert.equal(samples,N*N)
sim.stamp(0,0,.25,-.02,1)
const initial=sim.pack().slice()
assert.ok(initial.some((n,k)=>k%4===1&&n>80))
for(const [x,z] of [[cell,-cell],[-cell,cell],[0,0]])sim.move(x,z)
assert.deepEqual(initial,sim.pack())
assert.ok(samples<27500)
const start=performance.now()
for(let i=0;i<90;i++){sim.tick(1/30);sim.pack()}
const wet=sim.pixels
let center=0,total=0
for(let j=0;j<N*N;j++){center+=(j%N-N/2+.5)*cell*wet[4*j+1];total+=wet[4*j+1]}
assert.ok(center/total>.25&&center/total<.46)
console.log('90 ticks mean ms',(performance.now()-start)/90,'foam travel',center/total,'expected .36')
sim.move(80,80)
sim.stamp(80,80,.5,-.01,1)
assert.ok(sim.pack().every((n,k)=>n===(k%4===0?128:0)))
console.log('Window preservation, advection, teleport and dry rejection passed')
