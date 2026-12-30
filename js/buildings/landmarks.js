import {
  airportsW,
  garrison,
  HILLS,
  W,
  beachesW,
  portsW,
  piersW,
  lakesW,
  polyDist,
  rand,
  wAt,
  groundAt,
  allRoads,
} from "../terrain.js";
import { part } from "../materials.js";
import { board, stats, hash } from "../world/details.js";
import { kit } from "./archetypes.js";
const white = 0xf2f1eb,
  steel = 0x415064,
  orange = 0xf79226;
function terminal(p) {
  const { base, b, hall, row, cyl, trim } = kit(p);
  base();
  hall(0, -0.63, 1.83, 0.49, 0.51);
  row(6, (u) => b(white, u, 0.52, -0.63, 0.22, 0.13, 0.69, "steel", "roof"));
  row(3, (u) => {
    stats.aircraft++;
    b(steel, u, 0.06, -0.17, 0.13, 0.13, 0.55);
    cyl(white, u, 0.01, 0.1, 0.13, 0.29);
    b(white, u, 0.0, 0.45, 0.12, 0.13, 0.84, "plain", "ball");
    b(white, u, 0.065, 0.45, 0.5, 0.034, 0.17);
    b(orange, u, 0.12, 0.76, 0.04, 0.19, 0.13);
    trim(u, 0.11, 0.16, 0.12, 0.04, 0.08);
  });
}
function baseCamp(p) {
  const { base, fence, hall, row, helipad, cyl, b } = kit(p);
  base();
  fence();
  row(4, (u) => {
    hall(u, -0.56, 0.29, 0.49, 0.23, 0x74816b);
    b(0x728071, u, 0.18, -0.56, 0.35, 0.25, 0.58, "plain", "roof");
  });
  for (let i of [-0.62, -0.22]) {
    cyl(steel, i, 0, 0.04, 0.29, 0.22);
    b(white, i, 0.19, 0.04, 0.35, 0.36, 0.35, "plain", "ball");
    helipad(i, 0.01, 0.58, 0.37);
  }
  for (const u of [0.26, 0.65]) {
    hall(u, 0.26, 0.33, 0.82, 0.27, 0x697264);
    b(steel, u, 0, 0.7, 0.29, 0.18, 0.09);
    b(0x667350, u, 0, 0.81, 0.19, 0.09, 0.22);
  }
}
function port(p) {
  const { base, row, b } = kit(p);
  base();
  row(4, (u, i) => {
    for (let j = 0; j < 3; j++) {
      stats.containers++;
      b(
        [0xcd5133, 0x35628c, 0xc78b48, 0x438782][(i + j) % 4],
        u,
        0,
        j * 0.55 - 0.52,
        0.32,
        0.21 * (1 + Math.floor(rand() * 3)),
        0.48,
        "steel",
      );
    }
  });
  for (const u of [-0.84, 0.84]) b(orange, u, 0, 0, 0.09, 1.61, 0.12);
  b(orange, 0, 1.58, 0, 1.93, 0.12, 0.15);
  b(orange, 0.31, 1.67, 0, 0.14, 0.11, 1.89);
  b(steel, 0.31, 0.91, 0.86, 0.034, 0.77, 0.03);
}
export function landmarks({ place, center, pois, clear, reserve, occupied }) {
  function find(id, x, z, r, range, di = 0, a = 0, air = false, accept = () => true) {
    for (const f of [1, 0.75, 0.52, 0.34])
      for (let i = 0; i < 350; i++) {
        const d = range * Math.sqrt(i / 350),
          u = x + d * Math.cos(i * 2.4),
          v = z + d * Math.sin(i * 2.4);
        if (accept(u, v, r * f)) {
          const p = place(id, u, v, r * f, a, di, air);
          if (p) return p;
        }
      }
  }
  function mark(p, label) {
    if (p) pois.push({ ...p, label });
    else console.warn("Missing", label);
  }
  airportsW.forEach((field, i) => {
    const angle = i ? -0.73 : 0.53;
    for (const [j, id] of ["terminal", 22, 23, 24, 23, 80, 22, "terminal"].entries()) {
      const [x, z] = center(field.aprons[j % 2]);
      const p = find(
        id,
        x,
        z,
        id === "terminal" ? 3.35 : 1.38,
        21,
        10,
        angle,
        true,
        (u, v, r) => polyDist(u, v, field.poly) > r * 1.42,
      );
      if (p && id === "terminal") {
        terminal(p);
        if (!j) mark(p, "Hawkins International");
      }
    }
  });

  const [gx, gz] = center(garrison.poly);
  const inside = (x, z, r) => polyDist(x, z, garrison.poly) > r * 1.42 + 0.55;
  const fort = find("Military", gx, gz, 6, 22, 11, -0.73, true, inside);
  if (fort) baseCamp(fort);
  mark(fort, "Fort Calder");
  for (let j = 0; j < 74; j++)
    find(
      [29, 80, 23, 21, 12, 24, 28][j % 7],
      gx + hash(j + 11) * 70 - 35,
      gz + hash(j + 15) * 64 - 32,
      2.3,
      12,
      11,
      -0.73,
      true,
      inside,
    );
  garrison.poly.forEach(([x, z], i) => {
    const [u, v] = garrison.poly[(i + 1) % garrison.poly.length],
      length = Math.hypot(u - x, v - z),
      n = Math.ceil(length / 0.63);
    for (let j = 0; j < n; j++) {
      const t = (j + 0.5) / n,
        X = x + (u - x) * t,
        Z = z + (v - z) * t;
      if (allRoads.near(X, Z, 0.48) || wAt(X, Z) < 1.2) continue;
      part(
        "box",
        "stone",
        0x747760,
        X,
        groundAt(X, Z) + 0.125,
        Z,
        0.13,
        0.68,
        length / n + 0.01,
        Math.atan2(u - x, v - z),
      );
    }
  });
  for (const [i, m] of HILLS.entries())
    if (i % 5 === 0) {
      const [x, z] = W([m.u, m.v]),
        p = find("lookout", x, z, 1.36, 9, 6);
      if (p) {
        const { base, b, cyl } = kit(p);
        base();
        for (const k of [-0.64, 0.64]) for (const t of [-0.64, 0.64]) cyl(steel, k, 0, t, 0.1, 1.38);
        b(white, 0, 1.38, 0, 1.8, 0.12, 1.8);
        for (const k of [-0.86, 0.86]) {
          b(steel, k, 1.5, 0, 0.034, 0.19, 1.76);
          b(steel, 0, 1.5, k, 1.76, 0.19, 0.034);
        }
        mark(p, ["Hawk", "Vale", "Cedar", "Stone", "Fern"][i / 5] + " Vista");
      }
    }
  for (const [x, z, name] of [
    [-159, 40, "Westfield Zoo"],
    [59, -81, "Pine Safari"],
  ]) {
    const p = find("zoo", x, z, 4.5, 34, 7);
    if (p) {
      zoo(p);
      mark(p, name);
    }
  }

  mark(find(70, -35, 23, 5, 58, 2), "Stadium");
  mark(
    find(75, 60, 75, 4, 38, 13, 0, false, (u, v, r) => wAt(u, v) < r * 1.42 + 8),
    "Amusement Park",
  );
  find(67, 40, 79, 1.8, 11, 13);
  for (const [i, poly] of [...piersW, ...portsW].entries()) {
    const [x, z] = center(poly),
      [[a, b], [c, d]] = poly,
      theta = Math.atan2(b - d, c - a);
    for (const [j, id] of ["quay", 27, 26, 80, 25, "quay", 74, 83].entries()) {
      const p = find(id, x, z, 1.29, 20, 14, theta, false, (u, v, r) => polyDist(u, v, poly) > r);
      if (p && id === "quay") {
        port(p);
        if (!i && !j) mark(p, "Harbour");
      }
    }
    // Search the water alongside the quay for an unobstructed berth.
    for (let j = 0; j < 120; j++) {
      const u = x + Math.cos(j * 2.4) * (4 + j * 0.075),
        v = z + Math.sin(j * 2.4) * (4 + j * 0.075);
      if (wAt(u, v) > -4 || allRoads.near(u, v, 3.5)) continue;
      stats.ships++;
      const { b, hall, row } = kit({ x: u, z: v, y: -0.16, r: 3.35, a: theta });
      b(steel, 0, 0, 0, 1.93, 0.18, 0.45, "steel");
      hall(-0.7, 0, 0.32, 0.38, 0.39, white, 0.18);
      row(5, (q, k) => {
        if (k) b(k % 2 ? orange : 0xc24432, q, 0.18, 0, 0.27, 0.24, 0.39);
      });
      break;
    }
  }
  for (let i = 0; i < 12; i++) {
    const x = 184 + hash(i + 1) * 75,
      z = -108 + i * 20;
    if (wAt(x, z) > -7) continue;
    stats.ships++;
    const { b, hall, row } = kit({ x, y: -0.08, z, r: 4, a: hash(i) * 4 });
    b(steel, 0, 0, 0, 1.95, 0.15, 0.47, "steel");
    hall(-0.72, 0, 0.31, 0.39, 0.27, white, 0.15);
    row(6, (u, k) => {
      if (k) {
        b(k % 2 ? orange : 0x357988, u, 0.15, 0, 0.24, 0.18, 0.38);
        stats.containers++;
      }
    });
  }
  for (const beach of beachesW)
    for (let i = 1; i < beach.length; i++) {
      const [x, z] = beach[i - 1],
        [u, v] = beach[i],
        a = Math.atan2(z - v, u - x),
        n = Math.ceil(Math.hypot(x - u, z - v) / 2);
      for (let k = 0; k < n; k++) {
        const X = x + ((u - x) * k) / n,
          Z = z + ((v - z) * k) / n;
        const id = [11, "deck", 62, "deck", 44, 69][k % 6];
        const p = find(
          id,
          X,
          Z,
          id === 69 || id === 44 ? 1.34 : 0.63,
          6,
          3,
          a,
          false,
          (x, z, r) => wAt(x, z) < (id === 69 || id === 44 ? 7 : 3.5),
        );
        if (p && id === "deck") {
          const { base, b, cyl, row } = kit(p);
          base();
          row(7, (u) => b(0xbd956c, u, 0, 0, 0.21, 0.04, 1.93));
          cyl(white, 0, 0.04, 0, 0.04, 0.58);
          b(orange, 0, 0.62, 0, 0.96, 0.21, 0.96, "plain", "cone");
        }
      }
    }
  for (const lake of lakesW) {
    for (const [i, [x, z]] of lake.entries()) {
      find(i % 2 ? 73 : 47, x, z, 1.14, 7, 12);
      const [u, v] = center(lake),
        angle = Math.atan2(u - x, v - z);
      if (!allRoads.near(x, z, 1.6) && Math.abs(wAt(x, z)) < 0.6) {
        const { b } = kit({ x, z, y: 0.3, r: 1.5, a: angle });
        b(0x956846, 0, 0, 0, 0.26, 0.06, 2);
        for (const t of [-0.85, 0, 0.85]) b(steel, 0, -1, t, 0.14, 1.11, 0.13);
      }
    }
  }
  // Central's passenger platforms are part of the reserved regional viaduct.
  const hub = find("Central", -18.5, -7.6, 1.17, 4, 0, 0, false, (x, z) => x < -17.35 && z > -8.65);
  if (hub) {
    const { base, hall, b, row } = kit(hub);
    base();
    hall(0, 0, 1.8, 1.48, 1.22);
    row(5, (u) => b(white, u, 1.21, 0, 0.296, 0.34, 1.62, "steel", "roof"));
    board(
      "HAWKINS   /   CENTRAL",
      hub.x,
      hub.y + hub.r * 1.04,
      hub.z + hub.r * 0.85,
      1.68 * hub.r,
      0.24 * hub.r,
      0,
      "#006c71",
      "white",
    );
  }
  find(29, -91, -7.4, 1.7, 6, 9, Math.PI / 2);
}
function zoo(p) {
  const { b, base, hall, tree, cyl } = kit(p);
  base();
  b(0x7b9551, 0, 0, 0, 1.94, 0.03, 1.94, "plain");
  hall(0, 0.75, 0.74, 0.32, 0.28);
  for (const side of [-1, 1]) {
    b(white, 0, 0.03, side * 0.39, 1.88, 0.01, 0.11);
    b(steel, side * 0.15, 0.03, 0, 0.025, 0.15, 1.25);
    tree(side * 0.72, -0.66, 0.61);
    tree(side * 0.7, 0.67, 0.43);
    for (let i = 0; i < 4; i++) {
      const u = side * (0.34 + (i % 2) * 0.35),
        t = i < 2 ? -0.15 : 0.22,
        col = side < 0 ? 0xbd813f : 0x625044;
      b(col, u, 0.13, t, 0.23, 0.14, 0.115, "plain", "ball");
      for (let k of [-1, 1]) for (let j of [-1, 1]) cyl(col, u + k * 0.067, 0.03, t + j * 0.029, 0.02, 0.14);
      const h = side < 0 ? 0.26 : 0.09;
      cyl(col, u + 0.075, 0.17, t, 0.045, h);
      b(col, u + 0.1, 0.15 + h, t, 0.089, 0.074, 0.069, "plain", "ball");
    }
  }
  board(p.title, p.x, p.y + p.r * 0.315, p.z + p.r * 0.94, 0.69 * p.r, 0.15 * p.r);
}
