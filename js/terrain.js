import * as THREE from "three";
const STAGE = 5;
export const MW = 576,
  MH = 362,
  NX = 864,
  NZ = 544,
  UNITS_PER_KM = 480 / 32.9;
const CLEAR = 0.7,
  BRIDGE_Y = 0.8,
  AIR_Y = 0.7,
  LIFT = 0.07;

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
    p: P(`-20,212 90,232 188,222 262,242 330,215 385,176 440,139 500,123 582,118 660,112 722,98 790,55 845,-20`),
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
  districtsW = DISTRICTS.map((d) => ({ ...d, p: d.p.map(W) }));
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
const height = new Float32Array(COUNT),
  water = new Float32Array(COUNT),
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
      let wd = Math.min(polyDist(jx, jz, coastW), -polyDist(x, z, harbourW));
      let pier = -1e9,
        port = -1e9;
      for (const p of piersW) pier = Math.max(pier, polyDist(x, z, p));
      wd = Math.max(wd, pier);
      for (const r of riversW) wd = Math.min(wd, lineDist(x + fbm(x * 0.15, z * 0.15, 2), z, r.p) - r.w);
      for (const l of lakesW) wd = Math.min(wd, -polyDist(x, z, l));
      for (const p of portsW) port = Math.max(port, polyDist(x, z, p));
      wd = Math.min(
        wd,
        225 + jx + 11 * fbm(z * 0.019 + 3, x * 0.012, 4) + 4 * Math.sin(z * 0.041),
        122 - Math.abs(jz) + 10 * fbm(x * 0.014 + 13, z * 0.017, 4) + 4 * Math.sin(x * 0.034 + z * 0.017),
      );
      if (Math.abs(z) > 103 || x < -205)
        for (const m of islands) {
          const dx = (jx - m.x) / m.rx,
            dz = (jz - m.z) / m.rz;
          if (Math.abs(dx) < 4.6 && Math.abs(dz) < 4.6)
            wd = Math.max(wd, 10 * (1 - Math.hypot(dx, dz)) + simplex(x * 0.19, z * 0.17) * 2);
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
      if (beach > 0.5 && wd < 3.6) {
        tmp.copy(COL.sand);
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
sun.position.set(-220, 240, -70);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -285, right: 285, top: 285, bottom: -285, near: 50, far: 700 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.025;
scene.add(sun);

function addTerrain() {
  // Reclaim the highway setbacks as planted embankments, after the interchange solver has run.
  for (let i = 0; i < COUNT; i++) {
    const x = ((i % (NX + 1)) / NX - 0.5) * MW,
      z = (Math.floor(i / (NX + 1)) / NZ - 0.5) * MH;
    if (water[i] > 1.2 && zones.some((p) => Math.hypot(p.x - x, p.z - z) < p.r)) {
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
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, map }));
  m.receiveShadow = m.castShadow = true;
  scene.add(m);
}

/* ================= WATER ================= */
const uniforms = {
  waterVP: { value: new THREE.Matrix4() },
  waterImage: { value: null },
  waterMix: { value: 0 },
  time: { value: 0 },
  dark: { value: 0 },
  dist: { value: null },
  haze: { value: HAZE },
  fog: { value: FOG },
  shallow: { value: C("#2f9c9c") },
  mid: { value: C("#1d5f82") },
  deep: { value: C("#123456") },
};
function addWater() {
  const data = new Uint8Array(COUNT);
  for (let k = 0; k < COUNT; k++) data[k] = clamp((4 - water[k]) / 36, 0, 1) * 255;
  const tex = new THREE.DataTexture(data, NX + 1, NZ + 1, THREE.RedFormat);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  uniforms.dist.value = tex;
  const f = (n) => n.toFixed(1);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform float time; varying vec3 vP;
      void main(){
        vec4 p = modelMatrix * vec4(position,1.);
        p.y += (sin(p.x*.9+time*1.3)+sin(p.z*1.2-time))*.012;
        vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: `
      uniform sampler2D waterImage; uniform mat4 waterVP; uniform float waterMix;
 uniform float time, fog, dark; uniform sampler2D dist; uniform vec3 shallow, mid, deep, haze; varying vec3 vP;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+1.),f.x), f.y); }
      void main(){
        vec2 uv = (vP.xz/vec2(${f(MW)},${f(MH)})+.5)*vec2(${f(NX)}/${f(NX + 1)},${f(NZ)}/${f(NZ + 1)})+vec2(.5/${f(NX + 1)},.5/${f(NZ + 1)});
        float d = texture2D(dist,uv).r*36.-4.;
        d+=length(max(abs(vP.xz)-vec2(288.,181.),vec2(0.)));
        if(d < -.5) discard;
        vec3 col = mix(shallow, mid, smoothstep(0.,7.,d));
        col = mix(col, deep, smoothstep(6.,30.,d));
        vec2 q = vP.xz;
        float a = noise(q*.5+vec2(time*.35,time*.2)), b = noise(q*1.2-vec2(time*.4,-time*.25));
        vec3 n = normalize(vec3((a-.5)*.4, 1., (b-.5)*.4));
        vec3 view = normalize(cameraPosition - vP);
        float spec = pow(max(dot(reflect(-normalize(vec3(-220.,240.,-70.)),n),view),0.),60.);
        col *= .9 + .2*noise(q*.06+time*.03);
        col += spec*.25 + (a*b-.25)*.04;
        if(waterMix>.5){
          vec4 projected=waterVP*vec4(vP,1.);
          vec2 coord=.5+.5*projected.xy/max(.001,projected.w)+n.xz*.041;
          vec3 reflected=texture2D(waterImage,coord).rgb;
          col=mix(col,reflected,(.17+.53*pow(1.-abs(view.y),3.))*smoothstep(0.,.08,min(min(coord.x,coord.y),min(1.-coord.x,1.-coord.y))));
        }
        float surf = smoothstep(.6,.95, sin(d*4.-time*2.+a*3.)*.5+.5) * (1.-smoothstep(.4,2.4,d));
        float edge = 1.-smoothstep(0.,.6,d+(b-.5)*.5);
        col = mix(col, vec3(.85,.92,.9), clamp(max(edge*.7, surf*.55),0.,1.));
        float l = length(cameraPosition-vP)*fog;
        col = mix(col, haze, 1.-exp(-l*l));
        gl_FragColor = vec4(mix(col,col*vec3(.045,.07,.15),dark),1.);
        #include <colorspace_fragment>
      }`,
  });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(MW * 5, MH * 5, 480, 266).rotateX(-Math.PI / 2), mat);
  ocean.name = "Tidal water";
  ocean.renderOrder = 5;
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
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    m.castShadow = shadow;
    scene.add(m);
  }
}
function roadTexture(base, lines = []) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 256;
  const g = c.getContext("2d");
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
const asphalt = (() => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d"),
    data = ctx.createImageData(512, 512);
  let seed = 233;
  for (let j = 0; j < data.data.length; j += 4) {
    seed = (seed * 16807) % 2147483647;
    const grain = 204 + (seed % 90) - 45 + Math.sin(j * 0.0013) * 3;
    data.data.set([grain, grain, grain, 255], j);
  }
  ctx.putImageData(data, 0, 0);
  for (let i = 0; i < 22; i++) {
    ctx.strokeStyle = "#372b282c";
    ctx.beginPath();
    let x = i * 23,
      y = (i * 31) % 512;
    ctx.moveTo(x, y);
    for (let k = 0; k < 13; k++) {
      seed = (seed * 16807) % 2147483647;
      x += (seed % 9) - 4;
      y += seed % 6;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
})();
const roadFinish = (color, rank) => {
  const m = new THREE.MeshLambertMaterial({
    color,
    map: asphalt,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -4 * (rank + 1),
  });
  m.onBeforeCompile = (s) =>
    (s.vertexShader = s.vertexShader.replace(
      "#include <uv_vertex>",
      "#include <uv_vertex>\n vMapUv=position.xz*.66;",
    ));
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
        segDist(x, z, [r.x[j], r.z[j]], [r.x[j + 1], r.z[j + 1]]) < r.w / 2 + pad && (!filter || filter(r, j)),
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

export const islands = [];
const W2 = (l) => {
  const pts = l.map(W);
  for (const end of [pts.length - 1, 0]) {
    const [x, z] = pts[end];
    if (Math.abs(x) < 240 && Math.abs(z) < 133) continue;
    const west = x < -240;
    let u = west ? -264 : x,
      v = west ? z : Math.sign(z) * 156;
    // Separate close exits into individual coves.
    if (!west && x > 100 && x < 130) u = x < 115 ? 99 : 132;
    if (!west && x < -210) u = x < -222 ? -239 : -208;
    if (west && z > 0 && z < 35) v = z < 15 ? 6 : 33;

    const id = islands.length;
    islands.push({
      x: u,
      z: v,
      rx: 9 + (id % 3),
      rz: 9 + (id % 3),
      label:
        [
          "Heron",
          "Drift",
          "Beacon",
          "Aster",
          "Tern",
          "Luna",
          "Ash",
          "Flint",
          "Elm",
          "Vale",
          "Kite",
          "Pearl",
          "Shell",
          "Reed",
          "Orca",
          "Otter",
          "Finch",
          "Quartz",
          "Iris",
          "Sage",
        ][id] + " Isle",
    });
    const ext = [
      [u, v],
      [u + 3, v + 2],
      [u + 2, v + 5],
      [u - 2, v + 4],
      [u - 2, v + 1],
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
        [0, 1].map((k) => u * u * u * p0[k] + 3 * u * u * t * p1[k] + 3 * u * t * t * p2[k] + t * t * t * p3[k]),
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
        const t = smooth(outer, inner, Math.hypot((i / NX - 0.5) * MW - r.x[n], (j / NZ - 0.5) * MH - r.z[n]));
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
  for (let i = 0; i < r.n; i++) if (wAt(r.x[i], r.z[i]) < 1) need(i, BRIDGE_Y);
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
    for (let i = 1; i < r.n - 1; i++) r.y[i] = Math.max(r.ground[i], (r.y[i - 1] + 2 * r.y[i] + r.y[i + 1]) / 4);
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
      return [x, elevated(i) ? r.y[i] : groundAt(x, z) + LIFT + r.y[i] - r.ground[i], z];
    });
  };
  const strip = (batch, a, b, dy, v0, v1) => {
    for (let k = 0; k < 2; k++)
      batch.quad(raise(a[k], dy), raise(b[k], dy), raise(a[k + 1], dy), raise(b[k + 1], dy), v0, v1);
  };
  const merged = (p, pad) =>
    allRoads.near(p[0], p[2], pad, (o, j) => o !== r && RANK[o.type] >= rank && Math.abs(o.y[j] - p[1]) < 0.2);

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
    if (top - foot < 0.3) continue;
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

function addRoads() {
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

  const solved = new SegHash(),
    list = [];
  for (const r of [...ground, ...local, ...main, ...links]) {
    solve(r, solved);
    solved.add(r);
    list.push(r);
  }
  allRoads = solved;
  roads.push(...list);
  list.forEach(emit);
  if (STAGE >= 4) list.forEach(placePillars);

  const flat = roadFinish;
  casing.mesh(flat("#a3a39b", 0));
  ["", "#525961", "#555a60", "#565d63", "#575c63", "#474e56"].forEach((c, i) => {
    if (c) fills[i].mesh(flat(c, i));
  });
  const lines = {
    ramp: [
      [0.05, 5, WH],
      [0.95, 5, WH],
      [0.47, 5, WH],
      [0.53, 5, WH],
    ],
    exp: [
      [0.2, 5, WH, 1],
      [0.35, 5, WH, 1],
      [0.47, 4, YE],
      [0.53, 4, YE],
      [0.65, 5, WH, 1],
      [0.8, 5, WH, 1],
    ],
    ring: [
      [0.28, 6, WH, 1],
      [0.455, 5, YE],
      [0.545, 5, YE],
      [0.72, 6, WH, 1],
    ],
    art: [
      [0.466, 3, YE],
      [0.534, 3, YE],
      [0.25, 4, WH, 1],
      [0.75, 4, WH, 1],
    ],
    street: [
      [0.452, 4, YE],
      [0.548, 4, YE],
      [0.042, 5, WH],
      [0.958, 5, WH],
    ],
    col: [
      [0.46, 4, YE],
      [0.54, 4, YE],
      [0.04, 5, WH],
      [0.96, 5, WH],
    ],
    rural: [
      [0.46, 4, YE],
      [0.54, 4, YE],
    ],
  };
  for (const k in marks) {
    const mat = roadMat(roadTexture("rgba(0,0,0,0)", lines[k]));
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
  for (const c of circles) disc(island, c.x, c.z, 1.1, groundAt(c.x, c.z) + LIFT + 0.1);
  island.mesh(flat("#4f7038", 8));
}

/* ================= AIRFIELDS ================= */
function addAirports() {
  const run = new Batch(),
    taxi = new Batch(),
    apron = new Batch(),
    white = new Batch(),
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
      const y = AIR_Y + 0.14 + ri * 0.008;
      strip(run, p, q, 2.8, y);
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]),
        d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
      for (const [e, s] of [
        [p, 1],
        [q, -1],
      ])
        for (const o of [-0.95, -0.6, -0.28, 0.28, 0.6, 0.95]) {
          const at = (t) => [e[0] + d[0] * t * s - d[1] * o, e[1] + d[1] * t * s + d[0] * o];
          strip(white, at(0.6), at(3), 0.16, y + 0.02);
        }
    });
    a.taxi.forEach(([p, q]) => strip(taxi, p, q, 1.1, AIR_Y + 0.11));
    for (const q of a.aprons) {
      const y = AIR_Y + 0.09,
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
  run.mesh(
    roadMat(
      roadTexture("#c2c3bd", [
        [0.5, 6, "#ffffff", 1],
        [0.06, 4, "#ffffff"],
        [0.94, 4, "#ffffff"],
      ]),
    ),
  );
  taxi.mesh(
    roadMat(
      roadTexture("#a7a9a3", [
        [0.455, 5, YE],
        [0.545, 5, YE],
      ]),
    ),
  );
  apron.mesh(new THREE.MeshLambertMaterial({ color: "#b6b7b0", side: THREE.DoubleSide }));
  white.mesh(new THREE.MeshLambertMaterial({ color: "#4a4d50", side: THREE.DoubleSide }));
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
  return fromPoints("ramp", pts, { hosts: r.hosts, id: r.id, level: r.level, center: r.center, base: r.base });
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
            return [0, 1].map((k) => g * g * (c[k] + u[k] * t) + 2 * g * f * c[k] + f * f * (c[k] + v[k] * t));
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
const baseRoads = addRoads;
addRoads = () => {
  baseRoads();
  addTurns();
};

// 6. Fifteen pole light types
function addPoles() {
  const post = (h, r = 0.03, top = r, x = 0) => new THREE.CylinderGeometry(top, r, h, 5).translate(x, h / 2, 0);
  const box = (x, y, z, sx, sy, sz) => new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z);
  const arm = (x1, y1, x2, y2) =>
    new THREE.BoxGeometry(Math.hypot(x2 - x1, y2 - y1), 0.03, 0.03)
      .rotateZ(Math.atan2(y2 - y1, x2 - x1))
      .translate((x1 + x2) / 2, (y1 + y2) / 2, 0);
  const ball = (x, y, z, r = 0.08) => new THREE.SphereGeometry(r, 6, 4).translate(x, y, z);
  const head = (x, y, z = 0) => box(x, y, z, 0.18, 0.05, 0.1);
  const round = [0, 1, 2, 3, 4, 5].map((k) => [
    Math.cos((k * Math.PI) / 3) * 0.3,
    Math.sin((k * Math.PI) / 3) * 0.3,
  ]);

  const types = [
    // [structure parts, lamp parts]
    /* 1 twin-arm highway */ [
      [post(1.2), arm(-0.4, 1.2, 0.4, 1.2)],
      [head(-0.4, 1.18), head(0.4, 1.18)],
    ],
    /* 2 cobra head      */ [[post(1.05), arm(0, 1.05, 0.38, 1.18)], [head(0.42, 1.18)]],
    /* 3 high mast       */ [
      [
        post(2.8, 0.09, 0.05),
        new THREE.TorusGeometry(0.3, 0.035, 4, 12).rotateX(Math.PI / 2).translate(0, 2.8, 0),
      ],
      round.map(([x, z]) => ball(x, 2.75, z, 0.09)),
    ],
    /* 4 curved arm      */ [
      [post(0.7), arm(0, 0.7, 0.08, 0.88), arm(0.08, 0.88, 0.22, 0.96), arm(0.22, 0.96, 0.38, 0.96)],
      [head(0.4, 0.94)],
    ],
    /* 5 parapet         */ [[post(0.32, 0.025)], [box(0.03, 0.34, 0, 0.1, 0.07, 0.1)]],
    /* 6 tapered bridge  */ [[post(1.1, 0.07, 0.02), arm(0, 1.05, 0.28, 1.12)], [ball(0.3, 1.1, 0)]],
    /* 7 T twin LED      */ [
      [post(0.95), arm(-0.25, 0.95, 0.25, 0.95)],
      [box(-0.22, 0.92, 0, 0.2, 0.03, 0.07), box(0.22, 0.92, 0, 0.2, 0.03, 0.07)],
    ],
    /* 8 Y twin arm      */ [
      [post(0.75), arm(0, 0.75, -0.28, 1.05), arm(0, 0.75, 0.28, 1.05)],
      [ball(-0.3, 1.06, 0), ball(0.3, 1.06, 0)],
    ],
    /* 9 L-shaped LED    */ [[post(0.9), arm(0, 0.9, 0.3, 0.9)], [box(0.3, 0.87, 0, 0.22, 0.03, 0.08)]],
    /* 10 solar          */ [
      [
        post(0.75),
        arm(0, 0.7, 0.22, 0.7),
        new THREE.BoxGeometry(0.3, 0.02, 0.22).rotateZ(0.45).translate(0, 0.82, 0),
      ],
      [head(0.24, 0.68)],
    ],
    /* 11 wooden         */ [
      [post(0.65, 0.045, 0.035), arm(0, 0.55, 0.2, 0.65), box(0, 0.62, 0, 0.03, 0.03, 0.25)],
      [ball(0.22, 0.63, 0, 0.06)],
    ],
    /* 12 globe post     */ [[post(0.55, 0.035), box(0, 0.03, 0, 0.12, 0.06, 0.12)], [ball(0, 0.63, 0, 0.1)]],
    /* 13 lantern        */ [
      [post(0.45, 0.03), new THREE.ConeGeometry(0.11, 0.1, 4).translate(0, 0.61, 0)],
      [box(0, 0.5, 0, 0.1, 0.12, 0.1)],
    ],
    /* 14 four-head      */ [
      [post(1.3, 0.05), arm(-0.3, 1.3, 0.3, 1.3), box(0, 1.3, 0, 0.03, 0.03, 0.6)],
      [head(-0.3, 1.28), head(0.3, 1.28), head(0, 1.28, -0.3), head(0, 1.28, 0.3)],
    ],
    /* 15 floodlight     */ [
      [post(1.6, 0.06, 0.04), box(0, 1.6, 0, 0.06, 0.05, 0.5)],
      [
        box(0.05, 1.6, -0.18, 0.08, 0.13, 0.13),
        box(0.05, 1.6, 0, 0.08, 0.13, 0.13),
        box(0.05, 1.6, 0.18, 0.08, 0.13, 0.13),
      ],
    ],
  ];
  const spots = types.map(() => []);
  const put = (type, x, y, z, dx = 1, dz = 0) => {
    lights.push([x, y, z, type]);
    spots[type - 1].push([x, y - 0.065, z, Math.atan2(-dz, dx)]);
  };

  const roads = new Set();
  allRoads.m.forEach((cell) => cell.forEach(([r]) => roads.add(r)));
  const gap = { exp: 7, ramp: 5, ring: 6, art: 6, rural: 9, col: 5, street: 5 };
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
      const hill = !wet && hAt(x, z) > 1.4;
      const type = wet
        ? 6
        : median
          ? 1
          : r.type === "exp"
            ? 2
            : r.type === "ramp"
              ? 4
              : high
                ? 5
                : r.type === "ring"
                  ? 7
                  : r.type === "art"
                    ? r.len > 150
                      ? 8
                      : 9
                    : hill
                      ? 11
                      : r.type === "rural"
                        ? 10
                        : r.type === "col"
                          ? 12
                          : 13;
      put(type, x, y, z, -nx * side, -nz * side);
    }
  }
  for (const c of zones) {
    // high masts at interchanges
    let count = 0;
    for (let k = 0; k < 24 && count < 4; k++) {
      const a = k * 2.4,
        d = 6 + (k % 4) * 3,
        x = c.x + Math.cos(a) * d,
        z = c.z + Math.sin(a) * d;
      if (wAt(x, z) < 1 || allRoads.near(x, z, 0.4)) continue;
      put(3, x, hAt(x, z), z);
      count++;
    }
  }
  for (const c of circles) put(14, c.x, groundAt(c.x, c.z) + 0.15, c.z);
  for (const poly of [...portsW, ...piersW]) {
    // harbour floodlights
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
        if (!allRoads.near(x, z, 0.15)) put(15, x, Math.max(0.3, hAt(x, z)), z, (px - x) / 0.35, (pz - z) / 0.35);
      }
      walked -= len;
    });
  }

  const merge = (parts) => {
    const pos = [];
    for (const g of parts) pos.push(...(g.index ? g.toNonIndexed() : g).attributes.position.array);
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    out.computeVertexNormals();
    return out;
  };
  const metal = new THREE.MeshLambertMaterial({ color: "#454b52" });
  const wood = new THREE.MeshLambertMaterial({ color: "#6b4a2e" });
  const glow = new THREE.MeshBasicMaterial({ color: "#ffe7a0" });
  const o = new THREE.Object3D();
  types.forEach(([body, lamps], t) => {
    if (!spots[t].length) return;
    for (const [parts, mat] of [
      [body, t === 10 ? wood : metal],
      [lamps, glow],
    ]) {
      const im = new THREE.InstancedMesh(merge(parts), mat, spots[t].length);
      spots[t].forEach(([x, y, z, a], i) => {
        o.position.set(x, y, z);
        o.rotation.set(0, a, 0);
        o.updateMatrix();
        im.setMatrixAt(i, o.matrix);
      });
      im.castShadow = mat !== glow;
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
export function buildTerrain() {
  buildHeights();
  addRoads();
  addTerrain();
  addWater();
  addAirports();
  renderer.shadowMap.needsUpdate = true;
}
export function street(x, z) {
  let y = Math.max(0, groundAt(x, z));
  allRoads.near(x, z, 0.015, (r, i) => {
    const dx = r.x[i + 1] - r.x[i],
      dz = r.z[i + 1] - r.z[i];
    const t = clamp(((x - r.x[i]) * dx + (z - r.z[i]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    y = Math.max(y, lerp(r.y[i], r.y[i + 1], t) + 0.015 + RANK[r.type] * 0.006);
    return false;
  });
  return y;
}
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
