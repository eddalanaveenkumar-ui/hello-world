// Adapted from the supplied water_wake_testbed (2).html, in local metres.
import * as T from 'three'
import {scans} from './photo.js'
import {solids} from './locomotion.js'
import {SIMPLEX,wetSurface} from './water.js'
import {site,point} from './valley.js'
const out='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'
export function buildFalls(scene,uniforms){
  const group=new T.Group(),falls=[], PI=Math.PI
  let seed=6367
  const R=()=> (seed=seed*16807%2147483647)/2147483647
  const U=uniforms
  group.name='Cedar Falls'
  const [x,z]=point(0,36.3*site.scale)
  group.position.set(x,0,z)
  group.rotation.y=site.angle
  group.scale.setScalar(site.scale)
  scene.add(group)

  const add=(geo,order,vs,fs,extra={})=>{
    const m=new T.Mesh(geo,new T.ShaderMaterial({
      uniforms:{dark:U.dark,uT:U.uT,uSun:U.uSun,uScene:U.uScene,uRes:U.uRes,uSpray:U.uSpray,...extra},
      vertexShader:SIMPLEX+'uniform float uT;float face(float y){return -36.44+0.89*clamp((12.5-y)/17.5,0.0,1.0);}'+vs,
      fragmentShader:SIMPLEX+'uniform mat4 modelMatrix;uniform float uT,uSpray,dark;uniform vec3 uSun;'+fs,
      transparent:true,depthWrite:false,side:T.DoubleSide}));
    m.frustumCulled=false;m.renderOrder=order+8;group.add(m);falls.push(m);
  };
  const quads=n=>{
    const q=new T.PlaneGeometry(1,1),g=new T.InstancedBufferGeometry();
    g.index=q.index;g.setAttribute('position',q.attributes.position);g.setAttribute('uv',q.attributes.uv);
    g.setAttribute('aSeed',new T.InstancedBufferAttribute(Float32Array.from({length:n*4},R),4));
    g.instanceCount=n;return g;
  };

  // river on top of the cliff that feeds the lip
  add(new T.PlaneGeometry(15.5,23).rotateX(-PI/2).translate(0,13.25,-47.7),1,
  `varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  `varying vec3 vW;void main(){
    if(abs(vW.x)>5.4+(1.-smoothstep(-43.,-40.,vW.z))*2.1)discard;
    float lip=smoothstep(-44.0,-36.2,vW.z);
    float n=snoise(vec2(vW.x*1.1,vW.z*0.45-uT*(1.4+lip*.22)))*0.6+snoise(vec2(vW.x*3.5,vW.z*1.2-uT*4.0))*0.4;
    vec3 c=mix(vec3(0.02,0.16,0.15),vec3(0.4,0.62,0.7),smoothstep(-0.2,0.8,n));
    c=mix(c,vec3(0.9,0.97,1.0),smoothstep(0.1,0.7,n+lip*0.52-0.66));
    gl_FragColor=vec4(c,0.95);${out}}`);

  // thick body: three curved sheets that separate and break apart as they fall.
  // m = uT - t is the time a water parcel left the lip, so detail falls with true gravity
  for(let l=0;l<3;l++) add(new T.PlaneGeometry(1,1,64,90),2,
  `uniform float uL;varying vec2 vU;varying vec3 vW;
  void main(){
    float d=1.0-uv.y,t=d*1.644,x=uv.x*2.0-1.0,m=uT-t;
    float wob=snoise(vec2(uv.x*6.0+uL*9.0,m*2.5))*(0.05+0.6*d)+snoise(vec2(uv.x*19.0,m*6.0))*0.2*d;
    float y=13.25-4.9*t*t;
    vec3 q=vec3(x*(5.2+0.5*d*d)+wob*0.5,y,
      face(y)+0.1+max(0.0,(1.0-x*x)*(0.15+0.6*d)+uL*0.3*d+wob*0.5));
    vU=vec2(uv.x,d);vW=q;gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.0);
  }`,
  `uniform float uL;uniform vec2 uRes;uniform sampler2D uScene;varying vec2 vU;varying vec3 vW;
  void main(){
    float d=vU.y,m=uT-d*1.644;
    float a=snoise(vec2(vU.x*15.0+uL*7.0,m*3.0)),b=snoise(vec2(vU.x*48.0+uL*3.0,m*8.0)),c=snoise(vec2(vU.x*5.0-uL*2.0,m*5.0));
    float n=a*0.5+b*0.3+c*0.35;
    float white=smoothstep(-0.15,0.65,n+d*0.85-0.4); // glassy at the lip, aerated lower down
    float cover=smoothstep(-0.5,0.2,n+(1.0-d)*0.8-0.05);
    float edge=smoothstep(0.0,0.18,0.5-abs(vU.x-0.5)+a*0.06*(0.3+d));
    float facing=abs(dot(normalize(cross(dFdx(vW),dFdy(vW))),normalize((inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-vW)));
    vec3 back=texture2D(uScene,gl_FragCoord.xy/uRes+vec2(a,b)*0.03).rgb;
    float sv=(1.-dark*.84)*0.55+0.45*smoothstep(0.0,0.4,normalize(uSun).y);
    vec3 col=mix(back*vec3(0.55,0.85,0.85)+vec3(0.015,0.09,0.1),vec3(0.9,0.97,1.03)*(0.85+0.25*b)*sv,white);
    float al=cover*edge*mix(0.25,1.0,smoothstep(0.0,0.6,facing))*(uL==1.0?0.95:0.6)*(1.0-0.5*smoothstep(0.85,1.0,d));
    gl_FragColor=vec4(col,al);${out}}`,{uL:{value:l}});

  const drop=`uniform float uA;varying vec2 vU;varying float vA;
  void main(){
    vec2 q=vU*2.0-1.0;float sv=(1.-dark*.84)*0.55+0.45*smoothstep(0.0,0.4,normalize(uSun).y);
    gl_FragColor=vec4(vec3(0.95,1.0,1.05)*sv,max(1.0-dot(q,q),0.0)*vA*uA*min(uSpray,1.5));${out}}`;
  const head=`attribute vec4 aSeed;varying vec2 vU;varying float vA;`;

  // motion-stretched droplets give the fall a ragged outline and depth
  add(quads(3500),3,head+`void main(){
    float t=fract(aSeed.x+uT/1.644*(0.9+0.2*aSeed.w))*1.644,d=t/1.644,x=aSeed.y*2.0-1.0;
    float y=13.25-4.9*t*t;
    vec3 q=vec3(x*(5.1+0.6*d)+(aSeed.w-0.5)*0.8*d,y,
      face(y)+0.1+(1.0-x*x)*(0.15+0.6*d)+aSeed.z*(0.15+1.0*d));
    vec3 vel=vec3(0.0,-9.8*t-0.5,0.05),ax=normalize(vel),rt=normalize(cross(ax,(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-q));
    q+=rt*position.x*(0.05+0.12*aSeed.w*(0.4+d))+ax*position.y*(0.2+length(vel)*0.08);
    vU=uv;vA=smoothstep(0.0,0.1,d)*(1.0-smoothstep(0.92,1.0,d));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.0);}`,drop,{uA:{value:0.55},uSpray:{value:1}});

  // splash thrown up at the impact line
  add(quads(1600),4,head+`void main(){
    float vy=2.0+6.0*aSeed.w*aSeed.w,life=vy/4.9,t=fract(aSeed.x+uT/life)*life;
    vec3 v0=vec3((aSeed.z-0.5)*4.0,vy,fract(aSeed.z*7.3)*3.0);
    vec3 q=vec3((aSeed.y-0.5)*11.5,0.05,-35.1+(fract(aSeed.y*13.1)-0.5))+v0*t-vec3(0.0,4.9*t*t,0.0);
    vec3 ax=normalize(v0-vec3(0.0,9.8*t,0.0)),rt=normalize(cross(ax,(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-q));
    q+=rt*position.x*0.11+ax*position.y*0.3;
    vU=uv;vA=1.0-t/life;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.0);}`,drop,{uA:{value:0.8}});

  // billowing mist, faded where it meets the water
  add(quads(80),5,`attribute vec4 aSeed;varying vec2 vU;varying float vA,vY,vS;
  void main(){
    float k=fract(aSeed.x+uT*(0.14+0.1*aSeed.w));
    vec3 c=vec3((aSeed.y-0.5)*13.0+(aSeed.z-0.5)*6.0*k,0.4+k*(1.5+3.5*aSeed.z),-34.9+k*(1.0+4.0*aSeed.w));
    vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
    vec3 q=c+normalize(mat3(inverse(modelMatrix))*(r*position.x+u*position.y))*length(position.xy)*(1.8+4.0*k);
    vU=uv;vY=q.y;vS=aSeed.y*40.0;vA=smoothstep(0.0,0.2,k)*(1.0-k);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.0);}`,
  `varying vec2 vU;varying float vA,vY,vS;
  void main(){
    float r=max(1.0-length(vU*2.0-1.0),0.0),n=0.65+0.35*snoise(vU*3.0+vec2(vS,vS-uT*0.4));
    float sv=(1.-dark*.84)*0.55+0.45*smoothstep(0.0,0.4,normalize(uSun).y);
    gl_FragColor=vec4(vec3(0.9,0.95,1.0)*sv,r*r*n*vA*0.55*uSpray*smoothstep(0.0,1.3,vY));${out}}`);

  return camera=>{
    const d=Math.hypot(camera.position.x-site.x,camera.position.z-site.z,camera.position.y)
    group.visible=d<52
    if(!group.visible)return
    for(let i=4;i<7;i++){
      const m=falls[i]
      m.visible=d<22
      m.geometry.instanceCount=Math.ceil(m.geometry.attributes.aSeed.count*Math.min(1,36/(d*d+.001)))
    }
  }
}

export function banks(scene,bed,tree,part){
  let seed=1844
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const geo=new T.DodecahedronGeometry(1,1)
  const p=geo.attributes.position,colors=[]
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const r=1+.09*Math.sin(x*8+y*13+z*7)+.045*Math.cos(x*17-y*5)
    p.setXYZ(i,x*r,Math.sign(y)*Math.pow(Math.abs(y),.63)*r,z*r)
    colors.push(1-.32*Math.max(0,y),1,1-.54*Math.max(0,y))
  }
  geo.computeVertexNormals()
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const stone=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.83})
  stone.onBeforeCompile=shader=>{
    shader.uniforms.stoneTex={value:scans.rock_face_03.map}
    shader.uniforms.stoneRough={value:scans.rock_face_03.roughnessMap}
    shader.fragmentShader='uniform sampler2D stoneTex,stoneRough;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 axis=normalize(cross(dFdx(bed),dFdy(bed)));
      vec3 w=pow(abs(axis),vec3(4.));
      w/=max(.001,w.x+w.y+w.z);
      vec3 q=bed*1.7;
      vec3 rgb=w.x*texture2D(stoneTex,q.zy).rgb+w.y*texture2D(stoneTex,q.xz).rgb+w.z*texture2D(stoneTex,q.xy).rgb;
      float moss=smoothstep(.08,.7,axis.y+.36*snoise(bed.xz*8.));
      diffuseColor.rgb*=mix(rgb*.55,rgb*vec3(.31,.43,.16),moss);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor*=.46+.54*texture2D(stoneRough,q.xy).r;
    `)
  }
  wetSurface(stone)
  const rocks=new T.InstancedMesh(geo,stone,200)
  const o=new T.Object3D()
  let count=0
  function rock(u,v,y,w,h,d){
    const [x,z]=point(u,v)
    o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(.1*rand(),(rand()-.5)*.45,.18*rand()-.09)
    o.updateMatrix()
    rocks.setMatrixAt(count,o.matrix)
    if(w>.12)solids.insert(x,y,z,w*1.42,h*1.66,d*1.42,o.rotation.y)
    rocks.setColorAt(count++,new T.Color(0xc8c5b9).multiplyScalar((.65+.64*rand())*(y<.08?.55:1)))
  }
  // One folded escarpment. The rock continues under the feeder, so
  // looking across the lip cannot expose the gap to the coarse heightfield.
  const wall=new T.PlaneGeometry(1,1,88,40)
  const pos=wall.attributes.position
  for(let i=0;i<pos.count;i++){
    const u=pos.getX(i)*4.7,f=pos.getY(i)+.5,a=Math.abs(u)
    const side=T.MathUtils.smoothstep(a,.58,.96)
    const crest=1.569+side*(.29+.16*Math.sin(u*5)+.12*Math.cos(9*u))
    const y=-.47+(crest+.47)*f
    const ledge=.055*Math.sin(17*y+u*2)+.026*Math.cos(35*y+u*5)
    const ridge=.15*Math.sin(u*8+y)+.09*Math.sin(18*u-y*3)+.033*Math.sin(u*49+31*y)
    const v=-.05+side*(.11+.32*(1-f)+ridge+ledge)-(1-side)*.03*Math.cos(u*7)
    pos.setXYZ(i,site.x-u,y,site.z-v)
  }
  wall.computeVertexNormals()
  const face=new T.Mesh(wall,stone)
  face.castShadow=face.receiveShadow=true;face.layers.enable(4);scene.add(face)
  for(let i=0;i<53;i++){
    const sign=i%2?1:-1,a=.81+rand()*1.22,y=rand()**1.8*1.35
    const w=.13+.39*rand()
    const v=.08+.41*(1-y/1.35)+rand()*.16
    // Embed each outcrop in the bank even under steep overhangs.
    const reach=Math.max(w,v+.32)
    rock(sign*a,v+w-reach,y,Math.min(w,a-.57),.12+.32*rand(),reach)
  }
  for(let i=0;i<22;i++){
    const sign=i%2?1:-1
    rock(sign*(.8+rand()*.19),-rand()*1.95,1.56,.18+rand()*.12,.09+rand()*.19,.26)
  }
  for(let i=0;i<108;i++){
    const a=i*2.21,r=2.13+rand()*.53,u=r*Math.cos(a),v=1.55+r*.86*Math.sin(a)
    if(v<.23||v>2.65&&Math.abs(u)<.98)continue
    const y=bed(...point(u,v)),w=.045+.23*rand()**2
    rock(u,v,y,w,w*(.45+rand()*.56),w*.84)
  }
  rocks.count=count;rocks.castShadow=rocks.receiveShadow=true;rocks.layers.enable(4)
  scene.add(rocks)
  for(let i=0;i<68;i++){
    const u=(i%2?1:-1)*(2.75+rand()*2.7),v=rand()*7-3
    const [x,z]=point(u,v),y=bed(x,z)
    if(y>.13)tree(x,z,.58+rand()*1.42,y,rand())
  }

  // Clumps grow above the wet line. Avoid the player's arrival spot.
  for(let i=0;i<430;i++){
    const a=rand()*6.283,r=2.22+rand()*1.32
    const [x,z]=point(r*Math.cos(a),1.67+r*.88*Math.sin(a))
    const y=bed(x,z)
    if(y<.012||y>.63||Math.hypot(x-158.03,z+116.445)<.33)continue
    const w=.07+rand()*.17,h=w*(y<.075?1.38:.74)
    part('shrub','planting',y<.09?0x848343:i%2?0x586835:0x3f5e2b,x,y+.42*h,z,w,h,w,a)
  }
}
