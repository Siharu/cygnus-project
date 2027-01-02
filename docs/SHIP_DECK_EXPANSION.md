# East Passage — connected deck candidate

Base: experiment/map-integration a97ca20be6081e93d8a46e3dd6fa65fd2af78a2a. Includes the earlier unpushed East Passage integration and full-wall/art pass. No modifications to main or feature/env-bundle. A Different Sky / Kraken's Paw operated, unnamed, empty vessel. Original six clue texts and keys remain unchanged, now located in the physically appropriate rooms.

## Runtime topology
- Map 14: original weather deck, fitted hull at sea, physical cargo hatches, anchor winch, boat stations and marine fittings. Tender return to city and existing island route retained.
- Map 15: Main deck enclosed crew quarters: three two-tier bunk cabins, galley, provisions, washroom, laundry, medical room, mess and stair lobby. 27 × 12 m aft footprint, not the obsolete 45 × 26 m single cutaway.
- Map 18: officers' deck, captain, chief/officers, office, washroom, linen store and lobby, two exposed boat stations.
- Map 19: bridge, wheelhouse with transparent framed panes, chart/radio bay, bridge wings, ladder landing.
- Map 20: radar roof. Actual lower ship and ocean visible at physical elevation.
- Map 21: machinery deck, steering gear, recessed primary engine, generators, control and workshop.
- Map 22: two connected open cargo holds, ribbed side and end walls, sparse freight.
- Map 23: elevated inspection catwalk, physical open treads and supports, hold floor below.

Travel graph is bidirectional with paired safe landings. Outbound city routes still require HQ city debrief and no active chase. Ship passage routing and map IDs do not conflict with village 10, Low Water 12, Listening Field 13, East Siding 16 or island 17. No new enemy, ending, crew, or story trigger. Region save migration marks this particular deck layout and safely relocates obsolete pre-expansion map15 positions while preserving clues and progress. All decks remain ordinary loaded regions, not simultaneously simulated vertical physical levels; stairs use validated map transitions. The deck chart entries are discovery-gated schematic views, not separate islands.

## Art and performance
- Three texture objects shared lazily by all ship decks; 140 maritime faces in new nearest-filtered atlas; all 28 source families used as actual matte/UV surfaces or a fitted section of existing physical geometry. Do not assume all five directions are rendered individually on articulated stair/crane components. Original fitted hull, ship atlas, bulkhead cutaway, code-native lighting palette preserved.
- True physical bridge glass, separate full-height cutaway walls, metal roof/engine/holds, narrow grating, visible below-deck supports and engine pit. No flat AI map background.
- The existing five-view art and authored native primitives are the first playable dressing pass. The master art plan's 73 not-yet-drawn new five-view families, 10 tile/decal families, additional target quantities, many movable prop states and final detail are not claimed finished. Dedicated art and scene polish remain. Inspect against the user's approved style before publishing.
- Native ship sea uses shared existing tide/water shader; reduced tessellation for ship scenes. Standalone sailing preview is a separate render of the same updated ship geometry with preview sea/sky/wake and actual translation; it is not a recorded playable voyage and is not inserted as a story cinematic. No new sailing mechanic is enabled merely by boarding the vessel.

## Acceptance
- Full source suite and focused deck tests cover graph restrictions, per-map save/region/chart/environment registration, exact previous flags, native collision BFS to every clue/exit/arrival and all 24 enclosed rooms plus four wing/boat-station regions, no principal fixture footprint overlaps, atlas bounds and transparent bridge glass. Source tests are not hardware performance validation.
- Browser checks use a staged ordinary save with chapter debrief complete, production travel() plus QA repositioning for camera shots. They do not constitute a fresh organic playthrough from Chapter 1. Do not conflate native renders with independently completed player routes.
