// Visual comparison capture.
//
// Loads the local build through the dev server (node serve.mjs) and saves a
// fixed set of views to checks/<n>/. Same technique as verify.mjs: posed views
// render through renderCity() and read the WebGL drawing buffer, live views read
// the buffer after the running animation loop has drawn a frame.
//
//   node serve.mjs            (in another terminal)
//   node capture.mjs 8        (writes checks/8/*.jpg)
//
// Set CHROME to a Chromium executable when it is not on PATH.
import { chromium } from "playwright-core";
import { browserOptions } from "./browser-options.mjs";
import { mkdir, writeFile } from "node:fs/promises";

const out = "checks/" + (Number(process.argv[2]) || 7);
// CAPTURE_VIEWS=street,night restricts the run for quick look iteration.
const only = process.env.CAPTURE_VIEWS ? new Set(process.env.CAPTURE_VIEWS.split(",")) : null;
const want = (name) => !only || only.has(name);
const url = process.env.CAPTURE_URL || "http://127.0.0.1:8027/?local";
await mkdir(out, { recursive: true });

const browser = await chromium.launch({
  ...browserOptions(),
  args: ["--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader"],
});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 680 } });
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error("pageerror", e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error") {
      errors.push(m.text());
      console.error("console", m.text().slice(0, 400));
    }
  });
  const started = Date.now();
  await page.goto(url);
  await page.waitForSelector("#ready", { state: "attached", timeout: 600000 });
  console.log("ready", ((Date.now() - started) / 1000).toFixed(1) + "s");

  async function save(name, dataUrl) {
    await writeFile(out + "/" + name + ".jpg", Buffer.from(dataUrl.split(",")[1], "base64"));
    console.log("saved", name, ((Date.now() - started) / 1000).toFixed(1) + "s");
  }
  // Read the live back buffer after the running loop draws the next frame.
  async function live(name) {
    const url = await page.evaluate(async () => {
      const { renderer } = await import("/src/terrain.js");
      const { camera } = await import("/src/cameras.js");
      const { renderCity } = await import("/src/engine.js");
      const frame = () => new Promise((r) => requestAnimationFrame(r));
      await frame();
      await frame();
      renderCity(camera);
      return renderer.domElement.toDataURL("image/jpeg", 0.93);
    });
    await save(name, url);
  }
  // Posed camera views, mirroring the checks used by verify.mjs.
  async function posed(name, tag, fov = 48) {
    const url = await page.evaluate(
      async ([tag, fov]) => {
        const { renderer, street, wAt, groundAt } = await import("/src/terrain.js");
        const { camera } = await import("/src/cameras.js");
        const { motion, traffic } = await import("/src/roads.js");
        const { treeDetail } = await import("/src/world/trees.js");
        const { detailLevel } = await import("/src/materials.js");
        const { lighting } = await import("/src/lighting.js");
        const { renderCity } = await import("/src/engine.js");
        const c = camera.clone();
        const car = () =>
          traffic.agents.find(
            (v) =>
              !v.walk && !v.bus && !v.turn && v.v > 0.05 &&
              Math.abs(v.p.y - groundAt(v.p.x, v.p.z)) < 0.08 && wAt(v.p.x, v.p.z) > 2,
          );
        const person = () =>
          traffic.agents.find(
            (v) =>
              v.walk && v.v > 0.04 && !v.turn &&
              v.p.x ** 2 + v.p.z ** 2 < 400 &&
              v.p.y - groundAt(v.p.x, v.p.z) < 0.11 &&
              street(v.p.x, v.p.z) < v.p.y + 0.08 &&
              wAt(v.p.x, v.p.z) > 1.6,
          );
        const a = car(), pe = person();
        // Thunks: the agent-relative views must not be evaluated for a tag that
        // does not need them (a subset run can start before a car has spawned).
        const view = {
          aerial: () => [[120, 335, 42], [0, 0, 0], 40],
          top: () => [[0, 432, 0.01], [0, 0, 0], 47],
          skyline: () => [[14, 7, 18], [5, 3.5, 4], 56],
          block: () => [[9, 2.2, 12], [2, 0.6, 3], 55],
          water: () => [[27, 0.68, 58], [8, 1.7, 55], 58],
          shore: () => [[177, 0.45, -67], [174.5, 0, -68], 55],
          homes: () => [[42, 3.4, 26], [37, 1, 22], 56],
          vehicle: () => [[a.p.x + 0.43 * a.p.s + 0.31 * a.p.c, a.p.y + 0.15, a.p.z + 0.43 * a.p.c - 0.31 * a.p.s], [a.p.x, a.p.y + 0.07, a.p.z], 53],
          vehicleSide: () => [[a.p.x + 0.05 * a.p.s + 0.46 * a.p.c, a.p.y + 0.115, a.p.z + 0.05 * a.p.c - 0.46 * a.p.s], [a.p.x, a.p.y + 0.085, a.p.z], 50],
          pedestrian: () => [[pe.p.x + 0.236 * pe.p.s + 0.047 * pe.p.c, pe.p.y + 0.112, pe.p.z + 0.236 * pe.p.c - 0.047 * pe.p.s], [pe.p.x, pe.p.y + 0.083, pe.p.z], 46],
          pedestrianFront: () => [[pe.p.x + 0.17 * pe.p.s * pe.p.c + 0.12 * pe.p.c, pe.p.y + 0.12, pe.p.z + 0.17 * pe.p.c - 0.12 * pe.p.s], [pe.p.x, pe.p.y + 0.1, pe.p.z], 42],
        }[tag]();
        c.position.set(...view[0]);
        c.lookAt(...view[1]);
        c.near = 0.012;
        c.fov = view[2] || fov;
        c.updateProjectionMatrix();
        motion(c, traffic.time, 0);
        treeDetail(c);
        detailLevel(c);
        lighting(c, 0);
        renderCity(c);
        return renderer.domElement.toDataURL("image/jpeg", 0.93);
      },
      [tag, fov],
    );
    await save(name, url);
  }

  // Live gameplay views.
  // Click through the DOM: this page repaints every frame, and pointer
  // actionability waits on a software rasteriser can stall for minutes.
  const press = (id) => page.evaluate((id) => document.getElementById(id).click(), id);
  if (want("street")) await live("street");
  if (want("drive")) {
    await press("drive");
    await page.waitForTimeout(1200);
    await page.keyboard.down("w");
    await page.waitForTimeout(900);
    await page.keyboard.up("w");
    await live("drive");
    await press("drive");
    await page.waitForTimeout(600);
  }
  if (want("drone")) {
    await press("drone");
    await page.waitForTimeout(2200);
    await live("drone");
    await press("human");
    await page.waitForTimeout(900);
  }
  if (want("night")) {
    await press("night");
    await page.waitForTimeout(1600);
    await live("night");
    await press("night");
    await page.waitForTimeout(1600);
  }

  for (const tag of [
    "aerial",
    "top",
    "skyline",
    "block",
    "water",
    "shore",
    "homes",
    "vehicle",
    "vehicleSide",
    "pedestrian",
    "pedestrianFront",
  ])
    if (want(tag)) await posed(tag, tag);

  // HUD and minimap only need a DOM capture.
  await page.screenshot({ path: out + "/minimap.jpg", timeout: 180000, clip: { x: 0, y: 470, width: 300, height: 210 } });
  console.log("errors", errors.length);
  if (errors.length) process.exitCode = 1;
} finally {
  await browser.close();
}
