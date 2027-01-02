# East Passage compatibility review candidate

Base: a97ca20be6081e93d8a46e3dd6fa65fd2af78a2a (experiment/map-integration).
Input: Codex's unpublished East-Passage-Kit.zip from 2026-12-31, targeting
cb83de649cfd2fbfa4194f90be6055d6b67711aa.
No upstream or protected branch was modified.

Map 14: unnamed ship outer deck, (14500,14500)
Map 15: ship below-deck cutaway, (16000,16000)
Map 16: East Siding, (17000,17000)
Map 17: uncharted island, (18000,18000)
Village 10, Low Water 12, Listening Field 13, optional encounter 9 unchanged.
City rail/tender routes require the city report and cannot be used to escape
the active Chapter 1 chase. Existing Listening Field final barrier remains
closed. Save v5, explicit map layout and old-save handling retained. New
regions have separate bounds and environment, chart, dev-area and save labels.
Below-deck is roofed; exterior weather and shaft overlays disabled, cutaway
background stays dark. It is a single separate layout, not six implemented
real interior room scenes. No new combat enemies or underground area invented.

The original ship geometry is preserved. This review swaps in
assets/game/drift/ship_panels_native.png using the original UV tile index.
The atlas reuses native game material pigment/wood/metal and preserves the
Kraken’s Paw emblem. Independently rendered new marine prop sprites are not
placed in this patch; inspect the Native-Ship-Sprite-Kit before selecting
locations and collision dimensions. Current Drifter and all action sheets
remain unchanged; Codex's newer idle expression sheet has not been swapped.

Source suite: 1634/1634 before the final below-deck background-only fix.
Focused tests passed after that change; source regression and native browser
proof are provided in the review files. Stage tests invoke production travel
using QA checkpoints; they are not a continuous fresh gameplay run.
The island/ship code is a candidate: require real manual playthrough,
collision/occlusion and interior presentation review, mobile budgets, weather
and lighting verification before any merge. The island is surface-only, with
no approved underground or story expansion yet.
