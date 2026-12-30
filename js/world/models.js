import * as T from "three";
import { scene, uniforms } from "../terrain.js";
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
      [-0.78, 0],
      [0.78, 0],
      [0.99, 0.15],
      [1, 0.61],
      [0.93, 0.87],
      [0.76, 0.97],
      [0, 1],
      [-0.76, 0.97],
      [-0.93, 0.87],
      [-1, 0.61],
      [-0.99, 0.15],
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
  m.count = 0;
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  batches.push(m);
  scene.add(m);
  return m;
}
const cloth = new T.MeshLambertMaterial(),
  paint = new T.MeshPhysicalMaterial({ roughness: 0.21, metalness: 0.39, clearcoat: 1, clearcoatRoughness: 0.11 });
const solid = batch(cloth, 9000),
  lit = batch(new T.MeshBasicMaterial(), 5000);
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
      const r = 1 + fold * Math.sin(angle * 9 + height * 3.5) * Math.sin(j * 1.12);
      xyz.push(Math.sin(angle) * width * r, height, offset + Math.cos(angle) * depth * r);
      colors.push(shade, shade, shade);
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
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
const fabric = new T.MeshStandardMaterial({ roughness: 0.87, vertexColors: true });
fabric.onBeforeCompile = (s) => {
  s.fragmentShader = s.fragmentShader.replace(
    "#include <opaque_fragment>",
    `outgoingLight+=.095*diffuseColor.rgb+.018*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);\n#include <opaque_fragment>`,
  );
};
const face = batch(
  fabric,
  140,
  contours(
    [
      [-0.49, 0.04, 0.06, 0.19, 0.63],
      [-0.465, 0.174, 0.21, 0.155, 0.84],
      [-0.37, 0.314, 0.304, 0.098, 0.94],
      [-0.23, 0.39, 0.384, 0.04, 1],
      [-0.095, 0.454, 0.451, 0.006, 1.03],
      [0.002, 0.47, 0.46, 0],
      [0.076, 0.471, 0.426, -0.008, 0.76],
      [0.127, 0.475, 0.455, 0.008, 0.92],
      [0.24, 0.456, 0.448, -0.006, 1],
      [0.356, 0.369, 0.384, -0.018],
      [0.44, 0.25, 0.255, -0.037],
      [0.5, 0.01, 0.015, 0],
    ],
    28,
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
    [0.25, 1, 0.08, 0.5],
    [0.43, 0.96, 0.1, 0.44],
    [0.5, 0.81, 0.14, 0.37],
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
const glazing = new T.MeshPhongMaterial({ shininess: 72, specular: 0xc0d3df });
// Sky and horizon reflections with stronger falloff on glass at grazing angles.
for (const mat of [glazing, paint]) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.dark = uniforms.dark;
    shader.fragmentShader =
      "uniform float dark;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 viewDir=normalize(vViewPosition);
      vec3 refl=inverseTransformDirection(reflect(-viewDir, normal),viewMatrix);
      float edge=pow(1.-clamp(dot(normal,viewDir),0.,1.),4.);
      vec3 env=mix(vec3(.049,.072,.079),mix(vec3(.72,.84,.94),vec3(.145,.36,.61),max(0.,refl.y)),smoothstep(-.08,.15,refl.y));
      outgoingLight+=env*(${mat === glazing ? "0.19" : "0.027"}+edge*.55)*(1.-.87*dark);
      #include <opaque_fragment>`,
      );
  };
}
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
    [0.31, 0.861, 0.405, 0.472],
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
  obj.position.set(x, y, z);
  obj.rotation.set(pitch, a, roll, "YXZ");
  obj.scale.set(w, h, d);
  obj.updateMatrix();
  m.setMatrixAt(m.count, obj.matrix);
  m.setColorAt(m.count++, color.set(tint));
}
export function startModels() {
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
const clothes = [
  0x436274, 0x477564, 0xf5dfcc, 0x913237, 0xb76f29, 0x252438, 0x334151, 0x6b5067, 0x4d729a, 0xd5c499,
];
export function drawAgent(agent, x, y, z, a, c, s, distance, tint, alpha, footHeight) {
  const { seed, travel } = agent;
  const close = distance < 36;
  const rise = Math.atan(agent.p.slope);
  function part(mesh, col, u, v, t, w, h, d, tilt = 0, roll = 0) {
    draw(
      mesh,
      col,
      x + c * u + s * t,
      y + v - t * agent.p.slope,
      z - s * u + c * t,
      w,
      h,
      d,
      a,
      tilt + rise,
      roll,
    );
  }
  if (!agent.walk) {
    const large = agent.bus,
      shuttle = large || seed < 0.16,
      sport = !shuttle && seed > 0.66;
    const L = large ? 0.54 : sport ? 0.317 : 0.304,
      W = large ? 0.137 : 0.132,
      H = large ? 0.178 : shuttle ? 0.138 : sport ? 0.084 : 0.095;
    const lamp = agent.braking ? 0xff3927 : 0x9f2116,
      glass = 0x182933;
    if (distance > 290) {
      part(solid, tint, 0, 0.044, 0, W, 0.072, L);
      part(solid, glass, 0, 0.082, -0.015, W * 0.88, 0.043, L * 0.65);
      part(lit, 0xffefd1, 0, 0.058, L * 0.5, W * 0.74, 0.014, 0.009);
      return;
    }
    part(shadow, 0xffffff, 0, 0.006, 0, W * 1.8, 0.01, L * 1.38);
    part(shuttle ? van : sport ? coupe : saloon, tint, 0, 0.009, 0, W, H, L);
    part(shuttle ? windows : windshield, glass, 0, 0.009, 0, W, H, L);
    if (shuttle) part(solid, tint, 0, 0.009 + H * 0.964, -L * 0.075, W * 0.79, 0.005, L * 0.77);
    else part(roof, tint, 0, 0.009, 0, W, H, L);
    const radius = large ? 0.032 : 0.0225;
    for (const k of [-1, 1]) {
      const lampY = 0.009 + H * (sport ? 0.255 : 0.31);
      part(lit, 0xfff4d4, k * W * 0.302, lampY + 0.0024, L * 0.494, W * 0.196, 0.0014, 0.005, 0, k * 0.064);
      if (close) {
        part(solid, 0x182129, k * W * 0.302, lampY, L * 0.49, W * 0.225, 0.008, 0.006, 0, k * 0.065);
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
      part(wheel, 0x9da5ab, 0, radius, k * L * 0.305, W * 1.048, radius * 1.29, radius * 1.29);
      if (!close) continue;
      for (let j of [-1, 1]) {
        part(tire, 0xffffff, j * W * 0.51, radius, k * L * 0.305, 0.026, 2 * radius, 2 * radius);
        part(rim, 0xdedee2, j * W * 0.539, radius, k * L * 0.305, 0.045, 2 * radius, 2 * radius);
        part(wheel, 0x353840, j * W * 0.528, radius, k * L * 0.305, 0.002, radius * 0.86, radius * 0.86);
        for (let n = 0; n < 5; n++)
          part(
            solid,
            0xd4d5d5,
            j * W * 0.545,
            radius,
            k * L * 0.305,
            0.002,
            radius * 0.99,
            0.002,
            travel / radius + (n * Math.PI) / 5,
          );
      }
      if (!shuttle) {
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
      part(solid, 0x182126, k * W * 0.434, 0.009 + H * 0.69, -L * 0.08, 0.006, H * 0.41, 0.012);
      part(sphere, tint, k * W * 0.521, 0.009 + H * 0.57, L * 0.14, 0.012, 0.008, 0.013);
      part(solid, 0xe2d6c0, k * W * 0.501, 0.009 + H * 0.41, -0.019, 0.002, 0.004, 0.026);
      if (shuttle)
        for (let j = 0; j < 4; j++)
          part(solid, tint, k * W * 0.45, 0.009 + H * 0.7, (j - 2) * L * 0.165, 0.006, H * 0.43, 0.009);
    }
    if (close) {
      part(solid, 0x161c21, 0, 0.009 + H * 0.218, L * 0.501, W * 0.4, 0.011, 0.003);
      for (let slat = 0; slat < 3; slat++)
        part(solid, 0x70787b, 0, 0.009 + H * 0.218 + (slat - 1) * 0.003, L * 0.508, W * 0.395, 0.00078, 0.001);
      part(solid, 0x262932, 0, 0.008 + H * 0.138, L * 0.49, W * 0.72, 0.004, 0.006);
      part(solid, 0xd2d7cf, 0, 0.008 + H * 0.184, L * 0.51, 0.022, 0.005, 0.002);
      part(sphere, 0xb2b8b6, 0, 0.01 + H * 0.295, L * 0.508, 0.006, 0.004, 0.002);
      part(solid, 0xffefd8, 0, 0.009 + H * 0.28, -L * 0.503, W * 0.24, 0.009, 0.002);
      part(lit, lamp, 0, 0.009 + H * 0.47, -L * 0.492, W * 0.47, 0.005, 0.005);
    }
    return;
  }
  // Articulated gait. Pin the shoe to the support plane on the stance half-cycle.
  const scale = 0.51 + 0.083 * seed,
    skin = [0x9b654a, 0xdaa989, 0x784b39, 0xc68868, 0xebba96][Math.floor(seed * 83) % 5];
  const top = clothes[Math.floor(seed * 127) % 10],
    pants = [0x213951, 0x292834, 0x504137, 0x676763][Math.floor(seed * 61) % 4];
  const hair = [0x362920, 0x60391d, 0xb3804c, 0x211f22][Math.floor(seed * 39) % 4];
  const stride = Math.min(agent.v / 0.13, 1),
    phase = (travel - ((1 - alpha) * agent.v) / 30) * 67 + seed * 8;
  const bob = 0.004 * stride * Math.cos(phase * 2),
    waist = 0.118 + bob;

  function body(mesh, col, u, v, t, w, h, d, angle = 0, roll = 0) {
    part(mesh, col, u * scale, v * scale, t * scale, w * scale, h * scale, d * scale, angle, roll);
  }
  function bone(col, x, y, z, X, Y, Z, w) {
    const dx = X - x,
      dy = Y - y,
      dz = Z - z,
      len = Math.hypot(dx, dy, dz);
    body(
      limb,
      col,
      (x + X) / 2,
      (y + Y) / 2,
      (z + Z) / 2,
      w,
      len + w * 0.62,
      w,
      Math.atan2(dz, dy),
      -Math.asin(dx / len),
    );
  }
  part(shadow, 0xffffff, 0, 0.0014, 0, 0.089, 0.01, 0.113);
  body(close ? shirt : limb, top, 0, waist + 0.041, 0.002, seed > 0.54 ? 0.062 : 0.056, 0.095, 0.039, 0.065);
  body(sphere, pants, 0, waist, 0, 0.052, 0.035, 0.038);
  body(limb, skin, 0, waist + 0.088, 0.004, 0.023, 0.038, 0.022);
  body(close ? face : sphere, skin, 0, waist + 0.11, 0.006, 0.037, 0.046, 0.042);
  body(sphere, hair, 0, waist + 0.122, 0.001, 0.0395, 0.025, 0.044);
  if (close) {
    body(limb, top, 0, waist + 0.081, 0.004, 0.035, 0.013, 0.029);
    body(solid, 0x9e8971, 0, waist + 0.006, 0.02, 0.01, 0.005, 0.002);
    if (seed > 0.45) {
      body(solid, 0x39383b, 0, waist + 0.042, 0.022, 0.0015, 0.063, 0.0016);
      body(solid, 0xbfbfb6, 0, waist + 0.07, 0.024, 0.002, 0.006, 0.002);
      body(solid, top, 0.014, waist + 0.053, 0.021, 0.017, 0.015, 0.003);
    }
    body(sphere, skin, 0, waist + 0.108, 0.026, 0.006, 0.01, 0.007);
    body(sphere, 0x874738, 0, waist + 0.1, 0.023, 0.011, 0.002, 0.003);
    for (let j = 0; j < 9; j++) {
      const angle = (j - 4) * 0.46;
      body(
        sphere,
        hair,
        0.014 * Math.sin(angle),
        waist + 0.12 + 0.003 * Math.cos(angle),
        0.003 - 0.015 * Math.cos(angle),
        0.011,
        0.02,
        0.012,
        0.2,
      );
    }
    if (seed > 0.64) {
      for (const k of [-1, 1]) body(sphere, 0x232631, 0.008 * k, waist + 0.113, 0.025, 0.015, 0.009, 0.004);
      body(solid, 0xb39b73, 0, waist + 0.115, 0.027, 0.009, 0.001, 0.001);
    }
    if (seed > 0.71) body(limb, hair, 0, waist + 0.097, -0.016, 0.04, 0.062, 0.024, 0.15);
    if (seed < 0.22) {
      body(sphere, top, 0, waist + 0.128, 0.002, 0.049, 0.019, 0.048);
      body(solid, top, 0, waist + 0.125, 0.023, 0.043, 0.004, 0.024);
    }
    if (seed > 0.28 && seed < 0.64) body(limb, 0x503931, 0, waist + 0.042, -0.025, 0.051, 0.072, 0.029);
    body(limb, 0x302f30, 0, waist + 0.006, 0, 0.054, 0.006, 0.039);
  }
  for (let k of [-1, 1]) {
    const f = k * stride * Math.sin(phase),
      lift = Math.max(0, k * Math.cos(phase)) * stride;
    const zf = 0.038 * f,
      zk = 0.017 * f + 0.019 * lift + 0.007;
    const u = k * 0.015 * scale,
      t = (zf + 0.007) * scale;
    const floor = close ? footHeight(x + c * u + s * t, z - s * u + c * t, y) : y;
    const foot = 0.019 * lift + 0.009 + T.MathUtils.clamp((floor - y + t * agent.p.slope) / scale, -0.03, 0.03);
    const knee = 0.062 + 0.012 * lift;
    bone(pants, k * 0.014, knee, zk, k * 0.014, waist, 0, 0.025);
    bone(pants, k * 0.015, foot, zf, k * 0.014, knee, zk, 0.021);
    body(sphere, 0x1c1c1e, k * 0.015, foot, zf + 0.008, 0.022, 0.018, 0.042);
    bone(top, k * 0.037, waist + 0.022, -0.015 * f - 0.006, k * 0.026, waist + 0.068, 0.003, 0.021);
    bone(
      seed > 0.45 ? top : skin,
      k * 0.037,
      waist - 0.013,
      0.012 - 0.032 * f,
      k * 0.037,
      waist + 0.022,
      -0.015 * f - 0.006,
      0.017,
    );
    body(sphere, skin, k * 0.037, waist - 0.016, 0.012 - 0.032 * f, 0.016, 0.022, 0.016);
    if (close) {
      body(sphere, 0xd3c0ab, k * 0.007, waist + 0.113, 0.0225, 0.006, 0.0025, 0.002);
      body(sphere, 0x291f1b, k * 0.007, waist + 0.113, 0.0236, 0.0026, 0.0026, 0.002);
      body(sphere, hair, k * 0.007, waist + 0.116, 0.024, 0.008, 0.0015, 0.0018, 0, 0.075 * k);
      body(sphere, skin, k * 0.019, waist + 0.11, 0.004, 0.006, 0.011, 0.007);
      body(solid, 0xc2bdb4, k * 0.015, foot - 0.007, zf + 0.007, 0.02, 0.004, 0.036);
      if (seed > 0.28 && seed < 0.64) body(limb, 0x503931, k * 0.021, waist + 0.055, 0.017, 0.007, 0.057, 0.006);
    }
  }
}
