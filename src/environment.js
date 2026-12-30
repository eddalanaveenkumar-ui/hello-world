// Shared by the sky, shadows, surface shader, post-processing and launch.
import {Vector3} from 'three'
export const light={value:new Vector3(-225,109,-150)}
export function settings(U,setScale){
  const root=document.querySelector('#tuning')
  const options=document.createElement('select')
  options.setAttribute('aria-label','Graphics preset')
  for(const name of ['Low','Medium','High','Ultra'])options.add(new Option(name))
  options.value='High'
  options.onchange=()=>setScale([.68,.84,1,1.15][options.selectedIndex])
  root.append('Graphics ',options)
  const waves=U.uW.value.map(v=>v.clone())
  let speed=1,wind=0,amp=1
  function configure(){
    waves.forEach((w,i)=>{
      const a=Math.atan2(w.y,w.x)+wind
      U.uW.value[i].set(Math.cos(a),Math.sin(a),w.z*amp*Math.sqrt(speed),w.w)
    })
  }
  function slider(name,min,max,step,value,apply){
    const row=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output')
    Object.assign(input,{type:'range',min,max,step,value})
    out.value=value
    input.oninput=()=>{out.value=input.value;apply(input.valueAsNumber)}
    row.append(name,input,out)
    root.append(row)
  }
  slider('Wave height',0,1.6,.05,1,v=>{amp=v;configure()})
  slider('Wind speed',0,2,.1,1,v=>{speed=v;U.breeze.value=v;configure()})
  slider('Wind angle °',-180,180,5,0,v=>{wind=v*Math.PI/180;configure()})
  slider('Turbidity',.2,3,.1,1,v=>U.turbidity.value=v)
  slider('Foam',0,2,.1,1,v=>U.froth.value=v)
  slider('Spray / mist',0,1.5,.1,1,v=>U.uSpray.value=v)
  slider('Sun height °',3,72,1,18,v=>{
    // Preserve the azimuth when the control moves repeatedly.
    light.value.set(-225,Math.hypot(225,150)*Math.tan(v*Math.PI/180),-150).setLength(284)
  })
}
