// Structured clone sends just five fields for each spawn. Predeclare the
// worker's frequently updated properties in a single layout before add().
// This avoids converting thousands of long-lived agents to dictionary storage.
export function trafficState({r,d,side,speed,seed}){
  return {r,d,side,speed,seed,walk:false,bus:false,i:0,l:0,w:0,v:0,wait:0,
    turn:null,reverse:0,reroute:false,stopped:false,braking:false,cell:0,next:0,
    travel:0,idle:0,progress:0,index:0,p:null,last:null,candidate:null,turnProbe:null}
}
