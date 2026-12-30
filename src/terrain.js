import {light} from './environment.js'
import {sculpt} from "./valley.js"
import {scans,climate} from './photo.js';
import { waterMaterial, wetSurface } from "./water.js";
import { groundFinish } from "./surfaces.js";
import { stream, gridTiles, surfaceTile } from "./visibility.js";
import { scale } from "./config.js";
import * as THREE from "three";
import { separateRampDecks } from "./world/rampClearance.js";
import { solids, developer } from "./locomotion.js";
import {
  LAMP_KEYS,
  LAMP_SCALE,
  LAMP_MATERIALS,
  lampGeometry,
} from "./world/streetlights.js";
const STAGE = 5;
export const MW = 576,
  MH = 362,
  NX = 864,
  NZ = 544,
  UNITS_PER_KM = 480 / 32.9;
const CLEAR = 0.7,
  BRIDGE_Y = 0.8,
  AIR_Y = 0.7,
  LIFT = 0.004;

/* ================= GEOGRAPHY (editable) =================
   Points are pixels on the 882x489 reference, stored as normalised (u,v).
   Roads that share an identical point are joined there. */
const P = (str) =>
  str
    .trim()
    .split(/\s+/)
    .map((p) => {
      const [x, y] = p.split(",").map(Number);
      return [x / 882, y / 489];
    });

const COAST = P(`842,-20 830,35 812,66 784,97 762,120 752,142 757,156 786,166 782,172 758,171 763,192
  778,212 791,232 787,248 776,262 754,268 742,277 724,284 710,300 700,320 697,345 684,357 668,361
  650,372 632,388 643,399 636,413 616,419 590,408 562,404 528,408 490,416 450,427 420,441 390,458
  362,473 340,510 -20,510 -20,-20`);
const HARBOUR = P(`692,372 655,352 660,318 650,298 632,282 620,262 606,250 576,246 560,253 545,247 530,233
  515,218 501,212 493,224 507,243 527,264 520,279 500,285 481,297 471,312 468,340 469,364 482,379
  503,377 528,370 552,366 572,354 590,350 606,355 616,371 628,385 660,410 705,400`);
const PIERS = [
  P(`466,335 546,335 546,346 466,346`),
  P(`466,359 500,361 500,370 466,371`),
  P(`564,243 575,242 594,297 583,301`),
  P(`606,263 615,257 651,297 642,305`),
  P(`470,305 503,292 508,300 474,316`),
];
const PORTS = [
  // empty paved quays
  P(`450,296 478,282 506,275 520,262 530,266 521,281 500,287 483,299 473,313 470,368 452,374`),
  P(`546,240 576,232 608,240 628,258 644,282 664,297 654,304 630,284 618,263 605,251 576,248 560,255`),
];
const RIVERS = [
  // half-width in world units
  {
    w: 3.6,
    p: P(
      `196,-20 190,20 205,40 226,60 233,85 224,106 211,127 214,148 230,166 252,176 279,182 301,174 319,173 333,186 341,204 353,219 373,222 396,214 421,213 441,208 456,196 471,190 486,196 496,210 508,226`,
    ),
  },
  { w: 1.5, p: P(`505,62 489,82 481,102 489,125 479,150 473,175 473,192`) },
  { w: 2.0, p: P(`668,76 694,98 718,104 740,110 751,128 752,150 768,162 796,170`) },
  { w: 1.0, p: P(`-20,478 40,442 72,420 92,385 62,345 70,310 88,280`) },
  { w: 0.9, p: P(`80,262 70,232 40,205 -20,190`) },
];
const LAKES = [
  P(`515,20 529,30 520,52 502,77 484,72 486,57 506,42`),
  P(`76,247 92,250 101,268 126,279 113,290 92,280 72,275 82,263`),
  P(`352,227 362,229 360,241 350,238`),
  P(`688,76 706,80 714,97 697,99`),
];
const BEACHES = [
  P(`830,35 812,66 784,97 762,120 752,142`),
  P(`754,268 724,284 710,300 700,320 697,345`),
  P(`562,404 528,408 490,416 450,427 420,441 390,458 362,473`),
];
// centre x,y, radius x,y (pixels), height
const HILLS = [
  [60, 55, 110, 80, 8],
  [150, 30, 70, 50, 6],
  [25, 165, 75, 90, 7],
  [10, 300, 70, 80, 7],
  [50, 420, 100, 80, 8],
  [140, 465, 90, 50, 6],
  [125, 130, 65, 60, 5],
  [262, 42, 70, 45, 5],
  [302, 132, 55, 40, 4],
  [138, 320, 48, 55, 4],
  [268, 238, 40, 32, 3],
  [236, 95, 40, 45, 4],
  [385, 28, 70, 40, 5],
  [448, 80, 40, 40, 3.5],
  [562, 28, 70, 40, 4],
  [692, 35, 80, 55, 6],
  [776, 45, 45, 45, 5],
  [345, 136, 36, 28, 3],
  [592, 378, 40, 30, 3.5],
  [768, 250, 34, 28, 4],
  [668, 338, 26, 26, 2.5],
  [680, 115, 40, 28, 2],
  [180, 275, 32, 42, 2.5],
].map(([x, y, rx, ry, h]) => ({ u: x / 882, v: y / 489, ru: rx / 882, rv: ry / 489, h }));
// street districts: angle (deg), block spacing, warp (curved hillside streets)
const DISTRICTS = [
  { p: P(`388,236 470,202 522,245 521,267 470,300 432,292 392,278`), a: -36, s: 3.0, warp: 0 },
  { p: P(`330,236 388,236 392,278 362,296 318,300 300,270`), a: 14, s: 3.4, warp: 0.8 },
  { p: P(`392,300 464,302 462,388 420,408 390,378`), a: 0, s: 3.4, warp: 0 },
  { p: P(`342,445 400,414 470,394 480,414 420,434 362,468`), a: -22, s: 3.2, warp: 0.4 },
  { p: P(`490,136 562,134 557,185 594,247 556,248 525,222 496,194`), a: -40, s: 3.1, warp: 0 },
  { p: P(`362,112 488,128 478,180 422,198 364,188 340,145`), a: 24, s: 3.1, warp: 1.5 },
  { p: P(`228,102 298,58 348,88 340,160 292,168 238,150`), a: -25, s: 3.5, warp: 3.5 },
  { p: P(`108,168 182,174 184,252 124,264 100,222`), a: 8, s: 3.6, warp: 0.6 },
  { p: P(`206,190 300,188 342,234 300,262 240,268 206,245`), a: 38, s: 3.4, warp: 3 },
  { p: P(`204,278 300,276 326,297 260,322 204,338`), a: -30, s: 3.4, warp: 1.5 },
  { p: P(`204,345 250,335 262,362 222,392 200,380`), a: -38, s: 3.2, warp: 0.5 },
  { p: P(`696,150 746,148 752,215 708,218`), a: 4, s: 3.0, warp: 0 },
  { p: P(`505,45 566,50 560,108 505,112`), a: 30, s: 3.6, warp: 2 },
  { p: P(`474,380 560,376 576,398 480,406`), a: -4, s: 2.9, warp: 0 },
  { p: P(`598,252 640,268 692,275 692,325 664,348 655,298`), a: 40, s: 3.1, warp: 0.4 },
  { p: P(`320,422 392,382 390,362 420,350 450,372 440,392 390,412 345,440`), a: -30, s: 3.3, warp: 0.5 },
  { p: P(`300,126 356,106 340,180 318,162`), a: 10, s: 3.6, warp: 2 },
  { p: P(`742,82 775,100 748,140 730,112`), a: -20, s: 3.4, warp: 1 },
];
const AIRPORTS = [
  {
    poly: P(`232,394 322,320 384,320 416,354 292,446 258,446`),
    runways: [P(`248,408 385,328`), P(`268,438 398,358`), P(`330,336 388,405`)],
    taxi: [P(`258,392 370,326`), P(`281,424 392,356`), P(`285,376 314,412`), P(`338,349 364,380`)],
    aprons: [P(`266,374 320,341 330,356 278,388`), P(`312,394 346,374 355,389 322,410`)],
  },
  {
    poly: P(`564,140 604,122 722,232 710,266 670,278 564,172`),
    runways: [P(`590,136 712,242`), P(`574,162 692,264`), P(`645,266 710,228`)],
    taxi: [P(`580,148 700,252`), P(`606,151 589,176`), P(`649,188 632,213`), P(`691,225 672,249`)],
    aprons: [P(`598,168 612,159 640,184 626,194`), P(`640,203 653,194 678,214 665,224`)],
  },
];
const EXPRESSWAYS = [
  // later ones fly over earlier ones
  {
    id: "E1",
    p: P(`-20,426 90,388 196,355 290,322 380,306 442,287 500,250 545,200 572,145 590,100 610,50 645,-20`),
  },
  { id: "E3", p: P(`165,510 188,430 196,355 197,290 188,222 165,150 126,72 95,-20`) },
  {
    id: "E2",
    p: P(
      `-20,212 90,232 188,222 262,242 330,215 385,176 440,139 500,123 582,118 660,112 722,98 790,55 845,-20`,
    ),
  },
];
const RING = P(`250,276 288,226 372,150 448,142 515,152 558,206 532,246 478,266 400,252 322,286`);
const ARTERIALS = [
  `-20,148 60,165 130,181 214,143 290,118 370,100 425,70 448,-20`,
  `130,181 150,240 185,282 250,276 326,262 400,252 450,230 488,193 515,152 486,100 425,70`,
  `370,100 372,150 394,202 426,246 448,292 456,342 455,395 392,422 342,500`,
  `488,193 532,208 590,254 648,288 695,276 731,240 746,192 742,135 702,96 668,50 660,-20`,
  `455,395 522,390 574,384 606,396`,
  `-20,296 70,320 140,308 185,282`,
  `214,143 236,210 250,276 254,330 215,385 188,430 120,455 40,500`,
  `400,252 390,310 385,368 346,398 300,462 280,500`,
  `532,208 540,160 540,100 545,45 560,-20`,
].map(P);
const RURALS = [
  `-20,70 40,95 92,110 130,181 110,255 70,320 92,365 60,440 20,510`,
  `92,110 150,60 232,22 300,35 370,62 425,70`,
  `668,50 700,70 742,85 770,70 800,40`,
  `-20,360 30,350 70,320`,
  `60,165 50,240 0,260 -20,262`,
  `731,240 760,230 775,245`,
].map(P);
const ROUNDABOUTS = P(`130,181 185,282 455,395 370,100 488,193 425,70 250,276`);
const INTERCHANGES = [
  ["clover", "E1", "E3"],
  ["clover", "E3", "E2"],
  ["stack", "E1", "E2"],
];
const SHIPPING = [
  `505,230 560,270 610,330 660,385 720,420 900,430`,
  `505,232 555,278 600,340 640,420 680,510`,
  `612,335 680,385 760,385 900,330`,
].map(P);

