import * as T from 'three'
import assert from 'node:assert/strict'
import {focus,stream,gridTiles} from './src/visibility.js'
const scene=new T.Scene(),mat=new T.MeshStandardMaterial()
const inst=new T.InstancedMesh(new T.BoxGeometry(),mat,3)
scene.add(inst)
for(const [i,x] of [0,36,120].entries()){
 inst.setMatrixAt(i,new T.Matrix4().makeTranslation(x,0,-32))
 inst.setColorAt(i,new T.Color(i/3,0,0))
}
stream(inst,64,'wall',true)
const c=new T.PerspectiveCamera(24,1,.01,800)
c.position.y=1
focus(c)
assert.equal(inst.count,1)
c.fov=110
focus(c)
assert.equal(inst.count,2,'FOV expansion must invalidate visibility')
let version=inst.instanceMatrix.version
c.position.z=2.1
focus(c)
assert.equal(inst.instanceMatrix.version,version,'unchanged cells should reuse resident data')
for(let i=0;i<200;i++){
 c.position.x=i%2?0:120
 focus(c)
 assert.equal(inst.count,i%2?2:1)
 assert.equal(inst.instanceMatrix.array[12],i%2?0:120)
 assert.ok(Math.abs(inst.instanceColor.array[0]-(i%2?0:2/3))<1e-6)
}
const nx=93,nz=89
const plane=new T.PlaneGeometry(nx,nz,nx,nz).rotateX(-Math.PI/2)
gridTiles(scene,plane,mat,nx,nz)
for(const y of [1,200,1,200]){
 c.position.set(0,y,0);focus(c)
 const edges=new Set()
 let area=0
 for(const mesh of scene.children.filter(m=>m.name==='Terrain')){
  const g=mesh.geometry,ids=g.index.array,pos=g.attributes.position
  for(let i=0;i<(g.drawRange.count===Infinity?g.index.count:g.drawRange.count);i+=3){
   const a=ids[i],b=ids[i+1],d=ids[i+2]
   const cross=(pos.getZ(b)-pos.getZ(a))*(pos.getX(d)-pos.getX(a))-(pos.getX(b)-pos.getX(a))*(pos.getZ(d)-pos.getZ(a))
   assert.ok(cross>0)
   area+=cross/2
   for(const [from,to] of [[a,b],[b,d],[d,a]])if(!edges.delete(to+':'+from))edges.add(from+':'+to)
  }
 }
 assert.equal(area,nx*nz)
 assert.equal(edges.size,2*(nx+nz))
}
console.log('FOV, unchanged uploads, 200 cell crossings and terrain edge/area checks passed')
