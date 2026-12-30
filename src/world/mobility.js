import { simulation, intersects } from "./traffic.js";

// Only transfer the physics data. Resolve junction cycles using road indices.
export function trafficSystem(roads, cars, walkers) {
  if (typeof Worker === "undefined") return simulation(cars, walkers);
  const ids = new Map(roads.map((r, i) => [r, i]));
  const initial = ({ r, d, side, speed, seed }) => ({ r: ids.get(r), d, side, speed, seed });
  const inputs = { cars: cars.map(initial), walkers: walkers.map(initial) };
  const fallback = simulation(cars, walkers);
  const { agents, metrics } = fallback;
  const network = roads.map(({ n, x, y, z, s, len, type, w, controls = [] }, id) => ({
    id,
    n,
    x,
    y,
    z,
    s,
    len,
    type,
    w,
    controls: controls.map(({ exit, ...rest }) => ({
      ...rest,
      exit: exit && { road: ids.get(exit.road), stop: exit.road.controls.indexOf(exit.stop) },
    })),
  }));
  const worker = new Worker(typeof INLINE_WORKER === "undefined" ? new URL("./trafficWorker.js", import.meta.url) : URL.createObjectURL(new Blob([INLINE_WORKER],{type:"text/javascript"})), { type: "module" });
  let ready = false,
    started = false,
    time = 0,
    alpha = 0;
  const pending = [];
  worker.onmessage = ({ data }) => {
    if (data.ready !== undefined) {
      if (data.ready !== agents.length) throw Error("Traffic initialization mismatch");
      ready = true;
    } else pending.push(data);
  };
  worker.postMessage({ ...inputs, network });
  function consume({ state, metrics: stats, time: t }) {
    time = t;
    Object.assign(metrics, stats);
    let i = 0;
    for (const a of agents) {
      const p = a.last;
      a.last = a.p;
      a.p = p;
      p.x = state[i++];
      p.y = state[i++];
      p.z = state[i++];
      p.s = state[i++];
      p.c = state[i++];
      p.slope = state[i++];
      a.v = state[i++];
      a.travel = state[i++];
      a.wait = state[i++];
      a.r = roads[state[i++]];
      a.d = state[i++];
      const u = state[i++];
      a.turn = u < 0 ? null : { u };
      a.braking = !!state[i++];
      a.reverse = state[i++];
      a.side = state[i++];
    }
    worker.postMessage({ state }, [state.buffer]);
  }
  function update(dt) {
    if (!started && ready) {
      worker.postMessage({ start: true });
      started = true;
    }
    alpha += dt * 30;
    if (pending.length && (alpha >= 1 || time === 0)) {
      consume(pending.shift());
      alpha = Math.min(0.9, Math.max(0, alpha - 1));
    }
    return Math.min(1, alpha);
  }
  // Audit the exact displayed snapshot rather than a future worker tick.
  function collisions() {
    let n = 0;
    const sorted = agents.map((a) => a.p).sort((a, b) => a.x - b.x);
    for (let i = 0; i < sorted.length; i++)
      for (let j = i + 1; j < sorted.length && sorted[j].x - sorted[i].x < 1; j++)
        if (intersects(sorted[i], sorted[j])) n++;
    return n;
  }
  return {
    agents,
    metrics,
    update,
    collisions,
    obstacle: (p) => worker.postMessage({ obstacle: p }),
    get time() {
      return time;
    },
  };
}