/* ================= HELPERS ================= */
const W = ([u, v]) => [(u - 0.5) * 480, (v - 0.5) * 266];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
let seed = 1337;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const perm = (() => {
  const p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  return p.concat(p);
})();
const GRAD = [
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
function simplex(x, y) {
  const F = 0.3660254,
    G = 0.2113249;
  const s = (x + y) * F,
    i = Math.floor(x + s),
    j = Math.floor(y + s),
    t = (i + j) * G;
  const x0 = x - i + t,
    y0 = y - j + t,
    i1 = x0 > y0 ? 1 : 0,
    j1 = 1 - i1;
  const corner = (dx, dy, gi) => {
    let a = 0.5 - dx * dx - dy * dy;
    if (a < 0) return 0;
    const g = GRAD[gi % 8];
    a *= a;
    return a * a * (g[0] * dx + g[1] * dy);
  };
  const ii = i & 255,
    jj = j & 255;
  return (
    70 *
    (corner(x0, y0, perm[ii + perm[jj]]) +
      corner(x0 - i1 + G, y0 - j1 + G, perm[ii + i1 + perm[jj + j1]]) +
      corner(x0 - 1 + 2 * G, y0 - 1 + 2 * G, perm[ii + 1 + perm[jj + 1]]))
  );
}
const fbm = (x, y, o = 4) => {
  let v = 0,
    a = 0.5;
  for (let i = 0; i < o; i++) {
    v += a * simplex(x, y);
    x *= 2.03;
    y *= 2.03;
    a *= 0.5;
  }
  return v;
};
function segDist(x, z, a, b) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1];
  const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
const lineDist = (x, z, l) => {
  let d = 1e9;
  for (let i = 1; i < l.length; i++) d = Math.min(d, segDist(x, z, l[i - 1], l[i]));
  return d;
};
function polyDist(x, z, poly) {
  // positive inside
  let d = 1e9,
    inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i],
      b = poly[j];
    d = Math.min(d, segDist(x, z, a, b));
    if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside ? d : -d;
}
const coastW = COAST.map(W),
  harbourW = HARBOUR.map(W),
  piersW = PIERS.map((p) => p.map(W)),
  portsW = PORTS.map((p) => p.map(W));
const riversW = RIVERS.map((r) => ({ w: r.w, p: r.p.map(W) })),
  lakesW = LAKES.map((l) => l.map(W));
const beachesW = BEACHES.map((l) => l.map(W)),
  districtsW = DISTRICTS.map((d) => ({ ...d, s: d.s * scale.block, p: d.p.map(W) }));
const fields = AIRPORTS.map((a) => ({
  poly: a.poly.map(W),
  runways: a.runways.map((l) => l.map(W)),
  taxi: a.taxi.map((l) => l.map(W)),
  aprons: a.aprons.map((l) => l.map(W)),
}));

export const garrison = fields[1],
  airportsW = [fields[0]];
garrison.runways = [];
garrison.taxi = [];
/* ================= HEIGHT FIELD ================= */
const COUNT = (NX + 1) * (NZ + 1);
const waterZones = new Uint8Array(COUNT * 4);
const height = new Float32Array(COUNT),
  water = new Float32Array(COUNT),
  dune = new Float32Array(COUNT),
  forest = new Float32Array(COUNT);
const colors = new Float32Array(COUNT * 3);
function sample(arr, x, z) {
  const fx = clamp((x / MW + 0.5) * NX, 0, NX - 0.001),
    fz = clamp((z / MH + 0.5) * NZ, 0, NZ - 0.001);
  const i = fx | 0,
    j = fz | 0,
    a = fx - i,
    b = fz - j,
    k = j * (NX + 1) + i;
  return lerp(lerp(arr[k], arr[k + 1], a), lerp(arr[k + NX + 1], arr[k + NX + 2], a), b);
}
const hAt = (x, z) => sample(height, x, z),
  wAt = (x, z) => sample(water, x, z);
// height of the actual terrain triangle (same diagonal as PlaneGeometry)
function groundAt(x, z) {
  const fx = clamp((x / MW + 0.5) * NX, 0, NX - 0.001),
    fz = clamp((z / MH + 0.5) * NZ, 0, NZ - 0.001);
  const i = fx | 0,
    j = fz | 0,
    u = fx - i,
    v = fz - j,
    k = j * (NX + 1) + i;
  const a = height[k],
    d = height[k + 1],
    b = height[k + NX + 1],
    c = height[k + NX + 2];
  return u + v <= 1 ? a + (d - a) * u + (b - a) * v : c + (b - c) * (1 - u) + (d - c) * (1 - v);
}
const C = (s) => new THREE.Color(s);
const COL = {
  grass: C("#5f7542"),
  grass2: C("#77874d"),
  forest: C("#2d472a"),
  urban: C("#848783"),
  sand: C("#d6c595"),
  rock: C("#877e6e"),
  bed: C("#4f6a62"),
  concrete: C("#9d9e98"),
  air: C("#7d8a5a"),
};
const FARM = ["#8a9754", "#a09a61", "#6c8844", "#978759", "#7a9050"].map(C);

function buildHeights() {
  const tmp = new THREE.Color();
  for (let j = 0; j <= NZ; j++)
    for (let i = 0; i <= NX; i++) {
      const k = j * (NX + 1) + i,
        x = (i / NX - 0.5) * MW,
        z = (j / NZ - 0.5) * MH,
        u = x / 480 + 0.5,
        v = z / 266 + 0.5;
      const jx = x + fbm(x * 0.1, z * 0.1, 3) * 1.6,
        jz = z + fbm(x * 0.1 + 40, z * 0.1, 3) * 1.6;
      const harbour = polyDist(x, z, harbourW);
      let wd = Math.min(polyDist(jx, jz, coastW), -harbour);
      let exposure = 1 - .84 * smooth(-5, 2, harbour), vx = 0, vz = 0;
      let pier = -1e9,
        port = -1e9;
      for (const p of piersW) pier = Math.max(pier, polyDist(x, z, p));
      wd = Math.max(wd, pier);
      const rx = x + fbm(x * .15, z * .15, 2);
      for (const {p, w} of riversW) {
        for (let n = 1; n < p.length; n++) {
          const d = segDist(rx, z, p[n-1], p[n]) - w;
          if (d >= wd) continue;
          wd = d;
          if (d > 1) continue;
          const dx = p[n][0] - p[n-1][0], dz = p[n][1] - p[n-1][1];
          const speed = 1 / Math.hypot(dx, dz);
          vx = dx * speed;
          vz = dz * speed;
          exposure = .13;
        }
      }
      for (const l of lakesW) {
        const d = -polyDist(x, z, l);
        if (d >= wd) continue;
        wd = d;
        if (d <= 1) {
          exposure = .08;
          vx = vz = 0;
        }
      }
      waterZones[4*k+1] = Math.round(255*exposure);
      waterZones[4*k+2] = Math.round(128+127*vx);
      waterZones[4*k+3] = Math.round(128+127*vz);
      for (const p of portsW) port = Math.max(port, polyDist(x, z, p));
      wd = Math.min(
        wd,
        225 + jx + 11 * fbm(z * 0.019 + 3, x * 0.012, 4) + 4 * Math.sin(z * 0.041),
        122 - Math.abs(jz) + 10 * fbm(x * 0.014 + 13, z * 0.017, 4) + 4 * Math.sin(x * 0.034 + z * 0.017),
      );
      let offshore = null;
      if (Math.abs(z) > 98 || x < -196)
        for (const m of islands) {
          const dx = (jx - m.x) / m.rx,
            dz = (jz - m.z) / m.rz;
          if (Math.abs(dx) < 4.1 && Math.abs(dz) < 4.1) {
            const angle = Math.atan2(dz, dx);
            const edge =
              1 - Math.hypot(dx, dz) + 0.105 * Math.sin(3 * angle + m.x) + 0.064 * Math.cos(5 * angle);
            const d =
              (edge < 0 ? Math.max(15, Math.hypot(Math.cos(angle) * m.rx, Math.sin(angle) * m.rz)) : 12) *
                edge +
              0.65 * simplex(x * 0.19, z * 0.17);
            if (d > wd) {
              wd = d;
              offshore = m;
            }
          }
        }
      water[k] = wd;
      if (wd < -5) {
        height[k] = -3.5;
        continue;
      }

      let urban = 0;
      for (const d of districtsW)
        urban = Math.max(urban, smooth(-6, 2, polyDist(x, z, d.p)) * (d.warp > 1.8 ? 0.55 : 0.8));
      let air = 0;
      for (const a of fields) air = Math.max(air, smooth(-7, 0, polyDist(x, z, a.poly)));
      let hill = 0;
      for (const m of HILLS) {
        const q = Math.hypot((u - m.u) / m.ru, (v - m.v) / m.rv) + fbm(x * 0.045, z * 0.045, 3) * 0.45;
        if (q < 1.3) hill = Math.max(hill, m.h * smooth(1.3, 0.15, q));
      }
      hill += Math.max(0, fbm(x * 0.025 + 7, z * 0.025, 4)) * 3.5 * smooth(0.62, 0.2, u);
      hill *= (0.6 + (1 - Math.abs(fbm(x * 0.075, z * 0.075, 5))) * 0.7) * (1 - urban * 0.9);
      let beach = 0;
      for (const b of beachesW) beach = Math.max(beach, smooth(7, 3, lineDist(x, z, b)));

      const shore = offshore
        ? offshore.beach
        : wd < 8 &&
          pier < 0 &&
          port < 0 &&
          air < 0.1 &&
          (z > 109 || z < -109 || x < -207 || lineDist(x, z, coastW) < 9);
      if (shore) beach = 1;
      if (offshore && !offshore.beach) beach = 0;
      if (beach > 0.5) hill *= 0.16;
      else if (port < 0 && air < 0.1) hill *= 0.16 + 0.84 * smooth(6, 16, wd);
      let h;
      if (wd > 0) {
        h =
          0.05 +
          0.45 * smooth(0, 3, wd) +
          hill * smooth(0, 8 + beach * 6, wd) +
          Math.max(0, fbm(x * 0.12, z * 0.12)) * 0.5 * smooth(1, 6, wd) * (1 - urban);
        if (pier > 0 || port > 0) h = 0.35;
        h = lerp(h, AIR_Y, air * smooth(0, 2, wd));
      } else h = -Math.min(3.5, -wd * 0.3);
      height[k] = h;

      const n = fbm(x * 0.035 + 11, z * 0.035 - 3);
      let f = hill > 1.1 || n > 0.17 ? 1 : 0;
      if (urban > 0.2 || air > 0.05 || wd < 1.3 || beach > 0.5 || port > 0) f = 0;
      tmp.copy(COL.grass).lerp(COL.grass2, clamp(fbm(x * 0.15, z * 0.15) + 0.5, 0, 1));
      if (!f && hill < 0.9 && urban < 0.2) {
        const a = x * 0.92 + z * 0.39 + n * 8,
          b = z * 0.92 - x * 0.39;
        const c = Math.abs(Math.floor(a / 7) * 7 + Math.floor(b / 5) * 13);
        if (simplex(x * 0.02, z * 0.02) > -0.15) tmp.lerp(FARM[c % FARM.length], 0.8);
      }
      if (f) tmp.lerp(COL.forest, 0.9);
      tmp.lerp(COL.urban, Math.min(1, urban * (0.31 + 0.22 * simplex(x * 0.61, z * 0.61))));
      if (air > 0.5) {
        tmp.copy(COL.air);
        if (polyDist(x, z, garrison.poly) > 0) {
          tmp.set(
            Math.abs((x * 0.75 + z * 0.66) % 6) < 0.61 || Math.abs((x * 0.66 - z * 0.75) % 9) < 0.7
              ? "#434b4a"
              : "#87887c",
          );
        }
      }
      if (beach > 0.5 && wd < 6.3) {
        dune[k] = 1;
        tmp.copy(COL.sand).lerp(C("#ffdf9e"), 0.53 + 0.13 * n);
        f = 0;
      } else if (beach < 0.5 && wd < 1.6 && lineDist(x, z, coastW) < 3) tmp.lerp(COL.rock, 0.8);
      if (hill > 1.8 && wd < 3 && lineDist(x, z, coastW) < 4) {
        tmp.lerp(COL.rock, 0.85);
        f = 0;
      }
      if (wd > 0 && (pier > 0 || port > 0)) tmp.copy(COL.concrete);
      if (wd <= 0) tmp.copy(COL.bed);
      tmp.multiplyScalar(0.92 + simplex(x * 0.8, z * 0.8) * 0.1);
      colors.set([tmp.r, tmp.g, tmp.b], k * 3);
      forest[k] = f;
    }
}

