import * as T from "three";

export const REFRACTION = 4;
const clock = { value: 0 };
export const SIMPLEX=`
vec3 perm(vec3 x){return mod((x*34.0+1.0)*x,289.0);}
float snoise(vec2 v){
  const vec4 C=vec4(.211324865,.366025404,-.577350269,.024390244);
  vec2 i=floor(v+dot(v,C.yy)),x0=v-i+dot(i,C.xx);
  vec2 i1=x0.x>x0.y?vec2(1,0):vec2(0,1);
  vec4 x12=x0.xyxy+C.xxzz;x12.xy-=i1;i=mod(i,289.0);
  vec3 p=perm(perm(i.y+vec3(0,i1.y,1))+i.x+vec3(0,i1.x,1));
  vec3 m=max(.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),dot(x12.zw,x12.zw)),0.0);m*=m;m*=m;
  vec3 x=2.0*fract(p*C.www)-1.0,h=abs(x)-.5,a0=x-floor(x+.5);
  m*=1.79284291-.85373472*(a0*a0+h*h);
  vec3 g;g.x=a0.x*x0.x+h.x*x0.y;g.yz=a0.yz*x12.xz+h.yz*x12.yw;
  return 130.0*dot(m,g);
}
float caustic(vec2 p,float t){ // bright filaments where two drifting noise fields cross
  float a=snoise(p*.7+vec2(t*.35,-t*.2)),b=snoise(p*.9+vec2(-t*.25,t*.3));
  return pow(1.0-min(abs(a-b),1.0),6.0);
}
`;

// Terrain and hulls share the same waterline in world coordinates.
export function wetSurface(material) {
  const prepare = material.onBeforeCompile;
  material.customProgramCacheKey = () => "wet:" + prepare.toString();
  material.onBeforeCompile = (shader, renderer) => {
    prepare.call(material, shader, renderer);
    shader.uniforms.tideTime = clock;
    shader.vertexShader = "varying vec3 bed;\n" + shader.vertexShader.replace(
      "#include <project_vertex>", `#include <project_vertex>
      vec4 localBed=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        localBed=instanceMatrix*localBed;
      #endif
      bed=(modelMatrix*localBed).xyz;`);
    shader.fragmentShader = "uniform float tideTime; varying vec3 bed;\n" + SIMPLEX +
      shader.fragmentShader.replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        float wet=1.-smoothstep(.015,.13,bed.y+.011*sin(tideTime*2.+bed.x*4.));
        diffuseColor.rgb*=1.-wet*.36;
        roughnessFactor=mix(roughnessFactor,.20,wet);`)
      .replace("#include <opaque_fragment>", `
        if(bed.y<0. && bed.y>-1.5 && distance(cameraPosition,bed)<35.)
          outgoingLight+=diffuseColor.rgb*caustic(bed.xz*10.,tideTime)*smoothstep(0.,.035,-bed.y)*exp(bed.y*2.)*3.;
        #include <opaque_fragment>`);
  };
  return material;
}

const buffer = new T.WebGLRenderTarget(1,1,{
  type:T.HalfFloatType, depthTexture:new T.DepthTexture(1,1)
});
const previous = new T.Matrix4(), projection = new T.Matrix4();
const bedCamera = new T.PerspectiveCamera();
let last = -Infinity;
export function refract(renderer,scene,camera,U,shore) {
  clock.value=U.time.value;
  renderer.getDrawingBufferSize(U.uRes.value);
  U.uNear.value=camera.near;
  U.uFar.value=Math.min(55, camera.far);
  U.waterMix.value=0;
  U.hasBed.value=0;
  if(camera.position.y>40 || shore>32) return;
  const {x,y}=U.uRes.value;
  const width=Math.max(1,x>>1), height=Math.max(1,y>>1);
  // Reuse the static bed while the camera is still. Always refresh on movement.
  if(buffer.width!==width || buffer.height!==height ||
     !previous.equals(camera.matrixWorldInverse) || !projection.equals(camera.projectionMatrix) || clock.value-last>.08) {
    buffer.setSize(width,height);
    const target=renderer.getRenderTarget();
    // Retain the view cone but stop the bed draw before distant skyline tiles.
    bedCamera.copy(camera, false);
    bedCamera.far=U.uFar.value;
    bedCamera.updateProjectionMatrix();
    bedCamera.layers.set(REFRACTION);
    const shadows=renderer.shadowMap.needsUpdate;
    try {
      renderer.shadowMap.needsUpdate=false;
      renderer.setRenderTarget(buffer);
      renderer.render(scene,bedCamera);
      projection.copy(camera.projectionMatrix);
      previous.copy(camera.matrixWorldInverse);
      last=clock.value;
    } finally {
      renderer.setRenderTarget(target);
      renderer.shadowMap.needsUpdate=shadows;
    }
  }
  U.hasBed.value=1;
}

