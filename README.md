<div align="center">

# A DIFFERENT SKY

**CYGNUS SIGNAL SERIES**
*A narrative survival horror game by Haru Nexus Studio.*

*A quiet station. Four missing operators. An island that no longer matches its survey.*

**Chapter 1 · Experimental playtest · Ver. 0.0.1**

[Explore the build](#play-the-experimental-build) · [Gameplay](#in-the-field) · [Development status](#chapter-1-status)

</div>

> **Experimental branch:** This is the cumulative **experiment/map-integration** playtest (reviewed checkpoint `3557730`, 2027-01-02), not the public release. Keep the experiment isolated from main, feature/env-bundle and the other experimental branches.

## The assignment

You are Drifter 010, sent by the Logbook Drifters to survey an isolated island. Your job is to record its geography, routes and hazards, and determine whether survivors could be relocated there safely.

At WNCORE Station 01, the four relay operators who were meant to meet you are missing. Their workstations, belongings and radio records remain. Bimo and Shu are still here.

The island has its own rhythms. Listen to its weather, observe what has been left behind, and decide what you can honestly report. You are not here to solve everything at once.

## In the field

These images are captured from the **actual experimental game renderer during development playtests**. They are not concept art, source sprites, asset sheets or a pre-rendered trailer. These five views were retained from the 23 December 2026 review of published checkpoint `8904dca`. They are staged review captures, not proof of a completed uninterrupted playthrough or the newest local changes.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/chapter1-station.jpg" alt="Drifter at the WNCORE checkpoint in the game"><br><b>Station 01</b> — begin the field investigation.</td>
    <td width="50%"><img src="docs/screenshots/chapter1-deepwood.jpg" alt="Drifter on the Deepwood trail surrounded by trees and native wildlife"><br><b>Deepwood</b> — explore beyond the relay grounds.</td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/chapter1-inspection.jpg" alt="Drifter examining a keepsake in the cottage interior"><br><b>Environmental evidence</b> — inspect ordinary belongings.</td>
    <td width="50%"><img src="docs/screenshots/chapter1-thinkthunk.jpg" alt="ThinkThunk showing floating handwritten thoughts around Drifter in the relay"><br><b>ThinkThunk</b> — reflect, assess, and choose what to report.</td>
  </tr>
</table>

![Drifter at a rain-swept cliff overlook in actual gameplay](docs/screenshots/chapter1-rain.jpg)

*The weather and atmosphere are rendered in the game, not overlaid on a promotional image.*

## What you do

- **Investigate:** examine rooms, follow traces, compare observations, and speak to WNCORE. Evidence is distinct from interpretation.
- **Think and report:** gather recollections in ThinkThunk, consider an assessment, and transmit a field report. Keep uncertainty honest.
- **Keep a field log:** review discoveries, radio messages, assignments and your current lead. Choose a known assignment to track; discover terrain before it appears on the atmospheric chart.
- **Explore:** travel between station interiors, forests, roads, overlooks and other regions. Optional areas contain wildlife, supplies, shelter and environmental discoveries.
- **Survive:** manage food, water, exposure, rest and finite supplies; fish, forage and cook. Look after Bimo and Shu. Survival is not meant to interrupt the story with constant grinding.
- **Avoid danger:** use cover, stealth, sound and defensive movement. Not every encounter should become a fight.

## Chapter 1 status

**The reviewed experimental branch contains the expanded playable Chapter 1, but this is not a finished release.** The code contains the route from the opening through the final investigation, with an explorable world afterwards. The wider mysteries and original island survey remain intentionally unresolved. The expanded Chapter 1 build includes evidence-driven investigations, documented route checks, optional discoveries, a more choice-driven city encounter, persistent firsthand chart coverage and recovery guidance for out-of-order exploration. Continuous pacing and device acceptance are still open.

| Status | Current state |
| --- | --- |
| Chapter 1 | Playable implementation; full normal-speed fresh-save and older-save acceptance still in review |
| World | Station, forest, city and optional areas; expanded Overgrown Village, Low Water, ship decks, island and native reef |
| Environment | Shared day/night/weather frame and canonical directional-light source; material, shadow, wind and indoor integration still under review |
| Controls | Keyboard and touch, isometric world zoom, accessibility settings |
| Verification | **1,816/1,816 Node tests passed** on the content-equivalent published checkpoint; five staged native Low Water captures without observed browser/shader errors. Full fresh-save chapter and hardware acceptance remain open. |
| Chapter 1.1 | Story planning only; not yet implemented |

The integration includes the region expansions, ship and reef, updated Drifter and companion presentation, distinct ordinary-enemy daily schedules, weather/lighting consolidation and Low Water pixel-aligned buildings/enemies. The field chart records surveyed locations, but still has schematic or missing geometry for several newly integrated areas; [the current audit](docs/FIELD_CHART_CURRENT_AUDIT.md) explains its limits. The screenshots above remain explicitly historical gameplay evidence. [Current handoff](PROGRESS_STATUS.md) distinguishes source tests, staged native evidence and outstanding natural gameplay/device verification.

Remaining before a release: complete human pacing and continuity playthrough, author approval of sprite visuals, encounter and environment review, physical mobile/PC performance and audio review. No claim of final device FPS is made.

## Play the experimental build

Get the latest integration candidate from [experiment/map-integration on GitHub](https://github.com/Siharu/cygnus-project/tree/experiment/map-integration). Download the whole branch ZIP or clone it:

```sh
git clone --single-branch --branch experiment/map-integration https://github.com/Siharu/cygnus-project.git
cd cygnus-project
```

**Windows:** double-click **PlayOffline.bat**.
**macOS/Linux:** run `python3 scripts/play_offline.py`.

You need Python 3.8+ and a WebGL2-capable browser. The launcher serves the local game at `http://127.0.0.1:8765/`; keep the terminal open. No runtime CDN, npm installation or online account is needed once the full repository is downloaded. Keep the same browser profile/address for local saves. [Offline guide and save transfers](docs/EXPERIMENT_OFFLINE.md).

### Controls

| Keyboard | Action |
| --- | --- |
| WASD / Shift | Walk / run |
| E | Examine, interact, use relevant supply |
| Tab / B / G | Logbook / field bag / chart |
| Tap C / hold C | Dodge roll (when available) / crouch while held |
| Space / V | Defensive swing / alternate immediate roll |
| F / Q | Bimo scout or recall / quick item |
| R / T | Rest / note what I see |
| O / H / Esc | Settings and saves / help / close panel |

On touch screens use the left movement area, right contextual interaction controls, and on-screen menus. Some actions unlock through the story; controls can be adjusted in settings.

## Development

The running game uses locally vendored Three.js r187 with a hybrid pixel-art/3D world and both isometric and perspective cameras. Core environment, story, save, interaction and interface systems are shared across registered regions; material/caster/receiver implementation is not yet universal. Nexus Engine is a separate experiment and is **not connected to this build**.

- [Changelog](CHANGELOG.md)
- [Current handoff and verification notes](PROGRESS_STATUS.md) · [Active roadmap](IMPROVEMENTS.md) · [Documentation index](docs/README.md) · [Legacy archive](legacy/docs/README.md)
- [Chapter 1 progression and development notes — spoilers](docs/CHAPTER_ONE_PROGRESSION.md)
- [Assignments](docs/ASSIGNMENT_TRACKING.md) · [ThinkThunk](docs/THINKTHUNK_NARRATIVE.md) · [Chart](docs/CHART_ATLAS_ART.md)

Run the game checks without a build step:

```sh
node --test --test-concurrency=1 tests/*.test.mjs
python3 -m unittest discover -s tests -p 'test_offline_launcher.py'
```

See [LICENSE](LICENSE) for the repository's license.

---

<div align="center">

**CYGNUS SIGNAL SERIES**
*Somewhere, a receiver is still on.*

</div>

Latest QA and repair queue: [working 2.0.md](docs/working%202.0.md) and [January 2 regression review](docs/REGRESSION_REVIEW_2027-01-02.md).
