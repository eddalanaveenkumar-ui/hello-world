// Spun cement (RCC) utility pole, ported from the 12.47 kV reference corridor.
// Reference dimensions are metres. The atlas works in pedestrian units, so one
// metre is 0.1 and the 12.6 m pole above grade stands 1.26 units tall.
// Everything below keeps the reference proportions: tapered shaft with mould
// seams, concrete plinth, galvanised steel crossarms and clamp bands, brown
// porcelain pin insulators, spool rack, climbing steps, copper grounding wire,
// transformer cans on some poles, and exact hyperbolic-catenary conductors.
import * as T from "three";
import { scene } from "../terrain.js";
import { stream } from "../visibility.js";
import { solids, developer } from "../locomotion.js";

const S = 0.1; // world units per reference metre
const ABOVE = 12.6,
  EMBED = 1.8,
  TOTAL = ABOVE + EMBED;
const R_BASE = 0.29,
  R_TOP = 0.165;
const UPPER_H = 11.35,
  UPPER_W = 3.55,
  UPPER_X = [-1.46, -0.58, 1.46];
const LOWER_H = 9.75,
  LOWER_W = 3.05,
  LOWER_X = [-1.2, 0.48, 1.2];
const RACK_H = [6.2, 6.44, 6.68, 6.92];
const TELECOM_H = 4.96;
const INSULATOR_H = 0.232,
  PIN_RISE = 0.1,
  ARM_HALF = 0.055;
const WIRE = 0x333b45,
  WIRE_DARK = 0x1f242b;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const radiusAt = (h) => R_BASE + (R_TOP - R_BASE) * clamp((h + EMBED) / TOTAL, 0, 1);
const rand = (n) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/* ---------------------------------------------------------------- textures */
function spunCement() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d"),
    r = (i) => rand(i * 1.618 + 7);
  g.fillStyle = "#ccc7b9";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 11000; i++) {
    const v = 150 + Math.round(r(i) * 100);
    g.fillStyle = `rgba(${v},${v - 4},${v - 13},${0.05 + r(i + 0.5) * 0.15})`;
    g.fillRect(r(i + 1) * 256, r(i + 2) * 256, 1 + r(i + 3) * 2, 1 + r(i + 4) * 2);
  }
  // Spun formwork rings plus the two mould seams 180° apart.
  for (let y = 0; y < 256; y += 24) {
    g.fillStyle = "rgba(96,92,84,0.07)";
    g.fillRect(0, y, 256, 1);
  }
  for (const x of [54, 182]) {
    g.fillStyle = "rgba(84,80,72,0.20)";
    g.fillRect(x, 0, 1.6, 256);
  }
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(1.6, 2.4);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
function poleIdPlate() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 96;
  const g = c.getContext("2d");
  g.fillStyle = "#c6cfd6";
  g.fillRect(0, 0, 256, 96);
  g.strokeStyle = "#5b6a75";
  g.lineWidth = 6;
  g.strokeRect(3, 3, 250, 90);
  g.fillStyle = "#1d2c38";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = "bold 34px Helvetica, Arial, sans-serif";
  g.fillText("UP-347-B", 128, 38);
  g.font = "600 19px Helvetica, Arial, sans-serif";
  g.fillText("12.47 kV", 128, 72);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}

/* --------------------------------------------------------------- materials */
const MAT = {
  concrete: new T.MeshStandardMaterial({
    // The spun-cement map carries the tone; keep the tint neutral so the
    // shaft stays a pale wet-cast grey in daylight.
    color: 0xf4f1e8,
    roughness: 0.93,
    metalness: 0,
    map: spunCement(),
  }),
  galv: new T.MeshStandardMaterial({ color: 0xc4cacf, roughness: 0.42, metalness: 0.88 }),
  porcelain: new T.MeshPhysicalMaterial({
    color: 0x5b382a,
    roughness: 0.2,
    metalness: 0.05,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
  }),
  copper: new T.MeshStandardMaterial({ color: 0x8d5a37, roughness: 0.45, metalness: 0.85 }),
  tank: new T.MeshStandardMaterial({ color: 0xa9b1b5, roughness: 0.5, metalness: 0.34 }),
  plate: new T.MeshStandardMaterial({
    map: poleIdPlate(),
    roughness: 0.4,
    metalness: 0.5,
    side: T.DoubleSide,
  }),
};

