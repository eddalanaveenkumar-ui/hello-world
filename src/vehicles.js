import {portrait,portraits} from './portrait.js'
import {coach} from "./coach.js";
import {grade} from './grade.js'
import {scans,climate,skySample} from './photo.js';
import { pedestrian,hairGeometry } from "./npcs.js";
import * as T from "three";
import { scene, uniforms } from "./terrain.js";
// Cross sections are measured along the direction of travel. Bevelled sills,
// shoulder lines and a curved roof keep the highlights continuous through turns.
function coachwork(sections) {
  // Subdivide the control rings to soften the transitions into the hood and roof.
  for (let pass = 0; pass < 2; pass++) {
    const next = [sections[0]];
    for (let i = 1; i < sections.length; i++)
      for (const weight of [0.22, 0.78])
        next.push(sections[i].map((n, j) => n * weight + (1 - weight) * sections[i - 1][j]));
    next.push(sections.at(-1));
    sections = next;
  }
  const v = [],
    tri = [];
  sections.forEach(([z, w, b, h], i) => {
    const top = h - b;
    for (const [u, t] of [
      [-0.71, 0],
      [0.71, 0],
      [0.958, 0.15],
      [1, 0.61],
      [0.93, 0.87],
      [0.76, 0.97],
      [0, 1],
      [-0.76, 0.97],
      [-0.93, 0.87],
      [-1, 0.61],
      [-0.958, 0.15],
    ]) {
      v.push(u * w * 0.5, b + top * t, z);
    }
    if (i)
      for (let k = 0; k < 11; k++) {
        const a = (i - 1) * 11 + k,
          l = (i - 1) * 11 + ((k + 1) % 11);
        tri.push(a, l, l + 11, a, l + 11, a + 11);
      }
  });
  const last = (sections.length - 1) * 11;
  for (let i = 1; i < 10; i++) tri.push(0, i + 1, i, last, last + i, last + i + 1);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
  g.setIndex(tri);
  g.computeVertexNormals();
  return g;
}
const batches = [];
function batch(mat, size, geo = new T.BoxGeometry()) {
  const m = new T.InstancedMesh(geo, mat, size);
  m.frustumCulled = false;
  m.receiveShadow = mat.isMeshStandardMaterial === true;
  m.count = 0;
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  batches.push(m);
  scene.add(m);
  return m;
}
const cloth = new T.MeshStandardMaterial({ roughness: 0.79, envMapIntensity: 0.39 }),
  paint = new T.MeshPhysicalMaterial({
    roughness: 0.21,
    metalness: 0.39,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });
const solid = batch(cloth, 9000),
  lit = batch(new T.MeshBasicMaterial({ color: new T.Color(2.6, 2.6, 2.6) }), 5000);
