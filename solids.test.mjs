import assert from 'node:assert/strict'
import {spatialIndex,clearFraction} from './src/world/solids.js'
const {insert,blocked}=spatialIndex()
insert(-1,.5,-1,.04,1,1,Math.PI/4)
assert.ok(blocked(-.9,0,-.9,.03,.14))
assert.ok(!blocked(-.9,0,-1.1,.03,.14))
assert.ok(!blocked(-1,1.1,-1,.03,.14))
insert(.999,.12,0,.001,.14,2)
const t=clearFraction({x:0,y:.13,z:0},{x:2,y:.13,z:0},.013,blocked)
assert.ok(t>.47&&t<.5)
assert.equal(clearFraction({x:0,y:.3,z:0},{x:2,y:.3,z:0},.013,blocked),1)
assert.ok(blocked(1.01,0,0,.03,.14))
console.log('Oriented, cross-cell, overpass and thin-wall probes passed')