/* -------------------------------------------------------------- geometries */
const shaftGeo = (() => {
  const g = new T.CylinderGeometry(R_TOP, R_BASE, TOTAL, 12, 5, false);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const vx = p.getX(i),
      vy = p.getY(i),
      vz = p.getZ(i),
      h = vy + TOTAL * 0.5 - EMBED,
      len = Math.hypot(vx, vz);
    if (len < 1e-5) {
      p.setY(i, h);
      continue;
    }
    const ang = Math.atan2(vz, vx);
    // Faint opposing vertical mould seams, as on a spun concrete pole.
    const seam = Math.exp(-Math.pow(Math.sin(ang), 2) / 0.0028) * 0.0034;
    const r = radiusAt(h) + seam;
    p.setXYZ(i, (vx / len) * r, h, (vz / len) * r);
  }
  g.computeVertexNormals();
  return g;
})();
const plinthGeo = new T.CylinderGeometry(0.42, 0.48, 0.38, 10).translate(0, 0.09, 0);
const capGeo = new T.SphereGeometry(R_TOP * 1.03, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.5).translate(
  0,
  ABOVE - 0.02,
  0,
);
const bayonetGeo = new T.CylinderGeometry(0.026, 0.026, 0.72, 5).translate(0, 0.36, 0);
const bandGeo = new T.CylinderGeometry(1, 1, 1, 10, 1, true);
const boxGeo = new T.BoxGeometry(1, 1, 1);
const pinGeo = new T.CylinderGeometry(0.016, 0.018, 0.14, 6).translate(0, 0.07, 0);
const tankGeo = new T.CylinderGeometry(0.31, 0.31, 1, 12);

function lathe(points, segments, rotateZ = 0) {
  const g = new T.LatheGeometry(
    points.map(([x, y]) => new T.Vector2(x, y)),
    segments,
  );
  if (rotateZ) g.rotateZ(rotateZ);
  g.computeVertexNormals();
  return g;
}

// Porcelain pin insulator, following the reference lathe silhouette.
const insulatorGeo = lathe(
  [
    [0, 0],
    [0.045, 0],
    [0.05, 0.03],
    [0.115, 0.045],
    [0.1, 0.075],
    [0.055, 0.09],
    [0.1, 0.12],
    [0.085, 0.15],
    [0.05, 0.165],
    [0.075, 0.195],
    [0.042, 0.215],
    [0, INSULATOR_H],
  ],
  8,
);
// Spool insulator, axis laid horizontally across the pole face.
const spoolGeo = lathe(
  [
    [0.024, -0.044],
    [0.056, -0.042],
    [0.058, -0.028],
    [0.036, -0.012],
    [0.032, 0],
    [0.036, 0.012],
    [0.058, 0.028],
    [0.056, 0.042],
    [0.024, 0.044],
  ],
  7,
  Math.PI / 2,
);
// Transformer bushing.
const bushingGeo = lathe(
  [
    [0, 0],
    [0.045, 0],
    [0.034, 0.06],
    [0.068, 0.08],
    [0.032, 0.12],
    [0.068, 0.17],
    [0.03, 0.21],
    [0.062, 0.26],
    [0.026, 0.3],
    [0, 0.42],
  ],
  7,
);
const plateGeo = new T.PlaneGeometry(1, 1);

/* ------------------------------------------------------------ instancing */
const batches = new Map();
// Street furniture: fine rigging only resolves close to the camera, while the
// shaft and crossarms read from blocks away. Same streaming used by part().
function define(name, geo, mat, cast = true, reach = 60, detail = true) {
  batches.set(name, { name, geo, mat, cast, reach, detail, data: [] });
}
define("plinth", plinthGeo, MAT.concrete, true, 90, false);
define("shaft", shaftGeo, MAT.concrete, true, 120, false);
define("cap", capGeo, MAT.concrete, false, 90, false);
define("arm", boxGeo, MAT.galv, true, 75, false);
define("bayonet", bayonetGeo, MAT.galv, false, 55);
define("band", bandGeo, MAT.galv, false, 30);
define("brace", boxGeo, MAT.galv, false, 45);
define("pin", pinGeo, MAT.galv, false, 32);
define("insulator", insulatorGeo, MAT.porcelain, true, 42);
define("spool", spoolGeo, MAT.porcelain, false, 34);
define("step", boxGeo, MAT.galv, false, 30);
define("ground", boxGeo, MAT.copper, false, 26);
define("plate", plateGeo, MAT.plate, false, 22);
define("tank", tankGeo, MAT.tank, true, 65);
define("fin", boxGeo, MAT.tank, false, 58);
define("bushing", bushingGeo, MAT.porcelain, false, 48);
// Conductors stay visible for blocks, unlike sub-pixel street fittings.
define("wire", boxGeo, new T.MeshLambertMaterial({ color: WIRE }), false, 70, false);
define("wireDark", boxGeo, new T.MeshLambertMaterial({ color: WIRE_DARK }), false, 60, false);

