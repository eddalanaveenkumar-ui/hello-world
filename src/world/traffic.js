// Distances are in terrain units. Rendering interpolates the last two completed ticks.
const step = 1 / 30;
const deck = { street: 0.021, col: 0.021, art: 0.027, ring: 0.039, exp: 0.045, ramp: 0.033, rural: 0.021 };
export function giveWay(r, at, o, otherAt) {
  const lock = { owner: null, until: 0 };
  for (const [road, s, cross] of [
    [r, at, o],
    [o, otherAt, r],
  ]) {
    (road.controls ??= []).push({ at: s, margin: cross.w / 2 + 0.32, lock });
  }
  const A = r.controls.at(-1),
    B = o.controls.at(-1);
  A.exit = { road: o, stop: B };
  B.exit = { road: r, stop: A };
}
export function phaseAt(stop, time) {
  const t = (time + stop.offset + stop.group * 10) % 20;
  return t < 6.9 ? 2 : t < 8.2 ? 1 : 0; // green, amber, all-red clearance
}
export function prepareRoad(r) {
  if (r.tx) return;
  r.tx = new Float32Array(r.n);
  r.tz = new Float32Array(r.n);
  for (let i = 0; i < r.n; i++) {
    const a = Math.max(0, i - 1),
      b = Math.min(r.n - 1, i + 1),
      x = r.x[b] - r.x[a],
      z = r.z[b] - r.z[a],
      len = Math.hypot(x, z) || 1;
    r.tx[i] = x / len;
    r.tz[i] = z / len;
  }
  r.controls ??= [];
  r.controls.sort((a, b) => a.at - b.at);
}
function copyPose(out, p) {
  out.x = p.x;
  out.y = p.y;
  out.z = p.z;
  out.s = p.s;
  out.c = p.c;
  out.slope = p.slope;
}
function pose(a, d, p) {
  const { r, side } = a,
    s = side > 0 ? d : r.len - d;
  let i = a.i;
  if (i >= r.n - 1 || s < r.s[i] || s > r.s[i + 1]) {
    let hi = r.n - 1;
    i = 0;
    while (hi - i > 1) {
      const m = (i + hi) >> 1;
      if (r.s[m] > s) hi = m;
      else i = m;
    }
    a.i = i;
  }
  const h = r.s[i + 1] - r.s[i] || 1,
    t = (s - r.s[i]) / h;
  let dx = (1 - t) * r.tx[i] + t * r.tx[i + 1],
    dz = (1 - t) * r.tz[i] + t * r.tz[i + 1];
  const scale = side / Math.sqrt(dx * dx + dz * dz || 1);
  dx *= scale;
  dz *= scale;
  const off = a.walk ? r.w * 0.5 + 0.098 : r.w * 0.25;
  p.s = dx;
  p.c = dz;
  p.x = r.x[i] + (r.x[i + 1] - r.x[i]) * t + off * dz;
  p.z = r.z[i] + (r.z[i + 1] - r.z[i]) * t - off * dx;
  p.y = r.y[i] + (r.y[i + 1] - r.y[i]) * t + deck[r.type];
  p.slope = (-side * (r.y[i + 1] - r.y[i])) / h;
  return p;
}
function separates(p, q, dx, dz, cos, sin, pad) {
  return (
    Math.abs(dx * p.s + dz * p.c) > p.l + q.l * cos + q.w * sin + pad ||
    Math.abs(dx * p.c - dz * p.s) > p.w + q.w * cos + q.l * sin + pad
  );
}
export function intersects(p, q, pad = 0) {
  const dx = q.x - p.x,
    dz = q.z - p.z;
  if (Math.abs(q.y - p.y) > 0.28 || dx * dx + dz * dz > (p.l + q.l + 0.15 + pad) ** 2) return false;
  const cos = Math.abs(p.s * q.s + p.c * q.c),
    sin = Math.abs(p.c * q.s - p.s * q.c);
  return !separates(p, q, dx, dz, cos, sin, pad) && !separates(q, p, dx, dz, cos, sin, pad);
}
// One linked list per square unit. Reinsert immediately after each accepted move.
// Every new position must clear both cars that have moved and cars still waiting.
const key = (p) => (Math.floor(p.x) + 320) * 400 + Math.floor(p.z) + 200;
export function simulation(cars, walkers = [], audit = null) {
  const grid = new Int32Array(640 * 400),
    agents = [];
  let time = 0,
    carry = 0;
  const metrics = {
    ticks: 0,
    recoveries: 0,
    redStops: 0,
    blocked: 0,
    releases: 0,
    entries: 0,
    redViolations: 0,
    turns: 0,
    turnarounds: 0,
    staggered: 0,
    detours: 0,
    maxStep: 0,
    distance: 0,
  };
  function insert(a) {
    const cell = key(a.p);
    a.cell = cell;
    a.next = grid[cell];
    grid[cell] = a.index;
  }
  function remove(a) {
    let j = grid[a.cell];
    if (j === a.index) grid[a.cell] = a.next;
    else {
      while (j && agents[j - 1].next !== a.index) j = agents[j - 1].next;
      if (j) agents[j - 1].next = a.next;
    }
  }
  // Reserve the swept envelope before entering a bend. Include the
  // approach so an aborted turn can retrace its path without snapping.
  const reservations = new Map();
  function claim(a, t, path) {
    t.path = path;
    t.first = 0;
    for (const q of path) {
      const id = key(q);
      if (!reservations.has(id)) reservations.set(id, new Set());
      q.owner = a;
      reservations.get(id).add(q);
    }
  }
  // Only reserve the untraversed arc plus a short guard behind the car.
  // The live vehicle remains in the collision grid. Any reverse step
  // must still pass conflict(), even if the old approach is now occupied.
  function release(t, end = t.path.length) {
    while(t.first < end){
      const q=t.path[t.first++];
      const id = key(q),
        bucket = reservations.get(id);
      bucket.delete(q);
      if (!bucket.size) reservations.delete(id);
    }
  }
  let obstacle = null;
  function conflict(a, p, pad) {
    if (obstacle && intersects(p, obstacle, pad)) return obstacle;
    const cell = key(p);
    for (let u = -400; u <= 400; u += 400)
      for (let j = cell + u - 1; j <= cell + u + 1; j++) {
        const swept = reservations.get(j);
        if (swept) for (const q of swept) if (q.owner !== a && intersects(p, q, pad)) return q.owner;
        let i = grid[j];
        while (i) {
          const b = agents[i - 1];
          if (b !== a && intersects(p, b.p, pad)) return b;
          i = b.next;
        }
      }
  }
  function add(a, walk) {
    const r = a.r;
    prepareRoad(r);
    const bus = !walk && a.seed > 0.89 && r.w > 0.52;
    const l = walk ? 0.043 : bus ? 0.301 : 0.197,
      w = walk ? 0.043 : 0.095;
    Object.assign(a, {
      walk,
      bus,
      i: 0,
      l,
      w,
      v: 0,
      wait: 0,
      turn: null,
      reverse: 0,
      reroute: false,
      stopped: false,
      braking: false,
      cell: 0,
      next: 0,
      travel: 0,
      idle: 0,
      progress: 0,
      index: agents.length + 1,
      p: { l, w },
      last: { l, w },
      candidate: { l, w },
    });
    const initial = a.d;
    for (let j = 0; j < 80; j++) {
      a.d = (initial + j * 0.373) % r.len;
      pose(a, a.d, a.p);
      if (!conflict(a, a.p, 0.012)) {
        agents.push(a);
        copyPose(a.last, a.p);
        insert(a);
        return;
      }
    }
    a.inactive = true;
  }
  cars.forEach((a) => add(a, false));
  const split = agents.length;
  walkers.forEach((a) => add(a, true));
  function commit(a, q, ds) {
    const prev = a.p;
    if (key(q) !== a.cell) remove(a);
    a.p = q;
    a.candidate = prev;
    if (key(q) !== a.cell) insert(a);
    a.travel += ds;
    metrics.distance += ds;
    a.wait = 0;
  }
  // Join the two physical lane positions with a tangent-continuous cubic.
  function sample(t, u, q) {
    const { from: f, to: b, k } = t,
      v = 1 - u;
    const m = u * u * (3 - 2 * u),
      j = 3 * k * u * v;
    q.x = f.x + (b.x - f.x) * m + j * (v * f.s - u * b.s);
    q.z = f.z + (b.z - f.z) * m + j * (v * f.c - u * b.c);
    q.y = f.y + (b.y - f.y) * m;
    const x = 2 * u * v * (b.x - f.x) + k * (v * (1 - 3 * u) * f.s + u * (3 * u - 2) * b.s);
    const z = 2 * u * v * (b.z - f.z) + k * (v * (1 - 3 * u) * f.c + u * (3 * u - 2) * b.c);
    const inv = 1 / (Math.sqrt(x * x + z * z) || 1);
    q.s = x * inv * (t.backing ? -1 : 1);
    q.c = z * inv * (t.backing ? -1 : 1);
    q.slope = 0;
  }
  function steer(a, exit, side, detour = false, backing = false, offset = 0, rejoin = false) {
    const r = exit ? exit.road : a.r;
    if (!r.tx) prepareRoad(r);
    const d = exit
      ? (side > 0 ? exit.stop.at : r.len - exit.stop.at) + exit.stop.margin + a.l
      : (rejoin ? a.d : r.len - a.d) + offset;
    if (d < 0 || d >= r.len) return false;
    const to = pose({ r, side, i: 0, walk: a.walk }, d, { l: a.l, w: a.w });
    const from = { ...a.p },
      dist = Math.hypot(to.x - from.x, to.z - from.z);
    if (dist < 0.04 || dist > 3 || Math.abs(to.y - from.y) > 0.21) return false;
    const t = {
      r,
      side,
      d,
      to,
      from,
      u: 0,
      backing,
      k: (backing ? -1 : 1) * dist * (exit ? 0.404 : 0.681),
      len: dist * (exit ? 1.24 : 1.59),
      detour,
      exit,
    };
    // A rejected detour must leave the previously checked straight move intact.
    const probe = a.turnProbe ??= { l: a.l, w: a.w };
    const path = [],
      // Include tight heading changes near the ends of the cubic. Missing
      // them could trap a car mid-turn in an otherwise reserved path.
      steps = Math.max(20, Math.ceil(t.len / 0.032));
    for (let n = 0; n <= steps; n++) {
      sample(t, n / steps, probe);
      if (conflict(a, probe, n === 0 ? 0 : 0.006)) return false;
      path.push({ ...probe });
    }
    claim(a, t, path);
    a.turn = t;
    return true;
  }
  function advanceTurn(a) {
    const t = a.turn;
    a.v = Math.min(a.walk ? 0.16 : t.exit ? 0.56 : 0.34, a.v + 0.035);
    let u = Math.max(0, Math.min(1, t.u + ((t.back ? -1 : 1) * a.v * step) / t.len));
    const q = a.candidate;
    sample(t, u, q);
    if (conflict(a, q, t.back || t.backing || t.tight || a.wait > .4 ? 0 : .004)) {
      if (t.u === 0) {
        release(t);
        a.turn = null;
        a.reverse = Math.min(0.38, a.d);
        a.braking = true;
        a.v = 0;
        return;
      }
      a.v = 0;
      a.wait += step;
      a.braking = true;
      if (a.wait > 1.1) {
        // If both ends of a turn have become blocked, returning to the
        // same arc forever only adds fictitious travel. From rest, try a
        // swept reverse curve to the original lane behind the entry.
        // Claim the replacement before releasing the original reservation.
        if (t.back && !a.walk && !obstacle && !t.exit) {
          for (const distance of [.09, .24, .46]) {
            if (steer(a, null, a.side, true, true, -distance, true)) {
              release(t);
              a.wait = 0;
              metrics.recoveries++;
              return;
            }
          }
        }
        t.back = !t.back;
        a.wait = 0;
      }
      return;
    }
    commit(a, q, Math.abs(u - t.u) * t.len);
    t.u = u;
    if(!t.back && !obstacle && u<1){
      const clear=Math.floor((u-.08/t.len)*(t.path.length-1))
      if(clear>t.first)release(t,clear)
    }
    if (u === 1) {
      release(t);
      a.r = t.r;
      a.side = t.side;
      a.d = t.d;
      a.i = 0;
      a.turn = null;
      a.reverse = 0;
      if (t.exit) metrics.turns++;
      else metrics.turnarounds++;
      if (t.detour) metrics.detours++;
    } else if (t.back && u === 0) {
      release(t);
      a.turn = null;
      a.reverse = Math.min(0.48, a.d);
    }
  }
  function controlledDetour(a) {
    if (a.walk) return false;
    const at = a.side > 0 ? a.d : a.r.len - a.d;
    for (const stop of a.r.controls) {
      if (!stop.exit || Math.abs(stop.at - at) > 1.32) continue;
      if (
        (stop.lock?.owner && stop.lock.owner !== a) ||
        (!stop.lock && !stop.merge && phaseAt(stop, time) !== 2)
      )
        continue;
      if (steer(a, stop.exit, 1, true) || steer(a, stop.exit, -1, true)) return true;
    }
    return false;
  }
  function move(a) {
    if (a.turn) {
      copyPose(a.last, a.p);
      advanceTurn(a);
      return;
    }
    const { p, r, side, d, l } = a;
    copyPose(a.last, p);
    if (a.wait > 2.3 && !a.reverse && (a.index + metrics.ticks) % 6 === 0) {
      // Try staggered exits when a car directly opposite blocks a tight turn.
      if (steer(a, null, -side, true, true)) return;
      if (a.wait > 4) {
        if (controlledDetour(a)) return;
        for (const offset of [0.24, -0.24, 0.46]) {
          if (steer(a, null, -side, true, true, offset) || steer(a, null, -side, true, false, offset)) return;
        }
      }
    }
    if (a.reroute) {
      a.reroute = false;
      if (steer(a, null, -side, true)) return;
    }
    const at = side > 0 ? d : r.len - d;
    let limit = Infinity,
      control;
    for (const stop of r.controls) {
      const dist = (stop.at - at) * side - stop.margin - l;
      if (dist >= -0.000001 && dist < limit) {
        limit = Math.max(0, dist);
        control = stop;
      }
    }
    const lock = control?.lock;
    if (
      lock &&
      lock.owner &&
      (lock.owner.travel >= lock.until || lock.owner.wait > 2.5 || lock.owner.idle > 120)
    )
      lock.owner = null;
    // Once the owner has cleared the conflict zone the next waiting lane can enter.
    const signal = control?.merge
      ? 2
      : lock
        ? lock.owner && lock.owner !== a
          ? 0
          : 2
        : control
          ? phaseAt(control, time)
          : 2;
    const stop = signal !== 2;
    // A signal queue is expected to wait. Start the jam timer on green.
    if (stop && !lock && limit < .9) a.idle = 0;
    // Clear an exhausted reverse request even at a road's origin.
    if (a.reverse && d <= .002) a.reverse = 0;
    // Queue movement survives a light change even if the local timer resets.
    // Re-evaluate a swept reverse or alternate exit on successive free phases.
    if (a.idle >= 90 && (a.index + metrics.ticks) % 9 === 0 && (!stop || limit > 0.55 || lock)) {
      if (!stop && controlledDetour(a)) {
        metrics.recoveries++;
        return;
      }
      for (const offset of [0.09, 0.29, -0.15, 0.55, -0.53, 0.83, -0.82, 1.22]) {
        if (
          steer(a, null, -side, true, true, offset) ||
          (!stop && steer(a, null, -side, true, false, offset))
        ) {
          metrics.recoveries++;
          return;
        }
      }
      if (d > 0.26 && !a.reverse) a.reverse = Math.min(0.74, d - 0.08);
    }
    const brake = a.walk ? 0.65 : 1.85;
    let desired = stop ? Math.min(a.speed, Math.sqrt(2 * brake * limit)) : a.speed;
    // Keep a speed-dependent gap to the next vehicle on this approach.
    const cell = a.cell;
    for (let u = -400; u <= 400; u += 400)
      for (let j = cell + u - 1; j <= cell + u + 1; j++) {
        for (let n = grid[j]; n; n = agents[n - 1].next) {
          const b = agents[n - 1];
          if (b === a || a.walk !== b.walk || b.r !== r || b.side !== side || b.d <= d) continue;
          const gap = b.d - d - l - b.l - (a.walk ? 0.016 : 0.053);
          desired = Math.min(desired, Math.max(0, Math.min(gap / step, b.v + gap * 2.4 - 0.1)));
        }
      }
    a.v = Math.max(0, Math.min(a.v + (a.walk ? 0.52 : 1.08) * step, Math.max(desired, a.v - brake * step)));
    let ds = Math.min(a.v * step, stop ? limit : Infinity);
    if (stop && limit < 0.003 && !a.stopped) {
      metrics.redStops++;
      a.stopped = true;
    }
    if (a.stopped && !stop && ds > 0) {
      metrics.releases++;
      a.stopped = false;
    }
    a.braking = desired < a.speed - 0.05 || (stop && limit < 0.25);
    if (ds < 1e-7 && !a.reverse) {
      audit?.(a,stop ? (lock ? "yield" : "signal") : "leader",control,limit);
      a.v = 0;
      if (!stop) {
        a.wait += step;
        if (a.wait > 4) {
          if (steer(a, null, -side, true)) a.wait = 0;
          else if (d > 0.06) a.reverse = Math.min(d - 0.01, 0.38);
        }
      } else a.wait = 0;
      return;
    }
    // Endpoints and sustained queues use real turning manoeuvres, never a positional reset.
    if (d + ds >= r.len - Math.min(0.24, r.w * 0.23)) {
      if (steer(a, null, -side)) return;
      // At a dead end, two cars that meet nose-to-nose can keep
      // requesting the same blocked U-turn after each reverse. Test
      // staggered landing positions on the return lane while stopped.
      if (!a.walk && !a.reverse && a.wait>.5 && (metrics.ticks+a.index)%6===0){
        for(const gap of [.24,.48,.72]){
          if (steer(a,null,-side,true,true,gap)){
            metrics.staggered++;
            return;
          }
        }
      }
      a.wait += step;
      a.v = 0;
      a.braking = true;
      if (a.wait > 1) a.reverse = Math.min(0.48, d);
      if (!a.reverse) return;
    }
    let nd = Math.min(d + ds, r.len);
    const q = pose(a, nd, a.candidate);
    while ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 > 0.065 ** 2 && ds > 1e-6) {
      ds *= 0.5;
      nd = d + ds;
      pose(a, nd, q);
    }
    // A short guard band covers between-frame motion at crossing angles.
    const blocker = conflict(a, q, a.wait > 1 ? 0.002 : 0.009);

    if (blocker || a.reverse > 0) {
      a.v = 0;
      a.wait += step;
      a.braking = true;
      metrics.blocked++;
      // A long-held reservation can creep by one substep every .4 s:
      // commit resets wait, rearming the extra courtesy margin each time.
      // Once a queue has waited 12 s for clearance, let its turning owner
      // keep the same body-only clearance that advanceTurn already uses.
      // Keep the entire swept reservation and the player clearance intact.
      if (!a.walk && blocker?.turn && (
        (a.idle >= 360 && blocker.walk && !r.controls.length) ||
        (!obstacle && a.wait >= 12 && blocker.wait > .4)
      )) blocker.turn.tight = true;
      audit?.(a,a.reverse ? "backing" : blocker?.turn ? "reserved" :
        blocker?.walk ? "pedestrian" : blocker?.r===a.r ?
        (blocker.side===side?"following":"opposing"):"cross",control,limit,blocker,true);
      // A turn reserves its entire swept path. Yield to an actual moving
      // reservation instead of backing into the queue behind us.
      if (blocker?.turn && blocker.wait < .45 && a.wait < 2.2 && !a.reverse) return;
      // At merges and oblique crossings two agents can block one another.
      // One yields by backing out a short distance if the lane behind is clear.
      if (a.wait > 1.2 && !a.reverse && (metrics.ticks+a.index)%5===0) {
        if (controlledDetour(a)) return;
        if (a.wait > 1.65 && steer(a, null, -side, true)) return;
      }
      if (
        blocker &&
        (a.wait > 2 ||
          (a.wait > 0.75 && (blocker.wait > 0.25 || blocker.v < 0.02) && a.index > blocker.index)) &&
        !a.reverse
      )
        a.reverse = Math.max(0, Math.min(0.55, d - 0.002));
      if (a.reverse > 0 && d > 0.001) {
        let amount = Math.min(d, a.reverse, 0.012);
        pose(a, d - amount, q);
        while ((q.x - p.x) ** 2 + (q.z - p.z) ** 2 > 0.065 ** 2 && amount > 1e-6) {
          amount *= 0.5;
          pose(a, d - amount, q);
        }
        if (!conflict(a, q, 0.0008)) {
          a.reverse -= amount;
          a.d -= amount;
          if (!a.reverse && a.wait > 2 && d > 0.65) a.reroute = true;
          if (key(q) !== a.cell) {
            remove(a);
            a.p = q;
            a.candidate = p;
            insert(a);
          } else {
            a.p = q;
            a.candidate = p;
          }
        } else a.reverse = 0;
      }
      return;
    }
    // Don't enter the box if the departure lane has no room for the whole car.
    if (!a.walk && control && ds > limit + 1e-7 && d + 2*(control.margin+l) < r.len) {
      const exitPose = pose(a, d + 2*(control.margin+l), a.exitPose ??= {l,w:a.w});
      // An occupied exit and a stationary cross-lane queue are distinct
      // hazards. Avoid driving into the latter when the far lane is clear.
      const centerPose = pose(a, d+control.margin+l, a.centerPose ??= {l,w:a.w});
      const crossing = conflict(a,centerPose,.008);
      const firstStep=pose(a,d+limit+.076,a.entryPose ??= {l,w:a.w})
      if (conflict(a,firstStep,.006) || conflict(a,exitPose,.032) ||
          (crossing && !crossing.walk && crossing.r !== r && crossing.v < .025 && crossing.wait > .5)) {
        if (controlledDetour(a)) return;
        audit?.(a,"exit",control,limit);
        // Keep the stop line while the exit is occupied. A timeout used
        // to authorize entry even with another car sitting in the box.
        a.wait += step;
        a.v = 0;
        a.braking = true;
        return;
      }
    }
    if (control && ds > limit + 1e-7) {
      audit?.(a,"enter",control,limit);
      if (lock) {
        lock.owner = a;
        lock.until = a.travel + limit + 2 * (control.margin + l);
      } else {
        metrics.entries++;
        if (stop) metrics.redViolations++;
      }
    }
    a.reverse = 0;
    a.d = nd;
    commit(a, q, ds);
    if (!a.walk && control?.exit && ds > limit + 1e-7) {
      const choice = (a.seed * 97 + a.travel * 0.331 + a.index * 0.618) % 1;
      const side = choice < 0.5 ? 1 : -1;
      const ahead = nd + 2 * (control.margin + l);
      let busy = false;
      if (ahead < r.len) {
        pose(a, ahead, a.candidate);
        busy = !!conflict(a, a.candidate, 0.085);
      }
      if (r.type === "ramp" || busy || choice < 0.23 || choice > 0.77)
        if (!steer(a, control.exit, side, busy)) steer(a, control.exit, -side, busy);
    }
  }
  // Stagger vehicles and walkers by half a tick to spread work across 60 Hz frames.
  // Agents still share a clock, one collision grid and the same update order.
  let footPhase = false;
  function update(dt) {
    carry += dt;
    while (carry + 1e-10 >= step / 2) {
      if (!footPhase) {
        time += step;
        metrics.ticks++;
      }
      carry -= step / 2;
      const end = footPhase ? agents.length : split;
      for (let i = footPhase ? split : 0; i < end; i++) {
        const a = agents[i];
        move(a);
        if (a.travel - a.progress > 0.048) {
          a.idle = 0;
          a.progress = a.travel;
        } else a.idle++;
        const dx = a.p.x - a.last.x,
          dz = a.p.z - a.last.z;
        if (dx * dx + dz * dz > metrics.maxStep * metrics.maxStep)
          metrics.maxStep = Math.sqrt(dx * dx + dz * dz);
      }
      footPhase = !footPhase;
    }
    return Math.max(0, carry / step) + (footPhase ? 0 : 0.5);
  }
  function collisions() {
    let n = 0;
    for (const a of agents) if (conflict(a, a.p, 0)) n++;
    return n;
  }
  return {
    agents,
    obstacle: (p) => {
      obstacle = p;
    },
    metrics,
    update,
    collisions,
    get time() {
      return time;
    },
  };
}
