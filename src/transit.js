import * as T from "three";
import { scene, groundAt, wAt, allRoads, fields, polyDist, UNITS_PER_KM } from "./terrain.js";
import { part } from "./materials.js";
import { board, stats } from "./world/details.js";

// Each alignment has a monotone survey axis. Constant portions are platform straights.
// Shared points drive the deck, sleepers, rails, stop positions, trains and atlas.
export const lines = [],
  stations = [];
export const trains = [];
const supports = [];
const definitions = [
  {
    name: "Crosstown",
    mainline: true,
    color: 0x008c94,
    hex: "#006c71",
    vertical: false,
    base: 3.65,
    knots: [
      [-170, -10],
      [1, -10],
      [41, -34],
      [51, -34],
      [78, -82],
      [118, -82],
      [151, -42],
      [163, -42],
    ],
    stops: [
      [-165, "Westfield"],
      [-94, "Copper Junction"],
      [-51, "Old Quarter"],
      [-19.5, "Central"],
      [48, "Vector Labs"],
      [108, "North Pass"],
      [157, "Eastgate"],
    ],
  },
  {
    name: "Coast Metro",
    color: 0xe45424,
    hex: "#d13e14",
    vertical: true,
    base: 5.15,
    knots: [
      [-98, -16],
      [20, -16],
      [47, -6],
      [91, -6],
    ],
    stops: [
      [-92, "North Hills"],
      [-52, "University Heights"],
      [-6.5, "Central"],
      [13, "Meridian"],
      [56, "South Exchange"],
      [85, "Sunset Strand"],
    ],
  },
];
const platformLength = 4.8,
  half = platformLength / 2;
const steel = 0x33434f,
  ivory = 0xeae8db,
  gold = 0xffbc32;
