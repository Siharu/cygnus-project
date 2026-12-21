// The two front walls meet at the lowest corner of the painted station.
// A column at u touches the road at h, so its reflection is 2h-v.
// Taper the correction above the roof to keep the narrow mast straight.
export function reflectedHeight(u,v,anchor){
  const edge=u<.5 ? (.5-u)*2 : (u-.5)*2;
  const contact=.025+.12*edge;
  const t=Math.max(0,Math.min(1,(v-.23)/.34));
  return t===1 ? 0 : 2*(contact-anchor)*(1-t*t*(3-2*t));
}
export function relayMirror(T,anchor){
  const g=new T.PlaneGeometry(1,1,32,32);
  const {position,uv}=g.attributes;
  for(let i=0;i<uv.count;i++){
    const v=1-uv.getY(i);
    uv.setY(i,v);
    position.setY(i,position.getY(i)+reflectedHeight(uv.getX(i),v,anchor));
  }
  return g;
}