/* ================= SCENE ================= */
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.35));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const HAZE = C("#b6cedc"),
  FOG = 0.0043;
scene.background = C("#bdd9ed");
scene.fog = new THREE.FogExp2(HAZE, FOG);
scene.add(new THREE.HemisphereLight("#cfe2ff", "#5b5238", 1.7));
export const lights = [];
const sun = new THREE.DirectionalLight("#fff0d6", 3.1);
sun.position.set(-225, 86, -150);
sun.castShadow = true;
// Bound shadow work to the startup drawing size. Avoid reallocating during camera flights.
const shadowSize = Math.min(renderer.capabilities.maxTextureSize, 2048,
  THREE.MathUtils.ceilPowerOfTwo(Math.max(1024, renderer.domElement.width * 1.8)));
sun.shadow.mapSize.set(shadowSize, shadowSize);
Object.assign(sun.shadow.camera, { left: -285, right: 285, top: 285, bottom: -285, near: 50, far: 700 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.025;
scene.add(sun);

// Clip only vertices supporting the footprint. A graded verge joins the
// surveyed top of the parcel to the terrain without a vertical slab edge.
const cuts = [];
export function gradeLot(x, z, r, a, y) {
  cuts.push({ x, z, r, a, y });
}
function excavate({ x, z, r, a, y }) {
  const c = Math.cos(a),
    s = Math.sin(a),
    cx = (x / MW + 0.5) * NX,
    cz = (z / MH + 0.5) * NZ,
    R = Math.ceil(r * 2.13) + 2;
  for (let j = Math.floor(cz) - R; j < cz + R; j++)
    for (let i = Math.floor(cx) - R; i < cx + R; i++) {
      if (i < 0 || j < 0 || i > NX || j > NZ) continue;
      const u = ((i - cx) * MW) / NX,
        v = ((j - cz) * MH) / NZ;
      if (Math.max(Math.abs(u * c - v * s), Math.abs(u * s + v * c)) > r + 0.95) continue;
      const k = j * (NX + 1) + i;
      if (railAt(x + u, z + v, 0.39)) continue;
      height[k] = Math.min(height[k], y - 0.003);
    }
}
export function landscape(lots) {
  const verge = new Batch(),
    footings = new Batch();
  cuts.forEach(excavate);
  for (const p of lots) {
    if (p.baseY === undefined) continue;
    const { x, z, r, y, a } = p;
    const c = Math.cos(a),
      s = Math.sin(a);
    // Inspect all terrain vertices in the footprint plus one triangle.
    const cx = (x / MW + 0.5) * NX,
      cz = (z / MH + 0.5) * NZ,
      R = Math.ceil(r * 2.13) + 2;
    let floor = p.baseY;
    for (let j = Math.floor(cz) - R; j < cz + R; j++)
      for (let i = Math.floor(cx) - R; i < cx + R; i++) {
        const u = ((i - cx) * MW) / NX,
          v = ((j - cz) * MH) / NZ;
        if (Math.max(Math.abs(u * c - v * s), Math.abs(u * s + v * c)) <= r + 0.95)
          floor = Math.min(floor, height[j * (NX + 1) + i] - 0.02);
      }
    for (let side = 0; side < 4; side++) {
      const angle = a + side * Math.PI * 0.5,
        C = Math.cos(angle),
        S = Math.sin(angle);
      const pt = (u, outer) => {
        const d = outer ? r + Math.min(0.28, 0.34 * r) : 0.989 * r;
        const X = x + d * (C + S * u),
          Z = z + d * (-S + C * u);
        return [X, outer ? groundAt(X, Z) - 0.006 : y - 0.001, Z];
      };
      if (floor < p.baseY) {
        const lower = (u) => {
          const v = pt(u, false);
          v[1] = floor;
          return v;
        };
        footings.quad(pt(-1, false), pt(1, false), lower(-1), lower(1));
      }
      const n = Math.ceil((2 * r) / 0.33);
      for (let i = 0; i < n; i++) {
        const u = (i * 2) / n - 1,
          v = u + 2 / n;
        verge.quad(pt(u, false), pt(v, false), pt(u, true), pt(v, true));
      }
    }
    p.baseY = floor;
  }
  footings.mesh(new THREE.MeshLambertMaterial({ color: 0x70654b, side: THREE.DoubleSide }));
  // Use the same world-scale grass as the bordering terrain. Fade the
  // colour toward the parcel wall where the light is occluded.
  const turf=new THREE.MeshStandardMaterial({
    map:scans.leafy_grass.map,side:THREE.DoubleSide,color:0x7b915e,roughness:.94
  })
  turf.onBeforeCompile=s=>{
    s.vertexShader='varying float edgeShade;\n'+s.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      edgeShade=.64+.36*uv.x;
      vMapUv=vec2(position.x+${(MW/2).toFixed(3)},${(MH/2).toFixed(3)}-position.z)*5.333333;
    `)
    s.fragmentShader='varying float edgeShade;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      diffuseColor.rgb*=edgeShade*vec3(1.62,1.94,2.12);
    `)
  }
  verge.mesh(turf);
}
let terrainMap
// Sample the same pair of triangles as groundAt. Verifying the material
// against world coordinates prevents an independent UV seam at the turf.
export function vergeColor(x,z,gain,out){
  const fx=clamp((x/MW+.5)*NX,0,NX-.001),fz=clamp((z/MH+.5)*NZ,0,NZ-.001)
  const i=fx|0,j=fz|0,u=fx-i,v=fz-j
  for(let c=0;c<3;c++){
    const k=3*(j*(NX+1)+i)+c
    const a=colors[k],b=colors[k+3],d=colors[k+3*(NX+1)],e=colors[k+3*(NX+2)]
    out.push(gain*(u+v<=1?a+(b-a)*u+(d-a)*v:e+(b-e)*(1-v)+(d-e)*(1-u)))
  }
}
export function vergeSurface(){
  const m=groundFinish(terrainMap)
  m.side=THREE.DoubleSide
  return m
}
export function addTerrain() {
  // Reclaim the highway setbacks as planted embankments, after the interchange solver has run.
  for (let i = 0; i < COUNT; i++) {
    const x = ((i % (NX + 1)) / NX - 0.5) * MW,
      z = (Math.floor(i / (NX + 1)) / NZ - 0.5) * MH;
    if (
      water[i] > 1.2 &&
      !dune[i] &&
      (zones.some((p) => Math.hypot(p.x - x, p.z - z) < p.r) || (forest[i] && highwayBuffer(x, z, 0.55)))
    ) {
      forest[i] = 0;
      colors[i * 3] = 0.107;
      colors[i * 3 + 1] = 0.166 + 0.03 * simplex(x, z);
      colors[i * 3 + 2] = 0.063;
    }
  }
  const g = new THREE.PlaneGeometry(MW, MH, NX, NZ).rotateX(-Math.PI / 2);
  for (let k = 0; k < COUNT; k++) g.attributes.position.setY(k, height[k]);
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const concrete = document.createElement("canvas");
  concrete.width = concrete.height = 512;
  const ctx = concrete.getContext("2d");
  ctx.fillStyle = "#efefef";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 512; i += 64) {
    ctx.fillStyle = "#999b9b";
    ctx.fillRect(i, 0, 1, 512);
    ctx.fillRect(0, i, 512, 1);
  }
  const bitmap = ctx.getImageData(0, 0, 512, 512);
  let seed = 27;
  for (let i = 0; i < bitmap.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const tint = (seed % 47) - 24;
    for (let c = 0; c < 3; c++) bitmap.data[i + c] += tint;
  }
  ctx.putImageData(bitmap, 0, 0);
  const map = new THREE.CanvasTexture(concrete);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(MW / 3, MH / 3);
  map.anisotropy = 4;
  terrainMap=map
  gridTiles(scene, g, wetSurface(groundFinish(map)), NX, NZ);
}

