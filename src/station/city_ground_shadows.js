// True footprint contact occlusion, painted once into streamed city ground.
// Do not paint a fixed-direction cast shadow into the albedo: that shadow
// would remain pointed the wrong way at dawn/dusk and in rain.
export function cityContactBands(s) {
  if(!s||!(s.rx>0)||!(s.rz>0))return [];
  const scale=Math.min(1.6,Math.max(.55,(s.ht||3)/9));
  const spread=Math.min(1.25,.55+.45*scale);
  return [
    {pad:spread,alpha:.055},
    {pad:spread*.75,alpha:.075},
    {pad:spread*.49,alpha:.10},
    {pad:spread*.27,alpha:.13},
    {pad:spread*.12,alpha:.15},
    {pad:0,alpha:.23}
  ];
}
export function paintCityContact(s,paint,px) {
  const bands=cityContactBands(s);
  if(!bands.length)return;
  const p=bands[0].pad;
  paint(s.x-s.rx-p,s.z-s.rz-p,s.x+s.rx+p,s.z+s.rz+p,g=>{
    for(const {pad,alpha} of bands) {
      const x=s.x-s.rx-pad,z=s.z-s.rz-pad,w=(s.rx+pad)*2,d=(s.rz+pad)*2;
      g.fillStyle='rgba(5,8,12,'+alpha+')';
      // Slightly rounded at the outer apron only; near-wall contact is exact.
      g.beginPath();if(g.roundRect)g.roundRect(px(x),px(z),px(w),px(d),px(Math.min(pad*.60,.46)));else g.rect(px(x),px(z),px(w),px(d));g.fill();
    }
  });
}
