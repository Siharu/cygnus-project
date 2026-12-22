# A Different Sky — offline experiment

**Branch: `experiment/area` only.** This is a local browser game, not an
installed Windows EXE or a Unity build. Never merge this experiment into
`main` or `feature/env-bundle`, or promote an experimental deployment.

## Get it onto your computer (while online)

1. Open the [experiment/area branch on GitHub](https://github.com/Siharu/cygnus-project/tree/experiment/area)
   and choose **Code → Download ZIP** (or clone the exact branch as below).
2. Extract the **entire** archive to a normal folder, not just `index.html` or
   the JavaScript. The branch includes the engine, models, sprite atlases,
   terrain images, fonts and other tracked runtime assets. The launcher
   reads these relative to the game folder.
3. Have Python 3.8 or newer and a modern **WebGL 2-capable** browser (for example,
   Chrome or Edge) installed before disconnecting. No Python packages, Node,
   npm, build tools, or Vercel connection are needed to launch this version.

If you already have Git:

```sh
git clone --single-branch --branch experiment/area https://github.com/Siharu/cygnus-project.git
cd cygnus-project
```

## Windows

Double-click **`PlayOffline.bat`** in the extracted game's root folder. It
looks for an installed Python 3.8+ via the Windows `py` launcher or the
`python` command and opens the game in your default browser at
**http://127.0.0.1:8765/**. Leave the command window open while playing.
Press Ctrl+C in it to stop the local server.

If Python is missing, the batch file shows an error instead of attempting
to download a runtime. Install Python while still online and try again.
You can also start the same launcher manually from a terminal:

```bat
py -3 scripts\play_offline.py
```

## Linux/macOS or a terminal-only setup

```sh
python3 scripts/play_offline.py
```

Add `--no-browser` to print the address without automatically opening a
browser, or `--verbose` to see each local HTTP request.

Do not open `index.html` directly as a `file://` page. Browsers enforce
module/fetch origin rules, and the game's import map and absolute resource
paths require HTTP. The launcher serves those same local files through a
tiny Python-standard-library HTTP server. It binds only to IPv4 loopback
(`127.0.0.1`), restricts requests to the game's runtime paths, and does not
publish the game to the internet. The game does not need remote hosting
to use this local launch method.

## Saves and troubleshooting

- Use the same address (`http://127.0.0.1:8765/`) and browser profile on
  subsequent launches. Browser save storage belongs to that origin, not to
  the game folder; changing host, port, or browser profile creates a
  different save-storage area.
- If you have progress on Vercel or another address, use the in-game
  **Export save (JSON)** / **Import save (JSON)** controls in the save/settings
  screen to move a copy between origins. Keep the exported file as a backup.
- If the launcher says the port is occupied, close any existing local game
  server. You can deliberately choose another port with
  `python3 scripts/play_offline.py --port 8766` (or the corresponding Windows
  `py -3` command), but saves at the original address won't automatically
  appear there.
- For a black screen, confirm WebGL 2 works in your browser and that the
  full archive was extracted. Three.js r187 does not support WebGL 1.
- Closing the local server interrupts loading new files. Reopen the launcher
  at the same address and continue the game using your saved progress.

The Windows batch file has not been executed on Windows in automated testing.
The underlying Python launcher has been tested by starting the real loopback
HTTP server, loading the entry page from another working directory, checking
module/font/GLB MIME types and rejecting non-runtime/traversal/foreign-host
requests. Run all four stdlib tests with:

```sh
python3 tests/test_offline_launcher.py -v
```

On Windows, use `py -3 tests\test_offline_launcher.py -v` instead.

## Offline verification

The experimental branch was audited on December 22, 2026. Its active browser
entry has no external resource dependencies. The full licensed VT323 TrueType
font is bundled alongside the existing Pixelify Sans and Silkscreen fonts.
All 1,310 dynamic asset catalog/frame references and 335 explicit module/asset
paths were checked, and all 24 GLB/glTF resource graphs use embedded or available
local resources. Imported save photos accept portable embedded image data rather
than external image links.

A fresh Chromium context loaded the actual r187 game menu with every non-loopback
HTTP request blocked. It reported **zero external attempts, zero missing game
assets, and no request, JavaScript or shader errors through boot**. The browser
confirmed the local VT323 font was downloaded and loaded. New Game interaction
was not reverified in that strict offline run because software-rendered browser
UI actions were too slow; it was verified in the preceding local r187 smoke run.
All four Python launcher checks and six added JavaScript asset/font checks passed.

## If the project later moves to Unity

Keeping the experimental build offline is a separate improvement from
switching engines. The source game assets (sprite atlases, textures,
GLB models, painted interiors, terrain art and any recorded audio files)
can be reused where appropriate; Unity may need a glTF import package and
asset import settings tuned to maintain the pixel-art look.

The current Three.js rendering code, shader hooks, lighting/weather system,
input, UI, procedural Web Audio, save storage and scene/gameplay logic are
JavaScript/browser-specific. A Unity version would need these rebuilt or
ported into Unity's C# and shader/material systems. Existing layout files,
dialogue and story data can inform that work, but they do not automatically
become playable Unity scenes. This offline launcher is **not** that engine
migration or a native executable.
