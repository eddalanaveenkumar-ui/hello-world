import assert from 'node:assert/strict';
import {spatialIndex} from './src/world/solids.js';
import {collisionState,tickImpact,throttleAfterImpact,registerImpact} from './src/world/vehicleImpact.js';
const index=spatialIndex();index.insert(0,.10,.30,.1,.20,.10);
const pose={x:0,y:0,z:0,c:1,s:0,w:.095,l:.197};
assert.equal(index.blockedVehicle(pose),false);assert.equal(index.blockedVehicle({...pose,z:.09}),true);assert.equal(index.blockedVehicle({...pose,z:.09,y:.45}),false);assert.equal(index.blockedVehicle({...pose,z:.09,x:.30}),false);
const state=collisionState();registerImpact(state,1,1);assert.equal(state.events,1);assert.ok(state.strength>0);assert.equal(throttleAfterImpact(state,1,0),0);assert.equal(throttleAfterImpact(state,-1,0),-1);assert.equal(throttleAfterImpact(state,1,1),1);tickImpact(state,.2);assert.equal(throttleAfterImpact(state,1,0),1);assert.ok(state.strength<.004);console.log('Collision response tests pass: static oriented boxes, vertical layer, instant impact and reverse escape.');
