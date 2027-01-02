# World lighting dependency consolidation
Base: f960da434628aa86891f6e0ce278049e93c0e813 (latest local checkpoint).
Scope: requested local game-file overlap audit and first source consolidation.
No changes to story, maps, sprites, collision, save, UI or protected remote branches.

## New single owner
`src/env/world_lighting.js` — canonical runtime world frame, directional source
rotations, calibrated solar/lunar direct energies, shared macro transmittance,
day/sky value, source handoff, source selection and GLSL irradiance. This is
one file deliberately, not a monolithic renderer/weather engine. `ENV` aliases
the same source objects; it does not calculate a second light budget.
`world_irradiance.js` is a one-line compatibility re-export, not duplicate GLSL.

`day_night.js` remains the astronomical clock/sky palette author. Its old
sunI/legacy palette fields are not deleted because unconverted legacy
materials still depend on them. Never sample those fields as a second source
when the live WorldLight frame is available.

| File / owner | Overlap or bug found | This migration | Remains |
|---|---|---|---|
| env.js, light.js | ENV rotated key, separate raw TOD and clamped body direction; weather re-gate; legacy handoff zenith | WorldLight aliases, actual sky body direction, source energy fades; no phantom directional lunar floor; no lightning converted to directional sun | Hemisphere and authored material gain calibration still local; physical light units/HDR migration |
| actor_surface_light.js, meadow_plant_light.js | Actor raw TOD, own bright fill/direct floor and duplicated meadow weather math | Both consume frame, actor silhouette relief and shared irradiance outdoor, cover fallback only without geometry shadows; lunar response; legacy sprite frames intact | Authored per-frame normal/depth maps, actual shadow-edge walk and multi-map art approval |
| village_terrain.js, meadow_light.js, village_meadow_landscape.js | Separate raw directions/day gate/ridge shadow formula | One frame source direction, strength, skyDay and moon input; actual blade/ridge normal and prior crown data unchanged | Billboard materials and explicit receiver-mask migration |
| deepwood_natural_light.js, deepwood.js, secret_lighting.js | Own sun/moon weather/direct formulas; hardcoded map rotation | Frame solar/lunar power and direction; canopy key same; retain albedo/ambient calibration and intentional secret threat | Cross-map calibrated sky fill, weather reaction/pixel normal assets |
| tide/lighting.js, tide/shore.js, drift/build.js, drift/ship.js | Hardcoded yaw, unweathered moon/old cast | Frame directions and phase-dependent source energy; same frame routed from main | Painted water optics/true reflections; ship sailing/wake |
| drift/reef_native.js | Shared map yaw=0, local π and group-offset fixed light target | Same world frame zero-yaw reef basis; local directional target parented to owning group, direction/intensity follow frame | Subsurface/caustic optics and local hemisphere target tuning |
| field.js, rainroad.js, cliff.js, embankment.js, day_canopy_shadow.js | Second ephemeris rotation and cast attenuation | Live frame explicitly routed from main; existing legacy standalone fallback retained | Separate shadow maps, caster deformation, cloud visibility |
| window_sunlight.js | Sun-only aperture and weather repeated after ENV intensity | Active body and single macro transmission, aperture geometry/explicit local cloud pass still apply; cool lunar key | Shared portal volumes, exterior ray-blockers, local cloud coordinates, lamp/shade integration |
| main.js, geometry_sun.js | Screen-half key tint and re-lighting native receiver | Removed screen-side direct; geometry pass does not re-add native direct; recognizes existing receiver marker without map gating; ownership not keyed to perspective | Explicit receiver ID/mask replacing alpha marker; source-only cloud shadows and complete contact/dynamic cast integration |

## Design limits
This first migration consolidates source direction, sun/moon/weather energy,
and selected receiver wiring; **not** full universal visual acceptance. World
scatter, painted reflection, wind deformation, B8 sprite reaction, rain-drop
collision, wetness materials and bloom/HDR are separately responsible systems.
Do not put their entire implementation into world_lighting.js; they should
consume the shared world state and register stable world-space receivers.
Legacy painted materials are not magically given normals by changing the key.

## Validation
New runtime test sweeps 25 registered map profiles × 144 clock samples ×
4 weather conditions × 4 phases = 57,600 source/actor/foliage/light directions;
asserts dot > .999999, no below-horizon direct, no new-moon direct, no fake
zenith handoff, single macro weather gate, shared Deepwood and shore runtime
directions and event color. Existing source suite and controlled native
renders are separate acceptance levels. Previous protected environment test
now admits only the explicit requested source refactor; original atmosphere,
weather, exposure and story portions remain protected.
