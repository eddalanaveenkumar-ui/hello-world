import * as T from "three";
import { hash } from "../world/details.js";
const cladding = [
  0x995741, 0xd1b891, 0xccc7b4, 0x8d988b, 0x50626f, 0x394957, 0x8b5943, 0xededda, 0x618187, 0xb5afa1,
  0xac7057, 0xd8d2bd,
];
const trims = [0x233745, 0x423938, 0x6f5946, 0x425347, 0x8a7562, 0x44656b, 0xb1ada2];
// Every wing has its own frontage. Window spacing, reveals, parapets,
// cladding and entrance canopies are derived from that wing's plan.
export function frontage(p, u, t, w, d, h, v, b) {
  const ordinal = (p.fronts = (p.fronts || 0) + 1);
  const n = p.variant * 1679 + ordinal * 71 + u * 91;
  const noise = (k) => hash(n + k * 47);
  const residential = p.id >= 41 && p.id <= 48;
  const stone = new T.Color(cladding[Math.floor(noise(1) * cladding.length)]).multiplyScalar(
    0.77 + 0.47 * noise(2),
  );
  const frame = trims[Math.floor(noise(3) * trims.length)];
  const bays = Math.max(2, Math.round(w * (2.6 + noise(4) * 3.5)));
  const width = 0.017 + noise(5) * 0.037,
    projection = 0.023 + 0.047 * noise(6),
    facade = t + d / 2;
  const split = (noise(9) - 0.5) * w * 0.47;
  const frontStyle = Math.floor(noise(7) * 5);
  const industrial = [6, 19, 23, 24, 28, 29, 38, 40, 79, 80, 81].includes(p.id);
  // Record only built dimensions and finish choices, excluding location and label.
  (p.designs ??= []).push([w, d, h, bays, width, projection, frontStyle, stone.getHex(), frame]);
  const finish = residential && noise(8) > 0.34 ? "brick" : industrial ? "rib" : "stone";
  if (h < 1.71) {
    // Slab edge and deep side reveals visible from both sides of a street.
    b(stone, u, v + 0.012, t, w + 0.007, h * 0.235, d + 0.01, finish);
    for (const k of [-1, 1]) {
      b(stone, u + k * (w / 2 - 0.017), v, t, 0.043, h + 0.013, d + 0.043, finish);
      b(frame, u, v + h * 0.255, t + k * (d * 0.5 + 0.014), w + 0.025, width, 0.045, "steel");
    }
    for (let j = 1; j < bays; j++) {
      const x = u + w * (j / bays - 0.5);
      const thick = frontStyle === 0 || (frontStyle === 2 && j % 2 === 1);
      b(
        thick ? stone : frame,
        x,
        v + h * 0.264,
        t,
        thick ? width * 1.65 : 0.016,
        h * 0.572,
        d + projection,
        thick ? finish : "steel",
      );
    }
    if (industrial) {
      for (let j = 0; j < 3; j++)
        b(frame, u, v + 0.07 + j * h * 0.113, facade + 0.05, w * 0.89, 0.013, 0.022, "steel");
    } else if (residential) {
      const doorWidth = Math.min(0.225, w * 0.36);
      const side = w > 0.55 ? split : 0;
      b(frame, u + side, v, facade + 0.056, doorWidth, h * 0.578, 0.045, "steel");
      b(0x84664d, u + side, v + 0.018, facade + 0.083, doorWidth * 0.81, h * 0.51, 0.016, "wood");
      b(0xedd391, u + side + doorWidth * 0.27, v + h * 0.22, facade + 0.101, 0.015, 0.018, 0.025, "steel");
      b(stone, u + side, v + h * 0.59, facade + 0.067, doorWidth * 1.6, 0.033, 0.171, "stone");
      if (frontStyle < 3) {
        const x = u + (side > 0 ? -1 : 1) * w * 0.31;
        b(frame, x, v + h * 0.248, facade + 0.036, w * 0.245, 0.046, 0.08, "steel");
        b(0x4b7e37, x, v + h * 0.248 + 0.045, facade + 0.04, w * 0.228, 0.044, 0.069, "plain", "leaf");
      }
    }
  } else {
    for (const k of [-1, 1]) {
      const section = w * (0.06 + 0.16 * noise(12 + k));
      b(stone, u + k * (w - section) * 0.5, v, t, section, h + 0.03, d + 0.055, finish);
    }
  }
  // Keep pitched roofs, helipads and stacked wings free of roof furniture.
  if (![4, 6, 7, 11, 12, 19, 22, 29, 31, 35, 37, 38, 40, 41, 46, 47, 61, 69, 72, 73, 79].includes(p.id)) {
    const lip = 0.034 + 0.084 * noise(10);
    b(stone, u, v + h + 0.021, t - d * 0.46, w + 0.017, lip, 0.042, finish);
    if (frontStyle > 1)
      b(frame, u + split * 0.41, v + h + 0.023, facade - 0.046, w * 0.69, lip * 0.78, 0.06, "steel");
    if (w > 0.73 && h > 0.4 && p.id !== 76 && p.id !== 42 && noise(11) > 0.26) {
      const x = u + w * (noise(14) - 0.5) * 0.49,
        z = t - d * 0.215;
      const size = 0.122 + 0.12 * noise(15);
      b(0xa7aaa3, x, v + h + 0.039, z, size, 0.094, size * 0.79, "steel");
      b(0x27353a, x, v + h + 0.131, z, size * 0.65, 0.013, size * 0.65, "steel", "round");
    }
  }
}
export function crown(p, b, u, w, h, v) {
  const q = hash(p.variant * 101 + u),
    skin = cladding[Math.floor(q * cladding.length)];
  const count = 2 + Math.floor(q * 6);
  for (let k = 0; k < count; k++) {
    const a = (k * Math.PI * 2) / count + q;
    const radius = 0.452 * w;
    const rise = h * (0.018 + hash(k + q) * 0.068);
    b(skin, u + radius * Math.sin(a), v, radius * Math.cos(a), w * 0.093, h + rise, 0.065, "steel", "box", a);
    b(
      0xffd0a3,
      u + radius * Math.sin(a),
      v + h + rise,
      radius * Math.cos(a),
      w * 0.094,
      0.013,
      0.066,
      "led",
      "box",
      a,
    );
  }
  const floor = 0.34 + hash(q * 52) * 0.21;
  for (let y = floor; y < h - 0.12; y += floor) {
    b(skin, u, v + y, 0, w + 0.036, 0.018, w + 0.036, "steel", "tower");
  }
}
