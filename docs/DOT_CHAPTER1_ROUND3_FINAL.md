# Third-round gameplay reviewer corrections

Experimental branch only. Parent 63edd55 is the approved native field guide/HUD,
interaction focus, control and companion audio build. Do not merge into other
branches.

## Independent live review on the parent
- Mobile, staged cottage: 8/8 real touch checks, table prompt, record, Next,
  actual exterior exit; no browser errors. Hold crouch works; tap correctly
  refuses a roll in a safe area.
- Staged shed crate: two actual native reach sequences, visible food and water
  prop identities, exactly one of each in bag, no duplication. Shu held,
  lowered, and met flag committed after real ground restore. Real WAV requests
  and running context verified; not speaker listening.
- Natural route from genuine saved progress: all four clues and HQ handover
  previously witnessed; resumed, exited normally, natural bark, shed entry,
  collar read, Let Bimo out, objective advanced Follow Bimo and normal autosave
  preserved progress. The earlier harness interrupted auto-approach; corrected
  real replay passed without code changes.
- Staged pre-stranger city: real approach, visible choice buttons, Watch accepted,
  no ground wedge. Separate staged chase-tail: real run across tree line then
  to rope, actual E loaded Overlook rope-climb. Full ascent/the escaped flag and
  earlier natural chase trigger are not witnessed.

## Corrections
1. Present Shu at her actual release ground position for the rest of that depot
   visit, rather than removing her at the first post-lowering frame. Transient
   presence clears on departure, recruitment, restore or developer reset. Existing
   base interactions and canonical flags/saves unchanged. Do not restart the
   pen-hiding voice merely because the retained cat is pinned.
2. The actual stranger sprite had been clipped by the top of the 480×270
   viewport on choice. Defer the modal until the real camera-facing sprite
   quad is within the camera, preserving world line of sight, existing sighted
   evidence, selection and encounter simulation. Independent source audit: 21
   view/zoom configurations, 420/420 legal angular approaches continue to have
   a collision-clear framed sightline.
3. The actual pursuit return briefly sets map 3 before completing the upward
   rope action. Objective incorrectly said Return to the city. It now retains
   Survive / Climb back up to the overlook on that active return rope; genuine
   off-rope interrupted encounter recovery is unchanged.

## Verification on this correction
**1,599/1,599 Node tests passed**, no failures or skips; combined focused
suite 40/40. Actual local staged Shu recheck: genuine lift, collar, lower,
shuMet and 30 successive post-release render samples visible with native
shadow and steady grounded actor position; later normal companion menu opened.
No duplicate pen cue. Camera actual staged retry restored city without browser
errors but software rendering advanced only 0.82 m before movement timeout,
so corrected choice framing is source-verified, not visually certified.
Upward rope guidance correction is source-regression-tested; the original
contradictory text was witnessed live.

Remaining: full continuous natural Chapter 1 beyond Bimo release (scout, depot,
perimeter, rope/city disappearance/pursuit and return), staged full ascent
completion, native signature conversion of existing legacy dynamically solved
Shu carry, actual dog greeting/pet completion and real hardware acceptance.
No whole-game certification. The proposed crimson route cue is separate,
not part of this revision.