function box(x, y, z, w, h, d, col, a = 0, mat = "plain", pitch = 0) {
  part("box", mat, col, x, y, z, w, h, d, a, 0, pitch);
}
function lateral(p, u) {
  return { x: p.x + p.c * u, y: p.y, z: p.z - p.s * u };
}
function point(l, d) {
  const pts = l.points;
  let lo = 0,
    hi = pts.length - 1;
  while (hi - lo > 1) {
    const j = (lo + hi) >> 1;
    if (pts[j].d < d) lo = j;
    else hi = j;
  }
  const p = pts[lo],
    q = pts[hi],
    f = T.MathUtils.clamp((d - p.d) / (q.d - p.d), 0, 1);
  const s = p.s + f * (q.s - p.s),
    c = p.c + f * (q.c - p.c),
    a = Math.atan2(s, c);
  return {
    x: p.x + f * (q.x - p.x),
    y: p.y + f * (q.y - p.y),
    z: p.z + f * (q.z - p.z),
    s: Math.sin(a),
    c: Math.cos(a),
    a,
    pitch: -Math.atan2(q.y - p.y, q.d - p.d),
  };
}
function alignment(l) {
  const pts = (l.points = []);
  let distance = 0;
  for (let i = 1; i < l.knots.length; i++) {
    const [u, v] = l.knots[i - 1],
      [U, V] = l.knots[i];
    const steps = Math.ceil(Math.hypot(U - u, V - v) * 2.7);
    for (let j = i === 1 ? 0 : 1; j <= steps; j++) {
      const f = j / steps,
        t = u + (U - u) * f,
        b = v + (V - v) * f * f * (3 - 2 * f);
      const x = l.vertical ? b : t,
        z = l.vertical ? t : b,
        prev = pts.at(-1);
      if (prev) distance += Math.hypot(x - prev.x, z - prev.z);
      let y = l.mainline ? Math.max(0.38, groundAt(x, z) + 0.04) : Math.max(l.base, groundAt(x, z) + 2.05);
      if (!l.mainline)
        allRoads.near(x, z, 0.65, (r, k) => {
          y = Math.max(y, Math.max(r.y[k], r.y[k + 1]) + 1.7);
          return false;
        });
      pts.push({ x, z, t, y, d: distance });
    }
  }
  l.len = distance;
  l.stops = l.stops.map(([t, name]) => {
    const p = pts.reduce((a, b) => (Math.abs(a.t - t) < Math.abs(b.t - t) ? a : b));
    return { name, d: p.d + t - p.t };
  });
  // Limit grades to four percent and keep the entire platform horizontal.
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i],
      a = pts[Math.max(0, i - 1)],
      b = pts[Math.min(i + 1, pts.length - 1)];
    const angle = Math.atan2(b.x - a.x, b.z - a.z);
    p.s = Math.sin(angle);
    p.c = Math.cos(angle);
    p.station = l.stops.some((s) => Math.abs(s.d - p.d) < half + 0.7);
  }
  for (const seq of [pts, [...pts].reverse()]) {
    for (let i = 1; i < seq.length; i++) {
      const p = seq[i],
        q = seq[i - 1];
      p.y = Math.max(p.y, q.y - (p.station && q.station ? 0 : 0.04 * Math.abs(p.d - q.d)));
    }
  }
  for (const stop of l.stops) Object.assign(stop, point(l, stop.d));
}
// Solve the regional line before road elevations. Crossings are road bridges,
// so railway traffic and road traffic never share an at-grade conflict zone.
export function nearStation(x, z) {
  const m = definitions[0];
  return m.stops.some(([u]) => {
    if (Math.abs(u - x) > 3.55) return false;
    const [, v] = m.knots.find(([t]) => t >= u);
    return Math.abs(z - v) < 2.06;
  });
}
let main;
const corridor = new Map();
export function prepareRail() {
  main = { ...definitions[0] };
  alignment(main);
  for (const p of main.points) {
    const k = Math.floor(p.x);
    if (!corridor.has(k)) corridor.set(k, []);
    corridor.get(k).push(p);
  }
}
export function trackAt(x, z, pad = 0) {
  if (!main) return;
  let best = Infinity,
    pt;
  const n = Math.ceil(pad + 1.25);
  for (let k = Math.floor(x) - n; k <= Math.floor(x) + n; k++) {
    const group = corridor.get(k);
    if (group)
      for (const p of group) {
        const d = (x - p.x) ** 2 + (z - p.z) ** 2;
        if (d < best && d < (pad + (p.station ? 1.17 : 0.61)) ** 2) {
          best = d;
          pt = p;
        }
      }
  }
  return pt;
}
// Extruded rectangular strips share their vertices at every bend, including the grade transitions.
function ribbons(l) {
  // Each strip overlaps by exactly one section, including grade transitions.
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true});
  for(let i=0;i<l.points.length-1;i+=96)
    railSection({...l,points:l.points.slice(i,i+97)},mat);
  sleepers(l);
}
function railSection(l,mat) {
  const position = [],
    color = [],
    index = [];
  function strip(u, w, y, h, tint) {
    const start = position.length / 3,
      col = new T.Color(tint);
    l.points.forEach((p, i) => {
      for (const [side, dy] of [
        [-1, 0],
        [1, 0],
        [1, h],
        [-1, h],
      ]) {
        const q = lateral(p, u + side * w * 0.5);
        position.push(q.x, q.y + y + dy, q.z);
        color.push(col.r, col.g, col.b);
      }
      if (i)
        for (let k = 0; k < 4; k++) {
          const a = start + (i - 1) * 4 + k,
            b = start + (i - 1) * 4 + ((k + 1) % 4);
          index.push(a, b, b + 4, a, b + 4, a + 4);
        }
    });
  }
  if (l.mainline) {
    // Embed a tapered ballast bed in the cut-and-fill corridor.
    strip(0, 0.88, -0.09, 0.07, 0x736454);
    strip(0, 0.81, -0.04, 0.04, 0x544f49);
  } else strip(0, 0.86, -0.18, 0.15, 0x878a86);
  strip(0, 0.79, -0.03, 0.03, 0x515355);
  for (const sign of [-1, 1]) {
    if (!l.mainline) {
      strip(0.409 * sign, 0.036, -0.08, 0.119, l.color);
      strip(0.307 * sign, 0.021, 0.022, 0.035, 0x997955);
    } else strip(0.378 * sign, 0.052, -0.016, 0.024, 0x8b8176);
    for (const offset of [-0.059, 0.059]) strip(sign * 0.19 + offset, 0.014, 0.021, 0.022, 0xced5d3);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(position, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const mesh = new T.Mesh(
    g,
    mat,
  );
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = l.name + (l.mainline ? " ballast" : " viaduct");
  scene.add(mesh);
}
function sleepers(l) {
  for (let d = 0.06; d < l.len; d += 0.155) {
    const p = point(l, d);
    box(p.x, p.y + 0.011, p.z, 0.69, 0.023, 0.046, 0x756e60, p.a, "plain", p.pitch);
  }
  for (const d of [0.06, l.len - 0.06]) {
    const p = point(l, d);
    box(p.x, p.y + 0.065, p.z, 0.85, 0.19, 0.12, steel, p.a);
    for (const sign of [-1, 1]) {
      const q = lateral(p, sign * 0.19);
      box(q.x, p.y + 0.186, q.z, 0.22, 0.06, 0.073, 0xef4324, p.a, "led");
    }
  }
}
function support(l, d) {
  const p = point(l, d);
  if (allRoads.near(p.x, p.z, 0.39) || (l.vertical && Math.abs(p.z + 10) < 1.32)) return false;
  const g = groundAt(p.x, p.z) - 0.18;
  box(p.x, (g + p.y - 0.2) / 2, p.z, 0.21, p.y - 0.2 - g, 0.3, 0xa4a39c, p.a, "stone");
  box(p.x, p.y - 0.229, p.z, 0.78, 0.124, 0.39, 0x898e8b, p.a);
  box(p.x, g + 0.16, p.z, 0.37, 0.34, 0.42, steel, p.a);
  supports.push(p);
  return true;
}
function infrastructure(l) {
  let last = -4;
  for (const p of l.points) {
    if ((!l.mainline || wAt(p.x, p.z) < 0.3) && p.d - last >= 3.2 && support(l, p.d)) last = p.d;
  }
  for (let d = 2; d < l.len - 2; d += 5) {
    if (l.stops.some((s) => Math.abs(s.d - d) < 3.3)) continue;
    const p = point(l, d);
    if (l.mainline && allRoads.near(p.x, p.z, 0.55)) continue;
    for (const side of [-1, 1]) {
      const q = lateral(p, side * 0.395);
      box(q.x, p.y + 0.276, q.z, 0.034, 0.55, 0.047, steel, p.a);
      box(q.x, p.y + 0.535, q.z, 0.05, 0.06, 0.055, side === 1 ? 0x76ffe8 : 0xffb653, p.a, "led");
    }
  }
}

// Local station coordinates run along the line (v), across it (u), and up from rail bed (y).
function platform(l, p, reserve) {
  function at(u, v) {
    return { x: p.x + p.c * u + p.s * v, z: p.z - p.s * u + p.c * v };
  }
  function b(u, y, v, w, h, d, col, mat) {
    const q = at(u, v);
    box(q.x, p.y + y, q.z, w, h, d, col, p.a, mat);
  }
  for (const k of [-1, 1]) {
    b(k * 0.659, 0.014, 0, 0.514, 0.23, platformLength, 0xb3b1a8, "stone");
    b(k * 0.431, 0.135, 0, 0.036, 0.012, platformLength, gold);
    b(k * 0.906, 0.18, 0, 0.02, 0.25, platformLength, steel);
    for (let i = -2; i <= 2; i++) {
      b(k * 0.782, 0.386, i, 0.041, 0.536, 0.045, steel);
      b(k * 0.682, 0.637, i, 0.47, 0.042, 0.061, steel);
      if (i !== 0) b(k * 0.667, 0.195, i, 0.127, 0.112, 0.34, 0x97694f);
    }
    b(k * 0.692, 0.684, 0, 0.559, 0.057, 4.69, ivory, "steel");
    b(k * 0.696, 0.714, 0, 0.416, 0.015, 4.42, 0x466479, "solar");
    b(k * 0.965, 0.67, 0, 0.033, 0.09, 4.69, l.color);
    b(k * 0.49, 0.645, 0, 0.022, 0.026, 4.6, 0xffe6ad, "led");
    const q = at(0.987 * k, 0);
    board(
      p.name.toUpperCase() + "  /  " + (k > 0 ? "01" : "02"),
      q.x,
      p.y + 0.642,
      q.z,
      1.89,
      0.255,
      p.a + (k * Math.PI) / 2,
      l.hex,
      "#ffffff",
    );
    for (const v of [-1.56, 1.56]) {
      const q = at(0.785 * k, v);
      board(
        l.name.toUpperCase(),
        q.x,
        p.y + 0.463,
        q.z,
        0.61,
        0.122,
        p.a - (k * Math.PI) / 2,
        "#102435",
        "#ffda8c",
      );
    }
  }
  // A cross-platform footbridge passes above both train envelopes.
  b(0, 0.535, 0, 1.66, 0.063, 0.48, steel);
  b(0, 0.654, 0, 1.65, 0.18, 0.45, 0x73b3c9, "glass");
  b(0, 0.762, 0, 1.76, 0.038, 0.51, ivory);
  for (const k of [-1, 1]) b(k * 0.715, 0.33, 0, 0.27, 0.409, 0.39, 0x567985, "glass");
  // Select a dry lift landing clear of traffic, with its own reserved footprint.
  let landing;
  for (const u of [1.14, 1.46, 1.82, 2.12]) {
    for (const sign of [1, -1]) {
      for (const v of [0, -0.55, 0.55, -1.2, 1.2, -1.85, 1.85]) {
        const q = at(u * sign, v);
        if (wAt(q.x, q.z) < 1.2 || allRoads.near(q.x, q.z, 0.54)) continue;
        if (p.name === "Central" && (Math.abs(q.x + 16) < 0.97 || Math.abs(q.z + 10) < 0.97)) continue;
        landing = { ...q, u: u * sign, v };
        break;
      }
      if (landing) break;
    }
    if (landing) break;
  }
  if (!landing) throw Error("No dry station access at " + p.name);
  p.landing = landing;
  const { x, z, u, v } = landing,
    g = groundAt(x, z) - 0.145,
    level = p.y - g;
  reserve({ x, z, R: 0.57 });
  for (let t = 0.9; t < Math.abs(u); t += 0.24) reserve({ ...at(t * Math.sign(u), v), R: 0.29 });
  b(u, -level + 0.112, v, 0.72, 0.246, 0.74, 0xb1aea2, "stone");
  b(u, -level / 2 + 0.137, v, 0.423, level + 0.27, 0.411, 0x488694, "glass");
  for (const i of [-1, 1])
    for (const j of [-1, 1])
      b(u + i * 0.215, -level / 2 + 0.143, v + j * 0.204, 0.048, level + 0.286, 0.044, steel);
  b(u, 0.295, v, 0.584, 0.08, 0.546, l.color);
  b(u, -level + 0.415, v, 0.59, 0.048, 0.58, l.color);
  for (let h = 0.65; h < level; h += 0.41) b(u, h - level, v, 0.477, 0.035, 0.46, ivory);
  const side = Math.sign(u),
    span = Math.abs(u) - 0.85,
    mid = side * (0.85 + span / 2);
  b(mid, 0.089, v, span, 0.08, 0.34, steel);
  for (const j of [-1, 1]) b(mid, 0.174, v + j * 0.17, span, 0.116, 0.022, ivory);
  const q = at(u + side * 0.25, v);
  board(
    "RAIL  /  " + p.name.toUpperCase(),
    q.x,
    g + 0.529,
    q.z,
    0.695,
    0.127,
    p.a + (side * Math.PI) / 2,
    l.hex,
    "white",
  );
}
function train(l, side, start) {
  const cars = [];
  for (let j = 0; j < 5; j++) {
    const parts = [];
    function piece(x, y, z, w, h, d, color) {
      parts.push([x, y, z, w, h, d, color]);
    }
    piece(0, 0.155, 0, 0.213, 0.157, 0.718, ivory);
    piece(0, 0.077, 0, 0.178, 0.068, 0.664, steel);
    piece(0, 0.17, 0, 0.218, 0.076, 0.692, 0x173e51);
    piece(0, 0.115, 0, 0.222, 0.029, 0.717, l.color);
    piece(0, 0.238, 0, 0.197, 0.026, 0.696, 0xb5c4c9);
    piece(0, 0.258, 0, 0.114, 0.026, 0.327, steel);
    for (const k of [-1, 1]) {
      piece(0, 0.158, k * 0.251, 0.226, 0.144, 0.089, l.color);
      piece(0, 0.18, k * 0.251, 0.228, 0.065, 0.069, 0x173744);
      piece(0, 0.168, k * 0.074, 0.22, 0.082, 0.016, ivory);
      if (j === 0 || j === 4) {
        const end = j === 0 ? 1 : -1;
        piece(0, 0.176, 0.36 * end, 0.186, 0.082, 0.018, 0x142c38);
        piece(0.071 * k, 0.103, 0.36 * end, 0.027, 0.018, 0.028, 0xffd58b);
      }
    }
    const mesh = new T.InstancedMesh(body, paint, parts.length),
      mat = new T.Matrix4();
    parts.forEach(([x, y, z, w, h, d, color], i) => {
      mesh.setMatrixAt(i, mat.makeScale(w, h, d).setPosition(x, y, z));
      mesh.setColorAt(i, new T.Color(color));
    });
    mesh.receiveShadow = true;
    scene.add(mesh);
    cars.push(mesh);
  }
  trains.push({ l, side, cars, index: start, dir: side, t: 0, d: l.stops[start].d });
}
const body = new T.BoxGeometry(),
  paint = new T.MeshStandardMaterial({ roughness: 0.36, metalness: 0.24 });
export function runRail(dt) {
  for (const tr of trains) {
    const { l, cars, side } = tr;
    tr.t += dt;
    if (tr.t > 6) {
      const target = tr.index + tr.dir,
        start = l.stops[tr.index].d,
        end = l.stops[target].d;
      const duration = Math.abs(end - start) / 2.35 + 3,
        elapsed = Math.min(duration, tr.t - 6);
      // Three seconds of acceleration and braking with a constant cruise in between.
      const edge = Math.min(elapsed, duration - elapsed);
      const travelled = (edge < 3 ? (edge * edge) / 6 : edge - 1.5) * 2.35;
      tr.d = elapsed < duration / 2 ? start + tr.dir * travelled : end - tr.dir * travelled;
      if (elapsed === duration) {
        tr.index = target;
        tr.t = 0;
        if (!target || target === l.stops.length - 1) tr.dir *= -1;
      }
    }
    cars.forEach((m, j) => {
      const p = point(l, tr.d + (2 - j) * 0.751),
        q = lateral(p, side * 0.19);
      if (j === 2) {
        tr.x = q.x;
        tr.z = q.z;
      }
      m.position.set(q.x, q.y, q.z);
      m.rotation.set(p.pitch, p.a, 0, "YXZ");
    });
  }
}
export function buildRail(reserve) {
  for (const def of definitions) {
    const l = def.mainline ? main : { ...def };
    if (!l.mainline) alignment(l);
    lines.push(l);
    for (const p of l.points)
      reserve({ x: p.x, z: p.z, R: l.mainline ? (p.station ? 2.65 : 2.2) : p.station ? 1.09 : 0.54 });
    ribbons(l);
    infrastructure(l);
    for (const p of l.stops) {
      platform(l, p, reserve);
      if (p.name !== "Central" || !l.vertical)
        stations.push({ ...p, label: p.name + " Station", rail: true, r: 1.65, line: l.name, hex: l.hex });
    }
    train(
      l,
      1,
      l.stops.findIndex((p) => p.name === "Central"),
    );
    train(l, -1, l.stops.length - 1);
  }
  // Diagonal transfer stair between the facing ends of Central's two decks.
  const lower = lines[0].stops.find((p) => p.name === "Central"),
    upper = lines[1].stops.find((p) => p.name === "Central");
  const x0 = lower.x + 1.62,
    z0 = lower.z + 0.86,
    x1 = upper.x - 0.86,
    z1 = upper.z - 1.62;
  const run = Math.hypot(x1 - x0, z1 - z0),
    rise = upper.y - lower.y,
    angle = Math.atan2(x1 - x0, z1 - z0);
  for (let i = 0; i < 28; i++) {
    const t = (i + 0.5) / 28,
      x = x0 + (x1 - x0) * t,
      z = z0 + (z1 - z0) * t;
    box(x, lower.y + 0.093 + t * rise, z, 0.361, 0.106, run / 28 + 0.005, ivory, angle);
    if (i % 3 === 0) reserve({ x, z, R: 0.31 });
  }
  for (const k of [-1, 1])
    box(
      (x0 + x1) / 2 + k * 0.179 * Math.cos(angle),
      lower.y + 0.187 + rise / 2,
      (z0 + z1) / 2 - k * 0.179 * Math.sin(angle),
      0.024,
      0.221,
      Math.hypot(run, rise),
      steel,
      angle,
      "steel",
      -Math.atan2(rise, run),
    );
  runRail(0);
  stats.railwayStations = stations.length;
  stats.passengerTrains = trains.length;
}
export function railSurvey(lots) {
  const issues = [];
  let grade = 0;
  for (const l of lines) {
    for (const [i, p] of l.points.entries()) {
      const last = l.points[i - 1];
      if (i) grade = Math.max(grade, Math.abs(p.y - last.y) / (p.d - last.d));
      if (l.mainline) {
        const clearance = p.y - groundAt(p.x, p.z);
        if (clearance < -0.003 || (wAt(p.x, p.z) > 1.3 && clearance > 0.1))
          issues.push(["rail bed grade", p.x, p.z, clearance, wAt(p.x, p.z)]);
        if (allRoads.near(p.x, p.z, 0.42, (r, k) => r.y[k] - p.y < 0.45))
          issues.push(["road bridge clearance", p.x, p.z]);
      } else if (p.y - groundAt(p.x, p.z) < 1.65) issues.push("terrain clearance");
      if (fields.some((f) => polyDist(p.x, p.z, f.poly) > -0.45)) issues.push("airfield clearance");
      if (lots.some((q) => (p.x - q.x) ** 2 + (p.z - q.z) ** 2 < (q.R + 0.43) ** 2))
        issues.push("lot clearance");
    }
    for (const p of l.stops)
      for (const k of [-half, half]) {
        const q = point(l, p.d + k);
        if (Math.hypot(q.x - p.x - p.s * k, q.z - p.z - p.c * k, q.y - p.y) > 0.002)
          issues.push(p.name + " alignment");
      }
  }
  if (lines[1].stops[2].y - lines[0].stops[3].y < 1.1) issues.push("transfer clearance");
  if (grade > 0.04001) issues.push("grade");
  if (supports.some((p) => allRoads.near(p.x, p.z, 0.38))) issues.push("pier clearance");
  return {
    issues,
    grade,
    piers: supports.length,
    lines: lines.map((l) => ({
      name: l.name,
      km: +(l.len / UNITS_PER_KM).toFixed(2),
      stops: l.stops.map((p) => p.name),
    })),
  };
}
