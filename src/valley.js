// +v runs downstream. The lip sits between two successive terrain rows.
export const site={x:160,z:-112.925,scale:.12,angle:Math.PI}
export const point=(u,v)=>[site.x-u,site.z-v]
export function sculpt(height,water,zones,colors,forest,dune,n,m,w,h){
  for(let j=Math.floor((.5+(site.z-8)/h)*m);j<=(.5+(site.z+4)/h)*m;j++){
    for(let i=Math.floor((.5+(site.x-6)/w)*n);i<=(.5+(site.x+6)/w)*n;i++){
      const k=j*(n+1)+i,u=site.x-(i/n-.5)*w,v=site.z-(j/m-.5)*h
      const a=Math.abs(u),noise=.07*Math.sin(5*u+v)*Math.cos(4*v-u)
      const f=Math.min(1,5-a,v+3.4,7-v)
      if(f<=0)continue
      const pool=Math.hypot((u-.18*Math.sin(v*2))*.89,(v-1.54)*1.12)-2.08+noise
      const channel=Math.abs(u-.53*Math.sin(v*1.4))-.82
      const d=v>2?Math.min(pool,channel):pool
      let y
      if(v<0)y=(a<.7&&v> -1.89?1.49:1.82+noise)+.25*Math.max(0,-v-1.9)
      else {
        y=Math.min(.29+noise,Math.max(-.81,.48*d))
        if(v<1.6)y+=Math.min(1,Math.max(0,(a-.8)*.8))*Math.pow(1-v/1.6,2)*1.93
        if(v>3)y=Math.min(y,height[k])
      }
      height[k]+=(y-height[k])*f*f*(3-2*f)
      water[k]=Math.min(water[k],v<0?-v:Math.max(d,height[k]))
      zones.set([0,20,128+Math.round(38*Math.cos(1.4*v)),v>2?27:90],4*k)
      forest[k]=d>.7&&a>2?forest[k]:0
      dune[k]=0
      colors.set(height[k]<.12?[.278+noise,.209+noise,.074]:[.085+noise,.15+noise,.041],k*3)
    }
  }
}

// Match the translated and rotated local feeder plane, including the cutout
// in the fragment shader. The lower pool and the rest of the map use sea level.
export const feederLevel=13.25*site.scale
export function waterLevel(x,z){
  const u=Math.abs(site.x-x)
  if(u>7.5*site.scale)return 0
  const localZ=(site.z-z)/site.scale-36.3
  if(localZ< -59.2||localZ> -36.2)return 0
  const t=Math.max(0,Math.min(1,(localZ+43)/3))
  return u<=(5.4+(1-t*t*(3-2*t))*2.1)*site.scale?feederLevel:0
}
