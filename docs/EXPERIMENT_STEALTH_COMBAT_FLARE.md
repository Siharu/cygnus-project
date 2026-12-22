# Experimental stealth, defensive combat and sun flare

Experiment/area only. No new spawns, story changes or merge into protected branches. Ordinary city encounters should be avoidable; combat makes room to flee rather than farms kills.

## Stealth
- Existing Sneak control (default C) slows movement and moderately reduces sight range. Standing in direct sight is never invisibility.
- Soft earth/grass make less footstep noise; gravel, wet ground and loud actions carry farther. Rain/wind mask sound; solid collision footprints block sight and muffle sound.
- Suspicion requires sustained evidence. Brief breaks decay suspicion; longer breaks prompt local search. Enemies pursue remembered positions, not hidden live coordinates.
- Noire's close shadow perception requires unobstructed space; Bloater responds to sound or close presence and may be avoided before its scream; deaf/blind species retain distinct senses. Authored first-city pursuit and station/Silvan safety follow existing gates.

## Defensive combat
- V roll works in ordinary isometric city exploration. A roll costs stamina, has vulnerable startup/landing, and requires displacement during a .08–.38s evade window. A successfully dodged committed attack spends its cooldown, allowing escape. Story pursuit/rope gates remain.
- Tap Space for repel, hold to commit a stronger stagger. Every attack pays its full stamina cost; a tired heavy hold can become a quick repel only if affordable. Ordinary city swings lock facing, slow movement and synchronize animation and sound to windup/contact/recovery.
- Hunger/cold impair recovery. Stamina feedback is a Drifter line, not a persistent RPG meter. Hit interrupts committed attacks during ordinary city combat.
- Touch: hold right to swing, release to commit; swipe right side to roll. Tap still examines.

## Restrained sun flare
Tiny warm optical glow only in outdoor perspective views with a genuinely rendered visible solar disc. Sky alpha marker is written exclusively to main scene target; resolved depth and five samples reject solid objects/cloud-covered sun. Night, interiors, title, special sky events, bad weather, reduced effects and low quality stay clear. Reflection targets retain original alpha. No fake ghosts or HUD overlay; Halos/effects settings disable it.

## Verification
Unit coverage: terrain/weather/hearing, awareness decay, last-known position, species, stamina/phase timing, scene roll gate, timed hit/evade, shader projection/target isolation. Native GLES3 tested actual full post and sky shaders. Controlled browser encounter uses production enemy controller and real sprite assets, not a full-city gameplay route. Continuous city playthrough and device performance still need testing.
