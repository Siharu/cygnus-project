# Silvan and Rain Road — experimental field loop

**Experimental only. Keep all changes on `experiment/area`. Never merge into the active branches.**

The world remains atmospheric and quiet. Silvan and Rain Road are intersections, not new narrative chapters, as described in `A_DIFFERENT_SKY_STORY_v0.3.md`. The earlier Rain Road plan calls for a lit hut beneath the canopy and the first practical black-rain refuge.

## Reasons to revisit Silvan

- Two fishing banks still share a two-fish daily limit.
- Eight forage patches sit on the actual trail: three berry bushes (two-day regrowth), two old fruit trees (four days), three known edible mushroom patches (three days). Each yields one serving and visibly depletes until regrowth. Collected fruit/berries are edible; raw mushrooms must be cooked. No harvest regenerates just because the player leaves or reloads. These regrowth timings are internal simulation values, never player-facing predictions or countdowns. The Drifter observes only whether anything is ready to gather.
- The existing abandoned forestry camp has a raised tarp and cot. Time spent under it allows drying/warming. Two dry kindling gathers per day support cooking an already-caught fish or harvested mushrooms over the fire; heavy rain prevents lighting, and cooking cannot generate food from nothing.
- Existing squirrels, birds, frogs, moths, butterflies and fish remain. Foxes and hares are shy, non-hostile wildlife, and follow sampled safe routes clear of the river and solid trees. The Drifter can make optional wildlife observations in the Logbook.

## Reading the trail

The main dirt path is wider and brighter against the forest floor, following its real three bridge crossings. Weathered signs indicate the Meadow/Station entrance, the east exit to Rain Road and dry side paths toward the forestry camp and fishing banks. No signs expose forage locations. A selected field-compass destination follows the trail and actual crossings; its distance reflects the walkable route, not a straight line over the river. The story marker uses the same safe waypoints. There is no additional permanent navigation HUD.

## Rain Road's lit cabin

The original hut site is a native-textured structure on a timber stilt deck with a walkway from the road. The player can enter a compact, lit refuge, rest in the dry, take one tin and one water bottle (persistent finite supplies), examine the shelter's simple logbook and return to the road. Saving inside restores the Drifter safely at the porch, following the legacy station-interior resume pattern. There is no new story reveal.

Solid shelter protects from direct black rain. Sparse canopy is not enough. Rain of Obsedia remains unexplained; observations are only recorded as direct exposure if the Drifter is actually exposed.

## Load performance

During section travel the opaque loader now suspends world simulation/rendering until the destination has finished building, while yielding frames for loading progress. The scene resumes behind the overlay before the fade. The map/terrain art settings remain unchanged.

## Review

Run `node --test --test-concurrency=1 tests/*.test.mjs`. Use in-game interactions to verify forage pickup and depleted state, camp kindling and food preparation, wildlife sightings, cabin entry and return, dry shelter in black rain, and saved supply state. Hardware and performance review remain distinct from automated unit tests.
