// Observational environmental notes for the Secluded Overgrown Village (Map 10).
// Pure ES module with zero Three.js or village_interiors imports to keep module
// loading acyclic. Every entry is strictly observational (t: 'n'): no story flags,
// progression edits, pickups, or references to held mysteries.
import {
  VILLAGE_LANDMARKS,
  VILLAGE_ORIGIN,
  VILLAGE_WELL,
} from './village_layout.js';

const ext = (origin, p, n, note, extra = {}) => ({
  x: origin + p.x,
  z: origin + p.z,
  n,
  note,
  t: 'n',
  ...extra,
});

const read = (dx, dz, n, note, extra = {}) => ({
  dx,
  dz,
  n,
  note,
  t: 'n',
  ...extra,
});

export function VILLAGE_EXTERIOR_NOTES(origin = VILLAGE_ORIGIN) {
  return [
    ext(
      origin,
      VILLAGE_LANDMARKS.milepost.inspectLocal,
      'Overgrown milepost',
      'The painted name is flaking off in green curls. Moss sits thick in the carved arrow pointing up the lane.',
    ),
    ext(
      origin,
      VILLAGE_WELL.inspectLocal,
      'Covered stone well',
      'The slate hood has lost a corner tile. Far below, the rainwater throws back a dim patch of sky.',
    ),
    ext(
      origin,
      VILLAGE_LANDMARKS.noticeboard.inspectLocal,
      'Village noticeboard',
      'A damp parish notice and a seed-swap list have curled behind the glass. Lower sheets softened until only the rusting tacks stayed straight.',
      { presentation: 'document' },
    ),
    ext(
      origin,
      VILLAGE_LANDMARKS.kgInspect,
      'Kitchen garden beds',
      'Twine still links the leaning garden stakes. Weeds and bitter greens have spilled over the timber edging and choked the narrow path.',
    ),
    ext(
      origin,
      VILLAGE_LANDMARKS.hgBench.inspectLocal,
      'Herb garden bench',
      'Two cracked clay pots sit beneath the slats, still holding dried root mats. The wood is grey and soft with lichen.',
    ),
    ext(
      origin,
      VILLAGE_LANDMARKS.seDoorInspect,
      'Swollen cottage door',
      'The timber has wedged tight in the damp frame. Around the corner under the eaves, stacked kindling still smells faintly of wet bark.',
    ),
    ext(
      origin,
      VILLAGE_LANDMARKS.nwRuinInspect,
      'Collapsed cottage threshold',
      'The stone roof fell inward long before the rest of the lane went quiet. Moss and ferns grow straight through the cracked stone steps and old ash.',
    ),
    ext(
      origin,
      VILLAGE_LANDMARKS.boBarrel.inspectLocal,
      'Orchard rainwater barrel',
      'Half full of dark, leaf-stained rain. Pruned orchard stumps beside the fallen crates have put up thin new shoots, left to regrow.',
    ),
  ];
}

export const VILLAGE_INTERIOR_NOTES = Object.freeze({
  village_hall: Object.freeze([
    read(
      -0.75,
      -1.15,
      'Long hall table',
      'Rings from enamel mugs overlap near the edge. The benches were pushed straight underneath before someone shut the porch door.',
    ),
    read(
      -4.55,
      -2.80,
      'Parish bookcase',
      'Almanacs, repair notebooks, and a thick weather ledger swell together on the lower shelf. The spine labels have gone pale in the window light.',
      { presentation: 'document' },
    ),
    read(
      4.00,
      -2.95,
      'Hall cabinet',
      'A folded wool scarf lies in the top drawer beside tarnished cupboard keys and a stub of chalk. The loose papers underneath are damp at the corners.',
    ),
    read(
      3.80,
      2.55,
      'Wooden crate and drum',
      'An empty pine crate next to a rusted metal drum. Fine grit has settled in the floorboards between them.',
    ),
  ]),
  village_gardener: Object.freeze([
    read(
      -2.65,
      -2.75,
      'Cold iron stove',
      'The grate holds a flat nest of grey ash. An earthenware jug waits on the stone slab nearby, its rim chipped from years of filling.',
    ),
    read(
      1.10,
      -3.15,
      'Cottage bed',
      'A patched wool quilt was turned neatly back to air. The pillow has sunk flat with damp.',
    ),
    read(
      1.20,
      1.85,
      'Kitchen table',
      'A chipped enamel mug rests beside two dry garlic bulbs and a worn knife. Grit from the rafters dusts the scrubbed boards.',
    ),
    read(
      -2.75,
      1.85,
      'Forgotten seed tins',
      'Rusted seed tins and tangled balls of garden twine fill the open crate. Yellowed planting cards lie bent in the damp cardboard box beside it.',
    ),
  ]),
  village_east_house: Object.freeze([
    read(
      1.65,
      -1.55,
      'Iron bedstead',
      'Stripped down to bare springs and a sagging corner frame. Rust flakes mark the floorboards beneath the window.',
    ),
    read(
      -0.35,
      0.25,
      'Table and crockery',
      'A stacked plate and two stoneware bowls sit upside down on the bare planks. Rain has darkened the timber near the sill.',
    ),
    read(
      -2.40,
      -1.20,
      'Wooden cupboard',
      'A heavy wool coat still hangs behind the swollen door, damp at the hem. An empty lidded pot rests beside the wainscoting.',
    ),
    read(
      2.35,
      1.80,
      'Corner shelf',
      'Empty glass preserve jars stand along the top plank, lids unscrewed and laid beside them. Their gummed labels slipped off long ago.',
    ),
  ]),
});