/* ================= WATER ================= */
const uniforms = {
  uSun:light, uSpray:{value:1}, froth:{value:1}, turbidity:{value:1}, breeze:{value:1},
  waterVP: { value: new THREE.Matrix4() },
  waterImage: { value: null },
  waterMix: { value: 0 },
  time: { value: 0 },
  dark: { value: 0 },

  haze: { value: HAZE },
  fog: { value: FOG },
  shallow: { value: C("#2f9c9c") },
  mid: { value: C("#1d5f82") },
  deep: { value: C("#123456") },
};
function addWater() {
  for (let k = 0; k < COUNT; k++)
    waterZones[4*k] = Math.round(255*clamp((.5-height[k])/4,0,1));
  const mat = waterMaterial(uniforms,waterZones,NX+1,NZ+1,MW,MH);
  const ocean = new THREE.LOD();
  ocean.name = "Tidal water";
  ocean.autoUpdate = false;
  for (const [w, h, d] of [
    [480, 266, 0],
    [192, 108, 8],
    [64, 36, 35],
  ]) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, w, h).rotateX(-Math.PI / 2), mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    mesh.visible = d === 0;
    ocean.addLevel(mesh, d);
  }
  scene.add(ocean);
  const lane = new THREE.LineDashedMaterial({
    color: "#b8cbd8",
    dashSize: 2,
    gapSize: 1.6,
    transparent: true,
    opacity: 0.6,
  });
  for (const s of SHIPPING) {
    const c = new THREE.CatmullRomCurve3(
      s.map(W).map(([x, z]) => new THREE.Vector3(clamp(x, -MW / 2, MW / 2), 0.15, clamp(z, -MH / 2, MH / 2))),
    );
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(c.getSpacedPoints(150)), lane);
    line.computeLineDistances();
    scene.add(line);
  }
}

/* ================= GEOMETRY BATCHES ================= */
class Batch {
  constructor() {
    this.p = [];
    this.uv = [];
  }
  tri(a, b, c, ua = [0, 0], ub = [1, 0], uc = [0, 1]) {
    this.p.push(...a, ...b, ...c);
    this.uv.push(...ua, ...ub, ...uc);
  }
  quad(a, b, c, d, v0 = 0, v1 = 1) {
    this.tri(a, b, c, [0, v0], [0, v1], [1, v0]);
    this.tri(c, b, d, [1, v0], [0, v1], [1, v1]);
  }
  mesh(mat, shadow = false) {
    if (!this.p.length) return;
    if (this.p.length > 75000 && !this.cell) {
      const cells = new Map();
      for (let i = 0, j = 0; i < this.p.length; i += 9, j += 6) {
        const key = Math.floor(this.p[i] / 48) * 100 + Math.floor(this.p[i + 2] / 48);
        if (!cells.has(key)) cells.set(key, new Batch());
        const part = cells.get(key);
        for (let k = 0; k < 9; k++) part.p.push(this.p[i + k]);
        for (let k = 0; k < 6; k++) part.uv.push(this.uv[j + k]);
      }
      for (const b of cells.values()) {
        b.cell = true;
        b.mesh(mat, shadow);
      }
      this.p.length = this.uv.length = 0;
      return;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    m.castShadow = shadow;
    if (this.cell) surfaceTile(m, 70);
    scene.add(m);
  }
}
function roadTexture(base, lines = []) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 1024;
  const g = c.getContext("2d");
  g.scale(4, 4);
  g.fillStyle = base;
  g.fillRect(0, 0, 128, 256);
  for (const [at, w, col, dash] of lines) {
    g.fillStyle = col;
    g.fillRect(at * 128 - w / 2, 0, w, dash ? 120 : 256);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
const roadMat = (tex) =>
  new THREE.MeshLambertMaterial({
    map: tex,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  });
// Sample a continuous surface across the joins between road ribbons.
const roadFinish = (color,rank)=>{
  const m=new THREE.MeshStandardMaterial({
    ...scans.asphalt_02, color, normalScale:new THREE.Vector2(.52,.52),
    side:THREE.DoubleSide, polygonOffset:true, polygonOffsetFactor:-1,
    polygonOffsetUnits:-4*(rank+1)
  });
  m.userData.asphalt=true;
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,climate);
    s.vertexShader="varying vec3 roadPoint;\n"+s.vertexShader.replace("#include <uv_vertex>",`
      #include <uv_vertex>
      roadPoint=(modelMatrix*vec4(position,1.)).xyz;
      vMapUv=mat2(.866,.5,-.5,.866)*roadPoint.xz*4.1;
      vNormalMapUv=vMapUv; vRoughnessMapUv=vMapUv;`);
    s.fragmentShader=`
      varying vec3 roadPoint;
      uniform float rain,deckHeight,clock;
      uniform sampler2D reflection;
      uniform mat4 planeVP;
      `+s.fragmentShader.replace("#include <map_fragment>",`
      #include <map_fragment>
      float aggregate=texture2D(roughnessMap,vMapUv*.137).g;
      float patchiness=smoothstep(.38,.73,aggregate);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*texture2D(map,vMapUv.yx*.65).rgb,.48*patchiness);
      float pools=smoothstep(.535,.86,aggregate+.1*sin(dot(roadPoint.xz,vec2(6.4,4.2))));
      float wet=rain*(.27+.73*pools);
      diffuseColor.rgb*=vec3(9.4,8.25,7.8)*(.78+.42*aggregate)*(1.-.54*wet);
      `).replace("#include <roughnessmap_fragment>",`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(clamp(roughnessFactor,.57,.88),.105,wet);
      `).replace("#include <opaque_fragment>",`
      if(wet>.01 && abs(roadPoint.y-deckHeight)<.155){
        vec4 projected=planeVP*vec4(roadPoint,1.);
        vec2 q=projected.xy/max(.001,projected.w)*.5+.5;
        vec2 wobble=texture2D(normalMap,vMapUv+.025*clock).xy-.5;
        float edge=min(min(q.x,1.-q.x),min(q.y,1.-q.y));
        float f=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
        float weight=wet*(.082+.43*f)*smoothstep(0.,.04,edge)*(1.-smoothstep(.04,.155,abs(roadPoint.y-deckHeight)));
        outgoingLight=mix(outgoingLight,texture2D(reflection,q+wobble*vec2(.024,.11)).rgb,weight);
      }
      #include <opaque_fragment>`);
  };
  return m;
};
const WH = "#e8e8e2",
  YE = "#e6bd45";
const TYPES = {
  exp: { w: 1.32, slope: 0.08 },
  ramp: { w: 0.6, slope: 0.12 },
  ring: { w: 1.02, slope: 0.09 },
  art: { w: 0.82, slope: 0.1 },
  rural: { w: 0.54, slope: 0.1 },
  col: { w: 0.54, slope: 0.1 },
  street: { w: 0.42, slope: 0.1 },
};

for (const tier of Object.values(TYPES)) tier.w *= scale.roadMultiplier;

/* ================= ROAD NETWORK ================= */
function fromPoints(type, pts, extra = {}) {
  const s = [0];
  for (let i = 1; i < pts.length; i++)
    s[i] = s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return {
    type,
    ...TYPES[type],
    x: pts.map((p) => p[0]),
    z: pts.map((p) => p[1]),
    s,
    y: [],
    n: pts.length,
    len: s[s.length - 1],
    ...extra,
  };
}
function makeRoad(type, pts, closed = false, extra = {}) {
  const curve = new THREE.CatmullRomCurve3(
    pts.map((p) => new THREE.Vector3(p[0], 0, p[1])),
    closed,
    "centripetal",
  );
  const n = Math.max(2, Math.ceil(curve.getLength() / 0.8));
  return fromPoints(
    type,
    curve.getSpacedPoints(n).map((p) => [p.x, p.z]),
    extra,
  );
}
function posOn(r, s) {
  s = clamp(s, 0, r.len);
  let i = 1;
  while (i < r.n - 1 && r.s[i] < s) i++;
  const t = (s - r.s[i - 1]) / (r.s[i] - r.s[i - 1] || 1);
  return [lerp(r.x[i - 1], r.x[i], t), lerp(r.z[i - 1], r.z[i], t)];
}
function tangent(r, s) {
  const a = posOn(r, s - 0.8),
    b = posOn(r, s + 0.8),
    l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
}
function normal(r, i) {
  const a = Math.max(0, i - 1),
    b = Math.min(r.n - 1, i + 1);
  const dx = r.x[b] - r.x[a],
    dz = r.z[b] - r.z[a],
    l = Math.hypot(dx, dz) || 1;
  return [-dz / l, dx / l];
}
function intersect(a, i, b, j) {
  const ax = a.x[i],
    az = a.z[i],
    rx = a.x[i + 1] - ax,
    rz = a.z[i + 1] - az;
  const bx = b.x[j],
    bz = b.z[j],
    sx = b.x[j + 1] - bx,
    sz = b.z[j + 1] - bz;
  const den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-7) return null;
  const t = ((bx - ax) * sz - (bz - az) * sx) / den,
    u = ((bx - ax) * rz - (bz - az) * rx) / den;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return {
    t,
    u,
    x: ax + rx * t,
    z: az + rz * t,
    sa: lerp(a.s[i], a.s[i + 1], t),
    sb: lerp(b.s[j], b.s[j + 1], u),
    sin: Math.abs(den) / (Math.hypot(rx, rz) * Math.hypot(sx, sz) || 1),
  };
}
class SegHash {
  constructor(roads = []) {
    this.m = new Map();
    roads.forEach((r) => this.add(r));
  }
  add(r) {
    for (let j = 0; j < r.n - 1; j++) {
      const k = Math.floor((r.x[j] + r.x[j + 1]) / 10) * 10000 + Math.floor((r.z[j] + r.z[j + 1]) / 10);
      let c = this.m.get(k);
      if (!c) this.m.set(k, (c = []));
      c.push([r, j]);
    }
  }
  some(x, z, fn) {
    const i = Math.floor(x / 5),
      k = Math.floor(z / 5);
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        for (const [r, j] of this.m.get((i + a) * 10000 + k + b) || []) if (fn(r, j)) return true;
    return false;
  }
  near(x, z, pad, filter) {
    return this.some(
      x,
      z,
      (r, j) =>
        segDist(x, z, [r.x[j], r.z[j]], [r.x[j + 1], r.z[j + 1]]) < r.w / 2 + pad &&
        (!filter || filter(r, j)),
    );
  }
  crossings(r) {
    const out = [];
    for (let i = 0; i < r.n - 1; i++)
      this.some((r.x[i] + r.x[i + 1]) / 2, (r.z[i] + r.z[i + 1]) / 2, (o, j) => {
        if (o === r) return false;
        const hit = intersect(r, i, o, j);
        if (hit) out.push({ ...hit, o, j, i });
        return false;
      });
    return out;
  }
}

