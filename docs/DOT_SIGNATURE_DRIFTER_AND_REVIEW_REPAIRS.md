# Signature Drifter + Chapter 1 reviewer repair pass

Experimental branch only. Source base: 9429a4328d815702a4891df12e7a5a56aadcb5e2.
No Godot or other active development branch changes.

## Approved model

John approved the lean master body with the refitted original blue shirt,
red scarf, weathered field trousers, brown boots and brown backpack. The
black/cyan shell is separate spare rain gear; its raised hood is drawn around
the hair and ears. The editable design and all native art are retained in the
signature source bundle. The normal game now loads the versioned
manifest-signature-v4.json instead of editing the previous V4.1 manifest in
place. No gameplay motor, story timing, attack duration, objective or save
schema was changed for the character.

- Reprojected original authored Blender animation sources to the approved
  21-bone lean rig, preserving the 24fps source frame counts and existing timing,
  genuine projected palm/ground sockets, receiver draw/read/stow and original
  animal sprite pages. All 28 human/hand motion layers have 6,720 native
  transparent cells; Bimo and Shu animal pages remain byte-identical.
- Each human atlas page was decoded and compared to the source RGBA before
  publishing; actual ground anchors drive the packing, no whole-sprite scaling
  or substituted head. Original B8 contact poses move by at most approximately
  1.8 native pixels at the palm; remodeled pickup and roll use regenerated
  sockets appropriate to their source skeleton. Genuine target gating and the
  original dynamic pair-view fallback remain.
- Old V4.1 files remain as an isolated rollback path; runtime lazy loading is
  unchanged. New actor atlas bytes total 14,294,690 versus 14,868,012 previous
  actor bytes (about 3.9% smaller); complete current selected pack including
  native animals is 14,468,780 bytes. See DRIFTER_SIGNATURE_ATLAS_QA.json for
  all 28 layers and tools/drifter_signature for source reproduction.
- Spare jacket variants are still DCC-ready, not a new inventory or raingear
  mechanics feature. Rendering/validating all alternative-action layers and
  equipping/stowing them through existing bag state is a separate follow-up;
  the default shirt is never silently replaced by the black jacket.

## Reviewer repairs

- Physical collision: cottage table/chair compound contact footprints adjusted,
  both bedroom access routes retained. Depot parts moved clear of engine cart.
  Ordinary interiors use shared swept collision and legal restoration; cave
  path behavior unchanged.
- Diagnostics: interior and base physical owner rows exposed (intentional joins
  exempt); canonical layout source test replaces fragile literal counting.
- PC: native actionable prompt, validated E focus, button Enter activation
  without conflicting combat; waypoint label distinguishes THROUGH GATE
  from interacting at guard booth.
- Receiver: compact layout separates lower LCD reserve text from 44px touch
  targets and enlarges close target. Stranger-specific choices use a compact
  bottom layout without editing their words. First City activation/teleport
  fills the actual position before rendering, keeping streaming budget for
  ordinary movement.
- Pickup: original relay/hub supply artwork remains as a disposable visual
  proxy until the actual nearby hand reaches it, then follows contact and
  clears on interruption. Inventory and save transaction behavior stay atomic;
  no separate collectible is created. Unsupported rope/crate/crowbar art
  remains on existing fallback, not falsely represented as solved.

## Acceptance boundaries

Focused test results are recorded separately. Three real staged low-quality
WebGL checkpoint resumes confirmed legal gate, cottage and city-shop recovery.
The source-level collision tests checked the original city intrusion seeds at
20/30/60 fps. Staged saves are not a natural end-to-end Chapter 1 playthrough.
No claim is made about device performance, all weather variants, physical
sound, enemy spawn balance or final City ground artwork. Continue with actual
unbiased player testing and the remaining reviewer findings before broad
playtest release.

## Tested integrated candidate

- 93/93 final focused regression tests passed, including real loaded manifest
  hashes, current per-frame pickup sockets, authored gameplay gesture timing,
  old V4.1 rollback data, route marker, interior sweep, painted-yard assembly,
  and receiver helpers.
- Broad test run initially reported 1,537/1,555 passes, with 18 failures.
  Two painted-yard assertions expected a five-element collider callback;
  the new sixth diagnostic owner argument was intentional. Their regression
  tests now assert both the unchanged five geometry values and exact new
  semantic owner labels; all five painted-yard tests pass. The other 16
  failures (chart sample, moisture GPU stub, session-exit harness) reproduced
  on an untouched 9429a43 worktree, including their exact test names.
- Integrated software-WebGL actual gameplay used a staged outdoor Continue
  checkpoint and real PC keyboard input. The signature idle, walk and sprint
  cells were selected; Tab opened the receiver using the signature receiver
  action and subsequently stowed it. New manifest and all nine requested
  signature atlas URLs returned HTTP 200, with zero console/page/HTTP errors.
  At 320×568, the four receiver tab buttons measured 46.75×47px and the
  reserve row sat beneath them without overlap.
- Separate staged WebGL reviewer checkpoint tests recovered both the cottage
  and city-shop blocked saves to legal positions in the same room, and the
  Station route correctly displayed THROUGH GATE. No full natural playthrough
  or hardware benchmark was conducted.
