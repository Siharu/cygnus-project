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
      VILLAGE_LANDMARKS.stoneEffigy.inspectLocal,
      'Weathered stone effigy',
      'Rain has worn the carved shoulders smooth. It faces back toward the trees along the wet road, with a careful half-ring of pale river stones left at its mossy plinth.',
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
      VILLAGE_LANDMARKS.handcart.inspectLocal,
      'Overturned handcart',
      'One spoked wheel has settled into the soft verge of the lane. The iron tyre is flaking rust, and grass grows cleanly through the slatted bed.',
    ),
    ext(
      origin,
      VILLAGE_LANDMARKS.seDoorInspect,
      'Boarded cottage door',
      'Three rough planks are nailed across the swollen frame. Around the corner under the eaves, stacked kindling still smells faintly of wet bark.',
    ),
    ext(
      origin,
      VILLAGE_LANDMARKS.nwRuinInspect,
      'Collapsed cottage threshold',
      'The stone roof fell inward long before the rest of the lane went quiet. Moss and ferns grow straight through the cracked stone steps and old ash.',
    ),
    ext(
      origin,
      VILLAGE_LANDMARKS.rootHollow.inspectLocal,
      'Root hollow basin',
      'A split old tree and thick roots grip the collapsed orchard wall. Pale blossoms and reeds crowd the cold, waterlogged earth around the standing pool.',
    ),
    ext(
      origin,
      VILLAGE_LANDMARKS.boBarrel.inspectLocal,
      'Orchard rainwater barrel',
      'Half full of dark, leaf-stained rain. Pruned orchard stumps and a fallen crate sit along the damp wall behind the beds.',
    ),
  ];
}

export const VILLAGE_INTERIOR_NOTES = Object.freeze({
  village_hall: Object.freeze([
    read(
      -0.75,
      -0.95,
      'Long hall table',
      'Rings from enamel mugs overlap near the edge. The benches were pushed straight underneath before someone shut the porch door.',
    ),
    read(
      -4.55,
      -2.95,
      'Parish bookcase',
      'Almanacs, repair notebooks, and a thick weather ledger swell together beneath the creeping vine. Their spine labels have faded pale in the window light.',
      { presentation: 'document' },
    ),
    read(
      3.05,
      -2.55,
      'Overturned desk',
      'Tipped on its edge against the back panel, moss tracking across the dry wood. The loose papers on the floorboards have softened at the corners.',
    ),
    read(
      3.95,
      3.35,
      'Corner rubble and drum',
      'Chunks of fallen mortar lie heaped beside a rusted metal drum. Cold grit has worked its way into the floorboards.',
    ),
  ]),
  village_gardener: Object.freeze([
    read(
      -3.05,
      -3.55,
      'Cracked stone sink',
      'A dark stain runs from the dry drain hole across the porcelain. An earthenware water jug waits on the floor nearby, its rim chipped from years of filling.',
    ),
    read(
      1.25,
      -3.15,
      'Cottage bed',
      'A patched wool quilt was turned neatly back to air. The pillow has sunk flat with damp.',
    ),
    read(
      0.75,
      1.55,
      'Weathered table and bench',
      'Scrubbed boards bare except for dust from the rafters. An open book lies near the bench edge, its damp pages curling upward.',
    ),
    read(
      -2.85,
      2.35,
      'Forgotten seed tins',
      'Rusted seed tins and tangled balls of garden twine fill the open crate. Yellowed planting cards lie bent in the damp cardboard box beside it.',
    ),
  ]),
  village_w4: Object.freeze([
    read(-2.1,-1.5,'Carpenter’s workbench','The vice is still holding a short strip of oak. Fine shavings have swollen into a dark mat beneath it.'),
    read(2.0,-1.6,'Tool rack','Two tools are missing from the dusty outlines. The rest are hanging exactly where they were left.'),
    read(1.6,1.2,'Unfinished wooden box','One side is neatly sanded; the other still has a pencil line across it.'),
  ]),
  village_e3: Object.freeze([
    read(-2.95,0.2,'Village shop counter','The drawer is empty. Beside it, a curled tally sheet lists flour, lamp oil, and soap.'),
    read(2.1,-1.3,'Bare shop shelves','Dust has settled in rings where jars once stood. A small paper packet has split open.'),
    read(1.0,2.15,'Empty delivery crate','The label has dissolved. Someone wrapped its corners with old packing twine.'),
  ]),
  village_e4: Object.freeze([
    read(-0.4,-3.5,'Classroom board','A few chalk marks have survived the damp. There is no date that I can read.'),
    read(0.0,0.0,'Empty classroom','The desks are still facing the board. A wet leaf has found its way onto one of them.'),
    read(4.45,-2.95,'School bookcase','Rain has buckled the pages of the exercise books. Their covers have faded to the same grey.'),
  ]),
  village_east_house: Object.freeze([
    read(
      1.75,
      -1.45,
      'Iron bedstead',
      'Stripped down to bare springs and a sagging corner frame. Rust flakes mark the floorboards beneath the window.',
    ),
    read(
      0.15,
      0.25,
      'Bare table and chair',
      'The single wooden chair sits pushed squarely against the side of the table. Rain has darkened the timber near the sill.',
    ),
    read(
      -2.85,
      -1.25,
      'Wooden cupboard',
      'A heavy wool coat still hangs behind the swollen door, damp at the hem. An empty water jug rests beside the base.',
    ),
    read(
      2.35,
      1.95,
      'Fallen masonry',
      'Broken plaster and damp stone have settled into the corner. Fine white dust clings along the floorboards.',
    ),
  ]),
});