export const islands = [
  [-264, -48, 15, 34, "Cedar Sound", false],
  [-264, 55, 15, 35, "Drift Bay", true],
  [-113, -157, 38, 14, "Heron Reach", false],
  [132, -157, 45, 14, "Pearl Beach", true],
  [-193, 157, 34, 14, "Amber Strand", true],
  [-71, 157, 24, 14, "Beacon Isle", false],
].map(([x, z, rx, rz, label, beach]) => ({ x, z, rx, rz, label, beach }));
const W2 = (l) => {
  const pts = l.map(W);
  for (const end of [pts.length - 1, 0]) {
    const [x, z] = pts[end];
    if (Math.abs(x) < 240 && Math.abs(z) < 133) continue;
    const west = x < -240;
    const m = islands[west ? (z < 0 ? 0 : 1) : z < 0 ? (x < 36 ? 2 : 3) : x < -120 ? 4 : 5];
    // Spread approach ramps across the island in the same order as their mainland exits.
    const lateral = west ? z - m.z : x - m.x;
    const offset = lateral * (west ? 0.34 : 0.24);
    const u = m.x + (west ? 0 : offset),
      v = m.z + (west ? offset : 0);
    const dx = west ? -1 : 0,
      dz = west ? 0 : Math.sign(z);
    const ext = [
      [u - 3 * dx, v - 3 * dz],
      [u, v],
      [u + 2 * dx - dz * 1.5, v + 2 * dz + dx * 1.5],
      [u + 4 * dx, v + 4 * dz],
      [u + 2 * dx + dz * 1.5, v + 2 * dz - dx * 1.5],
      [u, v],
    ];
    if (end) pts.push(...ext);
    else pts.unshift(...ext.reverse());
  }
  return pts;
};
const exps = EXPRESSWAYS.map((e) => makeRoad("exp", W2(e.p), false, { id: e.id }));
const surface = [
  makeRoad("ring", W2(RING), true),
  ...ARTERIALS.map((a) => makeRoad("art", W2(a))),
  ...RURALS.map((a) => makeRoad("rural", W2(a))),
];
const ramps = [],
  zones = [],
  circles = [];
let locals = [];

function findCross(A, B) {
  const list = [];
  for (let i = 0; i < A.n - 1; i++)
    for (let j = 0; j < B.n - 1; j++) {
      if (Math.abs(A.x[i] - B.x[j]) > 2 || Math.abs(A.z[i] - B.z[j]) > 2) continue;
      const h = intersect(A, i, B, j);
      if (h && !list.some((o) => Math.abs(o.sa - h.sa) < 3)) list.push(h);
    }
  return list;
}

/* ================= INTERCHANGES ================= */
function buildInterchanges() {
  const RW = TYPES.ramp.w;
  // exact point beside a host road, for a local position (x along A, y along B)
  function port(A, B, hit, x, y) {
    const onA = Math.abs(x) > Math.abs(y),
      host = onA ? A : B;
    const s = (onA ? hit.sa : hit.sb) + (onA ? x : y);
    const t = tangent(host, s),
      side = tangent(onA ? B : A, onA ? hit.sb : hit.sa);
    const sg = Math.sign(onA ? y : x);
    let n = [-t[1], t[0]];
    if ((n[0] * side[0] + n[1] * side[1]) * sg < 0) n = [-n[0], -n[1]];
    const q = posOn(host, s),
      off = host.w / 2 + RW / 2 - 0.07;
    const out = Math.sign(onA ? x : y); // direction away from the crossing
    return { p: [q[0] + n[0] * off, q[1] + n[1] * off], out: [t[0] * out, t[1] * out], host };
  }
  function bezier(p0, p1, p2, p3, hosts, extra = {}) {
    const m = Math.ceil(Math.hypot(p3[0] - p0[0], p3[1] - p0[1]) / 0.4) + 12,
      pts = [];
    for (let i = 0; i <= m; i++) {
      const t = i / m,
        u = 1 - t;
      pts.push(
        [0, 1].map(
          (k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k],
        ),
      );
    }
    ramps.push(fromPoints("ramp", pts, { hosts, ...extra }));
  }
  const go = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k];
  // highway-to-highway ramp, tangent to both ends
  function link(A, B, hit, from, to, k, extra) {
    const a = port(A, B, hit, ...from),
      b = port(A, B, hit, ...to);
    bezier(a.p, go(a.p, a.out, -k), go(b.p, b.out, -k), b.p, [a.host, b.host], extra);
  }

  const off = TYPES.exp.w / 2 + RW / 2 - 0.07;
  for (const [kind, ia, ib] of INTERCHANGES) {
    const A = exps.find((r) => r.id === ia),
      B = exps.find((r) => r.id === ib),
      hit = findCross(A, B)[0];
    if (!hit) continue;
    zones.push({ x: hit.x, z: hit.z, r: 20 });
    const a = tangent(A, hit.sa),
      b = tangent(B, hit.sb);
    const loc = (x, y) => [hit.x + a[0] * x + b[0] * y, hit.z + a[1] * x + b[1] * y];

    for (const [i, j] of [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ]) {
      link(A, B, hit, [i * 32, j * off], [i * off, j * 32], 10);
      if (kind !== "clover") continue;
      const r = 4.5,
        c = r + off,
        local = [];
      for (let x = c - 4; x < c; x += 0.5) local.push([x, off]);
      for (let d = -90; d <= 180; d += 6)
        local.push([c + r * Math.cos((d * Math.PI) / 180), c + r * Math.sin((d * Math.PI) / 180)]);
      for (let y = c - 0.5; y >= c - 4; y -= 0.5) local.push([off, y]);
      const pts = local.map(([x, y]) => loc(x * i, y * j)),
        m = pts.length - 1;
      const s = port(A, B, hit, (c - 4) * i, off * 0.5 * j),
        e = port(A, B, hit, off * 0.5 * i, (c - 4) * j);
      const d0 = [s.p[0] - pts[0][0], s.p[1] - pts[0][1]],
        d1 = [e.p[0] - pts[m][0], e.p[1] - pts[m][1]];
      ramps.push(
        fromPoints(
          "ramp",
          pts.map((p, n) => [p[0] + lerp(d0[0], d1[0], n / m), p[1] + lerp(d0[1], d1[1], n / m)]),
          { hosts: [s.host, e.host] },
        ),
      );
    }
    if (kind === "stack") {
      let from = [-36, -off],
        to = [off, 36];
      for (let n = 0; n < 4; n++) {
        link(A, B, hit, from, to, 26, { level: n % 2 ? 3 : 2, center: hit, base: A });
        from = [-from[1], from[0]];
        to = [-to[1], to[0]];
      }
    }
  }

  // diamond junctions where expressways cross main roads
  const used = [];
  for (const E of exps)
    for (const R of surface) {
      if (R.type === "rural") continue;
      for (const hit of findCross(E, R)) {
        if (hit.sin < 0.7 || wAt(hit.x, hit.z) < 7) continue;
        if (
          zones.some((z) => Math.hypot(z.x - hit.x, z.z - hit.z) < z.r + 18) ||
          used.some((u) => Math.hypot(u.x - hit.x, u.z - hit.z) < 36)
        )
          continue;
        used.push(hit);
        const a = tangent(E, hit.sa);
        for (const i of [1, -1])
          for (const j of [1, -1]) {
            const s = port(E, R, hit, i * 14, j * 0.5),
              end = posOn(R, hit.sb + j * 5.5);
            if (wAt(...s.p) < 2 || wAt(...end) < 2) continue;
            bezier(s.p, go(s.p, s.out, -6), go(end, a, i * 4), end, [E, R]);
          }
      }
    }
}

/* ================= STREETS ================= */
function buildStreets() {
  const majorHash = new SegHash(surface);
  const dry = (x, z) =>
    wAt(x, z) > 1.2 &&
    !stationZone(x, z) &&
    hAt(x, z) < 5 &&
    !fields.some((p) => polyDist(x, z, p.poly) > -1) &&
    !zones.some((c) => Math.hypot(x - c.x, z - c.z) < c.r) &&
    Math.abs(x) < MW / 2 &&
    Math.abs(z) < MH / 2;
  const parallel = (x, z, dx, dz) =>
    majorHash.near(x, z, 0.8, (r, j) => {
      const tx = r.x[j + 1] - r.x[j],
        tz = r.z[j + 1] - r.z[j];
      return Math.abs(tx * dz - tz * dx) / (Math.hypot(tx, tz) * Math.hypot(dx, dz) || 1) < 0.4;
    });
  let cand = [];
  const collect = (type, pts) => {
    // split a polyline into valid runs
    let run = [];
    const flush = () => {
      if (run.length > 3) cand.push(fromPoints(type, run));
      run = [];
    };
    pts.forEach((p, i) => {
      const q = pts[i + 1] || pts[i - 1];
      dry(...p) && !parallel(p[0], p[1], q[0] - p[0], q[1] - p[1]) ? run.push(p) : flush();
    });
    flush();
  };
  const connectors = [];
  districtsW.forEach((d, di) => {
    const earlier = (x, z) => districtsW.slice(0, di).some((o) => polyDist(x, z, o.p) > 0.3);
    // perimeter collector road
    const ring = [];
    d.p.forEach((a, i) => {
      const b = d.p[(i + 1) % d.p.length],
        m = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.7);
      for (let k = 0; k < m; k++) ring.push([lerp(a[0], b[0], k / m), lerp(a[1], b[1], k / m)]);
    });
    ring.push(ring[0], ring[1]);
    const before = cand.length;
    collect("col", ring);
    const own = cand.slice(before);
    // link the district to the nearest main road if it does not already touch one
    if (own.length && !own.some((r) => majorHash.crossings(r).length)) {
      let best = 1e9,
        a,
        b;
      for (const r of own)
        for (let i = 0; i < r.n; i += 3)
          for (const m of surface)
            for (let j = 0; j < m.n; j += 3) {
              const q = Math.hypot(r.x[i] - m.x[j], r.z[i] - m.z[j]);
              if (q < best) {
                best = q;
                a = [r.x[i], r.z[i]];
                b = [m.x[j], m.z[j]];
              }
            }
      const ux = ((b[0] - a[0]) / best) * 0.2,
        uz = ((b[1] - a[1]) / best) * 0.2;
      connectors.push(
        makeRoad("col", [
          [a[0] - ux, a[1] - uz],
          [b[0] + ux, b[1] + uz],
        ]),
      );
    }
    // grid
    const ang = (d.a * Math.PI) / 180,
      ca = Math.cos(ang),
      sa = Math.sin(ang);
    const cx = d.p.reduce((s, p) => s + p[0], 0) / d.p.length,
      cz = d.p.reduce((s, p) => s + p[1], 0) / d.p.length;
    for (let dir = 0; dir < 2; dir++) {
      const step = dir ? d.s * 1.5 : d.s;
      for (let o = -70; o <= 70; o += step) {
        let run = [];
        const flush = () => {
          if (run.length > 3) collect("street", run);
          run = [];
        };
        for (let t = -70; t <= 70; t += 0.7) {
          let lx = dir ? o : t,
            lz = dir ? t : o;
          const ox = lx,
            oz = lz;
          lx += simplex(oz * 0.07, ox * 0.04 + di) * d.warp;
          lz += simplex(ox * 0.07 + di, oz * 0.04) * d.warp;
          const x = cx + lx * ca - lz * sa,
            z = cz + lx * sa + lz * ca;
          polyDist(x, z, d.p) > -0.9 && !earlier(x, z) ? run.push([x, z]) : flush();
        }
        flush();
      }
    }
  });
  // trim every local road to its first and last junction, so none ends in mid air
  const fixed = [...surface, ...connectors];
  for (let pass = 0; pass < 3; pass++) {
    const hash = new SegHash([...fixed, ...cand]),
      next = [];
    for (const r of cand) {
      const ss = hash.crossings(r).map((h) => h.sa);
      if (!ss.length) continue;
      const a = Math.min(...ss) - 0.16,
        b = Math.max(...ss) + 0.16;
      if (b - a < 1.5) continue;
      const pts = [posOn(r, a)];
      for (let i = 0; i < r.n; i++) if (r.s[i] > a + 0.05 && r.s[i] < b - 0.05) pts.push([r.x[i], r.z[i]]);
      pts.push(posOn(r, b));
      next.push(fromPoints(r.type, pts));
    }
    cand = next;
  }
  locals = [...connectors, ...cand];
}

