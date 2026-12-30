import assert from 'node:assert/strict';
import {sampleRoadDeck,closestRoadDeck,vehicleDeckHeight,ROAD_TOP} from './src/world/roadDeck.js';
const road=(y,type='ramp')=>({n:3,type,w:.8,x:[0,1,2],z:[0,0,0],y});
const lower=road([.25,.35,.45]),upper=road([.45,.55,.65],'exp');
const network={near:(x,z,pad,fn)=>{for(const r of [upper,lower])for(let i=0;i<r.n-1;i++)fn(r,i)}};
const expected=.30+ROAD_TOP.ramp;
assert.ok(Math.abs(sampleRoadDeck(lower,0,.5,.2).y-expected)<1e-10);
assert.ok(Math.abs(sampleRoadDeck(lower,0,.5,.2).gx-.1)<1e-10);
assert.equal(closestRoadDeck(network,.5,.2,expected).road,lower);
assert.equal(closestRoadDeck(network,.5,.2,.50+ROAD_TOP.exp).road,upper);
assert.equal(vehicleDeckHeight(network,.5,.2,expected,lower),sampleRoadDeck(lower,0,.5,.2).y);
assert.equal(closestRoadDeck(network,.5,.39,expected,.064),null);
assert.equal(vehicleDeckHeight(network,.5,1,expected),expected);
assert.equal(closestRoadDeck(network,.5,.2,-1),null);
for(let i=1;i<20;i++){const x=i*.1;const h=closestRoadDeck(network,x,.15,.25+.1*x+ROAD_TOP.ramp,0,.12,lower);assert.ok(h);assert.equal(h.road,lower);assert.ok(Math.abs(h.y-(.25+x*.1+ROAD_TOP.ramp))<1e-9)}
const bend={n:3,type:'ramp',w:.8,x:[0,1,1.7],z:[0,0,.7],y:[0,.1,.2]};assert.ok(sampleRoadDeck(bend,0,.8,.1));assert.ok(sampleRoadDeck(bend,1,1.25,.24));
console.log('Bridge deck tests pass: ramp continuity, stacked roads, inset boundaries, wheel fallback and corner mesh.');
