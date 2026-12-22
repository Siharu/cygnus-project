// Localized leaks in the abandoned compound's cutaway rooms. The roof itself
// is cut away for the camera; only damaged joints let individual drops fall
// from its true height and disturb a tiny wet patch on the floor. No global
// rainfall plane indoors. Fixed-size pools; no per-frame geometry allocation.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const FLIGHT=.65, FLOOR=.045;

export function roofDripPose(phase,flow,height=4.05,out={}){
  const p=((phase%1)+1)%1,gain=clamp(flow);
  out.drop=0;out.ripple=0;out.radius=0;out.y=height;out.head=height;
  if(gain<=.045)return out;
  if(p<FLIGHT){
    const u=p/FLIGHT;
    // A drop accelerates downward from the seam and stretches as it falls.
    out.y=FLOOR+(height-FLOOR)*(1-u*u);
    out.head=Math.min(height,out.y+.075+.37*u);
    out.drop=(.30+gain*.56)*clamp(u*9);
  }else{
    const u=(p-FLIGHT)/(1-FLIGHT);
    out.radius=.075+.42*u;
    out.ripple=(1-u)*(1-u)*gain*.77;
  }
  return out;
}

let patchTexture;
function wetTexture(T){
  if(patchTexture)return patchTexture;
  const S=48,a=new Uint8Array(S*S*4);
  for(let z=0;z<S;z++)for(let x=0;x<S;x++){
    const dx=(x+.5-S*.5)/(S*.5),dz=(z+.5-S*.5)/(S*.5),ang=Math.atan2(dz,dx);
    const edge=.78+.10*Math.cos(ang*3+.5)+.06*Math.sin(ang*7);
    const v=Math.hypot(dx,dz)/edge,k=(z*S+x)*4;
    a[k]=a[k+1]=a[k+2]=255;a[k+3]=Math.round(255*clamp((1-v)*3));
  }
  const tex=new T.DataTexture(a,S,S,T.RGBAFormat);
  tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearFilter;tex.generateMipmaps=false;tex.needsUpdate=true;
  return patchTexture=tex;
}

export function createBaseIndoorRain(T,room,desc){
  if(!desc?.leaks?.length)return null;
  const g=new T.Group();g.name='army-roof-leaks';room.add(g);g.visible=false;
  const puddleGeo=new T.PlaneGeometry(1,1),ringGeo=new T.RingGeometry(.79,1,30);
  const emitters=desc.leaks.map((leak,i)=>{
    const [x,z]=leak.pos,height=Number.isFinite(leak.height)?leak.height:4.05;
    const patch=new T.Mesh(puddleGeo,new T.MeshBasicMaterial({map:wetTexture(T),color:0x52636b,transparent:true,opacity:0,depthWrite:false}));
    patch.rotation.x=-Math.PI/2;patch.position.set(x,.022,z);patch.scale.set(.97,.77,1);patch.renderOrder=-7.8;
    const ring=new T.Mesh(ringGeo,new T.MeshBasicMaterial({color:0xb9d0d8,transparent:true,opacity:0,depthWrite:false}));
    ring.rotation.x=-Math.PI/2;ring.position.set(x,.032,z);ring.renderOrder=-7.7;
    const lineGeo=new T.BufferGeometry(),position=new T.Float32BufferAttribute(new Float32Array(6),3);
    position.setUsage(T.DynamicDrawUsage);lineGeo.setAttribute('position',position);
    const line=new T.Line(lineGeo,new T.LineBasicMaterial({color:0xd6e3e6,transparent:true,opacity:0,depthWrite:false}));
    line.frustumCulled=false;line.position.set(x,0,z);line.renderOrder=1;
    for(const node of [patch,ring,line]){node.visible=false;g.add(node);}
    return {height,rate:clamp(leak.rate??.20),phase:(.24+i*.47)%1,pose:{},patch,ring,line,position};
  });
  let last=-1,flow=0,damp=0;
  return {
    update(t,env,enabled=true){
      const rain=clamp(Number(env?.wx?.rain)||0);
      const first=last<0||t-last>1||t<last;
      const dt=first?0:clamp(t-last,0,.10);last=t;
      if(!enabled){g.visible=false;flow=0;damp=0;return;}
      if(first){flow=rain;damp=Math.max(rain,damp*.45);}
      else{
        flow+=(rain-flow)*(1-Math.exp(-dt*(rain>flow?4:1.15)));
        // Existing wet patch drains gradually after the last drop.
        damp+=(Math.max(rain,flow*.8)-damp)*(1-Math.exp(-dt*(rain>damp?2:.12)));
      }
      g.visible=flow>.045||damp>.035;
      for(const e of emitters){
        if(flow>.045)e.phase=(e.phase+dt*(.5+e.rate*2.25)*(.4+.6*flow))%1;
        const pose=roofDripPose(e.phase,flow,e.height,e.pose);
        e.patch.visible=damp>.035;e.patch.material.opacity=.46*damp;
        e.line.visible=pose.drop>.01;e.line.material.opacity=pose.drop;
        if(e.line.visible){e.position.setXYZ(0,0,pose.y,0);e.position.setXYZ(1,0,pose.head,0);e.position.needsUpdate=true;}
        e.ring.visible=pose.ripple>.015;e.ring.material.opacity=pose.ripple;
        if(e.ring.visible)e.ring.scale.set(pose.radius,pose.radius,1);
      }
    },
  };
}
