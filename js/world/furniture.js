import { part } from "../materials.js";
import { groundAt } from "../terrain.js";

// Small street furniture occupies the gaps between the building setbacks and kerbs.
export function streetscape(roads, clear) {
  for (const r of roads) {
    if (r.type !== "street" && r.type !== "col") continue;
    for (let i = 3; i < r.n - 1; i += 13) {
      const dx = r.x[i + 1] - r.x[i],
        dz = r.z[i + 1] - r.z[i],
        a = Math.atan2(dx, dz);
      const side = i % 2 ? 1 : -1,
        off = side * (r.w / 2 + 0.25);
      const x = r.x[i] + Math.cos(a) * off,
        z = r.z[i] - Math.sin(a) * off;
      if (!clear(x, z, 0.135)) continue;
      const y = groundAt(x, z),
        tint = [0x984936, 0xc7b583, 0xc5d2d3, 0x234456][i % 4];
      if (i % 3) {
        part("box", "steel", 0x314150, x, y + 0.048, z, 0.09, 0.096, 0.22, a);
        part("box", "plain", tint, x, y + 0.108, z, 0.1, 0.035, 0.23, a);
      } else {
        part("box", "steel", 0x2f424c, x, y + 0.135, z, 0.042, 0.31, 0.2, a);
        part("box", "trim", 0x52e3eb, x, y + 0.181, z, 0.046, 0.14, 0.175, a);
      }
    }
  }
}
