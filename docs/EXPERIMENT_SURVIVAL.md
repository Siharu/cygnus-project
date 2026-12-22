# Experimental survival loop

**Branch only: `experiment/area`. Do not merge or transfer to the active game branches.**

The Drifter is a trained survivor six months after the novel's events. Hunger and thirst should require occasional planning rather than constant micromanagement. The clock, not real-world wall time, measures deprivation.

| Source | Playable interaction | Limit |
|---|---|---|
| Maintenance depot | Take one sealed ration from the former four operators' stock | 24 portions total (12 tins, 8 cracker packs, 4 dried fruit packs); stock is persistent |
| Water tower | Fill a bottle from the surviving drinking-water outlet | 48 draws total; must drink from inventory |
| Silvan river | Cast the bank rod, stay near it, wait for a bite, reel within the window | Two catches shared between banks per in-game day; raw fish requires cooking |
| Cottage stove | Cook a caught fish, or eat a carried ration | Consumes an existing ingredient; never creates food from nothing |
| Bimo | Scout an area and recover supplies | Two supply sweeps per area, then scouting only |

A successful pickup into the bag is required before a ration, water draw or catch is deducted.
Items and depleted counts survive save/load. Fishing requires a new cast after leaving or
reloading. Both food and water have independent deprivation clocks; collecting an item does
not reset either one, consuming a serving does. Hunger: 168 game hours. Thirst: 72 game hours.
At the limit, the Drifter temporarily blacks out where he is, wakes exhausted, and can continue
toward supplies. If the deprivation remains, collapse can recur after another six game hours.

The early warning is a first-person line from the Drifter, not an instruction to the player.
No new narrative explanation or hostile creature is introduced by this survival experiment.

## Validation

- `node --test --test-concurrency=1 tests/*.test.mjs`
- Browser check: start with an experimental save, walk to the depot stock and tower pump, draw and consume water separately, fish at the Silvan bank, cook at the cottage, and test threshold crossing and recovery.
- Verify paused screens do not advance the world clock or create resource restocks.
