// Emulate the GPU attribute store, including frames where the batch was not drawn.
import assert from 'node:assert/strict'
import * as T from 'three'
import {stream,focus} from './src/visibility.js'
const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),8192)
const mat=new T.Matrix4(),tint=new T.Color()
for(let i=0;i<mesh.count;i++){
 mesh.setMatrixAt(i,mat.makeTranslation(i%128,i,Math.floor(i/128)))
 mesh.setColorAt(i,tint.setRGB(i/8192,0,0))
}
const buffers=[mesh.instanceMatrix,mesh.instanceColor]
const gpu=buffers.map(a=>a.array.slice())
stream(mesh,44,'windows',true)
const camera=new T.PerspectiveCamera(42,1.6,.01,500)
let checked=0
for(let i=0;i<1000;i++){
 camera.position.set(64+60*Math.sin(i/4),1,32+30*Math.cos(i/13))
 camera.rotation.y=i*.14
 camera.fov=22+i%80
 focus(camera)
 if(!mesh.visible||i%4===0)continue
 buffers.forEach((a,k)=>{
   for(const {start,count} of a.updateRanges)
     gpu[k].set(a.array.subarray(start,start+count),start)
   a.clearUpdateRanges()
 })
 for(let j=0;j<mesh.count;j++){
   const id=gpu[0][16*j+13]
   assert.equal(id,mesh.instanceMatrix.array[16*j+13])
   assert.equal(gpu[1][3*j]*8192,id)
   checked++
 }
}
console.log(checked,'matrix-color pairs matched through 1000 camera changes')
