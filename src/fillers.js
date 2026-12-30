import {bench,border} from './world/gardens.js'
import { palmAt } from "./world/palm.js";
import { sandy, gradeLot } from "./terrain.js";
import { identify, treeAt, hash } from "./world/details.js";
import { streetscape } from "./world/furniture.js";
import {
  roads,
  groundAt,
  wAt,
  allRoads,
  districtsW,
  fields,
  MW,
  MH,
  islands,
  zones,
  circles,
  polyDist,
  segDist,
  HILLS,
  W,
  simplex,
  rand,
  wooded,
} from "./terrain.js";
import { part } from "./materials.js";
import { build, kit } from "./buildings.js";
import { buildRail, stations } from "./transit.js";
import { landmarks } from "./landmarks.js";
export const themes = [
  ["Meridian Core", 7.8, 0xc6c6c0, 0x42738c, 0x31e6ff, 76, 76, 42, 77, 76, 1, 7],
  ["Old Quarter", 2, 0xceb49a, 0x697582, 0xffae52, 31, 32, 36, 4, 33, 57, 43, 2, 63],
  ["South Exchange", 4, 0xc9d0cb, 0x365066, 0xe5fff4, 49, 50, 67, 54, 55, 56, 42, 34, 28, 76],
  ["Sunset Strand", 3, 0xf3dcba, 0x327488, 0xffaa79, 44, 69, 61, 64, 66, 59],
  ["Vector Labs", 5, 0xe6eef5, 0x276581, 0x78ffcc, 78, 78, 76, 8, 71, 42],
  ["University Heights", 2.6, 0xd3ac99, 0x405268, 0xffbc71, 35, 48, 48, 60, 36, 42, 9],
  ["Juniper Hills", 1, 0xd0be98, 0x405e55, 0xfcd795, 41, 47, 6, 72, 37, 43],
  ["Westfield", 1.1, 0xeac3a3, 0x6b8086, 0xff905c, 41, 41, 43, 39, 45, 51, 5],
  ["Copper Junction", 1.7, 0xb88770, 0x344450, 0xff7929, 79, 13, 14, 15, 17, 18, 19, 20, 65, 82, 12],
  ["Freight District", 1, 0x9ba6ae, 0x455263, 0xfbd753, 80, 81, 40, 30, 3, 52, 16, 29],
  ["Aero West", 1.3, 0xcfd6e6, 0x33425f, 0x559cff, 23, 80, 24, 58, 53, 55],
  ["Eastgate", 1.8, 0xd0ccc2, 0x364b56, 0x74d6ff, 42, 49, 52, 28, 80, 59],
  ["Pine Ridge", 1.3, 0xb3bc97, 0x365c66, 0xacff89, 47, 41, 38, 73, 43, 21],
  ["Prism Strip", 4.2, 0xa090a7, 0x463e66, 0xff56bd, 64, 67, 68, 63, 69, 42, 66],
  ["Docklands", 1.4, 0xadb4b7, 0x37485c, 0xff8c30, 25, 26, 27, 83, 10, 79, 80],
  ["Runway South", 2.2, 0xc9b99a, 0x436473, 0xffda97, 69, 53, 50, 80, 45, 51],
  ["Highland Terrace", 1.6, 0xd7cabc, 0x3e534b, 0xf5c47c, 43, 41, 47, 60, 73],
  ["Azure Point", 2.5, 0xffebda, 0x277c95, 0x67ffec, 44, 44, 69, 74, 61, 62, 11],
];
export const lots = [],
  pois = [],
  counts = {},
  cells = new Map();
