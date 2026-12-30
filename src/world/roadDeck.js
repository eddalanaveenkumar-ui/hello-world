// Use the same two asphalt triangles as terrain.emit(), not a pedestrian
// height query. A road above or below the selected level must not move a car.
export const ROAD_TOP={street:.021,col:.021,rural:.021,art:.027,ramp:.033,ring:.039,exp:.045};
function edge(r,i,half,sign){
  const a=Math.max(0,i-1), b=Math.min(r.n-1,i+1);
  const dx=r.x[b]-r.x[a],dz=r.z[b]-r.z[a],len=Math.hypot(dx,dz)||1;
  return [r.x[i]-dz/len*half*sign,r.y[i]+ROAD_TOP[r.type],r.z[i]+dx/len*half*sign];
}
function triangle(x,z,a,b,c){
  const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2];
  const den=ux*vz-uz*vx;
  if(Math.abs(den)<1e-10)return null;
  const px=x-a[0],pz=z-a[2],u=(px*vz-pz*vx)/den,v=(ux*pz-uz*px)/den;
  if(u<-.00001||v<-.00001||u+v>1.00001)return null;
  const uy=b[1]-a[1],vy=c[1]-a[1];
  return {y:a[1]+u*uy+v*vy,gx:(uy*vz-vy*uz)/den,gz:(ux*vy-vx*uy)/den};
}
export function sampleRoadDeck(r,i,x,z,margin=0){
  if(i<0||i>=r.n-1||!Number.isFinite(ROAD_TOP[r.type]))return null;
  const half=r.w*.5-margin;
  if(half<=0)return null;
  const a=edge(r,i,half,1),b=edge(r,i+1,half,1),c=edge(r,i,half,-1),d=edge(r,i+1,half,-1);
  return triangle(x,z,a,b,c)||triangle(x,z,c,b,d);
}
export function closestRoadDeck(index,x,z,expected,margin=0,maxDelta=.12,preferred=null){
  let best=null,wanted=null;
  index.near(x,z,.035,(r,i)=>{
    const h=sampleRoadDeck(r,i,x,z,margin);
    if(!h)return false;
    const delta=Math.abs(h.y-expected);
    if(delta>maxDelta)return false;
    const hit={...h,delta,road:r,segment:i};
    if(!best||delta<best.delta)best=hit;
    if(r===preferred&&(!wanted||delta<wanted.delta))wanted=hit;
    return false;
  });
  return wanted||best;
}
export function vehicleDeckHeight(index,x,z,expected,preferred=null){
  // No fallback to a sidewalk, ground or upper deck. Keep the planned
  // vehicle pose if no matching asphalt triangle supports the sample.
  return closestRoadDeck(index,x,z,expected,0,.12,preferred)?.y??expected;
}
