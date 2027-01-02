import {BACKROOM_MAP,BACKROOM_ORIGIN} from '../station/backrooms_layout.js';
import {ISLAND_BOUNDS} from '../station/drift/island_expansion.js';
import {SHIP_DECKS,SHIP_DECK_IDS,SHIP_ORIGINS,SHIP_NAMES,shipDeckBounds} from '../station/drift/decks.js';
import {SECRET_MAP,SECRET_BOUNDS} from '../station/secret_access.js';
import {CITY_INTERIOR_ENV} from '../station/city_interiors.js';
import {CITY_UNDERGROUND_ENV} from '../station/city_underground.js';
// ===== A DIFFERENT SKY — PER-MAP ENVIRONMENT DESCRIPTORS =====
// Single data table describing every map's environment, biome, debris, interiors,
// shelter zones, water, and sky compass yaw (ATMOSPHERE_PLAN.md §3.2).
// Pure ES module (no Three.js dependency). Adding a new map = adding one entry here.

import { CABIN, CABIN_ENV } from '../station/rain_cabin.js';
import { BASE_INTERIOR_ENV } from '../station/base_interiors_layout.js';
import {
  VILLAGE_MAP,
  VILLAGE_BOUNDS,
  VILLAGE_WIND_SHELTER,
  VILLAGE_ROOF_ZONES,
} from '../station/village_layout.js';
import { VILLAGE_INTERIOR_ENV } from '../station/village_interiors.js';

export const VALID_CAMERAS = ['iso', 'persp'];
export const VALID_BIOMES = ['meadow', 'forest', 'city', 'coast', 'road', 'station', 'cliff'];
export const VALID_ROOF_KINDS = ['tin', 'wood', 'concrete', 'glass'];
export const VALID_ROOF_ZONE_KINDS = ['solid', 'canopy', 'overhang'];

