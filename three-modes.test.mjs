import {chromium} from 'playwright-core';
import {browserOptions} from './browser-options.mjs';
import assert from 'node:assert/strict';
const errors=[];
const browser=await chromium.launch({...browserOptions(),headless:false,args:['--disable-extensions']});
try{
const page=await browser.newPage({viewport:{width:1100,height:680}});
page.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message)});
page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log('CONSOLE ERROR',m.text())}});
await page.goto((process.env.TERRIAN_PREVIEW_URL || 'http://127.0.0.1:8027/?local'),{waitUntil:'domcontentloaded',timeout:90000});
console.log('Three-mode preview loading');
await page.waitForSelector('#ready',{timeout:150000,state:'attached'});
await page.evaluate(async()=>{window.__drone={cams:await import('/src/cameras.js'),play:await import('/src/play.js'),drive:await import('/src/drive.js'),terrain:await import('/src/terrain.js')}});
const check=()=>page.evaluate(()=>{const {cams,play,drive,terrain}=window.__drone;const ids=['drone','human','drive'];return {human:cams.human,drone:cams.droneView,driving:drive.player.active,flight:!!cams.flight,active:ids.filter(id=>document.getElementById(id).classList.contains('active')),visible:ids.every(id=>document.getElementById(id).getBoundingClientRect().width>0),camera:cams.camera.position.toArray(),hero:{...play.hero.p},travel:drive.player.travel,contextLost:terrain.renderer.getContext().isContextLost()}});
await page.waitForFunction(()=>window.__drone.cams.human&&document.querySelector('#info').textContent.includes('HUMAN'),{},{timeout:30000});
const initial=await check();assert.equal(initial.human,true);assert.deepEqual(initial.active,['human']);assert.equal(initial.visible,true);console.log('WALK '+JSON.stringify(initial));await page.screenshot({path:'three-modes-walk.jpg',type:'jpeg',quality:90});
await page.locator('#drone').click();await page.waitForFunction(()=>window.__drone.cams.droneView&&!window.__drone.cams.flight,{},{timeout:40000});
const drone=await check();assert.equal(drone.drone,true);assert.deepEqual(drone.active,['drone']);assert.ok(drone.camera[1]-initial.camera[1]>8);console.log('DRONE '+JSON.stringify(drone));await page.screenshot({path:'three-modes-drone.jpg',type:'jpeg',quality:92});
await page.keyboard.down('KeyW');await page.waitForTimeout(500);await page.keyboard.up('KeyW');const moved=await check();assert.ok(Math.hypot(moved.camera[0]-drone.camera[0],moved.camera[2]-drone.camera[2])>.01);
await page.locator('#human').click();await page.waitForFunction(()=>window.__drone.cams.human&&!window.__drone.cams.droneView,{},{timeout:30000});const back=await check();assert.deepEqual(back.active,['human']);assert.ok(Math.hypot(back.hero.x-initial.hero.x,back.hero.z-initial.hero.z)<.04);console.log('DRONE RETURN '+JSON.stringify(back));
await page.locator('#drive').click();await page.waitForFunction(()=>window.__drone.drive.player.active,{},{timeout:30000});const car=await check();assert.deepEqual(car.active,['drive']);assert.equal(car.human,false);console.log('DRIVE '+JSON.stringify(car));await page.screenshot({path:'three-modes-drive.jpg',type:'jpeg',quality:90});
await page.locator('#human').click();await page.waitForFunction(()=>!window.__drone.drive.player.active&&window.__drone.cams.human,{},{timeout:30000});
const end=await check();assert.deepEqual(end.active,['human']);assert.equal(end.contextLost,false);assert.deepEqual(errors,[]);console.log('THREE MODE BROWSER PASS '+JSON.stringify(end)+' errors='+errors.length);
}finally{await browser.close()}