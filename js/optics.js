import * as T from "three";
import { renderer, scene, uniforms, wAt, sun } from "./terrain.js";
const target = new T.WebGLRenderTarget(2, 2, {
  type: T.HalfFloatType,
  depthTexture: new T.DepthTexture(2, 2, T.UnsignedIntType),
});
const mirror = new T.WebGLRenderTarget(384, 216);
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
  eye: { value: new T.Vector3() },
  nearD: { value: 0 },
  dark: uniforms.dark,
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
  uniform vec3 eye;
  uniform vec2 pixel;
  uniform float nearD,dark;
  varying vec2 p;
  void main(){
    float z=texture2D(depth,p).r;
    vec4 point=world*vec4(2.*p-1.,2.*z-1.,1.);
    vec3 pos=point.xyz/max(.000001,point.w);
    vec4 old=prev*vec4(pos,1.);
    vec2 velocity=(p-.5-.5*old.xy/max(old.w,.01));
    float amount=length(velocity);
    velocity*=.22*(1.-smoothstep(.025,.075,amount));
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
      glow+=max(light-vec3(.87),0.)/(1.+radius*.17);
      dir=mat2(-.737,.676,-.676,-.737)*dir;
    }
    vec3 n=texture2D(image,p+vec2(0.,pixel.y)).rgb,s=texture2D(image,p-vec2(0.,pixel.y)).rgb;
    vec3 e=texture2D(image,p+vec2(pixel.x,0.)).rgb,w=texture2D(image,p-vec2(pixel.x,0.)).rgb;
    float edge=smoothstep(.15,.57,length(n-s)+length(e-w));
    rgb=mix(rgb,(n+s+e+w)*.25,edge*.27);
    rgb*=1.-.066*ao;
    rgb+=glow*(.024+.073*dark);
    // Integrate exponential ground haze along the eye ray with directional scattering.
    vec3 ray=pos-eye;
    float haze=0.;
    for(int i=0;i<5;i++){
      float h=eye.y+ray.y*(.1+.2*float(i));
      haze+=exp(-max(0.,h)*.115);
    }
    float light=pow(max(0.,dot(normalize(ray),normalize(vec3(-225.,165.,-150.)))),6.);
    float f=1.-exp(-min(length(ray),125.)*haze*.00032);
    rgb=mix(rgb,mix(vec3(.61,.71,.81)+vec3(.55,.37,.18)*light,vec3(.044,.065,.114),dark),f);
    rgb*=1.04-.24*dot(p-.5,p-.5);
    gl_FragColor=vec4(rgb,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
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
export function renderCity(camera) {
  camera.updateMatrixWorld();
  const p = camera.position;
  const street = p.y < 9;
  if ((street && p.distanceToSquared(lastFocus) > 36) || (!street && lastFocus.y < 9)) {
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
  if (!hdr || p.y > 85) {
    renderer.render(scene, camera);
    first = true;
    return;
  }
  renderer.getDrawingBufferSize(size);
  if (target.width !== size.x || target.height !== size.y) {
    target.setSize(size.x, size.y);
    values.pixel.value.set(1 / size.x, 1 / size.y);
  }
  const coast = wAt(p.x, p.z) < 13,
    water = scene.getObjectByName("Tidal water");
  if (coast && water && uniforms.time.value - lastWater > 0.22) {
    reflected.copy(camera);
    reflected.position.y = -p.y;
    camera.getWorldDirection(aim);
    aim.y *= -1;
    reflected.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    reflected.up.y *= -1;
    reflected.lookAt(aim.add(reflected.position));
    reflected.updateMatrixWorld();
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
  renderer.setRenderTarget(null);
  vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  values.world.value.copy(vp).invert();
  values.eye.value.copy(p);
  values.nearD.value = camera.near;
  if (first) values.prev.value.copy(vp);
  renderer.render(quad, screen);
  values.prev.value.copy(vp);
  first = false;
}
