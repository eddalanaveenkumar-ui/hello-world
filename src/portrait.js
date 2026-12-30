import * as T from 'three'
import {anatomy,headData,handData} from './anatomy.js'

// Only actors inside the portrait radius use these instanced pieces.
// Bind the cropped anatomical surfaces to head and wrist pivots in the gait rig.
function surface(data,mirror=false){
  const [xyz,faces]=anatomy(data)
  if(mirror){
    for(let i=0;i<xyz.length;i+=3)xyz[i]*=-1
    for(let i=0;i<faces.length;i+=3)[faces[i],faces[i+1]]=[faces[i+1],faces[i]]
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(xyz,3))
  g.setIndex(new T.BufferAttribute(faces,1))
  g.computeVertexNormals()
  return g
}
function coiffure(long){
  const p=[],rgb=[],ids=[]
  const columns=88,rows=13
  for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
    const a=2*Math.PI*i/columns,s=Math.sin(a),c=Math.cos(a)
    const t=j/rows, temple=T.MathUtils.smoothstep(c,.34,.84)
    const hairline=1.54-.55*temple+.93*Math.max(0,-c)+.03*Math.sin(a*6)+.045*s+.24*Math.exp(-((c-.37)**2)*165)
    // Cut behind the temples and lift the edge over both ear rims.
    const ear=Math.exp(-((c+.035)**2)*35)
    const b=(hairline-.167*ear)*t+.001
    const wave=Math.cos(24*a+b*4)+.46*Math.sin(13*a-b*4)
    const fall=long?(1-temple)*t**3*T.MathUtils.smoothstep(-c,.015,.48):0
    const fade=.62-.18*t+.14*wave+.065*Math.sin(39*a+11*b)
    const thick=.033*wave*t+.071*(1-t*t)+.026+.151*temple*(.5-.5*s)*Math.sin(t*3.12)
    p.push(s*(.815+thick)*Math.sin(b)+s*.34*fall-.095*(1-t)**2,
      (1.276+thick)*Math.cos(b)+.04-1.95*fall,
      (1.042+thick)*c*Math.sin(b)-.035-.29*fall)
    rgb.push(fade,fade*.96,fade*.94)
    const k=j*(columns+1)+i
    if(i&&j)ids.push(k-columns-2,k-1,k,k-columns-2,k,k-columns-1)
  }
  // Interpolate the actual scalp grid. Taper each swept lock to a
  // separate tip and lay it over the preceding row, from nape to crown.
  const random=n=>T.MathUtils.euclideanModulo(Math.sin(n*145.753)*32471,1)
  function scalp(a,t){
    const x=T.MathUtils.euclideanModulo(a,1)*columns, y=Math.min(t,.9999)*rows
    const at=(i,j)=>new T.Vector3().fromArray(p,3*(j*(columns+1)+i))
    const line=j=>at(Math.floor(x),j).lerp(at(Math.floor(x)+1,j),x%1)
    return line(Math.floor(y)).lerp(line(Math.floor(y)+1),y%1)
  }
  for(let i=0;i<240;i++){
    const a=i*.61803399, j=random(i+12),start=.31+.67*j
    const front=Math.max(0,Math.cos(2*Math.PI*a))
    const comb=(front>.33?-.091:.041)*(.64+random(i+4))
    const reach=.21+.24*random(i+8)
    const width=.023+.045*random(i+41)
    const shine=.58+random(i+6)*.81
    for(let k=0;k<=5;k++){
      const u=k*.2,t=Math.max(.04,start-u*reach),f=Math.sin(Math.PI*u)
      const q=scalp(a+u*comb,t)
      const n=q.clone().normalize()
      const right=new T.Vector3(n.z,0,-n.x).normalize()
      const base=p.length/3
      for(const side of [-1,0,1]){
        const h=(.023+.084*front+.057*j)*f+.025*(1-Math.abs(side))-.014+.04*u
        const v=q.clone().addScaledVector(n,h).addScaledVector(right,side*width*(.24+f)*(.99-u*.84))
        p.push(v.x,v.y,v.z)
        const b=shine*(side===0?1.5:.61)*(.63+.48*f)
        rgb.push(b,b*.94,b*.85)
        if(k&&side>-1){
          const l=base+side
          ids.push(l-3,l,l+1,l-3,l+1,l-2)
        }
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  g.setIndex(ids);g.computeVertexNormals()
  return g
}
export function portraits(batch,cloth,scalp){
  const skin=new T.MeshStandardMaterial({roughness:.63,envMapIntensity:.39})
  skin.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 localFace;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n localFace=position;')
    s.fragmentShader='varying vec3 localFace;\nfloat patchAt(vec2 u){return exp(-dot(u,u));}\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 uv=vec2(abs(localFace.x),localFace.y);
      float front=smoothstep(.35,.69,localFace.z);
      float cheek=patchAt((uv-vec2(.4,-.259))*vec2(3.7,6.));
      float browY=.159+.043*sin(uv.x*8.-1.24);
      float brow=patchAt((uv-vec2(.33,browY))*vec2(4.9,23.));
      float lash=patchAt((uv-vec2(.31,.043-.17*abs(uv.x-.31)))*vec2(6.,77.));
      float philtrum=patchAt((uv-vec2(.036,-.54))*vec2(27.,14.));
      float crease=patchAt((uv-vec2(.32,-.123))*vec2(6.,29.));
      float eye=patchAt((uv-vec2(.304,.01))*vec2(5.1,8.3));
      float lips=patchAt((uv-vec2(.056,-.662+.035*uv.x))*vec2(5.3,14.));
      float grain=fract(sin(dot(floor(localFace.xy*147.),vec2(23.24,58.14)))*1783.);
      float beard=smoothstep(.42,.88,-uv.y)*smoothstep(.18,.36,uv.x);
      diffuseColor.rgb*=mix(vec3(1.),vec3(.90,.83,.81)+vec3(.036,-.136,-.12)*cheek
        +vec3(.05,-.55,-.48)*lips-.32*eye-.92*brow-.31*lash-.08*crease-.11*philtrum-(.055+.29*beard)*grain-.23*beard,front);
    `)
  }
  const face=batch(skin,25,surface(headData))
  const hands=[true,false].map(m=>batch(cloth,25,surface(handData,m)))
  const hair=[false,true].map(long=>batch(scalp,25,coiffure(long)))
  const whites=batch(cloth,250,new T.SphereGeometry(.5,12,9))
  return {face,hands,hair,whites}
}

export function portrait(head,kit,skin,hair,seed,time){
  const unit=.0144
  head(kit.face,skin,0,0,0,unit,unit,unit)
  head(kit.hair[+(seed>.73)],hair,0,0,0,unit,unit,unit)
  const blink=1-.86*Math.pow(Math.max(0,Math.sin(time*1.71+seed*51)),240)
  for(const k of [-1,1]){
    head(kit.whites,0xcabbb0,k*.00444,0,.00987,.00432,.00424,.00439)
    head(kit.whites,0x55382a,k*.00439+.00024*Math.sin(time+seed*7),.00004,.01198,.00169,.00169*blink,.00045)
    head(kit.whites,0x14151a,k*.00439+.00024*Math.sin(time+seed*7),.00005,.01217,.00096,.00096*blink,.00029)
    head(kit.whites,0xf7ecd6,k*.00439+.00028,.00041,.01231,.00031,.00031*blink,.00015)
    if(blink<.82)head(kit.whites,skin,k*.00444,.00091*blink,.01191,.00414,.00235*(1-blink),.00109)
  }
}
