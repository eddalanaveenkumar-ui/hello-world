// Collision feedback is committed on the same swept movement step.
// Suppress repeated forward impulses briefly, never an opposite/recovery input.
export const collisionState=()=>({remaining:0,direction:0,strength:0,events:0});
export function tickImpact(state,dt){
  state.remaining=Math.max(0,state.remaining-dt);
  state.strength*=Math.exp(-12*dt);
  if(state.strength<.0001)state.strength=0;
}
export function throttleAfterImpact(state,throttle,steer){
  return state.remaining>0&&throttle===state.direction&&steer===0?0:throttle;
}
export function registerImpact(state,velocity,direction){
  state.remaining=.14;
  state.direction=Math.sign(direction);
  const speed=Math.abs(velocity);
  if(speed>.045){
    state.events++;
    state.strength=Math.max(state.strength,Math.min(.035,speed*.018));
  }
}