// RGBA encodes bathymetry, exposure, and signed river velocity.
export function waterMaterial(U,data,width,height,mw,mh) {
  const field=new T.DataTexture(data,width,height);
  field.magFilter=field.minFilter=T.LinearFilter;
  field.needsUpdate=true;
  const waves=[38,23,14,9,5.5,3.2].map((length,i)=>{
    const angle=.6+[0,.35,-.5,.9,-1.1,1.7][i];
    return new T.Vector4(Math.cos(angle),Math.sin(angle),[.17,.15,.13,.11,.09,.07][i],length);
  });
  const ripples=new T.DataTexture(null,160,160)
  ripples.magFilter=ripples.minFilter=T.LinearFilter
  Object.assign(U,{
    uData:{value:ripples},uOrigin:{value:new T.Vector2()},uLive:{value:0},
    field:{value:field},uW:{value:waves},uT:clock,uRes:{value:new T.Vector2()},
    uScene:{value:buffer.texture},uDepth:{value:buffer.depthTexture},
    hasBed:{value:0},uNear:{value:1},uFar:{value:3000},
    uAbs:{value:new T.Vector3(.32,.07,.045).multiplyScalar(1.6)}
  });
  const common=`
    uniform sampler2D field,uData;
    uniform vec2 uOrigin;
    uniform float uLive;
    vec3 ripple(vec2 p){
      vec2 uv=(p-uOrigin)*.1;
      float edge=max(abs(uv.x-.5),abs(uv.y-.5));
      if(uLive<.5||edge>=.5)return vec3(0.);
      vec3 d=texture2D(uData,uv).rgb;
      return vec3((d.r*255.-128.)/1600.,d.gb)*(1.-smoothstep(.41,.5,edge));
    }
    uniform float uT;
    varying vec3 vW,vWN;
    varying float vJ;
    vec4 zone(vec2 p){
      vec2 uv=p/vec2(${mw}.0,${mh}.0)+.5;
      if(any(lessThan(uv,vec2(0)))||any(greaterThan(uv,vec2(1)))) return vec4(1,1,.502,.502);
      return texture2D(field,(uv*vec2(${width-1}.0,${height-1}.0)+.5)/vec2(${width}.0,${height}.0));
    }`;
  return new T.ShaderMaterial({uniforms:U,
    vertexShader:common+`
      uniform vec4 uW[6];
      void main(){
        vec2 u=position.xz;
        vec2 q=cameraPosition.xz+u*(5.+abs(u)*18.+pow(abs(u),vec2(6.))*1600.);
        vec4 s=zone(q);
        float sh=s.g*smoothstep(.125,.26,s.r)*(1.-smoothstep(18.,60.,distance(cameraPosition,vec3(q.x,0.,q.y))));
        q*=10.;
  vec3 o=vec3(0.0),Tn=vec3(1,0,0),B=vec3(0,0,1);
  for(int i=0;i<6;i++){
    vec4 w=uW[i];float k=6.2831853/w.w,f=k*dot(w.xy,q)-sqrt(9.81*k)*uT,a=w.z/k*sh,sn=w.z*sh*sin(f),cs=w.z*sh*cos(f);
    o+=vec3(w.x*a*cos(f),a*sin(f),w.y*a*cos(f));
    Tn+=vec3(-w.x*w.x*sn,w.x*cs,-w.x*w.y*sn);
    B+=vec3(-w.x*w.y*sn,w.y*cs,-w.y*w.y*sn);
  }
        vW=vec3(q.x+o.x,o.y,q.y+o.z)*.1;
        vW.y+=ripple(vW.xz).x;
        vWN=cross(B,Tn);
        vJ=Tn.x*B.z-Tn.z*B.x;
        gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);
      }`,
    fragmentShader:common+SIMPLEX+`
      #include <packing>
      uniform sampler2D uScene,uDepth,waterImage;
      uniform mat4 waterVP;
      uniform vec2 uRes;
      uniform vec3 uAbs,haze,uSun;uniform float froth,turbidity,breeze;
      uniform float uNear,uFar,hasBed,waterMix,dark,fog;
      float layers(vec2 p){
        vec2 w=vec2(.825,.565)*breeze;
        return .09*snoise((p-w*uT*1.1)*.7)+.035*snoise((p-vec2(-w.y,w.x)*uT*.8)*1.9);
      }
      float viewZ(vec2 uv){return perspectiveDepthToViewZ(texture2D(uDepth,uv).x,uNear,uFar);}
      void main(){
        vec4 s=zone(vW.xz);
        // Reject inland fragments even when a distant depth buffer loses precision.
        if(s.r<.1125) discard;
        float depth=max(0.,s.r*4.-.5+vW.y),dist=distance(vW,cameraPosition);
        vec2 flow=(s.ba*255.-128.)/127.;
        vec2 p=vW.xz*10.-flow*uT*1.6;
        vec2 g=vec2(0.);
        if(dist<30.){
          float h=layers(p);
          g=vec2(layers(p+vec2(.12,0))-h,layers(p+vec2(0,.12))-h)/.12
            *(.23+.32*s.g)*(1.-smoothstep(6.,30.,dist))/(1.+dist*.2);
        }
        vec3 wake=ripple(vW.xz);
        if(uLive>.5 && dist<7.){
          vec2 d=vec2(.0625,0.);
          g+=16.*(vec2(ripple(vW.xz+d.xy).x,ripple(vW.xz+d.yx).x)-wake.xx);
        }
        vec3 N=normalize(normalize(vWN)-vec3(g.x,0.,g.y)),Vd=normalize(cameraPosition-vW);
        vec2 uv=gl_FragCoord.xy/uRes,ruv=clamp(uv+N.xz*.035,0.,1.);
        float th=100.;
        vec3 bedColor=vec3(0.);
        if(hasBed>.5 && dist<50.){
          float wz=(viewMatrix*vec4(vW,1.)).z;
          th=wz-viewZ(ruv);
          if(th<0.){ruv=uv;th=wz-viewZ(uv);}
          th=clamp(th*10.,0.,100.);
          bedColor=texture2D(uScene,ruv).rgb;
          th=mix(th,100.,smoothstep(38.,50.,dist));
        }
        float river=min(length(flow),1.);
        vec3 Tr=exp(-turbidity*mix(uAbs,vec3(.5,.2,.25)*3.1,river)*th*(1.+max(Vd.y,.05)));
        vec3 deep=mix(vec3(.002,.035,.075),vec3(.022,.055,.03),river);
        vec3 scatter=mix(deep,vec3(.008,.2,.19),exp(-min(depth*10.,th)*.5));
        vec3 col=bedColor*Tr+scatter*(1.-Tr)*(1.-dark*.94);
        float F=.02+.98*pow(1.-clamp(dot(N,Vd),0.,1.),5.);
        vec3 R=reflect(-Vd,N);R.y=abs(R.y);
        vec3 sun=normalize(uSun);
        vec3 sky=mix(haze,vec3(.085,.31,.64)*(1.-dark*.97),sqrt(R.y));
        if(waterMix>.5){
          vec4 v=waterVP*vec4(vW,1.);
          vec2 st=v.xy/v.w*.5+.5+N.xz*.025;
          float edge=max(abs(st.x-.5),abs(st.y-.5));
          sky=mix(sky,texture2D(waterImage,st).rgb,1.-smoothstep(.43,.5,edge));
        }
        col=mix(col,sky,F)+vec3(8.,6.5,4.5)*pow(max(dot(R,sun),0.),500.)*(1.-dark);
        float foam=wake.y+.25*wake.z+1.-smoothstep(.5,.85,vJ)+.8*(1.-smoothstep(0.,.08,depth));
        foam*=froth;
        if(foam>.001 && dist<45.){
          float tx=.5+.35*snoise(p*2.2+uT*.25)+.25*snoise(p*6.);
          col=mix(col,vec3(.72,.8,.83)*(1.-dark*.9),smoothstep(1.-foam,1.4-foam,tx)*min(foam*2.,1.));
        }
        gl_FragColor=vec4(mix(col,haze,1.-exp(-fog*fog*dist*dist)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}
