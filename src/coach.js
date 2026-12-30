import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Detailed cars are a small set of reusable shells in body coordinates.
// X is across the car, positive Z is forward, Y=0 is the road.
const V=T.Vector3
function model(){
  const positions=[], normals=[], colours=[], elements=[]
  function add(g,col=0xffffff){
    const base=positions.length/3, tint=new T.Color(col)
    const {position,normal}=g.attributes
    positions.push(...position.array);normals.push(...normal.array)
    for(let j=0;j<position.count;j++)colours.push(tint.r,tint.g,tint.b)
    if(g.index)for(const i of g.index.array)elements.push(i+base)
    else for(let i=0;i<position.count;i++)elements.push(i+base)
    g.dispose()
  }
  function box(col,x,y,z,w,h,d,rx=0,ry=0,rz=0,bevel=0){
    const g=bevel?new RoundedBoxGeometry(w,h,d,1,bevel):new T.BoxGeometry(w,h,d)
    add(g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z),col)
  }
  function rail(col,r,points){
    const curve=new T.CatmullRomCurve3(points.map(p=>new V(...p)))
    add(new T.TubeGeometry(curve,Math.max(3,points.length*2),r,5,false),col)
  }
  function surface(n,m,point,col=0xffffff){
    const p=[],index=[]
    for(let j=0;j<=m;j++) for(let i=0;i<=n;i++){
      p.push(...point(i/n,j/m))
      const a=j*(n+1)+i
      if(i&&j)index.push(a-n-2,a-1,a,a-n-2,a,a-n-1)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setIndex(index);g.computeVertexNormals();add(g,col)
  }
  function finish(){
    const g=new T.BufferGeometry()
    for(const [key,a] of [['position',positions],['normal',normals],['color',colours]])
      g.setAttribute(key,new T.Float32BufferAttribute(a,3))
    g.setIndex(elements)
    return g
  }
  return {box,add,rail,surface,finish}
}

