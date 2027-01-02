# Direct light correction (visual review candidate)

Owner rejected the previous native depth-relighting pass: it mostly darkened
the architecture instead of producing the warm highlights and distinct cooler
shadows visible in Codex's offshore before/after study.

The prior render compounded an extremely low sprite ambient multiplier, root
darkening, native shoreline projected shadow, light-depth post shadow and
additional post chromatic shadow. This update keeps painted art and actual
occlusion, but separates the energy budget:

* `src/env/direct_irradiance.js` is a shared directional sun / ambient sky
  response for physical/painted receivers; a lit face adds warm direct energy,
  and the shade retains cooler sky illumination. Weather and solar altitude
  govern the response. Both JS test reference and GLSL use the same constants.
* Imported directional sprites reconstruct normals from Codex's real paired
  depth atlas and trace a short soft relief ray toward the actual light.
  Root detail remains, but the old blackening multiplier is removed.
* All native coastal ground materials use the same irradiance with actual
  projected alpha silhouette visibility, ground slope and wind/weather
  inputs. They declare the direct-light capability to the shared post
  renderer. The post pass no longer doubles the cast darkening/legacy
  screen-half grade on these already lit materials. Legacy exterior
  receivers still inherit actual geometry-gated solar light and shafts.
* The existing sun, moon, weather, skyline, story, UI, original palette and
  map identities are otherwise retained. The crystal island is still a
  darker mineral biome, not a copy of the green shore study.

Native 14:00 clear, same coordinate and camera as the rejected screenshot:
sampled arch top brightness increased ~40%, wooden pier top ~39%, and
open ground ~53%. The arch shadow remains dark. Native clear, 17:30 and
storm scenes render without browser errors; image comparison is staged in
the normal game rather than a standalone renderer. Golden-hour cast-shadow
softness/art direction remains an acceptance risk; this is not proof of
realistic GI, indoor aperture redesign, or every map/hardware.

No remote push: this is a local artistic review candidate.
