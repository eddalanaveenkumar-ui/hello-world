import {buildFalls} from "./waterfall.js"
import {wakes} from "./wakes.js"
import {groundAt,MW,MH} from "./terrain.js"
let falls,updateWater
import {grade,look} from './grade.js'
import {climate} from './photo.js';
import { refract } from "./water.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import * as T from "three";
import { renderer, scene, uniforms, wAt, sun, street } from "./terrain.js";
const target = new T.WebGLRenderTarget(2, 2, {
  type: T.HalfFloatType,
  depthTexture: new T.DepthTexture(2, 2, T.UnsignedIntType),
});
const bloom = new UnrealBloomPass(new T.Vector2(384, 216), 0.18, 0.42, 1.1);
renderer.outputColorSpace = T.SRGBColorSpace;
const mirror = new T.WebGLRenderTarget(640, 384);
const mirrorEye = new T.Vector3(1e4, 0, 0),
  mirrorRotation = new T.Quaternion();
// Put the reflected camera's near plane on the waterline so the seabed
// cannot obscure the skyline in the offscreen reflection.
function waterClip(c,y=.008) {
  const plane = new T.Plane(new T.Vector3(0, 1, 0), -y).applyMatrix4(c.matrixWorldInverse);
  const clip = new T.Vector4(...plane.normal.toArray(), plane.constant);
  const corner = new T.Vector4(Math.sign(clip.x), Math.sign(clip.y), 1, 1).applyMatrix4(
    c.projectionMatrixInverse,
  );
  clip.multiplyScalar(2 / clip.dot(corner));
  const p = c.projectionMatrix.elements;
  for (let j = 0; j < 4; j++) p[4 * j + 2] = clip.getComponent(j) - p[4 * j + 3];
  c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
}
const reflected = new T.PerspectiveCamera(),
  aim = new T.Vector3(),
  vp = new T.Matrix4();
