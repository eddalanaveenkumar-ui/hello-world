import * as T from "three"

// A single instanced rosette. Each blade has a folded midrib and an
// arched tip. The spiral fills the bed without repeating radial spokes.
export function rosette(){
  const p=[],rgb=[]
  for(let i=0;i<17;i++){
    const angle=i*2.39996,c=Math.cos(angle),s=Math.sin(angle)
    const spread=.14+.34*Math.sqrt(i/17)
    const h=(.47+.053*Math.sin(i*2.2))*(1-.52*i/17)
    function vertex(t,w,b){
      const r=spread*t**1.48
      p.push(r*c-w*s,-.5+2.04*h*(1.4*t-.4*t*t)-.34*t**5*i/17-Math.abs(w)*.46,r*s+w*c)
      const shade=b*(.43+.53*t)*(.86+.14*Math.cos(5*i))
      rgb.push(shade,shade,shade*.84)
    }
    for(let j=0;j<2;j++){
      const t=j/2,u=(j+1)/2
      for(const k of [-1,1]){
        const a=k*.049*Math.sin(t*3.14),b=k*.049*Math.sin(u*3.14)
        vertex(t,0,1.25);vertex(t,a,.84);vertex(u,b,.84)
        vertex(u,b,.84);vertex(u,0,1.25);vertex(t,0,1.25)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.computeVertexNormals()
  return g
}

export function contact(){
  const pixels=new Uint8Array(32*32*4).fill(255)
  for(let i=0;i<1024;i++){
    const r=Math.hypot(i%32-15.5,(i>>5)-15.5)
    pixels[i*4+3]=137*(1-T.MathUtils.smoothstep(r,2,15))
  }
  const map=new T.DataTexture(pixels,32,32)
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
}
