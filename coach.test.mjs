import assert from 'node:assert/strict'
import * as T from 'three'
import {coach} from './src/coach.js'
import {simulation} from './src/world/traffic.js'

// Compare the actual batched vertices against the collision box used by
// the simulation. Include the outside edges of the mirrors and plate.
const batch=(material,capacity,geometry)=>({material,capacity,geometry})

for(const [seed,width,height,length,kind="saloon"] of [
  [.5,.152,.113,.349],[.72,.16,.098,.36],[.85,.16,.087,.36],
  [.12,.163,.134,.372,"pickup"],[.25,.163,.137,.37,"suv"],[.96,.157,.193,.57,"van"]]){
  const build=coach(batch,new T.MeshPhysicalMaterial(),new T.MeshStandardMaterial(),kind)
  const car={seed,d:2,side:1,speed:1,r:{type:'street',x:[0,0],z:[0,10],y:[0,0],n:2,s:[0,10],len:10,w:kind==="van"?.61:.45}}
  simulation([car])
  const box=new T.Box3(),v=new T.Vector3(),obj=new T.Object3D()
  function collect({geometry},color,x,y,z,w,h,d,pitch=0,roll=0,yaw=0){
    obj.rotation.set(pitch,yaw,roll,"YXZ")
    obj.scale.set(w,h,d)
    obj.position.set(x,y,z)
    obj.updateMatrix()
    const positions=geometry.attributes.position
    for(let i=0;i<positions.count;i++)box.expandByPoint(v.fromBufferAttribute(positions,i).applyMatrix4(obj.matrix))
  }
  for(let i=0;i<16;i++)build(collect,0xdddddd,width,height,length,i*.026,false,0)
  const marginX=car.w-Math.max(-box.min.x,box.max.x)
  const marginZ=car.l-Math.max(-box.min.z,box.max.z)
  console.log({kind,seed,marginX,marginZ,lowest:box.min.y})
  assert.ok(marginX>=0 && marginZ>=0 && Math.abs(box.min.y)<.001)
}