const size = new T.Vector2(),
  screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const values = {
  image: { value: target.texture },
  depth: { value: target.depthTexture },
  pixel: { value: new T.Vector2() },
  world: { value: new T.Matrix4() },
  prev: { value: new T.Matrix4() },
  uSun:uniforms.uSun,
  eye: { value: new T.Vector3() },
  nearD: { value: 0 },
  time: uniforms.time,
  dark: uniforms.dark, mist:climate.mist, rain:climate.rain,
  ...look,
};
const quad = new T.Mesh(
  new T.PlaneGeometry(2, 2),
  new T.ShaderMaterial({
    uniforms: values,
    depthTest: false,
    depthWrite: false,
    vertexShader: "varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}",
    fragmentShader: `
  uniform sampler2D image,depth;
  uniform mat4 world,prev;
  uniform vec3 eye,uSun;
  uniform vec2 pixel;
  uniform float nearD,dark,mist,rain,shade,time,contrast,saturation,vignette,grain;
  varying vec2 p;
  void main(){
    float z=texture2D(depth,p).r;
    vec4 point=world*vec4(2.*p-1.,2.*z-1.,1.);
    vec3 pos=point.xyz/max(.000001,point.w);
    vec4 old=prev*vec4(pos,1.);
    vec2 velocity=(p-.5-.5*old.xy/max(old.w,.01));
    float amount=length(velocity);
    velocity*=min(.18,.95/max(length(velocity/pixel),.001))*(1.-smoothstep(.025,.075,amount));
    vec3 rgb=texture2D(image,p).rgb;
    if(amount>.001 && amount<.075)rgb=rgb*.52+.24*(texture2D(image,p-velocity).rgb+texture2D(image,p+velocity).rgb);
    // Bilateral depth comparisons and a soft highlight halo.
    float d=nearD/max(.00001,1.-z), ao=0.;
    vec3 glow=vec3(0.);
    vec2 dir=vec2(.924,.383);
    for(int i=0;i<8;i++){
      float radius=2.+float(i)*1.3;
      vec2 q=p+dir*pixel*radius;
      float dz=(d-nearD/max(.00001,1.-texture2D(depth,q).r))/d;
      ao+=smoothstep(.002,.026,dz)*(1.-smoothstep(.05,.21,dz));
      vec3 light=texture2D(image,q).rgb;
      glow+=max(light-vec3(1.2),0.)/(1.+radius*.17);
      dir=mat2(-.737,.676,-.676,-.737)*dir;
    }
    vec3 n=texture2D(image,p+vec2(0.,pixel.y)).rgb,s=texture2D(image,p-vec2(0.,pixel.y)).rgb;
    vec3 e=texture2D(image,p+vec2(pixel.x,0.)).rgb,w=texture2D(image,p-vec2(pixel.x,0.)).rgb;
    float edge=smoothstep(.15,.57,length(n-s)+length(e-w));
    rgb=mix(rgb,(n+s+e+w)*.25,edge*.27);
    rgb*=1.-shade*ao;
    rgb+=glow*(.009+.035*dark);
    // Integrate exponential ground haze along the eye ray with directional scattering.
    vec3 ray=pos-eye;
    float haze=0.;
    for(int i=0;i<5;i++){
      float h=eye.y+ray.y*(.1+.2*float(i));
      haze+=exp(-max(0.,h)*.115);
    }
    vec3 rayDir=normalize(ray);
    float light=pow(max(0.,dot(rayDir,normalize(uSun))),5.);
    float f=1.-exp(-min(length(ray),150.)*haze*(.00032+.006*mist+.0022*rain));
    // Aerial perspective is warm looking into the sun and cool away from it,
    // which keeps long views from turning into a flat grey sheet.
    vec3 fogDay=mix(vec3(.50,.62,.76),vec3(.82,.72,.58),light*.85+pow(max(0.,rayDir.y),2.)*.12);
    rgb=mix(rgb,mix(fogDay,vec3(.040,.058,.104),dark),f);
    // Chroma and a cool-to-warm split tone, applied while the signal is still
    // scene-referred so the highlights keep their sunlit colour.
    float lum=dot(rgb,vec3(.2126,.7152,.0722));
    rgb=mix(vec3(lum),rgb,saturation);
    float split=smoothstep(.01,.55,lum);
    rgb*=mix(vec3(.94,1.0,1.075),vec3(1.055,1.0,.935),split);
    gl_FragColor=vec4(rgb,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // Display-referred finish: an S-curve around mid grey (a linear-space curve
    // would crush the shadows), corner falloff and a whisper of grain.
    vec3 disp=clamp(gl_FragColor.rgb,0.,1.);
    vec3 curved=disp*disp*(3.-2.*disp);
    gl_FragColor.rgb=mix(disp,curved,clamp(contrast*1.05,0.,.85));
    vec2 q=p-.5;
    gl_FragColor.rgb*=1.-vignette*pow(clamp(dot(q,q)*2.0,0.,1.),1.35);
    gl_FragColor.rgb+=(fract(sin(dot(p*vec2(127.1,311.7)+time,vec2(12.9898,78.233)))*43758.5453)-.5)*grain;
  }`,
  }),
);
quad.frustumCulled = false;
const sunDir = sun.position.clone(),
  lastFocus = new T.Vector3(1e4, 0, 0);
scene.add(sun.target);
let lastWater = -1,
  first = true;
