// Local tangent determines steering, including the river bend.
export const routes=[
  {name:'Sounding launch',x:213,z:-57.4,w:3.1,h:2.4,speed:.22,slope:0,color:0x165268},
  {name:'Harbour tender',x:63,z:50,w:2.27,h:1.34,speed:.23,slope:0,color:0xb34724},
  {name:'River patrol',x:-95,z:-36,w:3.15,h:1.06,speed:.18,slope:.25,color:0x30463b}
]
export function path(r,t){
  const a=r.speed*t,s=Math.sin(a),c=Math.cos(a)
  return {x:r.x+r.w*s,z:r.z+r.h*c+r.slope*r.w*s,
    yaw:Math.atan2(r.w*c,-r.h*s+r.slope*r.w*c)}
}
