import * as T from "three";
import { scene, uniforms } from "../terrain.js";
const sites = [];
export function palmAt(x, y, z, h, a) {
  sites.push({ x, y, z, h, a });
}
function crown(detail) {
  const pos = [],
    cols = [];
  const v = (p, c) => {
    pos.push(...p);
    cols.push(...c);
  };
  function quad(a, b, c, d, tint) {
    for (const p of [a, b, c, a, c, d]) v(p, tint);
  }
  const N = detail ? 12 : 5;
  for (let k = 0; k < N; k++) {
    const ring = (i, f) => [
      0.027 * f * f + (0.023 - 0.01 * f) * Math.sin((i * 6.283) / N),
      f,
      (0.023 - 0.01 * f) * Math.cos((i * 6.283) / N),
    ];
    const bands = detail ? 23 : 3;
    for (let i = 0; i < bands; i++) {
      const a = -0.1 + i / bands,
        b = a + 1 / bands;
      quad(
        ring(k, a),
        ring(k + 1, a),
        ring(k + 1, b),
        ring(k, b),
        i % 2 ? [0.22, 0.131, 0.069] : [0.14, 0.091, 0.046],
      );
    }
  }
  const leaves = detail ? 16 : 10;
  for (let j = 0; j < leaves; j++) {
    const a = j * 2.4,
      s = Math.sin(a),
      c = Math.cos(a),
      f = j / leaves;
    const pt = (u, w = 0) => [
      0.027 + s * u * (0.44 - 0.23 * f) + c * w,
      0.895 + (0.37 + 0.29 * f) * u - 0.54 * u * u - Math.abs(w) * 0.92,
      c * u * (0.44 - 0.23 * f) - s * w,
    ];
    const n = detail ? 19 : 5;
    for (let i = 0; i < n; i++) {
      const t = i / n,
        b = t + 1 / n;
      for (const sign of [-1, 1]) {
        const width = sign * (0.012 + 0.067 * Math.sin(Math.PI * b) ** 0.67);
        const col = [0.045 + 0.092 * f, 0.128 + 0.16 * f + 0.043 * Math.sin(i * 3.4), 0.023 + 0.032 * f];
        quad(pt(t), pt(b), pt(b + 0.06, width * 0.78), pt(t + 0.07, width), col);
        if (detail) quad(pt(t), pt(b), pt(b, sign * 0.007), pt(t, sign * 0.007), [0.22, 0.26, 0.06]);
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return g;
}
export function plantPalms() {
  const obj = new T.Object3D();
  for (const near of [true, false]) {
    const mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    mat.onBeforeCompile = (s) => {
      s.uniforms.time = uniforms.time;
      s.vertexShader =
        "uniform float time;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          `
       #include <begin_vertex>
       float dist=distance(cameraPosition,instanceMatrix[3].xyz);
       transformed.x+=.014*smoothstep(.64,1.,position.y)*sin(1.65*time+instanceMatrix[3].x+position.z*3.);
       if(dist${near ? ">=" : "<"}14.) transformed=vec3(0.);
      `,
        );
    };
    mat.customProgramCacheKey = () => String(near);
    const geo = crown(near),
      tiles = new Map();
    sites.forEach((p) => {
      const k = near ? Math.floor(p.x / 20) * 500 + Math.floor(p.z / 20) : 0;
      if (!tiles.has(k)) tiles.set(k, []);
      tiles.get(k).push(p);
    });
    for (const group of tiles.values()) {
      const m = new T.InstancedMesh(geo, mat, group.length);
      group.forEach(({ x, y, z, h, a }, i) => {
        obj.position.set(x, y, z);
        obj.scale.setScalar(h);
        obj.rotation.y = a;
        obj.updateMatrix();
        m.setMatrixAt(i, obj.matrix);
      });
      m.castShadow = !near;
      m.receiveShadow = true;
      scene.add(m);
      if (near) {
        m.computeBoundingSphere();
        local.push(m);
      }
    }
  }
  sites.length = 0;
}
const local = [];
export function palmDetail(cam) {
  for (const m of local) m.visible = m.boundingSphere.distanceToPoint(cam.position) < 15;
}
