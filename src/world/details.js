import {site} from "../valley.js"
import { rememberTree } from "./trees.js";
import * as T from "three";
import { scene, groundAt, highwayBuffer, sandy } from "../terrain.js";
import { part } from "../materials.js";
export const stats = {
  trees: 0,
  aircraft: 0,
  ships: 0,
  containers: 0,
  trafficSignals: 0,
  tollGates: 0,
  gantries: 0,
  powerPoles: 0,
  billboards: 0,
  beacons: 0,
  compounds: 0,
  secure: 0,
};
export const hash = (n) => {
  let v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const prefixes =
  "ARC KESTREL HOWE QUAY CEDAR NOVA UNION VALE ALTO LUMEN MOSS JADE FERN SOLA ORBIT RIVER RIDGE OPAL METRO PIER".split(
    " ",
  );
const places =
  "Police|Precinct|Patrol|Sheriff|Fire|Rescue|Medical|Clinic|Ambulance|Coast Guard|Lifeguard|Corrections|Energy|Grid|Water|Reservoir|Treatment|Recovery|Recycle|Sanitation|Telecom|Control|Air Cargo|Air Rescue|Port Authority|Customs|Dry Dock|Bus Garage|Rail Works|Impound|City Hall|Court|Mail|Licensing|Academy|Library|Ranger|Grounds|Shelter|Works|House|Residences|Terrace|Villa|Homes|Farm|Lodge|Hall|Centre|Market|Express|Fuel|Shops|Supply|Motors|Studio|Vintage|Burger|Diner|Coffee|Grill|Kiosk|Tavern|Club|Brewing|Gelato|Cinema|Arcade|Hotel|Arena|Gym|Golf|Park|Marina|Fair|Tower|Bank|Science|Mills|Logistics|Storage|Timber|Seafood".split(
    "|",
  );
export function identify(p, n, district) {
  const id = p.id;
  const brand = prefixes[Math.floor(hash(n) * prefixes.length)];
  p.title = (brand + " " + (places[id - 1] || id)).toUpperCase();
  p.name = district + " · " + p.title + " " + String(n + 1).padStart(4, "0");
  // Standalone structures per plan. Attached podiums, skybridges and roof plant count with their host.
  p.buildings =
    {
      6: 2,
      12: 7,
      14: 0,
      16: 0,
      17: 0,
      18: 0,
      19: 3,
      27: 0,
      29: 3,
      35: 3,
      38: 2,
      40: 2,
      43: 3,
      45: 3,
      46: 2,
      48: 2,
      53: 3,
      62: 2,
      70: 0,
      79: 4,
      81: 4,
      terminal: 1,
      Military: 6,
      Central: 1,
      zoo: 1,
      grove: 0,
      lookout: 0,
      play: 0,
      quay: 0,
      plaza: 0,
      farm: 0,
      deck: 0,
    }[id] ?? 1;
  p.variant = hash(n + 3);
}
const signs = [];
export function board(title, x, y, z, w, h, a = 0, bg = "#0e2433", ink = "#9dfff2") {
  signs.push({ title, x, y, z, w, h, a, bg, ink });
}
export function lotSign(p, label, u, v, t, w, h, bg, ink) {
  if (p.profile) {
    const [sx, sy, sz] = p.profile;
    u *= sx;
    v *= sy;
    t *= sz;
    w *= sx;
    h *= sy;
  }
  const c = Math.cos(p.a),
    s = Math.sin(p.a);
  board(
    label,
    p.x + p.r * (u * c + t * s),
    p.y + p.r * v,
    p.z + p.r * (t * c - u * s),
    p.r * w,
    p.r * h,
    p.a,
    bg,
    ink,
  );
}
// Batch unique lettering into 2048px atlases shared by shops, direction signs and advertising.
export function finishSigns() {
  for (let offset = 0; offset < signs.length; offset += 512) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = 2048;
    const ctx = cv.getContext("2d"),
      verts = [],
      uv = [],
      index = [];
    signs.slice(offset, offset + 512).forEach(({ title, x, y, z, w, h, a, bg, ink }, i) => {
      const u = (i % 8) * 256,
        v = (i >> 3) * 64;
      ctx.fillStyle = bg;
      ctx.fillRect(u, v, 256, 64);
      ctx.fillStyle = ink;
      ctx.fillRect(u + 8, v + 8, 4, 48);
      ctx.font = "bold 32px Arial";
      ctx.textAlign = "center";
      ctx.fillText(title, u + 132, v + 44, 226);
      for (const [l, j] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ]) {
        verts.push(x + (l - 0.5) * w * Math.cos(a), y + (j - 0.5) * h, z - (l - 0.5) * w * Math.sin(a));
        uv.push((u + 2 + 252 * l) / 2048, 1 - (v + 62 - 60 * j) / 2048);
      }
      const k = i * 4;
      index.push(k, k + 1, k + 2, k, k + 2, k + 3);
    });
    const tex = new T.CanvasTexture(cv);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    scene.add(new T.Mesh(g, new T.MeshBasicMaterial({ map: tex, toneMapped: false })));
  }
}
export const lamps = [];
export function beacon(x, y, z) {
  stats.beacons++;
  lamps.push([x, y, z, 1]);
  part("box", "led", 0xff3630, x, y, z, 0.044, 0.054, 0.044);
}
export function treeAt(x, z, h, y = groundAt(x, z), species = hash(x * 27 + z)) {
  if(Math.abs(x-site.x)<1.22&&z>site.z-.7&&z<site.z+2.4)return;
  if (highwayBuffer(x, z, h * 0.61) || sandy(x, z)) return;
  stats.trees++;
  const pine = species < 0.44;
  const tint = pine
    ? [0x29574b, 0x3c6642, 0x244737]
    : [0x5e8238, 0x85a94e, 0x517746, 0x6f9243, 0x446744, 0xb69b43];
  const w = h * (pine ? 0.54 : species > 0.84 ? 0.39 : 0.76);
  rememberTree(x, y, z, w, h, hash(x + z) * 6, tint[Math.floor(hash(z * 57 + x) * tint.length)], pine);
  part("trunk", "bark", 0x54412e, x, y + h * 0.245, z, h * 0.046, h * 0.64, h * 0.044);
  part(
    pine ? "pine" : "oak",
    "foliage",
    tint[Math.floor(hash(z * 57 + x) * tint.length)],
    x,
    y + h * 0.57,
    z,
    w,
    h * 0.96,
    w,
    hash(x + z) * 6,
  );
}
export function compound(p, b) {
  const { id, variant: v } = p;
  if (["terminal", "plaza", "farm", "deck", "quay", "play", "lookout"].includes(id)) return;
  const secured = id <= 40 || id === "Military" || id === "Central" || id === "terminal";
  const residential = id >= 41 && id <= 48;
  stats.compounds++;
  if (secured) stats.secure++;
  const h = secured ? 0.31 : residential ? 0.342 : 0.065,
    col = secured ? 0x777e82 : residential ? (v > 0.6 ? 0x58723f : 0x887663) : 0x55616a;
  for (let k of [-1, 1]) {
    b(col, 0.968 * k, 0, 0, 0.044, h, 1.97, "plain");
    b(col, k * 0.62, 0, 0.966, 0.695, h, 0.05, "plain");
    b(0x39434c, k * 0.27, 0, 0.963, 0.057, h + 0.055, 0.064, "steel");
    b(0xffda89, k * 0.27, h + 0.055, 0.963, 0.061, 0.026, 0.069, "led");
    if (secured) {
      b(0x283841, k * 0.62, h, 0.966, 0.7, 0.04, 0.061);
      b(0x35434c, k * 0.964, h, 0, 0.06, 0.04, 1.97);
    }
  }
  b(col, 0, 0, -0.965, 1.94, h, 0.05, "plain");
  if (residential) {
    for (const k of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        b(0xe1d3b6, k * 0.958, 0, j * 0.89 - 0.89, 0.082, h + 0.038, 0.092, "stone");
        b(0x303a40, k * 0.958, h + 0.038, j * 0.89 - 0.89, 0.106, 0.027, 0.109, "steel");
      }
      b(0x394448, k * 0.124, h * 0.53, 0.988, 0.012, 0.045, 0.008, "steel");
      b(0xe3ddc6, k * 0.621, h, 0.966, 0.69, 0.022, 0.067, "stone");
      b(0xe3ddc6, k * 0.964, h, 0, 0.064, 0.022, 1.946, "stone");
      for (let j = 0; j < 6; j++)
        b(0x493a32, k * (0.025 + j * 0.038), 0.018, 0.965, 0.031, h - 0.026, 0.023, "wood");
      for (const level of [0.05, h - 0.05])
        b(0x21272a, k * 0.118, level, 0.951, 0.233, 0.022, 0.021, "steel");
    }
    b(0xcebfa4, 0, 0.001, 0.79, 0.45, 0.009, 0.34, "stone");
  }
  if (secured) {
    b(0x33434b, 0, h + 0.05, 0.96, 0.61, 0.046, 0.063);
    lotSign(p, "SECURE   /   " + p.title, 0, h + 0.071, 1, 0.56, 0.096);
  }
  if ([23, 24, 28, 29, 40, 54, 55, 79, 80, 81, 82, 83].includes(id)) {
    const level = { 81: 0.48, 82: 0.61, 83: 0.9, 55: 0.75, 79: 0.82, 29: 0.82, 40: 0.82 }[id] || 0.84;
    b(0x182939, 0, level, -0.12, 1.57, 0.31, 0.07);
    for (const k of [-0.52, 0.52]) b(0x33444b, k, 0, -0.12, 0.04, level, 0.04);
    lotSign(p, p.title, 0, level + 0.15, -0.078, 1.55, 0.294, "#131d27", v > 0.45 ? "#ffbd45" : "#7dfff0");
  }
}
