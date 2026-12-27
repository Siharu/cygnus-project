# Exterior weather and lighting

This change targets Siharu/cygnus-project experiment/area at 82f2ca1. It does not include the separate developer diagnostics changes.

## Map setup

Register the map and its world bounds in MAP_ENV as usual. Give the zone the following properties as needed. All dimensions are world metres. Existing sprite lists and roof atlases remain supported.

```js
const zone = {
  elev(x,z) { return .1*x },
  waterAt(x,z) { return x<0 ? .25 : null },
  environmentRevision: 0,
  environmentObjects: [
    {kind:'solid', x:2,z:0,rx:1,rz:1,height:2},
    {kind:'awning', x:4,z:0,rx:1,rz:2,height:3},
    {kind:'canopy', x:7,z:0,rx:2,rz:2,height:5,cover:.6}
  ],
  environmentLights: [
    {x:4,y:2,z:2,cc:[1,.65,.4],R:10,renderI:1}
  ]
}
```

Use half extents rx and rz. Height is relative to the floor at the centre. Only solid volumes block horizontal light. Canopies use radial falloff. Awnings preserve open air below them. For rigid artwork with a registered geometry shadow, set nativeShadow to true on its footprint. Other solid descriptors use bounded box proxies. Keep the existing geometry atlas for detailed, sloped roofs. Sprite userData.environment accepts a world-space footprint. Batched cards can be exposed through environmentCards. Increment environmentRevision after changing a static footprint. Moving actors still use dynamic shadow registration. Do not rebuild a map every animation frame.

Lights use linear colour and renderI after power, time of day and blackout. Setting it to zero suppresses scatter and extra cast shadows. Map authors still supply the fixture, its illumination material and its on/off policy. For new materials use groundUniforms and GROUND_AIR_GLSL, with groundWater(worldXZ) for film, saturation and local throughfall. Use AIR_COVER_GLSL alone for airCover(worldPosition,groundY) on water. Preserve intentional indoor, cave and encounter overrides.

## Verification

Run `node --test tests/environment_receivers.test.mjs`. Serve the game root locally and open `/tests/weather_receivers.html` for a WebGL smoke scene. This scene forces all precipitation passes for shader checks. It is separate from the story.

Seven focused Node tests passed. Mesa GLES 3 compiled and linked the four weather programs and isolated ground and shadow programs with test harness declarations. The shadow test uses a recording renderer. Full-game rendering and browser smoke tests remain unverified. Review rain at the command post, a Silvan bridge and the Rain Road cabin. Check Deepwood during rain and drying, city lamp blackout, destroyed props, indoor transitions, save/continue and mobile frame times before promotion.

## Limits

One active grid uses at most 384 by 384 RGBA float cells, about 2.25 MiB each on CPU and GPU in addition to existing roof maps. Small props can fall between cells. One contact and ceiling per column cannot represent stacked interiors. The grid uses static approximations for painted sprites and bounded ray samples for lighting. Narrow obstructions may leak. Rain uses slant tests while gameplay cover is vertical. Deepwood pools use a tinted surface approximation. Existing custom shaders, collision and scripted lights still need their own explicit material or geometry registration. The simulation saves surface moisture, pond, canopy water and disturbance. Visual animation phases and climate transients are not serialized.