export const MAP_ENV = {
  0: {
    id: 0,
    name: 'WNCORE Station 01',
    skyYaw: 0,
    camera: 'iso',
    biome: 'station',
    bounds: { x0: -36, x1: 36, z0: -36, z1: 36 },
    debris: {
      kinds: ['leaf', 'grass', 'twig', 'paper'],
      tint: [
        [0.34, 0.28, 0.20],
        [0.28, 0.34, 0.22],
        [0.58, 0.56, 0.50],
      ],
      density: 0.7,
    },
    // Lee zones behind relay station, depot, shed, cottage, booth, and ruin walls (all inside bounds; (0,0) and spawn stay open)
    windShelter: [
      { box: { x0: -19, x1: -9.5, z0: -19, z1: -9.5 }, factor: 0.6 },
      { box: { x0: -36, x1: -26, z0: -12, z1: -1.5 }, factor: 0.65 },
      { box: { x0: -4, x1: 5, z0: -20, z1: -10.5 }, factor: 0.55 },
      { box: { x0: 10.5, x1: 20, z0: -7.5, z1: 4.5 }, factor: 0.6 },
      { box: { x0: -15.5, x1: -7.5, z0: 6.0, z1: 12.6 }, factor: 0.55 },
      { box: { x0: 25.5, x1: 36, z0: -19, z1: -6.5 }, factor: 0.45 },
    ],
    // Outdoor overhead shelter: relay entry, depot awning, cottage porch, checkpoint canopy, shed eaves, water tower deck, ruin doorway
    roofZones: [
      { box: { x0: -14.2, x1: -10.2, z0: -17.2, z1: -13.2 }, kind: 'overhang', factor: 0.9 },
      { box: { x0: -35.8, x1: -26.8, z0: -5.4, z1: -1.8 }, kind: 'overhang', factor: 0.9 },
      { box: { x0: 11.2, x1: 18.8, z0: 0.4, z1: 3.8 }, kind: 'overhang', factor: 0.85 },
      { box: { x0: -14.8, x1: -8.0, z0: 6.8, z1: 12.4 }, kind: 'overhang', factor: 0.85 },
      { box: { x0: -3.2, x1: 4.2, z0: -13.4, z1: -10.8 }, kind: 'overhang', factor: 0.8 },
      { box: { x0: 6.4, x1: 12.0, z0: -28.0, z1: -25.4 }, kind: 'overhang', factor: 0.7 },
      { box: { x0: 26.2, x1: 31.8, z0: -10.0, z1: -6.8 }, kind: 'overhang', factor: 0.55 },
    ],
    // All 10 station interiors live on map 0. roofKind judged from exterior building art sprites.
    // Windows aligned to wall sprites in interior_layout.js / interiors_hub_layout.js;
    // rooms lacking window art (cottage, shed, depot clerestory) carry card:true + artNote for Siharu.
    interiors: [
      {
        id: 'relay0',
        name: 'Control room',
        roofKind: 'concrete',
        baseOpenness: 0.18,
        windows: [
          { pos: [-4.67, 3.78, -7.0], size: [2.18, 1.32], facing: [0, 0, -1], kind: 'boarded', hasGlass: true, card: false },
          { pos: [-7.0, 3.78, 0.0], size: [2.18, 1.32], facing: [-1, 0, 0], kind: 'boarded', hasGlass: true, card: false },
        ],
        leaks: [{ pos: [3.2, -4.5], rate: 0.15 }],
        door: { pos: [-7.0, 0, 4.67], facing: [-1, 0, 0], exterior: true, ajar: 0.72 },
      },
      {
        id: 'relay1',
        name: 'Equipment room',
        roofKind: 'concrete',
        baseOpenness: 0.12,
        windows: [
          { pos: [0.0, 3.78, -7.0], size: [2.18, 1.32], facing: [0, 0, -1], kind: 'boarded', hasGlass: true, card: false },
        ],
        leaks: [{ pos: [-1.2, -4.8], rate: 0.25 }],
        door: { pos: [4.6, 0, 4.4], exterior: false },
      },
      {
        id: 'relay2',
        name: 'Briefing office',
        roofKind: 'concrete',
        baseOpenness: 0.15,
        windows: [
          { pos: [4.67, 3.78, -7.0], size: [2.18, 1.32], facing: [0, 0, -1], kind: 'boarded', hasGlass: true, card: false },
        ],
        leaks: [{ pos: [2.8, -5.2], rate: 0.1 }],
        door: { pos: [4.6, 0, 4.4], exterior: false },
      },
      {
        id: 'cottage',
        name: "Operator's cottage",
        // Timber cabin walls/floorboards; weathered corrugated panels over wood rafters.
        roofKind: 'wood',
        baseOpenness: 0.2,
        windows: [
          { pos: [0.0, 2.55, -5.55], size: [1.85, 1.45], facing: [0, 0, -1], kind: 'glass', hasGlass: true, card: true, cardStyle: 'wood', artNote: 'Cottage back wall art is solid wallpaper; replace wood-framed window light card with painted window.' },
          { pos: [6.64, 2.55, -5.55], size: [1.85, 1.45], facing: [0, 0, -1], kind: 'glass', hasGlass: true, card: true, cardStyle: 'wood', artNote: 'East bunk window, clear of the wardrobe and stovepipe.' },
        ],
        leaks: [],
        door: { pos: [-5.55, 0, 2.77], facing: [-1, 0, 0], exterior: true, ajar: 0.78 },
      },
      {
        id: 'booth',
        name: 'Checkpoint booth',
        // Flat poured-concrete slab roof with dish mount; wide glass service windows.
        roofKind: 'concrete',
        baseOpenness: 0.35,
        windows: [
          { pos: [-5.55, 2.88, -2.77], size: [4.05, 1.85], facing: [-1, 0, 0], kind: 'glass', hasGlass: true, card: false },
          { pos: [-5.55, 2.88, 2.77], size: [4.05, 1.85], facing: [-1, 0, 0], kind: 'glass', hasGlass: true, card: false },
        ],
        leaks: [{ pos: [1.8, -4.4], rate: 0.12 }],
        door: { pos: [2.77, 0, -5.55], facing: [0, 0, -1], exterior: true, ajar: 0.82 },
      },
      {
        id: 'wtower',
        name: 'Pump room',
        // Riveted sheet-metal conical tank roof and metal grating interior.
        roofKind: 'tin',
        baseOpenness: 0.14,
        windows: [],
        leaks: [
          { pos: [-3.9, 2.4], rate: 0.45 },
          { pos: [-0.9, 3.9], rate: 0.35 },
        ],
        door: { pos: [-2.53, 0, -5.05], facing: [0, 0, -1], exterior: true, ajar: 0.75 },
      },
      {
        id: 'shed',
        name: 'Utility shed',
        // Corrugated sheet-metal roof and walls.
        roofKind: 'tin',
        baseOpenness: 0.22,
        windows: [
          { pos: [-4.94, 2.85, -2.35], size: [1.85, 1.05], facing: [-1, 0, 0], kind: 'glass', hasGlass: true, card: true, cardStyle: 'metal', artNote: 'Shed corrugated left wall lacks window art; replace workshop window card above workbench.' },
          { pos: [-4.94, 2.85, 2.55], size: [1.85, 1.05], facing: [-1, 0, 0], kind: 'glass', hasGlass: true, card: true, cardStyle: 'metal', artNote: 'Shed corrugated left wall lacks window art; replace workshop window card near jerry cans.' },
        ],
        leaks: [{ pos: [2.2, -3.6], rate: 0.2 }],
        door: { pos: [-2.47, 0, -4.94], facing: [0, 0, -1], exterior: true, ajar: 0.48 },
      },
      {
        id: 'depot',
        name: 'Maintenance depot',
        // Corrugated rusty tin roof with raised roller bay shutter and open personnel doorway.
        roofKind: 'tin',
        baseOpenness: 0.38,
        windows: [
          { pos: [0.0, 0.85, -5.49], size: [3.6, 1.2], facing: [0, 0, -1], kind: 'opening', hasGlass: false, card: false },
          { pos: [-8.23, 1.9, 2.74], size: [1.5, 2.6], facing: [-1, 0, 0], kind: 'opening', hasGlass: false, card: false },
          { pos: [-8.23, 3.35, -2.74], size: [2.7, 0.95], facing: [-1, 0, 0], kind: 'glass', hasGlass: true, card: true, cardStyle: 'metal', artNote: 'Depot left wall lacks upper glazing; replace high factory clerestory window card.' },
        ],
        leaks: [
          { pos: [-3.4, -2.0], rate: 0.3 },
          { pos: [3.8, 1.2], rate: 0.25 },
        ],
        door: { pos: [0.0, 0, -5.49], facing: [0, 0, -1], exterior: true, ajar: 0.86 },
      },
      {
        id: 'wtch',
        name: 'Watchtower',
        // Wooden lookout cab with hipped roof and panoramic observation windows/slits.
        roofKind: 'wood',
        baseOpenness: 0.45,
        windows: [
          { pos: [2.98, 3.7, -5.49], size: [3.95, 2.15], facing: [0, 0, -1], kind: 'glass', hasGlass: true, card: false },
          { pos: [-5.49, 3.4, -2.39], size: [3.2, 0.65], facing: [-1, 0, 0], kind: 'slit', hasGlass: true, card: false },
          { pos: [-5.49, 3.4, 3.09], size: [3.2, 0.65], facing: [-1, 0, 0], kind: 'slit', hasGlass: true, card: false },
        ],
        leaks: [],
        door: { pos: [2.74, 0, -2.74], exterior: false },
      },
      {
        id: 'ruin',
        name: 'Collapsed building',
        // Cracked concrete structure with collapsed roof opening to the sky.
        roofKind: 'concrete',
        baseOpenness: 0.75,
        openRoof: true,
        windows: [
          { pos: [-3.03, 2.35, -6.07], size: [2.5, 1.65], facing: [0, 0, -1], kind: 'opening', hasGlass: false, card: false },
          { pos: [-6.07, 2.7, -3.03], size: [2.9, 1.85], facing: [-1, 0, 0], kind: 'opening', hasGlass: false, card: false },
          { pos: [-6.07, 3.1, 3.03], size: [2.65, 2.35], facing: [-1, 0, 0], kind: 'opening', hasGlass: false, card: false },
        ],
        leaks: [
          { pos: [-0.3, -1.2], rate: 0.85 },
          { pos: [-3.0, 3.0], rate: 0.7 },
          { pos: [-5.3, 3.6], rate: 0.5 },
        ],
        door: { pos: [3.03, 0, -6.07], facing: [0, 0, -1], exterior: true, ajar: 1.0 },
      },
    ],
    water: null,
    rainFloor: 0,
    groundWet: 0.25,
    fogBase: 0.0135,
    ambienceBed: 'station',
  },

  1: {
    id: 1,
    name: 'Silvan',
    skyYaw: 0,
    camera: 'iso',
    biome: 'forest',
    bounds: { x0: 884, x1: 1116, z0: -40, z1: 40 },
    debris: {
      kinds: ['leaf', 'twig', 'spore', 'petal'],
      tint: [
        [0.24, 0.34, 0.20],
        [0.36, 0.27, 0.16],
        [0.68, 0.78, 0.72],
      ],
      density: 1.0,
    },
    // Dense forest wind-shelter stands away from river clearing (968..1012 stays breezy)
    windShelter: [
      { box: { x0: 890, x1: 968, z0: -38, z1: 38 }, factor: 0.45 },
      { box: { x0: 1012, x1: 1112, z0: -38, z1: 38 }, factor: 0.45 },
    ],
    // Tree-canopy roofZones (0.28 general canopy; denser shelter under the hollow banyan at x~1094)
    roofZones: [
      { box: { x0: 890, x1: 968, z0: -38, z1: 38 }, kind: 'canopy', factor: 0.28 },
      { box: { x0: 1012, x1: 1112, z0: -38, z1: 38 }, kind: 'canopy', factor: 0.28 },
      { box: { x0: 1088, x1: 1100, z0: -14, z1: 14 }, kind: 'canopy', factor: 0.65 },
    ],
    interiors: [],
    water: { level: 0.03, reflect: true },
    rainFloor: 0,
    groundWet: 0.35,
    fogBase: 0.0105,
    ambienceBed: 'forest',
  },

  2: {
    id: 2,
    name: 'City',
    skyYaw: 0,
    camera: 'iso',
    biome: 'city',
    bounds: { x0: -150, x1: 150, z0: 706.4, z1: 1169 },
    debris: {
      kinds: ['paper', 'leaf', 'dust'],
      tint: [
        [0.66, 0.64, 0.58],
        [0.32, 0.28, 0.22],
        [0.48, 0.50, 0.54],
      ],
      density: 0.85,
    },
    // City street-canyon lee zones along building blocks (southern seafront stays exposed)
    windShelter: [
      { box: { x0: -40, x1: -6, z0: 1016, z1: 1046 }, factor: 0.55 },
      { box: { x0: -42, x1: -7, z0: 998, z1: 1007 }, factor: 0.5 },
      { box: { x0: 11, x1: 44, z0: 952, z1: 1002 }, factor: 0.55 },
      { box: { x0: 11, x1: 42, z0: 1016, z1: 1048 }, factor: 0.5 },
    ],
    // Shop awnings and industrial overhang zones (world coords = OX=0, OZ=1000)
    roofZones: [
      { box: { x0: -10.5, x1: -7.0, z0: 1017.5, z1: 1044.0 }, kind: 'overhang', factor: 0.85 },
      { box: { x0: -37.0, x1: -8.5, z0: 1001.5, z1: 1005.0 }, kind: 'overhang', factor: 0.8 },
      { box: { x0: 12.5, x1: 39.0, z0: 997.5, z1: 1001.0 }, kind: 'overhang', factor: 0.78 },
    ],
    interiors: [CITY_UNDERGROUND_ENV,...CITY_INTERIOR_ENV],
    water: { level: -0.02, reflect: true },
    rainFloor: 0,
    groundWet: 0.30,
    fogBase: 0.0100,
    ambienceBed: 'city',
  },

  3: {
    id: 3,
    name: 'Overlook',
    skyYaw: Math.PI,
    camera: 'persp',
    biome: 'cliff',
    bounds: { x0: 1991.5, x1: 2008.5, z0: 2000.7, z1: 2014.8 },
    debris: {
      kinds: ['leaf', 'grass', 'twig'],
      tint: [
        [0.28, 0.34, 0.22],
        [0.38, 0.30, 0.18],
      ],
      density: 0.8,
    },
    // Shelter near cliffside pines back from the exposed rim
    windShelter: [
      { box: { x0: 1992, x1: 2008, z0: 2010.5, z1: 2014.6 }, factor: 0.35 },
    ],
    // Overhanging pine bough canopy at trail entry
    roofZones: [
      { box: { x0: 1993, x1: 2007, z0: 2011.2, z1: 2014.6 }, kind: 'canopy', factor: 0.25 },
    ],
    interiors: [],
    water: { level: -55.6, reflect: true },
    rainFloor: -9,
    groundWet: 0.20,
    fogBase: 0.0031,
    ambienceBed: 'cliff',
  },

  4: {
    id: 4,
    name: 'Meadow',
    skyYaw: Math.PI,
    camera: 'persp',
    biome: 'meadow',
    bounds: { x0: 2974, x1: 3026, z0: 2898, z1: 3034 },
    debris: {
      kinds: ['grass', 'petal', 'leaf', 'spore'],
      tint: [
        [0.34, 0.44, 0.24],
        [0.84, 0.80, 0.62],
        [0.76, 0.84, 0.72],
      ],
      density: 0.95,
    },
    // Lee strip along the far north tree line (rest of the meadow is open)
    windShelter: [
      { box: { x0: 2976, x1: 3024, z0: 2898.5, z1: 2908 }, factor: 0.38 },
    ],
    // Open meadow: no overhead roof zones.
    roofZones: [],
    interiors: [],
    water: null,
    rainFloor: 0,
    groundWet: 0.25,
    fogBase: 0.0035,
    ambienceBed: 'meadow',
  },

  5: {
    id: 5,
    name: 'Wet road',
    skyYaw: Math.PI,
    camera: 'persp',
    biome: 'road',
    bounds: { x0: 3960, x1: 4040, z0: 3888, z1: 4030 },
    debris: {
      kinds: ['leaf', 'twig', 'petal'],
      tint: [
        [0.32, 0.26, 0.18],
        [0.22, 0.32, 0.20],
      ],
      density: 0.9,
    },
    // The lit hut's roof and porch provide a genuine dry refuge beyond the tree canopy.
    windShelter: [
      { box: { x0: 3985, x1: 4038, z0: 3890, z1: 4028 }, factor: 0.45 },
      { box: CABIN.porch, factor: .72 },
    ],
    roofZones: [
      { box: { x0: 3988, x1: 4038, z0: 3890, z1: 4028 }, kind: 'canopy', factor: 0.38 },
      { box: CABIN.porch, kind:'overhang', factor:.94 },
    ],
    interiors: [CABIN_ENV],
    water: null,
    rainFloor: 0,
    groundWet: 0.85,
    fogBase: 0.0080,
    ambienceBed: 'road',
  },

  6: {
    id: 6,
    name: 'Embankment road',
    environment: {drainage:.72},
    skyYaw: Math.PI,
    camera: 'persp',
    biome: 'road',
    bounds: { x0: 4935, x1: 5024, z0: 4735, z1: 5030 },
    debris: {
      kinds: ['grass', 'leaf', 'dust'],
      tint: [
        [0.38, 0.42, 0.24],
        [0.46, 0.36, 0.22],
      ],
      density: 0.65,
    },
    // Small lee shelter near the lone roadside tree (world x~5011.5, z~4991)
    windShelter: [
      { box: { x0: 5006, x1: 5017, z0: 4986, z1: 4996 }, factor: 0.30 },
    ],
    // Open embankment road: no overhead roof zones.
    roofZones: [],
    interiors: [],
    water: null,
    rainFloor: 0,
    groundWet: 0.25,
    fogBase: 0.0030,
    ambienceBed: 'road',
  },
  7: {
    id: 7,
    name: 'Unmarked compound',
    environment: {drainage:.35},
    skyYaw: 0,
    camera: 'iso',
    biome: 'station',
    bounds: { x0: 5971, x1: 6029, z0: 5971, z1: 6027 },
    debris: { kinds: ['leaf', 'grass', 'paper'], tint: [[.32,.34,.25],[.44,.45,.40]], density: .58 },
    windShelter: [],
    roofZones: [],
    interiors: BASE_INTERIOR_ENV,
    water: null,
    rainFloor: 0,
    groundWet: .72,
    fogBase: .009,
    ambienceBed: 'road',
  },
  8: {
    id:8,name:'Deepwood',skyYaw:Math.PI,camera:'persp',biome:'forest',
    bounds:{x0:6922,x1:7084,z0:6753,z1:7025},
    environment:{humidity:.82,canopy:.82,windExposure:.65,drainage:.38},
    debris:{kinds:['leaf','twig','spore','petal'],tint:[[.27,.33,.20],[.37,.28,.19],[.67,.73,.69]],density:.85},
    windShelter:[{box:{x0:6924,x1:7054,z0:6780,z1:7024},factor:.58},{box:{x0:7054,x1:7082,z0:6900,z1:7024},factor:.5}],
    roofZones:[{box:{x0:6924,x1:7054,z0:6790,z1:7024},kind:'canopy',factor:.47},{box:{x0:7054,x1:7082,z0:6900,z1:7024},kind:'canopy',factor:.4}],
    interiors:[],water:{level:.35,reflect:true},rainFloor:0,groundWet:.45,fogBase:.005,ambienceBed:'forest'
  },
  12: {
    id:12,name:'Low Water',skyYaw:Math.PI,camera:'iso',biome:'coast',
    bounds:{x0:10960,x1:11040,z0:10949,z1:11051},
    environment:{humidity:.88,canopy:.09,windExposure:1,drainage:.46},
    debris:{kinds:['leaf','twig'],tint:[[.25,.3,.22],[.34,.29,.2]],density:.24},
    windShelter:[],roofZones:[],interiors:[],water:{level:-.33,reflect:false},
    rainFloor:0,groundWet:.57,fogBase:.011,ambienceBed:'coast'
  },
  13: {
    id:13,name:'The Listening Field',skyYaw:Math.PI,camera:'iso',biome:'forest',
    bounds:{x0:11960,x1:12040,z0:11949,z1:12051},
    environment:{humidity:.75,canopy:.36,windExposure:.72,drainage:.57},
    debris:{kinds:['leaf','spore'],tint:[[.31,.34,.19],[.68,.57,.44]],density:.57},
    windShelter:[],roofZones:[],interiors:[],water:{level:-.33,reflect:false},
    rainFloor:0,groundWet:.32,fogBase:.014,ambienceBed:'forest'
  },
  14: {
    id:14,name:'Outer deck',skyYaw:Math.PI,camera:'iso',biome:'coast',bounds:{x0:14442,x1:14558,z0:14487,z1:14513},
    environment:{humidity:.73,canopy:0,windExposure:0.85,drainage:.55},
    debris:{kinds:['leaf','twig'],tint:[[.30,.34,.29]],density:0.24},
    windShelter:[],roofZones:[],interiors:[],water:{level:-4.48,reflect:false},rainFloor:0,groundWet:0.4,fogBase:.009,ambienceBed:'coast'
  },
  16: {
    id:16,name:'East Siding',skyYaw:Math.PI,camera:'iso',biome:'coast',bounds:{x0:16912,x1:17088,z0:16912,z1:17088},
    environment:{humidity:.73,canopy:0,windExposure:0.85,drainage:.55},
    debris:{kinds:['leaf','twig'],tint:[[.30,.34,.29]],density:0.24},
    windShelter:[],roofZones:[],interiors:[],water:{level:-0.33,reflect:false},rainFloor:0,groundWet:0.4,fogBase:.009,ambienceBed:'road'
  },
  17: {
    id:17,name:'Uncharted island',skyYaw:Math.PI,camera:'iso',biome:'forest',bounds:ISLAND_BOUNDS,
    environment:{humidity:.73,canopy:0,windExposure:0.85,drainage:.55},
    debris:{kinds:['leaf','twig'],tint:[[.30,.34,.29]],density:0.24},
    windShelter:[],roofZones:[],interiors:[],water:{level:-0.33,reflect:false},rainFloor:0,groundWet:0.4,fogBase:.009,ambienceBed:'coast'
  },
  ...Object.fromEntries(SHIP_DECK_IDS.map(id=>{
   const d=SHIP_DECKS[id],bounds=shipDeckBounds(id),O=SHIP_ORIGINS[id],out=d.roof,
    roof=out?null:id===18?{...bounds,z0:O-6.8,z1:O+3.8}:id===19?{...bounds,z0:O-6.2,z1:O+3}:bounds;
   return [id,{id,name:SHIP_NAMES[id],skyYaw:Math.PI,camera:'iso',biome:out?'coast':'station',bounds,
    environment:{humidity:.73,canopy:0,windExposure:out?.85:0,drainage:.55},debris:{kinds:['leaf','twig'],tint:[[.30,.34,.29]],density:0},
    windShelter:roof?[{box:roof,factor:1}]:[],roofZones:roof?[{box:roof,kind:'solid',factor:1}]:[],interiors:[],
    water:null,rainFloor:0,groundWet:out?.4:0,fogBase:.009,ambienceBed:out?'coast':'road'}]
  })),
  26: {
    id:26,name:'Lantern Reef',skyYaw:0,camera:'iso',biome:'coast',
    bounds:{x0:26944,x1:27056,z0:26944,z1:27056},
    environment:{humidity:.95,canopy:0,windExposure:0,drainage:0},
    debris:{kinds:['leaf'],tint:[[.16,.33,.27]],density:0},
    windShelter:[],roofZones:[],interiors:[],water:null,rainFloor:0,groundWet:.8,fogBase:.025,ambienceBed:'coast'
  },
  [BACKROOM_MAP]: {
    // Only the shared light/roof receiver needs a finite sample envelope.
    // The playable rooms stream indefinitely outside it; localShelter is
    // authoritative everywhere and no sun, rain or wind is rendered here.
    id:BACKROOM_MAP,name:'Unsurveyed interior',skyYaw:0,camera:'iso',biome:'station',
    bounds:{x0:BACKROOM_ORIGIN-40,x1:BACKROOM_ORIGIN+40,z0:BACKROOM_ORIGIN-40,z1:BACKROOM_ORIGIN+40},
    environment:{humidity:.45,canopy:0,windExposure:0,drainage:.95},
    debris:{kinds:['paper'],tint:[[.30,.29,.21]],density:0},
    windShelter:[],roofZones:[],interiors:[],water:null,rainFloor:0,groundWet:0,fogBase:.007,ambienceBed:'road'
  },
  [SECRET_MAP]: {
    id:SECRET_MAP,name:'Uncharted',skyYaw:0,camera:'iso',biome:'forest',
    bounds:{...SECRET_BOUNDS},
    environment:{humidity:.71,canopy:.63,windExposure:.44,drainage:.55},
    debris:{kinds:['leaf','petal','twig'],tint:[[.28,.35,.23],[.48,.40,.28],[.58,.50,.40]],density:.45},
    windShelter:[],roofZones:[],interiors:[],water:null,
    rainFloor:0,groundWet:.3,fogBase:.006,ambienceBed:'forest'
  },
  [VILLAGE_MAP]: {
    id: VILLAGE_MAP,
    name: 'Overgrown Village',
    skyYaw: 0,
    camera: 'iso',
    biome: 'forest',
    bounds: { ...VILLAGE_BOUNDS },
    debris: {
      kinds: ['leaf', 'twig', 'petal', 'spore'],
      tint: [
        [0.28, 0.36, 0.22],
        [0.38, 0.29, 0.18],
        [0.64, 0.70, 0.58],
      ],
      density: 0.78,
    },
    windShelter: VILLAGE_WIND_SHELTER,
    roofZones: VILLAGE_ROOF_ZONES,
    interiors: VILLAGE_INTERIOR_ENV,
    water: null,
    rainFloor: 0,
    groundWet: 0.55,
    fogBase: 0.0115,
    ambienceBed: 'forest',
  },
};

export const MAP_IDS = Object.values(MAP_ENV).map(entry => entry.id);

export function getMapEnv(mapId) {
  return MAP_ENV[mapId] || MAP_ENV[0];
}

export function resolveInteriorId(room, building) {
  if (room === null || room === undefined || room < 0) return null;
  if (room === 9) return building || null;
  return 'relay' + room;
}

export function getInteriorEnv(mapId, interiorId) {
  if (!interiorId) return null;
  const m = getMapEnv(mapId);
  if (!m || !Array.isArray(m.interiors)) return null;
  for (let i = 0; i < m.interiors.length; i++) {
    if (m.interiors[i].id === interiorId) return m.interiors[i];
  }
  return null;
}
