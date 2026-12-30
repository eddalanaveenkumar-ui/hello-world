import * as T from 'three'
import {MW,MH,vergeColor,vergeSurface} from '../terrain.js'
import {surfaceTile} from '../visibility.js'

// A sloping planted shoulder, joined to the outer edge of both the
// straight sidewalk and the arc. Fade into the existing heightfield by
// dipping the last ring just below it. Keep the walkable area unchanged.
export function shoulder(groundAt,scene){
  const cells=new Map()
  function strip(samples){
    const [x,z]=samples[0],id=Math.floor(x/9)*1000+Math.floor(z/9)
    if(!cells.has(id))cells.set(id,{pos:[],uv:[],rgb:[],idx:[]})
    const {pos,uv,rgb,idx}=cells.get(id)
    for(const [i,[x,z,y,dx,dz]] of samples.entries()){
      const start=pos.length/3
      for(const [inset,h,ao] of [[-.001,-.005,.42],[.022,-.006,.95],[.104,-.007,1.24],[.21,-.012,1.11]]){
        const u=x+dx*inset,v=z+dz*inset
        const g=groundAt(u,v)
        const blend=T.MathUtils.smoothstep(inset,0,.21)
        const top=Math.min(y,g+.12)
        pos.push(u,T.MathUtils.lerp(top,g,blend)+h,v)
        uv.push(.5+u/MW,.5-v/MH)
        vergeColor(u,v,Math.min(1,ao),rgb)
        const k=pos.length/3-1
        if(i&&k>start)idx.push(k-5,k-1,k,k-5,k,k-4)
      }
    }
  }
  function finish(){
    const material=vergeSurface()
    material.userData.lanePaint=true
    for(const {pos,uv,rgb,idx} of cells.values()){
      const g=new T.BufferGeometry()
      for(const [key,a,n] of [['position',pos,3],['uv',uv,2],['color',rgb,3]])g.setAttribute(key,new T.Float32BufferAttribute(a,n))
      g.setIndex(idx);g.computeVertexNormals()
      const m=new T.Mesh(g,material)
      m.name='Grass shoulders';m.receiveShadow=true
      surfaceTile(m,9);scene.add(m)
    }
  }
  return {strip,finish}
}
