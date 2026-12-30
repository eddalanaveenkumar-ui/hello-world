import {part} from '../materials.js'
import {solids} from '../locomotion.js'

// Footprint stays inside the existing .31 x .264 landing. The end plates
// support both back rails and the slatted seat.
export function bench(x,y,z,t){
  part('box','walk',0xbcb4a0,x,y-.013,z,.31,.035,.264)
  part('contact','shade',0x463325,x,y+.0055,z,.264,.01,.129)
  const iron=0x273438
  const wood=t<.15?0xa66f43:0x775140
  for(let j=-1;j<2;j++)
    part('box','wood',wood,x,y+.044,z+j*.019,.213,.006,.017)
  for(const k of [-1,1]){
    part('box','steel',iron,x+k*.083,y+.024,z,.011,.035,.052)
    part('box','steel',iron,x+k*.083,y+.064,z+.026,.008,.053,.006)
    part('box','wood',wood,x,y+.075+k*.011,z+.024,.21,.018,.006)
    part('box','steel',iron,x+k*.084,y+.061,z-.002,.006,.005,.054)
    part('box','steel',iron,x+k*.084,y+.053,z-.026,.006,.015,.006)
  }
  solids.insert(x,y+.049,z,.211,.086,.058)
}

// A low, irregular border with clustered flowering heads replaces the
// four oversized spheres. Uses the same short-range batch as street planters.
export function border(x,y,z,t){
  part('bed','plain',0x594637,x,y+.003,z,.327,.027,.311)
  part('contact','shade',0x251b13,x,y+.001,z,.376,.01,.362)
  for(let i=0;i<8;i++){
    const a=i*2.39996+t*6,r=Math.sqrt(i)*.043
    const X=x+r*Math.cos(a),Z=z+r*Math.sin(a),h=.088+.05*Math.sin(5*a)**2
    part('shrub','planting',i%2?0x7a873a:0x445c35,X,y+.012+h*.5,Z,.123,h,.122,a)
    if(i%2)part('shrub','planting',t>.82?0xe8b652:0xcb6754,X,y+h*.91,Z,.042,.028,.037,a)
  }
}
