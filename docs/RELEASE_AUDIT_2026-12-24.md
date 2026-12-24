# Experimental release audit — December 24, 2026

Scope: the cumulative reviewed local game candidate based on `d28ddbd`, for branch `experiment/area` only. This is not a release to main, feature/env-bundle, or production; Nexus Engine remains standalone.

## Independent review

Six reviewers examined the actual candidate, with targeted tests and staged real-browser checks. Their work covered:

- **Chapter 1 and objectives:** 126 targeted post-fix tests; found and fixed the legacy rope guidance and city reload guidance defects.
- **Combat:** 193 targeted tests and a combined actual boss/parasite/toxin/melee simulation. A defensive unarmed two-plate policy survived a genuine five-member wave, confirmed wounds and toxin exposure; skilled policies can interrupt the recovery before the wave spawns. These are scripted control simulations, not human difficulty certification.
- **Performance/rendering:** 106 focused tests. Found a costly synchronous parasite-rig construction on first combat release and moved construction into the encounter's loading phase. A Node CPU-only comparison measured worst spawn-update wall time falling from roughly 0.49–1.03 seconds to 1.53 ms, with five active creatures still using 105 meshes and 28,308 triangles. Six off-scene pooled rigs (two of each variant) preserve subsequent variant choice; only five may be active. This does not establish browser/device FPS.
- **Art and physical contact:** real production-geometry tests and existing native rendered captures; corrected the shore contact envelope over the inland section of the pier to match its actual geometry. Existing art limitations are recorded below.
- **Save/deployment integrity:** 116 targeted tests, 4 offline launcher tests, 3 resource tests; no Nexus code, missing literal relative modules, unexpected credentials or external phase-track dependencies. Development-only reviews and root design metadata excluded from Vercel runtime deployment, retained in Git.
- **Browser/accessibility:** actual no-save title and mobile settings touch/keyboard input verified. Staged normal Continue and keyboard motion passed without page errors; both touch and keyboard changed zoom and the persisted value survived Continue. A real hybrid-touch chart tap-target issue was identified, corrected and verified by ten isolated Chromium layout cases (narrow/fine and coarse-touch viewports). The staged game playcheck is distinct from continuous fresh-save acceptance.

## Fixed release-review defects

1. Older saves searching for a rope now route outside the tower to the actual utility shed door; once inside, the inspection target identifies the rope itself.
2. A saved city approach that reloads before the figure is reacquired now routes to the already-known square rather than an obsolete last-seen marker. It does not grant new evidence or reveal an unseen actor.
3. The pier's entire authored deck, including the four-metre inland section, uses board contact rather than sand tracks. Geometry remains unchanged.
4. Parasite rigs prebuilt and pooled during encounter loading; physical wave count, variant order, attack rules and reset semantics remain intact.
5. Development markdown and review documents removed from deployed runtime file set, not removed from version control.
6. Chart header controls now receive 44px minimum touch hit targets on narrow and coarse/any-coarse-pointer viewports; wide mouse-only layouts remain compact.
7. Refined actual parasite joint poses without changing mesh count. A 936-pose transformed-vertex sweep found +0.006m minimum floor clearance after correction instead of up to 0.168m terrain penetration, while keeping the stagger visibly lowered/tilted. Node-only steady five-creature pose median was 0.096ms in the review, not a mobile FPS measurement.

## Acceptance boundaries

The build is a playable experimental iteration, not a complete normal-speed human Chapter 1 playthrough or a final production release. The roll source sprite still has edge clipping in some frames; the city lamp/foreground building art and eight-direction paired character interaction remain subject to visual author review. Native city building shadows depend on quality tier. No universal real-phone/PC frame-rate guarantee, full mixed-audio listening evaluation, or human completion of the complete optional fight is asserted. Previously verified live keyboard control, physical encounter launch/landing and actual owner-supplied phase audio playback remain separate evidence.

Final integrated release validation: **1,437/1,437 Node tests and 4/4 offline launcher tests passed** on the frozen functional candidate. The full staged live UI run recorded zero page/request errors; the earlier live sandbox, pond leap/landing and audio-clock playback checks remain valid targeted evidence. The hidden entrance is not identified here.
