import { grade, look, syncLook } from './grade.js'
import {updateWeather} from "./weather.js";
import {climate,skySample} from './photo.js';
import * as T from "three";
import { scene, renderer, sun, uniforms, lights } from "./terrain.js";
import { mats } from "./materials.js";
import { lamps } from "./world/details.js";
import { LAMP_KEYS, LAMP_HEIGHT, LAMP_POOL, LAMP_WARM } from "./world/streetlights.js";
const hemi = scene.children.find((m) => m.isHemisphereLight);
// Sky: an HDRI cloud deck (sun aligned with the key light) plus an analytic
// halo, sun disc and horizon ramp. Tints are applied in HDR so the tone mapper
// keeps the cloud shapes instead of flattening them into a grey sheet.
const sky = new T.Mesh(
  new T.SphereGeometry(1650, 48, 32),
  new T.ShaderMaterial({
    uniforms:{...uniforms,...climate,sky:look.sky},
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 dir; void main(){dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: skySample+`varying vec3 dir;uniform vec3 uSun;uniform float dark, rain, mist, time, sky;
 float hash(vec2 p){return fract(sin(dot(p,vec2(21.17,174.31)))*7543.82);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){
  vec3 d=normalize(dir),sunDir=normalize(uSun);
  float t=max(d.y,0.),mu=max(0.,dot(d,sunDir));
  vec2 uv=d.xz/(t+.08)*2.;
  float n=.54*noise(uv)+.27*noise(uv*2.2)+.13*noise(uv*5.)+.06*noise(uv*13.);
  // ---- day -----------------------------------------------------------------
  // Slight refraction near the horizon keeps the cloud deck from shearing.
  vec3 pano=evening(normalize(d+vec3(.012*sin(time*.06)*t,-.18*t/(t+.09),0.)));
  vec3 day=pano*sky;
  // Warm horizon, cool zenith. Luminance-preserving so cloud tops stay white.
  day*=mix(vec3(1.16,1.02,.87),vec3(.66,.82,1.14),smoothstep(0.,.58,t));
  // Two drifting cloud layers add shape that a single HDRI wash cannot carry
  // near the sun, where the panorama is mostly bright haze.
  float c1=noise(uv*1.45+vec2(time*.011,.0));
  float c2=noise(uv*3.9+vec2(-time*.017,time*.006));
  float clouds=smoothstep(.40,.74,c1*.70+c2*.30)*smoothstep(.015,.20,t)*(1.-smoothstep(.66,1.,t));
  day=mix(day,day*.92+vec3(.115,.118,.125),clouds*.62);
  // Soft shoulder: the cloud deck keeps its shape instead of clipping flat.
  day=day/(1.+max(day-.85,0.)*.75);
  // Forward scattering: a broad halo, the disc, and a tight limb.
  day+=vec3(1.,.72,.45)*(.26*pow(mu,5.)+.55*pow(mu,48.));
  day+=vec3(1.,.90,.75)*(1.6*pow(mu,1400.)+5.*pow(mu,26000.));
  day=mix(day,vec3(.52,.57,.62)*(1.-.2*t),max(.62*mist,.38*rain));
  // ---- night ---------------------------------------------------------------
  vec3 night=mix(vec3(.020,.030,.062),vec3(.006,.011,.030),pow(t,.38));
  night+=vec3(.058,.034,.020)*pow(1.-t,4.2);                      // city glow at the horizon
  float star=smoothstep(.9972,.9994,hash(floor(d.xz*640.)));
  night+=star*t*(.35+.65*hash(floor(d.xz*640.)+7.))*(1.-rain);   // stars
  night+=vec3(.42,.56,.86)*(.30*pow(mu,300.)+1.2*pow(mu,2200.)); // moon halo on the sun axis
  // Dusk keeps a warm horizon through the middle of the transition.
  vec3 dusk=mix(night,day,clamp(1.45-dark*1.6,0.,1.));
  dusk+=vec3(.44,.20,.06)*pow(1.-t,4.)*smoothstep(.18,.9,dark)*(1.-dark*.6);
  vec3 col=mix(dusk,night,smoothstep(.3,1.,dark));
 gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`,
  }),
);
sky.renderOrder = -5; sky.layers.enable(5);
let target = 0;
const toggle = document.querySelector("#night");
toggle.onclick = () => {
  target = 1 - target;
  toggle.textContent = target ? "☀ Day" : "☾ Night";
  toggle.classList.toggle("active", !!target);
};
addEventListener("keydown", (e) => {
  if (e.target.tagName !== "INPUT" && !e.repeat && e.code === "KeyN") toggle.click();
});
const day = new T.Color(0xb9c6cc),
  night = new T.Color(0x0d1830),
  moon = new T.Color(0x7e93c6);
export const nightTarget = () => target;
export function setupLighting() {
  const generator = new T.PMREMGenerator(renderer);
  const dome = new T.Scene();
  dome.add(sky);
  scene.environment = generator.fromScene(dome, 0, 1, 2100).texture;
  generator.dispose();
  scene.add(sky);
  sun.position.set(-225, 109, -150);
  const positions = [],
    types = [];
  for (const [x, y, z, k] of lights) {
    // Head height and tint come from the fitting itself: cabinet-white gardens,
    // amber gas heritage lanterns.
    const key = LAMP_KEYS[k - 1];
    lamps.push([x, y + (LAMP_HEIGHT[key] || 0.3) - 0.03, z, LAMP_WARM[key] ? 0 : -1]);
  }
  for (const [x, y, z, k] of lamps) {
    positions.push(x, y, z);
    types.push(k);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  g.setAttribute("kind", new T.Float32BufferAttribute(types, 1));
  const glow = new T.Points(
    g,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `attribute float kind;varying float k;varying float f;void main(){vec4 p=modelViewMatrix*vec4(position,1.);k=kind;f=smoothstep(-260.,-3.,p.z);gl_Position=projectionMatrix*p;gl_PointSize=clamp(340./-p.z,3.5,70.);}`,
      fragmentShader: `uniform float time,dark;varying float k;varying float f;void main(){
 float r=length(gl_PointCoord-.5)*2.;float l=pow(max(0.,1.-r),2.4)+.8*exp(-r*r*96.);
 vec3 c=k>.5?vec3(.78,.045,.028)*smoothstep(-.2,.4,sin(time*4.)):k<-.5?vec3(.72,.82,1.)*dark:vec3(1.,.66,.30)*dark;
 gl_FragColor=vec4(c,l*f);}`,
    }),
  );
  scene.add(glow);
  // Pools on the pavement. Additive discs read as wet, warm light at night.
  const floor = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p;uniform float dark;void main(){
       float r=length(p)*2.;
       float l=pow(max(0.,1.-r),2.0)*.82+.16*pow(max(0.,1.-r*2.6),3.);
       gl_FragColor=vec4(1.,.60,.24,l*dark);}`,
    }),
    lights.length,
  );
  const obj = new T.Object3D();
  lights.forEach(([x, y, z, k], i) => {
    obj.position.set(x, y + 0.058, z);
    obj.scale.setScalar((LAMP_POOL[LAMP_KEYS[k - 1]] || 1.4) * 1.95);
    obj.updateMatrix();
    floor.setMatrixAt(i, obj.matrix);
  });
  scene.add(floor);
}
export function lighting(camera, dt) {
  updateWeather(camera,dt);
  syncLook();
  sky.position.copy(camera.position);
  const d = (uniforms.dark.value = T.MathUtils.damp(uniforms.dark.value, target, 5, dt));
  const storm=Math.max(climate.mist.value*.52,climate.rain.value);
  // Key/fill ratio drives the whole look: a strong warm sun with a thin, cool
  // sky fill gives shadows shape instead of the flat grey wash of ambient light.
  sun.intensity = (grade.sun*(1-d)+1.05*d)*(1-storm*.83);
  hemi.intensity = grade.fill*(1-d)+.52*d + .18*storm;
  sun.color.set(0xffe6c2).lerp(moon, d);
  renderer.toneMappingExposure = grade.exposure*(1-d)*(1-.24*T.MathUtils.smoothstep(camera.position.y,4,24)+.30*T.MathUtils.smoothstep(camera.position.y,45,165))
    *(1-.11*climate.mist.value-.06*climate.rain.value)+grade.night*d;
  // Aerial perspective: thin at the pavement, thicker over the skyline, and
  // always thinner from altitude so the map stays legible from above.
  scene.fog.density = uniforms.fog.value = (grade.haze + storm*.026) / (1 + Math.pow(Math.max(0,camera.position.y) / 128, 1.8));
  scene.fog.color.copy(day).lerp(night, d);
  uniforms.haze.value.copy(scene.fog.color);
  for (const m of Object.values(mats)) if (m.isMeshStandardMaterial) m.envMapIntensity = 0.34 - 0.30 * d;
  mats.glass.emissiveIntensity = 0.19 + 3.1 * d;
  mats.trim.emissiveIntensity = 0.45 + 7 * d;
  mats.led.color.setScalar(1 + d * 1.15);
}
