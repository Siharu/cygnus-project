// One local r187 instance for both the game and its GLTFLoader addon.
// Keep the mutable THREE namespace while experimental migration is in progress.
import * as engine from './build/three.module.js';
import { GLTFLoader } from './examples/jsm/loaders/GLTFLoader.js';
import { installLegacyLighting } from '../../src/env/r187_lighting_compat.js';

const THREE = { ...engine, GLTFLoader };
installLegacyLighting(THREE);
globalThis.THREE = THREE;

export default THREE;
