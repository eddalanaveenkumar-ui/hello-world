import {sampleRoadDeck} from './roadDeck.js';
// Targeted interchange clearance pass. Keep ramp endpoints fixed to their
// host roads and raise only a ramp that has enough distance to make grade.
export function separateRampDecks(roads,index,region,{clearance=.46,passes=3}={}){
  const ids=new Map(roads.map((r,i)=>[r,i]));
  const ramps=roads.filter(r=>r.type==='ramp');
  const endDist=(r,i)=>Math.min(r.s[i],r.len-r.s[i]);
  const mergeAt=(r,o,i)=>r.hosts?.[0]===o&&r.s[i]<3.8||r.hosts?.[1]===o&&r.len-r.s[i]<3.8;
  let adjusted=0,skipped=0;
  for(let pass=0;pass<passes;pass++){
    const needs=new Map();
    function add(r,i,delta){
      const slope=r.slope||.12;
      const cap=k=>Math.min(r.y[0]+slope*r.s[k],r.y[r.n-1]+slope*(r.len-r.s[k]))-r.y[k];
      if(endDist(r,i)<3.8||endDist(r,i+1)<3.8||Math.min(cap(i),cap(i+1))<delta-.0001){skipped++;return;}
      let n=needs.get(r);if(!n)needs.set(r,n=Float64Array.from(r.y));
      n[i]=Math.max(n[i],r.y[i]+delta);n[i+1]=Math.max(n[i+1],r.y[i+1]+delta);
    }
    for(const r of ramps)for(let i=1;i<r.n-2;i++){
      const dx=r.x[i+1]-r.x[i],dz=r.z[i+1]-r.z[i],len=Math.hypot(dx,dz);
      if(len<.001)continue;
      const cx=(r.x[i]+r.x[i+1])*.5,cz=(r.z[i]+r.z[i+1])*.5;
      if(Math.hypot(cx-region.x,cz-region.z)>region.radius)continue;
      for(const side of [-1,0,1]){
        const x=cx+dz/len*r.w*.25*side,z=cz-dx/len*r.w*.25*side;
        const a=sampleRoadDeck(r,i,x,z);if(!a)continue;
        index.near(x,z,.035,(o,j)=>{
          if(o===r||mergeAt(r,o,i))return false;
          if(o.type==='ramp'&&mergeAt(o,r,j))return false;
          const b=sampleRoadDeck(o,j,x,z);if(!b||Math.abs(a.y-b.y)>=clearance)return false;
          if(o.type==='ramp'){
            // One deterministic priority for the entire crossing, regardless
            // of tiny local height differences (prevents leapfrogging).
            const above=(r.level||0)>(o.level||0)||((r.level||0)===(o.level||0)&&ids.get(r)>ids.get(o));
            if(above)add(r,i,b.y+clearance-a.y);
            else add(o,j,a.y+clearance-b.y);
          }else add(r,i,b.y+clearance-a.y);
          return false;
        });
      }
    }
    if(!needs.size)break;
    for(const [r,n] of needs){
      const slope=r.slope||.12;
      for(let i=1;i<r.n;i++)n[i]=Math.max(n[i],n[i-1]-slope*(r.s[i]-r.s[i-1]));
      for(let i=r.n-2;i>=0;i--)n[i]=Math.max(n[i],n[i+1]-slope*(r.s[i+1]-r.s[i]));
      // Never move a merge endpoint. Constraint capacity above guarantees
      // valid endpoints for inherently graded routes.
      n[0]=r.y[0];n[r.n-1]=r.y[r.n-1];
      for(let i=1;i<r.n-1;i++)if(n[i]>r.y[i]+1e-7){r.y[i]=n[i];adjusted++;}
    }
  }
  return {adjusted,skipped};
}
