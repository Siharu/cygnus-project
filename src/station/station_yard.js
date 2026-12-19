// Station camera looks from (1,1,1). Keep the narrow view of the painted
// porch and the last steps clear, even if the trunk is outside the fence.
export function hidesCottageSteps(u, cottage) {
  if (!/tree|sapling|banana/.test(u.key)) return false;
  const dx = u.x - (cottage.x + 1.65), dz = u.z - (cottage.z + 4.85);
  const du = (dx - dz) * Math.SQRT1_2 + (.5 - u.ax) * u.w;
  const dv = (dx + dz) / Math.sqrt(6);
  return dv > 0 && dv < u.h * (1 - u.c) + 2 && Math.abs(du) < u.w * .49 + 3;
}

// Paint onto the ground atlas before upload. Tracks stay in world space
// and inherit rain, cloud shadows and all the same lighting as the soil.
export function bakeStationApproaches(g, px, scale, rnd) {
  g.save();
  g.translate(px(0), px(0));
  g.scale(scale, scale);
  // Weathered flagstones from the cottage steps towards the yard.
  for (let i = 0; i < 7; i++) {
    g.save();
    g.translate(16.65 - i * .17, 1.65 + .81 * i);
    g.rotate((rnd() - .5) * .17);
    const w = .73 + rnd() * .21;
    g.beginPath();
    g.moveTo(-w, -.25);
    g.lineTo(-w * .8, -.36);
    g.lineTo(w - .11, -.32);
    g.lineTo(w, -.18);
    g.lineTo(w - .04, .25);
    g.lineTo(w * .57, .35);
    g.lineTo(-w + .05, .28);
    g.closePath();
    g.lineWidth = .08;
    g.strokeStyle = 'rgba(25,20,15,.53)';
    g.stroke();
    g.fillStyle = i % 3 ? 'rgba(123,117,101,.52)' : 'rgba(105,102,88,.56)';
    g.fill();
    g.clip();
    g.fillStyle = 'rgba(212,201,167,.35)';
    g.fillRect(-w, -.36, 2*w, .1);
    for (let j=0; j<90; j++) {
      g.fillStyle = rnd() < .5 ? 'rgba(53,42,31,.34)' : 'rgba(166,160,139,.37)';
      g.fillRect((rnd()-.5)*2*w,(rnd()-.5)*.8,.04+rnd()*.08,.053);
    }
    g.restore();
  }

  // Two people left the ladder headed southwest. The mud gradually wears off.
  for (const offset of [-.52,.52]) {
    for (let i=0; i<10; i++) {
      const stride = i*.68 + (offset > 0 ? .35 : 0);
      const foot = i%2 ? 1 : -1;
      const lateral = offset + foot*.14 + rnd()*.08;
      g.save();
      g.translate(11.3 - stride*.67 + lateral*.74, -26.6 + stride*.74 + lateral*.67);
      g.rotate(.73 + foot*.09 + (rnd()-.5)*.17);
      g.globalAlpha = .83 - .065*i;
      g.fillStyle = '#2a2019';
      g.fillRect(-.1,-.23,.2,.12);
      g.fillRect(-.115,-.035,.23,.19);
      g.fillRect(-.078,.15,.156,.065);
      g.fillStyle = '#705137';
      g.fillRect(-.115,.046,.23,.04);
      for(let j=0; j<4; j++) g.fillRect(rnd()*.37-.19,rnd()*.5-.25,.046,.05);
      g.restore();
    }
  }
  g.restore();
}
