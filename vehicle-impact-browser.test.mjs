import {chromium} from 'playwright-core';import {browserOptions} from './browser-options.mjs';import assert from 'node:assert/strict';
const b=await chromium.launch({...browserOptions(),headless:true,args:['--disable-extensions']});
const err=[];
try{
const p=await b.newPage({viewport:{width:1000,height:600}});
p.on('pageerror',e=>{err.push(e.message);console.log('PAGE ERROR',e.message)});p.on('console',m=>{if(m.type()==='error'){err.push(m.text());console.log('CONSOLE ERROR',m.text())}});
await p.goto((process.env.TERRIAN_PREVIEW_URL || 'http://127.0.0.1:8027/?local'),{waitUntil:'domcontentloaded',timeout:90000});console.log('Collision candidate loading');await p.waitForSelector('#ready',{state:'attached',timeout:150000});
await p.evaluate(async()=>{window.__testImpact={drive:await import('/src/drive.js'),solids:await import('/src/locomotion.js'),terrain:await import('/src/terrain.js')};});
await p.locator('#drive').click();await p.waitForFunction(()=>window.__testImpact.drive.player.active,{},{timeout:30000});
const initial=await p.evaluate(async()=>{const {drive:{player},solids:{solids},terrain:{scene}}=window.__testImpact;const T=await import('three');const q=player.p;const distance=.52;const X=q.x+q.s*distance,Z=q.z+q.c*distance,Y=q.y+.08;solids.insert(X,Y,Z,.20,.16,.10,Math.atan2(q.s,q.c));const mesh=new T.Mesh(new T.BoxGeometry(.20,.16,.10),new T.MeshStandardMaterial({color:0xe28b36}));mesh.position.set(X,Y,Z);mesh.rotation.y=Math.atan2(q.s,q.c);scene.add(mesh);return {start:{x:q.x,z:q.z},obstacle:{x:X,z:Z}};});
await p.keyboard.down('KeyW');await p.waitForFunction(()=>window.__testImpact.drive.player.collision.events>0,{},{timeout:30000});
const impact=await p.evaluate(()=>{const {player}=window.__testImpact.drive;return {v:player.v,braking:player.braking,remaining:player.collision.remaining,events:player.collision.events,strength:player.collision.strength,travel:player.travel,x:player.p.x,z:player.p.z}});console.log('IMPACT '+JSON.stringify(impact));
assert.equal(impact.v,0);assert.equal(impact.braking,true);assert.ok(impact.remaining>0);assert.ok(impact.travel>0);
await p.keyboard.up('KeyW');await p.keyboard.down('KeyS');await p.waitForFunction(()=>window.__testImpact.drive.player.v<-.05,{},{timeout:5000});await p.waitForTimeout(450);await p.keyboard.up('KeyS');
const reverse=await p.evaluate(()=>{const {player}=window.__testImpact.drive;return{v:player.v,travel:player.travel,eventCount:player.collision.events,position:{x:player.p.x,z:player.p.z}}});console.log('REVERSE '+JSON.stringify(reverse));assert.ok(reverse.travel<impact.travel);assert.ok(Math.hypot(reverse.position.x-impact.x,reverse.position.z-impact.z)>.02);
assert.equal((await p.evaluate(()=>window.__testImpact.terrain.renderer.getContext().isContextLost())),false);assert.deepEqual(err,[]);
console.log('COLLISION BROWSER PASS: immediate stop/brake, reversal escape, zero console errors');
}finally{await b.close()}