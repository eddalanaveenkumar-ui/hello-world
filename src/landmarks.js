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
} from "./terrain.js";
import { part } from "./materials.js";
import { board, stats, hash } from "./world/details.js";
import { kit } from "./buildings.js";
const white = 0xf2f1eb,
  steel = 0x415064,
  orange = 0xf79226;
function terminal(p) {
  const { base, b, hall, row, cyl, trim } = kit(p);
  base();
  hall(0, -0.63, 1.83, 0.49, 0.51);
  b(0x56819e, 0, 0.04, -0.365, 1.79, 0.42, 0.034, "glass");
  for (let k = -12; k <= 12; k++) b(white, k * 0.074, 0.02, -0.338, 0.012, 0.48, 0.03, "steel");
  b(0x344456, 0, 0.445, -0.355, 1.92, 0.058, 0.27, "steel");
  for (const side of [-1, 1])
    for (let j = 0; j < 3; j++) {
      cyl(0xd5dee2, side * 0.91, 0.005, 0.25 + j * 0.175, 0.13, 0.15);
      cyl(orange, side * 0.91, 0.124, 0.25 + j * 0.175, 0.134, 0.022);
    }
  row(6, (u) => b(white, u, 0.52, -0.63, 0.22, 0.13, 0.69, "steel", "roof"));
  row(3, (u) => {
    stats.aircraft++;
    b(steel, u, 0.06, -0.17, 0.13, 0.13, 0.55);
    b(0x55839d, u, 0.087, -0.17, 0.143, 0.067, 0.54, "glass");
    for (let k = 0; k < 6; k++) b(white, u, 0.065, -0.31 + k * 0.067, 0.147, 0.115, 0.012, "steel");
    for (const s of [-1, 1]) {
      b(steel, u + s * 0.131, 0.031, 0.38, 0.065, 0.066, 0.182, "steel", "ball");
      b(white, u + s * 0.165, 0.079, 0.476, 0.28, 0.026, 0.105, "steel", "box", s * -0.44);
      b(white, u + s * 0.058, 0.09, 0.764, 0.121, 0.021, 0.068, "steel", "box", s * -0.38);
      for (let j = 0; j < 14; j++)
        b(0x1b3b53, u + s * 0.058, 0.071, 0.234 + j * 0.029, 0.007, 0.012, 0.016, "plain");
      b(0x282e34, u + s * 0.037, 0.002, 0.438, 0.021, 0.044, 0.038, "plain", "ball");
    }
    b(0x193451, u, 0.082, 0.103, 0.081, 0.024, 0.092, "glass", "ball");
    b(white, u + 0.211, 0, 0.025, 0.079, 0.047, 0.173);
    b(orange, u + 0.211, 0.046, -0.024, 0.079, 0.035, 0.064);
    for (let j = 0; j < 3; j++) b(steel, u + 0.212, 0, 0.168 + j * 0.067, 0.069, 0.041, 0.056);
    cyl(steel, u + 0.065, 0.01, 0.061, 0.052, 0.126);
    b(white, u, 0.018, 0.45, 0.12, 0.13, 0.84, "plain", "ball");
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
  const palette = [0xb24626, 0x365c81, 0xe29630, 0x246a59, 0xd4cab4, 0x88382d];
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 4; j++) {
      const u = (i - 3) * 0.223,
        v = (j - 1.5) * 0.431,
        n = 1 + Math.floor(hash(p.x + i * 17 + j) * 4);
      for (let k = 0; k < n; k++) {
        stats.containers++;
        b(
          palette[Math.floor(hash(p.z + i * 23 + j * 7 + k) * 6)],
          u,
          k * 0.172,
          v,
          0.18,
          0.167,
          0.397,
          "rib",
        );
        b(steel, u, k * 0.172 + 0.164, v, 0.181, 0.009, 0.398, "plain");
      }
    }
  for (const k of [-1, 1]) {
    for (const j of [-1, 1]) {
      b(0xf2b544, k * 0.82, 0, 0.46 + j * 0.16, 0.048, 0.93, 0.058, "steel");
      b(steel, k * 0.82, 0, 0.46 + j * 0.16, 0.096, 0.093, 0.15);
    }
    b(0xffbf44, 0, 0.91, 0.46 + k * 0.16, 1.72, 0.089, 0.06);
    for (let n = 0; n < 5; n++) b(steel, k * 0.944, 0.008, n * 0.37 - 0.72, 0.046, 0.079, 0.06);
  }
  b(white, 0.72, 0.91, 0.45, 0.15, 0.16, 0.19, "glass");
  for (const u of [-0.84, 0.84]) b(orange, u, 0, 0, 0.09, 1.61, 0.12);
  b(orange, 0, 1.58, 0, 1.93, 0.12, 0.15);
  b(orange, 0.31, 1.67, 0.45, 0.14, 0.11, 2.74);
  for (const k of [-1, 1]) {
    b(orange, 0.31 + k * 0.06, 1.69, 0, 0.025, 0.57, 0.025);
    b(steel, 0.31 + k * 0.06, 1.68, 0.85, 0.013, 0.013, 1.8, "steel", "box", 0, 0, 0.32);
    b(steel, 0.31 + k * 0.06, 0.84, 1.39, 0.009, 0.85, 0.009);
  }
  b(orange, 0.31, 0.79, 1.39, 0.28, 0.07, 0.18);
  b(white, -0.922, 0.02, -0.49, 0.11, 0.14, 0.28);
  b(0xe05825, -0.922, 0.14, -0.59, 0.11, 0.09, 0.083);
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
    field.runways.forEach(([[x, z], [u, v]], ri) => {
      const a = Math.atan2(u - x, v - z),
        l = Math.hypot(u - x, v - z);
      for (let t = -4; t < l + 4; t += 0.86)
        for (const k of [-1, 1]) {
          const off = (t < 0 || t > l ? 0.53 : 1.32) * k;
          part(
            "box",
            "led",
            t < 0 || t > l ? 0xff4726 : 0xffeeae,
            x + Math.sin(a) * t + Math.cos(a) * off,
            0.747 + 0.004 * ri,
            z + Math.cos(a) * t - Math.sin(a) * off,
            0.072,
            0.032,
            0.073,
            a,
          );
        }
    });
    for (const [[x, z], [u, v]] of field.taxi) {
      const a = Math.atan2(u - x, v - z);
      for (const t of [0.07, 0.93])
        for (const d of [-0.04, 0.04])
          part(
            "box",
            "plain",
            0xffcb41,
            x + (u - x) * t + d * Math.sin(a),
            0.72,
            z + (v - z) * t + d * Math.cos(a),
            1.05,
            0.003,
            0.03,
            a,
          );
    }
    field.poly.forEach(([x, z], i) => {
      const [u, v] = field.poly[(i + 1) % field.poly.length],
        n = Math.ceil(Math.hypot(u - x, v - z));
      for (let j = 0; j < n; j++) {
        const X = x + ((u - x) * (j + 0.5)) / n,
          Z = z + ((v - z) * (j + 0.5)) / n;
        if (!allRoads.near(X, Z, 0.7))
          part(
            "box",
            "steel",
            steel,
            X,
            groundAt(X, Z) + 0.107,
            Z,
            0.034,
            0.224,
            1,
            Math.atan2(u - x, v - z),
          );
      }
    });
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
      if (p && id === 24) {
        const { b } = kit(p);
        b(white, 0, 0.83, 0, 0.55, 0.55, 0.55, "plain", "ball");
      }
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
    // Tile unused hardstand in the local quay basis, leaving handling aisles.
    for (let col = -34; col <= 34; col++)
      for (let row = -20; row <= 20; row++) {
        const u = col * 1.03,
          v = row * 1.17;
        const X = x + u * Math.cos(theta) + v * Math.sin(theta),
          Z = z - u * Math.sin(theta) + v * Math.cos(theta);
        if (polyDist(X, Z, poly) < 0.5 || !clear(X, Z, 0.494)) continue;
        reserve({ x: X, z: Z, R: 0.494 });
        const g = groundAt(X, Z);
        for (let j = -1; j <= 1; j++) {
          const count = 1 + Math.floor(hash(X + Z + j) * 4);
          for (let k = 0; k < count; k++) {
            stats.containers++;
            part(
              "box",
              "rib",
              [0xc24f3b, 0x21537d, 0x28705d, 0xe59145, 0xd1d0c4][Math.floor(hash(X + j * 14 + Z + k) * 5)],
              X + j * 0.247 * Math.cos(theta),
              g + 0.111 + k * 0.222,
              Z - j * 0.247 * Math.sin(theta),
              0.229,
              0.218,
              0.64,
              theta,
            );
          }
        }
      }
    // Search the water alongside the quay for an unobstructed berth.
    for (let j = 0; j < 120; j++) {
      const u = x + Math.cos(j * 2.4) * (4 + j * 0.075),
        v = z + Math.sin(j * 2.4) * (4 + j * 0.075);
      if (wAt(u, v) > -4 || allRoads.near(u, v, 3.5)) continue;
      stats.ships++;
      const { b, hall, row } = kit({ x: u, z: v, y: -0.16, r: 3.35, a: theta });
      b(steel, 0, 0, 0, 1.93, 0.18, 0.45, "hull");
      hall(-0.7, 0, 0.32, 0.38, 0.39, white, 0.18);
      row(5, (q, k) => {
        if (k)
          for (let j = -1; j <= 1; j++)
            for (let level = 0; level < 3; level++) {
              b(
                [orange, 0x963723, 0x267574, 0x2d5583, white][(k + j + level) % 5],
                q,
                0.18 + 0.09 * level,
                j * 0.135,
                0.27,
                0.088,
                0.13,
                "rib",
              );
              stats.containers++;
            }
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
    b(steel, 0, 0, 0, 1.95, 0.15, 0.47, "hull");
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
