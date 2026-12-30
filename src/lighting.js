import {grade} from './grade.js'
import {updateWeather} from "./weather.js";
import {climate,skySample} from './photo.js';
import * as T from "three";
import { scene, renderer, sun, uniforms, lights } from "./terrain.js";
import { mats } from "./materials.js";
import { lamps } from "./world/details.js";
import { LAMP_KEYS, LAMP_HEIGHT, LAMP_POOL, LAMP_WARM } from "./world/streetlights.js";
const hemi = scene.children.find((m) => m.isHemisphereLight);
const sky = new T.Mesh(
  new T.SphereGeometry(1650, 48, 32),
  new T.ShaderMaterial({
    uniforms:{...uniforms,...climate},
    side: T.BackSide,
    depthWrite: false,
    vertexShader: `varying vec3 dir; void main(){dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: skySample+`varying vec3 dir;uniform vec3 uSun;uniform float dark, rain, mist, time;
 float hash(vec2 p){return fract(sin(dot(p,vec2(21.17,174.31)))*7543.82);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){
 vec3 d=normalize(dir);float t=max(d.y,0.);vec2 uv=d.xz/(t+.08)*2.;
 float n=.54*noise(uv)+.27*noise(uv*2.2)+.13*noise(uv*5.)+.06*noise(uv*13.);
 float sun=max(0.,dot(d,normalize(uSun)));
 vec3 day=mix(vec3(.83,.87,.89),vec3(.095,.326,.59),pow(t,.52));
 day=mix(day,vec3(1.,.955,.865),smoothstep(.47,.78,n)*smoothstep(.01,.23,t)*.88);
 day+=vec3(1.,.74,.48)*(.4*pow(sun,10.)+2.*pow(sun,320.)+5.*pow(sun,3600.));
 vec3 photo=evening(normalize(d+vec3(.012*sin(time*.06)*t,-.22*t/(t+.09),0.)));
 day=mix(day,photo*.7,.83)+vec3(2.,1.5,.82)*pow(sun,2100.);
 day=mix(day,vec3(.25,.299,.34)*(1.-.5*t+.28*n),max(.85*rain,.5*mist));
 vec3 night=mix(vec3(.075,.048,.051),vec3(.002,.004,.017),pow(t,.38));
 night+=.55*step(.998,hash(floor(d.xz*550.)))*t+vec3(.65,.8,1.)*(pow(sun,6000.)+.09*pow(sun,80.));
 gl_FragColor=vec4(mix(day,night,dark),1.);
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
const day = new T.Color(0xb6cedc),
  night = new T.Color(0x172744);
export function setupLighting() {
  const generator = new T.PMREMGenerator(renderer);
  const dome = new T.Scene();
  dome.add(sky);
  scene.environment = generator.fromScene(dome, 0, 1, 2100).texture;
  generator.dispose();
  scene.add(sky);
  sun.position.set(-225, 86, -150);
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
      vertexShader: `attribute float kind;varying float k;varying float f;void main(){vec4 p=modelViewMatrix*vec4(position,1.);k=kind;f=smoothstep(-200.,-4.,p.z);gl_Position=projectionMatrix*p;gl_PointSize=clamp(360./-p.z,4.,84.);}`,
      fragmentShader: `uniform float time,dark;varying float k;varying float f;void main(){
 float r=length(gl_PointCoord-.5)*2.;float l=pow(max(0.,1.-r),3.)+.7*exp(-r*r*115.);
 vec3 c=k>.5?vec3(1.,.035,.02)*smoothstep(-.2,.4,sin(time*4.)):k<-.5?vec3(.78,.85,1.)*dark:vec3(.99,.69,.34)*dark;
 gl_FragColor=vec4(c,l*f);}`,
    }),
  );
  scene.add(glow);
  const floor = new T.InstancedMesh(
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p;uniform float dark;void main(){gl_FragColor=vec4(1.,.59,.22,pow(max(0.,1.-2.*length(p)),2.)*.46*dark);}`,
    }),
    lights.length,
  );
  const obj = new T.Object3D();
  lights.forEach(([x, y, z, k], i) => {
    obj.position.set(x, y + 0.058, z);
    obj.scale.setScalar(LAMP_POOL[LAMP_KEYS[k - 1]] || 1.4);
    obj.updateMatrix();
    floor.setMatrixAt(i, obj.matrix);
  });
  scene.add(floor);
}
export function lighting(camera, dt) {
  updateWeather(camera,dt);
  sky.position.copy(camera.position);
  const d = (uniforms.dark.value = T.MathUtils.damp(uniforms.dark.value, target, 5, dt));
  const storm=Math.max(climate.mist.value*.52,climate.rain.value);
  sun.intensity = (grade.sun*(1-d)+.15*d)*(1-storm*.83);
  hemi.intensity = grade.fill*(1-d)+.19*d + .2*storm;
  sun.color.set(0xffe5bf).lerp(night, d);
  renderer.toneMappingExposure = grade.exposure*(1-d)*(1-.36*T.MathUtils.smoothstep(camera.position.y,4,24)+.42*T.MathUtils.smoothstep(camera.position.y,45,165))
    *(1-.11*climate.mist.value-.06*climate.rain.value)+grade.night*d;
  // At map scale keep the entire coastline legible from above the haze layer.
  scene.fog.density = uniforms.fog.value = (grade.haze + storm*.026) / (1 + Math.pow(Math.max(0,camera.position.y) / 128, 1.8));
  scene.fog.color.copy(day).lerp(night, d);
  uniforms.haze.value.copy(scene.fog.color);
  for (const m of Object.values(mats)) if (m.isMeshStandardMaterial) m.envMapIntensity = 0.29 - 0.26 * d;
  mats.glass.emissiveIntensity = 0.17 + 2.2 * d;
  mats.trim.emissiveIntensity = 0.43 + 6 * d;
  mats.led.color.setScalar(1 + d * 2);
}
