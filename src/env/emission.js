// Point-spread profile baked once for additive lamp, window and beacon sprites.
// Two soft scales model the bright core and wider scatter without reading scene RGB.
export function emissionFalloff(r) {
  if (r >= 1) return 0;
  const d = r*r;
  return (.56*Math.exp(-18*d) + .44*Math.exp(-3*d)) * (1-d*d)**2;
}

export function createEmissionMap(T) {
  const n = 96, bytes = new Uint8Array(n*n*4);
  for (let y=0; y<n; y++) for (let x=0; x<n; x++) {
    const i = 4*(y*n+x);
    const r = Math.hypot(2*x+1-n,2*y+1-n)/n;
    bytes[i] = bytes[i+1] = bytes[i+2] = 255;
    bytes[i+3] = Math.round(255*emissionFalloff(r));
  }
  const texture = new T.DataTexture(bytes,n,n,T.RGBAFormat);
  texture.minFilter = texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
