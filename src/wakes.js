import {routes,path} from './launchRoutes.js'
import * as T from 'three'
import {simulation,N} from './water_sim.js'
import {point,site} from './valley.js'
import {hero} from './locomotion.js'

// Small open motor launch. Local bow is +Z. Sample four waterline points
// against the same wave spectrum as the sea instead of animating the hull.
function launch(scene,U,index,route){
  const boat=new T.Group()
  boat.name=route.name
  scene.add(boat)
  function part(g,color,x,y,z){
    const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.32}))
    mesh.position.set(x,y,z)
    mesh.castShadow=mesh.receiveShadow=true
    mesh.layers.enable(4)
    boat.add(mesh)
    return mesh
  }
  const hull=new T.CylinderGeometry(1,.69,.112,32)
  const p=hull.attributes.position
  for(let i=0;i<p.count;i++){
    const z=p.getZ(i)
    p.setXYZ(i,p.getX(i)*.108*(1-.24*z),p.getY(i)+.042*Math.max(0,z)**2,Math.max(-.81,z)*.36)
  }
  hull.computeVertexNormals()
  part(hull,route.color,0,.018,0)
  part(hull,0xe4dfcc,0,.082,0).scale.set(.99,.18,.99)
  part(new T.BoxGeometry(.162,.035,.23),0x8e6744,0,.099,-.095)
  part(new T.BoxGeometry(.155,.072,.095),0xf1ece0,0,.132,.065)
  part(new T.BoxGeometry(.152,.067,.009),0x284151,0,.19,.085).rotation.x=-.39
  part(new T.BoxGeometry(.059,.126,.074),0x24272c,0,.058,-.313)
  const field=U.field.value.image.data
  function level(x,z,t){
    let sum=0
    const k=index(x,z)
    const depth=Math.max(0,Math.min(1,(field[k]/255-.125)/.135))
    for(const w of U.uW.value){
      const f=2*Math.PI/w.w
      sum+=.1*w.z/f*Math.sin(f*10*(w.x*x+w.y*z)-Math.sqrt(9.81*f)*t)
    }
    return sum*field[k+1]/255*depth*depth*(3-2*depth)
  }
  return (c,t,sim)=>{
    const {x,z,yaw}=path(route,t)
    boat.visible=Math.hypot(x-c.x,z-c.z,c.y)<28
    if(!boat.visible)return
    const s=Math.sin(yaw),b=Math.cos(yaw)
    const f=level(x+s*.285,z+b*.285,t),r=level(x-s*.285,z-b*.285,t)
    const l=level(x-b*.094,z+s*.094,t),h=level(x+b*.094,z-s*.094,t)
    boat.position.set(x,(f+r+l+h)*.25,z)
    boat.rotation.set(Math.atan2(r-f,.57),yaw,Math.atan2(h-l,.188),'YXZ')
    if(!sim||Math.abs(x-c.x)>6||Math.abs(z-c.z)>6)return
    sim.stamp(x-.31*s,z-.31*b,.17,-.006,.68)
    for(let i=0;i<12;i++){
      const d=.28+.09*i,w=.08+.035*i
      for(const sign of [-1,1])sim.stamp(x-s*d+sign*w*b,z-b*d-sign*w*s,.095,.003/(1+i),.56/(1+.29*i))
    }
  }
}

export function wakes(scene,canvas,U,bed,mw,mh){
  const {data,width,height}=U.field.value.image
  const index=(x,z)=>4*(Math.round((z/mh+.5)*(height-1))*width+Math.round((x/mw+.5)*(width-1)))
  const sim=simulation(bed,(x,z,vx,vz,k)=>{
    const i=index(x,z)
    vx[k]=((data[i+2]??128)-128)*.0016
    vz[k]=((data[i+3]??128)-128)*.0016
  })
  const tex=U.uData.value
  tex.image.data=sim.pixels
  const fleet=routes.map(route=>launch(scene,U,index,route))
  const ray=new T.Raycaster(),plane=new T.Plane(new T.Vector3(0,1,0),0)
  let view,last=-1,dirty=false
  const spray=new T.Points(new T.BufferGeometry(),new T.PointsMaterial({size:.011,color:0xe1faff}))
  const coords=new T.BufferAttribute(new Float32Array(48*3),3)
  spray.geometry.setAttribute('position',coords)
  spray.visible=spray.frustumCulled=false
  scene.add(spray)
  let start=-1,until=-1
  canvas.addEventListener('pointerdown',e=>{
    if(!view||e.button!==0||view.position.y>=4.85)return
    const rect=canvas.getBoundingClientRect()
    ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},view)
    const p=ray.ray.intersectPlane(plane,new T.Vector3())
    if(!p||p.distanceTo(view.position)>4.85||bed(p.x,p.z)>=0)return
    for(let i=1;i<32;i++){
      const q=p.clone().lerp(view.position,i/32)
      if(bed(q.x,q.z)>q.y)return
    }
    sim.move(view.position.x,view.position.z)
    sim.stamp(p.x,p.z,.255,-.023,1)
    spray.position.copy(p);start=U.time.value;dirty=true
  })
  return (camera,shore,rain)=>{
    view=camera
    const c=camera.position,t=U.time.value,age=t-start
    spray.visible=start>=0&&age<.88
    if(spray.visible){
      for(let i=0;i<48;i++){
        const a=i*2.4,r=age*(.14+.25*Math.sin(i)**2)
        coords.setXYZ(i,r*Math.cos(a),age*(.25+.26*Math.cos(i)**2-.59*age),r*Math.sin(a))
      }
      coords.needsUpdate=true
    }
    const falls=Math.abs(c.x-site.x)<6&&Math.abs(c.z-site.z)<6
    const shipping=routes.some(r=>Math.abs(c.x-r.x)<r.w+6&&Math.abs(c.z-r.z)<r.h+7)
    if(dirty||shipping||falls||hero.swim||rain>0)until=t+5
    U.uLive.value=+(shore<6&&c.y<6&&t<=until)
    if(!U.uLive.value){
      last=-1
      for(const boat of fleet)boat(c,t)
      return
    }
    const moved=sim.move(c.x,c.z)
    U.uOrigin.value.set(sim.left,sim.top)
    if(last<0||last>t||t-last>.25)last=t-1/30
    let steps=Math.min(3,Math.floor((t-last)*30+1e-6))
    for(const boat of fleet)boat(c,t,steps?sim:null)
    if(!steps&&!moved&&!dirty)return
    while(steps-->0){
      last+=1/30
      if(falls){
        for(let j=-6;j<=6;j++)sim.stamp(...point(j*.1,.23+.063*Math.sin(j*9+t*10)),.225,.004*Math.sin(j*3+t*20),.86)
      }
      if(hero.swim)sim.stamp(hero.p.x,hero.p.z,.14,.003*Math.sin(last*9),.09)
      for(let i=0;i<rain*5;i++)sim.stamp(c.x+9*Math.random()-4.5,c.z+9*Math.random()-4.5,.1,-.003,.06)
      sim.tick(1/30)
    }
    sim.pack();tex.needsUpdate=true;dirty=false
  }
}