const hdr = renderer.capabilities.isWebGL2 && renderer.extensions.has("EXT_color_buffer_float");
// Render only the skyline and substantial facades. This camera never sees
// the road shader, so the planar target cannot feed back into itself.
const pavement=new T.WebGLRenderTarget(384,216);
const roadEye=new T.Vector3(1e4,0,0), roadLook=new T.Quaternion();
let lastRain=-1;
function puddles(camera,enabled) {
  const p=camera.position;
  climate.clock.value=uniforms.time.value;
  if(!enabled || climate.rain.value<.01 || p.y>8){
    climate.deckHeight.value=-500;
    return;
  }
  if(climate.deckHeight.value>-499 && uniforms.time.value-lastRain<.15 &&
    roadEye.distanceToSquared(p)<.03 && roadLook.angleTo(camera.quaternion)<.055)return;
  const y=climate.deckHeight.value=street(p.x,p.z);
  reflected.copy(camera);
  reflected.position.y=2*y-p.y;
  camera.getWorldDirection(aim);
  aim.y*=-1;
  reflected.up.set(0,1,0).applyQuaternion(camera.quaternion);
  reflected.up.y*=-1;
  reflected.lookAt(aim.add(reflected.position));
  reflected.layers.set(5);
  reflected.updateMatrixWorld();
  waterClip(reflected,y);
  const previous=renderer.getRenderTarget(), shadow=renderer.shadowMap.needsUpdate;
  try{
    renderer.shadowMap.needsUpdate=false;
    renderer.setRenderTarget(pavement);
    renderer.render(scene,reflected);
  }finally{
    renderer.setRenderTarget(previous);
    renderer.shadowMap.needsUpdate=shadow;
  }
  roadEye.copy(p); roadLook.copy(camera.quaternion);
  climate.planeVP.value.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse);
  climate.reflection.value=pavement.texture;
  lastRain=uniforms.time.value;
}
export function renderCity(camera, flying=false) {
  camera.updateMatrixWorld();
  const p = camera.position;
  const street = p.y < 9;
  if(!sunDir.equals(uniforms.uSun.value)){sunDir.copy(uniforms.uSun.value);lastFocus.set(1e4,1e4,1e4)}
  if (!flying && ((street && p.distanceToSquared(lastFocus) > 36) || (!street && lastFocus.y < 9))) {
    lastFocus.copy(p);
    const extent = street ? 22 : 285;
    sun.target.position.set(street ? p.x : 0, 0, street ? p.z : 0);
    sun.position.copy(sun.target.position).add(sunDir);
    Object.assign(sun.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = street ? 0.006 : 0.025;
    sun.shadow.bias = street ? -0.000035 : -0.0004;
    renderer.shadowMap.needsUpdate = true;
  }
  falls??=buildFalls(scene,uniforms)
  falls(camera)
  puddles(camera,!flying);
  const water = scene.getObjectByName("Tidal water");
  const shore = wAt(p.x, p.z);
  if(water){
    updateWater??=wakes(scene,renderer.domElement,uniforms,groundAt,MW,MH)
    updateWater(camera,shore,climate.rain.value)
  }
  if (water) refract(renderer, scene, camera, uniforms, shore);
  if (water) {
    const active = water.getObjectForDistance(Math.max(p.y, shore));
    for (const { object } of water.levels) object.visible = object === active;
  }
  if (!hdr || p.y >= 42 || (flying && p.y>4)) {
    renderer.render(scene, camera);
    first = true;
    return;
  }
  renderer.getDrawingBufferSize(size);
  if (target.width !== size.x || target.height !== size.y) {
    target.setSize(size.x, size.y);
    bloom.setSize(Math.round(size.x * 0.42), Math.round(size.y * 0.42));
    values.pixel.value.set(1 / size.x, 1 / size.y);
  }
  const coast = shore < 13;
  if (
    coast &&
    water &&
    (uniforms.time.value - lastWater > 0.16 ||
      mirrorEye.distanceToSquared(p) > 0.09 ||
      mirrorRotation.angleTo(camera.quaternion) > 0.085)
  ) {
    reflected.copy(camera);
    reflected.position.y = -p.y;
    camera.getWorldDirection(aim);
    aim.y *= -1;
    reflected.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    reflected.up.y *= -1;
    reflected.lookAt(aim.add(reflected.position));
    reflected.updateMatrixWorld();
    waterClip(reflected);
    mirrorEye.copy(p);
    mirrorRotation.copy(camera.quaternion);
    water.visible = false;
    renderer.setRenderTarget(mirror);
    renderer.render(scene, reflected);
    water.visible = true;
    uniforms.waterVP.value.multiplyMatrices(reflected.projectionMatrix, reflected.matrixWorldInverse);
    uniforms.waterImage.value = mirror.texture;
    lastWater = uniforms.time.value;
  }
  uniforms.waterMix.value = coast && lastWater >= 0 ? 1 : 0;
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  bloom.strength = 0.075 + 0.30 * uniforms.dark.value;
  bloom.threshold = 1.22 - 0.06 * uniforms.dark.value;
  if(!flying && uniforms.dark.value>.08) bloom.render(renderer, null, target);
  renderer.setRenderTarget(null);
  vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  values.world.value.copy(vp).invert();
  values.shade.value=grade.shade; values.eye.value.copy(p);
  values.nearD.value = camera.near;
  if (first) values.prev.value.copy(vp);
  renderer.render(quad, screen);
  values.prev.value.copy(vp);
  first = false;
}
