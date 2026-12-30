import { browserOptions } from "./browser-options.mjs";
import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";

const server = createServer(async (req, res) => {
  let path = req.url.split("?")[0];
  if (path === "/") path = "/index.html";
  try {
    if (
      !/^\/(src\/[\w/]+\.js|index.html|node_modules\/three\/(build\/three.module|examples\/jsm\/[\w/]+)\.js)$/.test(
        path,
      )
    )
      throw Error();
    let body = await readFile("." + path);
    if (path === "/index.html" && new URL(req.url,"http://localhost").searchParams.has("local")) {
      body = body
        .toString()
        .replaceAll("https://cdn.jsdelivr.net/npm/three@0.160.0/", "/node_modules/three/");
    }
    res.setHeader("Content-Type", path.endsWith("js") ? "text/javascript" : "text/html");
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
}).listen(process.argv.includes("--test") ? 8026 : 8027, "127.0.0.1", () => {
  console.log("Hawkins City Atlas http://127.0.0.1:" + server.address().port + "/");
});
if (process.argv[3]) {
  try {
    await (await import("./verify.mjs")).check(process.argv[3]);
  } finally {
    server.close();
  }
} else if (process.argv.includes("--test")) {
  const { chromium } = await import("playwright-core");
  const browser = await chromium.launch({ ...browserOptions(), args: ["--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 680 } });
    const errors = [];
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
      console.log(m.text().slice(0, 800));
    });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("pageerror", (e) => console.log(e.stack));
    await page.route("https://cdn.jsdelivr.net/npm/three@0.160.0/**", (route) =>
      route.fulfill({
        path: "node_modules/three/" + route.request().url().split("0.160.0/")[1],
        contentType: "text/javascript",
      }),
    );
    await page.goto("http://127.0.0.1:8026/");
    await page.waitForSelector("#ready", { timeout: 90000, state: "attached" });
    const delay = (ms) => page.waitForTimeout(ms);
    const report = () =>
      page.evaluate(async () => {
        const { camera, human } = await import("/src/cameras.js");
        const { renderer, street } = await import("/src/terrain.js");
        const p = camera.position;
        return {
          x: p.x,
          z: p.z,
          height: p.y - street(p.x, p.z),
          human,
          fov: camera.fov,
          near: camera.near,
          draws: renderer.info.render.calls,
          fps: document.querySelector("#info").innerText,
        };
      });
    await delay(2300);
    console.log(await report());
    await page.screenshot({ path: "city.png", timeout: 60000 });
    await page.click("#night");
    await delay(1700);
    console.log(await report());
    await page.screenshot({ path: "night.png" });
    await page.click("#night");
    await page.keyboard.press("v");
    await page.waitForFunction(() => document.querySelector("#human").classList.contains("active"));
    await delay(2300);
    await page.screenshot({ path: "walk.png", timeout: 60000 });
    const human = await report();
    console.log(human);
    if (Math.abs(human.height - 0.13) > 0.003 || human.fov !== 62 || human.near !== 0.05)
      throw Error("Human mode");
    const walkSample = await page.evaluate(async () => {
      const { renderer } = await import("/src/terrain.js");
      const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
      let start = await frame(),
        last = start;
      const times = [];
      for (let i = 0; i < 240; i++) {
        const now = await frame();
        times.push(now - last);
        last = now;
      }
      times.sort((a, b) => a - b);
      return {
        frames: times.length,
        fps: Math.round((1000 * times.length) / (last - start)),
        p95ms: Number(times[Math.ceil(0.95 * times.length) - 1].toFixed(2)),
        renderScale: renderer.getPixelRatio(),
      };
    });
    console.log({ walkSample });
    await page.keyboard.down("w");
    await delay(420);
    await page.keyboard.up("w");
    const moved = await report();
    if (Math.hypot(moved.x - human.x, moved.z - human.z) < 0.01) throw Error("Walk");
    await page.click("#expand");
    await page.locator("#map").click();
    await delay(1400);
    const jumped = await report();
    console.log(jumped);
    if (Math.hypot(jumped.x, jumped.z) > 1) throw Error("Map");
    await page.click("#expand");
    await page.click("#top");
    await delay(1800);
    console.log(await report());
    await page.click("#angle");
    await delay(1600);
    await page.click("#expand");
    await page.locator("#map").click();
    await page.click("#expand");
    await delay(1400);
    const drone = await report();
    console.log(drone);
    if (drone.human || drone.fov !== 40 || drone.near !== 1 || Math.hypot(drone.x, drone.z) > 3)
      throw Error("Drone");
    console.log(
      await page.evaluate(async () => {
        const { lots, counts, pois } = await import("/src/fillers.js");
        const { allRoads, wAt, airportsW, segDist, circles, zones } = await import("/src/terrain.js");
        const overlap = lots.filter(
          ({ x, z, R }) =>
            allRoads.near(x, z, R) ||
            wAt(x, z) < 1.2 + R ||
            airportsW.some((f) => f.runways.some(([a, b]) => segDist(x, z, a, b) < 1.4 + R)) ||
            [...zones, ...circles].some((p) => Math.hypot(x - p.x, z - p.z) < (p.r || 2) + R),
        );
        const types = Object.keys(counts).filter((k) => +k > 0).length;
        if (overlap.length || types !== 83 || pois.length < 10)
          throw Error(JSON.stringify({ overlap: overlap.length, types, pois: pois.length }));
        return {
          overlaps: overlap.length,
          types,
          parcels: lots.length,
          pois: pois.length,
          districts: new Set(lots.map((p) => p.di)).size,
        };
      }),
    );
    await page.click("#find");
    await page.fill("#search", "Fort Calder");
    await page.keyboard.press("Enter");
    await delay(1400);
    if (Math.abs((await report()).x - 117) > 8) throw Error("Location search");
    await page.screenshot({ path: "fort.png" });
    await page.click("#find");
    await page.fill("#search", "Central Station");
    await page.keyboard.press("Enter");
    await delay(1500);
    await page.screenshot({ path: "station.png" });
    await page.click("#railMap");
    await delay(260);
    await page.screenshot({ path: "railway-map.png" });
    const destination = await page.evaluate(async () => {
      const { stations } = await import("/src/transit.js");
      const { MW, MH } = await import("/src/terrain.js");
      const s = stations.find((p) => p.name === "Westfield");
      const rect = document.querySelector("#map").getBoundingClientRect();
      return {
        x: s.x,
        z: s.z,
        cx: rect.x + rect.width * (0.5 + s.x / MW),
        cy: rect.y + rect.height * (0.5 + s.z / MH),
      };
    });
    await page.mouse.click(destination.cx, destination.cy);
    await delay(1400);
    const landing = await report();
    if (Math.hypot(landing.x - destination.x, landing.z - destination.z) > 8)
      throw Error("Station map navigation");
    await page.screenshot({ path: "westfield.png" });
    await page.click("#top");
    await delay(1600);
    await page.screenshot({ path: "region.png" });
    await page.click("#angle");
    await delay(1450);
    const result = await page.evaluate(async () => {
      const { survey } = await import("/src/world/audit.js");
      const data = survey();
      const { traffic } = await import("/src/roads.js");
      data.traffic = { contacts: traffic.collisions(), agents: traffic.agents.length };
      const { camera, visitSite } = await import("/src/cameras.js");
      const { scene, renderer, districtsW } = await import("/src/terrain.js");
      const c = camera.clone(),
        out = document.createElement("canvas");
      out.width = 1440;
      out.height = 6 * 250;
      const g = out.getContext("2d");
      for (const [
        i,
        {
          center: [x, z],
          district,
        },
      ] of data.rows.entries()) {
        visitSite(x, z, 7);
        await new Promise((resolve) => setTimeout(resolve, 1140));
        const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
        await frame();
        const start = performance.now();
        for (let j = 0; j < 32; j++) await frame();
        data.rows[i].fps = Math.round(32000 / (performance.now() - start));
        data.rows[i].renderScale = renderer.getPixelRatio();
        data.traffic.contacts += traffic.collisions();
        const size = Math.max(
          ...districtsW[i].p.map(([u, v]) => Math.max(Math.abs(u - x) / c.aspect, Math.abs(v - z))),
        );
        c.position.set(x, Math.max(28, size * 3.15), z + size * 0.33);
        c.lookAt(x, 0, z);
        (await import("/src/materials.js")).detailLevel(c);
        renderer.render(scene, c);
        const u = (i % 3) * 480,
          v = Math.floor(i / 3) * 250;
        g.drawImage(renderer.domElement, u, v, 480, 250);
        g.fillStyle = "#081624";
        g.fillRect(u, v, 195, 25);
        g.fillStyle = "white";
        g.font = "bold 15px Arial";
        g.fillText(district, u + 8, v + 18);
      }
      Object.assign(data.traffic, traffic.metrics, {
        delayed: traffic.agents
          .filter((a) => a.wait > 15)
          .slice(0, 6)
          .map((a) => [a.walk, a.d, a.r.len, a.reverse, a.turn?.u, a.wait, a.p.x, a.p.z]),
        waiting: traffic.agents.filter((a) => a.wait > 15).length,
      });
      // Additional street-level QA crops from the live simulation.
      const { motion } = await import("/src/roads.js");
      const { treeDetail } = await import("/src/world/trees.js");
      const { lighting } = await import("/src/lighting.js");
      const { detailLevel } = await import("/src/materials.js");
      const { renderCity } = await import("/src/engine.js");
      const pictures = {};
      for (const [tag, walking] of [
        ["vehicle", false],
        ["pedestrian", true],
      ]) {
        const a = traffic.agents.find(
          (a) =>
            a.walk === walking &&
            a.r.type === "street" &&
            a.p.x * a.p.x + a.p.z * a.p.z < 225 &&
            a.v > 0.04 &&
            !a.turn &&
            a.seed > 0.29,
        );
        if (!a) continue;
        const { x, y, z, s, c: cos } = a.p;
        const d = walking ? 0.234 : 0.417;
        c.near = 0.008;
        c.fov = 49;
        c.updateProjectionMatrix();
        c.position.set(x + d * s - 0.171 * cos, y + 0.121, z + d * cos + 0.171 * s);
        c.lookAt(x, y + (walking ? 0.083 : 0.053), z);
        motion(c, traffic.time, 0);
        treeDetail(c);
        detailLevel(c);
        lighting(c, 0);
        renderCity(c);
        pictures[tag] = renderer.domElement.toDataURL("image/jpeg", 0.95);
      }
      // Exercise a full out-and-back on each track with deterministic steps.
      const { runRail, trains } = await import("/src/transit.js");
      const seen = trains.map(() => new Set());
      let maxMove = 0;
      for (let tick = 0; tick < 5300; tick++) {
        const previous = trains.map((t) => t.d);
        runRail(0.1);
        trains.forEach((t, i) => {
          maxMove = Math.max(maxMove, Math.abs(t.d - previous[i]));
          if (t.t < 6) {
            if (Math.abs(t.l.stops[t.index].d - t.d) > 1e-6) throw Error("Train missed platform");
            seen[i].add(t.index);
          }
        });
      }
      if (maxMove > 0.236 || trains.some((t, i) => seen[i].size !== t.l.stops.length))
        throw Error("Train route continuity");
      data.rail.stopsVisited = seen.map((s) => s.size);
      return { data, pictures, img: out.toDataURL("image/jpeg", 0.91) };
    });
    for (const [tag, img] of Object.entries(result.pictures))
      await writeFile(tag + ".jpg", Buffer.from(img.split(",")[1], "base64"));
    await writeFile("districts.jpg", Buffer.from(result.img.split(",")[1], "base64"));
    result.data.street = walkSample;
    await writeFile("survey.json", JSON.stringify(result.data, null, 2));
    const { buildings, stats, problems, rows, wetEnds } = result.data;
    console.log(result.data.rail);
    if (result.data.rail.issues.length) throw Error("Rail alignment");
    console.log(rows.map((r) => r.fps));
    console.log({ buildings, stats, issues: problems.length, gaps: rows.map((r) => r.gaps), wetEnds });
    if (problems.length || wetEnds.length || rows.some((r) => r.gaps > 0))
      throw Error(JSON.stringify(problems.slice(0, 2)));
    console.log(result.data.traffic, { distinct: result.data.designs, duplicates: result.data.repeats });
    if (
      result.data.repeats ||
      result.data.traffic.contacts ||
      result.data.traffic.redViolations ||
      !result.data.traffic.turns ||
      result.data.traffic.maxStep > 0.066
    )
      throw Error("Traffic integrity");
    if (errors.length) throw Error(errors.join(" ").slice(0, 800));
  } finally {
    await browser.close();
    server.close();
  }
}
