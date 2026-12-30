import { part } from "../materials.js";
import { groundAt } from "../terrain.js";

// Small street furniture occupies the gaps between the building setbacks and kerbs.
export function streetscape(roads, clear) {
  for (const r of roads) {
    if (r.type !== "street" && r.type !== "col") continue;
    for (let i = 3; i < r.n - 1; i += 13) {
      const dx = r.x[i + 1] - r.x[i],
        dz = r.z[i + 1] - r.z[i],
        a = Math.atan2(dx, dz);
      const side = i % 2 ? 1 : -1,
        off = side * (r.w / 2 + 0.25);
      const x = r.x[i] + Math.cos(a) * off,
        z = r.z[i] - Math.sin(a) * off;
      if (!clear(x, z, 0.135)) continue;
      const y = groundAt(x, z),
        tint = [0x984936, 0xc7b583, 0xc5d2d3, 0x234456][i % 4];
      const item=(material,col,u,v,t,w,h,d,roll=0)=>
        part("box",material,col,x+side*u*Math.cos(a)+t*Math.sin(a),y+v,z-side*u*Math.sin(a)+t*Math.cos(a),w,h,d,a,side*roll)
      part("contact","shade",0x151610,x,y+.002,z,.157,.01,.253,a)
      if(i%5===1){
        item("stone",0x907459,0,.023,0,.093,.058,.197)
        item("plain",0x322f20,0,.053,0,.081,.005,.181)
        for(let j=-1;j<=1;j++){
          const h=.083+.023*Math.sin(j+z)
          part("shrub","planting",j===0?0x708041:0x55692e,x+.061*j*Math.sin(a),y+.055+h/2,z+.061*j*Math.cos(a),.125,h,.121,a+j)
        }
      }else if (i % 3) {
        // Timber slats and a pair of cast standards face the road.
        for(const k of [-1,1]){
          item("steel",0x28373b,.006,.021,k*.061,.031,.058,.009)
          item("steel",0x28373b,.024,.047,k*.061,.007,.063,.008,-.156)
          item("steel",0x28373b,.001,.052,k*.061,.047,.005,.007)
        }
        for(let j=0;j<3;j++)item("wood",tint,.017*j-.017,.039,0,.015,.006,.16)
        for(let j=0;j<2;j++)item("wood",tint,.021+j*.002,.058+j*.014,0,.005,.012,.16,-.156)
      } else {
        part("box", "steel", 0x2f424c, x, y + 0.135, z, 0.042, 0.31, 0.2, a);
        part("box", "trim", 0x3f757f, x, y + 0.181, z, 0.046, 0.14, 0.175, a);
        item("steel",0x263338,0,.291,0,.073,.009,.216)
        for(const k of [-1,1])item("steel",0x5e6566,0,.143,k*.098,.052,.293,.009)
        for(let j=0;j<4;j++)item("plain",0xd5ceb9,-.024,.216-j*.017,-.016,.002,.004,.091-j*.009)
      }
    }
  }
}
