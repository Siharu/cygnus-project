// World-depth HD-2D lens. This only affects the post lens, not terrain
// geometry, material resolution, colors, UI or camera navigation.
export const FOCUS_PLANE = Object.freeze({
  nearStart: 7.0, nearEnd: 20.0, farStart: 6.5, farEnd: 18.5,
  nearStrength: .50, farStrength: .72, mediumRadius: 6.0, highRadius: 8.5,
});

export function depthFocusTier({tier, calm, reducedMotion, motionEnabled = true,
  zoom = 1, cinematic = false, outdoor = true, suspended = false} = {}) {
  if (!outdoor) return 0; // rooms retain their authored lens treatment
  if (calm || reducedMotion || !motionEnabled || cinematic || suspended ||
    zoom >= 1.2 || !(tier >= 1)) return -1;
  return tier >= 2 ? 2 : 1;
}

// The camera is an OrthographicCamera with an optional perspective
// projection override. Its projected sprite center is correct for either.
export function writeFocusAnchor(out, projected, depthRange) {
  if (!Number.isFinite(projected.x) || !Number.isFinite(projected.y) ||
    !Number.isFinite(projected.z) || !Number.isFinite(depthRange) ||
    !(depthRange > 0) || Math.abs(projected.z) > 1 ||
    Math.abs(projected.x) > 1.15 || Math.abs(projected.y) > 1.15) {
    out.set(0, 0, 0, 0);
    return false;
  }
  out.set(projected.x*.5+.5, projected.y*.5+.5, projected.z*.5+.5, depthRange);
  return true;
}
