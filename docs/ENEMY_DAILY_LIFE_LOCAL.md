# Local daily-life candidate — January 1
Base: portable ship/Backrooms checkpoint 6c4deb0. Experimental local only. No GitHub push.

## Behavior
Each of the 16 ordinary land species has an explicit four-period schedule. Spawn ID seeds the personality, energy, curiosity, caution, social drive, clock offset, activity duration and choices. Activity selection never receives player coordinates. Existing special Ghuul/aquatic sightings, authored story actors, time eligibility, spawn IDs, attack hit frames and safe zones remain authoritative. Optional shop contact retains a stationary watch routine.

- Skoth: observes, rests, prowls; watched freeze remains.
- Jawie: listens, rests, local pack rendezvous, ranges at night; pursuing packmates approach their own noisy estimate on different sides; actual hearing-only warning and attacks repaired.
- Bloater: slower resting and listening, bounded roaming; scream/burst preserved.
- Blind: listening and bounded range based on hearing. Deaf: visual surveying and rounds. Crippled: shortened rest/range pattern, existing locomotion.
- White: night edge patrol and prowling; avoids lamp pools. Noire: night shadow rounds and folding; no daylight activation. Glowbub: follows working light, existing unanchored behavior. Oldbones: slow territorial circuit, not added to any normal map.
- Strayed: Think surveys, Talk seeks nearby Strayed and makes rounds, Trick observes, Build returns to its work anchor, See watches, Glitch pauses irregularly. Existing encounter and faction/hostility logic still overrides routine.
- Weather: ordinary heavy rain may send a creature to verified nearby canopy/roof cover; if cover is unavailable it rests locally. Black rain suspends ordinary habits where calm behavior applies. 
- Local encounter memory: alarm and last danger location from the creature's own actual experience; no hidden player location and no cross-save persistence claim.
- Active-map actors beyond visible cap get staggered coarse daily movement when safely far from the player. Unloaded maps select current-hour routines when revisited; not a fully simulated world away from loaded geometry.
- Local collision route uses existing spatially bucketed A* and expanded footprint tests, cached bounded waypoints, safe-zone and light guards. Local pack rendezvous goals are spaced; daily motion refuses to close into another visible body. Previously authored animations are used; no new feeding/prey, sleeping, construction-object or bespoke locomotion assets in this pass.

## Verification
Pure policy: accelerated day for all 16 profiles, repeatable but distinct per Actor ID, cover lookup, safe geometry, danger memory, sound warning, flank slots and black-rain stillness. Actual native actor update is also exercised with real Three objects and texture-decoding shims: two Jawies, Skoth and Build run throughout an accelerated day without player contact, and the real Jawie engine starts a normal committed swing and damages a fixture target after hearing its footsteps. Existing contact, safe-zone, pursuit and developer tests remain intact.

Staged production browser save in isolated Chromium: scenario at city crossing (0,1050), existing developer controls spawn two Jawies, Build and Skoth. Stationary player observation at manual 12:00 / 18:30 / 23:00 / 07:00 rain. No enemy alert or position edited in that run. First pass found a rally spacing issue, so the later variant uses stable rendezvous slots and collision-aware separation. Browser screenshots not a continuous natural 24-hour playthrough; software renderer runs far below real-device FPS. Audio/physical devices, every species in actual gameplay, full story traversal, off-map simulation and advanced prey/feeding ecology remain open. Unaccounted bosses are not part of this generic layer and require bespoke scripts.
