// The experiment/area renderer was authored against r128's numerical RGB
// colors and artistic (non-physical) light intensities. Keep those semantics
// during the engine upgrade so the existing palette, exposure and final
// screen shader are still meaningful. Remove only after a deliberate regrade.
//
// r187 no longer offers WebGLRenderer.useLegacyLights, so isolate the
// equivalent legacy light transfer functions here instead of rescaling every
// dynamic lamp and light keyframe. This does not modify the vendored files.
// New work can migrate to a physically based pipeline in a separate pass.
export function installLegacyLighting(T) {
  if (T.REVISION !== '187') throw new Error('Legacy lighting contract requires Three.js r187');
  const chunks = T.ShaderChunk;
  const marker = '// CYGNUS_LEGACY_LIGHTING';
  if (chunks.lights_pars_begin.includes(marker)) return;
  const replace = (src, search, replacement) => {
    if (!src.includes(search)) throw new Error('r187 lighting compatibility anchor missing: ' + search);
    return src.replace(search, replacement);
  };
  let glsl = chunks.lights_pars_begin;
  // r128 multiplies all direct and indirect light contributions by PI to
  // cancel Lambert/Phong/PBR's reciprocal PI and preserve the old intensities.
  // The light-probe path already produces irradiance, so leave it untouched.
  glsl = replace(glsl, 'vec3 irradiance = ambientLightColor;', 'vec3 irradiance = ambientLightColor * PI;');
  glsl = replace(glsl, 'vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );',
    'vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight ) * PI;');
  glsl = replace(glsl, 'light.color = directionalLight.color;', 'light.color = directionalLight.color * PI;');
  glsl = replace(glsl, 'light.color = pointLight.color;', 'light.color = pointLight.color * PI;');
  glsl = replace(glsl, 'light.color = spotLight.color * spotAttenuation;', 'light.color = spotLight.color * spotAttenuation * PI;');
  // r128 used finite-radius power falloff, not inverse-square attenuation.
  // Finite cutoff prevents station lights bleeding over distant scenery.
  const modernBody = /float getDistanceAttenuation\( const in float lightDistance, const in float cutoffDistance, const in float decayExponent \) \{[\s\S]*?\n\}/;
  const match = glsl.match(modernBody);
  if (!match) throw new Error('r187 distance attenuation function not found');
  glsl = replace(glsl, match[0], `float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
    if ( cutoffDistance > 0.0 && decayExponent > 0.0 ) {
      return pow( saturate( 1.0 - lightDistance / cutoffDistance ), decayExponent );
    }
    return 1.0;
  }`);
  chunks.lights_pars_begin = marker + '\n' + glsl;
  // Hex literals and RGB(t) values throughout the game are already authored
  // as numerical display RGB, not values requiring another sRGB conversion.
  // Texture decoding remains explicitly controlled by texture.colorSpace.
  T.ColorManagement.enabled = false;
}
