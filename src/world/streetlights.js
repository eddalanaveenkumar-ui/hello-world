// Street lamp set ported from the reference "City Street-Lamp System".
// Seven fittings — twin heritage lantern, five-head candelabra, and the classic,
// disc, saucer, cone and ring modern family — rebuilt as one merged geometry per
// material so the atlas can instance thousands of them.
//
// Reference dimensions are metres; the atlas works in pedestrian units, so one
// metre is 0.1 and a 5.5 m candelabra stands 0.55 units tall. Geometry is built
// in metres and each instance carries the uniform scale.
import * as T from "three";

export const LAMP_SCALE = 0.1;
const V3 = T.Vector3;
const PI = Math.PI;
// The reference ships three levels; the city keeps the middle one (frames and
// panels, no foundry-fine scrollwork) with a slightly leaner lathe budget.
const SEG = [10, 10, 10];
const LOD = 1;

/* --------------------------------------------------------------- primitives */
// Lathe with automatic hard edges wherever the profile turns sharply.
function lathe(profile, seg) {
  const p = profile.map((a) => new T.Vector2(a[0], a[1]));
  const out = [p[0]];
  for (let i = 1; i < p.length - 1; i++) {
    const a = p[i].clone().sub(p[i - 1]).normalize();
    const b = p[i + 1].clone().sub(p[i]).normalize();
    out.push(p[i]);
    if (a.dot(b) < 0.82) out.push(p[i].clone());
  }
  out.push(p[p.length - 1]);
  return new T.LatheGeometry(out, seg);
}
// Faceted shading for hexagonal parts.
function flat(geo) {
  const g = geo.toNonIndexed();
  g.computeVertexNormals();
  g.setIndex([...Array(g.attributes.position.count).keys()]);
  return g;
}
function cyl(rTop, rBot, y0, y1, seg, open = false) {
  const g = new T.CylinderGeometry(rTop, rBot, y1 - y0, seg, 1, open);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
}
function bar(a, b, r, seg) {
  const d = b.clone().sub(a);
  const g = new T.CylinderGeometry(r, r, d.length(), seg, 1);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}
function ball(x, y, z, r, L) {
  const g = new T.SphereGeometry(r, [10, 6, 5][L], [6, 4, 3][L]);
  g.translate(x, y, z);
  return g;
}
function torus(y, R, r, L) {
  const g = new T.TorusGeometry(R, r, [6, 4, 3][L], [20, 10, 8][L]);
  g.rotateX(PI / 2);
  g.translate(0, y, 0);
  return g;
}

/* ------------------------------------------------------------ part merging */
// Concatenate non-indexed position/normal pairs. The atlas ships no
// BufferGeometryUtils in its bundle, and none of these parts need UVs.
function merge(list) {
  const parts = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let total = 0;
  for (const g of parts) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3),
    nor = new Float32Array(total * 3);
  let at = 0;
  for (const g of parts) {
    const p = g.attributes.position.array;
    pos.set(p, at);
    const n = g.attributes.normal?.array;
    if (n) nor.set(n, at);
    else nor.fill(1, at, at + p.length);
    at += p.length;
  }
  const out = new T.BufferGeometry();
  out.setAttribute("position", new T.BufferAttribute(pos, 3));
  out.setAttribute("normal", new T.BufferAttribute(nor, 3));
  out.computeBoundingSphere();
  return out;
}
class Parts {
  constructor() {
    this.map = {};
  }
  add(key, geo) {
    (this.map[key] ||= []).push(geo);
  }
  merge() {
    const out = {};
    for (const k in this.map) {
      out[k] = merge(this.map[k]);
      for (const g of this.map[k]) g.dispose();
    }
    return out;
  }
}