/* ================= HEIGHTS OF ROADS ================= */
function flatten(r) {
  const base = r.x.map((x, i) => hAt(x, r.z[i]));
  const sm = base.map((_, i) => {
    let s = 0,
      c = 0;
    for (let k = Math.max(0, i - 8); k <= Math.min(r.n - 1, i + 8); k++) {
      s += base[k];
      c++;
    }
    return Math.max(0.3, s / c);
  });
  const inner = r.w / 2 + 0.7,
    outer = inner + 1.3;
  for (let n = 0; n < r.n; n++) {
    const ci = Math.round((r.x[n] / MW + 0.5) * NX),
      cj = Math.round((r.z[n] / MH + 0.5) * NZ),
      R = Math.ceil(outer * 1.6);
    for (let j = Math.max(0, cj - R); j <= Math.min(NZ, cj + R); j++)
      for (let i = Math.max(0, ci - R); i <= Math.min(NX, ci + R); i++) {
        const k = j * (NX + 1) + i;
        if (water[k] < 0.7) continue;
        const t = smooth(
          outer,
          inner,
          Math.hypot((i / NX - 0.5) * MW - r.x[n], (j / NZ - 0.5) * MH - r.z[n]),
        );
        if (t > 0) height[k] = lerp(height[k], sm[n], t * 0.9);
      }
  }
}
function yNear(r, x, z) {
  let best = 1e9,
    y = 0;
  for (let k = 0; k < r.n; k++) {
    const d = Math.hypot(r.x[k] - x, r.z[k] - z);
    if (d < best) {
      best = d;
      y = r.y[k];
    }
  }
  return y;
}
function solve(r, solved) {
  r.ground = r.x.map((x, i) => groundAt(x, r.z[i]) + LIFT);
  r.y = r.ground.slice();
  if (STAGE < 4) return;
  const need = (i, v) => {
    r.y[i] = Math.max(r.y[i], v);
  };
  for (let i = 0; i < r.n; i++) {
    if (wAt(r.x[i], r.z[i]) < 1) need(i, BRIDGE_Y);
    const track = railAt(r.x[i], r.z[i], r.w * 0.5 + 0.65);
    if (track) need(i, track.y + (track.station ? 1.23 : 0.72));
  }
  if (r.type !== "street" && r.type !== "col") {
    if (r.hosts) [0, r.n - 1].forEach((i, e) => need(i, yNear(r.hosts[e], r.x[i], r.z[i])));
    if (r.level) {
      const base = yNear(r.base, r.center.x, r.center.z);
      for (let i = 0; i < r.n; i++)
        if (Math.hypot(r.x[i] - r.center.x, r.z[i] - r.center.z) < 10) need(i, base + r.level * CLEAR);
    }
    if (r.type === "exp")
      for (const h of solved.crossings(r)) {
        const top = lerp(h.o.y[h.j], h.o.y[h.j + 1], h.u) + CLEAR,
          half = h.o.w / 2 / Math.max(0.35, h.sin) + 0.9;
        for (let k = 0; k < r.n; k++) if (Math.abs(r.s[k] - h.sa) < half) need(k, top);
      }
  }
  const relax = (i, j) => need(i, r.y[j] - r.slope * Math.abs(r.s[i] - r.s[j]));
  for (let i = 1; i < r.n; i++) relax(i, i - 1);
  for (let i = r.n - 2; i >= 0; i--) relax(i, i + 1);
  for (let pass = 0; pass < 6; pass++)
    for (let i = 1; i < r.n - 1; i++)
      r.y[i] = Math.max(r.ground[i], (r.y[i - 1] + 2 * r.y[i] + r.y[i + 1]) / 4);
}

/* ================= ROAD MESHES ================= */
// drawing order: all edges first, then asphalt by rank, then markings
const RANK = { street: 1, col: 1, rural: 1, art: 2, ramp: 3, ring: 4, exp: 5 };
const casing = new Batch(),
  fills = [0, 1, 2, 3, 4, 5].map(() => new Batch());
const marks = {
  street: new Batch(),
  col: new Batch(),
  rural: new Batch(),
  ramp: new Batch(),
  exp: new Batch(),
  ring: new Batch(),
  art: new Batch(),
};
const concrete = new Batch(),
  barrier = new Batch(),
  pillars = [];
let allRoads = new SegHash();

function disc(batch, x, z, radius, y) {
  const at = (k) => {
    const px = x + Math.cos((k / 12) * Math.PI * 2) * radius,
      pz = z + Math.sin((k / 12) * Math.PI * 2) * radius;
    return [px, y === undefined ? groundAt(px, pz) + LIFT : y, pz];
  };
  const mid = [x, y === undefined ? groundAt(x, z) + LIFT : y, z];
  for (let k = 0; k < 12; k++) batch.tri(mid, at(k + 1), at(k));
}
const raise = (p, d) => [p[0], p[1] + d, p[2]];

function emit(r) {
  // Carry the pavement under dropped kerbs so the footpath spans each approach.
  const footpath = r.type === "street" || r.type === "col" || r.type === "art";
  const shoulder = r.w / 2 + (footpath ? 0.184 : 0.07);
  const rank = RANK[r.type],
    h = r.w / 2,
    top = 0.015 + rank * 0.006;
  const elevated = (i) => r.y[i] - r.ground[i] > 0.18 || wAt(r.x[i], r.z[i]) < 0.3;
  const across = (i, half) => {
    const [nx, nz] = normal(r, i);
    return [1, 0, -1].map((k) => {
      const x = r.x[i] + nx * half * k,
        z = r.z[i] + nz * half * k;
      return [x, r.y[i], z];
    });
  };
  const strip = (batch, a, b, dy, v0, v1) => {
    // World-space asphalt and the markings share the same two outer
    // edges. Their centre samples are collinear and carry no extra data.
    batch.quad(raise(a[0],dy),raise(b[0],dy),raise(a[2],dy),raise(b[2],dy),v0,v1);
  };
  const merged = (p, pad) =>
    allRoads.near(
      p[0],
      p[2],
      pad,
      (o, j) => o !== r && RANK[o.type] >= rank && Math.abs(o.y[j] - p[1]) < 0.2,
    );

  for (let i = 0; i < r.n - 1; i++) {
    const wet = wAt(r.x[i], r.z[i]) < 0.3;
    if (STAGE < 4 && wet) continue;
    const a = across(i, h),
      b = across(i + 1, h);
    strip(casing, across(i, shoulder), across(i + 1, shoulder), footpath ? 0.015 : 0, 0, 1);
    strip(fills[rank], a, b, top, 0, 1);
    if (marks[r.type] && !merged(a[1], r.w * 0.4)) {
      marks[r.type].quad(
        raise(a[0], top + 0.004),
        raise(b[0], top + 0.004),
        raise(a[2], top + 0.004),
        raise(b[2], top + 0.004),
        r.s[i] / 3,
        r.s[i + 1] / 3,
      );
    }
    if (STAGE >= 4 && (elevated(i) || elevated(i + 1))) {
      for (const k of [0, 2]) {
        const p = a[k],
          q = b[k];
        concrete.quad(p, q, raise(p, -0.18), raise(q, -0.18));
        if (!merged(p, 0.03)) barrier.quad(raise(p, 0.13), raise(q, 0.13), p, q);
      }
      concrete.quad(raise(a[2], -0.18), raise(b[2], -0.18), raise(a[0], -0.18), raise(b[0], -0.18));
    }
  }
  if (r.type === "ramp") return;
  // round caps at ends and sharp corners close any gaps
  for (let i = 0; i < r.n; i++) {
    let cap = i === 0 || i === r.n - 1;
    if (!cap) {
      const ax = r.x[i] - r.x[i - 1],
        az = r.z[i] - r.z[i - 1],
        bx = r.x[i + 1] - r.x[i],
        bz = r.z[i + 1] - r.z[i];
      cap = (ax * bx + az * bz) / (Math.hypot(ax, az) * Math.hypot(bx, bz) || 1) < 0.93;
    }
    if (!cap || elevated(i)) continue;
    disc(casing, r.x[i], r.z[i], shoulder);
    disc(fills[rank], r.x[i], r.z[i], h, groundAt(r.x[i], r.z[i]) + LIFT + top);
  }
}
function placePillars(r) {
  let next = 1.5;
  for (let i = 1; i < r.n - 1; i++) {
    if (r.s[i] < next) continue;
    const x = r.x[i],
      z = r.z[i],
      top = r.y[i] - 0.18,
      foot = hAt(x, z),
      size = r.w * 0.18;
    if (top - foot < 0.3 || railAt(x, z, 0.45)) continue;
    if (allRoads.near(x, z, size + 0.08, (o, j) => o !== r && o.y[j] < r.y[i] - 0.2)) continue;
    pillars.push([x, foot - 0.2, z, size, top - foot + 0.2]);
    next = r.s[i] + 3.2;
  }
}
// finer sampling so ribbons follow the terrain
function refine(r, map) {
  const pts = [[r.x[0], r.z[0]]];
  for (let i = 1; i < r.n; i++) {
    const m = Math.max(1, Math.ceil((r.s[i] - r.s[i - 1]) / 0.5));
    for (let k = 1; k <= m; k++) pts.push([lerp(r.x[i - 1], r.x[i], k / m), lerp(r.z[i - 1], r.z[i], k / m)]);
  }
  const out = fromPoints(r.type, pts, {
    id: r.id,
    level: r.level,
    center: r.center,
    hosts: r.hosts && r.hosts.map((h) => map.get(h)),
    base: r.base && map.get(r.base),
  });
  map.set(r, out);
  return out;
}