const scale = new T.Matrix4().makeScale(S, S, S);
const pole = new T.Matrix4();
const local = new T.Matrix4(),
  pos = new T.Vector3(),
  scl = new T.Vector3(),
  quat = new T.Quaternion(),
  euler = new T.Euler();
const up = new T.Vector3(0, 1, 0),
  dir = new T.Vector3();

function write(name, m) {
  m.premultiply(pole);
  const e = m.elements,
    data = batches.get(name).data;
  for (let i = 0; i < 16; i++) data.push(e[i]);
}
// Local metres → pole frame. Rotation is yaw-first, matching part().
function place(name, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
  pos.set(x, y, z);
  scl.set(sx, sy, sz);
  quat.setFromEuler(euler.set(rx, ry, rz, "YXZ"));
  write(name, local.compose(pos, quat, scl));
}
// A rod of the given cross-section spanning two local points.
function strut(name, ax, ay, az, bx, by, bz, sx, sz) {
  const dx = bx - ax,
    dy = by - ay,
    dz = bz - az,
    len = Math.hypot(dx, dy, dz) || 1e-6;
  pos.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  quat.setFromUnitVectors(up, dir.set(dx / len, dy / len, dz / len));
  scl.set(sx, len, sz);
  write(name, local.compose(pos, quat, scl));
}
function band(h, height, extra = 0.008) {
  const r = radiusAt(h) + extra;
  place("band", 0, h, 0, r, height, r);
}

/* ------------------------------------------------------------ pole builder */
function crossarm(h, width, list) {
  const z = radiusAt(h) + ARM_HALF; // bolted to the face of the shaft
  band(h, 0.095, 0.012);
  band(h - 0.85, 0.055);
  place("arm", 0, h, z, width, 0.11, 0.072);
  for (const k of [-1, 1])
    strut("brace", k * width * 0.28, h - 0.05, z, 0, h - 0.85, z, 0.048, 0.014);
  const top = h + ARM_HALF;
  for (const xp of list) {
    place("pin", xp, top, z);
    place("insulator", xp, top + PIN_RISE, z);
  }
  return { z, wireY: top + PIN_RISE + INSULATOR_H - 0.012 };
}

// World position of a point given in the pole's local metre frame.
function worldPoint(p, lx, ly, lz) {
  const c = Math.cos(p.a),
    s = Math.sin(p.a);
  return {
    x: p.x + (lx * c + lz * s) * S,
    y: p.y + ly * S,
    z: p.z + (-lx * s + lz * c) * S,
  };
}

export function utilityPole(x, y, z, a, seed = 0) {
  pole.makeRotationY(a).setPosition(x, y, z).multiply(scale);
  if(!developer)solids.insert(x,y+ABOVE*S*.5,z,.084,ABOVE*S,.084,a);

  place("plinth", 0, 0, 0);
  place("shaft", 0, 0, 0);
  place("cap", 0, 0, 0);
  place("bayonet", 0, ABOVE - 0.3, 0);
  band(ABOVE - 0.18, 0.06);

  // Pole ID plate on the carriageway face, strapped with a stainless band.
  const plateH = 1.92,
    plateR = radiusAt(plateH) + 0.02;
  band(plateH, 0.03);
  place("plate", -plateR, plateH, 0, 0.3, 0.112, 1, 0, -Math.PI / 2, 0);

  // Forged climbing steps, alternating sides of the shaft.
  for (let h = 2.6; h <= 8.9; h += 0.9) {
    const side = Math.round(h / 0.9) % 2 ? 1 : -1,
      r = radiusAt(h);
    strut("step", 0, h, side * r, 0, h, side * (r + 0.2), 0.024, 0.024);
  }

  // Copper grounding wire strapped down the shaft with saddle bands.
  for (let h = 0.9; h < ABOVE - 1.6; h += 1.9) {
    const h1 = Math.min(ABOVE - 1.5, h + 1.9);
    strut("ground", 0, h, -(radiusAt(h) + 0.02), 0, h1, -(radiusAt(h1) + 0.02), 0.018, 0.018);
    band(h + 0.9, 0.024, 0.012);
  }

  const upper = crossarm(UPPER_H, UPPER_W, UPPER_X);
  const lower = crossarm(LOWER_H, LOWER_W, LOWER_X);

  // Vertical 4-spool secondary rack on most poles, facing the carriageway.
  const rack = rand(seed + 1) > 0.42;
  if (rack) {
    const rx = -(radiusAt(6.56) + 0.1);
    strut("brace", rx, RACK_H[0] - 0.22, 0, rx, RACK_H[3] + 0.22, 0, 0.08, 0.11);
    band(RACK_H[0] - 0.12, 0.04, 0.012);
    band(RACK_H[3] + 0.12, 0.04, 0.012);
    for (const h of RACK_H) place("spool", rx - 0.06, h, 0);
  }

  // Transformer can with cooling fins and porcelain bushings.
  if (rand(seed + 2) > 0.82) {
    const txH = 8.1,
      tR = 0.31,
      tLen = 0.92,
      tx = -(radiusAt(txH) + tR + 0.14);
    band(txH + 0.32, 0.065, 0.012);
    band(txH - 0.32, 0.065, 0.012);
    place("tank", tx, txH, 0, 1, tLen, 1);
    for (let k = 0; k < 6; k++) {
      const ang = -Math.PI * 0.42 + (k / 5) * Math.PI * 0.84;
      place(
        "fin",
        tx + Math.cos(ang) * (tR + 0.07),
        txH,
        Math.sin(ang) * (tR + 0.07),
        0.018,
        tLen * 0.68,
        0.16,
        0,
        -ang + Math.PI / 2,
        0,
      );
    }
    for (let k = 0; k < 3; k++)
      place("bushing", tx - 0.04, txH + tLen / 2 + 0.03, (k - 1) * 0.19, 1, 1, 1, 0, 0, 0.2);
  }

  const record = { x, y, z, a };
  record.upper = UPPER_X.map((xp) => worldPoint(record, xp, upper.wireY, upper.z));
  record.lower = LOWER_X.map((xp) => worldPoint(record, xp, lower.wireY, lower.z));
  record.telecom = worldPoint(record, -(radiusAt(TELECOM_H) + 0.16), TELECOM_H, 0);
  return record;
}

