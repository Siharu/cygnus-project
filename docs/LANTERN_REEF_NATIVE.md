# Lantern Reef — native map 26 candidate
Base: 6698d12326973bbd61b2d1cb0016dc05a7c04b94. All edits are isolated; no remote push or real save data modified.

## Apply
Review `reef-map26-integration.patch` and run `git apply --check` against matching experimental branch. Apply only after backing up/committing local work. The island expansion candidate edits drift/layout.js and its art, not this patch; preserve its map17 bounds and reserve gates. If root has main.js/env/route changes, reconcile context manually or three-way against the same base, not force. Roll back by reverting only this integration commit, or reverse the patch on a clean matching checkout (`git apply -R --check` first).

## Identity / route
* Map 26 origin 27000, bounds ±56, playable radius 54. Island map17's natural gate (18000,18101) ⇄ reef surface return beneath the ruined pier (27000,27043); arrivals (27000,27045.65) and (18000,18103.65).
* cityCall gate; active unescaped pursuit blocks entry. Natural direct travel cannot bypass physical proximity or shallow return. Developer catalog supports 26; normal save restoration always recovers open water/full local oxygen. Map25 gallery art/metadata is reserved, deliberately not an interactive exit. No map24/25 registration, no new endings.
* C (rebindable existing crouch action) toggles depth; dedicated accessible depth button shows metres and O₂. Walking movement reused at swim speed; land attack, sprint, roll, crouch, rest and companions suppressed; native submerged avatar, own contact shadow, native fish/marine life and seabed. Seabed O₂ drains over 92 simulation seconds; depletion causes rise, no permanent injury or special save format. Ordinary survival still follows world.
* Native assets: exact extracted Codex reef face atlas, marine.js and swimmer.js; geometry, camera, fog, collision, per-instance school patterns, caustics, layered native renderer are additional implementation. No map images/Canvas2D fullscreen scene. Native rock/seabed geometry remains 3D; imported Codex eight-view wreck, pier, arch and landmark art is now rooted in the same physical coordinate system.
* Reef map labels now save/export, chart, receiver (no link), environment and developer catalog registered. Node route tests demonstrate physical coordinates and save retention. Main game replay uses isolated browser localStorage fixture only.
* Dedicated underwater audio/precise diving animation beyond the recovered swim rig, additional cave and story scripting, device validation, continuous no-fixture playthrough, deeper art refinement remain future passes.

## Combined local integration
Integrated on ceeba24 (shared grass, expanded native island and recovered village/flower basin). Preserved island elevation, authored approach anchors, village camera and intro POV; depth HUD moved to lower-right to avoid the world interaction prompt. Map17 is 372×372; map26 remains the only new reef exit. Maps 24/25 cave entrances remain intentionally unregistered. No remote push.
