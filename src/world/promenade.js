import {part} from '../materials.js'
import {groundAt} from '../terrain.js'
import {hash,treeAt} from './details.js'
import {palmAt} from './palm.js'

// Use residual land outside the footpath. Skip short islands, junctions,
// abrupt drops, utility poles and neighbouring parcels.
export function promenade(roads,clear){
  const occupied=new Set()
  for(const r of roads){
    if(!r.sidewalk)continue
    for(const k of [-1,1]){
      let next=.25
      for(let i=1;i<r.n-2;i++){
        if(r.s[i]<next||!r.sidewalk[i])continue
        const j=hash(r.x[i]*2.31+r.z[i]*11+k),m=hash(r.z[i]*4-k)
        next=r.s[i]+.61+.81*j
        const a=Math.atan2(r.x[i+1]-r.x[i],r.z[i+1]-r.z[i])
        const c=Math.cos(a),s=Math.sin(a)
        const off=k*(r.w/2+.342+m*.065)
        const x=(r.x[i]+r.x[i+1])/2+c*off,z=(r.z[i]+r.z[i+1])/2-s*off
        const y=groundAt(x,z)
        if(Math.abs(y-r.y[i])>.072||!clear(x,z,.119))continue
        const cell=Math.round(x*2)*4096+Math.round(z*2)
        if(occupied.has(cell))continue
        occupied.add(cell)
        function place(shape,mat,tint,u,v,t,w,h,d,yaw=0){
          part(shape,mat,tint,x+u*c+t*s,y+v,z-u*s+t*c,w,h,d,a+yaw)
        }
        const iron=0x273337
        place('contact','shade',0x211910,0,.002,0,.27,.01,.326)
        if(j<.48){
          if(m>.53)palmAt(x,y,z,.86+.51*m,a+j*11)
          else if(m<.25)treeAt(x,z,.43+.35*m,y,.76)
          place('bed','plain',0x463932,0,.002,0,.191,.016,.203)
          for(let h=0;h<4;h++){
            const angle=h*1.57+m
            place('shrub','planting',h%2?0x84904b:0x506739,.063*Math.cos(angle),.047,.064*Math.sin(angle),.109,.09,.102,angle)
          }
        }else if(j<.68){
          // Cast bin with a hooded opening and alternating timber ribs.
          place('round','steel',iron,0,.034,0,.056,.083,.056)
          place('round','steel',iron,0,.088,0,.068,.009,.068)
          for(let h=0;h<10;h++){
            const t=h*Math.PI/5
            place('box','wood',0x936c49,.027*Math.cos(t),.034,-.027*Math.sin(t),.006,.067,.012,t)
          }
          for(const l of [-1,1])place('box','steel',iron,0,.079,l*.024,.01,.019,.006)
        }else if(j<.84){
          // Bollards around an inset cycle stand.
          for(const l of [-1,1]){
            place('round','steel',iron,0,.029,l*.065,.012,.065,.012)
            place('round','steel',0xb8b2a6,0,.06,l*.065,.013,.004,.013)
          }
          place('box','steel',iron,0,.062,0,.009,.009,.13)
        }else{
          place('box','stone',0x7b7466,0,.011,0,.145,.057,.191)
          for(let h=-1;h<=1;h++)
            place('shrub','planting',0x697a38,.018*Math.cos(h+j),.106,h*.061,.162,.147,.133,h)
        }
      }
    }
  }
}