const limb = batch(cloth, 4400, new T.CapsuleGeometry(0.5, 1.5, 3, 7).scale(1, 0.4, 1));
const sphere = batch(cloth, 2800, new T.SphereGeometry(0.5, 10, 7));
const wheel = batch(cloth, 2600, new T.CylinderGeometry(0.5, 0.5, 1, 16).rotateZ(Math.PI / 2));
// Sculpted cross-sections for fitted clothing and the jaw, cheekbones, brow and cranium.
function contours(rows, n, fold = 0) {
  const xyz = [],
    indices = [],
    colors = [];
  for (let j = 0; j < rows.length; j++) {
    const [height, width, depth, offset, shade = 1] = rows[j];
    for (let i = 0; i < n; i++) {
      const angle = (i * Math.PI * 2) / n;
      const r = 1 + fold * (Math.sin(angle * 7 + height * 4.5) * Math.sin(j * 1.12)+.49*Math.sin(height*31+4*Math.sin(angle)));
      // Compress folds under the arm and ease them out across the chest.
      const seam=fold?Math.exp(-Math.pow(Math.sin(angle)*15,2)):0
      const drape=fold?fold*Math.sin(35*height+3*Math.cos(angle)+1.2*Math.sin(3*angle))*(.5-height):0
      xyz.push(Math.sin(angle)*width*(r+drape),height,offset+Math.cos(angle)*depth*(r+drape+.029*seam));
      if(!fold && Math.cos(angle)>.45) {
        // Shape the nasal bridge, cheekbones and recessed eye sockets.
        const u=Math.abs(Math.sin(angle)*width);
        const peak=(x,y)=>Math.exp(-x*x-y*y);
        xyz[xyz.length-1]+=.063*peak(u/.085,(height+.02)/.19)
          +.024*peak((u-.26)/.14,(height+.105)/.105)
          -.035*peak((u-.18)/.1,(height-.075)/.07);
      }
      colors.push(...Array(3).fill(shade*(1-.22*seam+1.6*drape)));
      if (j > 0) {
        const a = (j - 1) * n + i,
          b = (j - 1) * n + ((i + 1) % n);
        indices.push(a, b, b + n, a, b + n, a + n);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  if(fold){
    const uv=[];
    for(let i=0;i<xyz.length;i+=3)uv.push(xyz[i]*1.4+xyz[i+2]*.28,xyz[i+1]*1.8);
    g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  }
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
const fabric = new T.MeshStandardMaterial({ ...scans.denim_fabric, normalScale:new T.Vector2(.32,.32), roughness: 0.87, vertexColors: true, envMapIntensity: 0.37 });
fabric.onBeforeCompile = (s) => {
  s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>",`
  diffuseColor.rgb*=clamp(texture2D(map,vMapUv).g*6.1,.44,1.8);`).replace(
    "#include <opaque_fragment>",
    `outgoingLight+=.13*diffuseColor.rgb+.018*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);\n#include <opaque_fragment>`,
  );
};
// Skin has a softer shadow terminator and a narrower specular lobe than fabric.
const complexion = new T.MeshStandardMaterial({roughness:.53,vertexColors:true,envMapIntensity:.45});
complexion.onBeforeCompile = shader => {
  shader.vertexShader="varying vec3 facePos;\n"+shader.vertexShader.replace("#include <begin_vertex>",
    `#include <begin_vertex>
    facePos=position;`);
  shader.fragmentShader = "varying vec3 facePos;\n"+shader.fragmentShader.replace("#include <opaque_fragment>", `
    vec2 cheek=vec2(abs(facePos.x)-.26,facePos.y+.10);
    float blush=exp(-45.*dot(cheek,cheek))*smoothstep(.1,.35,facePos.z);
    outgoingLight*=mix(vec3(1.),vec3(1.11,.89,.83),blush);
    // Soft upper eyelid, cheek and nasolabial shading in local space.
    vec2 socket=vec2((abs(facePos.x)-.19)*7.,(facePos.y-.087)*13.);
    float mouth=length(vec2(facePos.x*5.,(facePos.y+.217)*20.));
    outgoingLight*=1.-(.36*exp(-dot(socket,socket))+.19*exp(-mouth*mouth))*smoothstep(.18,.36,facePos.z);
    float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    outgoingLight+=diffuseColor.rgb*vec3(.16,.085,.065)*(.55+rim*rim);
    #include <opaque_fragment>`);
};
const face = batch(
  complexion,
  140,
  contours(
    [
      [-0.49, 0.04, 0.06, 0.19, 0.63],
      [-0.465, 0.174, 0.21, 0.155, 0.84],
      [-0.37, 0.314, 0.304, 0.098, 0.94],
      [-0.278, 0.365, 0.38, 0.061, .92],
      [-0.23, 0.39, 0.384, 0.04, .93],
      [-0.192, 0.414, 0.407, 0.043, 1],
      [-0.141, 0.431, 0.427, 0.018, .95],
      [-0.095, 0.454, 0.451, 0.006, 1.03],
      [0.002, 0.47, 0.46, 0],
      [0.076, 0.471, 0.426, -0.008, 0.76],
      [0.127, 0.475, 0.455, 0.008, 0.92],
      [0.24, 0.456, 0.448, -0.006, 1],
      [0.356, 0.369, 0.384, -0.018],
      [0.44, 0.25, 0.255, -0.037],
      [0.5, 0.01, 0.015, 0],
    ],
    40,
  ),
);
const shirt = batch(
  fabric,
  150,
  contours(
    [
      [-0.51, 0.36, 0.44, 0, 0.6],
      [-0.481, 0.45, 0.505, 0],
      [-0.423, 0.435, 0.48, 0, 0.83],
      [-0.36, 0.449, 0.482, 0],
      [-0.29, 0.414, 0.48, 0],
      [-0.23, 0.42, 0.45, 0, 0.86],
      [-0.17, 0.41, 0.45, 0],
      [-0.11, 0.436, 0.467, 0],
      [-0.04, 0.458, 0.482, 0],
      [0.04, 0.478, 0.5, 0],
      [0.18, 0.51, 0.522, 0.016],
      [0.305, 0.542, 0.481, 0],
      [0.39, 0.49, 0.419, -0.016],
      [0.447, 0.32, 0.351, 0],
      [0.49, 0.184, 0.25, 0, 0.74],
    ],
    30,
    0.036,
  ),
);
const tire = batch(
  new T.MeshStandardMaterial({ roughness: 0.82, color: 0x22232a }),
  580,
  new T.TorusGeometry(0.411, 0.089, 10, 40).rotateY(Math.PI / 2),
);
const rim = batch(
  new T.MeshStandardMaterial({ metalness: 0.52, roughness: 0.18 }),
  580,
  new T.TorusGeometry(0.337, 0.022, 8, 40).rotateY(Math.PI / 2),
);
const saloon = batch(
  paint,
  1000,
  coachwork([
    [-0.5, 0.79, 0.12, 0.45],
    [-0.47, 0.97, 0.09, 0.51],
    [-0.32, 1, 0.08, 0.54],
    [0.21, 1, 0.08, 0.536],
    [0.414, 0.995, 0.1, 0.488],
    [0.48,.929,.12,.437],
    [0.5, 0.795, 0.14, 0.36],
  ]),
);
const coupe = batch(
  paint,
  1000,
  coachwork([
    [-0.5, 0.81, 0.12, 0.47],
    [-0.46, 0.96, 0.09, 0.55],
    [-0.32, 1, 0.09, 0.58],
    [0.16, 1, 0.08, 0.45],
    [0.45, 0.96, 0.09, 0.38],
    [0.5, 0.76, 0.16, 0.29],
  ]),
);
const van = batch(
  paint,
  600,
  coachwork([
    [-0.5, 0.93, 0.1, 0.54],
    [-0.46, 0.99, 0.08, 0.57],
    [0.37, 1, 0.08, 0.55],
    [0.5, 0.9, 0.13, 0.43],
  ]),
);
const glazing = new T.MeshPhysicalMaterial({
  roughness: 0.095,
  metalness: 0.47,
  clearcoat: 1,
  clearcoatRoughness: 0.08,
  envMapIntensity: 0.55,
});
const truckCab = batch(
  glazing,
  260,
  coachwork([
    [-0.054, 0.88, 0.48, 0.94],
    [0.055, 0.89, 0.51, 0.98],
    [0.151, 0.85, 0.5, 0.949],
    [0.28, 0.857, 0.48, 0.53],
  ]),
);
const pickup = batch(
  paint,
  260,
  coachwork([
    [-0.5, 0.947, 0.08, 0.536],
    [-0.46, 1, 0.08, 0.56],
    [0.26, 1, 0.09, 0.56],
    [0.46, 0.986, 0.09, 0.535],
    [0.5, 0.871, 0.12, 0.418],
  ]),
);
const exotic = batch(
  paint,
  260,
  coachwork([
    [-0.5, 0.91, 0.12, 0.63],
    [-0.345, 1, 0.103, 0.69],
    [-0.071, 0.902, 0.084, 0.55],
    [0.305, 1, 0.08, 0.494],
    [0.473, 0.912, 0.075, 0.328],
    [0.5, 0.74, 0.068, 0.19],
  ]),
);
const suv = batch(
  paint,
  260,
  coachwork([
    [-0.5, 0.929, 0.095, 0.5],
    [-0.44, 1, 0.091, 0.56],
    [0.305, 1, 0.099, 0.538],
    [0.49, 0.958, 0.11, 0.48],
    [0.5, 0.911, 0.14, 0.428],
  ]),
);
const wagon = batch(
  glazing,
  260,
  coachwork([
    [-0.477, 0.92, 0.473, 0.62],
    [-0.413, 0.837, 0.49, 0.95],
    [-0.308, 0.835, 0.5, 1],
    [0.081, 0.84, 0.48, 0.975],
    [0.27, 0.879, 0.46, 0.574],
  ]),
);
const arch = batch(
  new T.MeshStandardMaterial({ roughness: 0.55 }),
  1300,
  new T.TorusGeometry(0.49, 0.039, 6, 24, Math.PI).rotateY(Math.PI / 2),
);
// Sky and horizon reflections with stronger falloff on glass at grazing angles.
for (const mat of [glazing, paint]) {
  mat.customProgramCacheKey=()=>mat===glazing?"autoGlass":"autoPaint";
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.dark = uniforms.dark; shader.uniforms.panorama=climate.panorama;
    shader.fragmentShader =
      skySample+"uniform float dark;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 viewDir=normalize(vViewPosition);
      vec3 refl=inverseTransformDirection(reflect(-viewDir, normal),viewMatrix);
      float edge=pow(1.-clamp(dot(normal,viewDir),0.,1.),4.);
      vec3 env=mix(vec3(.049,.072,.079),mix(vec3(.72,.84,.94),vec3(.145,.36,.61),max(0.,refl.y)),smoothstep(-.08,.15,refl.y));
      // Horizon occlusion and window highlights on close paint and glazing.
      if(length(vViewPosition)<5.){
        float block=atan(refl.z,refl.x)*6.;
        float height=.08+.25*fract(sin(floor(block)*57.21)*224.55);
        float skyline=smoothstep(.0,.055,refl.y)*(1.-smoothstep(height-.04,height+.04,refl.y));
        float windows=smoothstep(.28,.54,fract(block*5.))*smoothstep(.3,.56,fract(refl.y*26.));
        env=mix(env,vec3(.11,.15,.19)+windows*.09,skyline*(1.-smoothstep(2.,5.,length(vViewPosition))));
      }
      env=mix(env,min(evening(refl),vec3(2.)),smoothstep(.03,.17,refl.y)*.78);
      float belt=exp(-abs(refl.y-.09)*32.);
      env+=vec3(.36,.34,.3)*belt;
      outgoingLight+=env*(${mat === glazing ? "0.22" : "0.046"}+edge*.38)*(1.-.87*dark);
      #include <opaque_fragment>`,
      );
  };
}
const closeCars=["saloon","suv","pickup","van"].map(kind=>coach(batch,paint,glazing,kind));
const roof = batch(
  paint,
  1000,
  coachwork([
    [-0.26, 0.53, 0.812, 0.84],
    [-0.19, 0.76, 0.885, 0.948],
    [-0.13, 0.79, 0.918, 0.995],
    [-0.01, 0.8, 0.927, 1.005],
    [0.08, 0.772, 0.908, 0.974],
    [0.13, 0.66, 0.81, 0.871],
  ]),
);
const windshield = batch(
  glazing,
  1000,
  coachwork([
    [-0.4, 0.8, 0.465, 0.529],
    [-0.23, 0.87, 0.49, 0.886],
    [-0.13, 0.85, 0.45, 0.98],
    [0.08, 0.84, 0.45, 0.94],
    [0.29, 0.873, 0.465, 0.504],
  ]),
);
const windows = batch(
  glazing,
  500,
  coachwork([
    [-0.49, 0.88, 0.49, 0.91],
    [-0.46, 0.94, 0.5, 0.97],
    [0.31, 0.94, 0.49, 0.97],
    [0.466, 0.93, 0.45, 0.57],
  ]),
);
const beam=batch(new T.ShaderMaterial({
  uniforms:{dark:uniforms.dark},depthWrite:false,transparent:true,blending:T.AdditiveBlending,
  vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 p;uniform float dark;void main(){
    float z=1.-p.y;
    float beam=(1.-smoothstep(0.,.09+.41*z,abs(p.x-.5)))*smoothstep(0.,.125,z)*pow(1.-z,2.);
    gl_FragColor=vec4(.85,.75,.54,beam*.37*dark);
  }`}),240,new T.PlaneGeometry().rotateX(-Math.PI/2));
const shadow = batch(
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {},
    vertexShader: `varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 p;void main(){gl_FragColor=vec4(.012,.016,.025,.62*(1.-smoothstep(.08,.5,length(p))));}`,
  }),
  1900,
  new T.PlaneGeometry().rotateX(-Math.PI / 2),
);
const obj = new T.Object3D(),
  color = new T.Color();
export function draw(m, tint, x, y, z, w, h, d, a, pitch = 0, roll = 0) {
  if (m.count >= m.instanceMatrix.count) return;
  // Avoid allocating Euler / quaternion work for axis-aligned local details.
  if (!pitch && !roll) {
    const cs = Math.cos(a),
      sn = Math.sin(a);
    obj.matrix.set(cs * w, 0, sn * d, x, 0, h, 0, y, -sn * w, 0, cs * d, z, 0, 0, 0, 1);
    m.setMatrixAt(m.count, obj.matrix);
    m.setColorAt(m.count++, color.set(tint));
    return;
  }
  obj.position.set(x, y, z);
  obj.rotation.set(pitch, a, roll, "YXZ");
  obj.scale.set(w, h, d);
  obj.updateMatrix();
  m.setMatrixAt(m.count, obj.matrix);
  m.setColorAt(m.count++, color.set(tint));
}
export function startModels() {
  paint.envMapIntensity = grade.reflection*(1-uniforms.dark.value)+.41*uniforms.dark.value;
  glazing.envMapIntensity = 0.5 - 0.31 * uniforms.dark.value;
  for (const m of batches) m.count = 0;
}
export function endModels() {
  for (const m of batches) {
    if (!m.count) continue;
    for (const attribute of [m.instanceMatrix, m.instanceColor]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, m.count * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }
}
export { lit };
export function drawAgent(agent, x, y, z, a, c, s, distance, tint, alpha, footHeight) {
  const { seed, travel } = agent;
  const close = distance < (agent.walk?5:8);
  const rise = Math.atan(agent.p.slope);
  let suspension
  function part(mesh, col, u, v, t, w, h, d, tilt = 0, roll = 0, yaw=0) {
    if(suspension && (mesh.name==="Axles" || (mesh===shadow && u!==0)))
      v+=suspension[+(u>0)+2*(t>0)]
    draw(
      mesh,
      col,
      x + c * u + s * t,
      y + v - t * agent.p.slope,
      z - s * u + c * t,
      w,
      h,
      d,
      a+yaw,
      tilt + rise,
      roll,
    );
  }
  if (!agent.walk) {
    const large = agent.bus,
      shuttle = large,
      truck = !large && seed < 0.16,
      utility = !large && seed >= 0.16 && seed < 0.34,
      racer = !large && seed > 0.819,
      sport = !large && seed > 0.62;
    const L = large ? 0.57 : truck ? 0.372 : utility ? 0.37 : sport ? 0.36 : 0.349,
      W = large ? 0.157 : utility || truck ? 0.163 : sport ? 0.16 : 0.152,
      H = large ? 0.193 : truck ? 0.134 : utility ? 0.137 : racer ? 0.087 : sport ? 0.098 : 0.113;
    const lamp = agent.braking ? 0xff3927 : 0x9f2116,
      glass = 0x182933;
    if (distance > 185) {
      part(solid, tint, 0, 0.044, 0, W, 0.072, L);
      part(solid, glass, 0, 0.082, -0.015, W * 0.88, 0.043, L * 0.65);
      part(lit, 0xffefd1, 0, 0.058, L * 0.5, W * 0.74, 0.014, 0.009);
      return;
    }
    if(distance<1.56 && footHeight){
      // Sample wheel supports independently, then move the sprung body
      // by their mean. Keep the pitch that already follows the centreline.
      suspension=[]
      for(const t of [-L*.305,L*.305])for(const u of [-W*.424,W*.424]){
        const floor=footHeight(x+c*u+s*t,z-s*u+c*t,y-t*agent.p.slope)
        suspension.push(T.MathUtils.clamp(floor-y+t*agent.p.slope,-.028,.028))
      }
      const heave=(suspension[0]+suspension[1]+suspension[2]+suspension[3])*.25
      y+=heave
      for(let j=0;j<4;j++)suspension[j]-=heave
    }
    if(distance<40 && uniforms.dark.value>.02)
      for(const k of [-1,1])part(beam,0xffffff,k*W*.31,.004,L*.5+.32,.32,.01,.64);
    part(shadow, 0xffffff, 0, 0.003, 0, W * 1.65, 0.01, L * 1.34);
    if (close) {
      for (const axle of [-1,1]) for (const side of [-1,1])
        part(shadow, 0xffffff, side*W*.47, .002, axle*L*.305, .054, .01, .073);
    }
    if(distance<1.56){
      const center=.031*L+(shuttle?.179*L:0)
      const cy=(H+.009)*.781
      if(distance<.67 && people.portraits.face.count<18){
        const size=Math.min(.62,(H+.009)*5.6)
        portrait((mesh,col,u,v,t,w,h,d)=>part(mesh,col,-.2*W+u*size,cy+v*size,center+t*size,w*size,h*size,d*size),
          people.portraits,seed<.5?0xab7458:0xd39977,0x312623,seed*.65,uniforms.time.value)
      }else{
        part(sphere,0xb58261,-.2*W,cy,center,.019,.024,.02)
        part(sphere,0x30251d,-.2*W,cy+.007,center-.002,.02,.013,.021)
      }
      closeCars[shuttle?3:truck?2:utility?1:0](part,tint,W,H,L,travel,agent.braking,uniforms.dark.value)
      return
    }
    part(
      truck ? pickup : utility ? suv : racer ? exotic : shuttle ? van : sport ? coupe : saloon,
      tint,
      0,
      0.009,
      0,
      W,
      H,
      L,
    );
    part(truck ? truckCab : utility ? wagon : shuttle ? windows : windshield, glass, 0, 0.009, 0, W, H, L);
    if (truck) {
      part(solid, 0x20252a, 0, 0.009 + H * 0.56, -L * 0.271, W * 0.829, 0.004, L * 0.392);
      part(solid, tint, 0, 0.009 + H * 0.966, L * 0.052, W * 0.85, 0.006, L * 0.217);
      for (const k of [-1, 1])
        part(solid, tint, k * W * 0.439, 0.009 + H * 0.586, -L * 0.265, 0.009, 0.021, L * 0.43);
    } else if (utility) {
      part(solid, tint, 0, 0.009 + H * 0.976, -L * 0.155, W * 0.797, 0.007, L * 0.483);
      for (const k of [-1, 1])
        part(solid, 0x24262a, k * W * 0.328, 0.016 + H * 0.98, -L * 0.151, 0.004, 0.006, L * 0.435);
    } else if (shuttle) part(solid, tint, 0, 0.009 + H * 0.927, -L * 0.075, W * 0.79, 0.005, L * 0.77);
    else part(roof, tint, 0, 0.009, 0, W, H, L);
    if(close&&!truck&&!shuttle){
      for(const side of [-1,1]){
        // Belt moulding, B-pillar, door seals and flush handles.
        part(solid,0x859399,side*W*.474,.009+H*.51,-L*.052,.002,.0016,L*.485);
        for(const z of [-.186,.033]){
          part(solid,0xadb6b7,side*W*.50,.009+H*.422,L*z,.002,.002,L*.049);
          part(solid,0x24262b,side*W*.495,.009+H*.314,L*(z-.01),.0011,H*.317,.0006);
        }
      }
    }
    if (racer) {
      part(solid, 0x262b2f, 0, H * 0.87, -L * 0.43, W * 0.977, 0.004, 0.034);
      for (const k of [-1, 1]) part(solid, 0x24272b, k * W * 0.29, H * 0.76, -L * 0.43, 0.005, 0.021, 0.009);
    }
    const radius = large ? 0.033 : utility || truck ? 0.028 : 0.0267;
    for (const k of [-1, 1]) {
      const lampY = 0.009 + H * (sport ? 0.255 : 0.31);
      part(lit, 0xfff4d4, k * W * 0.302, lampY + 0.0024, L * 0.494, W * 0.177, 0.001, 0.005, 0, k * 0.064);
      if (close) {
        part(solid, 0x182129, k * W * 0.302, lampY, L * 0.49, W * 0.225, 0.010, 0.007, 0, k * 0.065);
        for (const offset of [0.267, 0.344]) {
          part(sphere, 0x9ca4ac, k * W * offset, lampY - 0.0008, L * 0.501, 0.008, 0.005, 0.0018);
          part(lit, 0xf0f9ff, k * W * offset, lampY - 0.0008, L * 0.504, 0.005, 0.0035, 0.001);
        }
        part(solid, 0x171f22, k * W * 0.289, lampY - 0.011, L * 0.496, W * 0.145, 0.004, 0.003);
        part(lit, 0xfda038, k * W * 0.407, lampY, L * 0.49, 0.002, 0.005, 0.006);
        part(sphere, 0x0f1419, k * W * 0.48, 0.009 + H * 0.53, L * 0.14, 0.013, 0.006, 0.009);
        part(solid, 0x242d34, k * W * 0.484, 0.009 + H * 0.18, 0, 0.003, 0.004, L * 0.43);
      }
      part(lit, lamp, k * W * 0.31, 0.009 + H * 0.36, -L * 0.497, W * 0.23, 0.012, 0.008);
      part(wheel, 0x14181d, 0, radius, k * L * 0.305, W * 1.035, radius * 2, radius * 2);
      part(wheel, 0x363a3d, 0, radius, k * L * 0.305, W * 1.048, radius * 1.29, radius * 1.29);
      if (!close) continue;
      for (let j of [-1, 1]) {
        part(arch, 0x262729, j * W * 0.498, radius, k * L * 0.305, 0.016, radius * 2.27, radius * 2.27);
        part(tire, 0xffffff, j * W * 0.51, radius, k * L * 0.305, 0.026, 2 * radius, 2 * radius);
        part(rim, 0x979799, j * W * 0.539, radius, k * L * 0.305, 0.045, 2 * radius, 2 * radius);
        part(wheel, 0x353840, j * W * 0.528, radius, k * L * 0.305, 0.002, radius * 0.86, radius * 0.86);
        for (let n = 0; n < 5; n++)
          part(
            solid,
            0x888c90,
            j * W * 0.545,
            radius,
            k * L * 0.305,
            0.002,
            radius * 0.99,
            0.002,
            travel / radius + (n * Math.PI) / 5,
          );
      }
      if (!shuttle && !truck) {
        part(
          solid,
          tint,
          k * W * 0.395,
          0.009 + H * 0.69,
          L * 0.184,
          0.004,
          0.005,
          Math.hypot(0.231 * L, H * 0.49),
          Math.atan2(H * 0.49, L * 0.231),
        );
        part(solid, 0x36393b, k * W * 0.499, 0.009 + H * 0.339, -L * 0.078, 0.001, H * 0.3, 0.001);
        part(solid, 0xa5a6a4, k * W * 0.442, 0.009 + H * 0.484, -L * 0.062, 0.002, 0.0018, L * 0.57);
        part(solid, 0x161a20, k * 0.037, 0.009 + H * 0.477, L * 0.295, 0.047, 0.0017, 0.002, 0, k * 0.073);
      }
      part(solid, 0x182126, k * W * 0.418, 0.009 + H * 0.682, -L * 0.08, 0.0032, H * 0.36, 0.008);
      part(sphere, tint, k * W * 0.521, 0.009 + H * 0.57, L * 0.14, 0.012, 0.008, 0.013);

      if (shuttle)
        for (let j = 0; j < 4; j++)
          part(solid, tint, k * W * 0.45, 0.009 + H * 0.7, (j - 2) * L * 0.165, 0.006, H * 0.43, 0.009);
    }
    if (close) {
      // A recessed intake and lower splitter give the nose a shadow line.
      part(solid,0x11171a,0,.009+H*.159,L*.505,W*.72,.009,.0018);
      part(solid,0x41444b,0,.009+H*.103,L*.507,W*.84,.002,.004);

      part(solid, 0x17212c, 0, 0.01+H*.104, -L * 0.474, W * 0.801, 0.014, 0.022);
      for (const k of [-1, 1]) {
        part(sphere, 0x373b3c, k * W * 0.29, 0.016, -L * 0.501, 0.019, 0.009, 0.012);
        part(solid, 0x454d51, k * W * 0.4, 0.033, -L * 0.491, 0.014, 0.005, 0.013);
        if (!shuttle && !truck && !utility)
          part(solid, tint, k * W * 0.395, H * 0.762, -L * 0.247, 0.011, 0.008, L * 0.258, -0.48);
      }
      part(solid, 0x161c21, 0, 0.009 + H * 0.218, L * 0.501, W * 0.397, 0.015, 0.004);
      for (let slat = 0; slat < 3; slat++)
        part(
          solid,
          0x454952,
          0,
          0.009 + H * 0.218 + (slat - 1) * 0.003,
          L * 0.508,
          W * 0.395,
          0.00078,
          0.001,
        );
      part(solid, 0x262932, 0, 0.008 + H * 0.138, L * 0.49, W * 0.72, 0.004, 0.006);
      part(solid, 0xd2d7cf, 0, 0.008 + H * 0.184, L * 0.51, 0.022, 0.005, 0.002);
      part(sphere, 0xb2b8b6, 0, 0.01 + H * 0.295, L * 0.508, 0.006, 0.004, 0.002);
      part(solid, 0xffefd8, 0, 0.009 + H * 0.28, -L * 0.503, W * 0.24, 0.009, 0.002);
      part(lit, lamp, 0, 0.009 + H * 0.47, -L * 0.492, W * 0.47, 0.005, 0.005);
    }
    return;
  }
  pedestrian(agent, x, y, z, c, s, close, alpha, footHeight, part, people,distance<.57 && people.portraits.face.count<25);
}
// Rounded toe, pinched instep and high heel counter. Both sides share
// a single pair of high-detail instanced meshes within the walk radius.
const shoe=batch(cloth,300,coachwork([
  [-.50,.69,-.34,.31],[-.41,.99,-.34,.518],[-.18,.96,-.34,.51],
  [.05,.85,-.34,.39],[.26,1,-.33,.174],[.446,.93,-.26,.13],[.50,.41,-.16,.026]
]));
const trouser=batch(fabric,620,contours([
 [-.5,.369,.36,0,.56],[-.45,.425,.416,0,1.0],[-.399,.373,.35,.01,.77],
 [-.34,.438,.411,.01,1.06],[-.28,.394,.418,0,.89],[-.07,.46,.479,-.012],
 [.09,.496,.455,-.018],[.36,.483,.457,.012],[.45,.425,.42,.01],[.5,.34,.34,0,.86]
],12,.055));
const scalp=new T.MeshStandardMaterial({roughness:.68,vertexColors:true,side:T.DoubleSide,envMapIntensity:.2})
const haircuts=[false,true].map(style=>batch(scalp,140,hairGeometry(style)))
const sleeve=batch(fabric,310,contours([
 [-.52,.38,.39,0,.6],[-.475,.476,.46,0],[-.424,.46,.46,0],[-.39,.411,.44,.01,.73],
 [-.25,.432,.427,0],[.09,.47,.491,.01],[.31,.5,.49,0],[.456,.367,.39,0],[.5,.14,.125,0]
],14,.061))
const forearm=batch(cloth,310,contours([
 [-.5,.306,.37,0],[-.29,.38,.41,0],[.14,.5,.49,.01],[.34,.479,.49,0],[.5,.384,.39,.01]
],12,.005))
const sole=batch(cloth,300,new T.SphereGeometry(.5,12,8))
sole.name="Soles"
// The turned edge of an open shirt follows the neck instead of
// overlapping a cylindrical collar and the chin.
const lapel=batch(fabric,150,contours([
  [-.5,.48,.39,0,.54],[-.31,.5,.48,0,.92],[.3,.426,.424,0,1],
  [.49,.37,.39,0,.83],[.36,.34,.33,0,.44]
],20,.009))
const people = {lapel,sole,portraits:portraits(batch,cloth,scalp),shadow,shirt,limb,sphere,solid,face,shoe,trouser,haircuts,sleeve,forearm,time:uniforms.time};
