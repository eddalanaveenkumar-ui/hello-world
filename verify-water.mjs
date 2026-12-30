import { browserOptions } from "./browser-options.mjs";
import { chromium } from "playwright-core";
import { mkdir, writeFile } from "node:fs/promises";
const dir = process.argv[2] || "water-results";
const frames = Number(process.env.FRAMES || 120);
const errors = [], reports = [];
await mkdir(dir,{recursive:true});
const browser = await chromium.launch({
  ...browserOptions(),
  args:process.env.SOFTWARE ? ["--enable-unsafe-swiftshader"] : []
});
try {
  const page = await browser.newPage({ viewport:{width:960,height:540} });
  page.on("pageerror", e=> errors.push(e.message));
  page.on("console", m=> {
    if(m.type()==="error") errors.push(m.text());
    if(["warning","error"].includes(m.type())) console.log(m.text());
  });
  // Keep the application loop intact and expose OrbitControls only in this test.
  await page.route("**/src/cameras.js",async route=>{
    const response = await route.fetch();
    await route.fulfill({response,body:await response.text()+`
      window.place=(x,z,h,d)=>{
        controls.target.set(x,0,z);
        camera.position.set(x+d,h,z+d*.35);
        camera.near=h<8?.012:Math.min(1,h*.005);
        camera.updateProjectionMatrix();
        controls.update();
      };`});
  });
  await page.goto("http://127.0.0.1:8027/?local",{timeout:600000});
  await page.waitForSelector("#ready",{state:"attached",timeout:600000});
  const adapter=await page.evaluate(async()=>{
    const gl=(await import("/src/terrain.js")).renderer.getContext();
    const ext=gl.getExtension("WEBGL_debug_renderer_info");
    return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  });
  console.log(adapter);
  for(const [name,...args] of [
    ["beach",175,-68,2,5],["shore",174.5,-68,.45,2.5],["port",56,48,3,9],
    ["quay",49,48,13,18],["river",-95,-36,2,6],["valley",-95,-36,7,10],
    ["ocean",213,-55,1,4],["top"],["angle"]
  ]){
    const report=await page.evaluate(async({name,args,frames})=>{
      const {renderer,uniforms}=await import("/src/terrain.js");
      const {traffic}=await import("/src/roads.js");
      const cams=await import("/src/cameras.js");
      const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>resolve(performance.now())));
      let then=await frame();
      if(args.length) window.place(...args);
      else document.getElementById(name).click();
      const samples=[];
      do {
        const now=await frame();
        samples.push(now-then);
        then=now;
      }while(samples.length<frames || cams.flight);
      const sorted=samples.slice().sort((a,b)=>a-b);
      return {name,samples,fps:1000*samples.length/samples.reduce((a,b)=>a+b),
        worst:sorted.at(-1),p95:sorted[Math.ceil(samples.length*.95)-1],
        glError:renderer.getContext().getError(), overlaps:traffic.collisions(),
        resolution:[renderer.domElement.width,renderer.domElement.height],
        refraction:uniforms.hasBed?.value ? [uniforms.uDepth.value.image.width,uniforms.uDepth.value.image.height] : null,
        triangles:renderer.info.render.triangles};
    },{name,args,frames});
    reports.push(report);
    console.log(report);
    await writeFile(dir+"/report.json",JSON.stringify({adapter,errors,reports},null,2));
    await page.screenshot({path:dir+"/"+name+".jpg",timeout:240000});
  }
  if(errors.length || reports.some(r=>r.glError || r.overlaps || r.fps<60 || r.worst>16.6)) process.exitCode=1;
} finally { await browser.close(); }
