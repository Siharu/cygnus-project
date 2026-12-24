# Developer sandbox · experimental branch

Open **Settings → Display → Developer options**, enable Dev mode, and start or continue a session. In the running game, open the same Display panel (Menu / O).

- **Area jump:** all nine ordinary exteriors, eighteen interiors, including the new underground cave, and a separately collapsed, explicitly spoiler-labelled optional encounter test. A jump uses the existing area loader and normal room transitions; no hidden entrance coordinates are listed. It waits for the parent area and exits the previous room before entering a new room.
- **Weather:** Dynamic, Clear, Cloudy, Overcast, Mist, Drizzle, Rain, Storm and Black rain. Any selection except Dynamic holds the chosen weather; Dynamic resumes the current weather's normal schedule. Rain onset still eases naturally. Existing reduced effects, flash and rain accessibility settings continue to apply. Weather selection is session-local.
- **Enemy testing:** choose a native land-combat actor and 1, 2 or 3 at a time; six test actors total. Spawn uses legal nearby terrain, spacing, collision and actual model/AI. Move to open ground if there is no safe spawn point. Enemies are not placed inside the station's protected compound. You cannot spawn in interiors, on the cliff, on the seafront, or in the optional encounter; use other outdoor areas. Noire requires night. Aquatic and scripted presence-only enemies are separate scene-specific encounters, not random spawn options. Clear test actors removes only the tagged sandbox actors. Changing area or leaving the sandbox removes them.

## Save isolation

Dev mode is an unsaved test session: story advancement/autosaves pause, manual save/export/import/restart cannot overwrite normal progress, chart field survey suppresses developer samples, and developer-spawned enemies cannot create normal sighting/contact clues. New Game from the title while Dev mode is enabled begins a fresh sandbox without erasing the user's autosave or backup. Existing normal checkpoint slots remain untouched.

Turning Dev mode off during live testing ends that session and returns to the title with normal mode selected. Continue then restores the previous real checkpoint. Save ordinary progress before enabling Dev mode if you want to preserve it. Weather override and enemy choices are not stored in the save or device settings.

The scene-specific options do not unlock normal quests or expose secret entrance routes. This is a test utility, not a gameplay feature; Nexus Engine remains standalone and no changes are pushed without review.

## Verification

- 50 targeted settings, navigation, save safety and native enemy simulation tests passed.
- Final combined suite: **1,387/1,387 Node tests** and **4/4 offline launcher tests**, no failures.
- Actual 800×450 Chromium gameplay, staged original normal save: enabled developer session; clicked Rain and confirmed held weather; selected and spawned two visible Skoth; cleared only those actors; returned to Dynamic; jumped to the actual underground interior without marking its story discovery; ended developer session back to normal title. The original save remained byte-for-byte unchanged at all seven stages, and browser errors were zero. This was an actual UI/input test, not a full fresh-save chapter or every area/variant test.
