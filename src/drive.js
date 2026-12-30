import { allRoads, roads, wAt } from "./terrain.js";
import { intersects } from "./world/traffic.js";
import { ROAD_TOP, closestRoadDeck } from "./world/roadDeck.js";
import {solids} from "./locomotion.js";
import {collisionState,tickImpact,throttleAfterImpact,registerImpact} from "./world/vehicleImpact.js";

export const player = {
  seed: 0.524,
  travel: 0,
  v: 0,
  braking: false,
  collision: collisionState(),
  active: false,
  p: { x: 0, y: 0, z: 0, s: 0, c: 1, l: 0.197, w: 0.095, slope: 0 },
};
let angle = 0, activeDeck = null;
export const playerRoad = () => activeDeck;
function deck(q, preferred = null) {
  const exact=closestRoadDeck(allRoads,q.x,q.z,q.y,.064,.10,preferred);
  if(exact){q.y=exact.y;q.slope=-(exact.gx*q.s+exact.gz*q.c);return exact.road;}
  // Preserve low-level round endcaps/junctions where the strip triangles
  // do not cover the full rendered cap. The existing .10 height limit applies.
  let delta = Infinity,
    hit;
  allRoads.near(q.x, q.z, 0.01, (r, i) => {
    const dx = r.x[i + 1] - r.x[i],
      dz = r.z[i + 1] - r.z[i],
      len = Math.hypot(dx, dz);
    if (len < 0.0001) return false;
    const f = Math.max(0, Math.min(1, ((q.x - r.x[i]) * dx + (q.z - r.z[i]) * dz) / (len * len)));
    const lateral = Math.hypot(q.x - r.x[i] - dx * f, q.z - r.z[i] - dz * f);
    if (lateral > r.w * 0.5 - 0.064) return false;
    const h = r.y[i] + (r.y[i + 1] - r.y[i]) * f + (ROAD_TOP[r.type] || 0.021);
    if (Math.abs(h - q.y) < delta) {
      delta = Math.abs(h - q.y);
      hit = { y: h, slope: (-(r.y[i + 1] - r.y[i]) * (dx * q.s + dz * q.c)) / (len * len), road:r };
    }
    return false;
  });
  if (!hit || delta > 0.1) return false;
  q.y=hit.y;q.slope=hit.slope;
  return hit.road;
}
function free(q,traffic,nearby=traffic.agents) {
  if(solids.blockedVehicle(q))return false;
  return !nearby.some(a=>!a.inactive&&Math.abs(q.x-a.p.x)<.8&&Math.abs(q.z-a.p.z)<.8&&intersects(q,a.p,.03));
}
export function enter(origin, traffic) {
  let best = Infinity;
  activeDeck=null;
  for (const r of roads)
    if (r.type === "street" || r.type === "col" || r.type === "art")
      for (let i = 1; i < r.n - 1; i++) {
        const x = r.x[i],
          z = r.z[i],
          dist = (x - origin.x) ** 2 + (z - origin.z) ** 2;
        if (dist >= best || wAt(x, z) < 1) continue;
        const a = Math.atan2(r.x[i + 1] - x, r.z[i + 1] - z),
          s = Math.sin(a),
          c = Math.cos(a);
        const q = { ...player.p, x: x + c * r.w * 0.25, z: z - s * r.w * 0.25, s, c, y: r.y[i] };
        const selected=deck(q);
        if (!selected || !free(q, traffic)) continue;
        activeDeck=selected;
        best = dist;
        angle = a;
        Object.assign(player.p, q);
      }
  player.v = 0;
  player.braking=false;
  player.collision=collisionState();
  player.impact=null;
  player.active = best < Infinity;
  traffic.obstacle?.(player.active ? player.p : null);
  return player.active;
}
export function drive(dt, keys, camera, traffic) {
  const p = player.p;
  const rawThrottle=Number(keys.has("KeyW"))-Number(keys.has("KeyS"));
  const turn = Number(keys.has("KeyA")) - Number(keys.has("KeyD"));
  tickImpact(player.collision,dt);
  const throttle=throttleAfterImpact(player.collision,rawThrottle,turn);
  const target = throttle * (throttle < 0 ? 0.67 : 1.96);
  player.braking=player.collision.remaining>0||(Math.abs(player.v)>.01&&(Math.sign(target)!==Math.sign(player.v)||Math.abs(target)<Math.abs(player.v)));
  player.v +=
    Math.sign(target - player.v) * Math.min(Math.abs(target - player.v), dt * (player.braking ? 2.25 : 1.19));
  const n=Math.ceil(Math.abs(player.v*dt)/.018),step=n?player.v*dt/n:0;
  // The swept substeps share one small traffic neighborhood instead of
  // scanning thousands of agents for every single collision check.
  const nearby=n?traffic.agents.filter(a=>!a.inactive&&Math.abs(a.p.x-p.x)<1.6&&Math.abs(a.p.z-p.z)<1.6):[];
  for (let i = 0; i < n; i++) {
    const a = angle + (turn * step * 2.16) / (1 + 0.48 * Math.abs(player.v)),
      s = Math.sin(a),
      c = Math.cos(a);
    const q = { ...p, x: p.x + s * step, z: p.z + c * step, s, c };
    const selected=deck(q,activeDeck);
    if (!selected || !free(q,traffic,nearby)) {
      registerImpact(player.collision,player.v,step);
      player.braking=true;
      if(Math.abs(player.v)>.55){
        const end=Math.sign(step)*p.l;
        player.impact={x:p.x+p.s*end,y:p.y+.028,z:p.z+p.c*end};
      }
      player.v = 0;
      break;
    }
    angle = a;
    activeDeck=selected;
    Object.assign(p, q);
    player.travel += step;
  }
  traffic.obstacle?.(p);
  camera.position.set(p.x - 0.55 * p.s, p.y + 0.242 + 0.55 * p.slope + player.collision.strength, p.z - 0.55 * p.c);
  camera.lookAt(p.x + 0.32 * p.s, p.y + 0.084 - 0.32 * p.slope, p.z + 0.32 * p.c);
}
