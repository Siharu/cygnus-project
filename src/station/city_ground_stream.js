// Fill the visible footprint before the first frame at a restored/teleported
// position. Ordinary movement retains the existing one-chunk-per-frame budget.
export function createCityGroundStreamPolicy(chunkSize=32) {
  let previous=null;
  return {
    invalidate(){previous=null;},
    request(x,z,reach){
      const relocated=!previous||Math.hypot(x-previous.x,z-previous.z)>=chunkSize;
      previous={x,z,reach};
      return {x,z,reach,budget:relocated?Infinity:1};
    }
  };
}
