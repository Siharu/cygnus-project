// A separate flight camera keeps the distant ridge out of the playable map.
// The foreground airframe is the same geometry used for the drop.
const ease = x => (x = Math.max(0, Math.min(1,x)), x*x*(3-2*x));
export function approachPose(t, aspect) {
  const fit = Math.max(1, 1.62/aspect);
  if (t < 5) {
    const u = ease(t/6);
    return { angle:-.85+.96*u, height:3.5-4*u, distance:(45-26*u)*fit, aim:5-4*u, bank:.08-.16*u };
  }
  if (t < 9) {
    const u = ease((t-5)/4);
    return { angle:1.48-.86*u, height:-5+3.65*u, distance:(18-6*u)*fit, aim:.4-.6*u, bank:-.08+.1*u };
  }
  if (t < 14) {
    const u = ease((t-9)/5);
    return { angle:1.06-.6*u, height:1.24-.65*u, distance:(8.8-2.2*u)*fit, aim:1.96-.24*u, bank:.05-.03*u };
  }
  const u = ease((t-14)/6.4);
  return { angle:.46-.67*u, height:.59-.32*u, distance:(6.6-3.65*u)*Math.max(1,1.24/aspect), aim:1.72-1.99*u, bank:.02*(1-u) };
}

export function createApproach(T, scene, body, ren) {
  const cam = new T.PerspectiveCamera(37,1,.04,160);
  const bg = new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthTest:false,depthWrite:false,
    uniforms:{time:{value:0},ratio:{value:1}},
    vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}',
    fragmentShader:`
    uniform float time,ratio;
    varying vec2 p;
    float hash(vec2 v){return fract(sin(dot(v,vec2(91.3,237.9)))*41371.41);}
    float n(vec2 v){
      vec2 a=floor(v),f=fract(v);f=f*f*(3.-2.*f);
      return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
    }
    float cloud(vec2 a){
      float f=0.,k=.54;
      for(int i=0;i<6;i++){f+=n(a)*k;k*=.49;a=a*2.08+17.;}
      return f;
    }
    void main(){
      vec2 q=vec2(p.x*ratio,p.y);
      float t=time<8.?time:time+13.;
      float sun=length(q-vec2(.48*ratio-.032*t,.27));
      float mist=cloud(q*vec2(1.6,4.5)+vec2(t*.042,5.));
      vec3 c=mix(vec3(1.,.54,.31),vec3(.055,.106,.21),smoothstep(.03,1.04,q.y+.24*mist));
      c=mix(c,vec3(.28,.22,.32),smoothstep(.47,.79,mist)*.91);
      c+=vec3(1.,.64,.27)*(.72*exp(-sun*3.)+.7*(1.-smoothstep(.053,.06,sun)))*(1.-smoothstep(.56,.82,mist));
      for(int i=0;i<5;i++){
        float l=float(i);
        float x=q.x*(1.1+l*.22)+t*(.027+.016*l*l);
        float ridge=cloud(vec2(x,15.*l+.3))*.54-.24-l*.16;
        float tree=hash(vec2(floor(x*75.),l))*.012*l;
        float fog=cloud(vec2(x*.8, q.y*8.+l))* .16;
        vec3 land=mix(vec3(.49,.32,.34),vec3(.025,.065,.096),l*.24);
        float flank=smoothstep(.0,.15,ridge-(cloud(vec2(x+.09,15.*l+.3))*.54-.24-l*.16));
        land+=vec3(.52,.25,.12)*flank*exp(-max(0.,ridge-q.y)*14.)*(.35+.65*fog*6.);
        land+=vec3(.43,.36,.43)*smoothstep(.02,.29,ridge-q.y+fog-.075);
        c=mix(c,land,1.-smoothstep(ridge+tree,ridge+tree+.005,q.y));
      }
      c+=.028*(hash(floor(gl_FragCoord.xy))-.5);
      // Alpha tags aircraft coverage for the ink pass. Keep the sky RGB intact.
      gl_FragColor=vec4(c,0.);
    }`
  }));
  bg.frustumCulled=false; bg.renderOrder=-100; scene.add(bg);
  // A fixed pixel grid for the camera negative. Render once at art resolution
  // and ink silhouettes before the shared grain and lens pass.
  const film = new T.WebGLRenderTarget(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  const print = new T.Scene(), flat = new T.OrthographicCamera(-1,1,1,-1,0,1);
  const exhaust = new T.Vector3();
  const quad = new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{plume:{value:new T.Vector3()},clock:{value:0},frame:{value:film.texture},size:{value:new T.Vector2()}},
    vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 v;
      uniform vec2 size;
      uniform vec3 plume;
      uniform float clock;
      uniform sampler2D frame;
      float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
      void main(){
        vec2 id=floor(v*size), p=(id+.5)/size;
        vec2 x=vec2(1./size.x,0.), y=vec2(0.,1./size.y);
        // Distort just the air trailing the turbine. The ramp starts
        // behind the exhaust collar and vanishes before the tail rotor.
        vec2 local=(plume.xy-id)/max(plume.z,1.);
        float wake=step(1.,plume.z)*smoothstep(.04,.25,local.x)*(1.-smoothstep(.4,1.,local.x));
        wake*=1.-smoothstep(.015,.115,abs(local.y+.07*local.x));
        float ripple=sin(local.x*28.-clock*7.+local.y*41.);
        p+=y*floor(.5+plume.z*.009*wake*ripple);
        vec4 samplePx=texture2D(frame,p);
        vec3 c=samplePx.rgb+vec3(.028,.025,.022)*wake;
        float l=lum(c);
        vec4 abovePx=texture2D(frame,p+y);
        float above=lum(abovePx.rgb);
        vec4 rightPx=texture2D(frame,p+x);
        float right=lum(rightPx.rgb);
        vec4 belowPx=texture2D(frame,p-y);
        float below=lum(belowPx.rgb);
        vec4 leftPx=texture2D(frame,p-x);
        float left=lum(leftPx.rgb);
        float outline=smoothstep(.12,.42,max(max(above,below),max(left,right))-l);
        float bevel=smoothstep(.06,.24,l-min(left,below));
        c+=vec3(.16,.079,.027)*bevel*(1.-smoothstep(.22,.5,l));
        c=mix(c,vec3(.028,.037,.066),outline*.63);
        float grain=fract(dot(mod(id,4.),vec2(.5,.75))+.125*floor(id.x*.5))-.5;
        vec3 filmColor=floor(c*30.+.5+.58*grain)/30.;
        // Ink the airframe on its own pixel grid. Keep highlights and the
        // stencil light, with cool shadow bands and sparse checker hatching.
        float checker=mod(id.x+id.y,2.)-.5;
        float shade=floor(l*15.+.5+checker*.45)/15.;
        vec3 ink=c+vec3((shade-l)*.65);
        ink+=vec3(.012,.019,.037)*(1.-smoothstep(.03,.28,l));
        float edge=min(min(abovePx.a,rightPx.a),min(belowPx.a,leftPx.a));
        float rim=(1.-abovePx.a)*smoothstep(.16,.58,above);
        ink=mix(ink,vec3(.03,.04,.07),.72*(1.-edge));
        ink+=vec3(.34,.19,.085)*rim;
        ink=floor(max(ink,vec3(0.))*23.+.5+.32*grain)/23.;
        gl_FragColor=vec4(mix(filmColor,ink,.8*samplePx.a),1.);
      }`
  }));
  print.add(quad);
  return {
    bg,
    dispose(){film.dispose();quad.geometry.dispose();quad.material.dispose();},
    render(t,aspect,calm){
      const shot=approachPose(t,aspect);
      bg.visible=true;
      bg.material.uniforms.time.value=t;
      bg.material.uniforms.ratio.value=aspect;
      body.rotation.set(shot.bank,0,.024*Math.sin(.72*t),'YXZ');
      body.position.y=0;
      const shake=calm?0:.004*Math.sin(t*31);
      cam.aspect=aspect;cam.updateProjectionMatrix();
      cam.position.set(shot.aim+shot.distance*Math.sin(shot.angle),shot.height+shake,
        shot.distance*Math.cos(shot.angle)+1.35);
      cam.lookAt(shot.aim,0,1.35);
      cam.rotateZ(shot.bank*.45);
      const target=ren.getRenderTarget();
      const h=Math.round(Math.min(420,520/aspect,278*Math.max(1,1/aspect)));
      film.setSize(Math.round(h*aspect),h);
      quad.material.uniforms.size.value.set(film.width,film.height);
      body.updateMatrixWorld();
      cam.updateMatrixWorld();
      const plume=quad.material.uniforms.plume.value;
      exhaust.set(-2.13,1.09,.42).applyMatrix4(body.matrixWorld).project(cam);
      plume.set((exhaust.x+1)*film.width*.5,(exhaust.y+1)*h*.5,
        calm ? 0 : 2.9*h/shot.distance);
      quad.material.uniforms.clock.value=t;
      ren.setRenderTarget(film);
      ren.render(scene,cam);
      ren.setRenderTarget(target);
      ren.render(print,flat);
      bg.visible=false;
    }
  };
}
