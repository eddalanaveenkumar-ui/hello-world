import {portrait} from './portrait.js'
import * as T from 'three'
const clothes = [
  0x50636c, 0x496357, 0xd7cbbb, 0x893c39, 0x97633c, 0x3b3945, 0x394b57, 0x6b5067, 0x64849b, 0xc3b494,
]

// A fitted hairline follows the temple, ear and nape. Clumps are displaced
// in local space, so the highlights move with the head, not the camera.
export function hairGeometry(long){
  const p=[],color=[],index=[]
  const cols=40,rows=12
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const a=i/cols*Math.PI*2,t=j/rows,c=Math.cos(a),s=Math.sin(a)
    const side=1-T.MathUtils.smoothstep(c,.14,.71)
    const line=1.035+.11*s+.046*Math.sin(5*a)+side*(.44+.89*Math.max(0,-c))
    const v=.001+line*t
    const curl=Math.sin(15*a+v*.86)+.37*Math.sin(26*a-v*1.35)
    const r=Math.sin(v)*(.501+.017*curl)
    const fall=long?side*Math.pow(t,3.3):0
    p.push(s*(r+fall*.22),.54*Math.cos(v)+.037+.021*Math.sin(3*a)*t-fall*1.66,
      c*r-.056-.34*fall)
    const shade=.63+.35*(1-t)+.087*curl
    color.push(shade,shade,shade)
    if(i&&j){
      const k=j*(cols+1)+i
      index.push(k-cols-2,k-1,k,k-cols-2,k,k-cols-1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.setIndex(index);g.computeVertexNormals()
  return g
}

export function pedestrian(agent,x,y,z,c,s,close,alpha,footHeight,part,models,fine){
  const {shadow,shirt,limb,sphere,solid,face,shoe,trouser,haircuts,sleeve,forearm}=models
  const {seed,travel}=agent
  const scale=.535+.062*seed
  const skin=[0x956147,0xe1af92,0x784c3c,0xc88e70,0xe2b495][Math.floor(seed*83)%5]
  const top=clothes[Math.floor(seed*127)%10]
  const pants=[0x344154,0x36343a,0x534534,0x757068][Math.floor(seed*61)%4]
  const hair=[0x392b24,0x634128,0x88613a,0x242025][Math.floor(seed*39)%4]
  const stride=Math.min(agent.v/.13,1)
  const phase=agent.phase??(travel-((1-alpha)*agent.v)/30)*67+seed*8
  const idle=1-stride, footfall=Math.sin(phase)
  const time=models.time.value
  const primary=seed<.5?-1:1
  const shift=.0042*(idle*primary+Math.cos(phase)*stride)
  const duck=agent.crouch||0,air=agent.air||0,swim=agent.stroke||0
  const waist=.122-.068*duck-.015*(agent.landing||0)/.13+.0028*stride*Math.cos(phase*2)
  const shoulder=waist+.066+.0007*Math.sin(time*1.68+seed*20)
  const roll=.053*Math.sin(phase)*stride+.069*idle*primary
  const chest=-shift*.45
  const twist=.162*footfall*stride+.122*idle*primary
  function body(mesh,col,u,v,t,w,h,d,tilt=0,lean=0,yaw=0){
    part(mesh,col,u*scale,v*scale,t*scale,w*scale,h*scale,d*scale,tilt,lean,yaw)
  }
  function segment(mesh,col,x,y,z,X,Y,Z,w,d=w){
    const dx=X-x,dy=Y-y,dz=Z-z,len=Math.hypot(dx,dy,dz)
    body(mesh,col,(x+X)*.5,(y+Y)*.5,(z+Z)*.5,w,len+w*.48,d,Math.atan2(dz,dy),-Math.asin(dx/len))
  }
  // The atlas has separate support heights on opposite sides of a curb.
  // Draw contact shade only while supported. NPCs omit the grounded flag.
  const supported=agent.grounded!==false && !agent.swim
  if(supported)part(shadow,0xffffff,shift*scale,.0012,0,.077,.01,.091)
  body(close?shirt:limb,top,(shift+chest)*.5,waist+.036,.002,.053+seed*.008,.083,.039,.058,roll,twist)
  body(close?trouser:sphere,pants,shift,waist-.002,0,.049,.026,.034)
  if(!fine)body(limb,skin,chest,shoulder+.011,.002,.0175,.031,.018,.19)
  else body(sphere,skin,chest,shoulder+.008,.001,.015,.023,.016,.19)
  const look=.29*Math.sin(time*.72+seed*37)+.19*primary+.038*footfall
  const lean=.048*primary+.022*Math.cos(time*.84+seed*8)
  const headY=shoulder+(fine?.028:.032)
  function head(mesh,col,u,v,t,w,h,d,rx=0,rz=0){
    body(mesh,col,chest+u*Math.cos(look)+t*Math.sin(look)-v*lean,
      headY+v+u*lean,.006+t*Math.cos(look)-u*Math.sin(look),w,h,d,rx,rz+lean,look)
  }
  if(fine)portrait(head,models.portraits,skin,hair,seed,time)
  else head(close?face:sphere,skin,0,0,0,.027,.035,.033)
  if(!close)head(sphere,hair,0,.009,-.003,.028,.021,.033)
  if(close&&!fine){
    head(haircuts[+(seed>.728)],hair,0,0,-.0008,.029,.036,.035)
    head(sphere,skin,0,-.0026,.0168,.0042,.0043,.004)
    head(sphere,0x9b5748,0,-.0073,.0143,.008,.0016,.002)
    head(sphere,0x62362c,0,-.0071,.0154,.0067,.00044,.00065)
    for(const k of [-1,1]){
      head(sphere,skin,k*.0128,-.001,.0008,.004,.0081,.005,-.17)
      head(sphere,0xafa79a,k*.0053,.0022,.0126,.0052,.0014,.00155)
      head(sphere,0x392c25,k*.0052,.0023,.0134,.00197,.00162,.00103)
      head(sphere,hair,k*.0054,.0047,.0139,.0065,.0011,.0015,0,k*.099)
      head(sphere,0x854c3c,k*.00125,-.0042,.0176,.0011,.00072,.0009)
      if(seed>.62)head(sphere,0x232931,k*.006,.0022,.0147,.0118,.007,.0026)
      body(limb,top,chest+k*.008,shoulder-.002,.016,.005,.018,.004,-.34,.63*k)
    }
    if(seed>.62)head(limb,0xcfc0a9,0,.003,.015,.006,.001,.001)
  }
  if(close){
    // A soft collar on the neck pivot. Fit fastenings to the torso
    // profile and share its side-to-side gait and shoulder rotation.
    body(models.lapel,top,chest,shoulder+.007,.004,.025,.009,.024,.21,roll,twist)
    for(const k of [-1,1])
      segment(limb,top,chest+k*.003+.018*twist,shoulder-.005,.018,chest+k*.01,shoulder+.009,.009,.005)
    for(let i=0;i<5;i++){
      const dy=.011*i-.022,dz=.0186+.001*Math.sin(i*1.6+2.1)
      body(sphere,0xc8bcaa,(shift+chest)*.5+dz*twist-dy*roll,waist+.036+dy,
        .002+dz+.058*dy,.0021,.0021,.0023)
    }
    if(!fine&&seed>.29&&seed<.7){
      body(limb,0x4e3c33,chest,waist+.037,-.026,.039,.059,.022)
      for(const k of [-1,1])
        segment(limb,0x493931,shift+k*.017,waist+.019,.014,chest+k*.015,shoulder+.004,.012,.005,.004)
    }
  }
  for(const k of [-1,1]){
    const f=k*stride*footfall, lift=Math.max(0,k*Math.cos(phase))*stride
    const ankleZ=.039*f+.014*idle*k*primary
    const ankleX=k*(.0135+.005*idle)-.003*f
    const u=ankleX*scale,t=(ankleZ+.007)*scale
    const px=x+c*u+s*t,pz=z-s*u+c*t
    let floor=close?footHeight(px,pz,y):y
    if(fine && lift<.24){
      const toe=.014*scale
      floor=Math.max(floor,footHeight(px+toe*s,pz+toe*c,y),footHeight(px-toe*s,pz-toe*c,y))
    }
    // The curb height is in world units. Scale the correction only after
    // clamping so shorter actors can reach the same pavement as taller ones.
    const support=T.MathUtils.clamp(floor-y+t*agent.p.slope,-.023,.023)/scale
    const foot=.024*air+.016*lift+.00875+support
    const knee=.061-.013*duck+.019*air+.009*lift+.5*support
    const kneeZ=.047*duck+.024*air+.019*f+.014*lift+.005+.004*k*idle+
      Math.max(0,support)*.65*(1-duck)
    const kneeX=k*.011+shift*.57
    segment(close?trouser:limb,pants,kneeX,knee,kneeZ,shift+k*.012,waist-.002,0,.025,.028)
    segment(close?trouser:limb,pants,ankleX,foot+.006,ankleZ,kneeX,knee,kneeZ,.0187,.021)
    body(close?shoe:sphere,0x312e2a,ankleX,foot,ankleZ+.008,.018,.019,.039,.18*lift,0,k*.107)
    if(close){
      body(models.sole,0xb2a48c,ankleX,foot-.0065,ankleZ+.008,.019,.0045,.04,0,0,k*.107)
      for(let j=0;j<3;j++)
        body(solid,0xa29588,ankleX,foot+.007-j*.001,ankleZ+.009+.003*j,.011,.00086,.0011)
      if(supported && lift<.22)body(shadow,0xffffff,ankleX,support+.0027,ankleZ+.008,.042,.003,.066)
    }
    // Counter-swing, relaxed elbows and a slight inward turn of the palm.
    const ex=chest+k*.034,ey=shoulder-.038-.004*k*primary,ez=-.021*f-.006+.005*k
    const bend=idle*(k===primary?.54:.16)
    const wx=chest+k*(.036+.003*Math.sin(phase)-.003*bend)
    const wy=waist-.012+.065*air+.075*swim+.067*swim*Math.sin(phase+k*1.57)+.006*Math.abs(f)+.029*bend,wz=.009+.065*swim*Math.cos(phase+k*1.57)-.04*f+.006*k+.031*bend
    segment(close?sleeve:limb,top,ex,ey,ez,chest+k*.024,shoulder-.004,.004-k*.026*twist,.022,.024)
    segment(close?forearm:limb,seed>.45?top:skin,wx,wy,wz,ex,ey,ez,.014,.015)
    if(fine){
      body(models.portraits.hands[+(k>0)],skin,wx,wy+.0008,wz,.014,.014,.014,-.09-.29*f-.59*bend,-k*.14,-.29*k)
      if(k===1)body(limb,0x28323a,wx,wy+.001,wz,.013,.004,.015)
      if(k===1)body(sphere,0xc5b493,wx+.006,wy+.001,wz,.0025,.007,.007)
    }else body(limb,skin,wx,wy-.008,wz+.001,.0115,.021,.014,-.13-.28*f,k*.09)
    if(close&&!fine){
      if(k===1)body(limb,0x272729,wx,wy+.003,wz,.013,.005,.015)
      body(limb,skin,wx-k*.005,wy-.008,wz+.006,.005,.013,.005,-.45)
      for(let j=0;j<4;j++)
        body(limb,skin,wx-k*.001,wy-.017,wz-.004+j*.003,.003,.01-.001*Math.abs(1-j),.003,-.2,k*-.22)
    }
  }
}
