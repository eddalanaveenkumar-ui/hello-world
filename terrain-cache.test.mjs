import * as T from 'three'
import {focus,gridTiles,chunkStats} from './src/visibility.js'
import assert from 'node:assert/strict'
const nx=864,nz=544
const g=new T.PlaneGeometry(576,362,nx,nz).rotateX(-Math.PI/2)
const pos=g.attributes.position
for(let i=0;i<pos.count;i++)pos.setY(i,.7*Math.sin(pos.getX(i)*.12)*Math.cos(pos.getZ(i)*.15))
const scene=new T.Scene()
const queued=[]
globalThis.requestIdleCallback=f=>queued.push(f)
gridTiles(scene,g,new T.MeshStandardMaterial(),nx,nz)
assert.equal(scene.children.length,77)
const remote=scene.children.map(m=>m.geometry)
const c=new T.PerspectiveCamera(50,1.77,.01,2000)
let high
for(let cycle=0;cycle<20;cycle++){
 for(let i=0;i<80;i++){
  c.position.set(280*Math.cos(i*.14),i%7===0?300:1,175*Math.sin(i*.3))
  focus(c)
  if(i%3===0)while(queued.length)queued.shift()()
  for(const [j,m] of scene.children.entries()){
    const geom=m.geometry,dist=remote[j].boundingSphere.distanceToPoint(c.position)
    assert.equal(geom!==remote[j],dist<=32)
    if(geom===remote[j])continue
    const x=Math.floor(j/7)*80,z=(j%7)*80
    const w=Math.min(80,nx-x),h=Math.min(80,nz-z)
    const a=geom.index.array
    assert.equal(geom.drawRange.count,w*h*6)
    assert.equal(a[0],z*(nx+1)+x)
    assert.equal(a[w*h*6-2],(z+h)*(nx+1)+x+w)
    assert.ok(geom.boundingSphere===remote[j].boundingSphere)
  }
 }
 if(cycle===1)high=chunkStats().created
 if(cycle>1)assert.equal(chunkStats().created,high)
}
c.position.y=600
focus(c)
while(queued.length)queued.shift()()
assert.equal(chunkStats().resident,0)
assert.ok(chunkStats().prefetched>0)
console.log('1600 camera moves, 77 tiles, no new fine allocations after warm-up',chunkStats())
