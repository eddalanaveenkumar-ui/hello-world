import {site} from './valley.js'
import {hero} from './locomotion.js'
import {sandy,wAt,uniforms,MW,MH} from './terrain.js'

// The listener is the camera. Share the existing user-activated audio context.
// Offset the looping sources to avoid cancellation between wind and water.
export function soundscape(ctx,buffer){
  function noise(hz,offset){
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
    const level=ctx.createGain(),stereo=ctx.createStereoPanner()
    src.buffer=buffer;src.loop=true
    filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=.56
    level.gain.value=0
    src.connect(filter).connect(level).connect(stereo).connect(ctx.destination)
    src.start(0,offset)
    return {level,stereo,filter}
  }
  const cascade=noise(870,.47),spray=noise(3450,.75),shore=noise(430,1.98),step=noise(300,2.54)
  let previous=-1
  return (camera,active)=>{
    const p=camera.position,dx=site.x-p.x,dz=site.z-p.z,now=ctx.currentTime
    const d=Math.max(.1,Math.hypot(dx,dz,p.y-.6))
    const right=camera.matrixWorld.elements
    const pan=Math.min(1,Math.max(-1,(dx*right[0]+dz*right[2])/d))
    const wash=Math.max(0,1-d/19)**2
    cascade.stereo.pan.setTargetAtTime(pan,now,.075)
    spray.stereo.pan.setTargetAtTime(pan,now,.075)
    cascade.level.gain.setTargetAtTime(.31*wash,now,.16)
    spray.level.gain.setTargetAtTime(.066*wash*uniforms.uSpray.value,now,.16)
    const {width,height,data}=uniforms.field.value.image
    const i=(Math.round((p.z/MH+.5)*(height-1))*width+Math.round((p.x/MW+.5)*(width-1)))*4
    const current=Math.min(1,Math.hypot((data[i+2]??128)-128,(data[i+3]??128)-128)/127)
    const sea=Math.max(0,1-Math.hypot(Math.max(0,wAt(p.x,p.z)),p.y)/4)
    shore.filter.frequency.setTargetAtTime(390+900*current,now,.2)
    shore.level.gain.setTargetAtTime(sea*(.082+.036*Math.sin(now*1.68)),now,.16)
    const foot=Math.floor(hero.phase/Math.PI)
    if(foot!==previous&&hero.grounded&&hero.v>.02&&!active&&Math.hypot(p.x-hero.p.x,p.z-hero.p.z)<1.3){
      const soft=sandy(p.x,p.z)
      step.filter.frequency.value=soft?1300:290
      const gain=step.level.gain
      gain.cancelScheduledValues(now)
      gain.setValueAtTime(.001,now)
      gain.linearRampToValueAtTime(soft?.06:.19,now+.007)
      gain.exponentialRampToValueAtTime(.00001,now+(soft?.21:.105))
    }
    previous=foot
  }
}
