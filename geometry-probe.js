// Browser-only QA. Operate on the city's instance buffers after rendering.
// No agent in the running simulation is moved or substituted.
window.probeContacts=(T,traffic,lots,seam,spans)=>{
  const {startModels,drawAgent,endModels,batches}=window.modelBatches
  const {x,z,y,dx,dz}=seam
  const ray=new T.Raycaster(), mat=new T.Matrix4(),v=new T.Vector3()
  const rows=[]
  for(const [kind,seed] of Object.entries({saloon:.52,sport:.74,racer:.85,pickup:.12,suv:.25,van:.95,walker:.43})){
    const walk=kind==='walker'
    startModels()
    const a={walk,seed,bus:kind==='van',v:0,travel:0,p:{slope:0}}
    // Test on the paved fan. A van requires less radial offset
    // since its long wheelbase puts the ends nearer the outside arc.
    const offset=kind==="van"?.077:.09
    const px=x+offset*dx,pz=z+offset*dz
    drawAgent(a,px,y,pz,Math.atan2(dz,-dx),-dx,dz,0,0xffffff,1,window.supportAt)
    endModels()
    for(const m of batches){
      if(!['Axles','Soles'].includes(m.name))continue
      for(let j=0;j<m.count;j++){
        m.getMatrixAt(j,mat)
        const pos=m.geometry.attributes.position
        let bottom=Infinity
        for(let i=0;i<pos.count;i++)bottom=Math.min(bottom,v.fromBufferAttribute(pos,i).applyMatrix4(mat).y)
        const [u,,t]=mat.elements.slice(12)
        ray.set(new T.Vector3(u,y+.09,t),new T.Vector3(0,-1,0))
        const hit=ray.intersectObjects(spans,false)[0]
        rows.push({kind,u,t,bottom,surface:hit?.point.y,gap:hit?bottom-hit.point.y:null})
      }
    }
  }
  // SAT with four axes. Test the full parcel square and collision hull
  // at spawn. This is conservative since lots also include courtyards.
  const overlaps=[],counts={},styles={}
  for(const l of lots)if(l.streetStyle)styles[l.streetStyle]=(styles[l.streetStyle]||0)+1
  for(const agent of traffic.agents){
    const p=agent.p
    const kind=agent.walk?'walker':agent.bus?'van':agent.seed<.16?'pickup':agent.seed<.34?'suv':agent.seed>.819?'racer':agent.seed>.62?'sport':'saloon'
    counts[kind]=(counts[kind]||0)+1
    for(const b of lots){
      if(typeof b.id!=='number')continue
      const u=p.x-b.x,t=p.z-b.z
      if(Math.abs(u)>b.R+.33||Math.abs(t)>b.R+.33||Math.abs(p.y-b.y)>.25)continue
      const c=Math.cos(b.a),s=Math.sin(b.a),cs=Math.abs(c*p.c+s*p.s),sn=Math.abs(s*p.c-c*p.s)
      const depth=Math.min(b.r+cs*p.l+sn*p.w-Math.abs(s*u+c*t),b.r+sn*p.l+cs*p.w-Math.abs(c*u-s*t),
        p.l+b.r*(cs+sn)-Math.abs(p.s*u+p.c*t),p.w+b.r*(cs+sn)-Math.abs(p.c*u-p.s*t))
      if(depth>0) overlaps.push({kind,index:agent.index,parcel:b.id,x:b.x,z:b.z,dy:p.y-b.y,depth})
    }
  }
  return {rows,counts,styles,overlaps}
}
