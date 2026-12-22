# Optional local physical-audio pack

No third-party audio is distributed in this public repository. All six physical cues have local procedural fallbacks.

For a private installation only, install legally authorized WAV samples with these filenames: `wet_footstep.wav`, `rusty_door.wav`, `paper.wav`, `radio_click.wav`, `clothing.wav`, `distant_metal.wav`. Recommended format: mono PCM16, 44.1 kHz, no background ambience, no more than 10 seconds per file. To enable on your own offline build, use browser developer console `localStorage.setItem('cygnus.physicalAudioPack','1')`, refresh, and start the game. Remove that key to use the original procedural fallback again. No service/API credentials or network connection are required; missing or corrupt samples are immediately handled by synthesized effects. Do not enable an absent pack on the public preview.

ElevenLabs generation terms govern any clips made using that service. Free-account results are for private non-commercial experiments only; do not publish isolated audio or commit these WAVs. Check entitlement before distributing a paid game.
