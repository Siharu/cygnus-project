# Daylight atmosphere iteration — experiment/area

Baseline 7d8748e (r187 rendering regression pass). Only the experimental branch.
Do not merge or promote into main or feature/env-bundle. No story, save format,
new assets, runtime network dependencies, or nighttime regrade.

## Why daylight felt flat

- The shared sky's high cirrus field had repeated comb-like elongated strips,
  especially apparent from the embankment. Lower clouds and fog lacked depth.
- The daytime screen-ray pass treated bright scenery as a possible light source.
  It had no reliable distinction between sun openings and bright ground.
- The broad ambient tint and painted isometric cards were nearly uniform; many
  perspective vegetation/ground contacts needed more separation.

## Day-only design

- High-sun clouds use broader, domain-warped irregular vapor, softer sky haze,
  shaded lower bodies, and localized silver edges. The original curved-shell
  shared density/motion and the sky/reflection shader stay coupled. Dusk and
  nighttime branches are unchanged.
- High-day cloud shadows have a more legible moving contrast under broken clouds.
  Screen shafts require actual shared-cloud openings and depth-clear sky taps;
  isometric high-day rays are localized world-space shafts, not screen radial
  streaks. Clear skies and dense overcast do not get invented shafts. Low quality
  and calm/reduced-effects settings limit the new cost.
- Painted foliage and solid cards get a modest light-side value and color
  response using the actual shared key direction, texture values and camera
  projection. A small clear-sun lit-midtone shoulder preserves deep shade,
  bright highlights, and sky instead of raising the entire image exposure.
  Atmospheric distance separation increases slightly under high daylight.
- Embankment and military base use small locally baked soft contact fields,
  and Field/Rain Road have restrained material separation. These are gated
  by actual normalized sun elevation and exclude black rain; twilight/night
  preserve the previous grade. No extra reflection render or particle budget.
  The perspective terrain contact texture is one sample per relevant daytime
  ground pixel, not another render pass.

## Verification

Actual GPU sky-only before/after checks compiled and rendered clear, broken
cloud, overcast, mist and storm. Night matched pixel-for-pixel; dusk difference
was below one byte of color quantization. In addition, all 384 baseline vs
new CPU comparisons for night, dawn/golden and dusk map looks and key-light
states (all maps, multiple weather states) were exactly equal.

Actual game Station at matching viewpoints: clear 14:00 and broken-cloud
15:00, active shadow targets and no missing resources or WebGL errors. The
broken-cloud test had a darker shaded yard and a localized bright patch, not
a strong literal shaft at that particular cloud opening. Dusk 18:27 remained
within ~0.4% of baseline mean luminance. The first clear-day iteration was
intentionally subtle; a final high-day midtone shoulder was then added.

Final source actual production map-module previews (without HUD, player,
screen post grade): embankment noon and broken clouds at 15:00, command post
noon and night. More natural sky volume, subdued ground materials, and live
water and glass captures; GL error zero. Command post nighttime screenshot
was byte-for-byte identical to baseline. The module fixtures do not measure
full-game FPS or include the game's post shafts.

Automated verification: 526/526 full Node tests passed; one additional accent-focused regression also passed, for 527 distinct Node checks. All four actual offline launcher tests passed. Syntax and diff checks were clean (531 automated checks total).

Remaining: all-map prolonged playthrough, real-GPU performance and an in-game
route showing an especially well-positioned moving sunbeam. Do not force
beams into cloudless or uniform overcast conditions merely for a screenshot.
