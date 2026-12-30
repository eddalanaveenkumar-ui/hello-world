// Camera-relative finite differences, in world units. One texel spans ~0.75 local metres.
// All arrays persist across cell changes so stamps and wakes remain world-locked.
export const N=160, cell=1/16
const M=N*N
export function simulation(bed,flow){
  const arr=()=>new Float32Array(M)
  let h=arr(),prev=arr(),next=arr(),foam=arr(),f2=arr()
  const tau=arr(),wet=arr(),gr=arr(),wk=arr(),vx=arr(),vz=arr()
  const pixels=new Uint8Array(4*M)
  let left=1e8,top=1e8
  function move(x,z){
    const l=Math.floor(x/cell)-N/2,t=Math.floor(z/cell)-N/2
    const dx=l-left,dz=t-top
    if(!dx&&!dz)return false
    const start=Math.max(0,-dx),end=N-Math.max(0,dx)
    for(const a of [h,prev,foam,tau,wet,wk,gr,vx,vz]){
      if(Math.abs(dx)>=N||Math.abs(dz)>=N){a.fill(0);continue}
      for(let j=0;j<N;j++){
        const row=dz>=0?j:N-1-j,src=row+dz
        const y=row*N
        if(src<0||src>=N){a.fill(0,y,y+N);continue}
        a.copyWithin(y+start,src*N+start+dx,src*N+end+dx)
        a.fill(0,y,y+start);a.fill(0,y+end,y+N)
      }
    }
    left=l;top=t
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){
      if(i+dx>=0&&i+dx<N&&j+dz>=0&&j+dz<N)continue
      const k=j*N+i,X=(i+l+.5)*cell,Z=(j+t+.5)*cell
      gr[k]=bed(X,Z)
      if(gr[k]<0)flow(X,Z,vx,vz,k)
    }
    return true
  }
  function stamp(x,z,r,amplitude,density){
    const u=x/cell-left-.5,v=z/cell-top-.5,R=r/cell
    for(let j=Math.max(1,Math.ceil(v-R));j<=Math.min(N-2,v+R);j++)
      for(let i=Math.max(1,Math.ceil(u-R));i<=Math.min(N-2,u+R);i++){
        const k=j*N+i,q=((i-u)**2+(j-v)**2)/(R*R)
        if(q>=1||gr[k]>=0)continue
        const a=1-q
        h[k]=Math.max(-.05,Math.min(.05,h[k]+amplitude*a*a))
        foam[k]=Math.min(1,foam[k]+density*4*q*a)
        wk[k]=Math.max(wk[k],density*a)
        tau[k]=2.4
      }
  }
  function tick(dt){
    const fade=Math.exp(-dt/1.5),slow=Math.exp(-dt/2.4)
    next.fill(0);f2.fill(0)
    for(let j=1;j<N-1;j++)for(let i=1;i<N-1;i++){
      const k=j*N+i
      if(gr[k]>=0){wet[k]*=.997;continue}
      tau[k]=Math.max(0,tau[k]-dt)
      const v=h[k]
      const lap=(gr[k-1]<0?h[k-1]:v)+(gr[k+1]<0?h[k+1]:v)+
        (gr[k-N]<0?h[k-N]:v)+(gr[k+N]<0?h[k+N]:v)-4*v
      const c=Math.min(.22,-gr[k]*.81*dt*dt/(cell*cell))
      const damp=Math.min(1,Math.min(i,j,N-1-i,N-1-j)/6)
      next[k]=(v+(v-prev[k])*.95+c*lap)*damp
      if(!foam[k]&&!foam[k-1]&&!foam[k+1]&&!foam[k-N]&&!foam[k+N]&&!foam[k+N+1]&&!foam[k-N-1]&&!foam[k-N+1]&&!foam[k+N-1]){wk[k]*=.94;wet[k]=Math.max(wet[k]*.997,Math.min(1,Math.abs(v)*40));continue}
      const u=Math.max(0,Math.min(N-1.001,i-vx[k]*dt/cell)),w=Math.max(0,Math.min(N-1.001,j-vz[k]*dt/cell))
      const a=u|0,b=w|0,l=b*N+a,X=u-a,Z=w-b
      f2[k]=((foam[l]*(1-X)+foam[l+1]*X)*(1-Z)+(foam[l+N]*(1-X)+foam[l+N+1]*X)*Z)*(tau[k]?slow:fade)
      wk[k]*=.94;wet[k]=Math.max(wet[k]*.997,Math.min(1,Math.abs(v)*40))
    }
    const old=prev;prev=h;h=next;next=old
    const f=foam;foam=f2;f2=f
  }
  function pack(){
    for(let k=0;k<M;k++){
      pixels[4*k]=Math.max(0,Math.min(255,128+Math.round(h[k]*1600)))
      pixels[4*k+1]=Math.round(255*foam[k])
      pixels[4*k+2]=Math.round(255*wk[k])
      pixels[4*k+3]=Math.round(255*wet[k])
    }
    return pixels
  }
  return {move,stamp,tick,pack,pixels,get left(){return left*cell},get top(){return top*cell}}
}
