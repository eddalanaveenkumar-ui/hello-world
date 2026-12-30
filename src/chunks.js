import * as T from 'three'

// Keep the stitched coarse mesh resident. Stream only high resolution indices.
// Idle work fills one neighbouring tile per callback. Teleports synchronously
// acquire the destination before rendering and cancel stale prefetch requests.
export function terrainCache(source, stride, span) {
  const free=[], pending=new Set()
  let busy=false
  const schedule=globalThis.requestIdleCallback || (fn=>setTimeout(fn,8))
  const stats={created:0,resident:0,loads:0,releases:0,prefetched:0}
  function acquire(t){
    if(t.fine)return
    let g=free.pop()
    if(!g){
      g=new T.BufferGeometry()
      for(const [name,attr] of Object.entries(source.attributes))g.setAttribute(name,attr)
      g.setIndex(new T.BufferAttribute(new Uint32Array(span*span*6),1).setUsage(T.DynamicDrawUsage))
      stats.created++
    }
    const dst=g.index.array
    let n=0
    for(let z=t.top;z<t.bottom;z++)for(let x=t.left;x<t.right;x++){
      const a=z*stride+x,b=a+stride
      dst[n++]=a;dst[n++]=b;dst[n++]=a+1
      dst[n++]=b;dst[n++]=b+1;dst[n++]=a+1
    }
    g.index.clearUpdateRanges()
    g.index.addUpdateRange(0,n)
    g.index.needsUpdate=true
    g.setDrawRange(0,n)
    g.boundingSphere=t.remote.boundingSphere
    t.fine=g
    stats.resident++;stats.loads++
  }
  function pump(){
    busy=false
    const t=pending.values().next().value
    if(!t)return
    pending.delete(t)
    acquire(t)
    stats.prefetched++
    queue()
  }
  function queue(){
    if(!busy && pending.size){busy=true;schedule(pump)}
  }
  function update(tiles,p,regional){
    pending.clear()
    for(const t of tiles){
      t.distance=t.remote.boundingSphere.distanceToPoint(p)
      if(t.fine && t.distance>46){
        t.mesh.geometry=t.remote
        free.push(t.fine)
        t.fine=null
        stats.resident--;stats.releases++
      }
    }
    for(const t of tiles){
      if(t.distance<=32)acquire(t)
      else if(!t.fine && t.distance<42)pending.add(t)
      t.mesh.geometry=t.distance<=32?t.fine:t.remote
      t.mesh.material=regional?t.atlas:t.mat
    }
    queue()
  }
  return {update,stats}
}
