import { frontage, crown } from "./facade.js";
import { compound, lotSign, beacon, treeAt, hash } from "../world/details.js";
import * as T from "three";
import { part } from "../materials.js";
import { rand } from "../terrain.js";
const steel = 0x465363,
  white = 0xebece3,
  red = 0xd74932,
  blue = 0x245685,
  green = 0x74a653,
  gold = 0xffab3c;
export function kit(p) {
  const { x, z, y, r, a = 0, palette = [0xd6d8cf, 0x467184, 0x42edff], depth = 0.2, variant = 0, id } = p;
  const [wall, glass, accent] = palette.map((v) => new T.Color(v).multiplyScalar(0.62 + rand() * 0.75));
  wall.offsetHSL((variant - 0.5) * 0.09, variant * 0.14, hash(x) * 0.16 - 0.1);
  glass.offsetHSL((variant - 0.5) * 0.1, 0.05, hash(z) * 0.23 - 0.14);
  const c = Math.cos(a),
    s = Math.sin(a);
  // Keep the plinth and compound at the full surveyed footprint.
  let structure = false;
  const home = [41, 43, 44, 45, 46, 47].includes(id);
  const aspect = home ? 0.974 + 0.062 * hash(x) : 0.76 + 0.235 * hash(variant * 31),
    length = home ? 0.96 + 0.074 * hash(z) : 0.72 + 0.275 * hash(variant * 17);
  const vertical = home ? 1.04 + 0.25 * variant : 0.82 + 0.49 * hash(variant * 29);
  // Coordinates are local to the parcel. Heights start at the bottom of each component.
  function b(col, u, v, t, w, h, d, m = "stone", shape = "box", yaw = 0, roll = 0, pitch = 0) {
    if (structure) {
      u *= aspect;
      w *= aspect;
      t *= length;
      d *= length;
      v *= vertical;
      h *= vertical;
    }
    part(
      shape,
      m,
      col,
      x + r * (u * c + t * s),
      y + r * (v + (shape === "ring" && pitch ? 0 : h / 2)),
      z + r * (t * c - u * s),
      r * w,
      r * h,
      r * d,
      a + yaw,
      roll,
      pitch,
    );
  }
  const cyl = (col, u, v, t, w, h, d = w) => b(col, u, v, t, w, h, d, "steel", "round");
  const trim = (u, v, t, w, h, d, col = accent) => b(col, u, v, t, w, h, d, "trim");
  const panel = (u, v, t, w, d) => b(blue, u, v, t, w, 0.05, d, "solar");
  function hall(u, t, w, d, h, col = wall, v = 0) {
    if (structure) frontage(p, u, t, w, d, h, v, b);
    const retail = (id >= 49 && id <= 69) || id === 76 || id === 42 || id === 77;
    const tall = h > 1.7;
    b(col, u, v, t, w, h, d);
    if (tall) {
      b(glass, u, v + 0.07, t, w + 0.029, h - 0.16, d + 0.029, "glass");
      for (let side of [-1, 1]) {
        for (let j = -1; j <= 1; j++)
          b(steel, u + side * (w * 0.5 + 0.019), v, t + j * d * 0.316, 0.036, h, 0.021, "steel");
      }
      const fins = 2 + Math.floor(variant * 5);
      for (let j = 0; j <= fins; j++) {
        const q = j / fins - 0.5;
        b(j === 0 || j === fins ? col : steel, u + q * (w - 0.05), v, t, 0.036, h + 0.033, d + 0.058, "steel");
      }
      for (let j = 0.37; j < h - 0.08; j += 0.34 + variant * 0.31)
        b(col, u, v + j, t, w + 0.062, 0.027, d + 0.065, "steel");
    }
    if (v === 0 && w > 0.56 && retail) {
      const front = t + d / 2 + 0.048,
        H = Math.min(0.34, h * 0.69);
      b(0x172435, u, 0, front, w * 0.94, H, 0.039, "steel");
      b(0x73a7b8, u, 0.026, front + 0.022, w * 0.9, H - 0.047, 0.012, "glass");
      for (const k of [-0.43, -0.15, 0.15, 0.43]) b(steel, u + k * w, 0, front + 0.039, 0.021, H, 0.03);
      b(0xfadba8, u, H - 0.028, front + 0.042, w * 0.89, 0.012, 0.015, "led");
      b(0x242c3c, u, H, front + 0.028, w * 0.96, 0.026, 0.14, "steel");
      for (const k of [-1, 1]) b(0xfafafa, u + k * 0.028, 0.062, front + 0.044, 0.009, 0.081, 0.011, "steel");
      if (id === 76 || id === 42 || id === 69 || id === 55 || id === 53 || id === 61 || id === 77) {
        b(steel, u, H + 0.024, front + 0.046, w * 0.96, 0.118, 0.07);
        lotSign(p, p.title, u, H + 0.084, front + 0.085, w * 0.93, 0.112);
      }
    }
    b(glass, u, v + h * 0.28, t, w + 0.018, h * 0.55, d + 0.018, "glass");
    b(steel, u, v + h - 0.04, t, w + 0.06, 0.08, d + 0.06, "steel");
    trim(u, v + h * 0.84, t + d / 2 + 0.02, w, 0.032, 0.035);
    b(steel, u, v, t + d / 2 + 0.015, w * 0.24, h * 0.45, 0.05, "steel");
  }
  function mast(u, t, h, v = 0) {
    cyl(steel, u, v, t, 0.055, h);
    for (let j = 1; j <= 3; j++) cyl(white, u, v + (h * j) / 4, t, 0.18, 0.046);
    beacon(
      x + r * (u * aspect * c + t * length * s),
      y + r * (v + h) * vertical,
      z + r * (t * length * c - u * aspect * s),
    );
    if (id === 21)
      for (let j = 0; j < 3; j++) {
        const q = j * 2.094;
        b(white, u + 0.1 * Math.cos(q), v + h * 0.8, t + 0.1 * Math.sin(q), 0.09, 0.41, 0.06, "steel", "box", -q);
      }
  }
  function helipad(u, v, t, w) {
    cyl(steel, u, v, t, w, 0.05);
    for (let i of [-1, 1]) trim(u + i * w * 0.16, v + 0.05, t, 0.05, 0.016, w * 0.51, white);
    trim(u, v + 0.05, t, w * 0.35, 0.016, 0.045, white);
  }
  function tree(u, t, h) {
    treeAt(x + r * (u * c + t * s), z + r * (t * c - u * s), h * r, y);
  }
  function row(n, fn) {
    for (let i = 0; i < n; i++) fn(((i - (n - 1) / 2) * 1.56) / n, i);
  }
  function fence() {
    for (const k of [-0.94, 0.94]) {
      b(wall, k, 0, 0, 0.06, 0.26, 1.94);
      b(wall, 0, 0, k, 1.86, 0.26, 0.06);
    }
  }
  function sheds(n, col = wall) {
    row(n, (u) => {
      hall(u, -0.28, 1.43 / n, 1, 0.58, col);
      b(steel, u, 0.54, -0.28, 1.5 / n, 0.24, 1.03, "steel", "roof");
    });
  }
  function tank(u, t, h, w = 0.42) {
    cyl(white, u, 0, t, w, h);
    cyl(steel, u, h * 0.76, t, w + 0.02, 0.06);
  }
  function stack(u, t, h) {
    cyl(red, u, 0, t, 0.14, h);
    cyl(white, u, h * 0.8, t, 0.15, 0.12);
  }
  function shop(col, h = 0.58, w = 1.54) {
    h *= 0.87 + variant * 0.36;
    hall(0, -0.18, w, 1, h, col);
    const fabric = ["#84382b", "#0b3543", "#204536", "#654037", "#49365b", "#193c67"][Math.floor(variant * 6)];
    const height = h * 0.72 + 0.153;
    b(steel, 0, height - 0.07, 0.57, w, 0.14, 0.07);
    lotSign(p, p.title, 0, height, 0.611, w * 0.96, 0.137, fabric, "#fff5c4");
    const stripes = 5 + 2 * Math.floor(variant * 4);
    for (let j = 0; j < stripes; j++)
      b(
        j % 2 ? col : white,
        ((j - (stripes - 1) / 2) * w) / stripes,
        h * 0.72 + 0.095,
        0.49,
        w / stripes,
        0.024,
        0.284,
        "plain",
        "box",
        0,
        0,
        0.14,
      );
    b(col, 0, h * 0.72, 0.46, w + 0.12, 0.09, 0.33, "steel");
    trim(0, h * 0.74, 0.633, w + 0.1, 0.058, 0.025, col);
    b(steel, -0.32, h + 0.04, -0.35, 0.34, 0.13, 0.29, "steel");
  }
  function tower(h, u = 0, w = 1.32, v = 0.44) {
    const style = Math.floor(hash(variant * 11) * 7);
    if (structure && h > 1.5 && style < 6) {
      const n = Math.max(5, Math.min(23, Math.round(h / (0.32 + variant * 0.21)))),
        floor = h / n;
      const shape = ["round", "box", "tower", "box", "round", "box"][style];
      const finish = glass.clone().offsetHSL((hash(x + z) - 0.5) * 0.16, 0.06, 0.07);
      for (let i = 0; i < n; i++) {
        const f = i / n,
          angle = style === 1 ? f * (0.78 + 0.75 * variant) : 0;
        const scale =
          style === 1
            ? 0.71
            : style === 2
              ? 1 - 0.36 * f
              : style === 3
                ? 1 - 0.125 * Math.floor(f * 4)
                : style === 4
                  ? 0.86 + 0.115 * Math.cos(f * 6)
                  : 0.91;
        const width = w * scale,
          depth = width * (style === 4 ? 0.73 : 0.95),
          base = v + i * floor;
        b(finish, u, base, 0, width, floor + 0.002, depth, "glass", shape, angle);
        b(
          i === n - 1 ? accent : wall,
          u,
          base + floor - 0.042,
          0,
          width + 0.084,
          0.044,
          depth + 0.084,
          i === n - 1 ? "trim" : "steel",
          shape,
          angle,
        );
        if (style === 5)
          for (let k of [-1, 1]) {
            b(
              white,
              u,
              base + floor * 0.5 - 0.022,
              k * depth * 0.51,
              Math.hypot(width, floor),
              0.044,
              0.045,
              "steel",
              "box",
              0,
              (i % 2 ? 1 : -1) * Math.atan2(floor, width),
            );
          }
      }
      b(steel, u, v + h, 0, w * 0.41, 0.14, w * 0.4, "steel");
      panel(u, v + h + 0.141, 0, w * 0.42, w * 0.42);
      if (h > 5) beacon(x + r * u * aspect * c, y + r * (v + h + 0.22) * vertical, z - r * u * aspect * s);
      return;
    }
    if (structure) crown(p, b, u, w, h, v);
    b(glass, u, v, 0, w, h, w, "glass", "tower");
    if (h > 5) beacon(x + r * u * aspect * c, y + r * (v + h + 0.32) * vertical, z - r * u * aspect * s);
    for (let j = 0; j < 8; j++) {
      const q = (j * Math.PI) / 4;
      b(
        j % 3 === 0 ? accent : steel,
        u + w * 0.49 * Math.sin(q),
        v,
        w * 0.49 * Math.cos(q),
        0.021,
        h + 0.05,
        0.04,
        j % 3 === 0 ? "trim" : "steel",
        "box",
        q,
      );
    }
    for (const k of [-1, 1]) {
      b(wall, u + k * w * 0.415, v, 0, 0.12, h + 0.1, w * 0.44);
      b(steel, u, v, k * w * 0.49, w * 0.115, h + 0.18, 0.08, "steel");
    }
    for (let i = 1; i <= 4; i++)
      b(
        i === 4 ? accent : wall,
        u,
        v + (i * h) / 4 - 0.065,
        0,
        w + 0.07,
        0.065,
        w + 0.07,
        i === 4 ? "trim" : "stone",
        "tower",
      );
    b(steel, u, v + h, 0, w * 0.55, 0.23, w * 0.51, "steel");
    panel(u, v + h + 0.23, 0, w * 0.56, w * 0.52);
  }
  return {
    b,
    cyl,
    hall,
    trim,
    mast,
    tree,
    helipad,
    tank,
    panel,
    row,
    fence,
    sheds,
    stack,
    shop,
    tower,
    wall,
    glass,
    accent,
    base: () => {
      b(0x8e9693, 0, -depth / r, 0, 1.98, depth / r, 1.98, "road");
      compound(p, b);
      p.baseY = y - depth;
      if (p.buildings > 0) {
        structure = true;
        p.profile = [aspect, vertical, length];
      }
    },
  };
}
export function build(id, lot) {
  const {
    b,
    cyl,
    hall,
    trim,
    mast,
    tree,
    helipad,
    tank,
    panel,
    row,
    fence,
    sheds,
    stack,
    shop,
    tower,
    wall,
    glass,
    accent,
    base,
  } = kit(lot);
  const h = lot.h || 2;
  base();
  const cross = (v, t) => {
    trim(0, v, t, 0.42, 0.105, 0.05, red);
    trim(0, v - 0.15, t, 0.11, 0.41, 0.06, red);
  };
  const sign = (col, v) => {
    b(steel, 0.78, 0, 0.76, 0.05, v, 0.05);
    trim(0.78, v - 0.28, 0.76, 0.31, 0.34, 0.09, col);
  };
  const bays = (n, col) => {
    hall(0, -0.24, 1.68, 1, 0.74, col);
    row(n, (u) => b(steel, u, 0, 0.29, 1.29 / n, 0.5, 0.06, "steel"));
  };
  const house = (u, t, w, col) => {
    hall(u, t, w, 0.78, 0.49);
    col = lot.variant > 0.5 ? col : 0x924b36;
    b(steel, u + w * 0.32, 0.48, t - 0.12, 0.11, 0.38, 0.11);
    b(white, u, 0.29, t + 0.47, w * 0.48, 0.045, 0.23);
    if (lot.variant < 0.32) {
      b(col, u, 0.536, t, w * 1.036, 0.064, 0.89, "steel");
      panel(u, 0.603, t, w * 0.71, 0.54);
    } else b(col, u, 0.426, t, w * 1.08, 0.31 + lot.variant * 0.24, 0.924, "steel", "roof");
  };
  const basin = (u, t, w) => {
    cyl(white, u, 0, t, w, 0.23);
    cyl(blue, u, 0.23, t, w * 0.88, 0.02);
    b(steel, u, 0.26, t, w, 0.04, 0.05);
  };
  switch (id) {
    case 1:
      hall(0, 0, 1.7, 1.4, 0.74, blue);
      tower(1.8, 0, 1, 0.78);
      mast(0.6, 0, 1, 0.78);
      break;
    case 2:
      shop(blue);
      mast(-0.59, 0, 0.72, 0.62);
      break;
    case 3:
      hall(-0.4, 0, 0.68, 1.45, 0.56, blue);
      sign(gold, 1);
      mast(0.45, -0.4, 1.5);
      break;
    case 4:
      house(0, -0.2, 1.38, 0x845035);
      sign(gold, 0.75);
      break;
    case 5:
      bays(4, red);
      hall(-0.64, -0.51, 0.4, 0.55, 1.45, red);
      break;
    case 6:
      sheds(2, red);
      tank(0.64, 0.63, 0.65);
      break;
    case 7:
      hall(0, 0, 1.77, 1.53, 0.8, white);
      hall(0, -0.21, 1.37, 1, 1.45, white, 0.84);
      helipad(0, 2.33, -0.2, 1);
      cross(1.55, 0.33);
      break;
    case 8:
      shop(white, 0.75);
      cross(0.37, 0.37);
      break;
    case 9:
      bays(3, white);
      cross(0.88, 0.26);
      break;
    case 10:
      hall(0, 0, 1.45, 1, 0.58, red);
      cyl(white, 0.47, 0, -0.2, 0.38, 1.43);
      mast(0.47, -0.2, 0.61, 1.43);
      break;
    case 11:
      for (const i of [-0.3, 0.3]) b(white, i, 0, 0, 0.08, 0.8, 0.61);
      hall(0, 0, 0.88, 0.74, 0.48, red, 0.8);
      cross(1, 0.41);
      break;
    case 12:
      fence();
      sheds(3);
      for (const i of [-0.82, 0.82])
        for (const j of [-0.82, 0.82]) {
          cyl(steel, i, 0, j, 0.17, 0.86);
          hall(i, j, 0.24, 0.24, 0.25, wall, 0.86);
        }
      break;
    case 13:
      hall(0, -0.56, 1.6, 0.58, 0.7);
      for (const u of [-0.57, 0]) {
        cyl(wall, u, 0.01, 0.34, 0.5, 1.07);
        cyl(steel, u, 1.08, 0.34, 0.54, 0.08);
      }
      b(white, 0.56, 0, 0.33, 0.69, 0.81, 0.69, "steel", "ball");
      break;
    case 14:
      fence();
      row(4, (u) => {
        tank(u, 0.36, 0.51, 0.3);
        mast(u, -0.5, 1.49);
        b(steel, u, 1, -0.5, 0.36, 0.06, 0.07);
      });
      break;
    case 15:
      basin(-0.41, 0, 1);
      basin(0.49, 0.4, 0.72);
      hall(0.5, -0.5, 0.64, 0.53, 0.4);
      break;
    case 16:
      cyl(steel, 0, 0, 0, 0.23, 1.4);
      tank(0, 0, 0.1);
      cyl(white, 0, 1.35, 0, 1, 0.62);
      b(blue, 0, 1.97, 0, 1.05, 0.22, 1.05, "steel", "cone");
      break;
    case 17:
      row(3, (u) => {
        basin(u, -0.4, 0.48);
        basin(u, 0.38, 0.5);
      });
      break;
    case 18:
      fence();
      row(5, (u) => b(0x846849, u, 0, rand() - 0.5, 0.57, 0.4 + rand() * 0.55, 0.83, "plain", "leaf"));
      break;
    case 19:
      sheds(3, green);
      row(4, (u) => b(blue, u, 0, 0.63, 0.32, 0.25, 0.48));
      break;
    case 20:
      bays(5, green);
      tank(0.7, 0.67, 0.5);
      break;
    case 21:
      mast(0, 0, 3.3);
      hall(0.43, -0.38, 0.48, 0.5, 0.34);
      for (let k of [-1, 1]) b(steel, k * 0.19, -0.02, 0, 0.04, 2, 0.04, "steel", "box", 0, k * 0.19);
      break;
    case 22:
      cyl(wall, 0, 0, 0, 0.52, 2.7);
      hall(0, 0, 1.19, 1.16, 0.58, steel, 2.68);
      mast(0, 0, 0.75, 3.3);
      b(white, 0, 3.8, 0, 0.64, 0.23, 0.08);
      break;
    case 23:
      bays(6, blue);
      panel(0, 0.78, -0.24, 1.53, 0.86);
      break;
    case 24:
      bays(2, red);
      mast(0.52, 0, 1.02, 0.78);
      break;
    case 25:
      hall(0, 0, 1.74, 1, 0.52);
      tower(1.53, -0.35, 0.81, 0.56);
      break;
    case 26:
      bays(3, blue);
      hall(0.48, -0.22, 0.6, 0.74, 0.58, white, 0.78);
      break;
    case 27:
      b(blue, 0, 0, 0, 1, 0.04, 1.92);
      for (const i of [-0.66, 0.66]) b(gold, i, 0, 0, 0.12, 1.2, 0.21);
      b(gold, 0, 1.2, 0, 1.77, 0.14, 0.2);
      break;
    case 28:
      bays(4, gold);
      row(3, (u) => b(blue, u, 0.01, 0.63, 0.27, 0.22, 0.62));
      break;
    case 29:
      sheds(3, blue);
      row(3, (u) => b(steel, u, 0, 0.59, 0.17, 0.03, 0.8));
      break;
    case 30:
      fence();
      hall(-0.5, -0.6, 0.54, 0.4, 0.35);
      row(5, (u) => b(red, u, 0, 0.45, 0.21, 0.16, 0.52));
      break;
    case 31:
      hall(0, 0, 1.7, 1.31, 0.79, white);
      b(white, 0, 0.56, 0, 1.14, 1.13, 1.14, "steel", "ball");
      mast(0, 0, 0.44, 1.66);
      row(6, (u) => cyl(white, u, 0, 0.78, 0.11, 0.82));
      break;
    case 32:
      hall(0, -0.15, 1.7, 1.25, 1);
      row(7, (u) => b(white, u, 0, 0.64, 0.13, 1, 0.2));
      b(white, 0, 1, 0, 1.86, 0.21, 1.69);
      break;
    case 33:
      bays(5, blue);
      sign(red, 0.85);
      break;
    case 34:
      shop(0x64889a, 0.86);
      row(6, (u) => trim(u, 0.01, 0.82, 0.018, 0.01, 0.32, white));
      break;
    case 35:
      hall(0, -0.67, 1.69, 0.42, 0.94);
      for (const u of [-0.65, 0.65]) hall(u, 0.26, 0.44, 1.2, 0.72);
      tree(0, 0.2, 0.68);
      break;
    case 36:
      hall(0, 0, 1.62, 1.28, 0.87);
      b(wall, 0, 0.94, 0, 1.86, 0.13, 1.67, "stone", "box", 0.13);
      row(6, (u) => b(wall, u, 0, 0.71, 0.052, 0.94, 0.1));
      break;
    case 37:
      house(0, 0, 1, green);
      mast(0.78, 0.35, 1.7);
      break;
    case 38:
      sheds(2, green);
      tree(0.5, 0.68, 0.56);
      break;
    case 39:
      hall(0, -0.5, 1.55, 0.54, 0.49);
      row(5, (u) => b(steel, u, 0, 0.27, 0.055, 0.4, 0.8));
      fence();
      break;
    case 40:
      sheds(2, gold);
      row(5, (u) => b(gold, u, 0, 0.6, 0.19, 0.33, 0.19, "plain", "cone"));
      break;
    case 41:
      house(-0.12, -0.21, 1.37, 0x516272);
      tree(0.55, 0.42, 0.87);
      break;
    case 42:
      hall(0, 0, 1.72, 1.64, 0.4);
      tower(h);
      if (h <= 1.5 || hash(lot.variant * 11) >= 6 / 7)
        for (let i = 0.84; i < h + 0.44; i += 0.55) b(wall, 0, i, 0.67, 1, 0.047, 0.28);
      break;
    case 43:
      row(3, (u) => {
        hall(u, 0, 0.47, 1.23, 0.89);
        panel(u, 0.94, 0, 0.44, 0.89);
      });
      break;
    case 44:
      hall(0, -0.31, 1.6, 0.94, 0.5, white);
      hall(0.26, -0.23, 1.21, 1.1, 0.43, white, 0.54);
      b(0x43dada, -0.25, 0.01, 0.59, 1.12, 0.045, 0.54, "glass");
      tree(0.67, 0.61, 0.68);
      break;
    case 45:
      row(3, (u) => {
        hall(u, -0.26, 0.36, 1, 0.33, white);
        tree(u, 0.64, 0.42);
      });
      break;
    case 46:
      house(-0.47, 0.4, 0.75, red);
      hall(0.45, -0.39, 0.73, 0.8, 0.68, red);
      tank(-0.52, -0.51, 1.16, 0.53);
      break;
    case 47:
      house(0, 0, 1.23, 0x663e2d);
      stack(0.45, -0.13, 1.05);
      tree(-0.68, 0.56, 0.9);
      break;
    case 48:
      for (const k of [-0.54, 0.54]) hall(k, 0, 0.67, 1.6, 1.74, 0xbf8067);
      hall(0, 0, 0.54, 0.42, 0.32, wall, 0.89);
      break;
    case 49:
      shop(wall, 1.1, 1.78);
      cyl(glass, 0, 0, 0.46, 0.86, 1.38);
      break;
    case 50:
      shop(green, 0.77, 1.74);
      panel(0.28, 0.82, 0, 0.91, 0.49);
      break;
    case 51:
      shop(gold, 0.44, 1.15);
      sign(green, 0.77);
      break;
    case 52:
      hall(0, -0.66, 1.5, 0.39, 0.46);
      for (const i of [-0.45, 0.45]) {
        cyl(steel, i, 0, 0.28, 0.08, 0.73);
        b(red, i, 0, 0.28, 0.21, 0.26, 0.21);
      }
      trim(0, 0.73, 0.28, 1.5, 0.096, 0.87);
      sign(red, 1.1);
      break;
    case 53:
      row(3, (u, i) => {
        hall(u, 0, 0.49, 1.22, 0.55);
        trim(u, 0.39, 0.65, 0.46, 0.11, 0.1, [blue, red, green][i]);
      });
      break;
    case 54:
      bays(3, gold);
      sign(gold, 1.24);
      break;
    case 55:
      hall(0, -0.39, 1.72, 0.92, 0.7);
      row(4, (u) => b(white, u, 0.02, 0.5, 0.28, 0.17, 0.56, "steel"));
      break;
    case 56:
      shop(0xdc869a, 0.89, 1.13);
      trim(0.5, 0.03, 0.35, 0.05, 0.92, 0.08);
      break;
    case 57:
      shop(0xa37757, 0.53, 1.23);
      row(5, (u) => b(steel, u * 0.8, 0, 0.37, 0.032, 0.42, 0.05));
      break;
    case 58:
      shop(red, 0.62, 1.11);
      sign(gold, 1.29);
      break;
    case 59:
      shop(0x43ccc0, 0.52);
      cyl(red, -0.61, 0, 0.16, 0.55, 0.67);
      break;
    case 60:
      shop(0x965434, 0.55, 1.02);
      for (const i of [-0.57, 0.57]) cyl(wall, i, 0, 0.74, 0.28, 0.17);
      break;
    case 61:
      house(0, -0.36, 1.45, blue);
      row(4, (u) => cyl(white, u, 0, 0.53, 0.3, 0.23));
      break;
    case 62:
      row(2, (u, i) => {
        hall(u, 0, 0.62, 0.81, 0.47);
        trim(u, 0.51, 0, 0.7, 0.08, 1, i ? gold : red);
      });
      break;
    case 63:
      shop(0x844b37, 0.72);
      sign(red, 0.87);
      tank(-0.68, 0.71, 0.41, 0.34);
      break;
    case 64:
      shop(steel, 1.24);
      row(7, (u) => trim(u, 0.07, 0.36, 0.049, 1.28, 0.06, 0xff43cf));
      break;
    case 65:
      hall(-0.32, 0, 1, 1.55, 0.84, red);
      row(3, (u) => tank(0.55, u, 1.16, 0.44));
      break;
    case 66:
      shop(0xff9cb5, 0.46, 1.17);
      b(white, 0, 0.49, 0, 0.47, 0.49, 0.47, "plain", "ball");
      break;
    case 67:
      bays(3, steel);
      b(steel, 0, 0.76, -0.24, 1.73, 0.87, 1.1);
      trim(0, 0.89, 0.33, 1.53, 0.64, 0.05);
      trim(0, 0.69, 0.56, 1.83, 0.11, 0.67, gold);
      break;
    case 68:
      shop(blue, 0.73);
      row(5, (u) => cyl(white, u, 0.78, 0, 0.11, 0.46));
      break;
    case 69:
      for (let i = 0; i < 4; i++)
        hall(0, i * -0.14, 1.74 - i * 0.17, 1.56 - i * 0.24, h / 4, white, i * (h / 4 + 0.04));
      break;
    case 70:
      cyl(wall, 0, 0, 0, 1.89, 0.38, 1.6);
      cyl(green, 0, 0.38, 0, 1.41, 0.03, 1.04);
      for (let i = 0; i < 4; i++)
        b(
          i === 3 ? accent : steel,
          0,
          0.41 + i * 0.066,
          0,
          1.55 + i * 0.13,
          1.25 + i * 0.13,
          1,
          i === 3 ? "trim" : "steel",
          "ring",
          0,
          0,
          Math.PI / 2,
        );
      break;
    case 71:
      hall(0, 0, 1.35, 1.47, 0.91);
      panel(0, 0.95, 0, 1.29, 1.41);
      trim(0, 0.56, 0.76, 1.4, 0.16, 0.1);
      break;
    case 72:
      b(green, 0, 0, 0, 1.93, 0.05, 1.93, "plain");
      house(-0.47, -0.41, 0.68, white);
      cyl(0xb6cc6e, 0.34, 0.05, 0.39, 1, 0.06, 0.71);
      mast(0.43, 0.38, 0.49);
      break;
    case 73:
      b(green, 0, 0, 0, 1.94, 0.032, 1.94, "plain");
      b(wall, 0, 0.033, 0, 0.26, 0.02, 1.93);
      basin(0, 0, 0.7);
      cyl(blue, 0, 0.25, 0, 0.09, 0.37);
      row(3, (u) => tree(0.64, u, 0.78));
      house(-0.63, 0, 0.49, green);
      break;
    case 74:
    case 83:
      hall(0, -0.58, 1.43, 0.59, id === 74 ? 0.57 : 0.85, id === 74 ? white : blue);
      row(3, (u) => {
        b(wall, u, 0, 0.27, 0.09, 0.11, 1.29);
        b(white, u + 0.2, 0.01, 0.45, 0.25, 0.17, 0.74, "plain", "ball");
        if (id === 74) mast(u + 0.2, 0.45, 0.69);
      });
      break;
    case 75:
      b(accent, -0.24, 0.23, 0, 1.45, 1.45, 1, "trim", "ring");
      for (let i = 0; i < 12; i++) {
        let a = (i * Math.PI) / 6;
        b(steel, -0.24, 0.94, 0, 1.4, 0.022, 0.02, "steel", "box", 0, a);
        b(i % 2 ? red : gold, -0.24 + 0.67 * Math.cos(a), 0.88 + 0.67 * Math.sin(a), 0, 0.13, 0.14, 0.18);
      }
      for (const i of [-1, 1]) b(white, -0.24 + i * 0.21, -0.05, 0, 0.06, 1.07, 0.07, "steel", "box", 0, i * 0.42);
      for (let i = 0; i < 25; i++) {
        let v = 0.45 + 0.28 * Math.cos(i * 0.46);
        b(gold, -0.87 + i * 0.072, v, 0.65, 0.095, 0.07, 0.13);
        if (i % 3 === 0) cyl(red, -0.87 + i * 0.072, 0.0, 0.65, 0.04, v);
      }
      hall(0.69, -0.48, 0.42, 0.54, 0.45, red);
      break;
    case 76:
      if (rand() < 0.58) {
        const levels = 2 + Math.floor(rand() * 3);
        for (let i = 0; i < levels; i++) {
          const w = 1.75 - i * 0.24;
          hall(0, 0, w, w * 0.93, h / levels, wall, (i * h) / levels);
          for (const k of [-1, 1]) b(wall, k * w * 0.4, (i * h) / levels, 0, 0.06, h / levels + 0.09, w * 0.98);
        }
        panel(0, h + 0.06, 0, 0.83, 0.74);
        mast(0.28, -0.28, 0.85, h + 0.12);
      } else {
        hall(0, 0, 1.78, 1.66, 0.4);
        tower(h, -0.31, 0.96);
        tower(h * 0.64, 0.53, 0.65);
        hall(0.12, 0, 0.89, 0.37, 0.29, steel, h * 0.56);
        mast(-0.31, 0, 1.26, h + (h > 1.5 && hash(lot.variant * 11) < 6 / 7 ? 0.58 : 0.67));
      }
      break;
    case 77:
      shop(white, 1);
      row(4, (u) => cyl(wall, u, 0, 0.57, 0.12, 0.81));
      break;
    case 78:
      cyl(glass, 0, 0, 0, 1.74, 0.93);
      b(accent, 0, 0.95, 0, 1.92, 1.92, 1, "trim", "ring", 0, 0, Math.PI / 2);
      panel(0, 0.95, 0, 1.12, 1.09);
      break;
    case 79:
      sheds(4);
      stack(-0.58, 0.6, 1.78);
      tank(0.49, 0.59, 0.97);
      break;
    case 80:
      bays(4, wall);
      panel(0, 0.78, -0.27, 1.4, 0.62);
      break;
    case 81:
      row(4, (u) => hall(u, 0, 0.29, 1.62, 0.4, red));
      break;
    case 82:
      row(5, (u) => b(0xb28352, u, 0, 0.42, 0.23, 0.37, 0.95));
      hall(-0.46, -0.55, 0.74, 0.58, 0.52);
      mast(0.59, -0.5, 1.44);
      b(gold, 0, 1.31, -0.5, 1.53, 0.1, 0.1);
      break;
  }
}
