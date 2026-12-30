import {shoulder} from './world/verge.js'
import * as T from 'three'
import {surfaceTile} from './visibility.js'
import {scans} from './photo.js'
import {scale} from './config.js'

// Rectangular spans separate on the outside of bends. Sweep a kerb
// cross-section between their two end planes, sharing the deck height
// with the contact query. The inner edges already overlap.
const cells=new Map()
const key=(x,z)=>Math.floor(x)*1024+Math.floor(z)
export function joinWalks(roads,scene,lift,groundAt){
  const edge=shoulder(groundAt,scene)
  const tiles=new Map()
  for(const r of roads){
    if(!r.sidewalk)continue
    for(let i=0;i<r.n-1;i++){
      if(!r.sidewalk[i])continue
      const a=Math.atan2(r.x[i+1]-r.x[i],r.z[i+1]-r.z[i])
      for(const k of [-1,1]){
        const dx=k*Math.cos(a),dz=-k*Math.sin(a),d=r.w*.5+scale.sidewalk+.0005
        edge.strip([i,i+1].map(j=>[r.x[j]+d*dx,r.z[j]+d*dz,r.y[j]+lift[r.type]+.0145,dx,dz]))
      }
    }
    for(let i=1;i<r.n-1;i++){
      if(!r.sidewalk[i]||!r.sidewalk[i-1])continue
      const heading=j=>Math.atan2(r.x[j+1]-r.x[j],r.z[j+1]-r.z[j])
      const a=heading(i-1),delta=heading(i)-a
      const turn=Math.atan2(Math.sin(delta),Math.cos(delta))
      if(Math.abs(turn)<.001)continue
      const x=r.x[i],z=r.z[i],y=r.y[i]+lift[r.type],side=-Math.sign(turn)
      const radius=r.w/2,start=a+(side<0?Math.PI:0)
      const id=key(x/10,z/10)
      if(!tiles.has(id))tiles.set(id,{xyz:[],uv:[],rgb:[],indices:[]})
      const {xyz,uv,rgb,indices}=tiles.get(id)
      const steps=Math.ceil(Math.abs(turn)/.135)
      const profile=[[.001,-.042,.44],[.001,.013,.84],[.006,.0195,1.22],
        [.024,.0195,1.22],[.028,.0145,.83],[scale.sidewalk+.0005,.0145,.84],[scale.sidewalk+.0005,-.15,.47]]
      const outer=[]
      for(let j=0;j<=steps;j++){
        const t=start+turn*j/steps
        const dx=Math.cos(t),dz=-Math.sin(t),d=radius+scale.sidewalk+.0005
        outer.push([x+d*dx,z+d*dz,y+.0145,dx,dz])
        for(const [k,[depth,h,value]] of profile.entries()){
          const index=xyz.length/3
          xyz.push(x+(radius+depth)*Math.cos(t),y+h,z-(radius+depth)*Math.sin(t))
          uv.push((radius+.08)*turn*j/steps*3,(depth+h)*3)
          rgb.push(value,value,.93*value)
          if(k&&j){
            const n=index-profile.length
            indices.push(n-1,index-1,index,n-1,index,n)
          }
        }
      }
      edge.strip(outer)
      const tile=key(x,z)
      if(!cells.has(tile))cells.set(tile,[])
      cells.get(tile).push({x,z,y,radius,mid:start+turn/2,cos:Math.cos(turn/2)})
    }
  }
  edge.finish()
  const m=new T.MeshStandardMaterial({...scans.concrete_floor_worn_001,side:T.DoubleSide,vertexColors:true,normalScale:new T.Vector2(.3,.3)})
  m.color.setRGB(1.85,1.8,1.72)
  m.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float joint=abs(fract(vMapUv.x*1.91+.5)-.5);
      diffuseColor.rgb*=1.-.38*(1.-smoothstep(.003,.01+fwidth(joint),joint));
    `)
  }
  m.userData.lanePaint=true
  for(const {xyz,uv,rgb,indices} of tiles.values()){
    const g=new T.BufferGeometry()
    for(const [name,v,size] of [['position',xyz,3],['color',rgb,3],['uv',uv,2]])
      g.setAttribute(name,new T.Float32BufferAttribute(v,size))
    g.setIndex(indices);g.computeVertexNormals()
    const mesh=new T.Mesh(g,m)
    mesh.name='Sidewalk bend';mesh.receiveShadow=true
    surfaceTile(mesh,27);scene.add(mesh)
  }
}
export function walkHeight(x,z,y){
  const cell=key(x,z)
  let h=-Infinity
  for(let k=cell-1024;k<=cell+1024;k+=1024)for(let j=k-1;j<=k+1;j++){
    const list=cells.get(j)
    if(!list)continue
    for(const b of list){
      if(Math.abs(y-b.y)>.21)continue
      const dx=x-b.x,dz=z-b.z,r=Math.hypot(dx,dz),u=r-b.radius
      if(u<0||u>scale.sidewalk||dx*Math.cos(b.mid)-dz*Math.sin(b.mid)<r*b.cos)continue
      h=Math.max(h,b.y+(u<.028?.0195:.0145))
    }
  }
  return h
}
