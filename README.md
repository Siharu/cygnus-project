<div align="center">

# A DIFFERENT SKY

### CYGNUS SIGNAL SERIES · FIELD BUILD 01 · Ver. 0.0.1

* A quiet station. A road sealed at both ends. A signal that keeps answering. *

[![ENTER THE STATION](https://img.shields.io/badge/ENTER_THE_STATION-PLAY_THE_FIELD_BUILD-9b7047?style=for-the-badge&logo=gamepad&logoColor=white)](https://drifter-tale.vercel.app)
[![Three.js](https://img.shields.io/badge/ENGINE-THREE.js_r187-171717?style=flat-square&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Deployment](https://img.shields.io/badge/DEPLOYMENT-VERCEL-000000?style=flat-square&logo=vercel&logoColor=white)](https://vercel.com/)

<br>

**[▶ PLAY THE LIVE FIELD BUILD](https://drifter-tale.vercel.app)**

<sub>WNCORE STATION 01 &nbsp;·&nbsp; 88.7 FM &nbsp;·&nbsp; SIGNAL STATUS: RECEIVING</sub>

<br>


<sub>CHARACTER MOTION STUDY · SPRITE ANIMATION PREVIEW</sub>

</div>

---

> **WNCORE CONTINUITY — 88.7 FM**
>
> *The signal reaches those who are still listening.*

> **Experimental branch** · This README describes `experiment/area` only. The public live deployment and active development branches are separate. Do not merge or promote this experiment. See [offline launch](docs/EXPERIMENT_OFFLINE.md).

## ▸ THE FIELD

**A Different Sky** is an atmospheric, isometric HD-2D exploration game set at WNCORE Station 01, inside the **Cygnus Signal Series** universe.

Walk the station grounds. Look inside the buildings. Read the traces people left behind. Follow the road into Silvan, listen to the radio, and work out why the station is still transmitting.

This is an actively developed **playable field build**. The focus is exploration, environmental storytelling, atmosphere, and building a world that feels like it existed before the player arrived.

## ▸ IN THE FIELD

Captured from the live build (clear weather, no cinematic).

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/01_station_golden_hour.jpg" alt="WNCORE Station 01 at golden hour, with building and fence shadows"><br><sub>WNCORE STATION 01 · GOLDEN HOUR</sub></td>
    <td width="50%"><img src="docs/screenshots/04_overlook.jpg" alt="The overlook at midday, sun shafts in the sky"><br><sub>THE OVERLOOK · SUN SHAFTS</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/05_grassland.jpg" alt="The grassland under a blue sky with light shafts through the trees"><br><sub>THE GRASSLAND</sub></td>
    <td width="50%"><img src="docs/screenshots/07_embankment.jpg" alt="The embankment road at midday"><br><sub>THE EMBANKMENT ROAD</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/06_wet_road.jpg" alt="The wet road at dusk, a watchtower above the mist"><br><sub>THE WET ROAD · DUSK</sub></td>
    <td width="50%"><img src="docs/screenshots/03_city_approach.jpg" alt="The approach to the unnamed city, a rope hanging from the cliff"><br><sub>THE APPROACH TO ???</sub></td>
  </tr>
</table>

## ▸ LIGHT, SHADOW AND SKY

The world runs on a real-time day cycle (it starts at dusk, 18:21, and a full day takes a few minutes of play).

- **A moving sun.** The sun rises on one side, crosses in front of the camera at midday and sets on the other. Shadows fall away from it and stretch long at dawn and dusk.
- **Shadows on every map.** Characters, buildings, fences, trees and props cast shadows that follow the sun, fade out at sunset and hand over to the moon without swinging.
- **Sun side and far side.** The side of the screen facing the sun is warm and brighter. The far side is cooler.
- **Light shafts.** Sun rays show through the air in the daytime, strongest in mist and at golden hour.
- **Cloud shadows** drift across the ground on the isometric maps.
- **Weather** (clear, cloudy, mist, drizzle, rain, storm, black rain) changes light, fog, wind, wet ground and sound together.

Current architecture: shared `ENV` / `MAP_ENV`, local site and moisture sampling, shared sky and lighting, cloud shade on both camera types (depth receivers in WebGL2), and pooled leaf litter. See [`ENVIRONMENT_2.0.md`](ENVIRONMENT_2.0.md) and [`PROGRESS_STATUS.md`](PROGRESS_STATUS.md). Hardware review remains pending.

## ▸ VISUAL ARCHIVE

A look at the characters, environments, and sprite libraries behind the field build.

### Character animation

Runtime directional player atlases remain under `assets/game/`. The older standalone character preview images are no longer present at their former paths.

### Environment and world assets

<table>
  <tr>
    <td align="center" width="50%">
      <img src="_to_delete/assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Foliage_Asset_Contact_Sheet.jpg" alt="Drifter foliage contact sheet" width="100%">
      <br><sub>FOLIAGE LIBRARY</sub>
    </td>
    <td align="center" width="50%">
      <img src="_to_delete/assets/DRIFTER_Terrain_Asset_Library_Animated_Grass_v2/Animated_Grass_Atlas_Preview.png" alt="Animated grass atlas preview" width="100%">
      <br><sub>WIND-ANIMATED GRASS</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="_to_delete/assets/DRIFTER_Rock_Stone_Asset_Library/DRIFTER_Rock_Stone_Atlas_Preview.png" alt="Rock and stone asset atlas preview" width="100%">
      <br><sub>ROCK & STONE LIBRARY</sub>
    </td>
    <td align="center" width="50%">
      <img src="_to_delete/assets/DRIFTER_Building_Asset_Library/source_building_atlas.png" alt="Building asset atlas" width="100%">
      <br><sub>BUILDING SPRITE LIBRARY</sub>
    </td>
  </tr>
</table>

<details>
  <summary><b>More location and interior assets</b></summary>
  <br>
  <div align="center">
    <img src="_to_delete/assets/HUB/02_Standalone_Location_Packs/Collapsed_Building/Assets/DRIFTER_Collapsed_Building_Shell_Atlas_4x2_preview.jpg" alt="Collapsed building shell asset preview" width="48%">
    <img src="_to_delete/assets/HUB/02_Standalone_Location_Packs/Collapsed_Building/Assets/DRIFTER_Collapsed_Building_Props_Atlas_3x2_preview.jpg" alt="Collapsed building prop asset preview" width="48%">
    <br><sub>COLLAPSED BUILDING · SHELL AND PROPS</sub>
  </div>
</details>

> **Gameplay footage:** Screenshots above show an earlier captured game build; the visual archive below/above contains source-art previews rather than live footage. The live site is [drifter-tale.vercel.app](https://drifter-tale.vercel.app).

## ▸ WHERE THE STORY STANDS

The development build covers **Chapter 1**. Search for four missing operators, care for Bimo and Shu, and investigate what the station map leaves out. The field build extends the final radio exchange into a playable investigation. [Development plan and spoilers](docs/CHAPTER_ONE_PROGRESSION.md).

## ▸ WHAT YOU CAN EXPLORE

| LOCATION | TRANSMISSION NOTES |
| :--- | :--- |
| **WNCORE Station 01** | An isometric station grounds, relay mast, scattered buildings, roadblocks, and places worth investigating. |
| **Relay Tower** | Three cutaway rooms: Control, Equipment, and Briefing. Each has its own layout, lighting, props, and points of interest. |
| **Station Buildings** | Walk-in interiors for the utility shed, maintenance depot, water tower, watchtower, checkpoint booth, and collapsed building. |
| **Silvan** | A separate forest region with a winding river, three bridges, a trail, examinable landmarks, off-trail micro-landmarks, lanterns, sun shafts, and river/micro-life ambience. |
| **???** (section 03) | A city with its name scraped off, reached by rope from the overlook at the end of the unmarked road. An overgrown walk leads into a shop street, fuel stop and market, supermarket, clinic, homes, an industrial yard and a square. Exteriors only. |
| **The Grassland** | A meadow south of the station road, with four animated grass types and loose vegetation across the open ground. |

## ▸ SYSTEMS ONLINE

- **Isometric world:** A sprite-based world rendered with locally vendored Three.js r187 (WebGL2) and a shared isometric camera.
- **Environmental animation:** Grass cycles through sprite frames and responds to layered wind sway. Vegetation is flattened around the player to keep movement readable.
- **Weather and environment:** shared weather, cloud field, key lighting, local moisture, shelter, storm effects, wind, pooled leaf litter and sound across maps (`src/env/`).
- **Walk-in interiors:** Room layouts use camera-facing sprites, dedicated collision, lighting, and interaction points.
- **Checkpoint gate:** A layered checkpoint scene separates the ground, booth, posts, and barrier arm; the gate has raised and lowered states.
- **Companions:** Shu and Bimo use SpriteV2 by default. Rigged GLBs remain available via `?glb` / `?model3d`; sprite modes remain supported.
- **HUD:** compact translucent weather/status card, responsive menu, contextual objectives, vitals and compass. The HUD is under active iteration.
- **Control room** · Send reports from the WNCORE terminal, read the forum and archives at the monitor desk, and listen at the radio.
- **Field ID** · Weapon familiarity, Survival, Exploration and Enemy knowledge reflect field actions. Recovery bonuses stay modest.
- **Station windows** · Lightweight exterior cameras show the surrounding yard through glass that reacts to rain and wind.
- **After rain** · On rare clear nights, the city goes dark and the stars become visible in a broad band over the ridge.
- **Radio and discoveries:** Tune into WNCORE broadcasts, examine objects, and collect discoveries in the logbook.
- **Supplies and vitals:** Ten one-use supplies are placed in the relay tower and six in the ??? city. FOOD and WATER meters drain over time and warn when low.

- **Exposure and encounters:** wetness/warmth and shelter recovery, food/water penalties, city creature encounters and defensive hit feedback. Station and Silvan remain enemy-free.
- **Logbook artwork:** automatic Polaroids on perspective map arrivals (3–6), curated PNG support and procedural fallback; graphite filter infrastructure and persistence verification are in progress.

## ▸ CONTROLS

On a new game, select **>>** or press **Esc**, **Enter** or **Space** to skip the helicopter arrival. Continuing a save bypasses the opening.

Click or tap the weather display in the top left to expand it and read the conditions. Tap again to return to the compact clock. See [HUD controls](docs/HUD_NOTES.md).

### Keyboard

| KEY | ACTION |
| :--- | :--- |
| `W A S D` | Walk |
| `SHIFT` | Run |
| `SPACE` | Swing |
| `V` | Roll on open ground |
| `T` | Note what I see |
| `R` | Rest / stop |
| `E` | Examine / interact, eat, or drink |
| `TAB` | Open the logbook |
| `B` / `G` | Field bag / field chart |
| `C` / `F` / `Q` | Sneak / send Bimo to scout / use quick item |
| `O` | Saves, audio, display, controls and field ID |
| `N` | Open the field compass and set a waypoint |
| `ESC` | Close the current panel |
| `M` | Mute / unmute audio |
| `H` | Help / controls |
| Click companion | Companion interaction |

### Touch

| GESTURE | ACTION |
| :--- | :--- |
| Drag the left side | Move |
| Drag farther | Run |
| Tap the right side | Examine / interact |
| Hold the right side | Swing |
| Double-tap the left side | Rest |
| Tap the top-right corner | Open the logbook |

In story mode, the compass, Logbook, bag, chart, sneak and scout controls stay locked until the story reaches them.

Portrait mobile screens automatically zoom the camera in so the player stays visible.

## ▸ RUN THE STATION LOCALLY

The experimental game ships its engine and runtime assets locally. Download and
extract the entire [`experiment/area` branch](https://github.com/Siharu/cygnus-project/tree/experiment/area),
or clone it while online:

```bash
git clone --single-branch --branch experiment/area https://github.com/Siharu/cygnus-project.git
cd cygnus-project
```

**Windows:** double-click `PlayOffline.bat`. **macOS/Linux:** run
`python3 scripts/play_offline.py`. Both require Python 3.8+ and a WebGL 2-capable
browser. No pip/npm install, build step or hosting is needed. The launcher opens
`http://127.0.0.1:8765/`; keep the server window open. Use the same browser
address and profile to keep your local saves.

This is a local browser game, not a native EXE. See the
[offline guide](docs/EXPERIMENT_OFFLINE.md) for troubleshooting, save transfers
and the distinction from a future Unity port.

## ▸ PROJECT MAP

```text
cygnus-project/
├── index.html                  # Game entry point
├── vercel.json                 # Static deployment and routing
├── src/
│   ├── env/                     # Shared environment, lighting, moisture, storm, leaf litter
│   └── station/
│       ├── main.js             # Game loop, player, travel and shared integration
│       ├── story/               # Story, HUD, Logbook, controls and field photos
│       ├── enemies.js           # Creature runtime and contact feedback
│       ├── enemy_spawns.js      # Encounter placement and story gating
│       ├── assets.js           # Runtime asset map
│       ├── meta.js              # Sprite metadata and world text
│       ├── style.css            # Overlay and interface styling
│       ├── checkpoint.js        # Checkpoint booth and barrier
│       ├── forest.js             # Silvan region
│       ├── grassland.js          # Wind-animated meadow
│       ├── interior.js           # Relay tower interior renderer
│       ├── interior_layout.js    # Relay tower room data
│       ├── interiors_hub.js      # Additional building interior renderer
│       ├── interiors_hub_layout.js # Additional room data
│       ├── props.js              # Supplies and FOOD / WATER values
│       ├── compass.js            # Field compass and waypoint marker
│       ├── city.js               # ??? city (built on first visit)
│       ├── city_layout.js        # ??? city placement and note text
│       ├── city_catalog.js       # Generated sprite measurements
│       └── city_shade.js         # Shadow and light retouching of the city art
├── assets/
│   ├── game/                    # Runtime-ready sprites and textures
│   ├── HUB/                     # Building and interior asset collections
│   └── ...                      # Source libraries, atlases, and animation packs
├── scripts/
│   └── city_catalog.py          # Measures city art and angle corrections, paints the ??? sign
├── city_sizes.json              # Real-world size reference for city assets
├── tools/                       # Browser checks, benchmarks and asset tooling
├── tests/                       # Node unit tests
├── AGENTS.md                    # Worker rules
├── PROGRESS_STATUS.md           # Live development handoff
├── CHANGELOG.md
└── LICENSE
```

## ▸ NEXT TRANSMISSIONS

The immediate priority is the [Chapter 1 playthrough and balance review](docs/CHAPTER_ONE_PROGRESSION.md). Longer-term targets include the following.

- Review shared lighting, cloud receivers, leaf litter and material response on real hardware; continue the living-world tickets in [`ENVIRONMENT_2.0.md`](ENVIRONMENT_2.0.md).
- Verify existing survival/exposure balance and recovery.
- Expand survival-tool interactions where still missing; existing field lamp and inventory systems should be preserved.
- Expand Silvan exploration and optional supplies without adding enemies.
- Add walk-in interiors to the ??? city.
- Expand environmental storytelling and the places available to explore.

## ▸ DEPLOYMENT

The live field build is hosted as a static site on Vercel. The game is served from the repository root:

**[drifter-tale.vercel.app →](https://drifter-tale.vercel.app)**

Pushed branches can have preview deployments; this document does not establish the current production deployment. The Vercel ignore file excludes Git metadata, legacy deployment material, and ZIP archives from the deployment upload. The source asset collections remain in the repository.

## ▸ LICENSE

Released under the MIT License. See [LICENSE](LICENSE).

---

<div align="center">

**CYGNUS SIGNAL SERIES**

*Somewhere, a receiver is still on.*

<sub>A DIFFERENT SKY · WNCORE STATION 01 · 88.7 FM</sub>

</div>
