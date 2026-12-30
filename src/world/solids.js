// Upright solids in terrain units. Keep collision data independent of render LOD.
export function spatialIndex(){
  const cells=new Map()
  function insert(x,y,z,width,height,depth,yaw=0){
    const c=Math.cos(yaw),s=Math.sin(yaw),w=width/2,d=depth/2
    const a=Math.abs(c*w)+Math.abs(s*d),b=Math.abs(s*w)+Math.abs(c*d)
    const box={x,z,low:y-height/2,high:y+height/2,c,s,w,d}
    for(let i=Math.floor(x-a);i<=x+a;i++)
      for(let j=Math.floor(z-b);j<=z+b;j++){
        const k=i*1024+j
        if(!cells.has(k))cells.set(k,[])
        cells.get(k).push(box)
      }
  }
  // Distance from the capsule centre segment to the nearest point on each box.
  // A sphere query is a capsule of height 2r.
  function blocked(x,y,z,r,h){
    for(let i=Math.floor(x-r);i<=x+r;i++)
      for(let j=Math.floor(z-r);j<=z+r;j++){
        const list=cells.get(i*1024+j)
        if(!list)continue
        for(const box of list){
          const dy=Math.max(0,box.low-(y+h-r),y+r-box.high)
          if(dy>=r)continue
          const dx=x-box.x,dz=z-box.z
          const a=Math.max(0,Math.abs(dx*box.c-dz*box.s)-box.w)
          const b=Math.max(0,Math.abs(dx*box.s+dz*box.c)-box.d)
          if(a*a+b*b+dy*dy<r*r)return true
        }
      }
    return false
  }
  // Oriented vehicle rectangle against static props, with vertical clearance.
  function blockedVehicle(p,height=.13){
    const {x,y,z,c,s,w,l}=p;
    const ax=Math.abs(c*w)+Math.abs(s*l),az=Math.abs(s*w)+Math.abs(c*l);
    for(let i=Math.floor(x-ax);i<=x+ax;i++)
      for(let j=Math.floor(z-az);j<=z+az;j++){
        for(const box of cells.get(i*1024+j)||[]){
          if(box.high<=y+.014||box.low>=y+height)continue;
          const dx=box.x-x,dz=box.z-z,cos=Math.abs(c*box.c+s*box.s),sin=Math.abs(s*box.c-c*box.s);
          if(Math.abs(dx*c-dz*s)>=w+box.w*cos+box.d*sin)continue;
          if(Math.abs(dx*s+dz*c)>=l+box.w*sin+box.d*cos)continue;
          if(Math.abs(dx*box.c-dz*box.s)>=box.w+w*cos+l*sin)continue;
          if(Math.abs(dx*box.s+dz*box.c)>=box.d+w*sin+l*cos)continue;
          return true;
        }
      }
    return false;
  }
  return {insert,blocked,blockedVehicle}
}

// Sample at most a sphere radius apart. Inflate by the half-step to cover
// thin surfaces between samples. Shorten immediately and ease recovery outside.
export function clearFraction(from,to,r,blocked){
  const x=to.x-from.x,y=to.y-from.y,z=to.z-from.z
  const n=Math.max(1,Math.ceil(Math.hypot(x,y,z)/r))
  const pad=Math.hypot(r,.5*Math.hypot(x,y,z)/n)
  for(let i=0;i<=n;i++){
    const u=i/n
    if(blocked(from.x+x*u,from.y+y*u-pad,from.z+z*u,pad,pad*2))
      return Math.max(0,(i-1)/n)
  }
  return 1
}
