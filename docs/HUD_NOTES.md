# Field HUD

The top-left weather card starts compact. Select it with a click or tap to show the current conditions at full opacity. Select it again to collapse. The weather picture, time, signal and active survival indicators remain in the compact card. At rest the card uses 40% opacity and has no gold border.

The opening has a single **>>** button with the accessible name “Skip opening”. Escape, Enter and Space also skip. Tapping the landscape leaves the cutscene running. The regular HUD returns at the checkpoint.

## Finding the Logbook

Open the menu in the upper right. After Bimo’s first scouting run, the HUD highlights the menu and the book until you open the Logbook. The keyboard shortcut defaults to **Tab** and follows rebinding.

The Chapter 1 scouting sequence sets `logbookReviewed` for story progression. Only opening the Logbook sets `logbookOpened` and dismisses the hint. Older slots without this flag will see the hint once the book is available.

## Field ID and objectives

Open the menu with **O** and select **ID**. The four tracks show ranks without revealing the exact amount needed for promotion. Survival reflects both completed routines and exposed travel in rain. See [Chapter 1 progression](CHAPTER_ONE_PROGRESSION.md) for evidence and recovery limits.

The objective guide and save slots use the same Chapter 1 state. The final two investigation prompts remain available until confirmed. Free exploration has no forced waypoint.

## Maintenance

- `src/station/story/ui.js` owns the weather button and its expanded state. `hud_weather_mini.js` paints the landscape. `hud.css` controls layout and opacity.
- `src/station/story/intro.js` and `intro.css` own the opening overlay. `game.js` handles keyboard skips.
- Keep the weather control out of movement gestures in `src/station/touch.js`. Test both sizes with survival warnings, a narrow viewport and the compass open.
