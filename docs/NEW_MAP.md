# Adding a New Map — Environment Checklist

Adding a new outdoor map requires **zero** edits to lighting, sky, weather, audio, or exposure code. Follow these 4 steps:

1. **Add one `MAP_ENV` entry** in `src/env/maps_env.js`:
   - Add the new numeric ID to `MAP_IDS` and `MAP_ENV[id]`.
   - Set `skyYaw` (world Y-rotation of the map's sky dome so compass directions match the camera), `camera` (`'iso'` or `'persp'`), `biome`, `bounds`, `debris`, `water`, `rainFloor`, `groundWet`, `fogBase`, and `ambienceBed`.
   - See `docs/ENV_CONTRACT.md` §4 for the full schema.

2. **Place `roofZones`, `windShelter`, and interior `windows`** in that `MAP_ENV[id]` entry:
   - Add any outdoor overhead cover (`solid`, `canopy`, or `overhang`) to `roofZones` and lee areas to `windShelter` (all coordinates inside `bounds`).
   - If the map has enterable interiors, list each under `interiors` with `id`, `roofKind` (`'tin' | 'wood' | 'concrete' | 'glass'`), `door`, `windows`, and `leaks`.

3. **Run the headless environment check and unit tests**:
   ```bash
   node --test tests/env_maps.test.mjs
   node tools/env_check.mjs <mapId>
   ```
   `env_check.mjs` tests 6 times of day (`06:00`, `12:00`, `18:00`, `21:00`, `00:00`, `03:00`) × 4 weather states (`clear`, `cloudy`, `rain`, `storm`) and fails if sun, moon, key light, or shadow directions disagree or any vector is non-unit.

4. **Done.** No lighting, weather, audio, or sky code needs to be edited.