// Curved arm or scroll in a vertical plane, rotated around the pole.
function sweep(P, pts2d, radius, angle, L) {
  const pts = pts2d.map((p) => new V3(p[0], p[1], 0));
  const curve = new T.CatmullRomCurve3(pts, false, "centripetal");
  const g = new T.TubeGeometry(curve, [24, 10, 6][L], radius, [8, 5, 3][L], false);
  g.rotateY(angle);
  P.add("metal", g);
  for (const p of [pts[0], pts[pts.length - 1]]) {
    const s = ball(p.x, p.y, p.z, radius * 1.15, L);
    s.rotateY(angle);
    P.add("metal", s);
  }
}
function spiral(cx, cy, r0, r1, a0, turns) {
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16,
      a = a0 + turns * PI * 2 * t,
      r = r0 + (r1 - r0) * t;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

// Tapered hexagonal lantern: frame bars, glass panels, diffuser, bulb, roof.
function lantern(P, cx, by, cz, s, L, glassKey, bulbKey) {
  const h = 0.42,
    rb = 0.13,
    rt = 0.23,
    seg = SEG[L];
  const add = (k, g) => {
    g.scale(s, s, s);
    g.translate(cx, by, cz);
    P.add(k, g);
  };
  const hx = (r, y, i) => new V3(r * Math.sin((i * PI) / 3), y, r * Math.cos((i * PI) / 3));

  add(
    "metal",
    lathe(
      [
        [0, -0.14],
        [0.02, -0.13],
        [0.035, -0.105],
        [0.018, -0.085],
        [0.028, -0.065],
        [0.07, -0.048],
        [rb + 0.02, -0.016],
        [rb + 0.026, 0.004],
        [rb + 0.012, 0.022],
        [0, 0.022],
      ],
      seg,
    ),
  );

  // Glass panels
  const pos = [],
    idx = [];
  for (let i = 0; i < 6; i++) {
    const q = [
      hx(rb * 0.965, 0.018, i),
      hx(rb * 0.965, 0.018, i + 1),
      hx(rt * 0.965, h, i + 1),
      hx(rt * 0.965, h, i),
    ];
    q.forEach((v) => pos.push(v.x, v.y, v.z));
    const b = i * 4;
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const panels = new T.BufferGeometry();
  panels.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  panels.setIndex(idx);
  panels.computeVertexNormals();
  add(glassKey, panels);

  if (L < 2) {
    const bs = L === 0 ? 8 : 4;
    for (let i = 0; i < 6; i++) {
      add("metal", bar(hx(rb, 0.012, i), hx(rt, h, i), 0.012, bs));
      add("metal", bar(hx(rb, 0.022, i), hx(rb, 0.022, i + 1), 0.011, bs));
      add("metal", bar(hx(rt, h - 0.005, i), hx(rt, h - 0.005, i + 1), 0.016, bs));
      if (L === 0) {
        const r = rb + (rt - rb) * 0.8;
        add("metal", bar(hx(r, h * 0.8, i), hx(r, h * 0.8, i + 1), 0.005, 6));
        add("metal", ball(...hx(rt, h, i).toArray(), 0.02, L));
        add("metal", ball(...hx(rb, 0.018, i).toArray(), 0.015, L));
      }
    }
    // Lamp socket and bulb
    add("metal", cyl(0.028, 0.034, 0.015, 0.13, seg));
  }
  const bulb = new T.CapsuleGeometry(0.043, 0.09, [6, 3, 1][L], [16, 8, 5][L]);
  bulb.translate(0, 0.21, 0);
  add(bulbKey, bulb);

  // Peaked hexagonal roof
  add(
    "metal",
    flat(
      lathe(
        [
          [0, h - 0.004],
          [rt + 0.05, h],
          [rt + 0.068, h + 0.018],
          [rt + 0.052, h + 0.036],
          [rt * 0.72, h + 0.09],
          [rt * 0.48, h + 0.13],
          [rt * 0.38, h + 0.175],
          [0, h + 0.175],
        ],
        6,
      ),
    ),
  );

  // Vent chimney, cap and finial
  if (L === 0) {
    add("metal", cyl(0.045, 0.045, h + 0.17, h + 0.22, 20));
    for (let i = 0; i < 10; i++) {
      const a = (i * PI) / 5;
      add(
        "metal",
        bar(
          new V3(Math.sin(a) * 0.064, h + 0.17, Math.cos(a) * 0.064),
          new V3(Math.sin(a) * 0.064, h + 0.22, Math.cos(a) * 0.064),
          0.007,
          5,
        ),
      );
    }
  } else add("metal", cyl(0.064, 0.064, h + 0.17, h + 0.22, seg));
  add(
    "metal",
    lathe(
      [
        [0, h + 0.213],
        [0.092, h + 0.218],
        [0.095, h + 0.232],
        [0.062, h + 0.255],
        [0.022, h + 0.27],
        [0.014, h + 0.29],
        [0.03, h + 0.305],
        [0.012, h + 0.325],
        [0.006, h + 0.35],
        [0, h + 0.36],
      ],
      seg,
    ),
  );
}

function collar(P, y, r, L) {
  if (L === 2) return;
  P.add(
    "metal",
    lathe(
      [
        [r * 0.9, y - 0.05],
        [r + 0.012, y - 0.03],
        [r + 0.024, y],
        [r + 0.012, y + 0.03],
        [r * 0.9, y + 0.05],
      ],
      SEG[L],
    ),
  );
}
function flange(P, r, L) {
  P.add("metal", lathe([[0, 0], [r, 0], [r, 0.028], [r - 0.012, 0.042], [0, 0.042]], SEG[L]));
  if (L === 0)
    for (let i = 0; i < 4; i++) {
      const a = PI / 4 + (i * PI) / 2,
        x = Math.cos(a) * r * 0.8,
        z = Math.sin(a) * r * 0.8;
      const nut = cyl(0.017, 0.017, 0.04, 0.062, 6);
      nut.translate(x, 0, z);
      P.add("silver", flat(nut));
      P.add("silver", ball(x, 0.064, z, 0.008, L));
    }
}

/* ---------------------------------------------------------------- fittings */
// A. Twin heritage lantern (~4.5 m)
function buildTwin(P, L) {
  const s = SEG[L];
  flange(P, 0.2, L);
  P.add(
    "metal",
    lathe(
      [
        [0, 0.03],
        [0.14, 0.035],
        [0.145, 0.1],
        [0.11, 0.14],
        [0.1, 0.42],
        [0.12, 0.46],
        [0.115, 0.5],
        [0.08, 0.55],
        [0.068, 0.74],
        [0.082, 0.77],
        [0.056, 0.82],
        [0, 0.82],
      ],
      s,
    ),
  );
  P.add("metal", cyl(0.042, 0.056, 0.8, 3.95, s));
  [1.25, 1.34, 2.6].forEach((y) => collar(P, y, 0.052, L));
  collar(P, 3.36, 0.044, L);
  collar(P, 3.66, 0.043, L);
  P.add(
    "metal",
    lathe(
      [
        [0.035, 3.92],
        [0.075, 3.96],
        [0.04, 4.0],
        [0.02, 4.03],
        [0.05, 4.08],
        [0.02, 4.13],
        [0.008, 4.2],
        [0, 4.24],
      ],
      s,
    ),
  );
  for (const a of [0, PI]) {
    sweep(P, [[0.03, 3.4], [0.16, 3.36], [0.32, 3.4], [0.44, 3.51], [0.52, 3.66]], 0.022, a, L);
    if (L < 2) {
      sweep(P, spiral(0.17, 3.47, 0.11, 0.025, -PI / 2, 1.5), 0.012, a, L);
      sweep(P, spiral(0.365, 3.515, 0.075, 0.018, -0.3, 1.35), 0.01, a, L);
      sweep(P, [[0.03, 3.76], [0.12, 3.7], [0.17, 3.58]], 0.012, a, L);
    }
  }
  const heads = [];
  for (const x of [-0.52, 0.52]) {
    lantern(P, x, 3.78, 0, 0.95, L, "amber", "bulbW");
    heads.push([x, 3.98, 0]);
  }
  return heads;
}

// B. Five-head candelabra (~5.5 m)
function buildFive(P, L) {
  const s = SEG[L];
  flange(P, 0.3, L);
  P.add(
    "metal",
    lathe(
      [
        [0, 0.03],
        [0.25, 0.04],
        [0.26, 0.13],
        [0.22, 0.16],
        [0.215, 0.25],
        [0.175, 0.29],
        [0.17, 0.5],
        [0.19, 0.54],
        [0.18, 0.6],
        [0.13, 0.66],
        [0.115, 0.95],
        [0.14, 0.99],
        [0.13, 1.05],
        [0.1, 1.1],
        [0, 1.1],
      ],
      s,
    ),
  );
  P.add("metal", cyl(0.085, 0.095, 1.08, 1.7, s));
  if (L === 0)
    for (let i = 0; i < 12; i++) {
      const a = (i * PI) / 6;
      P.add(
        "metal",
        bar(
          new V3(Math.cos(a) * 0.092, 1.14, Math.sin(a) * 0.092),
          new V3(Math.cos(a) * 0.084, 1.66, Math.sin(a) * 0.084),
          0.012,
          6,
        ),
      );
    }
  collar(P, 1.72, 0.085, L);
  P.add("metal", cyl(0.05, 0.068, 1.72, 4.86, s));
  [1.85, 2.45, 3.1, 3.75].forEach((y) => collar(P, y, 0.064, L));
  P.add(
    "metal",
    lathe(
      [
        [0.04, 4.0],
        [0.085, 4.06],
        [0.065, 4.12],
        [0.09, 4.2],
        [0.06, 4.28],
        [0.04, 4.34],
      ],
      s,
    ),
  );
  collar(P, 4.62, 0.053, L);
  const heads = [];
  for (let i = 0; i < 4; i++) {
    const a = PI / 6 + (i * PI) / 2;
    sweep(P, [[0.04, 4.2], [0.2, 4.08], [0.4, 4.12], [0.55, 4.26], [0.6, 4.44]], 0.024, a, L);
    if (L < 2) {
      sweep(P, spiral(0.2, 4.19, 0.11, 0.025, -PI / 2, 1.5), 0.012, a, L);
      sweep(P, spiral(0.43, 4.23, 0.075, 0.018, -0.45, 1.3), 0.01, a, L);
      sweep(P, [[0.04, 4.55], [0.13, 4.45], [0.21, 4.29]], 0.012, a, L);
    }
    const x = 0.6 * Math.cos(a),
      z = -0.6 * Math.sin(a);
    lantern(P, x, 4.55, z, 0.8, L, "amber", "bulbW");
    heads.push([x, 4.72, z]);
  }
  lantern(P, 0, 4.95, 0, 0.82, L, "amber", "bulbW");
  heads.push([0, 5.12, 0]);
  return heads;
}

// C. Modern garden set: shared pole
function gardenPole(P, top, L) {
  const s = SEG[L];
  flange(P, 0.16, L);
  P.add(
    "metal",
    lathe(
      [
        [0, 0.03],
        [0.09, 0.04],
        [0.092, 0.08],
        [0.072, 0.11],
        [0.07, 0.95],
        [0.082, 0.98],
        [0.07, 1.02],
        [0.046, 1.1],
        [0, 1.1],
      ],
      s,
    ),
  );
  P.add("metal", cyl(0.042, 0.046, 1.08, top, s));
  collar(P, top - 0.12, 0.042, L);
  if (L === 0) {
    // access hatch
    const h = new T.BoxGeometry(0.05, 0.22, 0.012);
    h.translate(0, 0.55, 0.07);
    P.add("silver", h);
  }
}
function struts(P, n, r0, y0, r1, y1, L) {
  if (L === 2) return;
  for (let i = 0; i < n; i++) {
    const a = (i * PI * 2) / n + PI / 4;
    P.add(
      "metal",
      bar(
        new V3(Math.cos(a) * r0, y0, Math.sin(a) * r0),
        new V3(Math.cos(a) * r1, y1, Math.sin(a) * r1),
        0.009,
        L === 0 ? 8 : 4,
      ),
    );
  }
}
function cup(P, y, r, L) {
  P.add(
    "metal",
    lathe(
      [
        [0, y],
        [0.045, y],
        [0.055, y + 0.035],
        [r, y + 0.075],
        [r + 0.008, y + 0.095],
        [r - 0.004, y + 0.11],
        [0, y + 0.11],
      ],
      SEG[L],
    ),
  );
}
function core(P, y0, y1, r, L) {
  P.add("bulbN", lathe([[0, y0], [r, y0 + 0.015], [r, y1 - 0.015], [0, y1]], SEG[L]));
}

function buildClassic(P, L) {
  gardenPole(P, 2.88, L);
  collar(P, 2.83, 0.042, L);
  lantern(P, 0, 3.02, 0, 1.15, L, "frost", "bulbN");
  return [[0, 3.27, 0]];
}

function buildDisc(P, L) {
  const s = SEG[L];
  gardenPole(P, 3.06, L);
  cup(P, 3.04, 0.14, L);
  const prof = [[0.128, 3.14]];
  const n = [48, 24, 2][L];
  for (let i = 1; i < n; i++) {
    const t = i / n;
    prof.push([0.128 + (L < 2 ? Math.abs(Math.sin(t * PI * 8)) * 0.014 : 0), 3.14 + t * 0.44]);
  }
  prof.push([0.128, 3.58]);
  P.add("frost", new T.LatheGeometry(prof.map((a) => new T.Vector2(a[0], a[1])), s));
  core(P, 3.145, 3.56, 0.05, L);
  struts(P, 4, 0.148, 3.13, 0.148, 3.6, L);
  P.add(
    "metal",
    lathe(
      [
        [0, 3.565],
        [0.155, 3.57],
        [0.165, 3.6],
        [0.14, 3.63],
        [0.05, 3.645],
        [0.04, 3.7],
        [0, 3.7],
      ],
      s,
    ),
  );
  P.add(
    "silver",
    lathe(
      [
        [0, 3.69],
        [0.43, 3.7],
        [0.45, 3.713],
        [0.43, 3.73],
        [0.2, 3.755],
        [0.09, 3.77],
        [0, 3.772],
      ],
      s,
    ),
  );
  P.add("metal", lathe([[0.07, 3.765], [0.075, 3.79], [0.035, 3.82], [0.012, 3.85], [0, 3.86]], s));
  return [[0, 3.35, 0]];
}

function buildSaucer(P, L) {
  const s = SEG[L];
  gardenPole(P, 3.12, L);
  cup(P, 3.1, 0.09, L);
  P.add("frost", lathe([[0.075, 3.2], [0.1, 3.3], [0.17, 3.41], [0.28, 3.49], [0.37, 3.53]], s));
  core(P, 3.205, 3.45, 0.045, L);
  for (let i = 0; i < 4 && L < 2; i++) {
    const a = (i * PI) / 2;
    sweep(P, [[0.075, 3.19], [0.11, 3.31], [0.19, 3.43], [0.3, 3.51], [0.385, 3.545]], 0.012, a, L);
  }
  P.add("metal", torus(3.535, 0.385, 0.018, L));
  P.add(
    "silver",
    lathe(
      [
        [0, 3.525],
        [0.375, 3.527],
        [0.44, 3.55],
        [0.445, 3.567],
        [0.4, 3.585],
        [0.22, 3.615],
        [0.07, 3.628],
        [0, 3.63],
      ],
      s,
    ),
  );
  P.add("metal", lathe([[0.075, 3.62], [0.07, 3.65], [0.025, 3.67], [0, 3.675]], s));
  return [[0, 3.42, 0]];
}

function buildCone(P, L) {
  const s = SEG[L];
  gardenPole(P, 3.08, L);
  cup(P, 3.06, 0.105, L);
  P.add("glass", lathe([[0.095, 3.16], [0.32, 3.62]], s));
  P.add("frost", lathe([[0.06, 3.165], [0.11, 3.6]], s));
  core(P, 3.165, 3.55, 0.038, L);
  struts(P, 4, 0.108, 3.15, 0.325, 3.62, L);
  P.add("metal", torus(3.62, 0.325, 0.016, L));
  P.add(
    "silver",
    lathe(
      [
        [0, 3.61],
        [0.335, 3.615],
        [0.355, 3.63],
        [0.34, 3.65],
        [0.24, 3.7],
        [0.11, 3.735],
        [0, 3.742],
      ],
      s,
    ),
  );
  P.add("metal", lathe([[0.055, 3.732], [0.05, 3.755], [0.018, 3.775], [0, 3.78]], s));
  return [[0, 3.43, 0]];
}

function buildRings(P, L) {
  const s = SEG[L];
  gardenPole(P, 3.02, L);
  cup(P, 3.0, 0.14, L);
  core(P, 3.105, 3.56, 0.038, L);
  const n = L === 2 ? 3 : 5;
  for (let i = 0; i < n; i++) {
    const y = 3.15 + i * (0.34 / (n - 1)),
      R = 0.095 + i * (0.04 / (n - 1));
    P.add("bulbN", torus(y, R, 0.014, L));
    if (L < 2)
      P.add(
        "silver",
        lathe(
          [
            [0, y + 0.024],
            [R + 0.022, y + 0.026],
            [R + 0.022, y + 0.036],
            [0, y + 0.038],
          ],
          s,
        ),
      );
  }
  P.add("glass", lathe([[0.145, 3.1], [0.245, 3.57]], s));
  struts(P, 3, 0.15, 3.09, 0.25, 3.58, L);
  P.add("metal", torus(3.575, 0.248, 0.014, L));
  P.add(
    "silver",
    lathe(
      [
        [0, 3.56],
        [0.43, 3.565],
        [0.445, 3.585],
        [0.42, 3.6],
        [0.24, 3.67],
        [0.08, 3.755],
        [0, 3.76],
      ],
      s,
    ),
  );
  P.add(
    "metal",
    lathe([[0.085, 3.745], [0.06, 3.775], [0.02, 3.8], [0.035, 3.825], [0.012, 3.85], [0, 3.88]], s),
  );
  return [[0, 3.32, 0]];
}

/* ------------------------------------------------------------------- specs */
export const LAMP_TYPES = {
  twin: { label: "Twin Heritage", build: buildTwin, warm: true, pool: 7.0 },
  five: { label: "Five-Head", build: buildFive, warm: true, pool: 8.0 },
  classic: { label: "Classic", build: buildClassic, warm: false, pool: 5.5 },
  disc: { label: "Disc Hat", build: buildDisc, warm: false, pool: 5.5 },
  saucer: { label: "Saucer", build: buildSaucer, warm: false, pool: 6.0 },
  cone: { label: "Glass Cone", build: buildCone, warm: false, pool: 5.5 },
  rings: { label: "Ring Stack", build: buildRings, warm: false, pool: 5.5 },
};
// Order used by the terrain planner and the lighting pass (1-based in lights[]).
export const LAMP_KEYS = Object.keys(LAMP_TYPES);
export const LAMP_HEIGHT = {}, // mean head height, world units
  LAMP_POOL = {}, // ground pool scale, world units
  LAMP_WARM = {};

/* --------------------------------------------------------------- materials */
function std(o) {
  return new T.MeshStandardMaterial(o);
}
const glassProps = {
  transparent: true,
  depthWrite: false,
  side: T.DoubleSide,
};
export const LAMP_MATERIALS = {
  metal: std({ color: 0x212429, metalness: 0.78, roughness: 0.44 }),
  silver: std({ color: 0x767d86, metalness: 0.85, roughness: 0.36 }),
  glass: std({ color: 0xcfe0e6, metalness: 0.1, roughness: 0.08, opacity: 0.24, ...glassProps }),
  amber: std({ color: 0xc08a48, metalness: 0.1, roughness: 0.12, opacity: 0.46, ...glassProps }),
  frost: std({ color: 0xbcc5cb, metalness: 0.0, roughness: 0.3, opacity: 0.5, ...glassProps }),
  // The atlas keeps lamp light constant, as its previous fittings did.
  bulbW: new T.MeshBasicMaterial({ color: 0xffe0a8 }),
  bulbN: new T.MeshBasicMaterial({ color: 0xfff0cd }),
};

/* ------------------------------------------------------------------ export */
const cache = new Map();
// One merged geometry per material for a lamp type, built on first use.
export function lampGeometry(key) {
  if (!cache.has(key)) {
    const P = new Parts();
    const heads = LAMP_TYPES[key].build(P, LOD);
    const geos = P.merge();
    cache.set(key, geos);
    const spec = LAMP_TYPES[key];
    const mean =
      heads.reduce((s, h) => s + h[1], 0) / heads.length;
    LAMP_HEIGHT[key] = mean * LAMP_SCALE;
    LAMP_POOL[key] = spec.pool * LAMP_SCALE * 2;
    LAMP_WARM[key] = spec.warm;
  }
  return cache.get(key);
}

// Fill the lighting tables without leaving geometry to chance.
for (const key of LAMP_KEYS) lampGeometry(key);
