import {palmAt} from '../world/palm.js'

// Local parcels keep the surveyed envelope and circulation gap. Styles
// follow the neighbourhood, with only the detail within walking range
// split into individual horizontal reveals, posts and trim.
export function streetFront(p,b,u,t,w,d,h){
  if(w<.78 || h<.39 || p.fronts!==1)return
  const z=t+d*.5,r=p.di
  const bronze=0xaa865b,ivory=0xe7dec5,iron=0x303f44
  const cap=Math.min(h,1.36)
  if([3,13,17].includes(r)){
    p.streetStyle='deco'
    const teal=p.variant>.5?0x396e72:0xb56756
    // Rounded corner bays and deep, stepped horizontal brows.
    for(const k of [-1,1]){
      const x=u+k*w*.413
      b(ivory,x,0,z-.016,w*.174,cap+.024,.204,'stone','round')
      b(0x31586b,x,.24*cap,z-.009,w*.177,.53*cap,.206,'glass','round')
      for(const f of [.23,.74,.88]){
        b(teal,x,cap*f,z-.01,w*.194,.024,.245,'steel','round')
        b(teal,u,cap*f,z+.054,w*.826,.024,.116,'steel')
      }
    }
    // Fluted central blade with a setback on either side.
    for(let j=-2;j<=2;j++){
      const level=cap*(1.27-.09*Math.abs(j))
      b(j%2===0?ivory:teal,u+.046*j,cap*.78,z+.132,.044,level-cap*.78,.082,'stone')
      b(bronze,u+.046*j,level,z+.133,.045,.014,.087,'steel')
    }
    if(w>1.2 && z<.6){
      const a=p.a,side=p.variant>.5?.79:-.79
      palmAt(p.x+(side*Math.cos(a)+.75*Math.sin(a))*p.r,p.y,p.z+(.75*Math.cos(a)-side*Math.sin(a))*p.r,p.r*(1.19+p.variant*.54),a)
    }
  }else if(r===1||r===5){
    p.streetStyle='courtyard'
    // Masonry pilasters and a deep iron-railed gallery over the pavement.
    const y=cap*.68
    for(const k of [-.455,-.22,.22,.455]){
      const x=u+k*w
      b(0x884b37,x,0,z+.054,.063,cap,.119,'brick')
      b(ivory,x,cap-.047,z+.055,.092,.053,.133,'stone')
    }
    if(h>.59){
      b(0x716759,u,y,z+.119,w,.025,.166,'stone')
      b(iron,u,y+.135,z+.197,w,.012,.016,'steel')
      for(let i=0;i<=14;i++)b(iron,u+w*(i/14-.5),y+.023,z+.196,.008,.115,.01,'steel')
      for(const k of [-.4,.4])b(iron,u+k*w,y-.079,z+.135,.014,.123,.014,'steel','box',0,0,.71)
    }
    for(let j=0;j<3;j++)b(j===1?bronze:ivory,u,cap+.034*j,z+.041,w+.054*j,.031,.146+.021*j,'stone')
  }else if([0,2,4,11].includes(r)){
    p.streetStyle='exchange'
    // Recessed lobby framed by projecting fins and a cantilevered soffit.
    const y=Math.min(.35,cap*.78)
    b(iron,u,y,z+.114,w+.025,.025,.206,'steel')
    b(0xe3c18b,u,y-.011,z+.206,w*.93,.009,.011,'led')
    for(const k of [-1,1]){
      for(let j=0;j<4;j++)b(j===1?bronze:iron,u+k*w*(.447-.034*j),0,z+.129,.019,cap+.033,.125,'steel')
      b(0x344345,u+k*w*.4,.005,z+.202,w*.201,.059,.069,'stone')
      for(let j=-1;j<=1;j++)b(0x3e5630,u+k*w*(.4+.053*j),.057,z+.202,.104,.074+.024*Math.sin(j+2),.088,'planting','shrub')
    }
  }else if([8,9,14].includes(r)){
    p.streetStyle='industrial'
    b(iron,u,.027,z+.086,w*.46,cap*.689,.063,'rib')
    for(let j=0;j<8;j++)b(0x828a84,u,.048+j*cap*.079,z+.121,w*.442,.011,.011,'steel')
    b(0xa6693c,u,.78*cap,z+.103,w*.73,.039,.221,'steel')
    for(const k of [-1,1])b(0xc28d3b,u+k*w*.315,.006,z+.15,.031,.12,.031,'steel','round')
  }
}
