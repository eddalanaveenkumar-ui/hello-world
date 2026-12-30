import {hero,developer} from './locomotion.js'
import {promenade} from './world/promenade.js'
import {joinWalks,walkHeight} from "./sidewalk.js"
import { player, playerRoad } from "./drive.js";
import { vehicleDeckHeight } from "./world/roadDeck.js";
import { scale } from "./config.js";
import { trafficSystem } from "./world/mobility.js";
import { palmAt, plantPalms } from "./world/palm.js";
import * as T from "three";
import { allRoads, roads, wAt, groundAt, scene, street, uniforms } from "./terrain.js";
import { part, mats } from "./materials.js";
import { stats, hash, board, treeAt } from "./world/details.js";
import { utilityPole, spanPoles, buildUtilityPoles } from "./world/powerline.js";
const white = 0xfaf4df,
  steel = 0x3b4854,
  orange = 0xffb338;
const signals = [],
  cars = [],
  walkers = [];
const curb = (...p) => part("curb", ...p);
const box = (...p) => part("box", ...p);
const lift = { street: 0.021, col: 0.021, art: 0.027, ring: 0.039, exp: 0.045, ramp: 0.033, rural: 0.021 };
function basis(r, i, t = 0) {
  const dx = r.x[i + 1] - r.x[i],
    dz = r.z[i + 1] - r.z[i],
    dy = r.y[i + 1] - r.y[i],
    a = Math.atan2(dx, dz);
  return {
    x: r.x[i] + dx * t,
    y: r.y[i] + dy * t + lift[r.type],
    z: r.z[i] + dz * t,
    a,
    c: Math.cos(a),
    s: Math.sin(a),
    pitch: -Math.atan2(dy, Math.hypot(dx, dz)),
    len: Math.hypot(dx, dz, dy),
  };
}
function gantry(r, p, toll) {
  const { x, y, z, a, c, s } = p;
  const h = toll ? 0.66 : 0.92;
  for (const k of [-1, 1]) {
    box(
      "steel",
      steel,
      x + k * c * r.w * 0.53,
      y + h * 0.43,
      z - k * s * r.w * 0.53,
      0.046,
      h * 1.22,
      0.05,
      a,
    );
    if (toll) {
      box("stone", 0xe89130, x + k * c * r.w * 0.44, y + 0.15, z - k * s * r.w * 0.44, 0.13, 0.3, 0.31, a);
      box("glass", 0x83c3dd, x + k * c * r.w * 0.44, y + 0.23, z - k * s * r.w * 0.44, 0.14, 0.1, 0.32, a);
    }
  }
  box("steel", steel, x, y + h, z, r.w * 1.12, 0.27, toll ? 0.64 : 0.07, a);
  for (const k of [-1, 1]) {
    const d = toll ? 0.327 : 0.041;
    const label = toll
      ? "TOLL    ↓    HAWKINS"
      : r.id + "   ↑   CORE   " + (Math.hypot(x, z) / 14.59).toFixed(1) + " km";
    board(
      label,
      x + s * d * k,
      y + h,
      z + c * d * k,
      1.34,
      0.245,
      a + (k < 0 ? Math.PI : 0),
      toll ? "#134071" : "#12674e",
      "#ffffff",
    );
    box("led", toll ? 0x42ff91 : white, x + s * d * k, y + h - 0.14, z + c * d * k, 1.28, 0.021, 0.021, a);
  }
  stats[toll ? "tollGates" : "gantries"]++;
}
import { phaseAt, giveWay } from "./world/traffic.js";
export let traffic;
function junction(r, at, margin, group, offset) {
  const stop = { at, margin, group, offset };
  (r.controls ??= []).push(stop);
  const w = r.w / 2;
  for (const side of [-1, 1]) {
    const d = at - side * margin;
    if (d < 0 || d >= r.len) continue;
    let i = 0;
    while (i < r.n - 2 && r.s[i + 1] < d) i++;
    const { x, y, z, c, s, a } = basis(r, i, (d - r.s[i]) / (r.s[i + 1] - r.s[i] || 1));
    const X = x + side * c * (w + 0.056),
      Z = z - side * s * (w + 0.056);
    box("steel", steel, X, y + 0.177, Z, 0.017, 0.565, 0.017, a);
    box("plain", 0x24272a, X, y + 0.48, Z, 0.074, 0.196, 0.063, a);
    signals.push({ x: X - side * s * 0.025, y: y + 0.48, z: Z - side * c * 0.025, a, c, s, stop });
    stats.trafficSignals++;
    box("plain", white, x + side * c * w * 0.5, y + 0.007, z - side * s * w * 0.5, w * 0.96, 0.001, 0.027, a);
    for (let k = -Math.floor(w / 0.081); k <= Math.floor(w / 0.081); k++)
      box(
        "plain",
        white,
        x + k * c * 0.081 + side * s * 0.115,
        y + 0.005,
        z - k * s * 0.081 + side * c * 0.115,
        0.038,
        0.001,
        0.126,
        a,
      );
  }
}
function intersections() {
  for (const r of roads) {
    if (!["street", "art", "col", "ring"].includes(r.type) || r.len < 4) continue;
    for (const h of allRoads.crossings(r)) {
      const o = h.o;
      if (
        !["street", "art", "col", "ring"].includes(o.type) ||
        o.len < 4 ||
        h.sin < 0.63 ||
        Math.abs(o.y[h.j] - r.y[h.i]) > 0.19 ||
        wAt(h.x, h.z) < 1.3
      )
        continue;
      if (r === o) continue;
      const m = o.w / (2 * h.sin) + 0.31,
        n = r.w / (2 * h.sin) + 0.31;
      if (h.sa < m || r.len - h.sa < m || h.sb < n || o.len - h.sb < n) continue;
      if (
        r.controls?.some((p) => Math.abs(p.at - h.sa) < 2.1) ||
        o.controls?.some((p) => Math.abs(p.at - h.sb) < 2.1)
      )
        continue;
      if (r.type === "street" && o.type === "street" && hash(h.x * 23 + h.z) > 0.22) {
        giveWay(r, h.sa, o, h.sb);
        continue;
      }
      const offset = hash(h.x + 19 * h.z) * 28;
      junction(r, h.sa, m, 0, offset);
      junction(o, h.sb, n, 1, offset);
      const A = r.controls.at(-1),
        B = o.controls.at(-1);
      A.exit = { road: o, stop: B };
      B.exit = { road: r, stop: A };
    }
  }
}
export function routes(clear) {
  let serial = 0;
  for (const r of roads) {
    const express = r.type === "exp",
      local = ["street", "col", "art"].includes(r.type),
      ramp = r.type === "ramp";
    if (!local && !express && !ramp && r.type !== "ring" && r.type !== "rural") continue;
    let last = null,
      next = 2,
      arch = 24;
    for (let i = 0; i < r.n - 1; i++) {
      const p = basis(r, i, 0.5),
        { x, y, z, a, s, c, len, pitch } = p,
        w = r.w / 2,
        dist = r.s[i];
      if (len < 0.001) continue;
      if (
        (r.type === "art" || r.type === "col" || r.type === "ring") &&
        dist > 1.25 &&
        dist < r.len - 1.25 &&
        wAt(x, z) > 1.5 &&
        y - groundAt(x, z) < 0.22 &&
        !allRoads.near(x, z, 0.82, (o) => o !== r) &&
        !r.controls?.some((stop) => Math.abs(dist - stop.at) < stop.margin + 0.32)
      ) {
        const band = r.w * 0.139;
        curb("walk", 0xc7bfae, x, y + 0.009, z, band, 0.033, len + 0.005, a, 0, pitch);
        box("plain", 0x5a7533, x, y + 0.025, z, band * 0.76, 0.011, len + 0.004, a, 0, pitch);
        if (i % 7 === 3) {
          palmAt(x, y + 0.03, z, 1.09 + hash(x) * 0.48, a);
          stats.medianTrees = (stats.medianTrees || 0) + 1;
        } else
          part(
            "leaf",
            "plain",
            i % 3 === 0 ? 0x829442 : 0x506632,
            x,
            y + 0.052,
            z,
            band * 0.73,
            0.078,
            len * 0.99,
            a,
          );
      }
      if (express) {
        if (dist > 0.85 && r.len - dist > 0.85 && (express || !allRoads.near(x, z, 0.48, (o) => o !== r))) {
          box("stone", 0xcac7b9, x, y + 0.039, z, 0.047, 0.09, len + 0.008, a, 0, pitch);
          if (i % 5 === 0) box("led", orange, x, y + 0.09, z, 0.045, 0.012, 0.045, a);
        }
        if (
          express &&
          dist > arch &&
          dist < r.len - 10 &&
          wAt(x, z) > 1.5 &&
          !allRoads.near(x, z, 0.88, (o) => o !== r)
        ) {
          gantry(r, p, arch === 24 || dist > r.len - 54);
          arch = dist + 49;
        }
      }
      if (ramp && (dist < 4 || dist > r.len - 4) && i % 2 === 0)
        for (const k of [-1, 1])
          box(
            "plain",
            white,
            x + k * 0.073 * c,
            y + 0.014,
            z - k * 0.073 * s,
            0.022,
            0.008,
            0.175,
            a + k * 0.88,
          );
      if (!local || wAt(x, z) < 1.6 || y - groundAt(x, z) > 0.23) continue;
      if (!allRoads.near(x, z, 0.225, (o, j) => o !== r && Math.abs(o.y[j] - y) < 0.4)) {
        (r.sidewalk ??= new Uint8Array(r.n))[i] = 1;
        for (const k of [-1, 1]) {
          const u = x + k * c * (w + 0.093),
            v = z - k * s * (w + 0.093);
          box(
            "walk",
            i % 2 ? 0x9a9b95 : 0xa2a29d,
            u,
            y - 0.068,
            v,
            scale.sidewalk,
            0.165,
            len + 0.001,
            a,
            0,
            pitch,
          );
          curb(
            "walk",
            0xced0c6,
            x + k * c * (w + 0.015),
            y - 0.035,
            z - k * s * (w + 0.015),
            0.026,
            0.109,
            len + 0.002,
            a,
            0,
            pitch,
          );
        }
      }
      if (dist < next) continue;
      next = dist + 3;
      const X = x + (w + 0.158) * c,
        Z = z - (w + 0.158) * s;
      if (!allRoads.near(X, Z, 0.22, (o) => o !== r) && serial % 3 === 0) {
        const pole = utilityPole(X, groundAt(X, Z), Z, a, serial * 7 + i);
        if (last && Math.hypot(last.x - X, last.z - Z) < 7) spanPoles(last, pole);
        last = pole;
        stats.powerPoles++;
      }
      const U = x - (w + 0.44) * c,
        V = z + (w + 0.44) * s;
      if (clear(U, V, 0.18)) {
        if ((i + serial) % 14 === 0) {
          const ground = groundAt(U, V);
          box("steel", steel, U, ground + 0.43, V, 0.069, 0.95, 0.069, a);
          box("steel", steel, U, ground + 0.98, V, 0.96, 0.39, 0.04, a + Math.PI / 2);
          board(
            ["AURORA  /  08", "NOVA  MOTORS", "SUNSET  LIVE", "ORBIT  RAIL"][i % 4],
            U + c * 0.024,
            ground + 0.98,
            V - s * 0.024,
            0.95,
            0.38,
            a + Math.PI / 2,
            "#65183b",
            "#ffd389",
          );
          stats.billboards++;
        } else if (wAt(U, V) < 19 || hash(serial * 31) < 0.28) {
          palmAt(U, groundAt(U, V), V, 1.16 + 0.58 * hash(x), hash(V) * 6.28);
          stats.trees++;
          stats.palms = (stats.palms || 0) + 1;
        } else treeAt(U, V, 0.61 + hash(x) * 0.29);
      }
    }
    if (r.len > 4) {
      const count = Math.ceil(r.len / (express ? 8 : ramp || r.type === "rural" ? 12 : 5.8));
      for (let i = 0; i < count; i++) {
        const seed = hash(serial + i * 94);
        cars.push({
          r,
          d: ((i + seed * 0.53) * r.len) / count,
          side: i % 2 ? 1 : -1,
          speed: express ? 1.85 : 0.61 + seed * 0.35,
          seed,
        });
        if (local && r.sidewalk)
          walkers.push({
            r,
            d: ((i + 0.3) * r.len) / count,
            side: i % 2 ? -1 : 1,
            speed: 0.137 + seed * 0.06,
            seed,
          });
      }
    }
    serial++;
  }
  joinWalks(roads,scene,lift,groundAt);
  promenade(roads,clear);
  plantPalms();
  intersections();
  // Directed merges link each ramp to both host highways. At grade
  // unsignalled rural and ring junctions share a right-of-way lock.
  for (const r of roads) {
    if (r.type === "ramp" && r.hosts) {
      for (const end of [0, 1]) {
        const o = r.hosts[end],
          i = end ? r.n - 1 : 0;
        if (!o) continue;
        let j = 0;
        for (let k = 1; k < o.n; k++)
          if (
            (o.x[k] - r.x[i]) ** 2 + (o.z[k] - r.z[i]) ** 2 <
            (o.x[j] - r.x[i]) ** 2 + (o.z[j] - r.z[i]) ** 2
          )
            j = k;
        const ramp = { at: end ? r.len : 0, margin: 0.13, merge: true },
          host = { at: o.s[j], margin: 0.46, merge: true };
        ramp.exit = { road: o, stop: host };
        host.exit = { road: r, stop: ramp };
        (o.controls ??= []).push(host);
        (r.controls ??= []).push(ramp);
      }
    }
    if (r.type === "rural" || r.type === "ring")
      for (const h of allRoads.crossings(r)) {
        const o = h.o;
        if (
          o === r ||
          o.type === "exp" ||
          o.type === "ramp" ||
          h.sin < 0.55 ||
          Math.abs(r.y[h.i] - o.y[h.j]) > 0.12
        )
          continue;
        if (
          !r.controls?.some((p) => Math.abs(p.at - h.sa) < 1.6) &&
          !o.controls?.some((p) => Math.abs(p.at - h.sb) < 1.6)
        )
          giveWay(r, h.sa, o, h.sb);
      }
  }
  buildUtilityPoles();
  traffic = trafficSystem(roads, cars, walkers);
  stats.vehicles = cars.filter((a) => !a.inactive).length;
  stats.pedestrians = walkers.filter((a) => !a.inactive).length;
}
import { draw, drawAgent, startModels, endModels, lit } from "./vehicles.js";
const paint = [0xb3543a, 0xe1ded0, 0x1d303a, 0x557ba2, 0x4e5458, 0xf8b933, 0x9ca7a2];
const heading = new T.Vector3();
// Trace only the visible walkers against the actual spans emitted above. Skip overpasses.
export function footHeight(x, z, expected) {
  let surface = Math.max(groundAt(x, z), walkHeight(x,z,expected),expected - 0.012);
  allRoads.near(x, z, 0.186, (r, i) => {
    const dx = r.x[i + 1] - r.x[i],
      dz = r.z[i + 1] - r.z[i],
      len2 = dx * dx + dz * dz;
    if (len2 < 1e-9) return false;
    const t = ((x - r.x[i]) * dx + (z - r.z[i]) * dz) / len2;
    if (t < -0.004 || t > 1.004) return false;
    const h = r.y[i] + (r.y[i + 1] - r.y[i]) * t + lift[r.type];
    if (Math.abs(h - expected) > 0.21) return false;
    const u = Math.abs((x - r.x[i]) * dz - (z - r.z[i]) * dx) / Math.sqrt(len2) - r.w / 2;
    if (u <= 0) surface = Math.max(surface, h);
    else if (r.sidewalk?.[i] && u <= 0.184) surface = Math.max(surface, h + (u < 0.028 ? 0.0195 : 0.0145));
    else if (u <= 0.184 && (r.type === "street" || r.type === "col" || r.type === "art")) {
      surface = Math.max(surface, h - lift[r.type] + 0.015);
    } else if (u <= 0.07) surface = Math.max(surface, h - lift[r.type]);
    return false;
  });
  return surface;
}
export const vehicleHeight=(x,z,y,road=null)=>vehicleDeckHeight(allRoads,x,z,y,road);
export function motion(camera, time, dt) {
  const cam = camera.position;
  camera.getWorldDirection(heading);
  const cone = 1 / Math.sqrt(1 + (1 + camera.aspect ** 2) * Math.tan((camera.fov * Math.PI) / 360) ** 2);
  function hidden(x, y, z, radius) {
    const dx = x - cam.x,
      dy = y - cam.y,
      dz = z - cam.z;
    const dist = dx * dx + dy * dy + dz * dz,
      front = dx * heading.x + dy * heading.y + dz * heading.z + 1;
    return dist > radius * radius || front < 0 || front * front < cone * cone * dist;
  }

  startModels();
  const carAlpha = traffic.update(dt);
  if (cam.y > 98) return;
  for (const p of signals) {
    if (hidden(p.x, p.y, p.z, 40)) continue;
    const phase = phaseAt(p.stop, traffic.time);
    for (let k = 0; k < 3; k++)
      draw(
        lit,
        k === phase ? [0xff2011, 0xffab08, 0x1cffa3][k] : 0x271c19,
        p.x,
        p.y + 0.056 * (1 - k),
        p.z,
        0.048,
        0.046,
        0.034,
        p.a,
      );
  }
  function animate(agent, walk) {
    if (agent.inactive) return;
    const alpha = carAlpha;
    const { seed, p, last } = agent;
    if (hidden(p.x, p.y, p.z, walk ? 17 : 53)) return;
    const x = last.x + (p.x - last.x) * alpha,
      y = last.y + (p.y - last.y) * alpha,
      z = last.z + (p.z - last.z) * alpha;
    const s = last.s + (p.s - last.s) * alpha,
      c = last.c + (p.c - last.c) * alpha,
      a = Math.atan2(s, c);
    const tint = paint[Math.floor(seed * paint.length)];
    const distance = (x - cam.x) ** 2 + (z - cam.z) ** 2 + (y - cam.y) ** 2;
    if (walk && (wAt(x, z) < 1.2 || y - groundAt(x, z) > 0.25)) return;
    const support=walk?footHeight:(X,Z,Y)=>vehicleHeight(X,Z,Y,agent.r);
    const drawY=walk?Math.max(y,footHeight(x,z,y)):distance<64?vehicleHeight(x,z,y,agent.r):y;
    drawAgent(agent,x,drawY,z,a,c,s,distance,tint,alpha,support);
  }
  if(!developer&&!player.active){
    const p=hero.p;
    drawAgent(hero,p.x,p.y,p.z,Math.atan2(p.s,p.c),p.c,p.s,0,0,1,
      hero.grounded?footHeight:()=>p.y);
  }
  for (const agent of cars) animate(agent, false);
  if (cam.y < 18) for (const agent of walkers) animate(agent, true);
  if (player.active) {
    const p = player.p;
    const road=playerRoad();
    drawAgent(player,p.x,vehicleHeight(p.x,p.z,p.y,road),p.z,Math.atan2(p.s,p.c),p.c,p.s,0,0xa52920,1,(X,Z,Y)=>vehicleHeight(X,Z,Y,road));
  }
  endModels();
}
