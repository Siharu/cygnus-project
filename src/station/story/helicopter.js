import { createApproach } from './approach.js';
// ===== HELICOPTER — a plain utility airframe painted like the station's weathered
// sheet metal, then rendered through a crisp HD-2D pixel pass (224px NearestFilter grid,
// Bayer 4x4 ordered dither, 12-step limited palette, dark #0B0E13 outline & internal creases)
// so it sits directly alongside the station's HD-2D pixel sprites.
const PX = 224, SPAN = 20, SIZE = 1.35; // crisp HD-2D pixel-art target resolution & world units across

export function createHelicopter({ T, ren }) {
  const scene = new T.Scene(), body = new T.Group(); scene.add(body); body.scale.setScalar(SIZE);
  const cam = new T.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, .1, 100); cam.position.set(20, 20, 20); cam.lookAt(0, 0, 0);
  scene.add(new T.HemisphereLight(0x88a8c4, 0x161814, 1.15)); const key = new T.DirectionalLight(0xc2d6e8, .56); key.position.set(-4, 10, 6); scene.add(key);
  const rim = new T.DirectionalLight(0xffae62, 2.35); rim.position.set(6, 4, -9); scene.add(rim);
  const textures = [];
  // painted pixel-art metal: clustered weathering, bold panel seams, rivets, exhaust grime & rust streaks
  function metal(base, rust = 1) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    let n = 7; const r = () => (n = (n * 16807) % 2147483647) / 2147483647;
    g.fillStyle = base; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 420; i++) { g.fillStyle = r() < .55 ? 'rgba(8,11,10,.16)' : 'rgba(175,184,154,.09)'; g.fillRect((r() * 32 | 0) * 2, (r() * 32 | 0) * 2, 2, 2); }
    for (let i = 0; i < 24 * rust; i++) { const x = (r() * 32 | 0) * 2, y = (r() * 32 | 0) * 2; g.fillStyle = r() < .5 ? '#663c22' : '#422c1e'; g.fillRect(x, y, 2 + (r() * 2 | 0) * 2, 2); g.fillStyle = 'rgba(78,44,24,.50)'; g.fillRect(x, y, 2, 4 + (r() * 4 | 0) * 2); }
    g.fillStyle = 'rgba(9,14,16,.56)';
    g.fillRect(0, 0, 64, 1);
    g.fillRect(6, 0, 1, 64);
    g.fillRect(32, 0, 1, 26);
    g.fillRect(6, 26, 27, 1);
    g.fillStyle = 'rgba(186,194,162,.38)';
    for (let x = 2; x < 64; x += 6) g.fillRect(x, 2, 1, 1);
    const t = new T.CanvasTexture(c); t.magFilter = t.minFilter = T.NearestFilter; t.wrapS = t.wrapT = T.RepeatWrapping; textures.push(t); return t;
  }
  const mat = (c, o) => new T.MeshLambertMaterial({ color: c, flatShading: true, ...o });
  const skin = metal('#4b523b', 1.1); skin.repeat.set(.52, .52);
  const hull = mat(0xffffff, { map: skin }), panel = mat(0xffffff, { map: metal('#383e2f', 1.7) }), dark = mat(0x141814), trim = mat(0xa07a32), inside = new T.MeshBasicMaterial({ color: 0x0e0a07 });
  // Reflect a stylised distant ridge and sunset in view-dependent directions.
  const portrait = new T.TextureLoader().load(new URL('../../../assets/game/drifter-neutral.png', import.meta.url).href);
  portrait.magFilter = T.NearestFilter;
  textures.push(portrait);
  const glass = new T.ShaderMaterial({
    uniforms:{clock:{value:0},sunset:{value:1}, passenger:{value:false}, portrait:{value:portrait}},
    vertexShader:`varying vec3 eye, norm; varying vec2 paneUV; varying vec3 localNormal,localRay;
      #ifdef COCKPIT
        uniform mat4 paneToBody;
        varying vec3 seatRay, windshield;
      #endif
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        localNormal=normal; localRay=normalize(p.xyz)*normalMatrix; paneUV=uv; eye=p.xyz; norm=normalMatrix*normal;
        #ifdef COCKPIT
          windshield=(paneToBody*vec4(position,1.)).xyz;
          seatRay=mat3(paneToBody)*(p.xyz*normalMatrix);
        #endif
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying vec3 eye,norm;
      uniform float clock,sunset;
      varying vec2 paneUV; varying vec3 localNormal,localRay;
      uniform bool passenger;
      uniform sampler2D portrait;
      #ifdef COCKPIT
        varying vec3 seatRay, windshield;
        // Intersect the same seated figure through all three windshield panels.
        float silhouette(vec3 center, vec3 radius){
          vec3 p=(windshield-center)/radius;
          vec3 d=normalize(seatRay/radius);
          float dist=length(p-d*min(dot(p,d),0.));
          return 1.-smoothstep(.93,1.04,dist);
        }
      #endif
      void main(){
        vec3 v=normalize(eye), n=normalize(norm);
        vec3 r=reflect(v,n)*mat3(viewMatrix);
        float f=pow(1.-abs(dot(v,n)),3.);
        float x=atan(r.x,r.z)+clock*.065;
        float ridge=.055*sin(9.*x)+.028*cos(23.*x)+.015*sin(53.*x);
        float y=r.y-ridge;
        vec3 sky=mix(vec3(.74,.39,.19),vec3(.12,.32,.47),smoothstep(.0,.35,y));
        sky=mix(sky,vec3(.033,.086,.16),smoothstep(.38,1.,y));
        float cloud=sin(24.*r.y+2.*sin(5.*x)+sin(12.*x));
        sky+=vec3(.14,.16,.17)*smoothstep(.45,.96,cloud);
        vec3 pane=mix(vec3(.026,.065,.099),sky,smoothstep(-.02,.012,y)*.79);
        pane+=vec3(.62,.81,.92)*(.36*f+.18*pow(max(0.,cos(x*6.+r.y*3.)),32.));
        #ifdef COCKPIT
          vec3 helm=vec3(1.49,.445+.006*sin(clock*2.),.55);
          float pilot=silhouette(helm,vec3(.195,.215,.185));
          pilot=max(pilot,silhouette(helm+vec3(.11,.025,0.),vec3(.135,.074,.16))); // visor
          pilot=max(pilot,silhouette(helm+vec3(-.045,-.035,.16),vec3(.078,.105,.052))); // headset
          pilot=max(pilot,silhouette(helm+vec3(.05,-.12,0.),vec3(.13,.125,.14)));
          pilot=max(pilot,silhouette(vec3(1.39,-.075,.55),vec3(.245,.375,.295)));
          pilot=max(pilot,silhouette(vec3(1.52,.075,.715),vec3(.133,.17,.109)));
          pilot=max(pilot,silhouette(vec3(1.635,.018,.72),vec3(.15,.108,.09)));
          pilot=max(pilot,silhouette(vec3(1.845,.043,.704),vec3(.235,.072,.074)));
          pilot=max(pilot,silhouette(vec3(2.055,.086,.68),vec3(.092,.068,.066)));
          pilot=max(pilot,silhouette(vec3(1.46,.245,.55),vec3(.116,.14,.12)));
          pane=mix(pane,vec3(.008,.014,.025),pilot*(.79-.48*f));
        #endif
        // Recess the passenger behind the near door glass. Only the upper
        // part of the seated figure is visible above the window sill.
        if(passenger && localNormal.z>.99){
          vec2 uv=(paneUV-.5)*vec2(.94,.60)+vec2(.42,.65);
          uv+=vec2(localRay.x,localRay.y)*.24;
          vec4 coat=texture2D(portrait,clamp(uv,0.,1.));
          vec3 shade=coat.rgb*vec3(.36,.40,.49);
          shade+=coat.rgb*.35*smoothstep(.62,.93,coat.r)*smoothstep(.45,.67,uv.x);
          vec3 room=mix(vec3(.012,.022,.031),shade,coat.a);
          pane=mix(room,pane,.27+.58*f+.16*smoothstep(.02,.25,y));
        }
        float opacity=1.;
        #ifdef TRANSMISSIVE
          opacity=.26+.52*f;
        #endif
        gl_FragColor=vec4(pane*mix(vec3(.23,.38,.53),vec3(1.),sunset),opacity);
      }`
  });
  const add = (geo, m, x, y, z, parent = body) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); return o; };
  const box = (a, b, c, m, x, y, z, p) => add(new T.BoxGeometry(a, b, c), m, x, y, z, p);
  const slab = (points, depth, m) => { // a side profile given thickness, centred on z
    const sh = new T.Shape(points.map(p => new T.Vector2(p[0], p[1])));
    return add(new T.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: .14, bevelSize: .12, bevelSegments: 1 }), m, 0, 0, -depth / 2);
  };
  // nose toward +x
  slab([[-1.55, -.78], [1.32, -.82], [1.96,-.68], [2.43,-.41], [2.56,-.17], [2.5, .02], [1.55, .78], [.7, 1], [-1.15, .98], [-1.85, .55]], 1.55, hull);
  // Keep the pane transform live so the raked glass and side view agree.
  function cockpit(mesh) {
    mesh.material = new T.ShaderMaterial({
      defines: { COCKPIT: 1 },
      vertexShader: glass.vertexShader, fragmentShader: glass.fragmentShader,
      uniforms: { ...glass.uniforms, paneToBody: { value: mesh.matrix } }
    });
    return mesh;
  }
  cockpit(slab([[1.12, -.02], [2.36, -.04], [2.34, .1], [1.55, .72], [1.12, .82]], 1.72, glass));          // windscreen
  // Raked split windshield and the searchlight gimbal under the chin.
  for (const z of [-.44,.44]) {
    cockpit(box(1.28,.08,.82,glass,2.11,.496,z)).rotation.z=-.676;
  }
  box(1.34,.1,.075,dark,2.11,.5,0).rotation.z=-.676;
  add(new T.SphereGeometry(.22,10,7),dark,1.94,-.75,0);
  add(new T.CylinderGeometry(.155,.13,.055,10),new T.MeshBasicMaterial({color:0xffe8bf}),1.96,-.94,0);
  for (const z of [1.01, -1.01]) { box(.08, .88, .06, panel, 1.58, .34, z);  }
  slab([[-1.35, .98], [-1.05, 1.48], [.55, 1.5], [1.05, 1]], .95, panel);                         // engine cowling
  for (const x of [-.75, -.45, -.15]) box(.12, .28, 1.28, dark, x, 1.24, 0);                      // intake slats
  slab([[-5.35, .28], [-1.6, -.15], [-1.6, .62], [-5.35, .6]], .22, panel);                       // tail boom
  slab([[-5.6, .3], [-4.95, .3], [-5.35, 1.75], [-5.85, 1.75]], .1, hull);                        // fin
  box(.6, .09, 1.7, panel, -4.3, .42, 0);                                                         // stabiliser
  // Tail identification stencil.
  const plate = document.createElement('canvas'); plate.width=128; plate.height=32;
  const ink=plate.getContext('2d'); ink.fillStyle='#d2bf92'; ink.font='bold 30px monospace';
  ink.fillText('31',7,27); ink.fillRect(57,6,6,20); ink.fillRect(68,6,3,20);
  const mark = new T.CanvasTexture(plate); textures.push(mark);
  add(new T.PlaneGeometry(1.15,.29),new T.MeshBasicMaterial({map:mark,alphaTest:.5}),-3.31,.31,.26);
  // Rescue paint on the tail, rain gutters, exposed step and engine louvers.
  const oxide=mat(0x96422c), ivory=mat(0xdbc399);
  for (const side of [-1,1]) {
    for(const [x,paint] of [[-4.27,oxide],[-4.12,ivory],[-3.97,oxide]])
      box(.15,.56,.025,paint,x,.36,side*.258).rotation.z=-.16;
    for(let j=0;j<6;j++)
      box(.058,.26,.055,dark,-.88+j*.145,1.29,side*.644).rotation.z=-.31;
    box(1.31,.065,.13,oxide,1.03,-.52,side*.958);
    box(1.08,.055,.12,dark,-.22,-.96,side*1.17);
    for(const x of [-.69,.25]) box(.045,.34,.045,trim,x,-.81,side*1.1).rotation.x=-side*.47;
    box(.065,.65,.045,dark,1.94,.33,side*1.05).rotation.z=-.44;
  }
  const sideGlass = new T.ShaderMaterial({
    vertexShader: glass.vertexShader, fragmentShader: glass.fragmentShader,
    uniforms: { ...glass.uniforms, passenger: { value: false } }
  });
  const doors = [];
  for (const z of [.93, -.93]) {
    const door = new T.Group(); body.add(door); doors.push(door);
    const side = Math.sign(z);
    box(2.56, .07, .11, dark, -.81, .6, side);
    box(2.55, .04, .09, trim, -.81, .65, side);
    box(1.38, .09, .18, dark, -.2, -.63, side);
    box(.045, .44, .05, trim, -1, -.15, side*1.06, door);
    box(.7, .48, .08, dark, -1.48, .17, side*1.02, door);
    box(.61, .39, .06, side > 0 ? sideGlass : glass, -1.48, .17, side*1.05, door);
    for (const x of [-.87, .39]) {
      box(.068, 1.16, .065, dark, x, -.03, z*1.01);
      for (let i=0; i<7; i++) box(.028,.028,.02,trim,x,i*.16-.48,z*1.05);
    }
    box(.96,.07,.07,dark,1.97,.42,side*1.01).rotation.z=-.68;
    box(.07,.55,.06,dark,1.05,.36,side);
    box(.27,.055,.06,trim,.72,-.15,side);
    box(.06,.7,.07,dark,-1.15,-1.1,z*.66).rotation.z=-.62;
    add(new T.CylinderGeometry(.19,.15,.64,10),dark,-1.5,1.24,side*.39).rotation.z=1.43;
    box(1.2, 1.12, .05, inside, -.2, -.05, z); box(.08, 1.2, .08, panel, -.84, -.05, z); box(1.15, 1.12, .07, hull, -1.45, -.05, side*1.005, door);
    box(.54, .48, .06, glass, .66, .24, z);
    box(3.4, .09, .06, trim, -.1, -.58, z); box(.38, .38, .06, trim, -2.5, .24, z * .3);
  }
  for (const z of [.98, -.98]) { box(3.6, .12, .14, dark, .25, -1.52, z); box(.32, .12, .14, dark, 2.12, -1.42, z).rotation.z = .6; for (const x of [1.1, -.8]) box(.11, .72, .11, dark, x, -1.16, z * .86).rotation.x = z > 0 ? -.22 : .22; }
  box(.24, .65, .24, dark, -.25, 1.45, 0);                     // mast
  const legacy = body.children.slice();
  // Both airframes share the rotor animation, lighting and station sprite pass.
  // translucent parts must add to the target's alpha, never thin out the solid airframe behind them
  const veil = o => ({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor, ...o });
  const blade = new T.MeshBasicMaterial(veil({ color: 0x151813, opacity: .66 }));
  const rotor = new T.Group(); rotor.position.set(-.25, 1.8, 0); body.add(rotor);
  for (let i = 0; i < 2; i++) box(9.2, .05, .18, blade, 0, 0, 0, rotor).rotation.y = i * Math.PI / 2;
  add(new T.CylinderGeometry(.29,.25,.18,10),panel,0,.05,0,rotor);
  for (const sign of [-1,1]) {
    box(.26,.055,.19,trim,4.38*sign,0,0,rotor);
    box(.19,.055,.26,trim,0,0,4.38*sign,rotor);
  }
  const ghost = new T.Group(); ghost.position.copy(rotor.position); body.add(ghost); // trailing smear of the blades
  const smear = new T.MeshBasicMaterial(veil({ color: 0x525e54, opacity: .24, side: T.DoubleSide }));
  for (let i = 0; i < 4; i++) { const s = add(new T.RingGeometry(.4, 4.6, 10, 1, i * Math.PI / 2, .55), smear, 0, -.02, 0, ghost); s.rotation.x = -Math.PI / 2; }
  const disc = add(new T.CircleGeometry(4.6, 28), new T.MeshBasicMaterial(veil({ color: 0x82908a, opacity: .11, side: T.DoubleSide })), -.25, 1.77, 0); disc.rotation.x = -Math.PI / 2;
  const tail = new T.Group(); tail.position.set(-5.22, .9, .22); body.add(tail); // spins in the side plane, about z
  box(1.7, .14, .06, dark, 0, 0, 0, tail); box(.14, 1.7, .06, dark, 0, 0, 0, tail);
  add(new T.CircleGeometry(.88, 16), new T.MeshBasicMaterial(veil({ color: 0x59645e, opacity: .14, side: T.DoubleSide })), -5.22, .9, .2);
  const lamp = box(.18, .18, .18, new T.MeshBasicMaterial({ color: 0xe04832 }), -5.35, 1.72, 0);
  const navL = box(.12, .12, .12, new T.MeshBasicMaterial({ color: 0xd83828 }), -4.3, .44, .88);
  const navR = box(.12, .12, .12, new T.MeshBasicMaterial({ color: 0x4ca864 }), -4.3, .44, -.88);
  const cabinLamp = box(.54, .05, .07, new T.MeshBasicMaterial({ color: 0xe6ad60 }), -.15, .555, 1.09);

  // warm spill from the open cabin, like the station's lit windows
  const glow = new T.PointLight(0xffb060, 1.05, 5.5, 1); glow.position.set(-.2, 0, 1.7); body.add(glow);

  let retired = false;
  const slides = [], riders = [];
  const release = o => { o.geometry?.dispose(); o.material?.dispose(); };
  if (T.GLTFLoader) new T.GLTFLoader().load(
    new URL('../../../assets/game/wncore31.glb', import.meta.url).href, ({scene: aircraft}) => {
      if (retired) { aircraft.traverse(release); return; }
      // The old glass was opaque. Keep the ridge reflection but transmit
      // the real seats and figures, including through the curved windscreen.
      const glazing = new T.ShaderMaterial(veil({
        uniforms: glass.uniforms, side: T.DoubleSide,
        vertexShader: glass.vertexShader,
        fragmentShader: glass.fragmentShader, defines: { TRANSMISSIVE: 1 }
      }));
      aircraft.traverse(o => {
        if (!o.isMesh) return;
        if (o.name.startsWith('Slide_')) slides.push(o);
        if (o.name.startsWith('Rider_')) riders.push(o);
        const id = o.material.name, tint = o.material.color.clone();
        o.material.dispose();
        if (id === 'glass') o.material = glazing;
        else if (id === 'led' || id === 'bulb' || id === 'paint') {
          o.material = new T.MeshBasicMaterial({color:tint, side:T.DoubleSide});
        } else if (id === 'olive' || id === 'patch') {
          const {position:p, normal:n} = o.geometry.attributes;
          const uv = [];
          for (let i=0; i<p.count; i++) {
            const roof = Math.abs(n.getY(i)) > .7;
            uv.push(Math.abs(n.getX(i)) > .7 ? p.getZ(i) : p.getX(i), roof ? p.getZ(i) : p.getY(i));
          }
          o.geometry.setAttribute('uv', new T.Float32BufferAttribute(uv,2));
          o.material = mat(0xffffff,{map:id === 'olive' ? skin : panel.map,side:T.DoubleSide});
        } else o.material = mat(tint,{side:T.DoubleSide});
      });
      // Keep the supplied pixel portrait on the seated body, behind the moving door.
      const rider = add(new T.PlaneGeometry(.87,.87),new T.MeshBasicMaterial({
        map:portrait,alphaTest:.5,color:0x80747b
      }),-.265,.132,.688,aircraft);
      riders.push(rider);
      for (const o of legacy) o.visible = false;
      body.add(aircraft);
      cabinLamp.position.y = .735;
    }, undefined, () => console.warn('WNCORE 31 unavailable, using backup airframe'));
  const approach = createApproach(T,scene,body,ren);
  approach.bg.visible = false;
  const opts = { magFilter: T.NearestFilter, minFilter: T.NearestFilter };
  const raw = new T.WebGLRenderTarget(PX, PX, opts), rt = new T.WebGLRenderTarget(PX, PX, opts);
  // HD-2D pixel pass: true 4x4 Bayer ordered dither into 12 colour steps + crisp #0B0E13 silhouette outline & internal crease ink
  const post = new T.Scene(), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  post.add(new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms: { map: { value: raw.texture }, px: { value: 1 / PX } }, blending: T.NoBlending,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D map; uniform float px; varying vec2 v;
float bayer4(vec2 p){
  int x = int(mod(p.x, 4.));
  int y = int(mod(p.y, 4.));
  int idx = y * 4 + x;
  if (idx == 0) return 0./16.;  if (idx == 1) return 8./16.;  if (idx == 2) return 2./16.;  if (idx == 3) return 10./16.;
  if (idx == 4) return 12./16.; if (idx == 5) return 4./16.;  if (idx == 6) return 14./16.; if (idx == 7) return 6./16.;
  if (idx == 8) return 3./16.;  if (idx == 9) return 11./16.; if (idx == 10) return 1./16.; if (idx == 11) return 9./16.;
  if (idx == 12) return 15./16.;if (idx == 13) return 7./16.;  if (idx == 14) return 13./16.;
  return 5./16.;
}
void main(){
  vec4 c = texture2D(map, v);
  if (c.a > 0. && c.a < .99) { c.rgb /= c.a; }
  float d = (bayer4(floor(gl_FragCoord.xy)) - .5) * .9;
  c.rgb = floor(c.rgb * 12. + .5 + d) / 12.;
  vec4 sL = texture2D(map, v - vec2(px, 0.)), sR = texture2D(map, v + vec2(px, 0.));
  vec4 sD = texture2D(map, v - vec2(0., px)), sU = texture2D(map, v + vec2(0., px));
  float nA = max(max(sL.a, sR.a), max(sD.a, sU.a));
  // Crisp internal HD-2D crease ink on sharp luminance jumps across solid hull panels
  if (c.a > .85) {
    float l0 = dot(c.rgb, vec3(.3, .59, .11));
    float lMax = max(max(dot(sL.rgb, vec3(.3,.59,.11)), dot(sR.rgb, vec3(.3,.59,.11))),
                     max(dot(sD.rgb, vec3(.3,.59,.11)), dot(sU.rgb, vec3(.3,.59,.11))));
    if (lMax - l0 > .18) c.rgb = mix(c.rgb, vec3(.043, .055, .075), .48);
  }
  // Crisp 1-pixel #0B0E13 outer silhouette outline around solid airframe
  if (c.a < .55 && nA > .85) c = vec4(.043, .055, .075, .96);
  gl_FragColor = c;
}`,
  })));
  const sprite = new T.Sprite(new T.SpriteMaterial({ map: rt.texture, transparent: true, depthWrite: false, depthTest: false, fog: false }));
  sprite.scale.set(SPAN, SPAN, 1); sprite.renderOrder = 1.5; sprite.frustumCulled = false; // behind the drifter and his line
  const shadow = new T.Mesh(new T.CircleGeometry(2.2, 20).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x010306, transparent: true, opacity: 0, depthWrite: false }));
  const clear = new T.Color();

  return {
    sprite, shadow, renderApproach: approach.render,
    update(t, s) {
      body.rotation.set(0, .62, s.pitch, 'YXZ'); body.position.y = -.4;
      rotor.rotation.y = t * 23; ghost.rotation.y = t * 23 - .35; tail.rotation.z = t * 41;
      lamp.visible = t % 1.3 < .16; navL.visible = navR.visible = true; cabinLamp.visible = !!s.door;
      const open = s.door;
      for (const door of doors) door.position.x = 1.25*(1-open);
      glass.uniforms.clock.value = t;
      glass.uniforms.sunset.value = s.approach ? 1 : 0;
      sideGlass.uniforms.passenger.value = s.approach;
      for (const o of slides) o.position.x = -1.48*open;
      for (const o of riders) o.visible = s.approach || s.seated;
      glow.intensity = open * .65;
      if (s.approach) return;
      const target = ren.getRenderTarget(), alpha = ren.getClearAlpha(); clear.copy(ren.getClearColor(clear));
      ren.setRenderTarget(raw); ren.setClearColor(0x000000, 0); ren.clear(); ren.render(scene, cam);
      ren.setRenderTarget(rt); ren.clear(); ren.render(post, flat);
      ren.setRenderTarget(target); ren.setClearColor(clear, alpha);
      sprite.position.set(s.x, s.y, s.z); sprite.material.opacity = s.opacity;
      const haze = .54 + .38 * s.opacity; sprite.material.color.setRGB(haze * .96, haze, haze * 1.05);
      shadow.position.set(s.x, .05, s.z); shadow.material.opacity = .34 * s.opacity * Math.max(0, 1 - s.y / 16);
    },
    dispose() {
      retired = true;
      scene.traverse(release);
      post.children[0].geometry.dispose(); post.children[0].material.dispose(); textures.forEach(t => t.dispose());
      approach.dispose(); raw.dispose(); rt.dispose(); sprite.material.dispose(); shadow.geometry.dispose(); shadow.material.dispose();
    },
  };
}