export const center = (p) => p.reduce(([x, z], [u, v]) => [x + u / p.length, z + v / p.length], [0, 0]);
function visit(x, z, R, fn) {
  for (let i = Math.floor((x - R) / 5); i <= Math.floor((x + R) / 5); i++)
    for (let j = Math.floor((z - R) / 5); j <= Math.floor((z + R) / 5); j++)
      if (fn(i * 1000 + j)) return true;
  return false;
}
function occupied(x, z, R) {
  return visit(x, z, R, (key) =>
    cells.get(key)?.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < (R + p.R) ** 2),
  );
}
function reserve(p) {
  visit(p.x, p.z, p.R, (key) => {
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(p);
  });
}
let forbidden;
export function clear(x, z, R, air = false) {
  if (Math.abs(x) + R >= MW / 2 || Math.abs(z) + R >= MH / 2 || wAt(x, z) < 1.2 + R || occupied(x, z, R))
    return false;
  if (forbidden.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < (R + p.r) ** 2)) return false;
  for (const field of fields) {
    if (
      (!air && polyDist(x, z, field.poly) > -R) ||
      field.runways.some(([p, q]) => segDist(x, z, p, q) < 1.46 + R) ||
      field.taxi.some(([p, q]) => segDist(x, z, p, q) < 0.57 + R)
    )
      return false;
  }
  if (R > 3)
    for (let u = -R; u <= R; u += 2)
      for (let v = -R; v <= R; v += 2) if (allRoads.near(x + u, z + v, 1.54)) return false;
  return !allRoads.near(x, z, R + 0.19);
}
function place(id, x, z, r, a = 0, di = 0, air = false) {
  const R = r * 1.415;
  if (!clear(x, z, R, air)) return;
  let low = groundAt(x, z),
    high = low;
  for (let i = 0; i < 8; i++) {
    const v = (i * Math.PI) / 4 - a,
      q = i % 2 ? R : r,
      u = x + q * Math.cos(v),
      t = z + q * Math.sin(v);
    if (wAt(u, t) < 1.2) return;
    const g = groundAt(u, t);
    low = Math.min(low, g);
    high = Math.max(high, g);
  }
  // Sample the footprint and its edges at intervals no larger than 0.32.
  for (let i = -r; i <= r + 0.001; i += r / Math.ceil(r / 0.32))
    for (let j = -r; j <= r + 0.001; j += r / Math.ceil(r / 0.32)) {
      const h = groundAt(x + i * Math.cos(a) + j * Math.sin(a), z + j * Math.cos(a) - i * Math.sin(a));
      high = Math.max(high, h);
      low = Math.min(low, h);
    }
  if (high - low > Math.max(0.35, r * 0.65)) return;
  for (let i = -6; i <= 6; i++)
    for (let j = -6; j <= 6; j++) {
      const g = groundAt(
        x + (r * (i * Math.cos(a) + j * Math.sin(a))) / 6,
        z + (r * (j * Math.cos(a) - i * Math.sin(a))) / 6,
      );
      low = Math.min(low, g);
      high = Math.max(high, g);
    }
  let front;
  let nearest = Infinity,
    elevation = high + 0.004;
  if (!air)
    allRoads.near(x, z, R + 1.7, (road, i) => {
      if (!["col", "street", "art", "rural"].includes(road.type)) return false;
      const dx = road.x[i + 1] - road.x[i],
        dz = road.z[i + 1] - road.z[i];
      const f = Math.max(
        0,
        Math.min(1, ((x - road.x[i]) * dx + (z - road.z[i]) * dz) / (dx * dx + dz * dz || 1)),
      );
      const dist = Math.hypot(x - road.x[i] - dx * f, z - road.z[i] - dz * f);
      const deck = road.y[i] + (road.y[i + 1] - road.y[i]) * f + (road.type === "art" ? 0.027 : 0.021);
      if (dist < nearest && Math.abs(deck - high) < 0.26) {
        nearest = dist;
        elevation = deck;
        front = { x: road.x[i] + dx * f, z: road.z[i] + dz * f, w: road.w };
      }
      return false;
    });
  const y = air ? high + 0.004 : elevation,
    theme = themes[di];
  if (front && id >= 41 && id <= 48) {
    const theta = Math.atan2(front.x - x, front.z - z);
    a += Math.round((theta - a) / (Math.PI * 0.5)) * Math.PI * 0.5;
  }
  if (y < high + 0.003) gradeLot(x, z, r, a, y);
  const p = {
    roadY: Number.isFinite(nearest) ? elevation : undefined,
    id,
    x,
    z,
    y,
    r,
    R,
    a,
    di,
    h: theme[1] * (0.49 + rand() * 1.1),
    palette: theme.slice(2, 5),
    depth: Math.max(0.31, y - low + 0.31),
  };
  if (id === 76 && di === 0 && hash(x + z) > 0.82) p.h *= 1.85;
  const actual = districtsW.findIndex((d) => polyDist(x, z, d.p) >= 0);
  const island = islands.find((m) => Math.hypot(m.x - x, m.z - z) < 17);
  const region = air
    ? x > 0
      ? "Fort Calder"
      : "Hawkins International"
    : island?.label || themes[actual]?.[0] || (di === 14 ? "Harbour" : di === 3 ? "Coast" : "Hawkins County");
  identify(p, lots.length, region);
  if (front && id >= 41 && id <= 48) {
    const X = x + Math.sin(a) * r * 0.98,
      Z = z + Math.cos(a) * r * 0.98;
    const len = Math.hypot(front.x - X, front.z - Z);
    const d = len - front.w * 0.5 - 0.109;
    const dx = (front.x - X) / len,
      dz = (front.z - Z) / len;
    if (d > 0 && !occupied(X + dx * d * 0.5, Z + dz * d * 0.5, Math.min(d * 0.5, 0.25))) {
      const boardWidth = Math.min(0.34, 0.441 * r);
      part(
        "box",
        "walk",
        0xc7baa1,
        X + dx * d * 0.5,
        y - 0.006,
        Z + dz * d * 0.5,
        boardWidth,
        0.023,
        d + 0.018,
        Math.atan2(dx, dz),
        0,
        -Math.atan2(0.015, d),
      );
      p.driveway = d;
    }
  }
  reserve(p);
  lots.push(p);
  counts[id] = (counts[id] || 0) + 1;
  if (typeof id === "number") build(id, p);
  return p;
}
function filler(x, z, r) {
  if (!clear(x, z, r)) return;
  const y = groundAt(x, z),
    h = r * (1.6 + rand() * 1.5);
  treeAt(x, z, h, y);
}
export function populate() {
  forbidden = [...zones, ...circles.map((c) => ({ ...c, r: 2.35 }))];
  buildRail(reserve);
  pois.push(...stations);
  landmarks({ place, center, pois, clear, reserve, occupied });
  districtsW.forEach((d, di) => {
    const ids = themes[di].slice(5),
      [cx, cz] = center(d.p),
      a = (d.a * Math.PI) / 180,
      c = Math.cos(a),
      s = Math.sin(a);
    const candidates = [];
    for (let i = -70 + 0.375 * d.s; i < 70; i += 0.75 * d.s)
      for (let j = -70 + 0.5 * d.s; j < 70; j += d.s) {
        const u = i + simplex(j * 0.07, i * 0.04 + di) * d.warp,
          v = j + simplex(i * 0.07 + di, j * 0.04) * d.warp;
        const x = cx + u * c - v * s,
          z = cz + u * s + v * c;
        if (polyDist(x, z, d.p) > 0) candidates.push([x, z]);
      }
    let k = 0;
    for (const [x, z] of candidates) {
      const id = k < ids.length ? ids[k] : ids[Math.floor(rand() * ids.length)];
      for (const r of [d.s * 0.248, d.s * 0.204, 0.46])
        if (place(id, x, z, r, -a + (rand() < 0.5 ? Math.PI : 0), di)) {
          k++;
          break;
        }
    }
  });
  for (const m of HILLS) {
    const [x, z] = W([m.u, m.v]);
    for (let j = 0; j < 40; j++) if (place(21, x + rand() * 4 - 2, z + rand() * 4 - 2, 0.52)) break;
  }
  // Fit a descending sequence of smaller parcels into curved streets and unsplit blocks.
  for (const [di, d] of districtsW.entries()) {
    const ids = themes[di].slice(5),
      xs = d.p.map((q) => q[0]),
      zs = d.p.map((q) => q[1]);
    for (const r of [0.85, 0.71, 0.49, 0.34, 0.277])
      for (let x = Math.min(...xs); x < Math.max(...xs); x += r * 1.6)
        for (let z = Math.min(...zs); z < Math.max(...zs); z += r * 1.6) {
          if (polyDist(x, z, d.p) < 0 || occupied(x, z, r * 1.415)) continue;
          const q = hash(x - z * 73);
          const id =
            r < 0.3
              ? [51, 60, 66, 73, "play"][Math.floor(5 * hash(z + x))]
              : q < 0.08
                ? "play"
                : q < 0.19
                  ? 73
                  : r < 0.4
                    ? [51, 60, 66, 41, 43, 45][Math.floor(hash(z + x) * 6)]
                    : ids[Math.floor(q * ids.length)];
          const p = place(
            id,
            x,
            z,
            r,
            (-d.a * Math.PI) / 180 + (Math.floor(4 * hash(x * z)) * Math.PI) / 2,
            di,
          );
          if (p && id === "play") playground(p);
        }
  }
  for (const m of islands) {
    for (let i = 0; i < 140; i++) {
      const x = m.x + hash(i * 121 + m.x) * 19 - 9.5,
        z = m.z + hash(i * 23 + m.z) * 18 - 9;
      if (sandy(x, z)) continue;
      if (i < 32) place([44, 47, 41, 61, 73, 69][i % 6], x, z, 0.76, i * 1.67, 17);
      else filler(x, z, 0.56);
    }
  }
  // Loose palm clusters at the high-water line leave room to walk on the sand.
  for (let u = -282; u < 245; u += 1.75)
    for (let v = -177; v < 177; v += 1.75) {
      const x = u + hash(u + v) * 1.35,
        z = v + hash(v - u) * 1.35;
      if (!sandy(x, z) || wAt(x, z) < 2.5 || !clear(x, z, 0.52) || hash(x * 7 + z) > 0.36) continue;
      palmAt(x, groundAt(x, z), z, 1 + hash(z) * 0.95, x + z);
    }
  for (let i = -239; i < 240; i += 1.21)
    for (let j = -132; j < 133; j += 1.21) {
      const x = i + rand() * 0.69,
        z = j + rand() * 0.69;
      if (wAt(x, z) < 1.3 || sandy(x, z)) continue;
      const di = districtsW.findIndex((d) => polyDist(x, z, d.p) > -0.8);
      if (di >= 0) {
        const d = districtsW[di],
          ids = themes[di].slice(5);
        const id = rand() < 0.21 ? "plaza" : ids[Math.floor(rand() * ids.length)];
        const p = place(id, x, z, 0.38 + rand() * 0.29, (-d.a * Math.PI) / 180, di);
        if (p && id === "plaza") {
          const { base, row, b, tree } = kit(p);
          base();
          row(5, (u) => b(0xffffff, u, 0, 0, 0.028, 0.01, 1.28));
          tree(0.79, 0.66, 0.66);
          b(0x684536, -0.34, 0, -0.78, 0.73, 0.15, 0.13);
        }
        if (!p && clear(x, z, 0.16)) {
          treeAt(x, z, 0.49 + 0.21 * hash(x - z));
        }
      } else if (wooded(x, z)) {
        if (rand() < 0.019) place(rand() < 0.19 ? 37 : 47, x, z, 0.73, rand() * 6, 6);
        filler(x, z, 0.49 + rand() * 0.32);
        filler(x + 0.63, z + 0.62, 0.42);
      } else {
        const q = rand();
        if (q < 0.065) {
          const p = place(q < 0.035 ? 46 : "farm", x, z, 1.06, -0.39, 7);
          if (p && p.id === "farm") {
            const { base, panel, row, fence, b, cyl } = kit(p);
            base();
            fence();
            if (rand() < 0.72)
              row(4, (u) => {
                b(0x435464, u, 0, 0, 0.05, 0.29, 1.24);
                panel(u, 0.29, 0, 0.32, 1.65);
              });
            else {
              cyl(0xffffff, 0, 0, 0, 0.07, 2);
              for (let i = 0; i < 3; i++) {
                let a = i * 2.094;
                b(
                  0xffffff,
                  0.42 * Math.cos(a),
                  1.97 + 0.42 * Math.sin(a),
                  0.08,
                  0.88,
                  0.06,
                  0.04,
                  "plain",
                  "box",
                  0,
                  a,
                );
              }
            }
          }
        } else if (q < 0.22 || Math.abs((x * 0.92 + z * 0.39) % 10) < 0.84) filler(x, z, 0.4);
      }
    }
  // Keep the interchanges building-free. Plant the larger grass verges outside ramp clearances.
  for (const zone of zones)
    for (let j = 0; j < 560; j++) {
      const t = j * 2.4,
        d = zone.r * Math.sqrt(j / 560),
        x = zone.x + d * Math.cos(t),
        z = zone.z + d * Math.sin(t);
      if (wAt(x, z) > 1.9 && !allRoads.near(x, z, 0.79) && !occupied(x, z, 0.51))
        treeAt(x, z, 0.37 + 0.48 * hash(j + zone.x));
    }
  for (const [di, { p }] of districtsW.entries()) {
    const xs = p.map((v) => v[0]),
      zs = p.map((v) => v[1]);
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.5)
      for (let z = Math.min(...zs); z < Math.max(...zs); z += 0.5) {
        if (polyDist(x, z, p) < 0.5 || !clear(x, z, 0.76)) continue;
        const terrace = { x, z, R: 0.73, r: 0.51, di, id: "grove", y: groundAt(x, z), a: 0 };
        identify(terrace, lots.length, themes[di][0]);
        reserve(terrace);
        lots.push(terrace);
        counts.grove = (counts.grove || 0) + 1;
        for (let k = 0; k < 5; k++) {
          const X = x + 0.38 * Math.cos(k * 1.26),
            Z = z + 0.38 * Math.sin(k * 1.26),
            g = groundAt(X, Z);
          treeAt(X, Z, 0.5 + 0.48 * hash(x + k), g);
          part("box", "stone", 0x746c5a, X, g - 0.07, Z, 0.47, 0.22, 0.12, -k * 1.26 + Math.PI / 2);
        }
      }
  }
  // Pocket gardens fit between setbacks on blocks too small for another house.
  for (const { p } of districtsW) {
    const xs = p.map((v) => v[0]),
      zs = p.map((v) => v[1]),
      xmax = Math.max(...xs),
      zmax = Math.max(...zs);
    for (let x = Math.min(...xs); x < xmax; x += 0.74)
      for (let z = Math.min(...zs); z < zmax; z += 0.74) {
        if (polyDist(x, z, p) < 0 || !clear(x, z, 0.325) || allRoads.near(x, z, 0.49)) continue;
        const y = groundAt(x, z),
          t = hash(x + z * 29);
        part("bed", "plain", t > 0.5 ? 0x72944b : 0x597f49, x, y - 0.026, z, 0.624, 0.094, 0.617);
        for (let j = 0; j < 3; j++) {
          const theta = t * 6 + j * 2.09;
          part(
            "leaf",
            "plain",
            j === 1 ? 0x91aa56 : 0x386642,
            x + 0.122 * Math.sin(theta),
            y + 0.078,
            z + 0.122 * Math.cos(theta),
            0.226,
            0.13 + t * 0.086,
            0.211,
          );
        }
        if (t < 0.55)
          for (let j = 0; j < 5; j++) {
            const theta = t * 17 + j * 1.256;
            part(
              "ball",
              "plain",
              j % 2 === 0 ? 0xfbd9be : 0xdf614d,
              x + 0.18 * Math.cos(theta),
              y + 0.131,
              z + 0.18 * Math.sin(theta),
              0.06,
              0.071,
              0.068,
            );
          }
        if (t > 0.83) treeAt(x, z, 0.64 + t * 0.29, y);
      }
  }
  // Small irregular remnants along the survey setbacks accept planted
  // edges, paths and benches even where no building footprint will fit.
  for (const { p } of districtsW) {
    const xs = p.map((v) => v[0]),
      zs = p.map((v) => v[1]);
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.611)
      for (let z = Math.min(...zs); z < Math.max(...zs); z += 0.611) {
        if (polyDist(x, z, p) < 0 || !clear(x, z, 0.198) || clear(x, z, 0.325)) continue;
        const t = hash(39 * x - z),
          y = groundAt(x, z);
        if(t<.27)bench(x,y,z,t)
        else if(t<.66)treeAt(x,z,.36+.27*t)
        else border(x,y,z,t)
      }
  }
  streetscape(roads, clear);
  for (const [id, label] of [
    [7, "Hospital"],
    [31, "City Hall"],
    [67, "Cinema"],
  ]) {
    const lot = lots.find((p) => p.id === id);
    if (lot) pois.push({ ...lot, label });
  }
}
function playground(p) {
  const { base, b, cyl } = kit(p);
  base();
  b(0x3d947d, 0, 0, 0, 1.9, 0.024, 1.9, "plain");
  for (const k of [-1, 1]) {
    cyl(0xf9b44a, 0.52, 0, k * 0.58, 0.05, 0.77);
    b(0x353643, 0.52, 0.25, k * 0.17, 0.021, 0.52, 0.021);
  }
  b(0xff9031, 0.52, 0.75, 0, 0.06, 0.07, 1.26);
  b(0xe13829, 0.52, 0.21, 0, 0.21, 0.055, 0.42);
  b(0xffcc32, -0.4, 0.28, 0.03, 0.42, 0.055, 1.15, "plain", "box", 0, 0, 0.52);
  b(0x476efe, -0.4, 0, -0.59, 0.47, 0.6, 0.32);
  cyl(0xe85639, -0.45, 0, 0.61, 0.38, 0.12);
}
