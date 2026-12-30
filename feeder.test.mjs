import {strict as assert} from 'node:assert'
import {point,site,sculpt} from './src/valley.js'
import {advance,character} from './src/locomotion.js'
// Use the same row spacing and triangle diagonal as the atlas.
const nx=864,nz=544,w=576,h=362
const size=(nx+1)*(nz+1)
const bed=new Float32Array(size).fill(.3)
sculpt(bed,new Float32Array(size),new Uint8Array(size*4),new Float32Array(size*3),new Float32Array(size),new Float32Array(size),nx,nz,w,h)
function ground(x,z){
 const X=(x/w+.5)*nx,Z=(z/h+.5)*nz,i=Math.floor(X),j=Math.floor(Z)
 const u=X-i,v=Z-j,k=j*(nx+1)+i
 const a=bed[k],d=bed[k+1],b=bed[k+nx+1],c=bed[k+nx+2]
 return u+v<=1?a+(d-a)*u+(b-a)*v:c+(b-c)*(1-u)+(d-c)*(1-v)
}
const alwaysClear=()=>false
for(const hz of [30,60,120]){
 const a=character()
 const [x,z]=point(0,-1.2)
 Object.assign(a.p,{x,y:ground(x,z),z})
 const keys=new Set()
 const run=sec=>{for(let j=0;j<sec*hz;j++)advance(a,1/hz,keys,0,ground,alwaysClear)}
 run(1)
 console.log(hz,'source',a.state,a.p.y)
 assert.equal(a.state,'swim')
 assert.ok(Math.abs(a.p.y+.086-13.25*site.scale)<1e-7)
 keys.add('KeyW')
 run(9)
 console.log(hz,'over lip',a.state,a.p.y)
 assert.equal(a.state,'fall')
 run(3)
 console.log(hz,'pool',a.state,a.p.y)
 assert.equal(a.state,'swim')
 assert.ok(Math.abs(a.p.y+.086)<1e-6)
}