const pulse=(x,c,w)=>Math.exp(-(((x-c)/w)**2))
const width=z=>.485+.016*pulse(Math.abs(z),.31,.095)-.071*(2*z)**12
const shoulder=z=>.57-.02*z-.145*Math.pow(Math.abs(2*z),8)+.034*pulse(Math.abs(z),.31,.104)
const low=z=>{
  const r=Math.abs(Math.abs(z)-.305)/.088
  return r<1?.223+.262*Math.sqrt(1-r*r):.107
}
function sidePanel(k,z,v){
  const y=low(z)*(1-v)+shoulder(z)*v
  const waist=(1-v)**3
  return [k*(width(z)-.026*waist+.013*Math.sin(v*4)-.018*pulse(v,.65,.21)+.01*pulse(v,.87,.073)),y,z]
}
function topPanel(x,z){
  const lip=.063*pulse(Math.abs(x),.74,.098)-.022*pulse(Math.abs(x),.57,.082)
  return [x*width(z),shoulder(z)+(.034+lip)*(1-x*x)-.006*x**8,z]
}
export function coach(batch,paint,glazing,kind="saloon"){
  const van=kind==="van", suv=kind==="suv", truck=kind==="pickup"
  const wagon=van||suv
  const tail=truck?-.14:wagon?-.46:-.352
  const back=truck?-.112:van?-.445:suv?-.37:-.196
  const windshield=van?.385:suv||truck?.26:.24
  const roofEnd=van?.298:suv||truck?.145:.071
  const roofWidth=van?.408:suv||truck?.381:.345
  function glassPoint(k,t,v){
  const rear=tail+(back-tail)*v,front=windshield+(roofEnd-windshield)*v
  const z=rear+(front-rear)*t
  return [k*(.444+(roofWidth-.444)*v+.019*Math.sin(Math.PI*v)-.012*(2*t-1)**2),
    .56+.34*v+.042*v*Math.sin(Math.PI*t),z]
}

  const shell=model(),fittings=model(),panes=model(),alloy=model(),lens=model()
  const black=0x12191e,rubber=0x23282b,chrome=0x9cabb3,leather=0x513d32
  for(const k of [-1,1]){
    // Insert arch endpoints so the silhouette doesn't cut into the tires.
    const zs=[-.5,-.49,-.47,-.44,-.405]
    for(const sign of [-1,1]){
      for(let j=0;j<=18;j++)zs.push(.305*sign-.088*Math.cos(Math.PI*j/18))
      if(sign<0)zs.push(-.216,-.195,-.17,-.095,-.02,.07,.14,.195,.216)
    }
    zs.push(.405,.44,.47,.49,.5)
    shell.surface(zs.length-1,9,(t,v)=>sidePanel(k,zs[Math.round(t*(zs.length-1))],v))
    for(const a of [-1,1]){
      const arch=[]
      for(let j=0;j<=16;j++){
        const z=a*.305-.088*Math.cos(Math.PI*j/16)
        arch.push([k*width(z),.223+.262*Math.sin(Math.PI*j/16),z])
      }
      shell.rail(0xd8d8d8,.011,arch)
      fittings.rail(rubber,.007,arch.map(([x,y,z])=>[x,y-.012,z]))
      fittings.box(black,k*.423,.255,.305*a,.118,.384,.157,0,0,0,.042)
    }
    const leading=k>0?windshield-.018:tail+.016
    if(!truck||k>0)shell.surface(20,12,(u,v)=>topPanel(2*u-1,leading+(k*.5-leading)*v))
    if(truck){
      shell.box(0xffffff,k*.443,.515,-.309,.089,.097,.354,0,0,0,.021)
      fittings.box(rubber,k*.441,.566,-.313,.086,.016,.36)
      fittings.box(black,k*.393,.481,-.313,.013,.121,.35)
    }
    if(wagon){
      fittings.rail(rubber,.012,[[k*.294,.964,back+.028],[k*.294,1.005,back+.062],
        [k*.294,1.018,roofEnd-.062],[k*.294,.96,roofEnd-.026]])
    }
    shell.surface(20,5,(u,v)=>{
      const x=2*u-1,z=k*.5
      const y=.113*(1-v)+v*topPanel(x,z)[1]
      return [x*(width(z)-.022*(1-v)**3),y,z+k*.007*(1-x*x)*Math.sin(v*Math.PI)]
    })
    // Blend the rounded door shoulder into the rubber belt seal.
    shell.surface(24,3,(t,v)=>{
      const [x,y,z]=glassPoint(k,t,0), edge=sidePanel(k,z,1)
      return [edge[0]*(1-v)+x*v,edge[1]*(1-v)+y*v+.007*Math.sin(v*Math.PI),z]
    })
    panes.surface(10,5,(t,v)=>glassPoint(k,t,v))
    panes.surface(14,7,(t,v)=>{
      const u=2*t-1, [x,y,z]=glassPoint(1,k>0?1:0,v)
      return [x*u,y+.037*(1-u*u),z+.019*k*(1-u*u)]
    })
    for(const t of (van?[0,.22,.47,.73,1]:suv?[0,.27,.6,1]:truck?[0,1]:[0,.48,1])){
      const points=[0,.2,.5,.8,1].map(v=>glassPoint(k,t,v))
      fittings.rail(black,t===.48?.015:.014,points)
      if(t!==.48)shell.rail(0xffffff,.012,points.map(([x,y,z])=>[x+.009*k,y+.007,z+.004*(t?1:-1)]))
    }
    for(const v of [0,1]){
      const path=[0,.25,.5,.75,1].map(t=>glassPoint(k,t,v))
      fittings.rail(black,.012,path)
      fittings.rail(chrome,.004,path.map(([x,y,z])=>[x+k*.011,y,z]))
    }
    for(const z of truck?[-.122,.178]:[-.185,-.038,.178]){
      const path=[0,.15,.42,.65,.86,1].map(v=>sidePanel(k,z+.012*(1-v),v))
      fittings.rail(0x33383b,.0022,path)
    }
    for(const z of truck?[-.087]:[-.139,.012])fittings.box(chrome,.487*k,.486,z,.016,.013,.044,0,0,0,.004)
    fittings.rail(rubber,.012,[[.432*k,.591,.173],[.492*k,.606,.158],[.516*k,.626,.152]])
    shell.add(new T.SphereGeometry(1,14,8).scale(.046,.034,.022).rotateY(k*.17).translate(k*.519,.643,.148))
    lens.rail(0xcf8232,.003,[[k*.54,.643,.166],[k*.553,.643,.159],[k*.559,.643,.147]])
    fittings.box(0x63808e,k*.519,.643,.128,.066,.036,.004,0,k*.17,0,.002)
    // Seats have dark bolsters, saddle centres and separate padded headrests.
    fittings.box(leather,.203*k,.572,-.034,.296,.404,.09,-.19,0,0,.041)
    fittings.box(0x986f4b,.203*k,.608,.006,.181,.273,.018,-.19,0,0,.008)
    fittings.box(0x73513b,.203*k,.793,-.074,.177,.114,.064,-.13,0,0,.028)
    if(!truck)fittings.box(leather,.203*k,.706,-.27,.173,.095,.061,-.1,0,0,.027)
    // A closed light bucket with twin projectors and a swept running lamp.
    fittings.box(black,k*.32,.377,.497,.216,.085,.027,-.061,-.065*k,0,.012)
    // Continue the lamp recess round the outer fender. A metallic
    // reflector wall closes the gap behind the running-light return.
    shell.surface(9,4,(t,v)=>{
      const z=.5-.061*t
      return [k*(.412+.051*t),.297+.12*v+.026*t,z]
    })
    fittings.rail(chrome,.004,[[k*.226,.338,.512],[k*.372,.337,.514],[k*.417,.344,.511],[k*.438,.39,.482]])
    lens.rail(0xe79335,.005,[[k*.402,.371,.513],[k*.42,.381,.504],[k*.436,.398,.482]])
    const line=[[.223,.371,.512],[.24,.403,.514],[.339,.407,.515],[.408,.398,.507],[.439,.409,.478]]
    lens.rail(0xe4edff,.006,line.map(([x,y,z])=>[k*x,y,z]))
    for(const x of [.277,.349]){
      fittings.add(new T.TorusGeometry(.0235,.005,5,14).translate(k*x,.369,.513),chrome)
      lens.add(new T.SphereGeometry(1,10,6).scale(.017,.019,.006).translate(k*x,.369,.514),0xc4ddff)
    }
    shell.rail(0xedeeee,.013,[[k*.189,.337,.502],[k*.322,.331,.504],[k*.425,.331,.49],[k*.47,.29,.44]])
    fittings.rail(0x686d70,.003,[[k*.201,.43,.5],[k*.252,.541,.433],[k*.295,.596,.32]])
    fittings.box(0x491215,k*.307,.399,-.496,.20,.072,.023,0,k*.105,0,.011)
    lens.box(0x8a1410,k*.302,.416,-.508,.176,.018,.006,0,k*.095,0,.003)
    lens.box(0x670807,k*.32,.385,-.508,.137,.009,.006,0,k*.095,0,.003)
    fittings.box(black,k*.336,.218,.495,.134,.073,.023,0,-k*.065,0,.01)
    for(let i=0;i<3;i++)fittings.box(0x465058,k*.336,.196+i*.019,.509,.119,.005,.005)
    lens.box(0x9daab2,k*.336,.242,.509,.092,.008,.004)
    for(const sign of [-1,1]){
      // Inner liner behind the rolled wheel-arch lip.
      fittings.surface(18,2,(t,v)=>{
        const z=sign*.305-.088*Math.cos(t*Math.PI)
        return [k*(width(z)-.095*v),.223+.262*Math.sin(Math.PI*t),z]
      },rubber)
    }
    fittings.add(new T.CylinderGeometry(.027,.027,.039,12).rotateX(Math.PI/2).translate(k*.302,.149,-.49),chrome)
    fittings.add(new T.CylinderGeometry(.021,.021,.004,12).rotateX(Math.PI/2).translate(k*.302,.149,-.511),black)
  }
  // Crown the rear valance and turn the crease around both haunches.
  shell.surface(28,8,(u,v)=>{
    const x=2*u-1, y=.162+v*.113
    return [.43*x,y,-.49-(.011+.017*Math.sin(Math.PI*v))*(1-x**6)]
  })
  const deck=[-.41,-.32,-.19,0,.19,.32,.41]
  fittings.rail(black,.003,deck.map(x=>[x,.244+.017*x*x,-.518+.023*(x/.41)**6]))
  shell.rail(0xededed,.012,deck.map(x=>[x,.478-.049*(x/.41)**4,-.495]))
  fittings.rail(chrome,.004,deck.map(x=>[x,.347+.013*x*x,-.508+.012*(x/.41)**6]))
  for(const k of [-1,1]){
    lens.rail(0x811015,.008,[[k*.397,.407,-.507],[k*.427,.416,-.49],[k*.467,.441,-.455]])
    fittings.rail(black,.003,[[k*.214,.458,-.5],[k*.215,.355,-.505],[k*.188,.266,-.504]])
    fittings.rail(rubber,.007,[[k*.458,.123,-.215],[k*.467,.124,0],[k*.458,.123,.215]])
  }
  shell.surface(14,10,(u,v)=>{
    const x=2*u-1
    return [x*roofWidth,.9+.042*Math.sin(v*Math.PI)+.043*(1-x*x),back-.003+(roofEnd-back+.006)*v]
  })
  if(truck){
    fittings.box(black,0,.406,-.31,.834,.065,.354)
    for(let j=-6;j<=6;j++)fittings.box(0x454950,j*.059,.44,-.31,.016,.012,.33)
    shell.box(0xffffff,0,.493,-.479,.862,.129,.041,0,0,0,.012)
    fittings.box(black,0,.509,-.503,.184,.024,.007)
  }
  // A seated silhouette and steering grip share the cabin trim batch.
  const oval=(color,x,y,z,w,h,d)=>fittings.add(new T.SphereGeometry(1,14,10).scale(w,h,d).translate(x,y,z),color)
  const shift=van?.179:0
  oval(0x31404a,-.2,.633,.025+shift,.149,.134,.052)
  oval(0xb58261,-.2,.713,.031+shift,.041,.056,.023)
  for(const k of [-1,1]){
    fittings.rail(0x364856,.029,[[-.2+k*.106,.682,.016+shift],[-.2+k*.12,.586,.061+shift],[-.2+k*.071,.655,.094+shift]])
    oval(0xad795f,-.2+k*.071,.655,.094+shift,.023,.027,.018)
  }
  fittings.box(black,0,.268,0,.889,.36,.856,0,0,0,.039)
  fittings.box(rubber,0,.54,windshield-.056,.866,.099,.13,0,0,0,.029)
  fittings.box(black,0,.528,tail+.053,.875,.087,.12,0,0,0,.023)
  if(!truck)fittings.box(0x5f4937,0,.55,-.236,.777,.272,.079,-.17,0,0,.035)
  fittings.add(new T.TorusGeometry(.082,.011,6,24).rotateX(.43).translate(-.194,.629,.107+shift),black)
  fittings.box(rubber,-.194,.625,.102+shift,.106,.054,.026,.3,0,0,.011)
  fittings.box(black,0,.856,roofEnd+.014,.128,.04,.016,0,0,0,.007)
  // The grille is framed by a continuous painted bumper.
  // A bowed apron with a rolled lower edge. Return the outboard
  // corners into the wheel flanks instead of stopping at a flat plane.
  shell.surface(36,10,(u,v)=>{
    const q=2*u-1
    return [.465*q,.123+v*.201+.026*q**6,
      .498+.012*Math.sin(v*Math.PI)-.048*q**8-.018*(1-v)**5]
  })
  fittings.surface(30,7,(u,v)=>{
    const x=1-2*u
    return [.245*x*(.81+.19*Math.sin(v*1.82)),.165+.196*v,.516-.006*x*x]
  },black)
  fittings.rail(black,.009,[[-.439,.141,.456],[-.332,.136,.502],[0,.145,.514],[.332,.136,.502],[.439,.141,.456]])
  for(const k of [-1,1]){
    shell.rail(0xffffff,.013,[[k*.448,.29,.464],[k*.408,.291,.502],[k*.266,.297,.513],[k*.252,.2,.511],[k*.219,.153,.505]])
    fittings.rail(chrome,.004,[[k*.243,.353,.513],[k*.246,.285,.515],[k*.212,.171,.513],[0,.169,.514]])
  }
  fittings.rail(chrome,.006,[[-.243,.353,.513],[-.195,.366,.514],[0,.362,.515],[.195,.366,.514],[.243,.353,.513]])
  for(let i=-9;i<=9;i++)fittings.box(0x333941,i*.021,.26,.517-.000055*i*i,.004,.162,.003)
  for(let j=0;j<6;j++)fittings.box(0x485055,0,.19+j*.026,.517,.411+.008*j,.005,.003)
  fittings.box(0x192129,0,.142,.481,.86,.04,.053,0,0,0,.016)
  fittings.box(0x1d2427,0,.157,-.479,.827,.078,.055,0,0,0,.023)
  for(const k of [-1,1]){
    fittings.box(black,0,.289,k*.507,.24,.076,.018,0,0,0,.008)
    fittings.box(0xd2d1be,0,.289,k*.518,.21,.054,.005)
    for(let j=0;j<6;j++)fittings.box(0x393f44,(j-2.5)*.023,.289,k*.521,.011,.03,.002)
  }
  // Wheels share one rotating indexed assembly, including tread and brake hardware.
  const axle=(g,c)=>alloy.add(g.rotateZ(Math.PI/2),c)
  axle(new T.CylinderGeometry(.48,.48,.37,28),0x101114)
  // Only the exposed face requires lugs, rim and rotor. Mirror the
  // complete assembly around local Y for the opposite side.
  for(const k of [1]){
    alloy.add(new T.TorusGeometry(.406,.091,8,32).rotateY(Math.PI/2).translate(.15*k,0,0),rubber)
    alloy.add(new T.TorusGeometry(.334,.019,6,32).rotateY(Math.PI/2).translate(.216*k,0,0),chrome)
    alloy.add(new T.CylinderGeometry(.271,.271,.01,24).rotateZ(Math.PI/2).translate(.19*k,0,0),0x44484d)
    // Ventilated disc, rim recess, swept split spokes and five lug seats.
    alloy.add(new T.TorusGeometry(.288,.013,4,24).rotateY(Math.PI/2).translate(.202*k,0,0),0x3c4041)
    for(let j=0;j<5;j++){
      const a=j*Math.PI*2/5
      const at=(r,angle,x)=>[k*x,r*Math.cos(angle),r*Math.sin(angle)]
      for(const side of [-1,1]){
        alloy.surface(2,3,(t,v)=>at(.067+.26*t,a+.13*t+side*.161*t*t+(v-.5)*(.29-.207*t),.222-.036*Math.sin(t*Math.PI)+.012*Math.sin(v*Math.PI)),0xc4c7c6)
      }
      alloy.add(new T.CylinderGeometry(.014,.014,.011,6).rotateZ(Math.PI/2).translate(...at(.054,a,.239)),black)
    }
    alloy.add(new T.CylinderGeometry(.084,.084,.035,12).rotateZ(Math.PI/2).translate(.236*k,0,0),0x888c8d)
  }
  // Four tyres use the same assembly. Cut two grooves into the shoulder.
  for(const x of [-.085,.085])
    alloy.add(new T.TorusGeometry(.482,.007,4,32).rotateY(Math.PI/2).translate(x,0,0),black)
  // Physical tread blocks between the radial shoulder grooves.
  for(let i=0;i<32;i++){
    const a=i*Math.PI/16
    for(const k of [-1,1])alloy.box(0x101014,k*.119,.482*Math.cos(a),.482*Math.sin(a),.069,.015,.052,a,0,0)
  }
  const oxide=new T.MeshStandardMaterial({vertexColors:true,roughness:.47,metalness:.2,envMapIntensity:.34})
  const wheelFinish=new T.MeshStandardMaterial({vertexColors:true,metalness:.77,roughness:.29,side:T.DoubleSide})
  wheelFinish.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      float tyre=1.-smoothstep(.03,.18,diffuseColor.r);
      metalnessFactor*=1.-tyre;
      roughnessFactor=mix(roughnessFactor,.88,tyre);`)
  }
  const trim=batch(oxide,80,fittings.finish()), wheels=batch(wheelFinish,320,alloy.finish())
  wheels.name="Axles"
  const lamps=batch(new T.MeshBasicMaterial({vertexColors:true}),80,lens.finish())
  const steel=paint.clone()
  steel.metalness=.61;steel.clearcoatRoughness=.16
  steel.vertexColors=true;steel.side=T.DoubleSide;steel.onBeforeCompile=paint.onBeforeCompile
  steel.customProgramCacheKey=()=> 'closePaint'
  const body=batch(steel,80,shell.finish())
  const glass=glazing.clone()
  Object.assign(glass,{transparent:true,opacity:.39,side:T.DoubleSide,depthWrite:false,forceSinglePass:true,metalness:.11})
  glass.onBeforeCompile=shader=>{
    glazing.onBeforeCompile(shader)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      diffuseColor.a=.34+.49*edge;
      #include <opaque_fragment>`)
  }
  glass.customProgramCacheKey=()=> 'interiorGlass'
  const cabin=batch(glass,80,panes.finish())
  return function draw(part,tint,W,H,L,travel,brake,dark){
    steel.envMapIntensity=paint.envMapIntensity;glass.envMapIntensity=glazing.envMapIntensity
    const h=H+.009
    for(const [m,col] of [[body,tint],[trim,0xffffff],[lamps,brake?0xffffff:0xc2d7ee],[cabin,0x203b4a]])
      part(m,col,0,0,0,W,h,L)
    for(const k of [-1,1])for(const j of [-1,1])
      part(wheels,0xffffff,j*W*.424,h*.218,k*L*.305,h*.436,h*.436,h*.436,j*travel/(h*.218),0,j<0?Math.PI:0)
    lamps.material.color.setScalar(2.15+dark*5.2)
  }
}
