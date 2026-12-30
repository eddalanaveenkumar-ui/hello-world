import * as T from "three";
import { scene, uniforms } from "../terrain.js";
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
        point(p, [0.32, 0.18, 0.095], -0.2, k);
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
      const s = light * (0.65 + 0.45 * t);
      point(v, [s, s, s], u, t);
    }
    idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  const root = new T.Vector3(0, -0.07, 0),
    stem = new T.Vector3(0.026, 0.45, 0);
  branch(root, stem, 0.057, 0.029);
  branch(stem, new T.Vector3(-0.01, 0.97, 0), 0.034, 0.009);
  const count = pine ? 42 : 19;
  for (let i = 0; i < count; i++) {
    const f = i / count,
      theta = i * 2.39996,
      t = pine ? 0.18 + 0.76 * f : 0.35 + 0.44 * f;
    const origin = new T.Vector3(0.015, t, 0);
    const extent = (pine ? 0.52 * (1 - f * 0.92) : 0.32 + 0.17 * Math.sin(Math.PI * f)) * (0.65 + 0.35 * rng());
    const tip = new T.Vector3(
      Math.sin(theta) * extent,
      t + (pine ? 0.025 : 0.09 + rng() * 0.14),
      Math.cos(theta) * extent,
    );
    branch(origin, tip, pine ? 0.014 : 0.023, 0.005);
    for (let k = 0; k < (pine ? 3 : 6); k++) {
      const mid = origin.clone().lerp(tip, 0.38 + 0.62 * rng());
      const end = mid.clone().add(new T.Vector3((rng() - 0.5) * 0.18, 0.03 + rng() * 0.095, (rng() - 0.5) * 0.16));
      if (!pine) branch(mid, end, 0.009, 0.002);
      const size = (pine ? 0.23 * (1 - 0.62 * f) : narrow ? 0.26 : 0.34) * (0.76 + 0.48 * rng());
      const light = 0.41 + 0.65 * f + 0.35 * rng();
      spray(end, size, theta + k, 0.45 + rng() * 0.9, light);
      spray(end, size, theta + k + 1.7, -0.75 - rng() * 0.75, light);
    }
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
      const g = 90 + rng() * 165;
      c.fillStyle = "rgb(" + g + "," + g + "," + g * 0.9 + ")";
      c.beginPath();
      c.ellipse(
        x + (rng() - 0.5) * 58,
        y + (rng() - 0.5) * 58,
        pine ? 1.6 : 3.65,
        pine ? 13 : 7,
        rng() * 3,
        0,
        Math.PI * 2,
      );
      c.fill();
    }
  }
  const t = new T.CanvasTexture(canvas);
  t.anisotropy = 2;
  return t;
}
const focus = new T.Vector3(1000, 1000, 1000);
export function treeDetail(camera) {
  if (camera.position.distanceToSquared(focus) < 0.32) return;
  focus.copy(camera.position);
  if (!groups.length) {
    for (let i = 0; i < 4; i++) {
      const material = new T.MeshLambertMaterial({
        map: leafMap(i < 2),
        vertexColors: true,
        side: T.DoubleSide,
        alphaTest: 0.23,
      });
      material.onBeforeCompile = (s) => {
        s.uniforms.windTime = uniforms.time;
        s.vertexShader =
          "uniform float windTime;\n" +
          s.vertexShader.replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
 transformed.x+=.022*position.y*position.y*sin(windTime*1.37+instanceMatrix[3].z+position.x*2.);`,
          );
        s.fragmentShader = s.fragmentShader.replace("#include <color_fragment>", "").replace(
          "#include <map_fragment>",
          `
 if(vMapUv.x<0.){diffuseColor.rgb=vec3(.122,.072,.04)*(.8+.2*sin(37.*vMapUv.y));}
 else diffuseColor*=texture2D(map,vMapUv)*vec4(vColor.rgb*1.65,1.);`,
        );
      };
      const mesh = new T.InstancedMesh(createTree(i < 2, i % 2), material, 900);
      mesh.frustumCulled = false;
      mesh.count = 0;
      groups.push(mesh);
      scene.add(mesh);
    }
  }
  for (const m of groups) m.count = 0;
  const obj = new T.Object3D(),
    color = new T.Color();
  for (let i = -2; i <= 2; i++)
    for (let j = -2; j <= 2; j++) {
      const group = cells.get(key(focus.x, focus.z) + i * 1024 + j);
      if (!group) continue;
      for (const p of group) {
        const m = groups[p.type];
        if ((p.x - focus.x) ** 2 + (p.z - focus.z) ** 2 + (p.y - focus.y) ** 2 > 144 || m.count >= 900) continue;
        obj.position.set(p.x, p.y, p.z);
        obj.scale.set(p.width, p.height, p.width);
        obj.rotation.y = p.angle;
        obj.updateMatrix();
        m.setMatrixAt(m.count, obj.matrix);
        m.setColorAt(m.count++, color.set(p.col).multiplyScalar(1.45));
      }
    }
  for (const m of groups)
    if (m.count) {
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    }
}
