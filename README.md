<div align="center">

# A DIFFERENT SKY

### CYGNUS SIGNAL SERIES · FIELD BUILD 01

* A quiet station. A road sealed at both ends. A signal that keeps answering. *

[![ENTER THE STATION](https://img.shields.io/badge/ENTER_THE_STATION-PLAY_THE_FIELD_BUILD-9b7047?style=for-the-badge&logo=gamepad&logoColor=white)](https://drifter-tale.vercel.app)
[![Three.js](https://img.shields.io/badge/ENGINE-THREE.js_r128-171717?style=flat-square&logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Deployment](https://img.shields.io/badge/DEPLOYMENT-VERCEL-000000?style=flat-square&logo=vercel&logoColor=white)](https://vercel.com/)

<br>

**[▶ PLAY THE LIVE FIELD BUILD](https://drifter-tale.vercel.app)**

<sub>WNCORE STATION 01 &nbsp;·&nbsp; 88.7 FM &nbsp;·&nbsp; SIGNAL STATUS: RECEIVING</sub>

<br>

<img src="assets/drifter_player_complete_animations_8d/dodge_roll_preview.gif" alt="Drifter character dodge-roll animation preview" width="320">

<sub>CHARACTER MOTION STUDY · SPRITE ANIMATION PREVIEW</sub>

</div>

---

> **WNCORE CONTINUITY — 88.7 FM**
>
> *The signal reaches those who are still listening.*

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

Details and known limits: [`docs/LIGHTING_AUDIT.md`](docs/LIGHTING_AUDIT.md). Next: dappled light through leaves and one shared lighting module for every map ([`NEXT_PLAN.md`](NEXT_PLAN.md)).

## ▸ VISUAL ARCHIVE

A look at the characters, environments, and sprite libraries behind the field build.

### Character animation

<div align="center">
  <img src="assets/drifter_player_complete_animations_8d/idle_preview.png" alt="Drifter idle animation preview" width="190">
  &nbsp;&nbsp;
  <img src="assets/drifter_player_complete_animations_8d/walk/drifter_player_walk_8d_preview.png" alt="Drifter eight-direction walk animation preview" width="280">
  &nbsp;&nbsp;
  <img src="assets/drifter_player_complete_animations_8d/swing_preview.png" alt="Drifter swing animation preview" width="190">
</div>

<div align="center">
  <sub>IDLE</sub> &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; <sub>8-DIRECTION WALK</sub> &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; <sub>SWING</sub>
</div>

### Environment and world assets

<table>
  <tr>
    <td align="center" width="50%">
      <img src="assets/DRIFTER_Foliage_Asset_Library_Wind_Animated_v2/Foliage_Asset_Contact_Sheet.jpg" alt="Drifter foliage contact sheet" width="100%">
      <br><sub>FOLIAGE LIBRARY</sub>
    </td>
    <td align="center" width="50%">
      <img src="assets/DRIFTER_Terrain_Asset_Library_Animated_Grass_v2/Animated_Grass_Atlas_Preview.png" alt="Animated grass atlas preview" width="100%">
      <br><sub>WIND-ANIMATED GRASS</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="assets/DRIFTER_Rock_Stone_Asset_Library/DRIFTER_Rock_Stone_Atlas_Preview.png" alt="Rock and stone asset atlas preview" width="100%">
      <br><sub>ROCK & STONE LIBRARY</sub>
    </td>
    <td align="center" width="50%">
      <img src="assets/DRIFTER_Building_Asset_Library/source_building_atlas.png" alt="Building asset atlas" width="100%">
      <br><sub>BUILDING SPRITE LIBRARY</sub>
    </td>
  </tr>
</table>

<details>
  <summary><b>More location and interior assets</b></summary>
  <br>
  <div align="center">
    <img src="assets/HUB/02_Standalone_Location_Packs/Collapsed_Building/Assets/DRIFTER_Collapsed_Building_Shell_Atlas_4x2_preview.jpg" alt="Collapsed building shell asset preview" width="48%">
    <img src="assets/HUB/02_Standalone_Location_Packs/Collapsed_Building/Assets/DRIFTER_Collapsed_Building_Props_Atlas_3x2_preview.jpg" alt="Collapsed building prop asset preview" width="48%">
    <br><sub>COLLAPSED BUILDING · SHELL AND PROPS</sub>
  </div>
</details>

> **Gameplay footage:** The live build is playable at [drifter-tale.vercel.app](https://drifter-tale.vercel.app). A recorded in-game GIF or screenshot has not yet been added to the repository; the animated image above is a character-sprite preview, not a gameplay capture.

## ▸ WHERE THE STORY STANDS

The current build is **Act One, Part 1**. Part 2 will follow once a new area in Silvan is built.

## ▸ WHAT YOU CAN EXPLORE

| LOCATION | TRANSMISSION NOTES |
| :--- | :--- |
| **WNCORE Station 01** | An isometric station grounds, relay mast, scattered buildings, roadblocks, and places worth investigating. |
| **Relay Tower** | Three cutaway rooms: Control, Equipment, and Briefing. Each has its own layout, lighting, props, and points of interest. |
| **Station Buildings** | Walk-in interiors for the utility shed, maintenance depot, water tower, watchtower, checkpoint booth, and collapsed building. |
| **Silvan** | A separate forest region with a winding river, three bridges, a trail, eight examinable landmarks, lanterns, sun shafts, and river ambience. |
| **???** (section 03) | A city with its name scraped off, reached by rope from the overlook at the end of the unmarked road. An overgrown walk leads into a shop street, fuel stop and market, supermarket, clinic, homes, an industrial yard and a square. Exteriors only. |
| **The Grassland** | A meadow south of the station road, with four animated grass types and loose vegetation across the open ground. |

## ▸ SYSTEMS ONLINE

- **Isometric world:** A sprite-based world rendered with Three.js r128 and a shared isometric camera.
- **Environmental animation:** Grass cycles through sprite frames and responds to layered wind sway. Vegetation is flattened around the player to keep movement readable.
- **Weather:** One weather state (clear to storm) carries across every map, with rain, wet ground, wind and sound that suit the surroundings (`src/station/weather.js`).
- **Walk-in interiors:** Room layouts use camera-facing sprites, dedicated collision, lighting, and interaction points.
- **Checkpoint gate:** A layered checkpoint scene separates the ground, booth, posts, and barrier arm; the gate has raised and lowered states.
- **Live 3D companions:** Shu and Bimo are rigged 3D models (six clips each) drawn into the sprite world, with a sprite fallback.
- **HUD:** words-only status, a folding objective, a vitals strip that only appears when food or water run low, a compass with waypoint markers. No panels or boxes.
- **WNCORE terminal:** field reports, a Husk report, a forum that fills over time, factions, and messages that arrive on your next visit.
- **Radio and discoveries:** Tune into WNCORE broadcasts, examine objects, and collect discoveries in the logbook.
- **Supplies and vitals:** Ten one-use supplies are placed in the relay tower and six in the ??? city. FOOD and WATER meters drain over time and warn when low.

<sub>Field note: low FOOD / WATER slows stamina recovery and dims the edges of the screen. Nothing more yet.</sub>

## ▸ CONTROLS

### Keyboard

| KEY | ACTION |
| :--- | :--- |
| `W A S D` | Walk |
| `SHIFT` | Run |
| `SPACE` | Swing |
| `R` | Rest / stop |
| `E` | Examine / interact, eat, or drink |
| `TAB` | Open the logbook |
| `B` / `G` | Field bag / field chart |
| `C` / `F` / `Q` | Sneak / send Bimo to scout / use quick item |
| `O` | Save, load, audio, display and controls reference |
| `N` | Open the field compass and set a waypoint |
| `ESC` | Close the current panel |
| `M` | Mute / unmute audio |

### Touch

| GESTURE | ACTION |
| :--- | :--- |
| Drag the left side | Move |
| Drag farther | Run |
| Tap the right side | Examine / interact |
| Hold the right side | Swing |
| Double-tap the left side | Rest |
| Tap the top-right corner | Open the logbook |

On `feat/story-act1`, the compass, Logbook, bag, chart, sneak and scout controls stay locked until the story reaches them.

Portrait mobile screens automatically zoom the camera in so the player stays visible.

## ▸ RUN THE STATION LOCALLY

There is no build step. The game uses JavaScript modules, so serve the repository through a local web server rather than opening the HTML file directly.

```bash
git clone https://github.com/Siharu/cygnus-project.git
cd cygnus-project
npx serve .
```

Then open the local address printed by the server (usually `http://localhost:3000`).

## ▸ PROJECT MAP

```text
cygnus-project/
├── index.html                  # Game entry point
├── vercel.json                 # Static deployment and routing
├── src/
│   └── station/
│       ├── main.js             # Game loop, player, overworld, HUD, audio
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
├── CHANGELOG.md
└── LICENSE
```

## ▸ NEXT TRANSMISSIONS

The world is still being built. Current development targets include:

- One shared lighting module for every map, with dappled light through leaves and cloud shadows everywhere (see [`NEXT_PLAN.md`](NEXT_PLAN.md)).
- Deeper survival consequences for low FOOD / WATER.
- Add usable medical items, a battery, flashlight, handheld radio, and extinguisher.
- Place supplies and survival interactions in Silvan.
- Add walk-in interiors to the ??? city.
- Expand environmental storytelling and the places available to explore.

## ▸ DEPLOYMENT

The live field build is hosted as a static site on Vercel. The game is served from the repository root:

**[drifter-tale.vercel.app →](https://drifter-tale.vercel.app)**

Preview deployments are made for every pushed branch. The Vercel ignore file excludes Git metadata, legacy deployment material, and ZIP archives from the deployment upload. The source asset collections remain in the repository.

## ▸ LICENSE

Released under the MIT License. See [LICENSE](LICENSE).

---

<div align="center">

**CYGNUS SIGNAL SERIES**

*Somewhere, a receiver is still on.*

<sub>A DIFFERENT SKY · WNCORE STATION 01 · 88.7 FM</sub>

</div>
