import assert from "node:assert/strict";
import { simulation, phaseAt, giveWay } from "./src/world/traffic.js";
const road = (vertical, controlled = true, y = 0) => ({
  x: vertical ? [0, 0] : [-5, 5],
  z: vertical ? [-5, 5] : [0, 0],
  y: [y, y],
  n: 2,
  len: 10,
  w: 0.45,
  type: "art",
  s: [0, 10],
  controls: controlled ? [{ at: 5, margin: 0.53, offset: 0, group: +vertical }] : [],
});
const vehicle = (r, d, side = 1, seed = 0.6) => ({ r, d, side, seed, speed: 0.88 });
for (const mode of ["controlled", "priority", "bridge"]) {
  const a = road(false, mode === "controlled"),
    b = road(true, mode === "controlled", mode === "bridge" ? 1 : 0);
  if (mode === "priority") giveWay(a, 5, b, 5);
  const cars = [];
  for (const r of [a, b])
    for (const k of [-1, 1])
      for (let j = 0; j < 4; j++) cars.push(vehicle(r, 3.2 - j * 0.61, k, j === 2 ? 0.96 : 0.48));
  const walkers = [vehicle(a, 3.4), vehicle(b, 4.2, -1)];
  walkers.forEach((p) => (p.speed = 0.15));
  const sim = simulation(cars, walkers);
  let crossed = 0;
  for (let i = 0; i < 3600; i++) {
    const prev = cars.map((p) => ({ d: p.d, r: p.r, side: p.side, x: p.p.x, z: p.p.z }));
    sim.update(1 / 30);
    assert.equal(sim.collisions(), 0, mode + " collision at " + sim.time);
    for (const [n, p] of cars.entries()) {
      const line = 5 - (p.r.controls[0]?.margin ?? 0.53) - p.l;
      assert.ok(Math.hypot(prev[n].x - p.p.x, prev[n].z - p.p.z) < 0.066, "discontinuous movement");
      if (prev[n].r === p.r && prev[n].side === p.side && prev[n].d <= line + 1e-7 && p.d > line + 1e-7) {
        crossed++;
        if (mode === "controlled") assert.equal(phaseAt(p.r.controls[0], sim.time), 2);
      }
    }
  }
  assert.equal(sim.metrics.redViolations, 0);
  assert.ok(crossed > 10, "gridlock");
  if (mode === "controlled") assert.ok(sim.metrics.redStops > 0 && sim.metrics.releases > 0);
  console.log(mode, crossed, sim.metrics);
}
// Following distance under heavy braking and an irregular display cadence.
{
  const r = road(true);
  const line = 4.47;
  const queue = [vehicle(r, 4.08, 1, 0.97), vehicle(r, 3.42), vehicle(r, 2.81)];
  const sim = simulation(queue);
  for (let i = 0; i < 60; i++) {
    sim.update(i % 2 ? 0.12 : 0.013);
    assert.equal(sim.collisions(), 0);
    assert.ok(queue.every((a) => a.d + a.l <= line + 1e-7));
  }
  assert.ok(
    queue.every((a) => a.v < 0.005),
    "queue failed to stop",
  );
  for (let i = 0; i < 400; i++) {
    sim.update(1 / 30);
    assert.equal(sim.collisions(), 0);
  }
  assert.ok(
    queue.every((a) => a.d > line),
    "queue failed to discharge",
  );
}
{
  const r = road(false, false),
    a = vehicle(r, 3),
    b = vehicle(r, 3);
  const sim = simulation([a, b]);
  assert.equal(sim.agents.length, 2);
  assert.equal(sim.collisions(), 0, "overlapping initial vehicles");
}

// A signal-controlled junction with both turning and through movements.
// Verify crossings independently from metrics, including the approach to a turn.
{
  const east = road(false),
    north = road(true);
  const A = east.controls[0],
    B = north.controls[0];
  A.exit = { road: north, stop: B };
  B.exit = { road: east, stop: A };
  const cars = [
    vehicle(east, 3, 1, 0.33),
    vehicle(north, 3, -1, 0.32),
    vehicle(east, 2.1, 1, 0.54),
    vehicle(north, 1.8, -1, 0.81),
  ];
  const sim = simulation(cars);
  let departures = 0;
  for (let tick = 0; tick < 3600; tick++) {
    const before = cars.map((a) => [a.d, a.r, a.side, a.p.x, a.p.z]);
    sim.update(1 / 30);
    assert.equal(sim.collisions(), 0);
    cars.forEach((a, i) => {
      const [d, r, side, x, z] = before[i];
      assert.ok(Math.hypot(a.p.x - x, a.p.z - z) < 0.066);
      if (a.r !== r) {
        departures++;
        return;
      }
      const line = 5 - r.controls[0].margin - a.l;
      if (a.side === side && d <= line + 1e-7 && a.d > line + 1e-7)
        assert.equal(phaseAt(r.controls[0], sim.time), 2);
    });
  }
  assert.ok(departures > 2);
  assert.equal(departures, sim.metrics.turns);
  assert.equal(sim.metrics.redViolations, 0);
  console.log("Signal-controlled changes of road", departures);
}

// A full departure lane must not become permission to enter after 1.8s.
{
  const approach = road(false);
  const leader = vehicle(approach, 4.23);
  const sim = simulation([leader]);
  const line = 5 - approach.controls[0].margin - leader.l;
  sim.obstacle({x:.73,y:.027,z:-.1125,l:.197,w:.095,s:1,c:0});
  for(let tick=0;tick<66;tick++) {
    sim.update(1/30);
    assert.ok(leader.d<=line+1e-7, "entered a blocked junction");
    assert.equal(sim.collisions(),0);
  }
  sim.obstacle(null);
  for(let tick=0;tick<90;tick++) sim.update(1/30);
  assert.ok(leader.d>line,"failed to resume after exit cleared");
  console.log("Blocked exit held and released");
}

// Backing requests can outlive the lane distance remaining at a road origin.
for(const d of [0,.0005,.003]) {
  const car=vehicle(road(false,false),d)
  const sim=simulation([car])
  car.reverse=.42
  for(let i=0;i<40;i++){
    sim.update(1/30)
    assert.ok(car.d>=0,'reversed beyond the lane origin')
    assert.equal(sim.collisions(),0)
  }
  assert.ok(car.d>.3 && !car.reverse,'stuck reversing at lane origin')
}
console.log('Three lane-origin reversal cases resumed')
// On a single narrow dead end the direct turnaround is blocked at the
// landing point. Keep the obstacle fixed until the other side is clear.
{
  const r=road(false,false)
  const car=vehicle(r,9.89)
  const sim=simulation([car])
  const barrier={x:4.89,z:.1125,y:car.p.y,c:0,s:-1,l:.12,w:.085}
  sim.obstacle(barrier)
  for(let tick=0;tick<210;tick++){
    sim.update(1/30)
    assert.equal(sim.collisions(),0)
  }
  console.log('Return lane obstruction',sim.metrics.staggered,car.side,car.d)
  assert.ok(car.side===-1 && car.d>1 && sim.metrics.staggered===1)
}
