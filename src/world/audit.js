import {
  districtsW,
  groundAt,
  allRoads,
  wAt,
  fields,
  zones,
  circles,
  polyDist,
  segDist,
  islands,
  roads,
} from "../terrain.js";
import { lots, counts, center, themes, clear } from "../fillers.js";
import { railSurvey } from "../transit.js";
import { stats } from "./details.js";
export function survey() {
  const problems = [];
  const rows = districtsW.map(({ p }, i) => ({
    district: themes[i][0],
    center: center(p),
    buildings: 0,
    parcels: 0,
    gaps: 0,
    overlaps: 0,
    unsupported: 0,
  }));
  let outside = 0;
  const forms = new Set();
  let repeats = 0;
  for (const [i, p] of lots.entries()) {
    const { x, z, R, r, a } = p;
    for (let unit = 0; unit < p.buildings; unit++) {
      const profile = p.profile || [];
      const form = JSON.stringify([
        ...profile.map((v) => Math.round(v * r * 10000)),
        ...(p.designs?.[unit] || []).map((v) => Math.round(v * 10000)),
      ]);
      if (forms.has(form)) repeats++;
      forms.add(form);
    }
    const district = districtsW.findIndex((d) => polyDist(x, z, d.p) >= 0),
      row = rows[district];
    if (row) {
      row.buildings += p.buildings;
      row.parcels++;
    } else outside += p.buildings;
    function record(issue, why) {
      problems.push({ name: p.name, x, z, issue, why });
      if (row) row[issue]++;
    }
    if (
      allRoads.near(x, z, R) ||
      wAt(x, z) < 1.2 + R ||
      fields.some((f) => f.runways.some(([u, v]) => segDist(x, z, u, v) < 1.4 + R)) ||
      [...zones, ...circles].some((q) => Math.hypot(x - q.x, z - q.z) < (q.r || 2) + R)
    )
      record("overlaps", "protected area");
    for (let j = 0; j < i; j++) {
      const q = lots[j];
      if ((x - q.x) ** 2 + (z - q.z) ** 2 < (R + q.R) ** 2) record("overlaps", q.name);
    }
    let min = Infinity,
      max = -Infinity;
    for (let u = -6; u <= 6; u++)
      for (let v = -6; v <= 6; v++) {
        const g = groundAt(
          x + (r * (u * Math.cos(a) + v * Math.sin(a))) / 6,
          z + (r * (v * Math.cos(a) - u * Math.sin(a))) / 6,
        );
        min = Math.min(min, g);
        max = Math.max(max, g);
      }
    if (p.roadY !== undefined && Math.abs(p.y - p.roadY) > 0.0001) record("unsupported", "road level");
    if (p.id !== "grove" && (!Number.isFinite(p.baseY) || p.baseY > min + 0.001 || p.y < max - 0.005))
      record("unsupported", { min, max, base: p.baseY, top: p.y });
  }
  districtsW.forEach(({ p }, i) => {
    const xs = p.map((v) => v[0]),
      zs = p.map((v) => v[1]);
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.5)
      for (let z = Math.min(...zs); z < Math.max(...zs); z += 0.5)
        if (polyDist(x, z, p) > 0.5 && clear(x, z, 0.76)) rows[i].gaps++;
  });
  const ends = roads
    .filter((r) => ["art", "exp", "rural"].includes(r.type))
    .flatMap((r) => [0, r.n - 1].map((i) => [r.x[i], r.z[i]]))
    .filter(([x, z]) => Math.abs(x) > 240 || Math.abs(z) > 133);
  return {
    rows,
    rail: railSurvey(lots),
    designs: forms.size,
    drives: lots.filter((p) => p.driveway).length,
    towers: lots.filter((p) => p.tower).length,
    archetypes: [...new Set(lots.filter((p) => p.tower).map((p) => p.tower.name))],
    towerProfiles: new Set(lots.filter((p) => p.tower).map((p) => JSON.stringify(p.tower))).size,
    repeats,
    problems,
    buildings: outside + rows.reduce((n, r) => n + r.buildings, 0),
    outside,
    parcels: lots.length,
    counts,
    stats,
    islands: islands.length,
    exits: ends.length,
    wetEnds: ends.filter(([x, z]) => wAt(x, z) < 1),
  };
}
