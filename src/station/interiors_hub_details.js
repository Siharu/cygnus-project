// Woven floor coverings. One small texture per room, crisp weave at close range.
function runner(T, g, x, z, width, depth, palette) {
  const c = document.createElement('canvas');
  const w = c.width = Math.round(width * 24), h = c.height = Math.round(depth * 24);
  const ctx = c.getContext('2d');
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const ix = Math.min(i, w - 1 - i), iz = Math.min(j, h - 1 - j);
      const edge = Math.min(ix, iz - 3);
      if (edge < 0 && (i % 2 || iz + i % 3 < 2)) continue;
      const stripe = (iz + 2) % 10;
      const shade = edge < 0 || [3, 7].includes(edge) ? 2 :
        edge < 3 || edge === 6 || stripe === 0 ? 0 : stripe < 4 ? 1 : 3;
      ctx.fillStyle = palette[shade];
      ctx.globalAlpha = .76 + .24 * ((i * 31 + j * 23 + i * j) % 79) / 79;
      ctx.fillRect(i, j, 1, 1);
    }
  }
  const map = new T.CanvasTexture(c);
  map.magFilter = T.NearestFilter;
  const mesh = new T.Mesh(new T.PlaneGeometry(width, depth), new T.MeshBasicMaterial({
    map, alphaTest:.45, depthTest:false, depthWrite:false, fog:false
  }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, .016, z);
  mesh.renderOrder = -9;
  g.add(mesh);
  return mesh.material;
}

export function dressCottage(T, g, table) {
  // The stove sprite ends at a bare vertical flue. A cast iron elbow
  // carries it into the wall, with a wider collar at the penetration.
  const iron=new T.MeshLambertMaterial({color:0x403943});
  for(const [x,r,length] of [[-7.9,.174,.9],[-8.26,.29,.14],[-7.59,.198,.085]]){
    const part=new T.Mesh(new T.CylinderGeometry(r,r,length,12),iron);
    part.rotation.z=Math.PI/2;
    part.position.set(x,3.61,-4);
    g.add(part);
  }
  const bend=new T.Mesh(new T.SphereGeometry(.182,12,8),iron);
  bend.position.set(-7.46,3.61,-4);
  g.add(bend);
  const rugs = [
    runner(T, g, table.position.x, table.position.z, 3.95, 5.65, ['#342928','#703d32','#b48453','#5b3732']),
    runner(T, g, -.1, -.7, 3.95, 1.64, ['#222a2b','#394745','#9c8566','#353c3b']),
    runner(T, g, 5.5, -.7, 3.95, 1.64, ['#222a2b','#394745','#9c8566','#353c3b']),
  ];
  // Co-ordinates on the painted mugs, projected in sprite space so the
  // wisps move with the table and never bleed through a passing character.
  const wisps = [];
  for (const [u,v] of [[.332,.194],[.609,.178]]) {
    for (let n = 0; n < 5; n++) {
      const m = new T.SpriteMaterial({ color:0xffefce, transparent:true, depthWrite:false, fog:false });
      const s = new T.Sprite(m);
      s.scale.set(.058, .048, 1);
      g.add(s);
      wisps.push({s, u, v, phase:n / 5 + u});
    }
  }
  return (t, flags, tint) => {
    for (const rug of rugs) rug.color.copy(tint);
    for (const {s,u,v,phase} of wisps) {
      s.visible = flags?.mugsWarm === true;
      if (!s.visible) continue;
      const age = (t * .62 + phase) % 1;
      const drift = Math.sin(t * 2 - age * 6 + u * 8) * .08;
      const right = ((u - .5) * table.scale.x + drift) * Math.SQRT1_2;
      const up = ((1 - v - table.center.y) * table.scale.y + age * .82) / Math.sqrt(6);
      s.position.set(table.position.x + right - up + .03, 2 * up + .03, table.position.z - right - up + .03);
      s.material.opacity = .38 * Math.sin(age * Math.PI);
    }
  };
}

// Project the cottage's painted wallpaper and skirting back onto vertical planes.
// The isometric texture's top edge descends by 112 pixels over its 199px width.
export function cabinWalls(T, group, plan, paper, mats) {
  const height = 4.35;
  const timber = new T.MeshBasicMaterial({color:0x3a241a});
  const oak = new T.MeshBasicMaterial({color:0x87573a});
  const finish = new T.MeshBasicMaterial({map:paper});
  mats.push(finish);
  const sections = [];
  function section(x,z,side) {
    const panel = new T.Group();
    group.add(panel);
    panel.position.set(x,0,z);
    if(side) panel.rotation.y=Math.PI/2;
    sections.push({panel,x,side});
    return panel;
  }
  function bar(panel,x,y,w,h,depth,material=timber) {
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,depth),material);
    mesh.position.set(x,y,0);
    panel.add(mesh);
  }
  function wall(panel,x,w,base=0) {
    const h=height-base;
    const geo=new T.PlaneGeometry(w,h);
    const uv=geo.attributes.uv;
    for(let i=0;i<4;i++){
      const u=.5+(uv.getX(i)-.5)*w*.15;
      uv.setXY(i,u,1-(8+112*u+179*(1-uv.getY(i))*h/height)/304);
    }
    const mesh=new T.Mesh(geo,finish);
    mesh.position.set(x,base+h/2,.11);
    panel.add(mesh);
    bar(panel,x,base+h/2,w,h,.2);
    bar(panel,x,height,w,.1,.27,oak);
    bar(panel,x,base+.055,w,.11,.26);
  }
  for(const p of plan){
    const [rx,rz]=p.solid;
    const side=rz>rx;
    const panel=section(p.x,p.z,side);
    wall(panel,0,2*Math.max(rx,rz));
    if(side) continue;
    const jamb=p.openingWidth?-rx:rx;
    bar(panel,jamb,1.72,.18,3.44,.32);
    bar(panel,jamb,1.72,.08,3.44,.35,oak);
    if(!p.openingWidth) continue;
    const door=p.openingWidth;
    const mid=jamb-door/2;
    wall(panel,mid,door,3.28);
    bar(panel,mid,3.32,door+.42,.2,.34);
  }
  // Only cut away the walls between the camera and an occupied room.
  return (x,z)=>{
    for(const {panel,side,x:wx} of sections){
      panel.visible=side ? !(x<wx && z<.7) :
        !(z<1 && (wx<2.6 ? x<2.6 : x>2.6));
    }
  };
}
