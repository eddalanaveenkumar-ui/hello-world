import { browserOptions } from "./browser-options.mjs";
import { chromium } from "playwright-core";
import { mkdir, writeFile } from "node:fs/promises";
export async function check(id) {
  const n = Number(id),
    dir = "checks/" + n;
  await mkdir(dir, { recursive: true });
  const browser = await chromium.launch({ ...browserOptions(), args: ["--enable-unsafe-swiftshader"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1080, height: 680 } }),
      errors = [];
    page.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.stack?.slice(0, 500));
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(msg.text());
        console.error(msg.text().slice(-600));
      } else if (msg.text().startsWith("Calibrated")) console.log(msg.text());
    });
    await page.goto("http://127.0.0.1:8026/?local");
    await page.waitForSelector("#ready", { state: "attached", timeout: 90000 });
    await page.waitForTimeout(1000);
    const views = {};
    async function benchmark(label) {
      views[label] = await page.evaluate(async () => {
        const { renderer } = await import("/src/terrain.js");
        const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
        let start = await frame(),
          calls = 0,
          triangles = 0,
          t = start;
        for (let i = 0; i < 90; i++) {
          t = await frame();
          calls += renderer.info.render.calls;
          triangles += renderer.info.render.triangles;
        }
        return {
          fps: 90000 / (t - start),
          calls: calls / 90,
          triangles: triangles / 90,
          scale: renderer.getPixelRatio(),
        };
      });
      console.log(label, views[label]);
    }
    if (n === 6) await benchmark("aerial");
    await page.screenshot({ path: dir + "/aerial.jpg" });
    await page.keyboard.press("v");
    await page.waitForTimeout(3000);
    await page.screenshot({ path: dir + "/street.jpg" });
    let trafficTest;
    if (n === 6) {
      await page.locator("#atlas").screenshot({ path: dir + "/minimap.jpg" });
      trafficTest = await page.evaluate(async () => {
        const { traffic } = await import("/src/roads.js");
        const t0 = traffic.time,
          travel = traffic.agents.map((a) => a.travel),
          start = performance.now();
        let collisions = 0,
          samples = 0;
        while (traffic.time - t0 < 30 && performance.now() - start < 60000) {
          await new Promise((r) => setTimeout(r, 1000));
          collisions += traffic.collisions();
          samples++;
        }
        const stationary = traffic.agents.filter((a, i) => !a.walk && a.travel === travel[i]);
        return {
          seconds: traffic.time - t0,
          collisions,
          samples,
          stationary: stationary.length,
          examples: stationary
            .slice(0, 4)
            .map((a) => [a.r.type, a.wait, a.d, a.r.len, a.reverse, a.p.x, a.p.z, a.turn, a.side]),
          ...traffic.metrics,
        };
      });
      console.log(trafficTest);
    }
    const data = await page.evaluate(async (n) => {
      const { camera } = await import("/src/cameras.js"),
        { scene, renderer, roads, groundAt, wAt, street } = await import("/src/terrain.js"),
        { survey } = await import("/src/world/audit.js"),
        { motion, traffic } = await import("/src/roads.js"),
        { lots, pois } = await import("/src/fillers.js"),
        { lighting } = await import("/src/lighting.js"),
        { detailLevel } = await import("/src/materials.js"),
        { treeDetail } = await import("/src/world/trees.js"),
        { renderCity } = await import("/src/engine.js");
      const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
      const { profile } = await import("/src/main.js"),
        perf = { cpu: 0, sim: 0, render: 0, calls: 0, triangles: 0 };
      const gl = renderer.getContext(),
        gpu = gl.getExtension("WEBGL_debug_renderer_info");
      const adapter = gpu ? gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL) : "unknown";
      let start = await frame(),
        t = start;
      const durations = [];
      for (let i = 0; i < 120; i++) {
        const end = await frame();
        durations.push(end - t);
        t = end;
        for (const k in perf) perf[k] += (profile[k] ?? renderer.info.render[k]) / 120;
      }
      const fps = 120000 / (t - start),
        p95 = durations.sort((a, b) => a - b)[113];
      const work = {};
      const measure = (obj) => {
        if (!obj.isMesh || !obj.visible) return;
        const m = obj.material,
          geom = obj.geometry,
          key = obj.name || m.type + " " + geom.type;
        const orig = obj.onBeforeRender;
        obj.onBeforeRender = function (...args) {
          work[key] =
            (work[key] || 0) + ((geom.index || geom.attributes.position).count / 3) * (obj.count ?? 1);
          orig.apply(this, args);
        };
      };
      scene.traverse(measure);
      await frame();
      const load = Object.entries(work)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 12);
      const ticks = traffic.metrics.ticks,
        contacts = traffic.collisions();
      const audit = survey(),
        pics = {},
        c = camera.clone(),
        sheet = document.createElement("canvas");
      sheet.width = 800;
      sheet.height = ([1, 2, 3, 2, 5, 3, 8][n] || 2) * 250;
      let j = 0;
      function snap(tag, from, to, fov = 48) {
        c.position.set(...from);
        c.lookAt(...to);
        c.near = 0.012;
        c.fov = fov;
        c.updateProjectionMatrix();
        motion(c, traffic.time, 0);
        treeDetail(c);
        detailLevel(c);
        lighting(c, 0);
        renderCity(c);
        pics[tag] = renderer.domElement.toDataURL("image/jpeg", 0.91);
        sheet
          .getContext("2d")
          .drawImage(renderer.domElement, (j % 2) * 400, Math.floor(j / 2) * 250, 400, 250);
        j++;
      }
      const { x, y, z } = camera.position;
      const a = traffic.agents.find(
        (v) => !v.walk && v.r.type === "street" && v.p.x ** 2 + v.p.z ** 2 < 240 && v.v > 0.05 && !v.turn,
      );
      const p = a.p;
      snap(
        "close",
        [p.x + 0.53 * p.s - 0.22 * p.c, p.y + 0.155, p.z + 0.53 * p.c + 0.22 * p.s],
        [p.x, p.y + 0.065, p.z],
      );
      snap("block", [x + 1, y + 4, z + 1], [x, y, z]);
      if (n === 1) {
        snap("reflection", [27, 0.68, 58], [8, 1.7, 55], 58);
        document.querySelector("#night").click();
        lighting(c, 2);
        snap("night", [x, y + 0.08, z], [x + 2, y + 0.85, z - 2.8], 62);
      }
      if (n === 2) {
        const { islands, wooded, sandy } = await import("/src/terrain.js");
        audit.beachIslands = islands.filter((m) => m.beach).length;
        snap("islands", [0, 432, 0.01], [0, 0, 0], 47);
        snap("beach", [-197, 6, 170], [-172, 0, 165], 62);
        let best = -1,
          view;
        for (const r of roads.filter((r) => r.type === "exp"))
          for (let i = 1; i < r.n - 14; i += 10) {
            const x = r.x[i],
              z = r.z[i];
            let score = 0;
            for (let j = -9; j <= 9; j += 2)
              for (let k = -9; k <= 9; k += 2) if (wooded(x + j, z + k)) score++;
            if (score > best) {
              best = score;
              view = [
                [x, r.y[i] + 8, z],
                [r.x[i + 12], r.y[i + 12], r.z[i + 12]],
              ];
            }
          }
        snap("setback", ...view, 62);
        snap("coast", [-98, 10, 130], [-62, 1, 117], 55);
      }
      if (n === 3) {
        const { allRoads } = await import("/src/terrain.js");
        const sites = roads
          .filter((r) => r.type === "art" || r.type === "col")
          .flatMap((r) => Array.from(r.x, (x, i) => ({ r, x, z: r.z[i], i })))
          .filter(
            ({ r, x, z, i }) =>
              i % 7 === 3 &&
              i > 6 &&
              i < r.n - 12 &&
              r.sidewalk?.[i] &&
              !allRoads.near(x, z, 0.9, (o) => o !== r),
          )
          .sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z));
        const { r, i } = sites[0],
          a = Math.atan2(r.x[i + 1] - r.x[i], r.z[i + 1] - r.z[i]),
          u = Math.cos(a),
          v = Math.sin(a);
        snap(
          "boulevard",
          [r.x[i] - 0.32 * u - v * 1.4, r.y[i] + 0.21, r.z[i] + 0.32 * v - u * 1.4],
          [r.x[i + 8], r.y[i + 8] + 0.33, r.z[i + 8]],
          64,
        );
        snap(
          "curb",
          [r.x[i] + u * r.w * 0.4, r.y[i] + 0.136, r.z[i] - v * r.w * 0.4],
          [
            r.x[i] + u * (r.w * 0.5 + 0.42) + v * 0.35,
            r.y[i] + 0.065,
            r.z[i] - v * (r.w * 0.5 + 0.42) + u * 0.35,
          ],
          65,
        );
      }
      if (n === 4 || n === 6) {
        const { lines } = await import("/src/transit.js"),
          { airportsW } = await import("/src/terrain.js");
        const [main, metro] = lines;
        function inspect(p, tag, h, d, w = 0) {
          const a = p.a || 0,
            r = p.r || 1;
          snap(
            tag,
            [
              p.x + r * (Math.sin(a) * d + Math.cos(a) * w),
              p.y + r * h,
              p.z + r * (Math.cos(a) * d - Math.sin(a) * w),
            ],
            [p.x, p.y + r * 0.27, p.z],
            55,
          );
        }
        inspect(main.stops[3], "transfer", 1.45, -3.45, 1.85);
        inspect(main.stops[4], "station", 1.8, -3.6, 2.3);
        inspect(metro.stops[3], "metro", 2.3, 3.5, 2.6);
        inspect(
          lots.find((p) => p.id === "terminal"),
          "terminal",
          1.6,
          2.1,
          0.52,
        );
        inspect(
          lots.find((p) => p.id === "quay"),
          "quay",
          2.4,
          2.7,
          1.45,
        );
        const [[X, Z], [U, V]] = airportsW[0].runways[0],
          a = Math.atan2(U - X, V - Z);
        snap(
          "runway",
          [X - 7 * Math.sin(a), 4, Z - 7 * Math.cos(a)],
          [X + 11 * Math.sin(a), 0.74, Z + 11 * Math.cos(a)],
          53,
        );
        snap("harbour", [37, 14, 65], [25, 0, 49], 58);
      }
      if (n === 5 || n === 6) {
        const p =
          lots.filter((p) => p.id === 41 && p.driveway && p.di === 7).sort((a, b) => b.r - a.r)[0] ||
          lots.find((p) => p.id === 41 && p.driveway);
        snap(
          "gate",
          [
            p.x + p.r * (1.75 * Math.sin(p.a) + 0.28 * Math.cos(p.a)),
            p.y + 0.43 * p.r,
            p.z + p.r * (1.75 * Math.cos(p.a) - 0.28 * Math.sin(p.a)),
          ],
          [p.x, p.y + 0.36 * p.r, p.z],
          66,
        );
        snap("homes", [p.x + 4, p.y + 4, p.z + 2], [p.x, p.y, p.z], 56);
        snap("skyline", [14, 7, 18], [5, 3.5, 4], 56);
        snap("district", [-2, 9, 1], [0, 0.7, 0], 68);
      }
      if (n === 6) {
        const a = traffic.agents.find(
          (v) =>
            v.walk &&
            v.v > 0.04 &&
            v.p.x ** 2 + v.p.z ** 2 < 400 &&
            !v.turn &&
            v.p.y - groundAt(v.p.x, v.p.z) < 0.11 &&
            street(v.p.x, v.p.z) < v.p.y + 0.08 &&
            wAt(v.p.x, v.p.z) > 1.6,
        );
        const { x, y, z, s, c } = a.p;
        snap(
          "pedestrian",
          [x + 0.236 * s + 0.047 * c, y + 0.112, z + 0.236 * c - 0.047 * s],
          [x, y + 0.083, z],
          46,
        );
        snap("water", [27, 0.68, 58], [8, 1.7, 55], 58);
      }
      // Phase views
      return {
        load,
        ticks,
        contacts,
        adapter,
        perf,
        fps,
        p95,
        ratio: renderer.getPixelRatio(),
        audit,
        pics,
        preview: sheet.toDataURL("image/jpeg", 0.87),
        j,
      };
    }, n);
    const { pics, preview, j, ...metrics } = data;
    for (const [tag, url] of Object.entries({ ...pics, preview }))
      await writeFile(dir + "/" + tag + ".jpg", Buffer.from(url.split(",")[1], "base64"));
    if (n === 6) {
      await page.click("#drive");
      await page.waitForTimeout(1100);
      await benchmark("drive");
      await page.keyboard.down("w");
      await page.waitForTimeout(560);
      await page.keyboard.down("a");
      await page.waitForTimeout(115);
      await page.keyboard.up("a");
      await page.keyboard.up("w");
      await page.keyboard.down("s");
      await page.waitForTimeout(230);
      await page.keyboard.up("s");
      await page.screenshot({ path: dir + "/drive.jpg" });
      metrics.driven = await page.evaluate(async () => (await import("/src/drive.js")).player.travel);
      await page.click("#top");
      await page.waitForTimeout(2200);
      await benchmark("top");
      await page.screenshot({ path: dir + "/top.jpg" });
      await page.click("#angle");
      await page.waitForTimeout(1900);
      await page.click("#human");
      await page.waitForTimeout(1700);
      await page.click("#night");
      await page.waitForTimeout(1700);
      await benchmark("night");
      await page.screenshot({ path: dir + "/night.jpg" });
      Object.assign(metrics, { trafficTest, views });
    }
    await writeFile(dir + "/metrics.json", JSON.stringify({ ...metrics, errors }, null, 2));
    const a = data.audit;
    console.log({
      adapter: data.adapter,
      perf: data.perf,
      fps: data.fps,
      p95: data.p95,
      ratio: data.ratio,
      buildings: a.buildings,
      errors: errors.length,
      issues: a.problems.slice(0, 2),
      rail: a.rail.issues.length,
      sample: a.rail.issues.slice(0, 2),
      gaps: a.rows.reduce((s, r) => s + r.gaps, 0),
    });
    if (
      n === 6 &&
      (!metrics.driven ||
        trafficTest.seconds < 30 ||
        trafficTest.collisions ||
        trafficTest.redViolations ||
        !trafficTest.turns ||
        trafficTest.stationary ||
        trafficTest.maxStep > 0.066 ||
        Object.values(views).some((v) => v.fps < 60))
    )
      throw Error("Final checks failed");
    if (
      (n >= 5 &&
        (a.towerProfiles !== a.towers || a.archetypes.length !== 25 || a.rows.some((r) => r.gaps))) ||
      (n === 2 && (a.islands !== 6 || a.beachIslands !== 3 || a.wetEnds.length)) ||
      !data.ticks ||
      data.contacts ||
      errors.length ||
      data.fps < 60 ||
      a.problems.length ||
      a.rail.issues.length
    )
      throw Error("Phase check failed");
  } finally {
    await browser.close();
  }
}
