# Chapter 1 playtest debugger (experiment/area)

Use **Settings → Display → Developer options → Dev mode** to enable the top-right
**PLAYTEST DEBUG** button. The normal game and New Game sequence remain active.
The three asset overlay layers are separately opt-in (off by default). Area jumps,
weather overrides and enemy spawns explicitly enter the separate non-saving
developer sandbox; never use those during a normal Chapter 1 playthrough.

Open the panel and select Mark issue here to capture context and an optional note.
Copy report or Download JSON, then send the report to the developer. No diagnostics
are sent over the network. Up to 320 local events are kept in this tab's separate
session storage, including across reloads; older timeline events are dropped first.
Clear report clears this trace only.

- ERROR: observed JavaScript/resource/restore/travel/checkpoint failure.
- REVIEW: suspicious but not proven, e.g. missing eligible chart cell, long objective
  after substantial movement, slow frames, possible asset overlaps or size problems.
- INFO: initialization, objectives, scene transitions, weather, tracked Chapter 1
  flags, checkpoint results.
- NOTE: playtester observation.

Reports use a small allowlisted snapshot rather than saving or exporting the game
state. Optional private-area context is redacted. No report is collected when Dev
mode is off; no extra world overlay render unless a layer is selected.
The opening/autosave race is also guarded: no story frame or autosave before begin
completes, no chart recording during the intro. Regular manual/auto/export/leave
checkpoints share safety gating for unfinished restore, active pursuit and unsafe
player movement. Explicit encounter rewards retain their existing save behavior.

Base: d967da14c461a82d1caff9d31a44bd2591829568. This is not a full Chapter 1
parity claim; outstanding audit concerns remain in the separate audit report.
Automated Node checks cover trace isolation, bounded reporting, privacy, checkpoint
safety, developer session flags, settings, environment and asset integration.
Browser WebGL is not available in the current QA environment; full visual
playthrough must be confirmed on player hardware.