/* ------------------------------------------------------------------- wires */
const wireMatrix = new T.Matrix4(),
  wirePos = new T.Vector3(),
  wireScale = new T.Vector3(),
  wireQuat = new T.Quaternion(),
  wireEuler = new T.Euler();

function wireSegment(name, a, b, w) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    dz = b.z - a.z,
    len = Math.hypot(dx, dy, dz);
  wirePos.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  wireEuler.set(-Math.atan2(dy, Math.hypot(dx, dz) || 1e-6), Math.atan2(dx, dz), 0, "YXZ");
  wireQuat.setFromEuler(wireEuler);
  wireScale.set(w, w, len + 0.004);
  wireMatrix.compose(wirePos, wireQuat, wireScale);
  const e = wireMatrix.elements,
    data = batches.get(name).data;
  for (let i = 0; i < 16; i++) data.push(e[i]);
}

function spanWire(p1, p2, gauge = 1, dark = false) {
  const dx = p2.x - p1.x,
    dy = p2.y - p1.y,
    dz = p2.z - p1.z;
  const spanM = Math.hypot(dx, dz) / S;
  // Hyperbolic sag ≈ parabolic over these spans; keep the fall physical.
  const sag = clamp(0.00075 * spanM * spanM, 0.16, 1.15) * S;
  const n = 5,
    w = 0.0052 * gauge,
    name = dark ? "wireDark" : "wire";
  let ax = p1.x,
    ay = p1.y,
    az = p1.z;
  for (let i = 1; i <= n; i++) {
    const t = i / n,
      bx = p1.x + dx * t,
      bz = p1.z + dz * t,
      by = p1.y + dy * t - sag * 4 * t * (1 - t);
    wireSegment(name, { x: ax, y: ay, z: az }, { x: bx, y: by, z: bz }, w);
    ax = bx;
    ay = by;
    az = bz;
  }
}

export function spanPoles(a, b) {
  for (let i = 0; i < a.upper.length; i++) spanWire(a.upper[i], b.upper[i]);
  for (let i = 0; i < a.lower.length; i++) spanWire(a.lower[i], b.lower[i]);
  spanWire(a.telecom, b.telecom, 1.5, true);
}

/* ------------------------------------------------------------------ output */
export function buildUtilityPoles() {
  for (const { name, geo, mat, cast, reach, detail, data } of batches.values()) {
    if (!data.length) continue;
    const mesh = new T.InstancedMesh(geo, mat, data.length / 16);
    mesh.instanceMatrix.copyArray(new Float32Array(data));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    mesh.name = "Poles " + name;
    scene.add(mesh);
    stream(mesh, reach, "Poles " + name, detail);
    data.length = 0;
  }
}
