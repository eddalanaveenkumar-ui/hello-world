import {trafficState} from "./trafficState.js"
import { simulation } from "./traffic.js";

const pool = [];
let sim, due, timer;
function tick() {
  // Run the full shared collision grid on one clock. Two transferable
  // buffers bound the queue when the renderer is busy or backgrounded.
  if (!pool.length) return;
  sim.update(1 / 30);
  const state = pool.pop();
  let i = 0;
  for (const a of sim.agents) {
    const p = a.p;
    state[i++] = p.x;
    state[i++] = p.y;
    state[i++] = p.z;
    state[i++] = p.s;
    state[i++] = p.c;
    state[i++] = p.slope;
    state[i++] = a.v;
    state[i++] = a.travel;
    state[i++] = a.wait;
    state[i++] = a.r.id;
    state[i++] = a.d;
    state[i++] = a.turn?.u ?? -1;
    state[i++] = a.braking;
    state[i++] = a.reverse;
    state[i++] = a.side;
  }
  postMessage({ state, time: sim.time, metrics: sim.metrics }, [state.buffer]);
  due = Math.max(performance.now(), due + 1000 / 30);
  timer = setTimeout(() => {
    timer = null;
    tick();
  }, due - performance.now());
}
onmessage = ({ data }) => {
  if ("obstacle" in data) {
    sim.obstacle(data.obstacle);
    return;
  }
  if (data.network) {
    const { network, cars, walkers } = data;
    for (const r of network)
      for (const stop of r.controls)
        if (stop.exit) {
          const road = network[stop.exit.road];
          stop.exit = { road, stop: road.controls[stop.exit.stop] };
        }
    for (const a of [...cars, ...walkers]) a.r = network[a.r];
    sim = simulation(cars.map(trafficState), walkers.map(trafficState));
    for (let i = 0; i < 2; i++) pool.push(new Float64Array(sim.agents.length * 15));
    postMessage({ ready: sim.agents.length });
  } else if (data.start) {
    due = performance.now();
    tick();
  } else {
    pool.push(data.state);
    if (timer === null) tick();
  }
};
