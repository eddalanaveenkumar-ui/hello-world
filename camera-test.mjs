import { chromium } from "playwright-core";
import { browserOptions } from "./browser-options.mjs";
import { writeFile } from "node:fs/promises";

const browser = await chromium.launch({
  ...browserOptions(),
  args: process.env.SOFTWARE ? ["--enable-unsafe-swiftshader"] : [],
});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => {
    if (m.type() === "error") errors.push(m.text());
    if (m.type() === "warning") console.log(m.text());
  });
  await page.goto("http://127.0.0.1:8027/?local", { timeout: 600000 });
  await page.waitForSelector("#ready", { state: "attached", timeout: 600000 });
  const report = await page.evaluate(async () => {
    const { renderer } = await import("/src/terrain.js");
    const cams = await import("/src/cameras.js");
    const gl = renderer.getContext();
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const adapter = gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
    const frames = {};
    const next = () => new Promise(resolve => requestAnimationFrame(()=>resolve(performance.now())));
    for (const button of ["top","angle"]) {
      let now = await next();
      document.getElementById(button).click();
      if (!cams.flight) throw new Error("Missing camera transition " + button);
      const ms = [];
      do {
        const end = await next();
        ms.push(end-now);
        now = end;
      } while (cams.flight);
      frames[button] = {ms, fps:1000*ms.length/ms.reduce((a,b)=>a+b), maxMs:Math.max(...ms), glError:gl.getError()};
    }
    return {adapter, frames};
  });
  console.log(JSON.stringify({...report,errors},null,2));
  await writeFile(process.argv[2]||"camera.json",JSON.stringify({...report,errors},null,2));
  if (errors.length || Object.values(report.frames).some(f=>f.fps<60 || f.maxMs>16.6 || f.glError)) process.exitCode=1;
} finally {
  await browser.close();
}
