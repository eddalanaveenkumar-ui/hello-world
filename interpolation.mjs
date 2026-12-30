import {intersects} from './src/world/traffic.js'

// A separate spatial grid for rendered midpoints, not the simulation's
// current positions. Keep the same vertical separation rule for bridges.
export function checkMidpoints(fleet){
  const grid=new Int32Array(640*400)
  const poses=fleet.map(a=>({l:a.bus ? .294 : .193,w:.092,x:0,y:0,z:0,s:0,c:1,next:0}))
  return ()=>{
    grid.fill(0)
    let overlaps=0
    for(let i=0;i<fleet.length;i++){
      const {p,last}=fleet[i],q=poses[i]
      q.x=(p.x+last.x)/2
      q.y=(p.y+last.y)/2
      q.z=(p.z+last.z)/2
      const heading=Math.atan2(p.s+last.s,p.c+last.c)
      q.s=Math.sin(heading)
      q.c=Math.cos(heading)
      const cell=(Math.floor(q.x)+320)*400+Math.floor(q.z)+200
      if(cell<401||cell>=grid.length-401)throw Error('Outside test grid')
      for(let row=cell-400;row<=cell+400;row+=400)
        for(let k=row-1;k<=row+1;k++)
          for(let j=grid[k];j;j=poses[j-1].next)
            if(intersects(q,poses[j-1]))overlaps++
      q.next=grid[cell]
      grid[cell]=i+1
    }
    return overlaps
  }
}
