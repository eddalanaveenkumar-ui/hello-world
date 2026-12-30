import * as T from 'three'

// A shared albedo/emission card at the back of each display bay. Physical
// frames, counters and pendant lights sit between this and the glazing.
export function displays(){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=256
  const ctx=canvas.getContext('2d')
  function rect(c,x,y,w,h){
    ctx.fillStyle=c;ctx.fillRect(x,y,w,h)
  }
  const wash=ctx.createLinearGradient(0,0,0,256)
  wash.addColorStop(0,'#281e1c');wash.addColorStop(.36,'#986d47');wash.addColorStop(1,'#312720')
  rect(wash,0,0,1024,256)
  for(const x of [0,693]){
    for(let j=0;j<3;j++){
      const y=66+j*56
      for(let i=0;i<19;i++){
        const k=x+i*17+5,h=13+Math.abs(Math.sin(68*k+j*18))*22
        rect(['#58311a','#695947','#ddd3b1','#92553b','#384744'][(i*7+j+x)%5],k,y-h,13,h)
        rect('#eed299',k+1,y-h*.8,11,6)
        rect('#2a221da6',k+10,y-h,3,h)
      }
      rect('#372422',x,y,331,8)
      rect('#ffda8c',x,y+8,331,2)
    }
  }
  rect('#201b19',350,0,324,256)
  rect('#5d5146',375,48,274,163)
  for(let j=0;j<6;j++)rect('#e1bb83',389+j*43,57,21,9)
  for(let x=0;x<1024;x+=26)rect('#674431',x,190,22,66)
  rect('#d7b990',0,184,1024,7)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
  return new T.MeshLambertMaterial({map,emissiveMap:map,emissive:0x9e8b74})
}
export function displayBay(b,u,H,z,w,variant){
  const metal=variant>.46?0xa1845e:0x687370
  b(0xffebd0,u,.017,z+.021,w*.906,H-.039,.005,'display')
  b(0x809da3,u,.014,z+.069,w*.91,H-.036,.003,'storeGlass')
  b(0x282626,u,.011,z+.073,.008,H-.017,.013,'steel')
  b(0x403829,u,H*.764,z+.073,w*.914,.011,.012,'steel')
  b(0xa39a83,u,.002,z+.075,w*.33,.011,.108,'stone')
  for(const k of [-1,1]){
    const x=u+w*k*.294
    b(0x463b31,x,.007,z+.048,w*.268,.052,.032,'wood')
    b(metal,x,.06,z+.049,w*.27,.008,.039,'steel')
    b(0x32211a,x,H*.743,z+.049,.005,.23*H,.005,'plain')
    b(0xf9d190,x,H*.718,z+.05,.039,.015,.022,'led')
    b(0x363130,x,H*.736,z+.05,.049,.019,.033,'steel')
    b(metal,u+k*.027,.059,z+.085,.006,.082,.012,'steel')
    for(let i=0;i<3;i++)
      b(metal,u+k*w*(.421+i*.019),0,z+.073,.011,H+.023,.023,'steel')
    b(metal,x,.177*H,z+.073,w*.283,.007,.013,'steel')
  }
}
