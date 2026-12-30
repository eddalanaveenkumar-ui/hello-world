// The modular build and file:// build share the same offline assets.
import * as T from 'three'
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js'
import bytes from './photos.js'
export const scans={}
const loader=new T.TextureLoader()
await Promise.all(Object.entries(bytes).map(async ([file,data])=>{
  const match=/^(.*)_(Diffuse|nor_gl|Rough)\.jpg$/.exec(file)
  if(!match)return
  const [,name,channel]=match
  const t=await loader.loadAsync('data:image/jpeg;base64,'+data)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.anisotropy=4
  if(channel==='Diffuse')t.colorSpace=T.SRGBColorSpace
  const property={Diffuse:'map',nor_gl:'normalMap',Rough:'roughnessMap'}[channel]
  ;(scans[name]??={})[property]=t
}))
const hdr=new RGBELoader().parse(Uint8Array.from(atob(bytes['kloppenheim_06_puresky_hdri.hdr']), c=>c.charCodeAt(0)).buffer)
const sky=new T.DataTexture(hdr.data,hdr.width,hdr.height,T.RGBAFormat,T.HalfFloatType)
sky.flipY=true
sky.wrapS=T.RepeatWrapping
sky.minFilter=sky.magFilter=T.LinearFilter
sky.needsUpdate=true
export const climate={
  panorama:{value:sky}, rain:{value:0}, mist:{value:0},
  reflection:{value:null}, planeVP:{value:new T.Matrix4()}, deckHeight:{value:-500},
  clock:{value:0}
}
// The brightest part of Kloppenheim sits at (627,242) in the 1024x512 panorama.
export const skySample=`
uniform sampler2D panorama;
vec3 evening(vec3 d){
  float u=atan(d.z,d.x)*.15915494+1.019;
  float v=asin(clamp(d.y,-1.,1.))*.31831+.5;
  return texture2D(panorama,vec2(u,v)).rgb;
}`
