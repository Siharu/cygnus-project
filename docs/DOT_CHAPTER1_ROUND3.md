# Chapter 1 follow-up — native manual and pending reviewer issues

Experimental branch only; do not integrate this into production. The approved
frosted-glass field guide was published in 4de10a5; the normal menu opens the
actual 11 native-art plates with original unlock gates and binds.

## Repairs in this change
- The current known cottage table objective wins normal eligible interaction
  focus at the authored spawn, but X/tap-next and captured manual selection still
  win. No new reach, quest gate, or discovery marker.
- The original scene roll policy now determines the mobile button: legal scenes
  show the Dodge icon, non-roll scenes show the crouch glyph and HOLD. No change
  to roll eligibility or gesture timing.
- Tower and ordinary room fade boundaries synchronously clear stale interaction
  selection and prompt. A very slow live software-WebGL frame after descending
  the tower had shown the previous floor's downstairs selection before the new
  room was ready. The regression covers both fade boundaries; live replay of
  that precise transient on the new revision is still outstanding.
- Companion audio: prevent simultaneous duplicate pen calls, use existing native
  hiding cat sample with spatial routing outside, keep the intentional exterior
  barking clue (the available recorded dog clip is a whimper), one animal voice
  at a time with urgent cue priority, one-shot pet/lift and greeting events,
  reset event latch on absence, disconnect finished audio nodes. Existing
  companion art and score are untouched.
- The native crate code itself needed no change: added source transaction and
  visual queue tests covering full/partial inventory, no duplicate grant,
  visual ordering and safe missing-art/cancel fallback.

## Evidence
- 4de10a5 complete Node suite: 1,584/1,584. The integrated follow-up suite:
  **1,592/1,592**, plus separate focused browser DOM controls checks at
  320x568, 393x720, and 667x375 at enlarged settings.
- Actual WebGL game on 4de10a5 resumed the earlier genuine round-two cottage
  autosave without rewriting its story. H opened real native art with computed
  frosted-glass filter; Escape resumed the same coordinate. Legitimate first
  relay door now immediately showed the correct control-room objective, no
  erroneous EXIT. All four clues were recorded, both ascending stair calls
  completed, the briefing survey recorded and the real HQ report sent.
- Source/UI evidence is not full hardware acceptance. The remaining natural
  route through companions, rope, city pursuit and return, and actual crate
  hand contact/audio listening are still being tested. The prior staged final
  trace passed, but does not certify the missing middle.
