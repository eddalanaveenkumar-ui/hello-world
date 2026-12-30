import {soundscape} from "./soundscape.js"
import * as T from 'three'
import {scene,uniforms} from './terrain.js'
import {player} from './drive.js'
import {climate} from './photo.js'

let mode=0,sound
const weather=document.querySelector('#weather'), speaker=document.querySelector('#sound')
weather.onclick=()=>{
  mode=(mode+1)%3
  weather.textContent=['Clear','Mist','Rain'][mode]
  weather.classList.toggle('active',mode!==0)
}
speaker.onclick=async()=>{
  if(!sound){
    // Gesture-only ambience. No streamed audio or autoplay.
    const ctx=new AudioContext(), buf=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
    const data=buf.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    const air=ctx.createBufferSource(), wind=ctx.createBiquadFilter(), gain=ctx.createGain()
    air.buffer=buf; air.loop=true; wind.type='lowpass'
    gain.gain.value=0
    air.connect(wind).connect(gain).connect(ctx.destination)
    air.start()
    const motor=ctx.createOscillator(), volume=ctx.createGain()
    motor.type='triangle';volume.gain.value=0
    motor.connect(volume).connect(ctx.destination)
    motor.start()
    sound={ctx,wind,gain,motor,volume,on:false,world:soundscape(ctx,buf)}
  }
  sound.on=!sound.on
  if(sound.on)await sound.ctx.resume()
  else await sound.ctx.suspend()
  speaker.setAttribute('aria-pressed',String(sound.on))
  speaker.classList.toggle('active',sound.on)
}
addEventListener('keydown',e=>{
  if(e.repeat || e.target.tagName==='INPUT' || e.ctrlKey || e.metaKey || e.altKey)return
  if(e.code==='KeyR')weather.click()
  if(e.code==='KeyM')speaker.click()
})
// A single draw for each effect. Paired vertices share a launch seed.
function streaks(n,hot){
  const g=new T.BufferGeometry(), pts=[]
  let seed=46
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  for(let i=0;i<n;i++){
    const x=rand(),y=rand(),z=rand()
    pts.push(x,y,z,x,y,z)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  const mat=new T.ShaderMaterial({
    uniforms:{age:{value:0},rain:climate.rain,time:uniforms.time,dark:uniforms.dark},
    transparent:true,depthWrite:false,blending:hot?T.AdditiveBlending:T.NormalBlending,
    vertexShader:`uniform float age,time,rain,dark; varying float alpha;
    void main(){
      float end=mod(float(gl_VertexID),2.);
      vec3 p=position;
      ${hot?`
      float t=max(0.,age-end*.036);
      p=(p-vec3(.5,0.,.5))*vec3(.48,.59,.48)*t;
      p.y-=.94*t*t;
      alpha=(1.-smoothstep(.01,.52,age))*step(-.016,p.y)*(1.-end*.9);
      `:`
      vec3 box=vec3(4.,2.7,4.);
      vec3 offset=vec3(.28,-1.37,0.);
      p=mod(position*box-cameraPosition+offset*time,box)-box*.5+offset*end*.058;
      alpha=rain*(.16+.24*position.x)*(1.-end*.9)*smoothstep(.16,.5,length(p))*(1.-dark*.43);
      `}
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`varying float alpha;void main(){
      gl_FragColor=vec4(${hot?'4.,1.12,.12':'.56,.67,.75'},alpha);
    }`
  })
  const lines=new T.LineSegments(g,mat)
  lines.frustumCulled=false;lines.visible=false;scene.add(lines)
  return lines
}
const rain=streaks(3500,false), sparks=streaks(84,true)
let age=1
export function updateWeather(camera,dt){
  if(dt){
    climate.rain.value=T.MathUtils.damp(climate.rain.value,+(mode===2),3,dt)
    climate.mist.value=T.MathUtils.damp(climate.mist.value,+(mode===1),3,dt)
  }
  rain.visible=climate.rain.value>.01
  if(rain.visible)rain.position.copy(camera.position)
  age+=dt
  if(player.impact){
    sparks.position.copy(player.impact)
    player.impact=null; age=0
  }
  sparks.visible=age<.52
  sparks.material.uniforms.age.value=age
  if(sound?.on){
    sound.world(camera,player.active)
    const {ctx,wind,gain,motor,volume}=sound, now=ctx.currentTime
    const v=player.active?Math.abs(player.v):0, r=climate.rain.value
    wind.frequency.setTargetAtTime(380+3800*r+220*v,now,.13)
    gain.gain.setTargetAtTime(.055+.072*r,now,.2)
    motor.frequency.setTargetAtTime(38+53*v,now,.06)
    volume.gain.setTargetAtTime(player.active?.026+.01*v:0,now,.1)
  }
}
