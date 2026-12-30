import {scans} from '../photo.js';
import * as T from "three";
import { scene, uniforms, groundAt } from "../terrain.js";
const cells = new Map(),
  groups = [];
let seed = 89442;
const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const key = (x, z) => Math.floor(x / 8) * 1024 + Math.floor(z / 8);
export function rememberTree(x, y, z, width, height, angle, col, pine) {
  const k = key(x, z);
  if (!cells.has(k)) cells.set(k, []);
  cells.get(k).push({ x, y, z, width, height, angle, col, type: (pine ? 0 : 2) + (rng() > 0.5 ? 1 : 0) });
}
// Crown meshes combine tapered branch segments and short angled leaf sprays.
function createTree(pine, narrow) {
  const pos = [],
    tint = [],
    tex = [],
    idx = [],
    v = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  function point(p, c, u, t) {
    pos.push(p.x, p.y, p.z);
    tint.push(...c);
    tex.push(u, t);
  }
  function branch(start, end, r, upper) {
    const axis = end.clone().sub(start).normalize(),
      right = new T.Vector3(1, 0, 0).cross(axis).normalize();
    const base = pos.length / 3;
    for (let j = 0; j < 7; j++) {
      const direction = right.clone().applyAxisAngle(axis, (j * Math.PI) / 3);
      for (let k = 0; k < 2; k++) {
        const p = (k ? end : start).clone().addScaledVector(direction, k ? upper : r);
        point(p, [0.32, 0.18, 0.095], -0.1 - j / 6, k);
      }
      if (j) {
        const i = base + j * 2;
        idx.push(i - 2, i - 1, i, i, i - 1, i + 1);
      }
    }
  }
  function spray(center, size, heading, tilt, light) {
    const i = pos.length / 3;
    for (const [u, t] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      v.set((u - 0.5) * size, (t - 0.28) * size, 0)
        .applyAxisAngle(new T.Vector3(1, 0, 0), tilt)
        .applyAxisAngle(up, heading)
        .add(center);
      const s = light * (0.5 + 0.67 * t);
      point(v, [s*(.85+.22*t), s, s*.81], u, t);
    }
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  const root = new T.Vector3(0, -0.07, 0),
    stem = new T.Vector3(0.026, 0.45, 0);
  branch(root, stem, 0.057, 0.029);
  branch(stem, new T.Vector3(-0.01, 0.97, 0), 0.034, 0.009);
  // Flare the base and join exposed roots to the buried trunk.
  for (let i=0;i<5;i++){
    const a=i*2.4;
    branch(new T.Vector3(.006,.12,0),new T.Vector3(.132*Math.cos(a),-.03,.132*Math.sin(a)),.032,.01);
  }
  const count = pine ? 42 : 19;
  for (let i = 0; i < count; i++) {
    const f = i / count,
      theta = i * 2.39996 + .23*Math.sin(i*7.1),
      t = pine ? 0.18 + 0.76 * f : 0.319 + 0.488 * f;
    const origin = new T.Vector3(.026-.036*(t-.45)/.52, t, 0);
    const extent =
      (pine ? 0.52 * (1 - f * 0.92) : (narrow?.285:.346) + (narrow?.19:.318) * Math.sin(Math.PI * f)) * (0.49 + 0.61 * rng());
    const tip = new T.Vector3(
      Math.sin(theta) * extent,
      t + (pine ? 0.025 : 0.09 + rng() * 0.14),
      Math.cos(theta) * extent,
    );
    const fork=origin.clone().lerp(tip,.47)
    fork.y+=pine?.013:.052*Math.sin(i*4.16)
    fork.x+=.024*Math.cos(theta)
    branch(origin,fork,pine?.014:.023,pine?.009:.016)
    branch(fork,tip,pine?.009:.016,.005)
    for (let k = 0; k < (pine ? 3 : 6); k++) {
      const mid = fork.clone().lerp(tip, rng());
      const end = mid
        .clone()
        .add(new T.Vector3((rng() - 0.5) * 0.18, 0.03 + rng() * 0.095, (rng() - 0.5) * 0.16));
      if (!pine) branch(mid, end, 0.009, 0.002);
      const size = (pine ? 0.23 * (1 - 0.62 * f) : narrow ? 0.26 : 0.34) * (0.76 + 0.48 * rng());
      const light = 0.41 + 0.65 * f + 0.35 * rng();
      spray(end, size, theta + k, 0.45 + rng() * 0.9, light);
      spray(end, size, theta + k + 1.7, -0.75 - rng() * 0.75, light);
    }
  }
  // Irregular ground cover shares the existing alpha-tested leaf batch.
  for(let i=0;i<29;i++){
    const angle=2.39*i, dist=.072+.164*(.5+.5*Math.sin(5*i))
    const root=new T.Vector3(Math.cos(angle)*dist,-.008,Math.sin(angle)*dist)
    spray(root,.092+.04*Math.sin(i*3.4),angle,.31*Math.cos(i),.78)
  }
  const g = new T.BufferGeometry();
  for (const [name, values, size] of [
    ["position", pos, 3],
    ["color", tint, 3],
    ["uv", tex, 2],
  ])
    g.setAttribute(name, new T.Float32BufferAttribute(values, size));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function leafMap(pine) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const c = canvas.getContext("2d");
  for (let i = 0; i < 34; i++) {
    const x = 128 + (rng() - 0.5) * 174,
      y = 24 + rng() * 164;
    c.strokeStyle = "#838578";
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(128, 210);
    c.lineTo(x, y);
    c.stroke();
    for (let j = 0; j < 12; j++) {
      const g = 62 + rng() * 152;
      c.fillStyle = "rgb(" + g * 0.84 + "," + g + "," + g * 0.62 + ")";
      const lx = x + (rng() - .5) * 58, ly = y + (rng() - .5) * 58, angle = rng() * 3;
      c.beginPath();
      c.ellipse(
        lx, ly,
        pine ? 1.6 : 2.9+1.24*Math.cos(i+j),
        pine ? 13 : 6.85+2.74*Math.sin(4*i+j),
        angle,
        0,
        Math.PI * 2,
      );
      c.fill();
      if (!pine) {
        c.strokeStyle = "#fff6bb5e";
        c.lineWidth = .8;
        c.beginPath();
        c.moveTo(lx - 5*Math.sin(angle), ly + 5*Math.cos(angle));
        c.lineTo(lx + 5*Math.sin(angle), ly - 5*Math.cos(angle));
        c.stroke();
      }
    }
  }
  const t = new T.CanvasTexture(canvas);
  t.anisotropy = 2;
  return t;
}
// Broad canopy occlusion and a denser core under the root flare share
// one transparent batch. Tilt the footprint to follow the local slope.
let shade
function rootShade(){
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:`varying vec2 v;void main(){
      v=uv-.5;
      gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 v;void main(){
      float r=length(v);
      gl_FragColor=vec4(.013,.011,.008,.38*exp(-21.*r*r)+.35*exp(-148.*r*r));
    }`
  })
  shade=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),mat,3600)
  shade.frustumCulled=false
  shade.name='Tree contact shade'
  scene.add(shade)
}
const focus = new T.Vector3(1000, 1000, 1000);
const looking = new T.Vector3(), previousLook = new T.Vector3();
export function treeDetail(camera) {
  camera.getWorldDirection(looking);
  if (camera.position.distanceToSquared(focus) < 0.32 && previousLook.dot(looking)>.99) return;
  previousLook.copy(looking);
  focus.copy(camera.position);
  if (!groups.length) {
    rootShade()
    for (let i = 0; i < 4; i++) {
      const material = new T.MeshLambertMaterial({
        map: leafMap(i < 2),
        vertexColors: true,
        side: T.DoubleSide,
        alphaTest: 0.23,
      });
      material.onBeforeCompile = (s) => {
        s.uniforms.windTime = uniforms.time; s.uniforms.bark={value:scans.bark_brown_02.map}; s.uniforms.night=uniforms.dark;
        s.vertexShader =
          "uniform float windTime;\n" +
          s.vertexShader.replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
 transformed.x+=.022*position.y*position.y*sin(windTime*1.37+instanceMatrix[3].z+position.x*2.);`,
          );
        s.fragmentShader = "uniform sampler2D bark;uniform float night;\n"+s.fragmentShader.replace("#include <opaque_fragment>",`
 if(vMapUv.x>=0.){
  vec3 sun=mat3(viewMatrix)*normalize(vec3(-.72,.275,-.48));
  float through=pow(max(0.,dot(normalize(vViewPosition),-sun)),4.);
  outgoingLight+=diffuseColor.rgb*(.11+through*vec3(.32,.24,.11))*(1.-night);
 }
 #include <opaque_fragment>`).replace("#include <color_fragment>", "").replace(
          "#include <map_fragment>",
          `
 if(vMapUv.x<0.){diffuseColor.rgb=texture2D(bark,vMapUv*vec2(.8,2.)).rgb*vec3(1.24,1.1,.87);}
 else diffuseColor*=texture2D(map,vMapUv)*vec4(vColor.rgb*1.06,1.);`,
        );
      };
      material.alphaToCoverage = true;
      const mesh = new T.InstancedMesh(createTree(i < 2, i % 2), material, 900);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.castShadow = true;
      mesh.count = 0;
      groups.push(mesh);
      scene.add(mesh);
    }
  }
  shade.count=0
  for (const m of groups) m.count = 0;
  const obj = new T.Object3D(),
    color = new T.Color();
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      const group = cells.get(key(focus.x, focus.z) + i * 1024 + j);
      if (!group) continue;
      for (const p of group) {
        const m = groups[p.type];
        // Leave a generous rear margin for crowns and the cached camera pose.
        const forward=(p.x-focus.x)*looking.x+(p.y+.5*p.height-focus.y)*looking.y+(p.z-focus.z)*looking.z;
        if (forward < -2.5-Math.max(p.height,p.width)) continue;
        if ((p.x - focus.x) ** 2 + (p.z - focus.z) ** 2 + (p.y - focus.y) ** 2 > 41 || m.count >= 900)
          continue;
        obj.position.set(p.x, p.y, p.z);
        const skew=.17*Math.cos(p.x*45.16+p.z*13.47)
        obj.scale.set(p.width*(1.21+skew),p.height*.94,p.width*(1.19-skew));
        obj.rotation.set(0,p.angle,0);
        obj.updateMatrix();
        m.setMatrixAt(m.count, obj.matrix);
        m.setColorAt(m.count++, color.set(p.col).offsetHSL(skew*.079,-.055,skew*.072).multiplyScalar(1.27));
        const d=p.width*.41
        if(d>0){
          const g=groundAt(p.x,p.z)
          if(Math.abs(g-p.y)<.04){
            obj.position.y=g+.002
            obj.scale.set(2*d,1,2*d)
            obj.rotation.set(Math.atan((groundAt(p.x,p.z-d)-groundAt(p.x,p.z+d))/(2*d)),0,
              Math.atan((groundAt(p.x+d,p.z)-groundAt(p.x-d,p.z))/(2*d)))
            obj.updateMatrix();shade.setMatrixAt(shade.count++,obj.matrix)
          }
        }
      }
    }
  shade.instanceMatrix.clearUpdateRanges()
  if(shade.count){
    shade.instanceMatrix.addUpdateRange(0,shade.count*16)
    shade.instanceMatrix.needsUpdate=true
  }
  for (const m of groups)
    if (m.count) {
      for(const attr of [m.instanceMatrix,m.instanceColor]){
        attr.clearUpdateRanges();
        attr.addUpdateRange(0,m.count*attr.itemSize);
        attr.needsUpdate=true;
      }
    }
}
