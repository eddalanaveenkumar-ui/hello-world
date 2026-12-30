import {pedestrian} from './src/npcs.js'
import {character} from './src/locomotion.js'
import assert from 'node:assert/strict'
const models={time:{value:0},shadow:'shadow',sole:'sole',haircuts:[0,0],shoe:'shoe'}
const actor=character()
function sample(ground){
  const parts=[]
  pedestrian(actor,0,0,0,1,0,true,1,ground,(mesh,color,x,y,z,w,h,d)=>{
    if(mesh===models.sole||mesh===models.shadow)parts.push({mesh,x,y,z,w,h,d})
  },models,false)
  return parts
}

const defects=[]
let maxError=0,checks=0
for(const seed of [.02,.42,.613,.98])for(const state of ['idle','jump','swim','crouch']){
  Object.assign(actor,{seed,state,grounded:state==='idle'||state==='crouch',swim:state==='swim',
    air:+(state==='jump'),stroke:+(state==='swim'),crouch:+(state==='crouch')})
  for(const h of [0,.009,.0145,.0195,-.009,-.0145]){
    const surface=x=>x<0?h:0
    const parts=sample(surface)
    const shadows=parts.filter(p=>p.mesh==='shadow')
    const soles=parts.filter(p=>p.mesh==='sole')
    assert.equal(soles.length,2)
    if(!actor.grounded){
      if(shadows.length)defects.push({state,h,floatingShadows:shadows.length})
      continue
    }
    for(const p of soles){
      const error=Math.abs(p.y-p.h*.5-surface(p.x));checks++
      maxError=Math.max(maxError,error)
      if(error>.0001)defects.push({state,h,error})
      const contact=shadows.find(s=>Math.abs(s.x-p.x)<.001&&Math.abs(s.z-p.z)<.001)
      if(!contact||Math.abs(contact.y-surface(p.x))>.002)defects.push({state,h,missingContact:true})
    }
  }
}
console.log({checks,maxError,defects:defects.length,first:defects[0]})
assert.equal(defects.length,0)
