import * as T from 'three'
import {focus,stream} from './src/visibility.js'
const count=120000
const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial(),count)
const matrix=new T.Matrix4(),color=new T.Color()
for(let i=0;i<count;i++){
 mesh.setMatrixAt(i,matrix.makeTranslation(i%400-200,0,(i/400|0)-150))
 mesh.setColorAt(i,color.setHex(i))
}
stream(mesh,80,'box',false)
const c=new T.PerspectiveCamera(55,1.77,.01,1200)
c.position.y=1
let frames=0,instances=0,requestedBytes=0
for(let j=0;j<4;j++){
 const start=performance.now()
 for(let i=0;i<200;i++){
  mesh.instanceMatrix.clearUpdateRanges();mesh.instanceColor.clearUpdateRanges()
  c.position.x=2.1*(i%40)
  const attr=mesh.instanceMatrix,v=attr.version
  focus(c)
  if(j===3){
    frames++;instances+=mesh.count
    if(attr.version!==v)requestedBytes+=attr.updateRanges.reduce((s,r)=>s+r.count*4,0)+mesh.instanceColor.updateRanges.reduce((s,r)=>s+r.count*4,0)
  }
 }
 console.log('pass',j,performance.now()-start)
}
console.log({frames,instances,requestedBytes})
