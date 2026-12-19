// Roll once at the end of a wet weather period, never on map entry.
export function clearsToStars(name, sunY, random = Math.random) {
  return ['rain','storm','drizzle'].includes(name) && sunY < -.2 && random() < .2;
}

function smooth(x) {
  x = Math.max(0, Math.min(1, x));
  return x*x*(3-2*x);
}

export function clearingStrength(timer, rain, cloud, sunY) {
  return smooth(timer/14) * smooth((.055-rain)/.05) *
    smooth((.56-cloud)/.38) * smooth((-.08-sunY)/.12);
}