function addRoads(prepareRail) {
  buildInterchanges();
  buildStreets();
  for (const [x, z] of ROUNDABOUTS.map(W)) {
    if (zones.some((c) => Math.hypot(x - c.x, z - c.z) < c.r)) continue;
    circles.push({ x, z });
  }
  const rounds = circles.map((c) =>
    makeRoad(
      "art",
      [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [
        c.x + Math.cos((k * Math.PI) / 4) * 1.5,
        c.z + Math.sin((k * Math.PI) / 4) * 1.5,
      ]),
      true,
    ),
  );
  const map = new Map();
  const main = exps.map((r) => refine(r, map));
  const ground = [...surface, ...rounds].map((r) => refine(r, map));
  const local = locals.map((r) => refine(r, map));
  const links = (STAGE >= 4 ? ramps : []).map((r) => refine(r, map));
  for (const r of [...local, ...ground, ...main]) flatten(r);

  prepareRail();
  formRailbed();
  const solved = new SegHash(),
    list = [];
  for (const r of [...ground, ...local, ...main, ...links]) {
    solve(r, solved);
    solved.add(r);
    list.push(r);
  }
  allRoads = solved;
  // Fort Calder / Jade Bus Garage stack: avoid sub-vehicle gaps between ramps.
  separateRampDecks(list,solved,{x:70.5954,z:-40.3354,radius:13});
  roads.push(...list);
  list.forEach(emit);
  if (STAGE >= 4) list.forEach(placePillars);

  const flat = roadFinish;
  casing.mesh(flat("#a3a39b", 0));
  ["", "#525961", "#555a60", "#565d63", "#575c63", "#474e56"].forEach((c, i) => {
    if (c) fills[i].mesh(flat(c, i));
  });
  const lines = {};
  for (const k in marks) {
    const split = k === "art" || k === "col" || k === "ring",
      exp = k === "exp";
    const inset = split ? 0.094 : exp ? 0.054 : 0.036;
    const width = exp ? 1.45 : split ? 2.1 : 2.6;
    lines[k] = [
      [0.5 - inset, width, YE],
      [0.5 + inset, width, YE],
      [0.032, width, WH],
      [0.968, width, WH],
    ];
    const lanes = exp ? [0.185, 0.33] : [0.24];
    if (k !== "street" && k !== "rural" && k !== "ramp")
      for (const t of lanes) lines[k].push([t, width, WH, 1], [1 - t, width, WH, 1]);
  }
  for (const k in marks) {
    const mat = roadMat(roadTexture("rgba(0,0,0,0)", lines[k]));
    mat.userData.lanePaint=true;
    mat.alphaTest = 0.25;
    mat.polygonOffsetUnits = -32;
    marks[k].mesh(mat);
  }
  const conc = new THREE.MeshLambertMaterial({ color: "#8c8b84", side: THREE.DoubleSide });
  concrete.mesh(conc, true);
  barrier.mesh(new THREE.MeshLambertMaterial({ color: "#d8d6cc", side: THREE.DoubleSide }), true);
  if (pillars.length) {
    const g = new THREE.CylinderGeometry(1, 1, 1, 6).translate(0, 0.5, 0);
    const im = new THREE.InstancedMesh(g, conc, pillars.length),
      o = new THREE.Object3D();
    pillars.forEach(([x, y, z, s, h], i) => {
      o.position.set(x, y, z);
      o.scale.set(s, h, s);
      o.updateMatrix();
      im.setMatrixAt(i, o.matrix);
    });
    im.castShadow = true;
    scene.add(im);
  }
  const island = new Batch();
  for (const c of circles) disc(island, c.x, c.z, 0.77, groundAt(c.x, c.z) + LIFT + 0.042);
  island.mesh(flat("#4f7038", 8));
}

/* ================= AIRFIELDS ================= */
function addAirports() {
  const taxi = new Batch(),
    apron = new Batch(),
    yellow = new Batch();
  const strip = (b, p, q, w, y) => {
    const dx = q[0] - p[0],
      dz = q[1] - p[1],
      l = Math.hypot(dx, dz),
      nx = ((-dz / l) * w) / 2,
      nz = ((dx / l) * w) / 2;
    b.quad(
      [p[0] + nx, y, p[1] + nz],
      [q[0] + nx, y, q[1] + nz],
      [p[0] - nx, y, p[1] - nz],
      [q[0] - nx, y, q[1] - nz],
      0,
      l / 6,
    );
  };
  for (const a of airportsW) {
    a.runways.forEach(([p, q], ri) => {
      const y = AIR_Y + 0.023 + ri * 0.004;
      const length = Math.hypot(q[0] - p[0], q[1] - p[1]),
        angle = Math.atan2(q[0] - p[0], q[1] - p[1]);
      const cv = document.createElement("canvas");
      cv.width = 384;
      cv.height = 4096;
      const ctx = cv.getContext("2d");
      ctx.fillStyle = "#454649";
      ctx.fillRect(0, 0, 384, 4096);
      for (let j = 0; j < 4096; j += 8) {
        ctx.fillStyle = j % 24 ? "#ffffff09" : "#00000019";
        ctx.fillRect(0, j, 384, 1);
      }
      ctx.fillStyle = "#faf7ec";
      for (const x of [12, 366]) ctx.fillRect(x, 0, 6, 4096);
      for (let j = 330; j < 3780; j += 126) ctx.fillRect(188, j, 8, 63);
      for (let e = 0; e < 2; e++) {
        ctx.save();
        if (e) {
          ctx.translate(384, 4096);
          ctx.rotate(Math.PI);
        }
        for (let i = 0; i < 12; i++) ctx.fillRect(34 + i * 27, 3946, 17, 118);
        ctx.font = "bold 134px Arial";
        ctx.textAlign = "center";
        ctx.fillText(
          String(Math.round((360 + (angle * 180) / Math.PI + 180 * e) / 10) % 36 || 36).padStart(2, "0"),
          192,
          3898,
        );
        for (let i = 0; i < 5; i++)
          for (const side of [-1, 1]) {
            const w = i === 1 ? 48 : 24;
            ctx.fillRect(192 + side * 92 - w / 2, 3632 - i * 145, w, 89);
          }
        ctx.restore();
      }
      const texture = new THREE.CanvasTexture(cv);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 8;
      const asphalt = new THREE.Mesh(
        new THREE.PlaneGeometry(2.8, length).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ map: texture, roughness: 0.73 }),
      );
      asphalt.position.set((p[0] + q[0]) / 2, y, (p[1] + q[1]) / 2);
      asphalt.rotation.y = angle + Math.PI;
      asphalt.receiveShadow = true;
      scene.add(asphalt);
    });
    a.taxi.forEach(([p, q]) => strip(taxi, p, q, 1.1, AIR_Y + 0.015));
    for (const q of a.aprons) {
      const y = AIR_Y + 0.002,
        v = q.map(([x, z]) => [x, y, z]);
      apron.tri(v[0], v[2], v[1]);
      apron.tri(v[0], v[3], v[2]);
      for (let t = 0.08; t < 0.95; t += 0.11) {
        const m = (a0, a1) => [lerp(a0[0], a1[0], t), lerp(a0[1], a1[1], t)];
        const s = m(q[0], q[1]),
          e = m(q[3], q[2]);
        strip(yellow, s, [lerp(s[0], e[0], 0.65), lerp(s[1], e[1], 0.65)], 0.14, y + 0.015);
      }
      q.forEach((p, i) => strip(yellow, p, q[(i + 1) % 4], 0.14, y + 0.02));
    }
  }
  taxi.mesh(roadMat(roadTexture("#737576", [[0.5, 3, YE]])));
  apron.mesh(new THREE.MeshLambertMaterial({ color: "#b6b7b0", side: THREE.DoubleSide }));

  yellow.mesh(new THREE.MeshLambertMaterial({ color: YE, side: THREE.DoubleSide }));
}

/* ================= MERGING + POLE LIGHTS ================= */

// 1. Slow-down / speed-up lanes: each ramp end runs along the highway and tapers into it
function taperRamp(r) {
  const pts = r.x.map((x, i) => [x, r.z[i]]);
  r.hosts.forEach((h, end) => {
    if (h.type !== "exp") return;
    const p = end ? pts[pts.length - 1] : pts[0];
    const q = end ? pts[pts.length - 2] : pts[1];
    let best = 1e9,
      s0 = 0;
    for (let i = 0; i < h.n; i++) {
      const d = Math.hypot(h.x[i] - p[0], h.z[i] - p[1]);
      if (d < best) {
        best = d;
        s0 = h.s[i];
      }
    }
    const t0 = tangent(h, s0),
      c = posOn(h, s0);
    const dir = (p[0] - q[0]) * t0[0] + (p[1] - q[1]) * t0[1] >= 0 ? 1 : -1;
    const off0 = (p[0] - c[0]) * -t0[1] + (p[1] - c[1]) * t0[0];
    const off1 = Math.sign(off0) * (h.w / 2 - r.w / 2 - 0.04);
    const lane = [];
    for (let k = 1; k <= 20; k++) {
      const s = s0 + dir * k * 0.45;
      if (s < 0 || s > h.len) break;
      const a = posOn(h, s),
        t = tangent(h, s),
        off = lerp(off0, off1, smooth(0.15, 1, k / 20));
      lane.push([a[0] - t[1] * off, a[1] + t[0] * off]);
    }
    if (end) pts.push(...lane);
    else pts.unshift(...lane.reverse());
  });
  return fromPoints("ramp", pts, {
    hosts: r.hosts,
    id: r.id,
    level: r.level,
    center: r.center,
    base: r.base,
  });
}
const baseInterchanges = buildInterchanges;
buildInterchanges = () => {
  baseInterchanges();
  ramps.forEach((r, i) => (ramps[i] = taperRamp(r)));
};

// 2. Merge lanes sit at exactly the same height as the highway
const baseSolve = solve;
solve = (r, solved) => {
  baseSolve(r, solved);
  if (r.type !== "ramp" || !r.hosts || STAGE < 4) return;
  for (const h of r.hosts) {
    if (h.type !== "exp") continue;
    for (let i = 0; i < r.n; i++) {
      if (Math.min(r.s[i], r.len - r.s[i]) > 12) continue;
      let best = 1e9,
        k = 0;
      for (let j = 0; j < h.n; j++) {
        const d = Math.hypot(h.x[j] - r.x[i], h.z[j] - r.z[i]);
        if (d < best) {
          best = d;
          k = j;
        }
      }
      if (best < (h.w + r.w) / 2 + 0.1) r.y[i] = Math.max(r.ground[i], h.y[k]);
    }
  }
  const relax = (i, j) => (r.y[i] = Math.max(r.y[i], r.y[j] - r.slope * Math.abs(r.s[i] - r.s[j])));
  for (let i = 1; i < r.n; i++) relax(i, i - 1);
  for (let i = r.n - 2; i >= 0; i--) relax(i, i + 1);
};

// 3. No barrier across a lane a vehicle has to cross
const covered = (p) =>
  allRoads.some(
    p[0],
    p[2],
    (o, j) =>
      segDist(p[0], p[2], [o.x[j], o.z[j]], [o.x[j + 1], o.z[j + 1]]) < o.w / 2 - 0.02 &&
      Math.abs(o.y[j] - p[1]) < 0.3,
  );
const addBarrier = barrier.quad.bind(barrier);
barrier.quad = (a, b, c, d) => {
  if (!covered(c) && !covered(d)) addBarrier(a, b, c, d);
};

// 4. Highway, ring and ramps share one asphalt colour
for (const i of [3, 4, 5])
  fills[i].mesh = function (mat) {
    mat.color.set("#8a8d90");
    Batch.prototype.mesh.call(this, mat);
  };

// 5. Rounded turning curves at ground junctions
function addTurns() {
  const roads = new Set();
  allRoads.m.forEach((cell) => cell.forEach(([r]) => roads.add(r)));
  const edge = new Batch(),
    fill = [null, new Batch(), new Batch()],
    done = new Set();
  for (const A of roads) {
    done.add(A);
    if (RANK[A.type] > 2) continue;
    for (const h of allRoads.crossings(A)) {
      const B = h.o;
      if (done.has(B) || RANK[B.type] > 2 || h.sin < 0.35) continue;
      if (A.y[h.i] - A.ground[h.i] > 0.1 || B.y[h.j] - B.ground[h.j] > 0.1) continue;
      const rank = Math.min(RANK[A.type], RANK[B.type]),
        radius = rank > 1 ? 0.65 : 0.35;
      const ta = tangent(A, h.sa),
        tb = tangent(B, h.sb);
      for (const i of [1, -1])
        for (const j of [1, -1]) {
          const u = [ta[0] * i, ta[1] * i],
            v = [tb[0] * j, tb[1] * j];
          const angle = Math.acos(clamp(u[0] * v[0] + u[1] * v[1], -1, 1));
          const t = radius / Math.tan(angle / 2),
            ku = B.w / 2 / h.sin,
            kv = A.w / 2 / h.sin;
          const reachA = h.sa + i * (ku + t * 0.6),
            reachB = h.sb + j * (kv + t * 0.6);
          if (reachA < 0 || reachA > A.len || reachB < 0 || reachB > B.len) continue;
          const c = [h.x + u[0] * ku + v[0] * kv, h.z + u[1] * ku + v[1] * kv];
          const l = Math.hypot(u[0] + v[0], u[1] + v[1]),
            bis = [(u[0] + v[0]) / l, (u[1] + v[1]) / l];
          const arc = (n) => {
            const f = n / 8,
              g = 1 - f;
            return [0, 1].map(
              (k) => g * g * (c[k] + u[k] * t) + 2 * g * f * c[k] + f * f * (c[k] + v[k] * t),
            );
          };
          const at = (p, dy) => [p[0], groundAt(p[0], p[1]) + LIFT + dy, p[1]];
          const out = (p) => [p[0] + bis[0] * 0.07, p[1] + bis[1] * 0.07];
          for (let n = 0; n < 8; n++) {
            fill[rank].tri(
              at(c, 0.016 + rank * 0.006),
              at(arc(n), 0.016 + rank * 0.006),
              at(arc(n + 1), 0.016 + rank * 0.006),
            );
            edge.tri(at(c, 0.002), at(out(arc(n)), 0.002), at(out(arc(n + 1)), 0.002));
          }
        }
    }
  }
  const mat = roadFinish;
  edge.mesh(mat("#a3a39b", 0));
  fill[1].mesh(mat("#525961", 1));
  fill[2].mesh(mat("#555a60", 2));
}

// 6. Seven street light types, from the street-lamp reference
function addPoles() {
  const spots = LAMP_KEYS.map(() => []);
  const put = (type, x, y, z, dx = 1, dz = 0) => {
    lights.push([x, y, z, type]);
    if(!developer)solids.insert(x,y+.12,z,.045,.24,.045);
    spots[type - 1].push([x, y - 0.03, z, Math.atan2(-dz, dx)]);
  };

  const roads = new Set();
  allRoads.m.forEach((cell) => cell.forEach(([r]) => roads.add(r)));
  const gap = { exp: 7, ramp: 5, ring: 6, art: 6, rural: 9, col: 5, street: 5 };
  // Modern family: classic, disc, saucer, cone, rings. Heritage twins and the
  // candelabra hold the boulevards, as in the reference street.
  const modern = [3, 4, 5, 6, 7];
  let serial = 0;
  for (const r of roads) {
    if (r.type === "art" && r.len < 12) continue; // roundabouts
    let next = 1.5,
      n = 0;
    for (let i = 1; i < r.n - 1; i++) {
      if (r.s[i] < next) continue;
      next = r.s[i] + gap[r.type];
      n++;
      const wet = wAt(r.x[i], r.z[i]) < 0.3,
        high = r.y[i] - r.ground[i] > 0.18;
      const median = r.type === "exp" && n % 2 === 0 && !wet;
      const [nx, nz] = normal(r, i),
        side = n % 4 < 2 ? 1 : -1;
      const off = median ? 0 : side * (r.w / 2 + (wet || high ? -0.04 : 0.14));
      const x = r.x[i] + nx * off,
        z = r.z[i] + nz * off;
      const y = wet || high ? r.y[i] : groundAt(x, z) + LIFT;
      if (allRoads.near(x, z, 0.08, (o, j) => o !== r && Math.abs(o.y[j] - y) < 0.5)) continue;
      const type = wet
        ? 6
        : median
          ? 2
          : r.type === "exp"
            ? 1
            : r.type === "art" && r.len > 150
              ? 1
              : high
                ? 3
                : r.type === "ring"
                  ? 4
                  : r.type === "ramp"
                    ? 5
                    : r.type === "rural"
                      ? 6
                      : modern[(n + serial) % modern.length];
      put(type, x, y, z, -nx * side, -nz * side);
    }
    serial++;
  }
  for (const c of zones) {
    // candelabra at interchanges, standing in for the old high masts
    let count = 0;
    for (let k = 0; k < 24 && count < 4; k++) {
      const a = k * 2.4,
        d = 6 + (k % 4) * 3,
        x = c.x + Math.cos(a) * d,
        z = c.z + Math.sin(a) * d;
      if (wAt(x, z) < 1 || allRoads.near(x, z, 0.4)) continue;
      put(2, x, hAt(x, z), z);
      count++;
    }
  }
  for (const c of circles) put(2, c.x, groundAt(c.x, c.z) + 0.15, c.z);
  for (const poly of [...portsW, ...piersW]) {
    // harbour lamps, turned to face the quay
    const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length,
      cz = poly.reduce((s, p) => s + p[1], 0) / poly.length;
    let walked = 0;
    poly.forEach((a, i) => {
      const b = poly[(i + 1) % poly.length],
        len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (; walked < len; walked += 6) {
        const px = lerp(a[0], b[0], walked / len),
          pz = lerp(a[1], b[1], walked / len);
        const d = Math.hypot(cx - px, cz - pz) || 1;
        const x = px + ((cx - px) / d) * 0.35,
          z = pz + ((cz - pz) / d) * 0.35;
        if (!allRoads.near(x, z, 0.15))
          put(4, x, Math.max(0.3, hAt(x, z)), z, (px - x) / 0.35, (pz - z) / 0.35);
      }
      walked -= len;
    });
  }

  const o = new THREE.Object3D();
  LAMP_KEYS.forEach((key, t) => {
    if (!spots[t].length) return;
    for (const [mat, geo] of Object.entries(lampGeometry(key))) {
      const im = new THREE.InstancedMesh(geo, LAMP_MATERIALS[mat], spots[t].length);
      spots[t].forEach(([x, y, z, a], i) => {
        o.position.set(x, y, z);
        o.rotation.set(0, a, 0);
        o.scale.setScalar(LAMP_SCALE);
        o.updateMatrix();
        im.setMatrixAt(i, o.matrix);
      });
      im.castShadow = mat === "metal" || mat === "silver";
      im.receiveShadow = true;
      stream(im, 34, "Lamps " + key + " " + mat);
      scene.add(im);
    }
  });
}

const baseAirports = addAirports;
addAirports = () => {
  baseAirports();
  addPoles();
};

const roads = [];
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
let railAt = () => null,
  stationZone = () => false;
function formRailbed() {
  for (let j = 0; j <= NZ; j++)
    for (let i = 0; i <= NX; i++) {
      const k = j * (NX + 1) + i,
        x = (i / NX - 0.5) * MW,
        z = (j / NZ - 0.5) * MH;
      if (water[k] < 0.1) continue;
      const pt = railAt(x, z, 1.35);
      if (!pt) continue;
      const d = Math.hypot(x - pt.x, z - pt.z);
      const amount = smooth(pt.station ? 2.45 : 1.94, pt.station ? 1.7 : 1.23, d);
      height[k] = lerp(height[k], pt.y - 0.047, amount);
      forest[k] = 0;
    }
}
export function buildTerrain(prepareRail, trackAt, nearStation) {
  buildHeights();
  railAt = trackAt;
  stationZone = nearStation;
  addRoads(prepareRail);
  addTurns();
  sculpt(height,water,waterZones,colors,forest,dune,NX,NZ,MW,MH);

  addWater();
  addAirports();
  renderer.shadowMap.needsUpdate = true;
}
export function street(x, z) {
  let y = Math.max(0, groundAt(x, z));
  allRoads.near(x, z, 0.184, (r, i) => {
    const dx = r.x[i + 1] - r.x[i],
      dz = r.z[i + 1] - r.z[i];
    const t = clamp(((x - r.x[i]) * dx + (z - r.z[i]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const u = Math.hypot(x - r.x[i] - dx * t, z - r.z[i] - dz * t) - r.w * 0.5;
    if (u <= 0 || r.sidewalk?.[i])
      y = Math.max(y, lerp(r.y[i], r.y[i + 1], t) + 0.015 + RANK[r.type] * 0.006 + (u > 0 ? 0.0145 : 0));
    return false;
  });
  return y;
}
export const sandy = (x, z) => wAt(x, z) > 0 && sample(dune, x, z) > 0.5;
export const highwayBuffer = (x, z, crown = 0) =>
  allRoads.near(x, z, 1.15 + crown, (r) => r.type === "exp" || r.type === "ring" || r.type === "ramp");
export const wooded = (x, z) => sample(forest, x, z) > 0.5;
export {
  scene,
  renderer,
  uniforms,
  roads,
  groundAt,
  hAt,
  wAt,
  allRoads,
  districtsW,
  fields,
  sun,
  portsW,
  piersW,
  beachesW,
  lakesW,
  zones,
  circles,
  polyDist,
  lineDist,
  segDist,
  HILLS,
  W,
  simplex,
  rand,
  clamp,
};
