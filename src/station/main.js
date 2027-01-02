import {actorLightState,createOutdoorActorMaterial} from '../env/actor_surface_light.js';
import {createBackroomsHum} from './backrooms_audio.js';
import {BACKROOM_MAP,backroomEdgeAllowed} from './backrooms_layout.js';
import {BACKROOM_CAMERA} from './backrooms_camera.js';
import {isTide} from './tide/layout.js';
import {isDrift,crossing} from './drift/layout.js';
import {isShipDeck,shipNextHop} from './drift/decks.js';
import {lightAtActor} from './field_response.js';
import {REEF_ID,reefNaturalEdgeAllowed} from './drift/reef_layout.js';
const isOffshore=m=>isDrift(m)||m===REEF_ID;
const isCoast=m=>isTide(m)||isOffshore(m);
import {advanceSky,selectSky} from './tide/sky.js';
import {createTideAudio} from './tide/sound.js';
import {SECRET_MAP,SECRET_PARENT,SECRET_ENTRY_RANGE,SECRET_DEFEATED,secretEdgeAllowed,secretResumePosition} from './secret_access.js';
import {SECRET_SPECIMEN_POS} from './secret_reward.js';
import {createSecretMusic} from './secret_music.js';
import {clampWorldZoom,shipExplorationZoom,worldZoomForView,worldZoomFocus,worldZoomCompose,updateOrthographicZoom} from './camera_zoom.js';
import {depthFocusTier,writeFocusAnchor} from '../env/depth_focus.js';
import {isPlayerStaggered,beginPlayerStagger,staggerPace,staggerLean,clearPlayerStagger} from './player_stagger.js';
import {crowbarSwingPose} from './crowbar_swing.js';
import {createDrifterMotionClock,drifterFacingCell} from './drifter_motion.js';
import {permitFieldSprint,restoreFieldStamina,normalizeStamina} from './player_stamina.js';
import {playerMotorSlices} from './player_motor.js';
import {createStrikeRefraction,strikePose,STRIKE_REFRACTION_GLSL} from './strike_vfx.js';
import {createInteriorActorMaterial,applyInteriorActorMaterial} from './interior_actor.js';
import { daylightSpriteState, installDaylightSprite, DAYLIGHT_ACCENT_GLSL } from './daylight_sprite.js';
import { updateSunFlare, SUN_FLARE_DECL_GLSL, SUN_FLARE_GLSL } from '../env/sun_flare.js';
import { withPuddleReflection } from './puddle_reflection_state.js';
import { entersFarSide, stationReturnGate, savedWorldPosition, stationRestorePlan, safeStationRestorePosition } from './story/travel.js';
import { reactionWeight, REACTION_ZOOM } from './story_beat.js';
import { createStoryScore } from './story_score.js';
import {relayMirror} from './relay_mirror.js';
import {meetingLines} from './story/animal_lines.js';
import {fieldSkill,fieldCue,sampleTrail,expeditionLeg} from './companion_field.js';
import { TREE_LINE } from './story/pace.js';
import { disrupted,createGhuulRefraction,GHUUL_REFRACTION_GLSL } from './ghuul.js';
import { createImpact, IMPACT_GLSL } from './impact.js';
import { loadDepot } from './depot.js';
import { buildCottage } from './cottage.js';
import { CABIN } from './rain_cabin.js';
import { inQuarters } from './interiors_hub_layout.js';
import {citySearchDestinations} from './story/city_search.js';
import {figureChoiceFramed} from './story/encounter.js';
import {chartExteriorAnchor} from './story/chart_exterior_anchor.js';
import {positionSurveyed} from './story/chart_exploration.js';
import {fieldMarkerKnown,stationCompassDestinations} from './story/compass_discovery.js';
import {createDevAreaNavigator} from './story/dev_areas.js';
import {CITY_UNDERGROUND_ID,CITY_COLLAPSE,shouldFallInCity,undergroundRestore} from './city_underground.js';
import {CAVE_LAYOUT,CAVE_FUNGI,caveRouteToExit,moveCavePlayer,caveCanStand,canWitnessGiantMushroom} from './cave_layout.js';
import {caveFloorHeight} from './cave_terrain.js';
import {caveRevealFrame,caveRevealWeight,caveCinematicPose,canRevealCavern,CAVE_REVEAL_DURATION} from './cave_camera.js';
import {isCityInterior,CITY_INTERIOR_DOORS,cityInteriorDoor,cityInteriorRestore} from './city_interiors.js';
import { createInteractionFocus,roomObjectiveProp } from './interaction_focus.js';
import { createEmissionMap } from '../env/emission.js';
import {createSpriteShadows} from './sprite_shadows.js';
import { A } from './assets.js';
import { META } from './meta.js';
import { createInterior } from './interior.js';
import { LAYOUT } from './interior_layout.js';
import { createCheckpoint } from './checkpoint.js';
import { bakeStationApproaches, hidesCottageSteps } from './station_yard.js';
import {stationGateRoute} from './station_gate_route.js';
import {createCollisionNavigator,collisionSegmentClear} from './collision_navigation.js';
import {createCityQuestNavigator} from './city_quest_route.js';
import {resolveBarrierInspection,barrierInspectionEligible} from './station_barrier_inspection.js';
import {verifyRidgeRoad,ridgeRoadBlocked,verifyRidgeFootAccess,verifyCityRoadEdge} from './story/ridge_route.js';
import { moveStationPlayer, stationPositionClear } from './station_collision.js';
import {createAvatarOcclusion} from './avatar_occlusion.js';
import {createBootProgress} from './boot_progress.js';
import {isBaseInterior,baseDoorPosition,baseRoomRestore} from './base_interiors_layout.js';
import {isVillageInterior,villageDoorPosition,villageRoomRestore} from './village_interiors.js';
import {resolveMeadowVista,villageFlowerCameraPose} from './village_meadow_camera.js';
import { createStationFences, clearScenery } from './fences.js';
import {loadRelayPower} from './relay_power.js';
import { createSfx, pickSurface } from './sfx.js';
import {createCityRoadOcclusion} from './city_light_occlusion.js';
import {softGroundTile} from './soft_ground.js';
import {paintStationGroundDetails,stationPaveVariant,paintStationSurfaceFeatures,stationSoilNativeWeight} from './station_ground_detail.js';
import { createAtmosFx } from './atmos_fx.js';
import { installTouch, isPrimaryTouch } from './touch.js';
import { createWorldPrompt } from './world_prompt.js';
import {placeOverlay,safeViewport,visibleOverlayBoxes} from './story/overlay_coordinator.js';
import { stepSurvival, exhaustion } from './vitals.js';
import { createGrass, MEADOW } from './grassland.js';
import { createBuildingInterior } from './interiors_hub.js';
import { HUB } from './interiors_hub_layout.js';
import { createCritters } from './critters.js';
import { roofPerches, footCirc } from './perches.js';
import { createCompass } from './compass.js';
import { createSilvanNavigator } from './silvan_navigation.js';
import { createWeather } from './weather.js';
import { createLighting } from './lighting.js';
import {stationPracticalVisibility,practicalAttenuation,practicalRadius} from './practical_lights.js';
import {isPlayerExitDanger} from './creature_faction.js';
import {lightVisible,coverAt} from '../env/receivers.js';
import { moisture } from '../env/moisture.js';
import { createProgression } from './progression.js';
import { installProgressMenu } from './progress_menu.js';
import { createFootfalls } from '../env/footfalls.js';
import { groundUniforms, updateGroundAir, prepareExterior } from '../env/ground_air.js';
import { createWet } from './wet.js';
import { createCompanion } from '../../assets/companion/companion.js';
import {companionAudio,perchFor,rescueTarget,threat,interrupt} from '../../assets/companion/reactions.js';
import { createBimo } from '../../assets/companion/bimo.js';
import { createNavCache } from '../../assets/companion/nav.js';
import { createGame } from './story/game.js';
import { PENS } from './story/guide.js';
import { playIntro } from './story/intro.js';
import { buildArrivalSet } from './arrival_set.js';
import { codeMatches, keyLabel } from './story/controls.js';
import { DODGE_SVG,CROUCH_SVG } from './story/field_manual.js';
import { picture } from './morning_art.js';
import { poseAt, poseTexture, interactionPoseRig } from './drifter_poses.js';
import { samplePickup, crateRimContact, heldPropPosition, legacyPickupGrip, pickupStanceCandidates } from './pickup_presentation.js';
import {observationContact,actualContact,projectContact,socketWorld,approachContact,canReachContact,beginPairedLift,lowerPairedLift,samplePairedLift} from './interaction_contact.js';
import { canRainGlance, rainGlanceCue } from './rain_onset.js';
import { createPlayerSprites } from './player_sprites.js';
import { createDrifterB8, b8Geometry } from './drifter_b8.js';
import { canOfferGreeting, GREETING_SECONDS, shuPickupReaction, updateCompanionVoice, createShuReleasePresence, companionPenVoice } from './companion_affection.js';
import { createDayNight } from './day_night.js';
import { addSway } from './wind.js';
import { initPenCursor } from './pen_cursor.js';
import { createEnemies, COMBAT_FEEL } from './enemies.js';
import { MELEE_CFG, meleeConfig, meleeConfigForScene, setMeleeConfig, meleeVisualAge, queueRollStrike, consumeRollStrike, clearRollStrike, createMeleeState, beginCharge, releaseCharge, stepMelee, beginDefensiveRoll, canRollCancel, isOpenCityCombat, canRollInScene, playerCombatPace } from './combat_melee.js';
import {activeMeleeWeapon,weaponMeleeConfig,CROWN_SHARD_CLAIMED} from './secret_weapon.js';
import {SECRET_CAMERA_YAW,SECRET_CAMERA_ELEV,secretScreenMove,secretCameraShot,separateSecretBody} from './secret_camera.js';
import {createCrouchDodge,installDodgeButton} from './crouch_dodge.js';
import { rollEvadesAt,clearContact } from './enemy_contact.js';
import {createStrayedContacts} from './strayed_contacts.js';
import {createContactWitness} from './contact_witness.js';
import { createLampState, cycleLampMode, stepLamp, lampSpec } from './lamp_mode.js';
import { flushFieldPhoto, queueFieldPhoto, fieldPhotoDue } from './story/field_photo.js';
import { createAssetDiagnostics } from './dev_asset_diagnostics.js';
import { createPlaytestDebugger } from './playtest_debugger.js';
import { moonHudIcon } from '../env/chart_env.js';
import { bindGameSky, createSky, createSkyUniforms, syncSkyUniforms } from './city_sea.js';
import { ENV, updateEnv } from '../env/env.js';
import { createObjectShadows, OBJECT_SHADOW_GLSL } from '../env/object_shadows.js';
import {geometrySunStrength, GEOMETRY_SUN_GLSL} from '../env/geometry_sun.js';
import {ENV_GROUNDING_GLSL,surfaceMaterial,surfaceWetFactor} from '../env/environment_grounding.js';
import {groundingDiagnostics} from '../env/receivers.js';
import { createLightSystem, CLOUD_SHADOW_GLSL, ATMOSPHERE_GLSL, FOCUS_GLSL, outdoorDarkness } from '../env/light.js';
import { naturalDayFromEnv, restoreDayDisplayHex } from '../env/daylight_balance.js';
import { createThinkThunkFx, THINKTHUNK_FX_DECL, THINKTHUNK_FX_UV, THINKTHUNK_FX_COLOR } from './thinkthunk_fx.js';
import { createStormFx } from '../env/storm.js';
import { createAmbience } from '../env/ambience.js';
import { createInteriorMood } from '../env/interior_mood.js';
import { tickExposureVitals, shiverOffset, createBreathPuff, sneezeSfx } from '../env/exposure.js';
// The local r187 bootstrap provides the shared THREE namespace before importing this module.
/* ===== DRIFTER — WNCORE STATION 01 (HD-2D field build) =====
   Sections: 0 config/layout · 1 core · 2 assets · 3 ground bake · 4 world · 5 player (+ Shu, the companion) · 6 fx · 7 ui · 8 loop
   Assets (sprites / terrain tiles / player atlas) live in the final <script> block, one per line. */
const playtest=createPlaytestDebugger();
try{const prefs=JSON.parse(localStorage.getItem('drifter.settings')||'null');if(prefs?.dev===true)playtest.setEnabled(true);}catch{/* diagnostic preference unavailable */}
async function boot(A,META){
initPenCursor();
const T=THREE,$=i=>document.getElementById(i);
const DEBUG=/[?&]debug/.test(location.search);
let brainOn=!/[?&]nobrain/.test(location.search);
let brainDebugOn=DEBUG&&brainOn;
const navCache=createNavCache();
const brainDbgEl=document.createElement('pre');
brainDbgEl.style.cssText='position:fixed;left:12px;top:68px;z-index:8;margin:0;padding:6px 8px;background:rgba(6,10,15,.82);border:1px solid #7a6540;color:#d8d0b8;font:12px/1.3 monospace;pointer-events:none;display:none;max-width:340px;white-space:pre-wrap';
document.body.appendChild(brainDbgEl);
const TOUCH=isPrimaryTouch();
const FXT={off:{kb:0,kg:0,kn:0,kt:0,ff:0,mist:0,shaft:0,rn:0,sp:0},low:{kb:1.1,kg:.5,kn:.03,kt:2.2,ff:44,mist:22,shaft:11,rn:1450,sp:280},full:{kb:2.2,kg:1.5,kn:.055,kt:5,ff:128,mist:38,shaft:18,rn:2600,sp:480}};
const FXK=FXT[(location.search.match(/[?&]fx=(\w+)/)||[])[1]]||FXT.low;
// ---------- 0. CONFIG & LAYOUT (edit here) ----------
const GN=14,GC=7,GH=GN*GC/2;               // ground: 14x14 cells of 7 units -> +-49
const BOUND=36;                             // player walk limit
const AMB=[.49,.57,.74];                     // sprite night tint
const BLD={ // k=sprite, x/z=footprint centre, rx/rz=footprint half size, h=world height, L=[dx,dz,colour,intensity]
 station:{k:'relay_station',x:-14,z:-14,rx:3.2,rz:3.2,h:24.0,L:[[3.13,-0.97,0xffb868,2.4]]},
 shed:{k:'utility_shed',x:0,z:-16,rx:3,rz:3,h:7.4,L:[[3.6,3.6,0xffb060,1.5]]},
 depot:{k:'maintenance_depot',x:-33,z:-8,rx:6,rz:3.2,h:9.2,L:[[0,5,0xffb060,1.5]]},
 wtower:{k:'water_tower',x:9,z:-30,rx:2.4,rz:2.4,h:15.5},
 wtch:{k:'watchtower',x:-27,z:6,rx:2.2,rz:2.2,h:13.5,L:[[2,2,0xffc070,.9]]},
 booth:{k:'checkpoint_booth',x:-11.5,z:9.9,rx:3,rz:3,h:8.2,L:[[3,3,0xffb868,1.6]]},
 cottage:{k:'residential_cottage',x:15,z:-3,rx:4,rz:3.6,h:9,L:[[1.4,4.6,0xffc070,1.6]]},
 ruin:{k:'ruined_building',x:31,z:-14,rx:5,rz:4.5,h:10.5}
};
// ground zones, painter order. m: s soil, a asphalt, p pavement
const ZONES=[
 {m:'s',r:[-49,11,49,22.2],soft:1.8,n:1.6},
 {m:'a',r:[-49,13.4,49,19.8],soft:.8,n:.5},
 {m:'s',r:[-14,-22,9,-8],soft:2.4,n:2},
 {m:'s',r:[-41,-15,-24,2],soft:2.4,n:2},
 {m:'s',r:[-34,-9,-18,-5],soft:2.0,n:1.8},
 {m:'s',r:[-29,2,-25,13.6],soft:1.8,n:1.4},
 {m:'s',c:[-27,6,5],soft:2,n:2},
 {m:'s',c:[9,-30,5.2],soft:2.2,n:1.8},
 {m:'s',r:[6.5,-31,11.5,-13],soft:2.0,n:1.8},
 {m:'s',r:[1,-10,9,-4],soft:2.0,n:1.6},
 {m:'s',r:[8,-9,23,5],soft:2.5,n:2.4},
 {m:'s',r:[13.5,4,17.2,13.6],soft:1.8,n:1.6},
 {m:'s',r:[21,-13,27,-7],soft:2.0,n:1.8},
 {m:'s',r:[-16,4.5,-7,13.6],soft:1.8,n:1.6},
 {m:'p',r:[-15,5.0,-8,13.6],soft:1.0,n:1.2},
 {m:'p',r:[-22.5,-9.6,-1.5,5.4],soft:1,n:1.3},
 // Continue the paved yard under the relay, with worn soil aprons under the outbuildings.
 ...['station','shed','depot','cottage','wtower','wtch'].map(id=>{
   const {x,z,rx,rz}=BLD[id], pad=id==='station'?1.8:1.15;
   return {m:id==='station'?'p':'s',r:[x-rx-pad,z-rz-pad,x+rx+pad,z+rz+pad],soft:1.05,n:.55};
 }),
 {m:'p',r:[24,-21,37,-8],soft:.8,n:3},
 {m:'s',r:[-22.6,22,-19.4,36.5],soft:1.6,n:1.4} // trail south to the forest
];
// ---------- helpers ----------
function mulberry(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const RN=mulberry(0x5EED01),rr=(a,b)=>a+RN()*(b-a),pick=a=>a[RN()*a.length|0];
const sm=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
function hash2(x,y){let h=Math.imul(x,374761393)+Math.imul(y,668265263);h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296}
function vnoise(x,y){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);const a=hash2(xi,yi),b=hash2(xi+1,yi),c=hash2(xi,yi+1),d=hash2(xi+1,yi+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}
const fbm=(x,y)=>vnoise(x,y)*.6+vnoise(x*2.1+7,y*2.1+3)*.3+vnoise(x*4.3+1,y*4.3+9)*.1;
function zoneW(x,z,noise){ // -> [soil,asphalt,pave]
 const cur={g:1,s:0,a:0,p:0};
 for(const q of ZONES){let d;
  if(q.r){const dx=Math.max(q.r[0]-x,x-q.r[2]),dz=Math.max(q.r[1]-z,z-q.r[3]);d=(dx>0||dz>0)?Math.hypot(Math.max(dx,0),Math.max(dz,0)):Math.max(dx,dz)}
  else d=Math.hypot(x-q.c[0],z-q.c[1])-q.c[2];
  if(noise)d+=(fbm(x*.35,z*.35)-.5)*2*q.n;
  const w=1-sm(-q.soft,q.soft,d);
  cur.g*=1-w;cur.s*=1-w;cur.a*=1-w;cur.p*=1-w;cur[q.m]+=w}
 if(noise){const nz=sm(.6,.72,fbm(x*.07+40,z*.07+11))*sm(20,32,Math.hypot(x+10,z+8))*.0+sm(.64,.74,fbm(x*.09+3,z*.09+8))*.85*sm(0,2.5,Math.max(MEADOW.x0-x,x-MEADOW.x1,MEADOW.z0-z,z-MEADOW.z1));const t=cur.g*nz;cur.g-=t;cur.s+=t}
 return [cur.s,cur.a,cur.p]}
// ---------- 1. CORE ----------
const ren=new T.WebGLRenderer({antialias:false});
// The authored pixel-art grade expects the original numeric RGB workflow.
ren.outputColorSpace=T.LinearSRGBColorSpace;
ren.setPixelRatio(Math.min(devicePixelRatio,1.5));document.body.prepend(ren.domElement);
const FOG=0x0c1520,sc=new T.Scene();sc.background=new T.Color(FOG);sc.fog=new T.FogExp2(FOG,.019);
const cam=new T.OrthographicCamera(-1,1,1,-1,.1,400),OFF=new T.Vector3(22,22,22);
const rt=new T.WebGLRenderTarget(4,4,{stencilBuffer:true,samples:Math.min(4,ren.capabilities.maxSamples),resolveDepthBuffer:true,resolveStencilBuffer:true}),reflRT=new T.WebGLRenderTarget(2,2,{minFilter:T.LinearFilter,magFilter:T.LinearFilter}),pS=new T.Scene(),pC=new T.OrthographicCamera(-1,1,1,-1,0,1);
const avatarOcclusion=createAvatarOcclusion(T);
// r187 WebGLRenderer requires WebGL2. Preserve the resolved depth-stencil receiver pass.
rt.depthTexture=new T.DepthTexture(4,4,T.UnsignedInt248Type);rt.depthTexture.format=T.DepthStencilFormat;
rt.texture.userData.sunFlareMask=true;
const objectShadows=createObjectShadows(T,sc);
const impact=createImpact(T),strikeRefraction=createStrikeRefraction(T),ghuulRefraction=createGhuulRefraction(T),thinkFx=createThinkThunkFx(T);
const pu={...thinkFx.uniforms,...impact.uniforms,...strikeRefraction.uniforms,...ghuulRefraction.uniforms,...objectShadows.uniforms,...groundUniforms,uGroundingStrength:{value:new T.Vector2()},uSceneDirectLight:{value:0},uGeometrySun:{value:new T.Vector2()},uReceiverDepth:{value:rt.depthTexture},uHasDepth:{value:!!rt.depthTexture},uDepthFocus:{value:new T.Vector4()},uFocusTier:{value:0},t:{value:rt.texture},px:{value:new T.Vector2(1,1)},time:{value:0},wrong:{value:0},kb:{value:FXK.kb},kg:{value:FXK.kg},kn:{value:FXK.kn},kt:{value:FXK.kt},dark:{value:0},ck:{value:0},uDay:{value:0},uTwil:{value:0},uSun:{value:new T.Vector3()},g0:{value:new T.Vector2()},gx:{value:new T.Vector2()},gy:{value:new T.Vector2()},uPer:{value:0},uIV:{value:new T.Matrix4()},uCP:{value:new T.Vector3()},uCldOff:{value:new T.Vector2()},uCldKey:{value:new T.Vector2()},uCldCov:{value:.1},uCldOct:{value:3},uCldOptics:{value:0},uCldOrigin:{value:new T.Vector2()},uExperimentGrade:{value:0},uNativeLighting:{value:0},uNaturalDay:{value:0},uHighSun:{value:0},uSunContrast:{value:0},uSunFlare:{value:new T.Vector4()},uMoonReach:{value:0},uRoadLights:{value:new Float32Array(36)},uRoadOcclusion:{value:createCityRoadOcclusion(T)},uBeam:{value:new T.Vector4()},uAir:{value:new T.Vector4(0,0,0,0)},uGndY:{value:0}};
const focusProjection=new T.Vector3();
pS.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:pu,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`uniform sampler2D t;uniform vec4 uImpact,uStrikeLens,uStrikeArc,uGhuulField,uGhuulAir;uniform vec2 uImpactOrigin;uniform vec2 px;uniform float time,wrong,kb,kg,kn,kt,dark,ck,uDay,uTwil,uPer,uCldCov,uGndY;uniform vec3 uSun,uCP;uniform vec2 g0,gx,gy,uCldOff,uCldKey;uniform mat4 uIV;varying vec2 u;
${THINKTHUNK_FX_DECL}
${CLOUD_SHADOW_GLSL}
${SUN_FLARE_DECL_GLSL}
${OBJECT_SHADOW_GLSL}
${GEOMETRY_SUN_GLSL}
${ENV_GROUNDING_GLSL}
float h1(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y);}
void main(){vec2 uv=u;float ln=floor(u.y*70.);float tear=step(.975,h1(vec2(ln,floor(time*14.))))*wrong;uv.x+=tear*.03*(h1(vec2(ln,floor(time*14.)+3.))-.5);
${IMPACT_GLSL}
${STRIKE_REFRACTION_GLSL}
${GHUUL_REFRACTION_GLSL}
${THINKTHUNK_FX_UV}
${FOCUS_GLSL}
vec3 wg=vec3(0.);if(uAir.x==1.)for(int k=0;k<8;k++){float a=float(k)*.7854;vec2 d=vec2(cos(a),sin(a));vec3 s1=texture2D(t,uv+d*px*18.).rgb,s2=texture2D(t,uv+d*px*40.).rgb;wg+=lampSample(s1)+lampSample(s2);}
float ca=((uAir.x==0.?.0002:0.)+wrong*.004)*(.4+length(u-.5)*2.);if(defocus<.04){c.r=mix(c.r,texture2D(t,uv+vec2(ca,0.)+splitOffset).r,.8);c.b=mix(c.b,texture2D(t,uv-vec2(ca,0.)-splitOffset).b,.8);}
// Protect lit lamps, pools, windows & warm reflections from cloud/rain sky darkening
float lu0=dot(c,vec3(.3,.59,.11));
float warm=smoothstep(.03,.18,c.r-c.b);
float litP=clamp(smoothstep(.16,.52,lu0)+warm*.8,0.,1.);
vec2 cu=u*vec2(3.2,1.8)+vec2(time*.02,time*.007);float cn=vn(cu)*.55+vn(cu*2.1+4.)*.3+vn(cu*4.3+9.)*.15;
if(uNativeLighting<.5) c*=1.-dark*(1.-litP*(1.-uDay*.45))*(.18+.16*smoothstep(.32,.7,cn));
float cloudSun=1.;
if(ck>0.){vec2 gp=g0+gx*u.x+gy*u.y;float cf=1.;
// perspective cameras (maps 3-6, city seafront): cast a ray per pixel onto the map ground plane (uGndY); sky and far haze get no cloud shadow
if(uPer>.5){
 if(uSceneDirectLight>.5 && uHasDepth){
  // Source-lit scenic surfaces write real elevation/depth. Cloud shadows
  // must hit the actual terrain, leaves and actor, not a fictitious flat plane.
  float receiver=texture2D(uReceiverDepth,uv).r;
  if(receiver<.99995){vec4 hit=uIV*vec4(uv*2.-1.,receiver*2.-1.,1.);vec3 world=hit.xyz/hit.w;gp=world.xz;cf=1.-smoothstep(55.,185.,distance(world.xz,uCP.xz));}
  else cf=0.;
 }else{vec4 fp=uIV*vec4(u*2.-1.,1.,1.);vec3 rd=normalize(fp.xyz/fp.w-uCP);float dn=-rd.y;if(dn>.012){float k=max(.5,uCP.y-uGndY)/dn;gp=uCP.xz+rd.xz*k;cf=smoothstep(.012,.07,dn)*(1.-smoothstep(55.,185.,k));}else cf=0.;}
}
vec3 cloudShade=ck*cloudTransmission(gp,litP,warm,uv,cf);
c*=1.-cloudShade;cloudSun=1.-clamp(cloudShade.r*1.5,0.,1.);}
// Projected cast shade is already present on native ground; keep depth and
// silhouette occlusion, but avoid dividing away the same direct light twice.
// Only surfaces which encoded their own direct-light receiver skip a
// duplicate fixed cast. Moving shadows and legacy artwork still receive it.
float nativeReceiver=float(abs(texture2D(t,uv).a-.125)<.035);
c*=1.-vec3(1.,.91,.78)*objectShade(uv,warm,lu0,nativeReceiver);
c=groundedEnvironment(c,uv);
// The scene-owned light path keeps true depth-aware shadows without
// repeating the legacy display-space color filters or screen-side key.
if(uNativeLighting<.5){
vec3 beforeLegacyFrame=c;
c=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*vec3(.90,.98,1.08),dark*.18*(1.-litP));
// Subtle edge framing (never crushes lamps or corners to black)
float vig=mix(.74,.86,uDay);
c*=vig+(1.-vig)*(1.-smoothstep(.42,1.08,length(u-.5)*1.15));
// Directional sunlight belongs to source material normals and world-space
// visibility, not the left/right half of the screen.
// Native direct-light materials have physical visibility, so do not also
// grade the left/right screen halves as if the sun were a display filter.
c=mix(c,beforeLegacyFrame,max(uNaturalDay,uSceneDirectLight));
}
// Apply optical lamp bloom & halation AFTER weather shading, with soft filmic highlight shoulder
// Only interiors use screen-space bloom. Outdoor emitters carry their own glow.
c+=l*kb*.22*vec3(1.03,.96,.86)*(1.-uDay*.45)+wg/16.*kg*.18*vec3(1.04,.93,.80)*(1.-uDay*.5);
vec3 hi=max(c-.72,0.);c=min(c,.72)+hi/(1.+hi*1.45);
float lu=dot(c,vec3(.3,.59,.11));c=mix(vec3(lu),c,mix(.95,1.,max(uNativeLighting,uNaturalDay))-wrong*.4);
if(uNativeLighting<.5){
vec3 beforeLegacyTone=c;
c+=vec3(-.008,.010,.020)*(1.-lu)*1.5*(1.-uDay*.75);
c+=vec3(.024,.012,-.006)*smoothstep(.42,1.,lu);
c+=vec3(.022,.008,-.010)*uTwil*.6;
c=c*.98+vec3(.014,.022,.032)*(1.-uDay*.65);
c=mix(c,beforeLegacyTone,uNaturalDay);
}
${ATMOSPHERE_GLSL}
${DAYLIGHT_ACCENT_GLSL}
c=geometrySun(c,uv,cloudSun,nativeReceiver);
${SUN_FLARE_GLSL}
c*=1.-uImpact.w*vec3(.04,.34,.39)*smoothstep(.12,.66,length(u-.5));
c+=(h1(u*vec2(1731.,911.)+time)-.5)*kn*(uAir.x==0.?1.:0.);${THINKTHUNK_FX_COLOR}
c+=wrong*.04*h1(vec2(ln,time));gl_FragColor=vec4(c,1.);}`})));
let VH=15,ZM=1,caveCamera=false; // ZM: view zoom (tighter inside the tower). rs() also zooms in on phones (landscape and portrait)
function setRes(cap){ren.setPixelRatio(Math.min(devicePixelRatio,cap));rs()}
function rs(){const w=innerWidth,h=innerHeight,a=w/h;
 // Base interior framing at 100% keeps the floor visible. Accessibility zoom is composed separately.
 const v=VH=caveCamera?(w<h?8.5:h<560?9.5:10.5):ZM===1?(h<560||w<h?11:15):Math.max(15*ZM,(IRX+IRZ+1)*.73/a);cam.left=-v*a;cam.right=v*a;cam.top=v;cam.bottom=-v;cam.updateProjectionMatrix();ren.setSize(w,h);const q=ren.getPixelRatio(),bw=Math.max(2,Math.round(w*q)),bh=Math.max(2,Math.round(h*q));rt.setSize(bw,bh);reflRT.setSize(Math.max(2,bw>>1),Math.max(2,bh>>1));pu.px.value.set(1/bw,1/bh)}
addEventListener('resize',rs);rs();
const hemi=new T.HemisphereLight(0x5a78a0,0x16202b,.54);sc.add(hemi);
const dl=new T.DirectionalLight(0x7090c0,.46);dl.position.set(-14,24,10);sc.add(dl);
const TOD=createDayNight({T}); // src/station/day_night.js: 24h cycle (NIGHT / DAWN / DAY / DUSK)
const WX=createWeather({T,sc,FXK}); // src/station/weather.js: state machine, rain, wind, lightning, sound
const LIGHT=createLightSystem(); // src/env/light.js: unified ENV.key lighting, cloud shadows, and cloud-gap shafts
const STORM=createStormFx({T,sc,FXK,weather:WX}); // src/env/storm.js: unified wind, gust fronts, biome debris, rainbow, mist, cloud lightning
const PL=(x,y,z,c,i,d)=>{const l=new T.PointLight(c,i,d,1.25);l.position.set(x,y,z);sc.add(l);return l};
// ---------- 2. ASSETS ----------
const IM={};
// only the player and the ground tiles are required; any other image that fails (after one retry) becomes a blank 1x1 so the game still starts
const REQ=/^(player(|_run|_idle|_swing|_climb)|tile_)/,BLANK=document.createElement('canvas');BLANK.width=BLANK.height=1;const MISSING=[];window.__missing=MISSING;
const EXTRA={
 street_lamp:new URL('../../assets/DRIFTER_POI_Asset_Library_v2/Individual_PNGs/SRC-059_MasterSheetA_Extract.png',import.meta.url).href,
 city_sign:new URL('../../assets/city/sign_unknown.png',import.meta.url).href,
 bench_wood_se:new URL('../../assets/game/furniture/bench_wood_se.png',import.meta.url).href,
 bench_wood_sw:new URL('../../assets/game/furniture/bench_wood_sw.png',import.meta.url).href,
 crate_wood_closed:new URL('../../assets/game/furniture_restyle/crate_wood_closed.png',import.meta.url).href,
 crate_stack:new URL('../../assets/game/furniture_restyle/crate_stack.png',import.meta.url).href,
 barrel_metal_olive:new URL('../../assets/game/furniture_restyle/barrel_metal_olive.png',import.meta.url).href,
 barrel_metal_rust:new URL('../../assets/game/furniture_restyle/barrel_metal_rust.png',import.meta.url).href,
 pallet:new URL('../../assets/game/furniture_restyle/pallet.png',import.meta.url).href
};
const ALL_ASSETS=Object.assign({},A,EXTRA);
const loadImg=k=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=()=>rej(new Error('asset '+k));i.src=ALL_ASSETS[k]});
const allAssetKeys=Object.keys(ALL_ASSETS),bootProgress=createBootProgress(document.getElementById('boot-status'),allAssetKeys.length);
await Promise.all(allAssetKeys.map(k=>loadImg(k).catch(()=>loadImg(k)).then(i=>{IM[k]=i},e=>{if(REQ.test(k))throw e;console.warn(e.message+' failed to load, using a blank');MISSING.push(k);IM[k]=BLANK}).finally(()=>bootProgress.settled())));
bootProgress.phase('Assembling world');
const TEX={},FLIP={};
function stex(k){if(TEX[k])return TEX[k];const t=new T.Texture(IM[k]);t.magFilter=t.minFilter=T.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true;return TEX[k]=t}
function ftex(k){if(FLIP[k])return FLIP[k];const t=new T.Texture(IM[k]);t.magFilter=t.minFilter=T.LinearFilter;t.generateMipmaps=false;t.wrapS=T.RepeatWrapping;t.repeat.x=-1;t.offset.x=1;t.needsUpdate=true;return FLIP[k]=t}
// ---------- 4a. world registries ----------
const SPR=[],sol=[],circ=[],SH=[],LT=[],OB=[],FP=[],PLACED=[];
const RV=new T.Vector3(1,0,-1).multiplyScalar(Math.SQRT1_2),UV=new T.Vector3(-1,2,-1).multiplyScalar(1/Math.sqrt(6)),FV=new T.Vector3(-1,-1,-1).multiplyScalar(1/Math.sqrt(3));
function viewPt(S,du,dv,eps){const v=new T.Vector3().copy(S).addScaledVector(RV,du).addScaledVector(UV,dv).addScaledVector(FV,-eps);v._dv=dv;return v}
const uGlassDay={value:0},uGlassSky={value:new T.Color(0x6c8ca8)},uDaySprite={value:new T.Vector4()};
function applyWindowGlass(mat){
 mat.onBeforeCompile=sh=>{
  sh.uniforms.uGlassDay=uGlassDay;sh.uniforms.uGlassSky=uGlassSky;
  sh.fragmentShader='uniform float uGlassDay;uniform vec3 uGlassSky;\n'+
   sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
  if(uGlassDay>0.01){
    float gLum=dot(diffuseColor.rgb,vec3(.3,.59,.11));
    float gWarm=diffuseColor.r-diffuseColor.b;
    float gMask=clamp(smoothstep(.19,.40,gWarm)*smoothstep(.44,.66,diffuseColor.r)*smoothstep(.24,.46,diffuseColor.g)+smoothstep(.12,.26,gWarm)*smoothstep(.66,.84,gLum),0.,1.);
    if(gMask>0.01){
      float glint=smoothstep(.52,.92,sin((vMapUv.x*1.5+vMapUv.y*.85)*28.))*.20;
      vec3 glassCol=mix(vec3(.09,.14,.19),uGlassSky*.68,.46)+vec3(glint)*.10;
      diffuseColor.rgb=mix(diffuseColor.rgb,glassCol,gMask*uGlassDay*.94);
    }
  }`);
 };
 mat.customProgramCacheKey=()=>'bld_glass_v1';
}
function spr(key,x,z,h,o={}){
 const m=META[key],w=h*m.w/m.h,tree=/tree|sapling/.test(key),bld=key.startsWith('bld_');
 let ax=(tree||bld)?m.ax:.5;if(o.flip)ax=1-ax;
 const c=o.c!==undefined?o.c:.03;
 const mat=new T.SpriteMaterial({map:o.flip?ftex(key):stex(key),alphaTest:.4,transparent:false,fog:true});
 mat.stencilWrite=true;mat.stencilRef=1;mat.stencilZPass=T.ReplaceStencilOp;
 if(bld||key=='chk_booth')applyWindowGlass(mat);
 const s=new T.Sprite(mat);s.scale.set(w,h,1);s.center.set(ax,c);s.position.set(x,0,z);s.frustumCulled=false;
 if(key.startsWith('fol_'))addSway(mat,key);
 if(/^(fol_|rok_|bld_|chk_booth)/.test(key))installDaylightSprite(mat,key.startsWith('fol_')?'foliage':'solid',uDaySprite,!!o.flip);
 s.userData={x,z,w,h,c,ax,mat,key,flip:!!o.flip};sc.add(s);SPR.push(s);return s}
function building(id){
 const b=BLD[id],key='bld_'+b.k,m=META[key],h=b.h,c=(b.rx+b.rz)*.4082/h+.02;
 const s=spr(key,b.x,b.z,h,{c});b.s=s;
 sol.push({x:b.x,z:b.z,rx:b.rx,rz:b.rz});FP.push({x0:b.x-b.rx,z0:b.z-b.rz,x1:b.x+b.rx,z1:b.z+b.rz});
 SH.push({x:b.x,z:b.z,rx:b.rx*1.1,rz:b.rz*1.1,a:.55,rect:1,ht:b.h});
 for(const L of b.L||[])LT.push({x:b.x+L[0],z:b.z+L[1],y:2.4,c:L[2],I:L[3]});
 return s}
// ---------- 3. GROUND BAKE ----------
const GPX=Math.max(14,Math.min(28,Math.floor(Math.min(ren.capabilities.maxTextureSize,4096)/(GN*GC)))),CP=GC*GPX,GS=GN*CP;
function bakeGround(){
 const TD={g:[],s:[],a:[],p:[]},nm={g:'grass',s:'soil',a:'asphalt',p:'pave'};
 for(const m in TD)for(let v=0;v<4;v++){const cv=document.createElement('canvas');cv.width=cv.height=CP;const g=cv.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(m==='s'?softGroundTile(IM,v,'soil',CP):IM['tile_'+nm[m]+v],0,0,CP,CP);if(m==='s'){g.globalAlpha=stationSoilNativeWeight(v);g.drawImage(IM['tile_soil'+v],0,0,CP,CP);g.globalAlpha=1;}TD[m].push(g.getImageData(0,0,CP,CP).data)}
 const VG={},rv=mulberry(77);
 for(const m in TD){const a=new Uint8Array(GN*GN);for(let z=0;z<GN;z++)for(let x=0;x<GN;x++){let v,t=0;do{v=rv()*4|0;t++}while(t<20&&((x>0&&a[z*GN+x-1]==v)||(z>0&&a[(z-1)*GN+x]==v)));a[z*GN+x]=m==='p'?stationPaveVariant(x*GC-GH+GC*.5,z*GC-GH+GC*.5,v):v}VG[m]=a}
 // weight field, 4 samples/unit
 const WR=GN*GC*4+2,WS=new Float32Array(WR*WR),WA=new Float32Array(WR*WR),WP=new Float32Array(WR*WR);
 for(let j=0;j<WR;j++)for(let i=0;i<WR;i++){const w=zoneW(i/4-GH,j/4-GH,1),k=j*WR+i;WS[k]=w[0];WA[k]=w[1];WP[k]=w[2]}
 const cv=document.createElement('canvas');cv.width=cv.height=GS;const g=cv.getContext('2d');
 const out=g.createImageData(GS,GS),od=out.data,F=Math.round(CP*.11);
 let _r=0,_g=0,_b=0;
 function samp(m,cx,cz,tx,tz,hn,ha){const vg=VG[m],td=TD[m],o=td[vg[cz*GN+cx]],i=(tz*CP+tx)*4;let r=o[i],gg=o[i+1],b=o[i+2];
  if(hn){const n=td[vg[cz*GN+cx+hn]];r+=(n[i]-r)*ha;gg+=(n[i+1]-gg)*ha;b+=(n[i+2]-b)*ha}_r=r;_g=gg;_b=b}
 const col=new Float32Array(GS*3);// per column: i0, frac
 const xi=new Int32Array(GS),xf=new Float32Array(GS);
 for(let X=0;X<GS;X++){const f=(X+.5)/GPX*4;xi[X]=Math.floor(f);xf[X]=f-xi[X]}
 for(let cz=0;cz<GN;cz++)for(let tz=0;tz<CP;tz++){
  const Y=cz*CP+tz,fy=(Y+.5)/GPX*4,yi=Math.floor(fy),yf=fy-yi;
  let vn=0,va=0;if(tz<F&&cz>0){vn=-1;va=.5*(1-sm(0,F,tz))}else if(tz>=CP-F&&cz<GN-1){vn=1;va=.5*(1-sm(0,F,CP-1-tz))}
  for(let cx=0;cx<GN;cx++)for(let tx=0;tx<CP;tx++){
   const X=cx*CP+tx;let hn=0,ha=0;if(tx<F&&cx>0){hn=-1;ha=.5*(1-sm(0,F,tx))}else if(tx>=CP-F&&cx<GN-1){hn=1;ha=.5*(1-sm(0,F,CP-1-tx))}
   const a0=xi[X],fx=xf[X],k0=yi*WR+a0,k1=k0+WR;
   const bl=(W)=>(W[k0]*(1-fx)+W[k0+1]*fx)*(1-yf)+(W[k1]*(1-fx)+W[k1+1]*fx)*yf;
   let ws=bl(WS),wa=bl(WA),wp=bl(WP);const sum=ws+wa+wp;if(sum>1){ws/=sum;wa/=sum;wp/=sum}
   const wg=Math.max(0,1-ws-wa-wp);let R=0,G=0,B=0;
   for(let q=0;q<4;q++){const wq=q==0?wg:q==1?ws:q==2?wa:wp;if(wq<.004)continue;const m='gsap'[q];
    samp(m,cx,cz,tx,tz,hn,ha);let r=_r,gg=_g,b=_b;
    if(vn){samp(m,cx,cz+vn,tx,tz,hn,ha);r+=(_r-r)*va;gg+=(_g-gg)*va;b+=(_b-b)*va}
    R+=r*wq;G+=gg*wq;B+=b*wq}
   const o=(Y*GS+X)*4;od[o]=R;od[o+1]=G;od[o+2]=B;od[o+3]=255}}
 g.putImageData(out,0,0);
 const px=v=>(v+GH)*GPX;
 // Native tile art already contains stone joints. Preserve those rather than
 // drawing a second misaligned grid. Paint selective material wear before the
 // original lane symbols, plinth contacts, cottage flags and narrative tracks.
 paintStationGroundDetails(g,px,GPX,IM,BLD,zoneW);
 paintStationSurfaceFeatures(g,px,GPX,BLD,zoneW);
 // subtle tyre tracks & weathered asphalt edges
 g.fillStyle='rgba(28,32,36,.18)';
 g.fillRect(px(-48),px(15.1),GPX*96,GPX*.55);
 g.fillRect(px(-48),px(17.5),GPX*96,GPX*.55);
 // road centre dashes + checkpoint stop line & crosswalk hash
 g.fillStyle='rgba(150,124,66,.5)';for(let x=-48;x<48;x+=5.6){if(x>-13.5&&x<-6.5)continue;g.fillRect(px(x),px(16.55)-GPX*.07,GPX*2.4,GPX*.14)}
 g.fillStyle='rgba(195,182,148,.42)';g.fillRect(px(-14.2),px(13.6),GPX*.32,GPX*6.0);
 for(let z=14.1;z<19.4;z+=1.15)g.fillRect(px(-12.6),px(z),GPX*1.6,GPX*.35);
 g.fillStyle='rgba(120,110,90,.3)';for(let x=-48;x<48;x+=2.6){g.fillRect(px(x),px(13.7),GPX*1.1,GPX*.07);g.fillRect(px(x+1),px(19.5),GPX*1.1,GPX*.07)}
 // Tight contact under the painted plinths complements the wider moving shadows.
 g.save();
 g.fillStyle='rgba(9,12,14,.075)';
 for(const id of ['station','cottage','shed','depot']){
  const {x,z,rx,rz}=BLD[id];
  for(let i=0;i<7;i++){
   const pad=.06+i*.10;
   g.fillRect(px(x-rx-pad),px(z-rz-pad),2*(rx+pad)*GPX,2*(rz+pad)*GPX);
  }
 }
 g.restore();
 bakeStationApproaches(g,px,GPX,mulberry(44367));
 g._px=px;return {cv,g,px}}
function bakeShadows(G){const g=G.g,px=G.px;
 // cast shadows are drawn by src/station/lighting.js (own layer, follows the moon, fades with weather)
 if(DEBUG){g.lineWidth=3;g.strokeStyle='#f0f';for(const s of sol)g.strokeRect(px(s.x-s.rx),px(s.z-s.rz),s.rx*2*GPX,s.rz*2*GPX);g.strokeStyle='#0ff';for(const c of circ){g.beginPath();g.arc(px(c.x),px(c.z),c.r*GPX,0,7);g.stroke()}}}
// ---------- 4b. build the world ----------
for(const id in BLD){if(id!='booth')building(id)}
const cottageMesh=buildCottage(T,BLD.cottage,applyWindowGlass);
sc.add(cottageMesh);
sol.push({x:BLD.cottage.x-1.91,z:BLD.cottage.z+3.8,rx:2.09,rz:.25}); // projecting window bay, clear of steps
BLD.cottage.s.layers.disable(0); // keep the sprite anchor for culling, lamp tint and shadows
// checkpoint (booth + road apron + up/down barrier) is built from assets/HUB/03_Checkpoint_Gate; falls back to the old booth sprite if it can't load
let depotMesh=null;
try{
 depotMesh=await loadDepot(T,BLD.depot);
 sc.add(depotMesh);
 BLD.depot.s.layers.disable(0);
}catch(e){console.warn('Using painted depot fallback',e)}
let CHK=null;try{CHK=await createCheckpoint({T,sc,IM,META,spr,viewPt,sol,circ,FP,LT,toast,x:BLD.booth.x,z:BLD.booth.z})}catch(e){console.warn('checkpoint fallback',e)}
if(!CHK)building('booth');
const bs=BLD.station;
const RE={x:-12,z:-12}; // soft spawn clear
function free(x,z,r,pad){
 for(const f of FP)if(x>f.x0-r-pad&&x<f.x1+r+pad&&z>f.z0-r-pad&&z<f.z1+r+pad)return false;
 for(const p of PLACED)if(Math.hypot(x-p.x,z-p.z)<(r+p.r)*.9)return false;return true}
function place(key,x,z,h,o={}){const s=spr(key,x,z,h,o);const w=s.userData.w;
 if(o.r){
  const a=o.fit?footCirc(IM,s,o.fit,o.band):null;
  s.userData.collider=a?{x:a.x,z:a.z,r:Math.max(o.r,a.r)}:{x,z,r:o.r};
  circ.push(s.userData.collider);
 }
 PLACED.push({x,z,r:o.sp||w*.2});
 if(o.sh){
  s.userData.shadow={x,z,rx:w*o.sh,rz:w*o.sh*.8,a:o.sa||.45,ht:h};
  SH.push(s.userData.shadow);
 }
 return s}
const TREES=[['banyan_tree',15.5,.22],['round_canopy_tree',13,.2],['slim_canopy_tree',14.5,.14],['wide_branching_tree',13,.2],['young_tree',8.5,.12],['sapling',5.4,.1]];
const BUSH=[['dense_bush',3.6],['low_wide_bush',3],['thorny_shrub',2.9],['flowering_bush',3.4],['tropical_banana_plant',3.6]];
const PLANT=[['fern_clump',2.4],['tall_wild_grass',3.4],['yellow_flower_patch',1.7],['broadleaf_plant',2.6],['white_wildflower_patch',1.8],['creeping_groundcover',2],['fallen_leafy_branch',1.5]];
const BL=Object.values(BLD);
const TH={x:-21,z:33.5}; // forest trailhead (south of the road)
PLACED.push({x:TH.x,z:TH.z,r:7});for(let z=23;z<=31;z+=2.7)PLACED.push({x:TH.x,z,r:2.6});
FP.push(MEADOW); // keep trees, bushes, reeds and rocks out of the grassland
function onHard(x,z){const w=zoneW(x,z,0);return w[1]>.04||w[2]>.04||w[0]>.55}
// trees: dense outside the clearing
let nT=0;for(let k=0;k<7000&&nT<70;k++){const x=rr(-47,47),z=rr(-47,47),d=Math.hypot(x+10,(z+8)*1.05);
 if(RN()>sm(32,46,d)*.98)continue;if(onHard(x,z)||!free(x,z,4.4,3)||(x>3&&x<29&&z>-13&&z<11))continue;
 const t=pick(TREES.concat(TREES.slice(0,4)));place('fol_'+t[0],x,z,t[1]*rr(.74,.98),{flip:RN()<.5,r:.55,fit:.85,band:.05,sp:4,sh:t[2],sa:.5});nT++}
// bushes
let nB=0;for(let k=0;k<5000&&nB<130;k++){const x=rr(-47,47),z=rr(-47,47),d=Math.hypot(x+10,z+8);
 if(RN()>.2+.6*sm(14,34,d))continue;if(onHard(x,z)||!free(x,z,1.5,1.5))continue;
 const b=pick(BUSH);place('fol_'+b[0],x,z,b[1]*rr(.85,1.2),{flip:RN()<.5,r:.7,fit:.6,sp:1.6,sh:.22,sa:.35});nB++}
// ground cover in the clearing
let nP=0;for(let k=0;k<4000&&nP<150;k++){const x=rr(-44,44),z=rr(-44,44);
 const w=zoneW(x,z,0);if(w[0]+w[1]+w[2]>.12)continue;if(!free(x,z,1,.6))continue;
 const p=pick(PLANT);place('fol_'+p[0],x,z,p[1]*rr(.8,1.2),{flip:RN()<.5,sp:1.1});nP++}
// wet verge: reeds south of the road
for(let k=0,n=0;k<800&&n<30;k++){const x=rr(-46,46),z=rr(22.8,28);if(!free(x,z,1.5,1))continue;
 place('fol_'+pick(['marsh_reeds','cattails','cattails','tall_wild_grass']),x,z,rr(3.6,5),{flip:RN()<.5,sp:1.6});n++}
// rocks: boulders at the forest edge, stones near paths, road rubble
const ROCKB=['rok_01','rok_02','rok_03','rok_04','rok_05'],ROCKC=['rok_08','rok_09','rok_10','rok_12','rok_14','rok_16','rok_17','rok_18','rok_20','rok_22'],ROCKS=['rok_35','rok_37','rok_45','rok_47','rok_44','rok_43','rok_41','rok_40'];
function rock(k,x,z,s,o={}){const m=META[k],h=m.h*s,w=m.w*s,r=o.r??(h>=2.15&&w>=2?.20*w:0);return place(k,x,z,h,Object.assign({flip:RN()<.5,sh:.3,sa:.4,sp:w*.3,r,fit:.72,band:.17},o))}
for(const sx of[-34,34])for(let z=14.4;z<=19.4;z+=1.9){const b=pick(ROCKB);rock(b,sx+rr(-1.5,1.5),z+rr(-.4,.4),.026,{r:META[b].w*.026*.3});
 if(RN()<.7)rock(pick(['rok_41','rok_43','rok_42'].filter(k=>META[k])),sx+rr(-3,-1)*Math.sign(sx),z,.02)}
let nR=0;for(let k=0;k<3000&&nR<22;k++){const x=rr(-46,46),z=rr(-46,46),d=Math.hypot(x+10,z+8);if(d<27||onHard(x,z)||!free(x,z,2.5,1.5))continue;
 const b=pick(ROCKB.concat(ROCKC.slice(0,5)));rock(b,x,z,rr(.02,.028),{r:META[b].w*.02*.3});nR++}
let nS=0;for(let k=0;k<3000&&nS<46;k++){const x=rr(-44,44),z=rr(-44,44);const w=zoneW(x,z,0);if(w[1]>.04||w[2]>.5||!free(x,z,.8,.4))continue;
 rock(pick(ROCKS.concat(ROCKC.slice(5))),x,z,rr(.014,.022));nS++}
rock('rok_41',TH.x-.9,TH.z+.3,.022,{r:0});rock('rok_43',TH.x+.7,TH.z-.2,.02,{r:0});rock('rok_42',TH.x,TH.z-1,.02,{r:0});
rock('rok_28',BLD.wtower.x-1,BLD.wtower.z+4.5,.02,{r:META.rok_28.w*.02*.3});rock('rok_23',-28,-22,.026,{r:.7});rock('rok_31',33,-4,.02,{r:META.rok_31.w*.02*.3});rock('rok_33',37,-7,.019,{r:META.rok_33.w*.019*.3});
// the unmarked road to the "???" city: cleared after planting, so the rest of the station stays exactly as it was
const CG={x:32,z:33.5};
{const lane=(x,z)=>x>28.6&&x<35.4&&z>21.4&&z<37.5;
 const tree=u=>/tree|sapling|banana/.test(u.key)&&u.x>24&&u.x<48&&u.z>23&&u.z<50; // canopies that would hang over the road and its sign
 for(let i=SPR.length-1;i>=0;i--){
  const sprite=SPR[i],u=sprite.userData;
  if(!lane(u.x,u.z)&&!tree(u)&&!hidesCottageSteps(u,BLD.cottage))continue;
  clearScenery(sprite,circ,SH);
  sc.remove(sprite);SPR.splice(i,1);
 }
 ZONES.push({m:'s',r:[30.4,22,33.6,36.5],soft:1.6,n:1.4})}
// fences round the base and along the checkpoint approach (src/station/fences.js)
try{await createStationFences({T,sc,ren,SPR,sol,circ,SH,FP})}catch(e){console.warn('station fences',e)}
// the road barriers are huge boulders (drawn after the seeded scenery so nothing else moves)
for(const sx of[-34,34])[['rok_01',-.6,14.5],['rok_04',.5,16.6],['rok_02',-.3,18.8]].forEach(([k,dx,z])=>rock(k,sx+dx,z,.048,{r:1.3}));
// outer perimeter forest ring beyond playable edges (46..68u) so walking to any edge reveals deep woods instead of empty void
{const oR=mulberry(0xF05E57),orr=(a,b)=>a+oR()*(b-a),opick=a=>a[oR()*a.length|0];
 const inRoadCorridor=(x,z)=>(z>11.5&&z<22.0&&Math.abs(x)<52)||(x>-24.5&&x<-17.5&&z>32)||(x>28.5&&x<35.5&&z>32);
 let oT=0;for(let k=0;k<4500&&oT<150;k++){
  const x=orr(-68,68),z=orr(-68,68);
  if(Math.max(Math.abs(x),Math.abs(z))<45.5||inRoadCorridor(x,z))continue;
  const t=opick(TREES.slice(0,5));const s=spr('fol_'+t[0],x,z,t[1]*orr(.78,1.08),{flip:oR()<.5});
  SH.push({x,z,rx:s.userData.w*t[2],rz:s.userData.w*t[2]*.8,a:.45,ht:s.userData.h});oT++;
 }
 let oB=0;for(let k=0;k<3000&&oB<120;k++){
  const x=orr(-66,66),z=orr(-66,66);
  if(Math.max(Math.abs(x),Math.abs(z))<44.5||inRoadCorridor(x,z))continue;
  const b=opick(BUSH.concat(PLANT.slice(0,3)));spr('fol_'+b[0],x,z,b[1]*orr(.85,1.25),{flip:oR()<.5});oB++;
 }
}
// Optional painted renewable props: after the complete seeded scenery pass, before ground/shadow bake.
const relayPower=await loadRelayPower({T,sc,SPR,sol,circ,SH});
// ---------- 5. PLAYER (drifter_player walk atlas: 8 directions N,NE,E,SE,S,SW,W,NW x 4 frames, 64x96) ----------
const P={x:-6.5,z:13.5,vx:0,vz:0,dr:1,resting:false,swingStart:-99,swingUntil:-99,rollStart:-99,rollUntil:-99,rollDx:0,rollDz:1,sprintT:0,lastStep:-1},K={};
const blank=document.createElement('canvas');blank.width=blank.height=1;const bt0=new T.CanvasTexture(blank);bt0.magFilter=bt0.minFilter=T.NearestFilter;
const pmat=new T.MeshLambertMaterial({map:bt0,color:0xffffff,emissive:0x1c1814,emissiveIntensity:.52,alphaTest:.5,transparent:false,depthWrite:true,side:T.DoubleSide,fog:false}); // fog:false + neutral fill: the scene's teal fog/blue lights were washing the character cyan
pmat.emissiveMap=bt0;
pmat.stencilWrite=true;pmat.stencilRef=1;pmat.stencilZPass=T.ReplaceStencilOp;
// the overlook's drifter: lit mostly by the sprite art itself, so outlines stay dark (a flat emissive lift greys them out).
// Its own material, because the companions copy pmat's tint.
const cmat=pmat.clone();cmat.color.setHex(0x303030);cmat.emissive.setHex(0xd8d4d0);cmat.emissiveIntensity=.62;cmat.map=cmat.emissiveMap=bt0;
const imat=createInteriorActorMaterial(T,bt0),roomActorColor=new T.Color();
const outdoorActorLight=createOutdoorActorMaterial(T,bt0,objectShadows.uniforms);
let outdoorActorState=null;
const PH=2.215,PW=PH*64/96;
const ps=new T.Mesh(new T.PlaneGeometry(PW,PH),pmat);ps.frustumCulled=false;ps.renderOrder=2;
const psc=document.createElement('canvas');psc.width=psc.height=64;{const g=psc.getContext('2d'),gr=g.createRadialGradient(32,32,2,32,32,32);gr.addColorStop(0,'rgba(1,3,7,.52)');gr.addColorStop(.38,'rgba(1,3,7,.34)');gr.addColorStop(.72,'rgba(1,3,7,.12)');gr.addColorStop(1,'rgba(1,3,7,0)');g.fillStyle=gr;g.fillRect(0,0,64,64)}
const psh=new T.Mesh(new T.PlaneGeometry(1.9,1.08),new T.MeshBasicMaterial({map:new T.CanvasTexture(psc),transparent:true,opacity:.82,depthWrite:false,fog:true}));
psh.rotation.x=-Math.PI/2;psh.position.y=.035;psh.renderOrder=1;sc.add(psh,ps);
// the drifter's multi-light cast shadows: primary sky shadow (pls) + up to 3 nearby practical lamp shadows (plsExtra)
// stencilWriteMask=0 tests against standing sprites/buildings without blocking overlapping multi-source shadows!
const plsG=new T.PlaneGeometry(PW,PH).translate(0,PH*.42,0).rotateX(-Math.PI/2);
function mkPlayerShadow(){
 const m=new T.Mesh(plsG,new T.MeshBasicMaterial({map:bt0,color:0x040712,alphaTest:.05,transparent:true,opacity:0,depthWrite:false,fog:false}));
 m.material.stencilWrite=true;m.material.stencilWriteMask=0;m.material.stencilRef=1;m.material.stencilFunc=T.NotEqualStencilFunc;
 m.frustumCulled=false;m.renderOrder=1;m.scale.z=1.6;sc.add(m);return m;
}
const pls=mkPlayerShadow();
const plsExtra=[mkPlayerShadow(),mkPlayerShadow(),mkPlayerShadow()];
const _nearL=[{l:null,d:0,s:0},{l:null,d:0,s:0},{l:null,d:0,s:0}];
const SSH=createSpriteShadows(T,sc),cdir=new T.Vector3(),cpt=new T.Vector3();
const pL=PL(0,2,0,0xffd6a0,.8,8);
// Experimental wardrobe preview is opt-in; normal sessions retain the original outfit.
const DRIFTER_MOTION=createDrifterMotionClock();
const PSPR=createPlayerSprites(T,IM,{outline:true,outfit:new URLSearchParams(location.search).get('outfit')==='winter-test'?'winter-test':'default'}),FR=PSPR.FR;
// Only the presentation changes: legacy FR remains authoritative for other actors,
 // opening, nondefault wardrobes and any dynamically incompatible interaction.
const B8=createDrifterB8(T);
let lastB8Meta=null;
const B8_SHADOWS=new Map();
function b8ShadowGeometry(meta){
 if(!meta)return plsG;
 const key=meta.width+':'+meta.height+':'+meta.anchorY;
 if(!B8_SHADOWS.has(key)){
  // Match the baked ground anchor rather than stretching the old 64x96 plane.
  const h=PH*meta.height/96,w=PW*meta.width/64,y=PH*(meta.anchorY-meta.height/2)/96;
  B8_SHADOWS.set(key,new T.PlaneGeometry(w,h).translate(0,y,0).rotateX(-Math.PI/2));
 }
 return B8_SHADOWS.get(key);
}
const EXP_FX=createBreathPuff({T,sc});
// ---------- 5b. COMPANION: Shu the cat (src/station/companion.js) ----------
// her frames load in the background (assets/companion/); she joins the game once they are ready
let SHU=null,BIMO=null;
createCompanion({T,sc,pmat}).then(c=>{SHU=c}).catch(e=>console.warn('companion',e)).then(()=>createBimo({T,sc,pmat})).then(c=>{if(c)BIMO=c}).catch(e=>console.warn('Bimo scout dog',e)); // one after the other: ~350 frames at once is a lot for a phone
const shuElev=(x,z)=>IN<0?(MAP===10&&VILLAGE?VILLAGE.elev(x,z):MAP==1&&FST?FST.elev(x,z):hill()?hill().elev(x,z):0):0;
function shuClamp(o){ // same walk limits as the player: current room, Silvan / city bounds, or the station
 if(IN>=0){o.x=Math.max(IX-IRX,Math.min(IX+IRX,o.x));o.z=Math.max(IZ-IRZ,Math.min(IZ+IRZ,o.z))}
 else if(MAP){const B=zone(MAP).bounds;o.x=Math.max(B.x0,Math.min(B.x1,o.x));o.z=Math.max(B.z0,Math.min(B.z1,o.z));if(hill())hill().col(o);if(MAP===7&&IN<0)EXBASE?.col(o,.28);if(MAP===10&&IN<0)VILLAGE?.col(o,.28)}
 else{o.x=Math.max(-BOUND,Math.min(BOUND,o.x));o.z=Math.max(-BOUND,Math.min(BOUND,o.z))}}
function stationObstacleCol(o,r){for(const s of sol){const dx=o.x-s.x,dz=o.z-s.z,hx=s.rx+r,hz=s.rz+r;if(Math.abs(dx)<hx&&Math.abs(dz)<hz){const px=hx-Math.abs(dx),pz=hz-Math.abs(dz);if(px<pz)o.x+=dx<0?-px:px;else o.z+=dz<0?-pz:pz}}
 for(const c of circ){const dx=o.x-c.x,dz=o.z-c.z,d=Math.hypot(dx,dz),m=c.r+r;if(d<m){if(d===0)o.x+=m;else{o.x+=dx/d*(m-d);o.z+=dz/d*(m-d)}}}
}
function col(o,r){stationObstacleCol(o,r);if(MAP==1&&FST)FST.col(o,r);if(IN<0&&hill())hill().col(o,r);if(MAP===7&&IN<0)EXBASE?.col(o,r);if(MAP===10&&IN<0)VILLAGE?.col(o,r)}
// colliders for trees etc. were pushed via circ in place(); building footprints in sol
// ---------- 4c. bake ground, lights, glows ----------
await new Promise(r=>requestAnimationFrame(r));
const GB=bakeGround();bakeShadows(GB);
let OUTER=null;
const gtex=new T.CanvasTexture(GB.cv);gtex.anisotropy=Math.min(8,ren.capabilities.getMaxAnisotropy());gtex.minFilter=T.LinearMipmapLinearFilter;gtex.magFilter=T.LinearFilter;
const gGeo=new T.PlaneGeometry(GN*GC,GN*GC);gGeo.rotateX(-Math.PI/2);
const ground=new T.Mesh(gGeo,new T.MeshStandardMaterial({map:gtex,roughness:1,depthWrite:false,depthTest:false}));ground.renderOrder=-100;sc.add(ground);
{const t=new T.Texture(IM.tile_grass0);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(60,60);t.anisotropy=4;t.needsUpdate=true;
 const o=new T.Mesh(new T.PlaneGeometry(420,420).rotateX(-Math.PI/2),new T.MeshStandardMaterial({map:t,roughness:1,color:0xf5f8f6,depthWrite:false,depthTest:false}));o.position.y=-.05;o.renderOrder=-101;sc.add(o);OUTER=o}
const glowTex=createEmissionMap(T);
const GL=[];
function glow(pos,size,color,I,ph){const m=new T.SpriteMaterial({map:glowTex,color,blending:T.AdditiveBlending,transparent:true,depthWrite:false,opacity:I,fog:false});const s=new T.Sprite(m);s.position.copy(pos);s.scale.set(size,size,1);s.frustumCulled=false;sc.add(s);GL.push({s,I,ph:ph||0,dv:pos._dv||0});return s}
for(const id in BLD){if(!BLD[id].s)continue;const b=BLD[id],m=META['bld_'+b.k],s=b.s,u=s.userData,S=new T.Vector3(b.x,0,b.z),kx=u.w/m.w;
 if(id==='depot'&&depotMesh){
  for(const [x,y,z] of [[-4.24,2.77,3.38],[5.32,2.82,1.74]])
   glow(new T.Vector3(b.x+x,y,b.z+z),2.3,0xffb055,.65,1);
  continue;
 }
 for(const q of m.glows||[]){
  if(q[6]<28)continue;
  const du=(q[0]-u.ax)*u.w,dv=(1-q[1]-u.c)*u.h,sz=Math.max(1.3,q[2]*kx*5.2);
  const halo=glow(viewPt(S,du,dv,.6),sz,new T.Color(q[3],q[4]*.8,q[5]*.5),.5,Math.random()*9);
  if(id==='wtch')(u.halos??=[]).push(halo);
 }
 if(id=='station'){const du=(m.top[0]-u.ax)*u.w,dv=(1-m.top[1]-u.c)*u.h+.15;bs.beacon=glow(viewPt(S,du,dv,.8),2.6,0xff2a1a,1);bs.bpos=viewPt(S,du,dv,0)}}
if(CHK)CHK.lights(glow);
const beaconL=PL(bs.x,10,bs.z,0xff2a20,1.5,24);const beaconLT={x:bs.x,z:bs.z+1,c:0xff2a20,I:.8,dyn:1,R:20,cur:1};LT.push(beaconLT);
// street lamp from the POI art (SRC-059). The art's arm reaches screen-left; flip turns it the other way.
function lampPost(x,z,{flip,color,ph,lens}){
 const h=4.3,w=h*69/135,c=.08,base=50.5/69,ax=flip?1-base:base,du=(flip?1:-1)*(base-18/69)*w,dv=(105/135)*h;
 glow(viewPt(new T.Vector3(x,0,z),du,dv,.3),2.9,color,.9,ph);
 const k=new T.Color(color);LT.push({x:x+du*.707,z:z-du*.707,y:3.4,c:color,I:1.3,R:15,cone:1,cc:[k.r,k.g,k.b]});circ.push({x,z,r:.3});
 const src=IM.street_lamp;if(!src||src===BLANK)return;
 const cv=document.createElement('canvas');cv.width=src.width;cv.height=src.height;const g=cv.getContext('2d');
 if(flip){g.translate(src.width,0);g.scale(-1,1)}g.drawImage(src,0,0);
 if(lens){const d=g.getImageData(0,0,cv.width,40),p=d.data;for(let i=0;i<p.length;i+=4)if(p[i]>140&&p[i+1]>100&&p[i+2]<p[i+1]*.85){const v=p[i]/255;p[i]=lens[0]*v;p[i+1]=lens[1]*v;p[i+2]=lens[2]*v}g.putImageData(d,0,0)} // recolour the yellow glass
 const t=new T.CanvasTexture(cv);t.magFilter=t.minFilter=T.NearestFilter;t.generateMipmaps=false;
 const mat=new T.SpriteMaterial({map:t,alphaTest:.4,transparent:false,fog:true}),s=new T.Sprite(mat);
 applyWindowGlass(mat);
 s.scale.set(w,h,1);s.center.set(ax,c);s.position.set(x,0,z);s.frustumCulled=false;s.userData={x,z,w,h,c,ax,mat,key:'street_lamp'};sc.add(s);SPR.push(s)}
lampPost(TH.x+1.6,TH.z+.4,{flip:false,color:0xffb868,ph:2.1});
lampPost(-2.4,-7.2,{flip:false,color:0xffb868,ph:1.4});
lampPost(-24.2,11.6,{flip:true,color:0xffb868,ph:3.3});
lampPost(20.4,11.6,{flip:false,color:0xffb868,ph:5.1});
{const img=IM.city_sign;if(img&&img!==BLANK){const t=new T.Texture(img);t.magFilter=t.minFilter=T.LinearFilter;t.generateMipmaps=false;t.needsUpdate=true; // the name sign
  const mat=new T.SpriteMaterial({map:t,alphaTest:.4,transparent:false,fog:true}),s=new T.Sprite(mat),h=3.6,w=h*img.width/img.height,x=CG.x+2.4,z=CG.z-1;
  s.scale.set(w,h,1);s.center.set(.5,.08);s.position.set(x,0,z);s.frustumCulled=false;s.userData={x,z,w,h,c:.08,ax:.5,mat,key:'city_sign'};sc.add(s);SPR.push(s)}
 circ.push({x:CG.x+2.4,z:CG.z-1,r:.8});
 lampPost(CG.x-1.7,CG.z-.4,{flip:true,color:0xb8a0ff,ph:4.7,lens:[225,208,255]})} // arm toward the sign, colder bulb
const EXT_META={
 bench_wood_se:{w:446,h:380,ax:.5022,c:.2797},bench_wood_sw:{w:448,h:380,ax:.5,c:.2797},
 crate_wood_closed:{w:428,h:378,ax:.3902,c:.2884},crate_stack:{w:494,h:454,ax:.498,c:.3113},
 barrel_metal_olive:{w:200,h:348,ax:.5,c:.1621},barrel_metal_rust:{w:200,h:348,ax:.5,c:.1621},
 pallet:{w:480,h:310,ax:.5,c:.4236}
};
const dogPerches=[];
function extProp(key,x,z,wWorld,r=0,sh=1){
 const m=EXT_META[key];if(!m||!IM[key]||IM[key]===BLANK)return null;
 const h=wWorld*m.h/m.w,mat=new T.SpriteMaterial({map:stex(key),alphaTest:.4,transparent:false,fog:true});
 mat.stencilWrite=true;mat.stencilRef=1;mat.stencilZPass=T.ReplaceStencilOp;
 const s=new T.Sprite(mat);s.scale.set(wWorld,h,1);s.center.set(m.ax,m.c);s.position.set(x,0,z);s.frustumCulled=false;
 s.userData={x,z,w:wWorld,h,c:m.c,ax:m.ax,mat,key};sc.add(s);SPR.push(s);
 if(key.startsWith('bench_')){
  const alongX=key.endsWith('_sw');
  const rx=alongX?wWorld*.54:wWorld*.16,rz=alongX?wWorld*.16:wWorld*.54;
  sol.push({x,z,rx,rz});
  SH.push({x,z,rx,rz,a:.38,ht:h*.75,rect:1});
 }else if(r>0){circ.push({x,z,r});if(sh)SH.push({x,z,rx:r,rz:r,a:.38,ht:h*.75})}
 if(key.startsWith('bench_')||key==='crate_wood_closed'){
  const bench=key.startsWith('bench_');
  dogPerches.push({x,z,sprite:s,solid:bench?sol[sol.length-1]:circ[circ.length-1],height:bench?.54:.67});
 }
 return s}
extProp('bench_wood_se',-2.1,2.2,2.15);
extProp('bench_wood_sw',-17.8,11.55,2.15);
extProp('pallet',-25.2,-9.8,1.5,.55,0);
extProp('barrel_metal_olive',-25.4,-5.5,.85,.35);
extProp('barrel_metal_rust',-24.4,-5.9,.85,.35);
extProp('crate_wood_closed',-4.4,-14.2,1.25,.5);
extProp('crate_stack',-4.2,-16.8,1.4,.55);
extProp('barrel_metal_rust',-29.8,4.6,.85,.35);
extProp('bench_wood_sw',12.75,1.7,2.15);
for(const l of LT){const c=new T.Color(l.c);l.cc=[c.r,c.g,c.b];l.R=l.R||16;l.i0=(l.I||1)*1.18;l.pl=PL(l.x,l.y||2.6,l.z,l.c,l.i0*(l.dyn?0:1),l.R)}
stationPracticalVisibility(LT,SPR,BLD);
const LGT=createLighting({T,sc,SH,LT,glowTex,beaconPos:bs.bpos,dl}); // src/station/lighting.js: cast shadows, halos, wet reflections
// which surface is where (R soil, G asphalt, B paving; none = grass), so each one takes the rain its own way
const SURF=(()=>{const n=392,c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d'),d=g.createImageData(n,n),W=GN*GC;
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const w=zoneW((i+.5)/n*W-W/2,(j+.5)/n*W-W/2,true),o=(j*n+i)*4;d.data[o]=w[0]*255;d.data[o+1]=w[1]*255;d.data[o+2]=w[2]*255;d.data[o+3]=255}
 g.putImageData(d,0,0);const t=new T.CanvasTexture(c);t.flipY=false;t.generateMipmaps=false;t.minFilter=t.magFilter=T.LinearFilter;return t})();
const PUD=createWet(T);PUD.puddles(ground.material,LT.filter(l=>!l.dyn),SURF,GN*GC,reflRT.texture); // wet ground and live reflective puddles on the station
// ---------- 6. FX (fireflies, volumetric multi-lobe FBM mist & light shafts) ----------
const{updateFireflies,ff,MIST,shaftTex,SHAFT}=createAtmosFx({T,sc,FXK,fbm,mulberry});const NATM=SHAFT.length; // the shafts made here; the forest adds its own later
// grassland + loose animated tufts (src/station/grassland.js); built here because it bakes in the static lights
const GRASS=createGrass({T,sc,IM,LT,AMB,OFF,rnd:mulberry(0x6A55),noise:fbm,clear:(x,z)=>{const w=zoneW(x,z,0);return w[0]+w[1]+w[2]<=.12&&free(x,z,.4,.2)}});
// Keep original grass RNG and remove only overlapping instances.
relayPower?.clearGrass(GRASS);
// audio (procedural, starts on first click) — master gain with Ambience / Radio / Effects sub-buses
let AC=null,aud={},muted=false,VOL=.9,VOL_BUS={amb:1,radio:1,sfx:1,music:.65}; // VOL: master gain, set from Settings (1 = the original .9)
function audioStart(){if(AC)return;try{AC=new(window.AudioContext||window.webkitAudioContext)();const mg=AC.createGain();mg.gain.value=muted?0:VOL;mg.connect(AC.destination);aud.mg=mg;
 const mkBus=(v,target=mg)=>{const g=AC.createGain();g.gain.value=v;g.connect(target);return g};
 aud.ambDuck=mkBus(1);aud.amb=mkBus(VOL_BUS.amb,aud.ambDuck);aud.radio=mkBus(VOL_BUS.radio);aud.sfx=mkBus(VOL_BUS.sfx);aud.music=mkBus(VOL_BUS.music);
 aud.calls=companionAudio(AC,aud.sfx);
 aud.score=createStoryScore({ac:AC,output:aud.music});
 aud.secretMusic=createSecretMusic({ac:AC,output:aud.music});
 aud.env=createAmbience({ac:AC,amb:aud.amb,radio:aud.radio});WX.audio(AC,aud.amb,aud.env);
 }catch(e){console.warn('audio',e)}}
// ---------- 6b. wildlife & footsteps (src/station/critters.js) ----------
// sound effects live in sfx.js; these route them through the Effects bus under master gain
const SND=createSfx({ctx:()=>AC,out:()=>aud.sfx||aud.mg,amb:()=>aud.amb,music:()=>aud.music||aud.mg,radio:()=>aud.radio||aud.mg,live:()=>!muted&&st==1,quiet:()=>!muted});
const{sfx,breathSfx}=SND;
const backroomHum=createBackroomsHum(()=>AC,()=>aud.amb);
const tideSound=createTideAudio(()=>AC,()=>aud.sfx||aud.mg,()=>!muted&&st===1&&!document.hidden);
const shores={};
const tideApi={
 surfaceShadowUniforms:objectShadows.uniforms,
 flags:()=>G.story.S.flags,allowed:()=>!!G.story.S.flags.cityCall||G.inDeveloperSandbox(),
 save:k=>{if(!G.story.S.flags[k]){G.story.flag(k);G.mark();}},
 notify:text=>toast(text),fx:key=>tideSound.call(key),
 hurt(){
  const result=G.takeHit({damage:17});
  if(result){SND.hitSfx(false,true);clearCombatActions();}
  if(result==='down'){
   const at=zone(MAP).spawn;
   P.x=at.x;P.z=at.z;P.vx=P.vz=0;cp.x=P.x-BIAS;cp.z=P.z-BIAS;
   motion=approach=near=null;interactionFocus.clear();
  }
  return result;
 }
};
const ambientScope=()=>`${MAP}:${IN}:${IN>=0?(BQ||''):''}`;
const quietOnlyCues=new Set(['stranger','streetSteps','streetDoor','cornerLook','behind','receiverKnock','undergroundFall','mushroomReveal','cavePresence']);
function ambientBeat(name){
 if(st!==1||muted)return false;
 if(quietOnlyCues.has(name)&&!G?.pursuit())aud.score?.stop();
 return aud.env?.cueWithdrawal(name,performance.now()/1000,ambientScope())||false;
}
function caveCreatureCue(q){
 if(!caveCamera||busy||open||G.open)return;
 const dx=IX+q.x-P.x,dz=IZ+q.z-P.z,d=Math.hypot(dx,dz)||1,m=cam.matrixWorld.elements;
 const pan=Math.max(-.82,Math.min(.82,(dx*m[0]+dz*m[2])/d));if(!muted){ambientBeat('cavePresence');aud.env?.triggerCaveSlither({gain:q.gain,pan});}
 if(!G.story.S.flags.caveRimMovement){G.story.flag('caveRimMovement');G.mark();toast('Drifter: …Something moved over there.');}
}
function ambientRelease(){aud.env?.clearWithdrawal();}
const wildlifeSfx=(kind,v)=>sfx(kind,kind==='croak'?v*(1-.94*(aud.env?.getWithdrawal()||0)):v);
const surface=()=>(IN<0&&zone(MAP)?.surfaceAt?.(P.x,P.z))||pickSurface({room:IN,building:BQ,map:MAP,zone:MAP==0&&IN<0?zoneW(P.x,P.z,0):null,cityZ:CITY?P.z-CITY.origin.z:null});
const steps=createFootfalls(T,sc),footstep=(run,sneak)=>MAP===REEF_ID?false:steps.contact(P,MAP,IN,zone(MAP),surface(),run,sneak,ENV,SND);
const stationHabitat=(()=>{const r=mulberry(0xB19D),q=(a,b)=>a+r()*(b-a);
 const open=(x,z)=>!sol.some(s=>Math.abs(x-s.x)<s.rx+.5&&Math.abs(z-s.z)<s.rz+.5)&&!circ.some(c=>Math.hypot(x-c.x,z-c.z)<c.r+.5);
 const H={frogs:[],birds:[],squirrels:[],eyes:[],moths:LT.filter(l=>!l.dyn).map(l=>({x:l.x,y:l.y||2.4,z:l.z}))};
 for(let x=-30;x<34;x+=q(3.5,8)){const z=q(21.4,23.2);if(open(x,z))H.frogs.push({x,z})} // wet verge south of the road
 for(const[x,z]of[[-6,2],[7,8],[-19,-2],[16,16],[-27,17]])if(open(x,z))H.birds.push({x,z,n:2+(r()*2|0)});
 for(const[ax,az,bx,bz]of[[-37,2,-31,11],[22,7,28,2],[2,-24,-8,-25],[26,24,33,21]])H.squirrels.push({ax,az,bx,bz});
 for(let k=0;k<2000&&H.eyes.length<9;k++){const x=q(-38,38),z=q(-38,38);if(Math.hypot(x+10,z+8)>31&&!onHard(x,z)&&!H.eyes.some(e=>Math.hypot(e.x-x,e.z-z)<11))H.eyes.push({x,y:q(.8,1.8),z})}
 H.perches=roofPerches({T,IM,BLD,viewPt,rnd:r});
 return H})();
const CRIT=[createCritters({T,sc,habitat:stationHabitat,sfx:wildlifeSfx}),null,null]; // [station, forest, city]
// ---------- 7. UI ----------
let MAP=0,FST=null,FOB=[],CITY=null,CLIFF=null,FIELD=null,RR=null,EMB=null,EXBASE=null,VILLAGE=null,DEEPWOOD=null,SECRET_AREA=null,SECRET_RUNTIME=null,SECRET_REWARD=null; // MAP: 0 station, 1 forest, 2 "???" city, 3 the overlook above it, 4 the meadow before Silvan (1-4 are built on first visit)
const zone=m=>isCoast(m)||m===BACKROOM_MAP?shores[m]:m==1?FST:m==2?CITY:m==3?CLIFF:m==4?FIELD:m==5?RR:m==6?EMB:m==7?EXBASE:m==8?DEEPWOOD:m==10?VILLAGE:m===SECRET_MAP?SECRET_AREA:null,hill=()=>isCoast(MAP)||MAP===BACKROOM_MAP?shores[MAP]:MAP==5?RR:MAP==6?EMB:MAP==8?DEEPWOOD:MAP===SECRET_MAP?SECRET_AREA:null;
const lowCamera=m=>(m>=3&&m<=6)||m===8||m===BACKROOM_MAP;
const found=[],bcs=[];let st=0,open='',bt=0,near=null,tt,bIdx=0;
const interactionFocus=createInteractionFocus();
const focusMark=document.createElement('span');focusMark.id='interaction-focus-mark';focusMark.hidden=true;focusMark.setAttribute('aria-hidden','true');document.body.appendChild(focusMark);
const BTXT=['...this is WNCORE.\nThe signal reaches those who are still listening.\nStay safe, Drifter.','...station check. All relays answering.\nAll relays answering\nexcept one.','WNCORE registry update.\nIdentified Ghuuls: one hundred and seventy-three.\nA logbook page says two hundred and seventy-three.\nSomeone is rewriting logbooks. Check the hand.','Field advisory: Skoth sightings on urban side streets.\nHuman silhouette, unstable gait.\nDo not run past them. Keep quiet or carry iron.','Field advisory: Glowbubs reported beneath working streetlamps.\nThey stay still while the light holds.\nDo not step into the pool. Do not cut the lamp without a way out.','Field advisory: Noire reported in the outer blocks after dark.\nCheck the direction of every shadow.\nThey will not cross into lamplight. Stand in it.','Field advisory: a Bloater at the western crossings.\nIt hears long before it sees.\nIf it stops and swells, you have two seconds. Leave the street.','Weather desk. Black rain reported.\nSome call it moon rain. Some, starfall.\nIf you are under it, do not rely on your eyes.','Ground reports: ants, moving north.\nThen birds. Then larger things.\nNobody has reported what is up there.','No traffic from Australia.\nWe are not calling it silence.\nThe carrier is still on.','Archive reading. A cleaning products firm,\na structure on the Moon, the year 2012.\nThe rest of the page is torn off.','Archive reading. Detected 2007. Decoded 2011.\n"They lied to us. Send help."\nThe record does not say who answered.','Notice: counterfeit logbooks in circulation.\nAn owl over a lizard is not proof.\nCheck what you read against what you see.'];
const o=(id,dx,dz,n,note,t)=>OB.push({x:BLD[id].x+dx,z:BLD[id].z+dz,n,note,t});
o('station',3.85,-1.07,'Enter the relay station','','d');
o('station',-3.6,0,'Relay mast','The beacon pulses red, slow and even. Someone keeps the power alive.');
if(CHK)OB.push(...CHK.objects);else o('booth',3.8,2.5,'Checkpoint booth','The barrier is raised. The log inside ends with today\'s date and no name.');
o('shed',2.15,4.05,'Utility shed','A generator hums behind the door. The handle is warm.');
o('depot',-.5,4.4,'Maintenance depot','Two shutters. One is open a hand\'s width, and cold air breathes out.');
o('wtch',0,3.4,'Watchtower','The ladder climbs to an enclosed platform.');
o('wtower',2,3.6,'Water tower','Something taps inside the tank at a slow, even interval.');
// The two weathered boot trails are painted at these coordinates by bakeStationApproaches.
OB.push({x:9.2,z:-24.4,n:'Examine the boot tracks',id:'perimeter-tracks',t:'s',kind:'perimeterTracks'});
o('cottage',1.65,4.85,'Operator\'s cottage','I knock twice. The door swings open.');
o('ruin',-2,6.4,'Collapsed building','Fallen long before the outbreak. The vines grow toward the mast.');
for(const [side,note] of [['west','Piled rock and rubble block the paved road. I can’t verify a vehicle route through here.'],['east','The paved road ends at piled rocks. I could continue on foot along the unmarked path, but I wouldn’t send a vehicle this way.']]){
 const approach=resolveBarrierInspection(side,stationObstacleCol);
 if(approach)OB.push({...approach,n:'Road blockade',note});
 else console.warn('No legal road-side blockade inspection point:',side);
}
OB.push({x:TH.x,z:TH.z,n:'Trail south',t:'f',to:4}); // out across the meadow; its far end is the way into Silvan
OB.push({x:CG.x,z:CG.z,n:'Unmarked road',t:'f',to:3}); // out to the overlook; the rope there leads down into the city
OB.push({x:-11,z:15,n:'Embankment road (scenic)',t:'f',to:6});
// building interiors (install_interiors.py): each building's examine point becomes a door into its interior
{const DR={'Utility shed':['shed','Enter the utility shed'],'Maintenance depot':['depot','Enter the maintenance depot'],'Watchtower':['wtch','Climb into the watchtower'],'Water tower':['wtower','Enter the pump room'],'Collapsed building':['ruin','Step into the collapsed building'],'Checkpoint booth':['booth','Enter the checkpoint booth'],'Operator\'s cottage':['cottage','Enter the operator\'s cottage']};
 for(const q of OB){const d=DR[q.n];if(d){q.src=q.n;q.t='b';q.b=d[0];q.n=d[1]}}}
let nextBark=0;
let CINE=null,G=null,scoutRun=null,calm=false; // G: act one (src/station/story/game.js)
const setCfg={bright:1,worldZoom:1,fxRain:true,fxFlash:true,fxGlitch:true,fxSway:true,qWeather:1,qShadows:true,qHalos:true,outline:true,pauseBlur:true};
const vitVig=document.createElement('div');vitVig.id='vit-vig';document.body.appendChild(vitVig);
let breathT=0;
const keyBind=id=>G?.story?.S?.settings?.keys?.[id];
const keyDown=id=>{if(touchInput.isDown(id))return true;const c=keyBind(id);if(!c)return false;if(K[c])return true;return c=='ShiftLeft'&&!!K.ShiftRight};
// logbook entries are keyed, because room interaction objects are recreated on every visit
function record(k,n,note){if(!found.some(f=>f.k===k))found.push({k,n,note})}
function toast(t){const text=t.replace(/\(C\)/g,TOUCH?'(hold Dodge)':'(hold '+keyLabel(keyBind('sneak')||'KeyC')+')');if(G?.ui?.fieldToast){G.ui.fieldToast(text);return;}const m=$('msg');m.textContent=text;m.style.opacity=1;clearTimeout(tt);tt=setTimeout(()=>m.style.opacity=0,4200)}
const fieldMessageBusy=()=>G?.ui?.fieldBusy?.()??((+$('msg')?.style.opacity||0)>=.1);
function closeP(preservePair=false){
 crouchDodge.cancel();
 // A parenthetical UI callback/event is not permission to preserve a lift.
 const pair=motion?.pair;
 if(pair&&preservePair!==true&&!busy&&pair.phase!=='done'){
  lowerPairedLift(pair,clock,null);
  $('field-lines')?.remove();open='handling';aud.env?.setRadioStatic(0);return;
 }
 talkingTo=null;$('field-lines')?.remove();open='';$('pn').classList.add('hide');aud.env?.setRadioStatic(0);
 if(fieldReturnFocus?.isConnected){fieldReturnFocus.focus?.({preventScroll:true});fieldReturnFocus=null;}
}
// the controls live behind the "?" button instead of on screen

function help(){if(st!==1||busy||!G||G.open||open)return;G.ui.open('manual');}
$('help-btn').addEventListener('click',()=>help());
function bc(){sfx('radioClick',.52);open='b';bt=0;const msg=BTXT[bIdx%BTXT.length];bIdx++;G.broadcast(msg);const h='WNCORE network: "'+msg.split('\n')[0].replace(/^\.\.\./,'')+'"';if(!bcs.includes(h))bcs.push(h);window.__bmsg=msg;const p=$('pn');p.classList.remove('hide','log');p.innerHTML='<div class="hd"><span>WNCORE BROADCAST</span><span>NETWORK</span></div><canvas id="wv" width="300" height="44"></canvas><p id="tx"></p><div class="sg">SIGNAL STRENGTH '+[1,2,3,4,5].map(i=>i<=G.signal().bars?'<i></i>':'<i class="off"></i>').join('')+'</div><button id="wp-close" type="button">Close</button>';$('wp-close').onclick=closeP;aud.env?.setRadioStatic(.05)}
function lg(tab){open='l';const p=$('pn');p.classList.remove('hide');p.classList.add('log');const T2=['DISCOVERIES','BROADCASTS','NOTES'],L=[found.map(f=>f.n+' — '+f.note),bcs,['Station 01 still answers.','Both ends of the road are sealed.','Someone is keeping the lights on. Find out who.']][tab];
 p.innerHTML='<div class="hd"><span>LOGBOOK</span><span>STATION 01</span></div><div class="lg"><nav>'+T2.map((n,i)=>'<b class="'+(i==tab?'on':'')+'" onclick="__lg('+i+')">'+(i==tab?'▸ ':'')+n+'</b>').join('')+'</nav><div>'+(L.length?L.map(x=>'<p>'+x+'</p>').join(''):'<p>Nothing recorded yet.</p>')+'</div></div><button id="wp-close" type="button">Close</button>';$('wp-close').onclick=closeP}
window.__lg=lg;
// ---- vitals: food & water drain slowly; supplies in the station restore them (one use each)
function eat(q){
 const p=q.p,key=q.takeKey||p.id+'@'+Math.round(q.x)+','+Math.round(q.z),had=G.story.S.taken.includes(key);
 if(!had&&!G.take(Object.assign({key},p)))return false;
 if(had)toast('Nothing left here.');else pickupGesture(q,p.y>0?'reach':'gather');
 if(q.take)q.take();else{INT.take(p.id);const at=IOB.indexOf(q);if(at>=0)IOB.splice(at,1)}
 near=null;return !had;
}
const baseMotion=matchMedia('(prefers-reduced-motion: reduce)');
const stationShells=['station','shed','depot','cottage','booth'].map(id=>BLD[id]);
const CAMP_SHELTER={roof:.94,lee:.55};
const isFainted=()=>clock<(P.faintUntil||0);
const worldClockRuns=()=>st===1&&!open&&!G.open&&!busy&&!CINE&&!isFainted();
function survivalClock(hours,hourChanged){
 if(!(hours>0))return;
 const v=G.story.S.vit;
 const result=stepSurvival(v,hours,{canFaint:!(MAP===3&&CLIFF?.climb)});
 if(hourChanged||result.warn.length)G.mark();
 if(result.faint.length){
  P.faintUntil=clock+4;P.resting=true;P.vx=P.vz=0;clearCombatActions();
  motion=null;approach=null;near=null;
  v.hp=Math.min(70,v.hp??100);v.wound||='Exhausted';
  G.mark();
  toast(result.faint.includes('water')?'I passed out from thirst.':'I passed out from hunger.');
 }else if(result.warn.includes('food'))toast('Drifter: I am losing energy.');
 else if(result.warn.includes('water'))toast('My mouth is dry.');
}
function vitTick(dt){const VIT=G.story.S.vit;
 tickExposureVitals(VIT,ENV,dt,{P,resting:P.resting,drain:G.obsedia.drain,active:st==1&&!open&&!G.open&&!busy,calm:calm||!setCfg.fxSway,elev:shuElev(P.x,P.z),PH,IS:IN>=0?1.4:1,fx:EXP_FX,toast,sneeze:()=>sneezeSfx({ctx:()=>AC,out:()=>aud.sfx||aud.mg,live:()=>!muted&&st==1}),msgEl:$('msg')});
 // soft survival consequences (no death; respects calm/reduced effects)
 const ex=exhaustion(VIT);
 P.exhaust=Math.max(ex,VIT.wound==='Exhausted'?.75:0);
 if(VIT.wound && !open && !G.open && !busy){
  if(P.resting && IN>=0){
   VIT.hp=Math.min(100,VIT.hp+dt*6);
   if(VIT.hp>=100){VIT.wound=null;G.mark();toast('Recovered.')}
  }else if(VIT.wound==='Bleeding')VIT.hp=Math.max(1,VIT.hp-dt*.55);
 }
 if(ex>.25&&st==1&&!open&&!G.open&&!busy){breathT-=dt;if(breathT<=0){breathSfx();breathT=5.2-2.4*ex}}else breathT=1.2;
 vitVig.style.opacity=(ex>0&&!calm&&setCfg.fxSway&&st==1&&!G.open)?(.08+.42*ex).toFixed(3):0;}
const vbar=v=>'▮'.repeat(Math.ceil(v*5))+'▯'.repeat(5-Math.ceil(v*5));
// ---------- companions: they live at the base until recruited; click or tap one for its menu ----------
const PALS=[
 {n:'Shu',get:()=>SHU,home:{x:-6,z:3.5},get with(){return !!G&&G.palWith('Shu')},w:.6,h:.95,pet:'Shu looks up at you and settles beside you.',join:'Shu stretches, then falls in behind you.',stay:'Shu turns her tail up and heads home.'},
 {n:'Bimo',get:()=>BIMO,home:{x:-.5,z:1.5},get with(){return !!G&&G.palWith('Bimo')},w:.85,h:1.35,pet:'Bimo sits proudly beside you, ears up and watching.',join:'Bimo is up at once, ready to scout.',stay:'Bimo looks back once and trots home.'}];
const shuRelease=createShuReleasePresence();
const releasedShu=p=>p.n==='Shu'?shuRelease.at({scene:focusScene(),met:G?.story.S.flags.shuMet,recruited:p.with}):null;
const palHere=p=>{
 // Evaluate the transient release even when recruited/hidden so stale local
 // presence is pruned on every real scene or companion change.
 const released=releasedShu(p);
 return MAP!==SECRET_MAP&&MAP!==BACKROOM_MAP&&MAP!==REEF_ID&&p.get()&&!!G&&G.palVisible(p.n)&&(p.with||!!released||(MAP==0&&(G.palPen(p.n)?IN==9&&BQ==G.palPen(p.n):IN<0)));
};
const baseClamp=o=>{o.x=Math.max(-41.5,Math.min(20.5,o.x));o.z=Math.max(-35.5,Math.min(11.8,o.z))}; // inside the base fence (fences.js)
const pa=new T.Vector3(),pb=new T.Vector3();
function palAt(mx,my){ // which companion is under this screen point (a box round the body, never smaller than a fingertip)
 let best=null,bd=1e9;
 for(const p of PALS){if(!palHere(p))continue;const s=p.get().state,y=shuElev(s.x,s.z),k=IN>=0?1.4:1;
  pa.set(s.x,y,s.z);pb.setFromMatrixColumn(cam.matrixWorld,1).add(pa);pa.project(cam);pb.project(cam);if(pa.z>1)continue;
  const x=(pa.x+1)*innerWidth/2,fy=(1-pa.y)*innerHeight/2,u=Math.abs(pb.y-pa.y)*innerHeight/2*k,hw=Math.max(24,p.w*u),top=fy-Math.max(40,p.h*u),bot=fy+Math.max(10,.3*u);
  if(Math.abs(mx-x)<hw&&my>top&&my<bot){const d=Math.hypot(mx-x,my-(top+bot)/2);if(d<bd){bd=d;best=p}}}
 return best}
// Interior interaction markers sit in the aisle. Aim at the prop beyond them.
const photoTargets = {
 'op-control': [-.2,1.45,-5.2],
 'op-equipment': [-.6,1.3,1.2],
 'op-briefing': [.4,1.3,-.9],
 relay: [-2.4,2,-5.5],
 oldmap: [-7,2.6,-3]
};
function photographRecord(key, caption, point) {
 const state = G.story.S;
 if (state.photos?.[key]) return;
 const ground = psh.position.y;
 const eyeY = ground + PH * .85 * (IN >= 0 ? 1.4 : 1);
 let subject, height, target, fov;
 if (key.startsWith('husk-') || key.startsWith('animal-')) {
   const animal = key.startsWith('animal-');
   const kind = key.split('-')[1].replace('_patrol', '');
   const candidates = animal ? CRIT[MAP]?.list || [] : ENEMIES.actors;
   const visible = candidates.filter(a => a.kind === kind && (a.s || a.mesh)?.visible);
   const nearest = visible.sort((a,b) => dsq(a.x-P.x,a.z-P.z)-dsq(b.x-P.x,b.z-P.z))[0];
   if (!nearest) return;
   subject = nearest.s || nearest.mesh;
   height = nearest.h || Math.max(.55,subject.scale.y);
 } else if (photoTargets[key]) {
   const [x,y,z] = photoTargets[key];
   target = new T.Vector3(IX+x,y,IZ+z);
   fov = 37;
 } else if (point) {
   const building = BLD[point.b];
   const x = building?.x ?? point.x, z = building?.z ?? point.z;
   if (!Number.isFinite(x+z)) return;
   const y = building ? Math.min(4,building.h*.38) : IN >= 0 ? 1.35 : ground+1.3;
   target = new T.Vector3(x,y,z);
   fov = point.figure ? 24 : building ? 76 : 65;
 } else return;
 const portrait = {key, caption, style:'polaroid', atMs:0};
 if (flushFieldPhoto(ren.domElement,state,performance.now(),{
   ren,sc,P,glows:GL,hideMesh:ps,subject,height,target,fov,eyeY,portrait
 })) G.mark();
}
function photographCompanion(p){
 const state = G.story.S;
 const key = p.n.toLowerCase();
 if(state.photos?.[key] || (key === 'shu' && G.palPen('Bimo') === 'depot')) return;
 const subject = p.get().mesh;
 if(!subject.visible) return;
 const scale = IN >= 0 ? 1.4 : 1;
 const height = (key === 'bimo' ? 1.18 : .66) * scale;
 const portrait = {key, caption:p.n, style:'polaroid', atMs:0};
 const eyeY = psh.position.y + PH * .85 * scale;
 if(flushFieldPhoto(ren.domElement, state, performance.now(), {
   ren, sc, P, glows:GL, frame:p.get().portraitFrame, hideMesh:ps, subject, height, eyeY, portrait
 })) G.mark();
}
// Approach through normal movement and collision resolution. Manual input wins.
let approach=null, motion=null, crouch=0, rainGlance=-1;
const RECEIVER_DRAW=40/24,RECEIVER_STOW=40/24;
document.addEventListener('cygnus:receiver-check',e=>{
 if(e.detail?.open===false){
  if(motion?.action==='receiver'){
   if(motion.receiverPhase==='draw'&&clock-motion.start<RECEIVER_DRAW*.4){motion=null;return;}
   motion.receiverPhase='stow';motion.start=clock;
  }
  return;
 }
 if(e.detail?.open!==true||st!==1||busy||CINE||open||G?.open||isFainted()||motion||approach||isPlayerStaggered(P,clock)||MELEE.phase!=='idle'||P.rollUntil>clock||P.swingUntil>clock||MAP===3&&CLIFF.climb)return;
 if(Math.hypot(P.vx,P.vz)>.25)return;
 void B8.preload(['recv']);
 motion={action:'receiver',start:clock,receiverPhase:'draw'};P.resting=false;e.detail.animated=true;
});
let rainGlanceLine='',rainGlanceSpoken=false;
function rainGlanceContext(){
 return {speed:Math.hypot(P.vx,P.vz),moveInput:['up','down','left','right','run'].some(keyDown),
  blocked:!!(motion||approach||P.resting||CINE||busy||open||G.open||IN>=0||G.sneak||G.pursuit()||(MAP===SECRET_MAP&&SECRET_RUNTIME?.active)||isFainted()||isPlayerStaggered(P,clock)||MELEE.phase!=='idle'||P.swingUntil>clock||P.rollUntil>clock),
  roofed:ENV.exposure.roofed,rain:WX.rain,black:WX.black};
}
let talkingTo=null, animalFrame=0, framedRoom=null, fieldReturnFocus=null;
function palLabel(p){
 const f=G.story.S.flags;
 if(p.n==='Shu'&&!f.shuMet)return 'the cat';
 if(p.n==='Bimo'&&!f.bimoOut)return 'the dog';
 return p.n;
}
function fieldLines(p,lines,action,finish,pet=false,paired=false){
 const prior=document.activeElement;
 closeP(paired===true);if(prior&&prior.id!=='field-lines'&&!prior.closest?.('#field-lines'))fieldReturnFocus=prior;
 open='lines';talkingTo=p;
 const el=document.createElement('div');
 el.id='field-lines';el.setAttribute('role','dialog');el.setAttribute('aria-label',p.n+' interaction');el.setAttribute('aria-live','polite');
 document.body.append(el);
 let i=0;
 function draw(){
   const collar=lines[i]==='Shu----'||lines[i]==='BIMO';
   el.replaceChildren();
   const speaker=document.createElement('small');
   speaker.textContent=collar?'COLLAR':'DRIFTER';
   const line=document.createElement('div');line.textContent=lines[i];
   el.append(speaker,line);
   const button=(text,fn)=>{
     const b=document.createElement('button');b.type='button';b.textContent=text;
     b.onclick=fn;el.append(b);
   };
   if(i<lines.length-1)button('Continue ▸',()=>{i++;draw()});
   else{
     button(action,()=>{if(paired&&motion?.pair){lowerPairedLift(motion.pair,clock,finish);$('field-lines')?.remove();open='handling';}else{closeP();finish()}});
     if(pet)button('Pet',()=>{closeP();visitPet(p,()=>fieldLines(p,['Good boy.'],action,finish))});
   }
   el.querySelector('button')?.focus({preventScroll:true});
 }
 draw();
}
function firstMeeting(p,scene){
 const finish=()=>{
   // Called only by the completed paired ground-restore callback (or the
   // existing no-carry collar inspection fallback), not by a lift attempt.
   const wasMet=!!G.story.S.flags.shuMet,ground=p.get()?.state;
   G.palMenu(p.n).actions[0][1]();
   shuRelease.remember({scene:focusScene(),animal:p.n,wasMet,met:G.story.S.flags.shuMet,recruited:p.with,at:ground});
   if(p.n==='Bimo'||G.story.S.flags.shuMet)photographCompanion(p);
 };
 fieldLines(p,scene.lines,scene.action,()=>{
   if(!scene.inspect)return finish();
   if(scene.collarOnly){
     visitPet(p,()=>fieldLines(p,scene.inspect,scene.inspectAction,finish,scene.pet),true);
     return;
   }
   visitPet(p,()=>{
     // The collar text opens only after the lift reaches a supported cradle.
     // Experimental GLB-only companions have no native carry art, so inspect
     // their collar on the ground rather than fake an unsupported lift.
     const C=p.get(),art=C.carryArt?.();
     if(!art){fieldLines(p,scene.inspect,'Finish inspection',finish);return;}
     const c=C.state;
     motion={action:'lift',start:clock,pet:p.n,pairedArt:art,
       pair:beginPairedLift(clock,{x:c.x,z:c.z,y:shuElev(c.x,c.z)}),
       onHeld:()=>fieldLines(p,scene.inspect,'Put her down',finish,false,true)};
     open='handling';talkingTo=p;P.vx=P.vz=0;
   },false,true);
 },scene.pet&&!scene.inspect);
}
function faceContact(target){
 if(!target)return;
 const dx=target.x-P.x,dz=target.z-P.z,d=Math.hypot(dx,dz);
 if(d>.01){P.hx=dx/d;P.hz=dz/d}
}
function lookAtInteraction(q){
 const contact=q.contact?{...q.contact,y:1.4}:observationContact(q,{room:IN,ix:IX,iz:IZ});
 faceContact(contact);P.resting=false;
 // Reading does not raise a hand or pick a duplicate prop out of the air.
 // Keep orientation through the observation instead of animating arbitrary
 // geometry at an aisle focus marker.
 motion={action:'look',start:clock,target:contact};
}
function gesture(target,action,pet){
 const IS=IN>=0?1.4:1;
 const floor=shuElev(target.x,target.z);
 const contact=pet?{x:target.x,z:target.z,y:floor+(pet==='Shu'?.54:1.02)*IS}:
   actualContact(target,{ground:floor,kind:action});
 faceContact(contact);P.resting=false;
 // Actual resource handling uses a height-anchored reachable world contact.
 // Never fabricate a reach specific to an object that is beyond physical reach.
 const consume=action==='eat'||action==='drink';
 if(!consume&&!canReachContact(P,contact,IS)){motion={action:'look',start:clock,target:contact};return;}
 motion={action,start:clock,pet,target:consume?null:contact};
}
// A disposable copy of the existing prop artwork bridges the visual handoff.
// The real prop can be hidden and its inventory/quest transaction committed
// immediately as before; this copy has no collider, focus target or save state.
let pickupVisual=null;
function clearPickupVisual(){
 if(!pickupVisual)return;
 sc.remove(pickupVisual.art);pickupVisual.dispose?.();pickupVisual=null;
}
function pickupSource(q){
 return q.propId&&BQ?BI.pickupSprite(BQ,q.propId):q.p&&q.room>=0?INT.pickupSprite(q.room,q.p.id):null;
}
function pickupContact(source){
 if(!source?.visible)return null;
 if(source.isSprite&&source.material?.map?.image){
  const world=source.getWorldPosition(new T.Vector3()),scale=source.getWorldScale(new T.Vector3());
  const right=new T.Vector3(1,0,0).applyQuaternion(cam.quaternion),up=new T.Vector3(0,1,0).applyQuaternion(cam.quaternion);
  return world.clone().addScaledVector(right,(.5-source.center.x)*scale.x).addScaledVector(up,(.5-source.center.y)*scale.y);
 }
 if(source.isGroup&&source.userData.pickupGrip)return source.localToWorld(new T.Vector3(...source.userData.pickupGrip));
 return null;
}
function beginPickupVisual(art,center,action,{offset={x:0,y:0,z:0},dispose,hidden=false,after}={}){
 const floor=shuElev(center.x,center.z);
 gesture({x:center.x,z:center.z,contactY:center.y-floor},action);
 if(motion?.action!==action){dispose?.();return false;}
 P.vx=P.vz=0;
 sc.add(art);
 pickupVisual={art,dispose,offset,hidden,after,gesture:motion,scene:focusScene(),target:{x:center.x,y:center.y,z:center.z},side:null};
 return true;
}
function pickupGesture(q,action){
 clearPickupVisual();
 const source=pickupSource(q),center=pickupContact(source);
 if(!center){gesture(q,action);return false;}
 if(source.isSprite){
  const sprite=new T.Sprite(source.material.clone());
  sprite.position.copy(source.getWorldPosition(new T.Vector3()));sprite.scale.copy(source.getWorldScale(new T.Vector3()));sprite.center.copy(source.center);
  sprite.renderOrder=source.renderOrder;sprite.frustumCulled=false;
  return beginPickupVisual(sprite,center,action,{dispose:()=>sprite.material.dispose()});
 }
 // Rope is the real compound 3-D source, not a replacement sprite. Clone
 // transforms, but share source geometry/material (never dispose originals).
 const art=source.clone(true);
 source.updateWorldMatrix(true,false);
 source.matrixWorld.decompose(art.position,art.quaternion,art.scale);
 art.traverse(o=>{if(o.isMesh)o.frustumCulled=false});
 const offset=center.clone().sub(art.position);
 return beginPickupVisual(art,center,action,{offset});
}
function startCratePickup(q,items){
 if(!items.length||!BQ||MELEE.phase!=='idle'||P.swingUntil>clock)return false;
 const center=crateRimContact(q,P);
 if(!center||!canReachContact(P,center,1.4))return false;
 clearPickupVisual();
 const room=BQ,scene=focusScene();
 const next=list=>{
  if(!list.length||focusScene()!==scene||BQ!==room)return false;
  const art=BI.crateLootSprite(room,list[0].id);
  if(!art)return next(list.slice(1)); // failed/missing texture must never fake an item
  return beginPickupVisual(art,center,'reach',{hidden:true,dispose:()=>art.material.dispose(),after:()=>next(list.slice(1))});
 };
 return next(items);
}
// Approach only legitimate pickup/search points before committing. The normal
// swept motor, not a teleport, handles these few steps. Cancel on any input.
function pickupPoseTarget(player,center){
 const dx=center.x-player.x,dz=center.z-player.z,c=Math.cos(camAz),s=Math.sin(camAz);
 const dir=drifterFacingCell(Math.atan2(dx*c-dz*s,-(dx*s+dz*c)*.577),P.dr);
 const h=PH*1.4,actor={x:player.x,y:shuElev(player.x,player.z)+h/2,z:player.z};
 const right=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,0),up=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,1);
 return {dir,target:projectContact(center,actor,right,up,h)};
}
function pickupApproach(q){
 const crate=q.t==='pry',action=crate?'reach':'gather',native=crate?null:pickupContact(pickupSource(q));
 if(!crate&&!native)return false;
 const point=player=>crate?crateRimContact(q,player):native;
 const fits=(player,tolerance,nativeOnly=false)=>{
  const center=point(player);
  if(!center||!canReachContact(player,center,1.4))return false;
  const {dir,target}=pickupPoseTarget(player,center);
  return B8.canPickupTarget(action,dir,target,tolerance)||(!nativeOnly&&legacyPickupGrip(action,dir,target,tolerance));
 };
 // Prefer the currently approved character whenever a collision-clear stance
 // can actually reach the native grasp. Never force a legacy pose just because
 // the first candidate in the sorted list happens to fit the old rig.
 if(fits(P,6,true))return false;
 const radii=crate?[1.45,1.6,1.75,1.9,2.1]:[.4,.6,.8,1,1.2];
 const candidates=pickupStanceCandidates(P,crate?q:native,{radii}).filter(p=>
  Math.abs(p.x-IX)<=IRX-.05&&Math.abs(p.z-IZ)<=IRZ-.05&&collisionSegmentClear(P,p,sol,circ,.4));
 let stand=candidates.find(p=>fits(p,4,true));
 if(!stand){if(fits(P,6))return false;stand=candidates.find(p=>fits(p,4));}
 // A physically reachable but visually incompatible stance keeps the old
 // transaction without manufacturing a grip or forcing an impossible walk.
 if(!stand)return false;
 approach={pickupTarget:q,stand,scene:focusScene(),until:clock+3};
 P.resting=false;
 return true;
}
function pickupApproachStep(){
 const {pickupTarget:q,stand,scene,until}=approach;
 if(focusScene()!==scene||!IOB.includes(q)||clock>until){approach=null;toast('Walk closer to '+q.n.toLowerCase()+'.');return null;}
 const dx=stand.x-P.x,dz=stand.z-P.z,d=Math.hypot(dx,dz);
 if(d<.07){
  approach=null;P.vx=P.vz=0;near=q;act(true);return null;
 }
 return [dx/d,dz/d,Math.min(2.8,d*6)];
}
function updatePickupVisual({pose,b8Meta,contactRig,actor,right,up,poseHeight,an}){
 const v=pickupVisual;if(!v)return;
 const drawable=an==='idle'&&!CINE&&!busy&&!(open||G.open)&&!isFainted()&&ps.visible;
 const sameScene=focusScene()===v.scene,age=clock-v.gesture.start;
 const exactB8=!!b8Meta&&b8Meta.kind===motion?.action;
 if(motion===v.gesture){
  const renderer=exactB8?'b8':'legacy';
  if(v.renderer&&renderer!==v.renderer){clearPickupVisual();return;}
  v.renderer=renderer;
 }
 const hands=exactB8?B8.pickupHands(b8Meta):pose&&!b8Meta&&contactRig?{left:contactRig.leftHand,right:contactRig.rightHand}:null;
 const sampled=samplePickup(v,{sameGesture:motion===v.gesture,sameScene,visible:drawable,
  age,action:v.gesture.action,target:projectContact(v.target,actor,right,up,poseHeight),
  hands,near:exactB8?null:contactRig?contactRig.near===0?'left':'right':null});
 if(sampled.phase==='clear'){
  const complete=drawable&&sameScene&&(!motion||motion===v.gesture)&&age>=(v.gesture.action==='gather'?10/12:8/12);
  clearPickupVisual();if(complete)v.after?.();return;
 }
 if(sampled.phase!=='held')return;
 v.side=sampled.side;
 if(v.art.isSprite){v.art.center.set(.5,.5);v.art.material.depthTest=true;v.art.material.depthWrite=true;v.art.renderOrder=3;}
 // Convert the selected socket to the actual displayed atlas/legacy plane.
 const hand=sampled.hand,unit=poseHeight/98;
 const y=b8Meta?(b8Meta.height/2-b8Meta.anchorY)*poseHeight/96+(98-hand.y)*unit:(49-hand.y)*unit;
 const world=ps.position.clone().add(new T.Vector3(hand.x*unit,y,.01).applyQuaternion(ps.quaternion));
 const p=heldPropPosition(world,v.offset);
 v.art.position.set(p.x,p.y,p.z);v.art.visible=true;
}
function visitPet(p,done,inspectOnly=false,pickup=false){
 approach={p,done,inspectOnly,pickup,until:clock+3.5};
 P.resting=false;
}
function petStep(){
 if(approach.pickupTarget)return pickupApproachStep();
 const {p,until,done,inspectOnly,pickup}=approach;
 const c=p.get().state,scale=IN>=0?1.4:1;
 if(!palHere(p)||clock>until){
   approach=null;toast('Walk closer to '+palLabel(p)+'.');return null;
 }
 const result=approachContact(P,c,scale*(p.n==='Shu'?.62:.86));
 if(result.blocked){approach=null;toast('Walk closer to '+palLabel(p)+'.');return null;}
 if(result.vector)return result.vector;
 approach=null;P.vx=P.vz=0;faceContact(c);
 if(inspectOnly){lookAtInteraction(c);done();}
 else if(p.get().pet(P)){
  if(!pickup)gesture(c,'pet',p.n);
  done();
 }
 return null;
}
function showCare(p,step){
 const [label,commit]=step.actions[0];
 fieldLines(p,[step.text],label,()=>visitPet(p,()=>{
   const next=commit();
   if(next)showCare(p,next);
 }));
}
function greetingKey(p){return p?.n==='Bimo'?'bimogreet':'shugreet'}
function greetingSafe(p,{menu=false,active=false}={}){
 if(!p||!palHere(p)||!p.with||st!==1||!G||CINE||busy||isFainted()||P.resting||G.sneak||G.pursuit()||G.open||(!menu&&open)||!active&&motion||approach||IS_GREETING_LOCKED())return false;
 const c=p.get().state,dist=Math.hypot(c.x-P.x,c.z-P.z);
 // Keep this paired visual to open station terrain until wider regional
 // clearance has been playtested. Approach uses the existing collision motor.
 const safeGround=MAP===0&&IN<0&&!developerCombat()&&!secretCombatScene();
 return canOfferGreeting({animal:p.n,near:dist<4.5,calm:!p.warning,safeGround,
  busy:false,pursuit:!!G.pursuit(),combat:normalCityCombat(),cooldown:active?0:Math.max(0,(p.greetAfter||0)-clock)});
}
function IS_GREETING_LOCKED(){
 return isPlayerStaggered(P,clock)||MELEE.phase!=='idle'||P.rollUntil>clock||P.swingUntil>clock||PSPR.outfit?.id&&PSPR.outfit.id!=='default'||MAP===3&&CLIFF.climb;
}
function greetingDir(c){
 const dx=c.x-P.x,dz=c.z-P.z,a=camAz,cs=Math.cos(a),sn=Math.sin(a);
 return drifterFacingCell(Math.atan2(dx*cs-dz*sn,-(dx*sn+dz*cs)*.577),P.dr,{committed:true});
}
async function startGreeting(p){
 if(!greetingSafe(p))return toast('Not a good time.');
 const c=p.get().state,key=greetingKey(p),dir=greetingDir(c),where=focusScene();
 if(!await B8.preloadGreeting(key,dir)){toast('Greeting animation still loading. Try again.');return;}
 if(where!==focusScene()||!greetingSafe(p)||Math.hypot(P.vx,P.vz)>.35)return;
 visitPet(p,()=>{
  if(!greetingSafe(p))return;
  const c=p.get().state,actual=greetingDir(c);
  // Don't hide the animal if the camera has turned to another unpaid page.
  if(actual!==dir){toast('Try again from here.');return;}
  const texture=B8.greetingFrame(key,actual,0);
  if(!texture)return;
  faceContact(c);P.dr=actual;P.vx=P.vz=0;P.resting=false;
  motion={action:'greeting',pet:p.n,start:clock,greetingKey:key,greetingDir:actual,scene:focusScene()};
  p.greetAfter=clock+24;
 },false,true);
}
function palMenu(p){
 if(st!=1||busy)return;const c=p.get().state;if(Math.hypot(c.x-P.x,c.z-P.z)>4.5){toast('Walk closer to '+palLabel(p)+'.');return}
 if(p.n==='Bimo' && G.story.S.bimoExp){
   const exp=G.story.S.bimoExp;
   if(exp.rem>14)fieldLines(p,['Bimo?'],'Call him back',()=>G.scout());
   else toast('Bimo’s on his way back.');
   return;
 }
 const scene=meetingLines(p.n,G.story.S.flags);
 if(scene)return firstMeeting(p,scene);
 photographCompanion(p);
 const m=G.palMenu(p.n);
 if(m.care)return showCare(p,m);
 const routes=m.actions.filter(([label])=>label.startsWith('Scout '));
 function commands(away){
   closeP();open='commands';
   const el=document.createElement('div');
   el.id='field-lines';document.body.append(el);
   const title=document.createElement('small');title.textContent=away?'BIMO  /  SCOUT AREA':palLabel(p).toUpperCase();
   el.append(title);
   const detail=document.createElement('div');el.append(detail);
   detail.textContent=away?'Check the trail and come straight back.':m.text;
   const add=(label,run)=>{
     const b=document.createElement('button');b.type='button';b.textContent=label;
     b.onclick=()=>{closeP();run()};el.append(b);
   };
   if(away){
     for(const [label,run] of routes)add(label.slice(6),run);
     add('Back',()=>commands(false));
   }else{
     if(!m.noPet)add('Pet',()=>visitPet(p,()=>toast(p.pet)));
     if(greetingSafe(p,{menu:true}))add(p.n==='Bimo'?'Greet Bimo':'Let Shu hop up',()=>void startGreeting(p));
     for(const [label,run] of m.actions)if(!label.startsWith('Scout '))add(label,label.startsWith('Feed ')?()=>visitPet(p,run,true):run);
     if(routes.length)add('Scout area ▸',()=>commands(true));
     add('Leave',()=>{});
   }
 }
 commands(false);
}
function palClick(x,y){if(st!=1||busy||open||G.open)return false;const p=palAt(x,y);if(p)palMenu(p);return !!p}
addEventListener('pointerdown',e=>{if(e.pointerType!='touch'&&e.button==0&&e.target==ren.domElement)palClick(e.clientX,e.clientY)});
addEventListener('pointermove',e=>{if(e.pointerType!='touch')ren.domElement.style.cursor=st==1&&!open&&!busy&&palAt(e.clientX,e.clientY)?'pointer':''});
const hasCrowbar=()=>!!(G&&G.story.S.bag.some(i=>i.id==='crowbar'));
const meleeWeapon=()=>G?activeMeleeWeapon(G.story.S):null;
const hasMeleeWeapon=()=>!!meleeWeapon();
const secretCombatScene=()=>MAP===SECRET_MAP&&IN<0;
// Cache profiles per base configuration and currently equipped tool. Equipment
// menus clear combat actions; never change a committed swing midway.
let meleeProfileBase=null,meleeProfileWeapon=null,meleeProfile=null;
function syncMeleeProfile(){
 const b=meleeConfigForScene(MAP,IN>=0),id=meleeWeapon();
 if(b!==meleeProfileBase||id!==meleeProfileWeapon||!meleeProfile){meleeProfileBase=b;meleeProfileWeapon=id;meleeProfile=weaponMeleeConfig(b,id);}
 if(MELEE.phase==='idle')setMeleeConfig(MELEE,meleeProfile);
 return meleeConfig(MELEE);
}
const ENEMIES=createEnemies({T,sc,say:t=>toast(t),sfx,hitSfx:SND.hitSfx});
const CONTACTS=createStrayedContacts({document,onRecord:o=>G?.recordContact(o),isResolved:id=>G?.contactResolved(id)??false,onResolve:id=>G?.finishContact(id),getBindings:()=>G?.story?.S?.settings?.keys||{}});
const CONTACT_WITNESS=createContactWitness({onRecord:o=>G?.recordContact(o),onFinish:id=>G?.finishContact(id)});
const _contactScreen=new T.Vector3();
const proficiency=createProgression(()=>G.story.S,text=>{
 if(rainGlance>=0||open||busy||G.open||CINE||fieldMessageBusy())return false;
 toast(text);return true;
});
const MELEE=createMeleeState(),LAMP=createLampState();
let breathCueAt=-1e9,breathLatched=false;
function breathCue(){if(clock-breathCueAt<6||open||G?.open||busy)return;breathCueAt=clock;toast('Drifter: Need to catch my breath.');}

function takeTool(q){
 const key='tool:'+q.id;
 if(G.story.S.taken.includes(key))return;
 const ok=G.story.addItem(q.id);
 if(!ok){toast('The bag is full. Leave something behind first.');return}
 const animated=pickupGesture(q,'gather');
 G.story.S.taken.push(key);
 const def=G.story.itemDef({id:q.id});
 G.ui.pickup(q.id,def,1);sfx('impact',.5);
 if(q.propId&&BQ)BI.hideProp(BQ,q.propId);
 const idx=IOB.indexOf(q);if(idx>=0)IOB.splice(idx,1);near=null;
 toast('Picked up '+q.n+'. Tap Space (quick repel) or hold Space (heavy stagger); E to pry nailed crates.');
 G.mark();
 if(q.id==='crowbar'&&G.story.S.flags.chapterOne)G.crowbarLine(animated);
}
function pryCrate(q){
 const fk='pry:'+q.pryId,opened=!!G.story.S.flags[fk];
 if(!opened){if(!hasCrowbar()){toast('Nailed shut tight. Need a crowbar or prybar — check the utility shed.');return}G.story.flag(fk);G.mark();sfx('pry',.85);if(BQ)BI.swapProp(BQ,q.pryId,'crate_wood_open');}
 else sfx('rustle',.32);
 const pending=(q.loot||[]).filter(it=>!G.story.S.taken.includes('pry:'+q.pryId+':'+it.id));
 const {got,left}=G.collectCrate(q);
 const taken=pending.filter(it=>G.story.S.taken.includes('pry:'+q.pryId+':'+it.id));
 if(taken.length)startCratePickup(q,taken);
 if(!left){const idx=IOB.indexOf(q);if(idx>=0)IOB.splice(idx,1);near=null;}
 toast(got.length?('Took '+got.join(', ')+'.'+(left?' Some supplies are still inside.':'')):left?'The contents are still here. Make room in the bag.':'Nothing left inside.');
}
// Optional encounter uses the same committed melee pacing as open city combat, without enrolling its actor in the city enemy registry.
function developerCombat(){return !!(G?.inDeveloperSandbox()&&IN<0&&ENEMIES.developerCount>0);}
function normalCityCombat(){return isTide(MAP)&&IN<0|| developerCombat()||MAP===SECRET_MAP&&IN<0||isOpenCityCombat({map:MAP,indoors:IN>=0,cityAllowed:!!G?.enemiesAllowed(),pursuit:!!G?.pursuit()});}
function clearCombatActions(){strikeRefraction.clear();P.rollUntil=P.swingUntil=-99;Object.assign(MELEE,{phase:'idle',phaseT:0,chargeT:0,rollBufferT:0,hitFired:false});MELEE.hitSet.clear();clearRollStrike(MELEE);}
function startReleasedSwing(rel){
 if(!rel||isFainted())return;
 P.swingWindup=rel.spec.windup;P.swingStart=clock;
 P.swingUntil=clock+rel.spec.windup+rel.spec.active+rel.spec.recovery;
 P.swingDx=P.hx||0;P.swingDz=P.hz??1;P.resting=false;
 const c=Math.cos(camAz),s=Math.sin(camAz),sx=P.swingDx*c-P.swingDz*s,sy=-(P.swingDx*s+P.swingDz*c);
 P.dr=drifterFacingCell(Math.atan2(sx,sy*(secretCombatScene()?Math.sin(secretShot?.elevation??SECRET_CAMERA_ELEV):view>0?1:.577)),P.dr,{committed:true});
 const cb=MELEE.weaponId==='crowbar'&&hasCrowbar(),armed=!!MELEE.weaponId;
 if(!normalCityCombat())SND.swingSfx(armed);
 if(cb&&IN>=0){
  const pq=IOB.find(q=>q.t=='pry'&&!G.story.S.flags['pry:'+q.pryId]&&Math.hypot(q.x-P.x,q.z-P.z)<2.7);
  if(pq)pryCrate(pq);
 }
}
function doSwing(){
 if(MAP===REEF_ID)return;
 if(st!=1||open||G?.open||busy||isPlayerStaggered(P,clock)||isFainted())return;
 if(clock<P.rollUntil){queueRollStrike(MELEE,{boss:secretCombatScene()&&SECRET_RUNTIME?.state?.stage==='combat',clock,rollUntil:P.rollUntil});return;}
 const cb=hasMeleeWeapon(),cfg=syncMeleeProfile();
 if(MELEE.phase==='idle'&&MELEE.stamina<cfg.quick.staminaCost){breathCue();return;}
 if(beginCharge(MELEE,cb,meleeWeapon())&&!cb){startReleasedSwing(releaseCharge(MELEE));}
}
function endSwingHold(){
 if(MELEE.phase==='charge'){if(open||G?.open||busy||isFainted()){MELEE.phase='idle';MELEE.chargeT=0;return;}startReleasedSwing(releaseCharge(MELEE));}
}
function toggleLamp(){
 if(st!=1||open||G?.open||busy)return;
 cycleLampMode(LAMP);
 sfx('click',.35);
 toast(LAMP.oil<=.001?'Lamp oil empty — refill indoors at Station 01.':'Field lamp: '+lampSpec(LAMP).label+' ('+Math.round(LAMP.oil*100)+'% oil)');
}
function act(approached=false){if(st!=1||busy||G.open||approach||isFainted()||open==='handling')return;if(open==='lines')return $('field-lines')?.querySelector('button')?.click();
 crouchDodge.cancel();if(open){closeP();return}if(!near)return;
 if(MAP===SECRET_MAP&&near.t==='x'&&!SECRET_RUNTIME?.objects?.includes(near)&&!SECRET_AREA?.objects?.includes(near)&&!(near===secretRewardObject&&SECRET_REWARD?.visible))return;
 if(near.pal)return palMenu(near.pal);
 if(near.undergroundReveal&&!G.story.S.flags.cityMushroomSeen){G.story.flag('cityMushroomSeen');G.mark();ambientBeat('mushroomReveal');}
 const blocked=G.block(near);if(blocked){toast(blocked);return}if(approached!==true&&IN===9&&BQ&&(near.cliffRopeCoil||near.t==='tool'&&near.propId||near.t==='pry'&&(hasCrowbar()||G.story.S.flags['pry:'+near.pryId]))&&pickupApproach(near))return;if(verifyRidgeRoad(G.story,near,{map:MAP,room:IN,dev:G.inDeveloperSandbox()}))G.mark();if(near.barrierSide||IN>=0&&(near.shift||near.t==='n'||near.kind==='obs'||near.kind==='relay'||near.kind==='map'))lookAtInteraction(near);if(near.resource&&near.t==='n'&&near.note){record(near.n+'|'+near.note,near.n,near.note);G.examined({b:near.b,n:near.src||near.n,note:near.note,x:near.x,z:near.z})}const inspected=near;if(G.inspect(inspected)){if(inspected.cliffAnchor)CLIFF?.setRope(G.cliffRopeState());return}if(near.kind){G.interact(near);return}if(near.note&&(!near.t||near.t=='n'||near.t=='b'))G.examined({b:near.b,n:near.src||near.n,note:near.note,x:near.x,z:near.z});if(near.t=='r'){bc();return}
 if(near.t=='tool'){takeTool(near);return}if(near.t=='pry'){pryCrate(near);return}
 if(near.t=='x'){near.fn();return}if(near.t=='b'){record(near.b,near.src,near.note);BDOOR[near.b]=near.returnAt||{x:near.x+.8,z:near.z+.8};goB(near.b,near);return}if(near.t=='f'){const actualRidge=MAP===0&&IN<0&&near.to===3;if(actualRidge&&ridgeRoadBlocked(G.story.S,MAP,near.to,G.inDeveloperSandbox())){toast('I should inspect the blocked east road first. This is a survey, after all.');return;}travel(near.to,actualRidge);return}if(near.t=='d'){go(0,true);return}if(near.t=='g'){go(near.to);return}if(near.t=='n'){record(near.n+'|'+near.note,near.n,near.note);if(!G.ui.screen)G.showObservation(near.n,near.note,{presentation:near.presentation||(['Open book','Logbook shelf','Weathered chart','Control desk','Briefing table'].includes(near.n)?'document':undefined)});return}if(near.t=='c'){const q=near;G.previewSupply(q,()=>eat(q));return}record(near,near.n,near.note);if(!G.ui.screen)G.showObservation(near.n,near.note,{presentation:near.presentation||(['Open book','Logbook shelf','Weathered chart','Control desk','Briefing table'].includes(near.n)?'document':undefined)})}
// A stable scene capability, not transient stamina/cooldown/readiness.
const sceneAllowsRoll=()=>MAP!==REEF_ID&&(developerCombat()||canRollInScene({map:MAP,indoors:IN>=0,cityAllowed:!!G?.enemiesAllowed(),pursuit:!!G?.pursuit(),rope:!!(MAP===3&&CLIFF?.climb)}));
function tryRoll(){
 if(shores[MAP]?.hunt?.held)return false;
 if(isFainted()||isPlayerStaggered(P,clock))return false;
 if(st!=1||open||G?.open||busy||!sceneAllowsRoll())return false;
 const cfg=syncMeleeProfile();
 if(!PSPR.has('rolling')||clock<P.rollUntil+cfg.rollCooldown)return false;
 if(MELEE.stamina<cfg.rollCost){breathCue();return false;}
 if(!beginDefensiveRoll(MELEE))return false;
 crouchDodge.cancel();clearRollStrike(MELEE);
 const held={right:keyDown('right'),left:keyDown('left'),up:keyDown('up'),down:keyDown('down')};
 const rawX=(held.right?1:0)+(held.down?1:0)-(held.up?1:0)-(held.left?1:0),rawZ=(held.down?1:0)+(held.left?1:0)-(held.up?1:0)-(held.right?1:0);
 const inputX=rawX-rawZ,inputY=-(rawX+rawZ),cos=Math.cos(camAz),sin=Math.sin(camAz);
 const intent=secretCombatScene()?secretScreenMove(held):camAz!==AZ0?{x:Math.sign(inputX)*cos-Math.sign(inputY)*sin,z:-Math.sign(inputX)*sin-Math.sign(inputY)*cos}:{x:rawX,z:rawZ};
 const aimed=Math.hypot(intent.x,intent.z)>.1,moving=Math.hypot(P.vx,P.vz)>.8;
 const dx=aimed?intent.x:moving?P.vx:(P.hx||0),dz=aimed?intent.z:moving?P.vz:(P.hz??1);
 const l=Math.hypot(dx,dz)||1;
 P.rollDx=dx/l;P.rollDz=dz/l;P.hx=P.rollDx;P.hz=P.rollDz;
 const c=Math.cos(camAz),s=Math.sin(camAz);
 P.dr=(Math.round(Math.atan2(P.hx*c-P.hz*s,-(P.hx*s+P.hz*c)*(secretCombatScene()?Math.sin(secretShot?.elevation??SECRET_CAMERA_ELEV):view>0?1:.577))/(Math.PI/4))+8)%8;
 P.rollX=P.x;P.rollZ=P.z;P.rollStart=clock;P.rollUntil=clock+cfg.rollDuration;P.resting=false;P.swingUntil=-99;
 sfx('clothing',.35);return true;
}
const crouchWorldReady=()=>MAP!==REEF_ID&&st===1&&!busy&&!open&&!!G&&!G.open&&!CINE&&!isFainted()&&!isPlayerStaggered(P,clock)&&caveShot<0&&!(MAP===3&&CLIFF?.climb)&&!document.hidden;
const crouchReady=token=>crouchWorldReady()&&!(P.rollUntil>clock)&&(!token?.startsWith('key:')||codeMatches(token.slice(4),keyBind('sneak')||'KeyC'));
const crouchDodge=createCrouchDodge({ready:crouchReady,onCrouch:value=>{G?.setCrouch(value);if(value)P.resting=false;},onRoll:tryRoll});
let dodgeButton=null;
addEventListener('keydown',e=>{
 if(e.target?.closest?.('#playtest-debugger,input,textarea,select,[contenteditable=true]'))return;
 // Native controls (including the desktop world prompt) own Enter/Space.
 // Do not start an attack or suppress activation on a focused button.
 if((e.code==='Enter'||e.code==='Space')&&e.target?.closest?.('button'))return;
 if(open==='lines'||open==='commands'||open==='handling'){
  if(e.code==='Escape'){e.preventDefault();closeP();return;}
  if(open==='handling'){e.preventDefault();return;}
  const controls=[...($('field-lines')?.querySelectorAll('button:not([disabled])')||[])];
  if(e.code==='Tab'&&controls.length){e.preventDefault();const i=controls.indexOf(document.activeElement);controls[(i+controls.length+(e.shiftKey?-1:1))%controls.length].focus({preventScroll:true});return;}
  if(!e.repeat&&codeMatches(e.code,keyBind('act')||'KeyE')){e.preventDefault();(controls.includes(document.activeElement)?document.activeElement:controls[0])?.click();return;}
  // Let Enter/Space activate the focused DOM button normally. No world keys
  // or movement can leak through the dialog.
  return;
 }
 if(codeMatches(e.code,keyBind('sneak')||'KeyC')){
  if(st===1){e.preventDefault();if(!e.repeat){if(MAP===REEF_ID)toggleReefDepth();else crouchDodge.press('key:'+e.code);}}
  return;
 }
 K[e.code]=1;
 if(!e.repeat&&codeMatches(e.code,keyBind('act')||'KeyE')){
  if(st===1&&!open&&!G?.open&&promptUI.visible){e.preventDefault();promptUI.activate();}
  else act();
 }
 if(!e.repeat&&codeMatches(e.code,keyBind('focus')||'KeyX')){if(cycleWorldFocus())e.preventDefault();}
 if(codeMatches(e.code,keyBind('note')||'KeyT')&&st==1&&!e.repeat&&G)G.noteKey();
 if(codeMatches(e.code,keyBind('mute')||'KeyM')&&G)G.toggleMute();
 if(codeMatches(e.code,keyBind('swing')||'Space')){e.preventDefault();if(!e.repeat)doSwing()}
 if(codeMatches(e.code,keyBind('roll')||'KeyV')&&!e.repeat)tryRoll();
 if(e.code=='KeyL'&&!e.repeat)toggleLamp();
 if(codeMatches(e.code,keyBind('rest')||'KeyR')&&!e.repeat)toggleRest();
 if(codeMatches(e.code,keyBind('compass')||'KeyN')&&st==1&&!e.repeat&&G.unlocked().compass)NAV.toggle();
 if(codeMatches(e.code,keyBind('help')||'KeyH')&&!e.repeat)help();
 if(codeMatches(e.code,keyBind('log')||'Tab')){e.preventDefault();if(st==1)open=='l'?closeP():lg(0)}
 if(e.code=='Escape')closeP()});
addEventListener('keyup',e=>{K[e.code]=0;crouchDodge.release('key:'+e.code);if(codeMatches(e.code,keyBind('swing')||'Space'))endSwingHold()});
addEventListener('blur',()=>{crouchDodge.cancel();dodgeButton?.cancel();for(const k in K)K[k]=0;if(MELEE.phase==='charge'){MELEE.phase='idle';MELEE.chargeT=0;MELEE.rollBufferT=0;}clearRollStrike(MELEE);});
function start(){if(st)return;void B8.preload(['idle','walk','run','recv']).then(()=>B8.preload(['roll','crouch','enter','sneak','gather','reach']));playtest.report('info','title-start','Title dismissed; story initialization queued.');st=1;last=performance.now();endTitle();bindGameSky(TOD);setTimeout(()=>G.begin(),0);$('ov').classList.add('hide');audioStart();SND.prepare();aud.env?.setActive(true);const t=$('ttl');t.innerHTML='WNCORE STATION 01<small>network · continuity</small>';t.style.opacity=1;setTimeout(()=>t.style.opacity=0,4200)}
function toggleRest(){if(MAP===REEF_ID||st!==1||busy||open||G?.open||isFainted()||isPlayerStaggered(P,clock))return;P.resting=!P.resting;P.vx=P.vz=0;}
function reefDepthReady(){return MAP===REEF_ID&&st===1&&!busy&&!open&&G&&!G.open&&!CINE&&!isFainted()&&!document.hidden;}
function toggleReefDepth(){if(!reefDepthReady())return;crouchDodge.cancel();P.resting=false;zone(MAP)?.plunge();}
const reefControl=document.createElement('button');reefControl.type='button';reefControl.id='reef-depth-control';reefControl.hidden=true;
reefControl.style.cssText='position:fixed;right:calc(12px + env(safe-area-inset-right,0px));bottom:calc('+ (TOUCH?174:82) +'px + env(safe-area-inset-bottom,0px));z-index:28;min-height:44px;padding:8px 12px;border:1px solid #668d8b99;border-radius:3px;background:#0c222599;color:#d8e5df;font:700 12px monospace;letter-spacing:.03em;touch-action:manipulation;white-space:nowrap';
reefControl.addEventListener('click',toggleReefDepth);document.body.appendChild(reefControl);
function updateReefControl(){const ready=reefDepthReady(),a=ready?zone(MAP):null;reefControl.hidden=!a;if(a){const label=(a.deep?'RISE':'DIVE')+' · '+a.depth.toFixed(1)+'m · O₂ '+Math.round(a.oxygen*100)+'%';if(reefControl.textContent!==label)reefControl.textContent=label;}}
const touchInput=installTouch({surface:ren.domElement,playing:()=>st===1&&!busy&&!open&&!!G&&!G.open&&!CINE&&!isFainted()&&caveShot<0,act,palClick,rest:toggleRest,roll:tryRoll,swing:doSwing,releaseSwing:endSwingHold,cancelSwing:()=>{if(MELEE.phase==='charge'){MELEE.phase='idle';MELEE.chargeT=0;MELEE.rollBufferT=0;}}});

if(TOUCH){
 const button=document.createElement('button');
 button.type='button';button.id='touch-dodge';button.className='touch-dodge';button.hidden=true;
 button.innerHTML=DODGE_SVG+CROUCH_SVG+'<span class="crouch-hold-label" aria-hidden="true">HOLD</span>';
 document.body.appendChild(button);
 // Defer first sync until the world has initialized; the button wakes only
 // in normal movement and never covers a menu or loading screen.
 dodgeButton=installDodgeButton({button,controller:crouchDodge,ready:()=>!!G&&crouchWorldReady()&&!document.body.classList.contains('dock-open'),rollAvailable:sceneAllowsRoll});
}
addEventListener('pagehide',()=>{crouchDodge.cancel();dodgeButton?.cancel();});

// ---------- 7a. TITLE SCENE (src/station/title.js): lives only until play begins ----------
let TITLE=null;
let TSND=null,unlock=null;
const UNLOCK=['pointerdown','keydown','touchend'];
// Title's unlock listener is intentionally removed at start. The boss media
// may start much later or resume after a mobile tab suspension, so a trusted
// gameplay gesture may retry only its existing AudioContext/stream.
function retryEncounterMusic(e){
 if(st!==1||MAP!==SECRET_MAP||!e.isTrusted||e.repeat||muted||VOL_BUS.music<=0||!AC)return;
 if(AC.state==='suspended')AC.resume().then(()=>aud.secretMusic?.retry()).catch(()=>{});
 else aud.secretMusic?.retry();
}
for(const ev of UNLOCK)addEventListener(ev,retryEncounterMusic,true);
addEventListener('pagehide',()=>aud.secretMusic?.stop());
function endTitle(){document.body.classList.remove('titling');TSND?.stop();TSND=null;if(unlock){for(const ev of UNLOCK)removeEventListener(ev,unlock,true);unlock=null}if(TITLE){TITLE.dispose();TITLE=null;ren.renderLists.dispose()}}
async function openTitle(){
 // sound starts at once where the browser allows it; otherwise the first click, key or touch anywhere wakes it
 audioStart();if(AC){unlock=e=>{if(AC.state=='suspended')AC.resume().catch(()=>{});if(e?.isTrusted){SND.prepare();aud.secretMusic?.retry();}};for(const ev of UNLOCK)addEventListener(ev,unlock,true);unlock()}
 try{const [mod,snd]=await Promise.all([import('./title.js'),import('./title_audio.js')]);
  if(AC&&!st){TSND=snd.createTitleAudio(AC,aud.amb||aud.mg);aud.env?.setActive(false)}
  const t=await mod.buildTitle({T,IM,META});if(st){t.dispose();return}TITLE=t;document.body.classList.add('titling')
 }catch(e){console.warn('title scene',e)}
 try{const m=await import('./title_menu.js');if(st)return;$('menu').hidden=false;window.__W.menu=m.createTitleMenu({game:G,start,touch:TOUCH});m.revealTitle()}
 catch(e){console.warn('menu',e);$('ovs').textContent='Click to begin';$('ov').addEventListener('click',start)}}
function titleFrame(dt,t){WX.update(0,t,{cx:0,cz:0,hw:10,hh:10,ppu:20,out:false,lamps:[]});TOD.update(0,WX);TITLE.update(t,WX,innerWidth/innerHeight,TOD);TSND?.update(WX.windNow);
 pu.time.value=t;pu.wrong.value=0;pu.dark.value=0;pu.uAir.value.x=0;pu.uNativeLighting.value=0;pu.uNaturalDay.value=0;pu.ck.value=0;pu.uFocusTier.value=0;pu.uDay.value=TOD.daylight;pu.uTwil.value=TOD.twilight;const kt=pu.kt.value;pu.kt.value=0;
 ren.setRenderTarget(rt);ren.render(TITLE.scene,TITLE.camera);ren.setRenderTarget(null);ren.render(pS,pC);pu.kt.value=kt}
// ---------- 7b. INTERIOR: cutaway rooms inside the relay tower ----------
const IX=300,IZ=300,RW=22;
const ROOMS=[{n:'Control room'},{n:'Equipment room'},{n:'Briefing office'}];
const IO=LAYOUT.ROOMS.map(r=>r.io); // interaction points live in interior_layout.js next to the props they belong to
let IN=-1,busy=false,IOB=[],ICX=3.7,ICZ=3.7,IRX=6.9,IRZ=6.9,BQ=null;
const EX={x:bs.x+4.15,z:bs.z-1.07};
const fd=document.createElement('div');fd.style.cssText='position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .35s;z-index:5';document.body.appendChild(fd);
const yard={buildings:BLD,sprites:SPR,ground,ren,player:P,ix:IX,iz:IZ,
 windowSite(id){
  if(isCityInterior(id)&&CITY){
   const door=CITY_INTERIOR_DOORS[id],score=b=>Math.abs(b.x-door.x)+Math.abs(b.z+b.rz-door.z);
   const b=sol.filter(b=>!b.interior&&b.rx>2&&b.rz>2&&b.z<door.z&&Math.abs(b.x-door.x)<b.rx+1.5).sort((a,b)=>score(a)-score(b))[0];
   if(b&&score(b)<15)return {building:{...b,rx:b.rx/.94,rz:b.rz/.94},groups:[CITY.reflectionGround,CITY.architecture],sprites:SPR,eyeBase:0,rotation:0};
  }else if(isBaseInterior(id)&&EXBASE){
   const pose={army_command:[-9,-14,0],army_mess:[11,-2,3],army_stores:[-15,3,1]}[id];
   const obj=EXBASE.reflectionActors.find(o=>Math.hypot(o.position.x-pose[0],o.position.z-pose[1])<.25);
   if(obj){obj.updateWorldMatrix(true,false);const box=new T.Box3().setFromObject(obj),c=box.getCenter(new T.Vector3()),d=box.getSize(new T.Vector3());return {building:{x:c.x,z:c.z,rx:d.x/2,rz:d.z/2},groups:[EXBASE.reflectionGround,...EXBASE.reflectionActors],sprites:EXBASE.reflectionSprites,eyeBase:0,rotation:pose[2]*Math.PI/2};}
  }
  return null;
 }};
const INT=createInterior(T,sc,IX,IZ,sol,yard);
const BI=createBuildingInterior(T,sc,IX,IZ,sol,yard,IM); // src/station/interiors_hub.js // sprite-kit rooms (src/station/interior.js + interior_layout.js)
const iL=PL(IX,4,IZ,0x7fa8ff,0,22);
const IMOOD=createInteriorMood({IX,IZ}),_imoodRefs={hemi,dl,iL,pmat,pu};
// Smooth drifter lighting: outdoors uses neutral fill; indoors attenuates smoothly by nearby lamps so the drifter never blows out
let receiverLightAt=-Infinity;
function publishReceiverLight(sum,rgb,shade){
 if(!G?.ui||G.ui.screen!=='receiver'&&motion?.action!=='receiver'||clock-receiverLightAt<.10)return;
 receiverLightAt=clock;
 document.dispatchEvent(new CustomEvent('cygnus:receiver-light',{detail:{
  visibleLamp:Math.max(0,Math.min(1,1-Math.exp(-Math.max(0,sum)*.5))),
  lampColor:rgb,shade:Math.max(.28,Math.min(1,shade??1)),daylight:TOD?.daylight??0,twilight:TOD?.twilight??0,blackRain:WX?.black??0
 }}));
}
function updateDrifterLight(){
 const d=TOD?TOD.daylight:0,tw=TOD?TOD.twilight:0;
 if(IN<0){
  let nearL=0,lr=0,lg=0,lb=0;
  const here=zone(MAP),local=here?.environmentLights||[],chest=(here?.elev?.(P.x,P.z)??0)+1.2;
  for(const l of (local.length?LT.concat(local):LT)){
   if(!l.pl||l.dyn||!l.pl.intensity)continue;
   if(!lightVisible(l,P.x,P.z,chest))continue;
   const dist=Math.hypot(P.x-l.x,chest-(l.y||2.6),P.z-l.z),R=Math.max(5,l.occlusion?practicalRadius(l):l.R||14);
   if(dist<R){const k=1-dist/R,v=l.pl.intensity*k*k;nearL+=v;lr+=(l.pl.color?.r??1)*v;lg+=(l.pl.color?.g??.65)*v;lb+=(l.pl.color?.b??.35)*v}
  }
  const tone=Math.max(.68,Math.min(1,1/(1+.24*nearL)));
  const beam=lampSpec(LAMP);pL.distance=beam.radius;pL.intensity=beam.radius && !(MAP===2 && disrupted(ENEMIES.blackout,P)) ?(.85-.45*d)*tone*(LAMP.mode==='high'?1.45:1):0;
  const localShade=Math.min(LGT?.shade??1,1-.46*coverAt(MAP,P.x,P.z,chest));
  const cast=lightAtActor(d,localShade,WX?.rain??0,tw,nearL,nearL?[lr/nearL,lg/nearL,lb/nearL]:[1,.65,.35]);
  outdoorActorState=actorLightState(TOD,WX,{worldLight:ENV.worldLight,blocked:setCfg.qShadows&&ENV.quality.tier>0?0:coverAt(MAP,P.x,P.z,chest),specialSky:ENV.events.length>0,lamp:nearL,lampRGB:nearL?[lr/nearL,lg/nearL,lb/nearL]:[1,.65,.35]});
  pmat.color.setRGB(...cast.map(v=>tone*v));
  pmat.emissiveMap=pmat.map;
  pmat.emissive.setHex(MAP==1?0x1f241b:d>.6?0x2b2924:0x221d18);
  pmat.emissiveIntensity=(MAP==0&&setCfg.outline?.62:.52)*tone*(1-.28*d);
  publishReceiverLight(nearL,nearL>0?[lr/nearL,lg/nearL,lb/nearL]:[1,.65,.35],localShade);
  return;
 }
 if(caveCamera){const lamp=lampSpec(LAMP);pL.distance=lamp.radius||6;pL.intensity=lamp.radius?1.1*(LAMP.mode==='high'?1.35:1):0;}else pL.intensity=0;
 iL.intensity=G?.story.S.flags.backup ? .35 : .12;
 const lts=IN==9?BI.lights():INT.lights();
 let lampSum=0;
 for(const l of lts){
  if(!l.I)continue;
  const dist=Math.hypot(P.x-l.x,1.4-l.y,P.z-l.z),R=Math.max(4,l.R||12);
  const att=1/(1+(dist/R)*(dist/R)*3.2);
  lampSum+=l.I*att;
 }
 const tone=Math.max(.46,Math.min(.76,.82/(1+.42*lampSum)));
 const warmth=1-Math.exp(-lampSum*.48);
 pmat.color.setRGB(tone*(.79+.33*warmth),tone*(.91+.08*warmth),tone*(1.03-.19*warmth));
 pmat.emissiveMap=pmat.map;
 pmat.emissive.setHex(0x201a14);
 pmat.emissiveIntensity=Math.max(.1,Math.min(.26,.28/(1+.5*lampSum)));
 publishReceiverLight(lampSum,[1,.65,.35],1);
}
function go(to,testExteriorDoor=false){if(busy)return;clearWorldFocus();crouchDodge.cancel();ENEMIES.clearDeveloper?.();clearPlayerStagger(P);ambientRelease();if(IN<0||to<0)sfx('rustyDoor',.63);busy=true;fd.style.opacity=1;setTimeout(()=>{
 const from=IN,out=to<0;IN=to;ZM=out?1:.62;rs();
 if(out){INT.hide();iL.intensity=0;P.x=EX.x;P.z=EX.z;cp.x=P.x-BIAS;cp.z=P.z-BIAS;toast('Outside again. The beacon is still pulsing.')}
 else{const r=ROOMS[to];INT.show(to);
  IOB=IO[to].concat(G.roomPoints(to).map(q=>Object.assign({t:'s'},q))).map(q=>Object.assign({x:IX+q.dx,z:IZ+q.dz},q)).concat(INT.left(to).map(p=>({x:IX+p.x,z:IZ+p.z,n:p.n,t:'c',p,room:to,...(p.legacyPickup?{takeKey:p.id+'@'+Math.round(IX+p.legacyPickup[0])+','+Math.round(IZ+p.legacyPickup[1])}:{})})));
  const up=from<0||from<to,ex=to==0&&from<0;P.x=IX+(ex?-4.5:up?1.7:4.65);P.z=IZ+(ex?3.8:up?3:-1.9); // arrive beside the door or stairs you came through
  cp.x=IX-3.7;cp.z=IZ-3.7;toast(r.n);if(testExteriorDoor&&ex)G.doorTest?.('relay')}
 updateDrifterLight();
 P.vx=P.vz=0;sc.background.set(out?FOG:0x05070a);sc.fog.color.set(out?FOG:0x05070a);
 ff.visible=out;for(const m of MIST)m.s.visible=out;for(const q of SHAFT)q.s.visible=out;
 fd.style.opacity=0;setTimeout(()=>{clearWorldFocus();busy=false},350)},380)}
window.__go=go;
// ---- building interiors (install_interiors.py): shed / depot / water tower / watchtower / booth / ruin
const BDOOR={},BSEEN={};
async function goB(id,q){if(busy||(isBaseInterior(id)&&MAP!==7)||(isVillageInterior(id)&&MAP!==10)||((id===CITY_UNDERGROUND_ID||isCityInterior(id))&&MAP!==2))return;clearWorldFocus();crouchDodge.cancel();ENEMIES.clearDeveloper?.();clearPlayerStagger(P);ambientRelease();if((!id||q||id==='rain_cabin')&&id!=='city_underground'&&BQ!=='city_underground')sfx('rustyDoor',id==='rain_cabin'||BQ==='rain_cabin'?.38:.63);busy=true;fd.style.opacity=1;
 if(id==='cottage' && q && G.story.S.flags.chapterOne && !G.story.S.flags.knocked){
   G.story.flag('knocked');G.mark();
   sfx('cottageKnock',.84);
 }
 if(id)BI.preload(id);
 if(id==='shed'||id==='depot')void B8.preload(['gather','reach']);
 await sleep(380);
 if(id){const t0=performance.now();while(!BI.ready(id)&&performance.now()-t0<2500)await sleep(60)}
 if(BQ==='depot'&&id!=='depot')shuRelease.clear();
 const out=!id,roadCabin=(id==='rain_cabin'||BQ==='rain_cabin'),underCity=id===CITY_UNDERGROUND_ID||BQ===CITY_UNDERGROUND_ID||isCityInterior(id)||isCityInterior(BQ);
 if(underCity){CITY?.setVisible(out);view=0;dip=0;veil.style.opacity=0;P.resting=false;}
 const armyRoom=isBaseInterior(id)||isBaseInterior(BQ);if(armyRoom){EXBASE?.setVisible(out);view=0;dip=0;veil.style.opacity=0;P.resting=false;}
 const villageRoom=isVillageInterior(id)||isVillageInterior(BQ);if(villageRoom){VILLAGE?.setVisible(out);view=0;dip=0;veil.style.opacity=0;P.resting=false;}
 if(roadCabin){RR?.setVisible(out);view=out?1:0;dip=0;veil.style.opacity=0;P.resting=false;}
 if(out){const b0=BQ,bd=BDOOR[b0]||baseDoorPosition(b0)||villageDoorPosition(b0)||cityInteriorDoor(b0)||(b0===CITY_UNDERGROUND_ID?CITY_COLLAPSE.returnAt:b0==='rain_cabin'?CABIN.entrance:{x:BLD[b0].x,z:BLD[b0].z+BLD[b0].rz+1.6});
  BI.hide();BQ=null;IN=-1;caveCamera=false;ICX=ICZ=3.7;IRX=IRZ=6.9;ZM=1;rs();iL.intensity=0;
  P.x=bd.x;P.z=bd.z;cp.x=P.x-BIAS;cp.z=P.z-BIAS;toast('Back outside.')}
 else{const L=BI.layout(id);INT.hide();BI.show(id);BQ=id;IN=9;caveCamera=id===CITY_UNDERGROUND_ID;ICX=L.icx;ICZ=L.icz;IRX=L.irx;IRZ=L.irz;ZM=L.zm;rs();
  IOB=L.io.filter(e=>{
   if(e.cliffRopeCoil&&(G.cliffRopeState().installed||G.cliffRopeState().carried)){BI.hideProp(id,e.propId);return false;}
   if(e.t==='c'&&e.propId&&G?.story.S.taken.includes(e.takeKey||e.p.id+'@'+Math.round(IX+e.dx)+','+Math.round(IZ+e.dz))){BI.hideProp(id,e.propId);return false;}
   if(e.t=='tool'&&G?.story.S.taken.includes('tool:'+e.id)){if(e.propId)BI.hideProp(id,e.propId);return false}
   if(e.t=='pry'&&G?.story.S.flags['pry:'+e.pryId]){BI.swapProp(id,e.pryId,'crate_wood_open');return G.crateRemaining(e)>0}
   return true;
  }).map(e=>{
    const q=Object.assign({x:IX+e.dx,z:IZ+e.dz},e);
    if(e.cliffRopeCoil)q.take=()=>{const animated=pickupGesture(q,'gather');BI.hideProp(id,e.propId);const at=IOB.indexOf(q);if(at>=0)IOB.splice(at,1);near=null;return animated;};
    if(e.t==='c'&&e.propId)q.take=()=>{BI.hideProp(id,e.propId);const at=IOB.indexOf(q);if(at>=0)IOB.splice(at,1);};
    if(e.cabinAction==='rest')q.fn=()=>{P.resting=true;toast('Dry shelter. I can rest here without the rain.');};
    if(e.cabinAction==='note')q.fn=()=>{sfx('paperInspect',.55);const line='Rainfall tallies and a few names. The final space beside the lamp check is blank.';G.story.record({id:'rain-cabin-log',title:'Rain Road shelter log',text:line,cat:'Field notes'});toast(line);};
    return q;
  }).concat([{x:IX+L.exit[0],z:IZ+L.exit[1],n:L.exitLabel,t:'x',fn:()=>goB(null)}]);
  P.x=IX+L.spawn[0];P.z=IZ+L.spawn[1];cp.x=caveCamera?P.x-ICX:IX-ICX;cp.z=caveCamera?P.z-ICZ:IZ-ICZ;
  const first=!BSEEN[id];BSEEN[id]=1;toast(first&&q&&q.note?q.note:L.name);
  if(isCityInterior(id)&&!G.inDeveloperSandbox()){G.story.flag('cityRoom:'+id);G.mark();}
  if(id===CITY_UNDERGROUND_ID&&!G.inDeveloperSandbox()&&!G.story.S.flags.cityUndergroundFound){G.story.flag('cityUndergroundFound');if(q?.fall)ambientBeat('undergroundFall');G.mark();}}
 updateDrifterLight();
 P.vx=P.vz=0;const inn=!out;sc.background.set(inn?0x05070a:FOG);sc.fog.color.set(inn?0x05070a:FOG);
 ff.visible=!inn&&!armyRoom&&!villageRoom;for(const m of MIST)m.s.visible=!inn;for(const s of SHAFT)s.s.visible=!inn;
 if(armyRoom||underCity||villageRoom)G.mark();
 fd.style.opacity=0;setTimeout(()=>{clearWorldFocus();busy=false},350)}
window.__goB=goB;
function enterCityUnderground(fall){
 if(MAP!==2||IN>=0||busy||open||G.open||G.pursuit())return;
 BDOOR[CITY_UNDERGROUND_ID]=CITY_COLLAPSE.returnAt;
 if(fall){sfx('distantDoor',.68);toast('The ground gives way—');}
 return goB(CITY_UNDERGROUND_ID,{fall,note:fall?'A long drop. The air feels colder below.':'Beneath the ruined city'});
}
// every note in the game, counted up front so the total never changes mid-run
const SILVAN_NOTES=8; // examinable landmarks built by forest.js (checked after it loads)
const CITY_NOTES=13; // examine points in city_layout.js and city_expand.js (checked after it loads)
const isNote=q=>q.t=='n';
const TOTAL=OB.filter(q=>!q.t||q.t=='b').length+IO.flat().filter(isNote).length+Object.values(HUB.ROOMS).flatMap(r=>r.io).filter(isNote).length+SILVAN_NOTES+CITY_NOTES;
// ---------- 7b2. field compass + waypoint (src/station/compass.js) ----------
let silvanNav=null,silvanNavWorld=null;
let cityQuestNav=null,cityQuestNavWorld=null;
function cityQuestPoint(target){
 if(!CITY||!target)return null;
 if(cityQuestNavWorld!==CITY){cityQuestNav=createCityQuestNavigator({bounds:CITY.bounds,boxes:sol,circles:circ});cityQuestNavWorld=CITY;}
 return cityQuestNav?.route(P,target)??null;
}
function silvanPoint(target,label='',final=true){
 if(!FST||!target)return null;
 if(silvanNavWorld!==FST){
  const b=FST.bounds,origin={x:(b.x0+b.x1)/2,z:(b.z0+b.z1)/2};
  silvanNav=createSilvanNavigator({terrain:FST._debug,origin,circles:circ,bounds:b});silvanNavWorld=FST;
 }
 const r=silvanNav?.route(P,{x:target.x,z:target.z,label});
 if(!r)return null;
 return r.final?{...r,label,final}:r;
}
function destinations(){
 const surveyState=G?.story.S;
 const out=stationCompassDestinations(surveyState,OB);
 // Optional survey destinations require nearby actual traversal or a recorded
 // observation. Keep the real connecting routes and chapter objective independent.
 const knownSpot=(map,q)=>fieldMarkerKnown(surveyState,map,q);
 out.push({id:'silvan',group:'SILVAN',name:'West entrance · meadow trail',map:1,x:FST&&FST.cairn.x,z:FST&&FST.cairn.z});
 FOB.forEach((q,i)=>{
  if(q.to===5||(!q.t||q.resource==='fish')&&knownSpot(1,q)){
   const name=q.to===5?'East exit · Wet Road':q.resource==='fish'?(q.x<FST.cairn.x+120?'Fishing bank · west':'Fishing pool · east'):q.n;
   out.push({id:'f'+i,group:'SILVAN',name,map:1,x:q.x,z:q.z});
  }
 });
 if(DEEPWOOD&&FST?.deepwoodGate&&G?.story.S.flags.deepwoodVisited){out.push({id:'deepwood-entry',group:'DEEPWOOD',name:'Hidden trail',map:1,x:FST.deepwoodGate.x,z:FST.deepwoodGate.z});for(const q of DEEPWOOD.objects.slice(1))if(q.kind!=='resource'&&G.story.S.notes.some(n=>n.title===q.n))out.push({id:'deepwood:'+q.deepwood,group:'DEEPWOOD',name:q.n,map:8,x:q.x,z:q.z});}
 if(RR)out.push({id:'rainCabin',group:'RAIN ROAD',name:'Lit road shelter',map:5,...CABIN.entrance});
 if(!G||G.story.placeState('city')=='unknown')return out;
 out.push({id:'city',group:'???',name:'??? city limits',map:2,x:CITY&&CITY.sign.x,z:CITY&&CITY.sign.z});
 if(CITY)CITY.notes.forEach((q,i)=>{if(i&&knownSpot(2,q))out.push({id:'c'+i,group:'???',name:q.n,map:2,x:q.x,z:q.z})});
 if(CITY){out.push(...citySearchDestinations(G.story.placeState('city'),G.story.S,CITY.objects));if(G.story.S.flags.cityUndergroundFound)out.push({id:'city-collapse',group:'???',name:'Western collapse · ladder',map:2,...CITY_COLLAPSE.returnAt});for(const [id,d] of Object.entries(CITY_INTERIOR_DOORS))if(G.story.S.flags['cityRoom:'+id])out.push({id,group:'DOWNTOWN',name:d.name.replace('Enter the ',''),map:2,x:d.x,z:d.z});}
 return out}
// Shared collision approach resolver: same limits and solid footprints as
// movement. Existing objective/compass eligibility is preserved upstream.
let collisionNav=null,collisionNavKey='',collisionNavBoxes=[],collisionNavCircles=[],lastObjectiveRoute=null;
function stationNavPoint(target,label='',final=true){
 if(!target||!Number.isFinite(target.x)||!Number.isFinite(target.z))return null;
 const rx=IN>=0?(IN<3?Math.min(IRX,6.6):IRX):BOUND,rz=IN>=0?(IN<3?Math.min(IRZ,6.6):IRZ):BOUND,cx=IN>=0?IX:0,cz=IN>=0?IZ:0;
 const key=[MAP,IN,IX,IZ,BQ,rx,rz,CHK?.isUp()].join('|');
 // Geometry edits/room transitions replace collider entries; check identities
 // as well as lengths so a toggled barrier cannot leave a stale path.
 if(!collisionNav||collisionNavKey!==key||sol.length!==collisionNavBoxes.length||circ.length!==collisionNavCircles.length||sol.some((b,i)=>b!==collisionNavBoxes[i])||circ.some((c,i)=>c!==collisionNavCircles[i])){
  collisionNavKey=key;collisionNavBoxes=sol.slice();collisionNavCircles=circ.slice();
  collisionNav=createCollisionNavigator({bounds:{x0:cx-rx,x1:cx+rx,z0:cz-rz,z1:cz+rz},boxes:sol,circles:circ});
 }
 const gate=MAP===0&&IN<0?stationGateRoute(P,target,label,CHK?.isUp()!==false):null;
 const goal=gate&&!gate.final?gate:target, gLabel=gate&&!gate.final?gate.label:label;
 const p=collisionNav.route(P,goal,{reach:gate&&!gate.final&&gLabel!=='RAISE BARRIER'?0:2.65});
 return p?{...p,label:gate&&!gate.final?gLabel:p.final?gLabel:'FOLLOW PATH',final:final&&(!gate||gate.final)&&p.final,routeDistance:p.distance+(gate&&!gate.final?Math.hypot(goal.x-target.x,goal.z-target.z):0)}:null;
}
function route(id){
 if(MAP===SECRET_MAP||MAP===BACKROOM_MAP)return null; // No new compass destination reveals this branch.
 const w=destinations().find(q=>q.id==id);if(!w)return null;
 const via=(x,z,label)=>({x,z,label,final:false});
 if(IN==9&&BQ){if(BQ===CITY_UNDERGROUND_ID){const q=caveRouteToExit(P.x-IX,P.z-IZ);return q?via(IX+q.x,IZ+q.z,q.final?'LADDER':'PASSAGE TO LADDER'):null;}const e=BI.layout(BQ).exit;return stationNavPoint({x:IX+e[0],z:IZ+e[1]},'ROOM EXIT',false)}
 if(IN>=0){const e=IO[IN].find(q=>q.t=='g'&&q.to<IN);return stationNavPoint({x:IX+e.dx,z:IZ+e.dz},IN?'STAIRS DOWN':'STATION EXIT',false)}
 if(MAP===1&&FST){
  if(w.map===1)return silvanPoint(w,w.name,true);
  const exit=w.map===8?FST.deepwoodGate:w.map===5?FOB.find(e=>e.to===5):FST.cairn;
  return silvanPoint(exit,w.map===8?'HIDDEN TRAIL':w.map===5?'EAST EXIT · WET ROAD':'WEST EXIT · MEADOW',false);
 }
 if(MAP===8&&DEEPWOOD){const p=w.map===8?DEEPWOOD.routePoint(P.x,P.z,w.x,w.z):DEEPWOOD.routePoint(P.x,P.z);return {...p,label:p.final&&w.map===8?w.name:'FOLLOW THE TRAIL',final:p.final&&w.map===8};}
 if(MAP===2&&isOffshore(w.map)){const q=CITY.objects.find(o=>o.to===(w.map===16?16:14));if(q)return via(q.x,q.z,q.n)}
 if(isOffshore(MAP)&&w.map!==MAP){const q=zone(MAP).objects.find(o=>o.to===w.map)||zone(MAP).objects.find(o=>o.to===shipNextHop(MAP,w.map))||zone(MAP).objects[0];return via(q.x,q.z,q.n)}
 if(w.map==MAP)return MAP===0?stationNavPoint(w,w.name):{x:w.x,z:w.z,label:w.name,final:true};
 if(MAP==0){const ridge=w.map===2||w.map===3||isOffshore(w.map),embankment=w.map===6||w.map===7,gate=ridge?CG:embankment?OB.find(q=>q.to===6):TH;const point=stationNavPoint(gate,ridge?'UNMARKED ROAD':embankment?'EMBANKMENT ROAD':'SILVAN ENTRANCE',false);return point?{...point,final:false}:null;}
 if(MAP==3){const q=CLIFF.objects[w.map==2||isOffshore(w.map)?0:1];return via(q.x,q.z,w.map==2||isOffshore(w.map)?'CLIMB DOWN':'BACK TO STATION')}
 if(MAP==4){const forest=w.map==1||w.map==5||w.map==8,q=FIELD.objects[forest?1:0];return via(q.x,q.z,forest?'FOREST TRAIL':'BACK TO STATION')}
 if(MAP>=5){const q=zone(MAP).objects[0];return via(q.x,q.z,isOffshore(MAP)?q.n:MAP===10?'BACK TO WET ROAD':MAP===13?'BACK TO LOW WATER':MAP===12?'BACK TO EMBANKMENT':MAP==8?'BACK TO SILVAN':MAP==7?'BACK TO EMBANKMENT':MAP==6?'BACK TO STATION':'BACK THROUGH THE ROOTS')}
 const back=MAP==1?FST.cairn:CITY.exit;return via(back.x,back.z,MAP==2?'BACK TO THE CLIFF ROPE':'BACK TO STATION')}
// where the story marker points from here: the target itself, or the door / stairs / road that leads to it
function markAt(t){
 lastObjectiveRoute=null;
 if(MAP===SECRET_MAP||MAP===BACKROOM_MAP)return null;
 let m=null,label='',y=1.6;const at=(x,z,l='')=>{m={x,z};label=l};
 if(t.pal){const here=PALS.filter(palHere).filter(p=>t.pal=='nearest'||p.n==t.pal);let bd=1e9;for(const p of here){const s=p.get().state,d=Math.hypot(s.x-P.x,s.z-P.z);if(d<bd){bd=d;at(s.x,s.z,G.palPen(p.n)?'':p.n.toUpperCase())}}if(!here.length)t={map:0,room:-1,x:0,z:8};else t=null}
 if(t){const tm=t.door?0:t.map,room=t.door?-1:t.room;
  if(IN==9&&BQ){
   const item=t.building===BQ && IOB.find(q=>q.n===t.prop);
   if(item)at(item.x,item.z);
   else if(BQ===CITY_UNDERGROUND_ID){const q=caveRouteToExit(P.x-IX,P.z-IZ);if(q)at(IX+q.x,IZ+q.z,q.final?'LADDER':'PASSAGE')}
   else{const e=BI.layout(BQ).exit;at(IX+e[0],IZ+e[1],'EXIT')}
  }
  else if(IN>=0){if(tm==0&&room==IN)at(IX+t.x,IZ+t.z);else{const to=tm==0&&room>IN?IN+1:IN-1,e=IO[IN].find(q=>q.t=='g'&&q.to==to);if(e)at(IX+e.dx,IZ+e.dz,to<0?'EXIT':to>IN?'UPSTAIRS':'DOWNSTAIRS')}}
  else if(MAP===1&&FST&&(tm!==1||Number.isFinite(t.x))){
   const goal=tm===1?{x:t.x,z:t.z}:tm===8?FST.deepwoodGate:tm===5?FOB.find(q=>q.to===5):FST.cairn;
   const p=goal?silvanPoint(goal,tm===1?'':tm===8?'HIDDEN TRAIL':tm===5?'WET ROAD':'MEADOW EXIT',tm===1):null;
   if(p){at(p.x,p.z,p.label);m.routeDistance=p.distance;}
  }
  else if(MAP===8&&DEEPWOOD&&(tm!==8||Number.isFinite(t.x)&&Number.isFinite(t.z))){const p=tm===8?DEEPWOOD.routePoint(P.x,P.z,t.x,t.z):DEEPWOOD.routePoint(P.x,P.z);at(p.x,p.z,p.final&&tm!==8?'BACK TO SILVAN':p.final?'SURVEY POINT':'FOLLOW THE TRAIL')}
  else if(tm==MAP){
   if(t.door||room>=0){const q=OB.find(q=>q.t=='d');at(q.x,q.z,'STATION')}
   else if(t.cliffRope&&MAP===3&&CLIFF){at(CLIFF.rope.x,CLIFF.rope.z,CLIFF.objects[0].n.toUpperCase())}
   else if(t.nearest){let bd=1e9;for(const q of zone(2).notes){const d=Math.hypot(q.x-P.x,q.z-P.z);if(d<bd){bd=d;at(q.x,q.z,'EXAMINE')}}}
   else if(t.treeLine){if(CITY)at(CITY.origin.x,CITY.origin.z+TREE_LINE-2,'TREE LINE')}
   else if(t.figure){if(CITY)at(CITY.origin.x-5,CITY.origin.z+25)}
   else if(t.barrierSide&&MAP===0){const q=OB.find(q=>q.barrierSide===t.barrierSide);if(q){at(q.x,q.z);m.contact=q.contact;}}
   else if(t.x!==undefined)at(t.x,t.z)}
  else if(MAP==0){const forest=tm===1||tm===4||tm===5||tm===8,g=forest?TH:CG;at(g.x,g.z,forest?'SOUTH TRAIL':'ROAD')}
  else if(MAP==3){const q=CLIFF.objects[tm==2?0:1];at(q.x,q.z,tm==2?'ROPE':'TO STATION')}
  else if(MAP==4){const forest=tm===1||tm===5||tm===8,q=FIELD.objects[forest?1:0];at(q.x,q.z,forest?'FOREST':'TO STATION')}
  else if(MAP>=5){const q=zone(MAP).objects[0];at(q.x,q.z,'BACK')}
  else{const b=MAP==1?FST.cairn:CITY.exit;at(b.x,b.z,MAP==2?'ROPE':'TO STATION')}}
 if(!m)return null;
 if(MAP===0||(IN>=0&&BQ!==CITY_UNDERGROUND_ID)){const p=stationNavPoint(m,label);if(!p)return null;const contact=m.contact;at(p.x,p.z,p.label);m.routeDistance=p.routeDistance;m.contact=contact;lastObjectiveRoute={x:p.x,z:p.z,label:p.label,distance:p.routeDistance,final:p.final};}
 if(MAP===2&&IN<0){const p=cityQuestPoint(m);if(p){if(!p.final)at(p.x,p.z,'FOLLOW STREET');m.routeDistance=p.distance;}}
 const gy=shuElev(m.x,m.z);pa.set(m.x,gy+y,m.z).project(cam);
 const result={x:(pa.x+1)*innerWidth/2,y:(1-pa.y)*innerHeight/2,behind:pa.z>1,dist:Math.round(m.routeDistance??Math.hypot(m.x-P.x,m.z-P.z)),label,avoidRects:[projectedActorRect()]};
 if(m.contact){
  const p=new T.Vector3(m.contact.x,1.2,m.contact.z).project(cam);
  if(p.z>=-1&&p.z<=1){const x=(p.x+1)*innerWidth/2,y=(1-p.y)*innerHeight/2;
   // Keep the objective presentation on the road side of the obstruction.
   // Its world destination remains the resolved collision-safe stand point.
   result.avoidRects.push({left:x-18,right:x+18,top:y-18,bottom:y+18});}
 }
 return result}
const NAV=createCompass({T,cam,ctx:{turn:()=>MAP==3?180:0,list:destinations,route,toast,close:closeP,isOpen:()=>open=='w',
 panel:html=>{if(st!=1||busy)return false;closeP();open='w';const p=$('pn');p.classList.remove('hide','log');p.innerHTML=html;return true}}});
// ---------- 7c. SECTION TRAVEL: station <-> forest / city behind a loading screen ----------
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
// The opaque section loader covers the entire canvas. Suspend world renders
// during the expensive build, but let requestAnimationFrame yield for progress.
let travelOccluded=false;
const LD=(()=>{const d=document.createElement('div');d.id='ld';d.innerHTML='<small></small><h2></h2><div class="bar"><i></i></div><p></p>';document.body.appendChild(d);const q=s=>d.querySelector(s);
 return{show(t,s){q('h2').textContent=t;q('small').textContent=s;q('.bar i').style.width='0%';q('p').textContent='';d.classList.add('on')},
  set(p,m){q('.bar i').style.width=(p*100|0)+'%';if(m!=null)q('p').textContent=m},hide(){d.classList.remove('on')}}})();
const AMB0=AMB.slice(),FOGD0=sc.fog.density,wxc=new T.Color(),ONE=[1,1,1];
const SEC=[
 {name:'RELAY CLEARING',sub:'Section 01 · WNCORE Station',walk:'Back to the road…',card:'RELAY CLEARING<small>WNCORE Station 01</small>'},
 {name:'SILVAN',sub:'Section 02',walk:'Entering the trees…',card:'SILVAN<small>no signal · follow the river</small>'},
 {name:'???',sub:'Section 03',walk:'Climbing down…',card:'???<small>no name on any map</small>'},
 {name:'THE OVERLOOK',sub:'Above Section 03',walk:'Following the unmarked road…',card:'THE OVERLOOK<small>something out there is still lit</small>'},
 {name:'THE MEADOW',sub:'Between the station and Silvan',walk:'Crossing the grass…',card:'THE MEADOW<small>the trees are waiting</small>'},
 {name:'THE WET ROAD',sub:'Beyond Section 02',walk:'Pushing through the roots…',card:'THE WET ROAD<small>the rain has been here a long time</small>'},
 {name:'THE EMBANKMENT',sub:'Open country',walk:'Walking out to the dike…',card:'THE EMBANKMENT<small>one tree, still standing</small>'},
 {name:'UNMARKED COMPOUND',sub:'Beyond the embankment',walk:'Through the old perimeter…',card:'UNMARKED COMPOUND<small>the yard has gone quiet</small>'},
 {name:'DEEPWOOD',sub:'A hidden trail beyond Silvan',walk:'Following the old trail…',card:'DEEPWOOD<small>nothing on the map</small>'},
 {name:'…',sub:'',walk:'Following the passage…',card:''},
 {name:'OVERGROWN VILLAGE',sub:'Beyond the wet road',walk:'Following the lane…',card:'OVERGROWN VILLAGE<small>beyond the wet road</small>'},
 null,

 {name:'LOW WATER',sub:'Disused ferry approach',walk:'Down the slipway…',card:'LOW WATER<small>the second sunset</small>'},
 {name:'THE LISTENING FIELD',sub:'North of the ferry',walk:'Following the cable…',card:'THE LISTENING FIELD<small>two receivers · one room</small>'},
 {name:"OUTER DECK",sub:'Operator · Kraken’s Paw',walk:'Boarding…',card:'OUTER DECK<small>operated by Kraken’s Paw</small>'},
 {name:'CREW QUARTERS',sub:'Aft accommodation · Main deck',walk:'Through the watertight door…',card:'CREW QUARTERS<small>no reply</small>'},
 {name:'EAST SIDING',sub:'City · Eastern rail line',walk:'Following the rails…',card:'EAST SIDING<small>last service</small>'},
 {name:'???',sub:'Offshore · No survey data',walk:'Making landfall…',card:'???<small>uncharted island</small>'},
{name:'OFFICERS’ DECK',sub:'Kraken’s Paw · Vessel',walk:'Taking the companionway…',card:'OFFICERS’ DECK<small>no reply</small>'},
{name:'BRIDGE',sub:'Kraken’s Paw · Vessel',walk:'Taking the companionway…',card:'BRIDGE<small>no reply</small>'},
{name:'RADAR ROOF',sub:'Kraken’s Paw · Vessel',walk:'Taking the companionway…',card:'RADAR ROOF<small>no reply</small>'},
{name:'MACHINERY DECK',sub:'Kraken’s Paw · Vessel',walk:'Taking the companionway…',card:'MACHINERY DECK<small>no reply</small>'},
{name:'CARGO HOLDS',sub:'Kraken’s Paw · Vessel',walk:'Taking the companionway…',card:'CARGO HOLDS<small>no reply</small>'},
{name:'HOLD CATWALK',sub:'Kraken’s Paw · Vessel',walk:'Taking the companionway…',card:'HOLD CATWALK<small>no reply</small>'}];
// Each map owns its sprites, lights and colliders (PLAN.md Task 1). The shared arrays always hold the map you are on;
// leaving a map stashes its entries here (sprites hidden, station lamps dimmed) and arriving restores or starts them.
SEC[REEF_ID]={name:'LANTERN REEF',sub:'Below the island',walk:'Descend into the water…',card:'LANTERN REEF<small>offshore · uncharted</small>'};
SEC[BACKROOM_MAP]={name:'…',sub:'',walk:'…',card:''};
const WORLD={},ARR={SPR,LT,sol,circ};
function swapWorld(from,to){if(from===to)return;const a=WORLD[from]=WORLD[from]||{};
 for(const k in ARR)a[k]=ARR[k].splice(0);
 for(const s of a.SPR)s.visible=false;for(const l of a.LT)if(l.pl){l.pl.intensity=0;l.pl.visible=false;}
 const b=WORLD[to];if(b){for(const k in ARR)for(const x of b[k])ARR[k].push(x);WORLD[to]=null}}
async function travel(to,walkedRidgeExit=false,restoring=false,opts={}){
 const developer=opts.developer===true&&G?.inDeveloperSandbox()===true;
 if((MAP===7||MAP===10)&&IN>=0){toast('Step outside first.');return;}
 if(!Number.isInteger(to)||!SEC[to]||busy||st!=1||!backroomEdgeAllowed(MAP,to,P)||!G.canTravel(to)||(!developer&&!secretEdgeAllowed(MAP,to,P,DEEPWOOD?.secretEntrance,{restoring})))return;
 if(!developer&&!restoring&&!reefNaturalEdgeAllowed(MAP,to,P,(m,p)=>zone(MAP)?.portalAllowed?.(m,p))){toast(MAP===REEF_ID?'Rise beneath the ruined pier.':'The dive entry is by the landing.');return;}
 crouchDodge.cancel();ENEMIES.clearDeveloper?.();ambientRelease();busy=true;closeP();tideSound.clear();const from=MAP,S=SEC[to],ropeUp=!developer&&from==2&&to==3;
 playtest.report('info','travel-start','World section transition started.',from<=8&&to<=8?{from,to}:{});
 LD.show(S.name,S.sub);LD.set(.01,'Loading section…');
 await sleep(550);
 travelOccluded=true;
 let swapped=false;
 try{
  if(to!=from){swapWorld(from,to);swapped=true}
  if(to==1&&!FST){const mod=await import('./forest.js');FST=await mod.buildForest({T,sc,IM,META,spr,glow,LT,circ,SHAFT,shaftTex,ren,PUD},(p,m)=>LD.set(p,m));FOB=FST.objects;for(const q of FOB)if(q.t=='f'&&q.to==0)q.to=4;CRIT[1]=createCritters({T,sc,habitat:FST.habitat,sfx:wildlifeSfx});const n=FOB.filter(q=>!q.t).length;if(n!=SILVAN_NOTES)console.warn('SILVAN_NOTES is '+SILVAN_NOTES+', forest.js has '+n)}
  else if(to==2&&!CITY){const mod=await import('./city.js');CITY=await mod.buildCity({T,sc,PUD,IM,META,spr,SPR,sol,circ,LT,viewPt,glowTex,ren},(p,m)=>LD.set(p,m));CITY.collapsePoint.fn=()=>enterCityUnderground(false);for(const q of CITY.objects.filter(o=>o.cityAccessEdge)){q.fn=()=>{if(G.pursuit()||busy)return;G.showObservation('Road edge','Pavement starts here. The road continues into town. I’d bring people down a proper road, not over a cliff.',{type:'evidence',confirmLabel:'Record foot access',onConfirm(){if(verifyCityRoadEdge(G.story,{map:MAP,room:IN,x:P.x,z:P.z,dev:G.inDeveloperSandbox()}))G.mark();}});};}for(const q of CITY.objects.filter(o=>o.cityInterior)){q.fn=()=>{if(G.pursuit()||busy)return;BDOOR[q.cityInterior]=cityInteriorDoor(q.cityInterior);goB(q.cityInterior,q);};}CRIT[2]=createCritters({T,sc,habitat:CITY.habitat,sfx:wildlifeSfx});for(const q of CITY.objects)if(q.t=='f'&&q.to==0){q.to=3;q.n='Climb the rope back up'}const n=CITY.notes.length;if(n!=CITY_NOTES)console.warn('CITY_NOTES is '+CITY_NOTES+', city.js has '+n)}
  else if(to==3&&!CLIFF){const mod=await import('./cliff.js');CLIFF=await mod.buildCliff({T,sc,IM},(p,m)=>LD.set(p,m))}
  else if(to==4&&!FIELD){const mod=await import('./field.js');FIELD=await mod.buildField({T,sc,IM,ren},(p,m)=>LD.set(p,m))}
  else if(to==5&&!RR){const mod=await import('./rainroad.js');RR=await mod.buildRainRoad({T,sc,IM,ren,enterCabin:()=>{BDOOR.rain_cabin={x:CABIN.entrance.x+.48,z:CABIN.entrance.z};goB('rain_cabin');}},(p,m)=>LD.set(p,m))}
  else if(to==6&&!EMB){const mod=await import('./embankment.js');EMB=await mod.buildEmbankment({T,sc,IM,ren},(p,m)=>LD.set(p,m))}
  else if(to==7&&!EXBASE){const mod=await import('./experiment_base.js');EXBASE=await mod.buildExperimentBase({T,sc,IM,PUD},(p,m)=>LD.set(p,m))}
  else if(to==8&&!DEEPWOOD){const mod=await import('./deepwood.js');DEEPWOOD=await mod.buildDeepwood({T,sc,IM,ren,sfx:wildlifeSfx},(p,m)=>LD.set(p,m))}
  else if(to==10&&!VILLAGE){const mod=await import('./village.js');VILLAGE=await mod.buildVillage({T,sc,IM,PUD,ren,surfaceShadowUniforms:objectShadows.uniforms},(p,m)=>LD.set(p,m))}
  else if(to===BACKROOM_MAP&&!shores[to]){
   LD.set(.34,'…');const mod=await import('./backrooms.js');
   const art=await mod.loadBackroomArt(T);shores[to]=mod.buildBackrooms({T,sc,art});LD.set(1,'');
  }
  else if(isOffshore(to)&&!shores[to]){
   LD.set(.34,S.walk);
   const mod=await import('./drift/build.js');
   shores[to]=await mod.buildDrift({T,sc,IM,META,id:to,api:tideApi,qualityTier:ENV.quality.tier});
   LD.set(1,'Ready');
  }
  else if(isTide(to)&&!shores[to]){
   LD.set(.35,'Following a buried line…');
   const mod=await import('./tide/shore.js');
   void tideSound.prepare('choir');
   void tideSound.prepare(to===12?'tide':'field');
   shores[to]=await mod.buildShore({T,sc,IM,META,id:to,api:tideApi});
   LD.set(1,'Signal found');
  }
  else if(to===SECRET_MAP&&!SECRET_AREA){
   const [{buildSecretArea},{createSecretRuntime},{createSecretSpecimen}]=await Promise.all([import('./secret_arena.js'),import('./secret_runtime.js'),import('./secret_reward.js')]);
   const area=await buildSecretArea({T,sc,IM,ren,sfx:wildlifeSfx},(p,m)=>LD.set(.9*p,m));
   try{
    SECRET_RUNTIME=createSecretRuntime({T,sc,arena:area,sfx,toast,
      audio:()=>AC&&aud.mg?{ac:AC,out:aud.music||aud.mg}:null,
      getBindings:()=>G.story.S.settings.keys,
      input:{swing:doSwing,releaseSwing:endSwingHold,cancelSwing:()=>{if(MELEE.phase==='charge'){MELEE.phase='idle';MELEE.chargeT=0;MELEE.rollBufferT=0;}clearRollStrike(MELEE);},roll:tryRoll},
      onPlayerHit:(damage,event)=>secretPlayerHit(damage,event),
      onGroundImpact:({x,z,power})=>impact.strike(cam,x,area.elev(x,z)+.12,z,power,0),
      onDefeat:()=>G.finishOptionalEncounter({x:SECRET_RUNTIME.state.x,z:SECRET_RUNTIME.state.z}),
      onRetry:()=>secretRetry()});
    SECRET_REWARD=createSecretSpecimen(T,sc,area);
    SECRET_AREA=area;
    LD.set(1,'');
   }catch(e){SECRET_RUNTIME?.dispose?.();SECRET_RUNTIME=null;SECRET_REWARD?.dispose?.();SECRET_REWARD=null;area.setVisible(false);area.dispose?.();throw e;}
  }
  else{for(let i=1;i<=10;i++){LD.set(i/10,ropeUp?'Climbing back up…':S.walk);await sleep(70)}}
  MAP=to;P.vx=P.vz=0;near=null;interactionFocus.clear();clearCombatActions();clearPlayerStagger(P);pmat.emissive.setHex(to==1?0x1c2018:0x1c1814);pmat.emissiveIntensity=.6;
  for(const area of Object.values(shores))area.setVisible(to===area.id);
  FST&&FST.setVisible(to==1);CITY&&CITY.setVisible(to==2);FIELD&&FIELD.setVisible(to==4);RR&&RR.setVisible(to==5);EMB&&EMB.setVisible(to==6);EXBASE&&EXBASE.setVisible(to==7);VILLAGE&&VILLAGE.setVisible(to==10);DEEPWOOD&&DEEPWOOD.setVisible(to==8);SECRET_AREA&&SECRET_AREA.setVisible(to===SECRET_MAP);SECRET_RUNTIME?.setVisible(to===SECRET_MAP);SECRET_REWARD?.setVisible(false);if(to!==SECRET_MAP&&from===SECRET_MAP){aud.secretMusic?.stop();SECRET_RUNTIME?.reset({defeated:!!G.story.S.flags[SECRET_DEFEATED]});}CLIFF&&(CLIFF.setVisible(to==3),CLIFF.reset());ff.visible=to<2;
  const Z=zone(to),far=!developer&&entersFarSide(from,to);
  if(Z){const port=!developer&&to===2&&crossing[from]?.back;const at=port?{x:CITY.origin.x+port[0],z:CITY.origin.z+port[1]}:(!developer&&Z.arrivals?.[from])||(!developer&&from===12&&to===6?EMB.tideReturn:!developer&&from===13&&to===12?Z.spawnEnd:!developer&&to===1&&from===8?(FST.deepwoodReturn||Z.spawn):!developer&&to===SECRET_PARENT&&from===SECRET_MAP?(DEEPWOOD.secretReturn||Z.spawn):far?(Z.spawnEnd||Z.spawn):Z.spawn);P.x=at.x;P.z=at.z;if(Z.reset)Z.reset(P.x,P.z);if(to===SECRET_MAP){aud.score?.stop();scoutRun=null;if(developer){delete G.story.S.flags[SECRET_DEFEATED];delete G.story.S.flags[SECRET_SPECIMEN_POS];}SECRET_RUNTIME?.reset({defeated:developer?false:!!G.story.S.flags[SECRET_DEFEATED]});SECRET_RUNTIME?.setVisible(true);SECRET_REWARD?.place(G.story.S.flags[SECRET_SPECIMEN_POS]);}if(from===SECRET_MAP&&to===SECRET_PARENT)Z.col(P,.4);}else if(developer){P.x=EX.x;P.z=EX.z;col(P,.4);}else{const g=stationReturnGate(from,{overlook:CG,meadow:TH,embankment:OB.find(q=>q.to===6)});P.x=g.x;P.z=g.z-3.8}
  if(ropeUp){CLIFF.setRope({...G.cliffRopeState(),installed:true});P.x=CLIFF.rope.x;P.z=CLIFF.rope.z;CLIFF.grabBottom()}
  for(let i=0;i<3;i++)AMB[i]=Z?Z.amb[i]:AMB0[i];sc.background.set(Z?Z.fog:FOG);sc.fog.color.set(Z?Z.fog:FOG);sc.fog.density=Z?Z.fogD:FOGD0;
  cp.x=P.x-BIAS;cp.z=P.z-BIAS;secretShot=null;syncMeleeProfile();if(to===SECRET_MAP){camAz=SECRET_CAMERA_YAW;inKeys='';inAz=camAz;}if(isCoast(to)||to===BACKROOM_MAP){camAz=inAz=AZ0;inKeys='';P.hx=0;P.hz=-1;P.dr=1;}view=lowCamera(to)?1:0;dip=0;veil.style.opacity=0;if(lowCamera(to)||to===7||to===10){P.hx=0;P.hz=(to==4&&from==1)||(to==6&&from==7)||(to==5&&from==10)?1:-1;P.dr=(to==6&&from==7)||(to==5&&from==10)?4:0}
  if(to===BACKROOM_MAP){P.hx=1;P.hz=0;P.dr=0;camAz=inAz=-Math.PI/2;inKeys='';}
  if(to===3)CLIFF.setRope({...G.cliffRopeState(),...(ropeUp?{installed:true}:{})});
  G.arrived(from,to);
  if(verifyRidgeFootAccess(G.story,{from,to,walkedExit:walkedRidgeExit===true,dev:G.inDeveloperSandbox()}))G.mark();
  travelOccluded=false; // prime the new scene behind the still-opaque overlay
  await sleep(450);LD.hide();await sleep(500);
  const t=$('ttl');t.innerHTML=S.card;t.style.opacity=S.card?1:0;if(S.card)setTimeout(()=>t.style.opacity=0,4200);
 }catch(e){console.error(e);playtest.report('error','travel-failed','World section failed to load.',from<=8&&to<=8?{from,to,reason:String(e?.message??e)}:{});if(swapped&&MAP===from){if((to==1&&!FST)||(to==2&&!CITY)){for(const s of SPR)sc.remove(s);for(const k in ARR)ARR[k].length=0} swapWorld(to,from)} // a half-built map is dropped, so a retry starts clean
 travelOccluded=false;LD.set(0,'Failed to load: '+e.message);await sleep(2500);LD.hide()}
 busy=false}
// The encounter follows the existing nonlethal wound model. A knockout
// returns to a safe approach before the model/telegraphs can restart.
const secretRewardObject={x:0,z:0,t:'x',n:'Inspect the curved shard',fn:()=>G.inspectOptionalSpecimen(secretRewardObject)};
function secretRewardVisible(){
 if(MAP!==SECRET_MAP||!SECRET_REWARD||!G)return false;
 const flags=G.story.S.flags;
 const show=!!flags[SECRET_DEFEATED]&&!flags[CROWN_SHARD_CLAIMED]&&SECRET_RUNTIME?.state?.stage==='defeated';
 if(show&&!SECRET_REWARD.visible){
   const point=SECRET_REWARD.place(flags[SECRET_SPECIMEN_POS]);secretRewardObject.x=point.x;secretRewardObject.z=point.z;
 }
 SECRET_REWARD.setVisible(show);return show;
}
function secretRetry(){
 if(MAP!==SECRET_MAP||!SECRET_AREA)return;
 aud.secretMusic?.stop();
 P.x=SECRET_AREA.spawn.x;P.z=SECRET_AREA.spawn.z;P.vx=P.vz=0;
 P.resting=false;clearCombatActions();clearPlayerStagger(P);
 motion=approach=null;near=null;interactionFocus.clear();
 cp.x=P.x-BIAS;cp.z=P.z-BIAS;secretShot=null;MELEE.sprintEngaged=false;
 SECRET_AREA.reset?.(P.x,P.z);
 G.mark();
}
function secretPlayerHit(damage,event){
 if(MAP!==SECRET_MAP||busy||open||G.open||isFainted())return false;
 const result=G.takeHit({damage,secret:true}); // Existing invulnerability/wounds are authoritative.
 if(!result)return false;
 clearCombatActions();motion=approach=null;P.resting=false;
 const src=event?.attack||event||SECRET_AREA.center||P,
       dx=P.x-(src.x??P.x),dz=P.z-(src.z??P.z),d=Math.hypot(dx,dz)||1;
 P.vx=dx/d*4;P.vz=dz/d*4;
 SND.hitSfx(false,true);impact.strike(cam,P.x+0,shuElev(P.x,P.z)+.8,P.z,.78,.065,true);
 if(result==='down'){toast('Drifter: Need a moment. I have to get clear.');return true;}
 return 'hit';
}
window.__travel=travel;
const waitDeveloperTransition=async()=>{const deadline=performance.now()+120000;while(busy&&performance.now()<deadline)await sleep(50);if(busy)throw Error('Area is still loading. Try again when it finishes.');};
const developerJump=createDevAreaNavigator({
 getState:()=>({started:st===1,dev:G?.inDeveloperSandbox()===true,busy,map:MAP,room:IN,building:BQ}),
 closeMenu:()=>{G.ui.close();closeP();},
 beginSession:()=>{shuRelease.clear();ENEMIES.clearDeveloper?.();CONTACTS.reset();CONTACT_WITNESS.reset();},
 leaveInterior:async()=>{if(IN===9)await goB(null);else go(-1);await waitDeveloperTransition();},
 travel:async to=>{await travel(to,false,false,{developer:true});await waitDeveloperTransition();},
 enterRelayRoom:async room=>{go(room);await waitDeveloperTransition();},
 enterBuilding:async id=>{await goB(id);await waitDeveloperTransition();}
});
function devEnemyContext(permitTools=false){
 const dev=G?.inDeveloperSandbox()===true||(permitTools&&G?.story.S.settings.dev===true),bounds=MAP===0?{x0:-BOUND,x1:BOUND,z0:-BOUND,z1:BOUND}:zone(MAP)?.bounds;
 const devHere=dev&&st===1&&IN<0&&!busy&&!CINE&&!isFainted()&&MAP!==3&&MAP!==SECRET_MAP&&MAP!==BACKROOM_MAP&&MAP!==REEF_ID&&(!view||[4,5,6].includes(MAP));
 return {dev,devHere,map:MAP,view,P,bounds,col:(q,r)=>{col(q,r);if(bounds){q.x=Math.max(bounds.x0+r,Math.min(bounds.x1-r,q.x));q.z=Math.max(bounds.z0+r,Math.min(bounds.z1-r,q.z));}},boxes:sol,circles:circ,pursuit:false,env:ENV,WX,TOD,daylight:TOD.daylight};
}
const devSpawnReasons={scene:'Use a walkable outdoor scene, not the cliff, interior, seafront or optional encounter.',kind:'Choose a native combat actor.',count:'Choose one to three at a time.',limit:'Six test actors maximum. Clear some first.',geometry:'Area collision is unavailable.',night:'This creature appears at night. Set Time of day to Night.',space:'No safe nearby spawn positions. Move to an open area outside protected zones.'};

// ---------- 8. LOOP ----------
// weather icon (bottom-left) and the quiet-HUD idle fade: the corner text dims after a few seconds without input
const wxIcon=(n,night)=>{const c='#c2aa78',cloud='<path d="M5 13h8a3 3 0 0 0 .3-6A4 4 0 0 0 5.6 8 2.6 2.6 0 0 0 5 13z" fill="#0a0e14" stroke="'+c+'" stroke-width="1.3"/>';
 const d=n=='drizzle'?'<path d="M6 15.5l-.6 1.6M10 15.5l-.6 1.6M14 15.5l-.6 1.6" stroke="#7fa6c4" stroke-width="1"/>':n=='rain'||n=='storm'||n=='black'?'<path d="M5.5 15l-1 2.4M9 15l-1 2.4M12.5 15l-1 2.4M16 15l-1 2.4" stroke="#7fa6c4" stroke-width="1.3"/>':'';
 const bolt=n=='storm'?'<path d="M10 14l-2 3h2.4l-1 2.4" stroke="#e0c25a" stroke-width="1.2" fill="none"/>':'';
 const mist=n=='mist'?'<path d="M2 15h14M4 17.5h11" stroke="'+c+'" stroke-width="1.2"/>':'';
 const sun=n=='clear'?(night?'<path d="M11.8 4.2A5.2 5.2 0 1 0 14.8 11.8 4.2 4.2 0 0 1 11.8 4.2z" fill="none" stroke="#9ab4d8" stroke-width="1.3"/>':'<circle cx="9" cy="9" r="3.3" fill="none" stroke="#e0a642" stroke-width="1.3"/><path d="M9 2v2M9 14v2M2 9h2M14 9h2M4 4l1.4 1.4M12.6 12.6L14 14M4 14l1.4-1.4M12.6 5.4L14 4" stroke="#e0a642" stroke-width="1.1"/>'):'';
 return '<svg viewBox="0 0 18 20">'+sun+(n=='clear'?'':cloud+d+bolt+mist)+'</svg>'};
{let idle;const wake=()=>{document.body.classList.remove('hud-idle');clearTimeout(idle);idle=setTimeout(()=>document.body.classList.add('hud-idle'),7000)};
 for(const e of ['keydown','pointerdown','pointermove','touchstart'])addEventListener(e,wake,{passive:true});wake()}
let clock=0,cp={x:P.x,z:P.z},wrong=0,burstT=18,burstU=0,last=performance.now(),zoomFocusScene='';
const veil=document.createElement('div');veil.style.cssText='position:fixed;inset:0;background:#05060c;opacity:0;pointer-events:none;z-index:4';document.body.appendChild(veil);
let secretShot=null;
let villageVistaSky=null;
const AZ0=Math.PI/4;let dip=0,view=0,camAz=AZ0,inAz=AZ0,inKeys='',inView=false,wasHang=false; // view 0: the usual isometric camera, 1: facing the sea (never in between: the building art only suits the first)
const pv=new T.PerspectiveCamera(52,1,.5,900),tgt=new T.Vector3(),look=new T.Vector3();
const behindYou=(x,z)=>view>0&&z<-7; // facing south, whatever stands between you and the camera
// Keep both actors above the dialogue. Leave the normal follow target intact
// so the camera has somewhere stable to return to when the player walks away.
let reactionAt=-Infinity, reactionFrame=0;
function startStoryReaction(){
 reactionAt=performance.now();ambientBeat('erina');
 aud.score?.stop();
}
let caveRevealZoom=0,caveShot=-1,caveShotPose=null;
const caveCut=document.createElement('div');caveCut.style.cssText='position:fixed;inset:0;background:#05070a;opacity:0;pointer-events:none;z-index:4';document.body.appendChild(caveCut);
const heroFungus=CAVE_FUNGI.find(f=>f.kind==='tower');
const caveWitnessPoint=new T.Vector3();
function giantVisibleFromCamera(){
 const gx=IX+heroFungus.x,gz=IZ+heroFungus.z,y0=caveFloorHeight(heroFungus.x,heroFungus.z);
 // Check parts of the actual stem rather than rely on world-coordinate
 // proximity alone. The prior frame camera is already aimed at the player.
 for(const h of [.25,.52,.80]){
   caveWitnessPoint.set(gx,y0+heroFungus.size*h,gz).project(cam);
   if(Math.abs(caveWitnessPoint.x)<=1&&Math.abs(caveWitnessPoint.y)<=1&&Math.abs(caveWitnessPoint.z)<=1)return true;
 }
 return false;
}
function advanceCaveReveal(dt){
 const unavailable=!caveCamera||busy||open||G.open||isFainted();
 if(unavailable||calm||!setCfg.fxSway){
   caveShot=-1;caveShotPose=null;caveCut.style.opacity=0;
 }else{
   if(caveShot<0&&!G.story.S.flags.cavePanoramaSeen&&canRevealCavern(P.x-IX,P.z-IZ)){
     G.story.flag('cavePanoramaSeen');G.mark();ambientBeat('mushroomReveal');
     caveShot=0;P.vx=P.vz=0;P.hx=1;P.hz=0;caveShotPose=caveCinematicPose(P.x-IX,P.z-IZ,heroFungus);
   }else if(caveShot>=0){
     caveShot+=dt;if(caveShot>=CAVE_REVEAL_DURATION){caveShot=-1;caveShotPose=null;}
   }
   caveCut.style.opacity=caveRevealFrame(caveShot).veil;
 }
 // No line for merely entering the cavern, and no interruption of the
 // panorama or an active dialogue. Reduced-motion players hear it too.
 if(!unavailable&&caveShot<0&&!G.story.S.flags.caveGiantReaction&&!fieldMessageBusy()&&
   canWitnessGiantMushroom(P.x-IX,P.z-IZ)&&giantVisibleFromCamera()){
   G.story.flag('caveGiantReaction');G.mark();toast('Drifter: That’s… a mushroom? I can barely see the top.');
 }
}
let shipScaleNow=1,shipScaleMap=-1;
function updateShipCameraScale(dt){
 const indoors=!!zone(MAP)?.shelteredAt?.(P.x,P.z);
 const target=shipExplorationZoom(MAP,indoors);
 if(MAP!==shipScaleMap){shipScaleNow=target;shipScaleMap=MAP}
 else shipScaleNow+=(target-shipScaleNow)*(1-Math.exp(-4.6*Math.max(0,dt)));
}
function readableWorldZoom(){return worldZoomForView(setCfg.worldZoom,{perspective:view>0||(lowCamera(MAP)&&IN<0),cinematic:!!CINE,shipScale:shipScaleNow});}
function frameMeeting(dt){
 if(CINE||secretCombatScene())return; // arrival and optional duel own their projections
 const base=readableWorldZoom();
 if(caveCamera){const target=caveRevealWeight(P.x-IX,P.z-IZ);caveRevealZoom+=(target-caveRevealZoom)*(1-Math.exp(-2.2*dt));updateOrthographicZoom(cam,worldZoomCompose(base,{caveReveal:caveRevealZoom,portrait:innerWidth<innerHeight}));return;}
 if(caveRevealZoom>0)caveRevealZoom=0;
 reactionFrame=calm||!setCfg.fxSway||busy||open||G.open?0:reactionWeight((performance.now()-reactionAt)/1000);
 const pal=talkingTo || approach?.p;
 const active=pal && MAP===0 && !busy && !calm && palHere(pal);
 if(active)framedRoom=IN;
 if(calm || busy || MAP!==0 || framedRoom!==IN)animalFrame=0;
 else animalFrame+=((active?1:0)-animalFrame)*(1-Math.exp(-5*dt));
 if(animalFrame<.001)animalFrame=0;
 if(active){
   const c=pal.get().state;
   meetingCenter.set((P.x+c.x)*.5+.5,0,(P.z+c.z)*.5+.5);
 }
 const scale=Math.max(1,Math.min(2.15,VH/5.3,VH*innerWidth/innerHeight/4));
 const meeting=1+Math.max((scale-1)*animalFrame,(REACTION_ZOOM-1)*reactionFrame);
 updateOrthographicZoom(cam,worldZoomCompose(base,{meeting,ship:shipScaleNow>1.001}));
}
const meetingCenter=new T.Vector3(), reactionCenter=new T.Vector3();
function aim(dt=0){ // the isometric camera, a low perspective look south over the water, or one of the overlook's two shots
 if(caveCamera&&caveShotPose&&caveRevealFrame(caveShot).perspective){
   const q=caveShotPose;camAz=q.azimuth;cam.position.set(IX+q.position.x,q.position.y,IZ+q.position.z);tgt.set(IX+q.target.x,q.target.y,IZ+q.target.z);cam.lookAt(tgt);
   cam.userData.sea=true;pv.far=300;pv.fov=q.fov;pv.aspect=innerWidth/innerHeight;pv.zoom=1;pv.updateProjectionMatrix();cam.projectionMatrix.copy(pv.projectionMatrix);cam.projectionMatrixInverse.copy(pv.projectionMatrix).invert();return;
 }
 if(secretCombatScene()&&SECRET_AREA){
   const quiet=calm||!setCfg.fxSway||matchMedia('(prefers-reduced-motion: reduce)').matches;
   secretShot=secretCameraShot(P,SECRET_RUNTIME?.state,{aspect:innerWidth/innerHeight,zoom:readableWorldZoom(),arena:SECRET_AREA,previous:secretShot,dt,calm:quiet,elev:SECRET_AREA.elev||(()=>0)});
   camAz=secretShot.yaw;cam.position.set(secretShot.position.x,secretShot.position.y,secretShot.position.z);
   tgt.set(secretShot.x,secretShot.y,secretShot.z);cam.lookAt(tgt);
   cp.x=secretShot.x;cp.z=secretShot.z;
   const wasSea=cam.userData.sea;cam.userData.sea=false;cam.far=400;
   if(!updateOrthographicZoom(cam,VH/secretShot.halfHeight)&&wasSea)cam.updateProjectionMatrix();
   return;
 }
 secretShot=null;
 if(MAP===BACKROOM_MAP&&IN<0){camAz=zone(MAP).pose(P,cam.position,tgt,dt,calm||!setCfg.fxSway,innerWidth/innerHeight);cam.lookAt(tgt);perspective();return}
 if(MAP===10&&IN<0&&view>0&&VILLAGE){const q=villageFlowerCameraPose(P,VILLAGE.elev);camAz=q.azimuth;cam.position.set(...q.position);tgt.set(...q.target);cam.lookAt(tgt);perspective();return;}
 if(MAP===REEF_ID&&IN<0){camAz=AZ0;tgt.set(P.x,zone(MAP).cameraTargetY,P.z);cam.position.set(tgt.x+22,tgt.y+22,tgt.z+22);cam.lookAt(tgt);const wasSea=cam.userData.sea;cam.userData.sea=false;cam.far=400;if(!updateOrthographicZoom(cam,VH/12.2*readableWorldZoom())&&wasSea)cam.updateProjectionMatrix();return;}
 if(lowCamera(MAP)&&IN<0){camAz=zone(MAP).pose(P,cam.position,tgt);cam.lookAt(tgt);perspective();return}
 const k=view,mix=(a,b)=>a+(b-a)*k;camAz=mix(AZ0,Math.PI);
 const headroom=Math.min(.72,readableWorldZoom()-1)*PH;
 tgt.set(cp.x,(caveCamera?5.6*caveRevealZoom:MAP===10&&IN<0&&VILLAGE?VILLAGE.elev(P.x,P.z):0)+headroom*(caveCamera?1-caveRevealZoom:1),cp.z).lerp(look.set(P.x,4.4,P.z+13),k);
 if(caveCamera&&caveRevealZoom>0)tgt.lerp(look.set(IX+heroFungus.x,5.6*caveRevealZoom,IZ+heroFungus.z),.18*caveRevealZoom);
 if(animalFrame)tgt.lerp(meetingCenter,animalFrame);
 if(reactionFrame)tgt.lerp(reactionCenter.set(P.x,PH*.36,P.z),reactionFrame*.65);
 const D=mix(OFF.length()+(caveCamera?25*caveRevealZoom:0),29),el=mix(Math.atan(Math.SQRT1_2),.075),h=Math.cos(el)*D;
 cam.position.set(tgt.x+Math.sin(camAz)*h,tgt.y+Math.sin(el)*D,tgt.z+Math.cos(camAz)*h);cam.lookAt(tgt);
 if(!k){if(cam.userData.sea){cam.userData.sea=false;cam.far=400;cam.updateProjectionMatrix()}return}
 perspective()}
// The station usually only needs a fog-colour background for its isometric
// camera. Reuse the map sky dome when the opening puts us at eye level.
function makeArrivalSky(){
 const u=createSkyUniforms(T),sky=createSky(T,u);sky.visible=false;sc.add(sky);
 return {object:sky,show(camera,t){syncSkyUniforms(u,TOD,WX,t,sc.fog.color);sky.rotation.y=ENV.sky.yaw;sky.position.copy(camera.position);sky.visible=true;},
  hide(){sky.visible=false;},dispose(){sc.remove(sky);sky.geometry.dispose();sky.material.dispose();}};
}
function perspective(){cam.userData.sea=true;pv.near=MAP===BACKROOM_MAP?BACKROOM_CAMERA.near:.5;pv.far=MAP===BACKROOM_MAP?BACKROOM_CAMERA.far:MAP===3?3600:900;pv.fov=MAP===BACKROOM_MAP?BACKROOM_CAMERA.fov:lowCamera(MAP)&&IN<0?57:52;pv.aspect=innerWidth/innerHeight;pv.zoom=MAP===BACKROOM_MAP?Math.min(1.22,clampWorldZoom(setCfg.worldZoom)):1+(REACTION_ZOOM-1)*reactionFrame;pv.updateProjectionMatrix();
 cam.projectionMatrix.copy(pv.projectionMatrix);cam.projectionMatrixInverse.copy(pv.projectionMatrix).invert()}
// on the rope: only down and up, until the foot of the cliff (the city) or the lip (back onto the ledge)
function climbing(dt){const dir=open||G.open||busy?0:(keyDown('down')?1:0)-(keyDown('up')?1:0),fast=dir>0&&keyDown('run'),end=CLIFF.move(dir,dir<0&&MELEE.stamina<.10?dt*.66:dt,fast);P.slide=fast;P.vx=P.vz=0;P.resting=false;P.swingUntil=0;P.climbV=dir;P.hx=0;P.hz=1; // back to the camera, face to the rock

 if(end=='top'){G.ropeTop();CLIFF.haulUp(G.story.S.flags.escaped&&!G.story.S.flags.cityCall);P.x=CLIFF.rope.x;P.z=CLIFF.rope.z+.4;P.hx=0;P.hz=-1}
 if(end=='bottom')travel(2)}
const BIAS=1.6/.816;
const _h={},setH=(id,h)=>{if(_h[id]!==h){_h[id]=h;$(id).innerHTML=h}},setT=(id,h)=>{if(_h['t'+id]!==h){_h['t'+id]=h;$(id).textContent=h}};
const focusScene=()=>MAP+':'+IN+':'+(BQ||'');
// Clear both the selection and visible prompt at room fade boundaries.
// A slow frame must not leave the previous floor's prompt actionable.
function clearWorldFocus(){near=null;interactionFocus.clear();setPr('');focusMark.hidden=true;}
const capturePrompt=()=>({target:near,scene:focusScene()});
function choosePromptTarget(captured){
 if(!captured||captured.scene!==focusScene()||!captured.target||st!==1||!G||busy||open||G.open||approach||isFainted()||caveShot>=0||(MAP===3&&CLIFF?.climb))return false;
 const q=captured.target;
 if(q.pal){if(near?.pal!==q.pal)return false;near=q;return true;}
 if(Math.hypot(P.x-q.x,P.z-q.z)>=3)return false;
 const selected=interactionFocus.select(q);if(!selected)return false;
 near=selected.target;return true;
}
const promptUI=createWorldPrompt($('pr'),{touch:TOUCH,snapshot:capturePrompt,
 onBegin:e=>{if(e.pointerType==='touch'){touchInput.reset();P.vx=P.vz=0;}},
 onAct:captured=>{if(choosePromptTarget(captured))act();},
 onCycle:captured=>{if(choosePromptTarget(captured))cycleWorldFocus();}});
function setPr(h,count=0,index=0){
 const interact=h.startsWith('[E] ');
 promptUI.update({text:interact?h.slice(4):h,interact,count,index,actionKey:TOUCH?'TAP':keyLabel(keyBind('act')||'KeyE'),cycleKey:TOUCH?'NEXT':keyLabel(keyBind('focus')||'KeyX')});
}
function worldPrompt(q){
 if(!q)return '';
 return q.cliffRopeCoil?(G.cliffRopeState().planned?'Take climbing rope':'Inspect climbing rope'):q.b==='shed'&&G.story.S.flags.chapterOne&&!G.story.S.flags.shedKnown?'Enter the shed':q.kind?G.interactionLabel(q):q.t==='r'?'Tune the radio':q.t==='tool'?'Take '+q.n.toLowerCase():q.t==='pry'?(G.story.S.flags['pry:'+q.pryId]?G.itemLabel(q):hasCrowbar()?'Pry open '+q.n.toLowerCase():'Examine '+q.n.toLowerCase()):['d','g','f','x','b'].includes(q.t)?q.n:q.shift?'Inspect '+q.n.toLowerCase():G.itemLabel(q);
}
function cycleWorldFocus(){
 if(st!==1||!G||busy||open||G.open||approach||isFainted()||G.pursuit()||(MAP===3&&CLIFF?.climb))return false;
 const count=interactionFocus.state.count;
 if(!count||(!near?.pal&&count<2))return false;
 near=(near?.pal?interactionFocus.pin():interactionFocus.cycle()).target;
 drawWorldPrompt(false);return true;
}
const focusProj=new T.Vector3();
function drawWorldPrompt(rope){
 const show=!!(near&&!open&&!G.open&&!busy&&!isFainted()&&!rope);
 const focus=interactionFocus.state, count=show?focus.count+(near.pal?1:0):0;
 setPr((rope&&!open&&!busy)?(TOUCH?'Drag down to climb (far = slide) · up to go back':'[S] Down · [Shift] Slide · [W] Up'):show?'[E] '+worldPrompt(near):'',count,near?.pal?count:focus.index);
 focusMark.hidden=true;
 if(show&&!near.pal&&(count>1||focus.manual)){
   const y=shuElev(near.x,near.z);
   focusProj.set(near.x,y+.08,near.z).project(cam);
   if(focusProj.z>=-1&&focusProj.z<=1&&Math.abs(focusProj.x)<.96&&Math.abs(focusProj.y)<.96){
     focusMark.hidden=false;focusMark.style.left=((focusProj.x+1)*innerWidth/2)+'px';focusMark.style.top=((1-focusProj.y)*innerHeight/2)+'px';
   }
 }
 placePr();
}

function upd(dt){clock+=dt;let ix=0,iz=0;
 const rope=MAP==3&&CLIFF.climb;if(rope)climbing(dt);
 if((open||G.open||busy||isFainted())&&(P.rollUntil>clock||P.swingUntil>clock||MELEE.phase!=='idle'))clearCombatActions();
 const rolling=clock<P.rollUntil;
 if(!rope&&!rolling&&!open&&!G.open&&!busy&&!isFainted()&&caveShot<0){ix=(keyDown('right')?1:0)+(keyDown('down')?1:0)-(keyDown('up')?1:0)-(keyDown('left')?1:0);iz=(keyDown('down')?1:0)+(keyDown('left')?1:0)-(keyDown('up')?1:0)-(keyDown('right')?1:0)}
 const kx=ix-iz,ky=-(ix+iz),keys=kx+','+ky;if(keys!==inKeys){inKeys=keys;inAz=camAz} // screen right / up, read against the camera as it was when the keys went down
 if(secretCombatScene()&&!rope&&!rolling&&!open&&!G.open&&!busy&&!isFainted()&&caveShot<0){const v=secretScreenMove({right:keyDown('right'),left:keyDown('left'),up:keyDown('up'),down:keyDown('down')});ix=v.x;iz=v.z;}
 else if((kx||ky)&&inAz!==AZ0){const c=Math.cos(inAz),s=Math.sin(inAz),h=Math.sign(kx),v=Math.sign(ky);ix=h*c-v*s;iz=-h*s-v*c}
 if(ix||iz||rolling||rope||busy||P.swingUntil>clock){if(motion?.pair&&open==='handling'){open='';talkingTo=null;}motion=null;approach=null}
 if(open||G.open)approach=null;
 const stepToPet=approach&&petStep();
 if(stepToPet)[ix,iz]=stepToPet;
 const il=Math.hypot(ix,iz),committed=normalCityCombat()&&['windup','active','recovery'].includes(MELEE.phase);
 if(il){ix/=il;iz/=il;P.resting=false;if(!committed){P.hx=ix;P.hz=iz}}
 if(il||motion||view>0||inView||caveShot>=0||secretCombatScene()){const c=Math.cos(camAz),s=Math.sin(camAz),hx=P.hx||0,hz=P.hz===undefined?1:P.hz,sx=hx*c-hz*s,sy=-(hx*s+hz*c);P.dr=drifterFacingCell(Math.atan2(sx,sy*(secretCombatScene()?Math.sin(secretShot?.elevation??SECRET_CAMERA_ELEV):view>0?1:.577)),P.dr,{committed:committed||rolling})}inView=view>0;
 const swimming=MAP===REEF_ID&&IN<0,runHeld=keyDown('run'),runIntent=!swimming&&runHeld&&!G.sneak&&!isPlayerStaggered(P,clock)&&il>0&&(!(normalCityCombat()||secretCombatScene())||MELEE.phase==='idle');
 const wantRun=permitFieldSprint(MELEE,{wanted:runIntent,held:runHeld});P.sprintWanted=wantRun;
 const ex=P.exhaust||0,cpen=P.coldPen||{sprintMul:1,staminaRecMul:1};
 const runSp=(9.4-1.9*ex-1.1*(1-normalizeStamina(MELEE.stamina))*ex)*cpen.sprintMul*(G.story.S.vit.wound==='Sprained'?.78:1);
 P.sprintCapacity=Math.max(4.8,runSp)*G.obsedia.slow;
 const fightPace=playerCombatPace(MELEE.phase,normalCityCombat(),secretCombatScene());
 const toxinPace=secretCombatScene()&&!rolling&&SECRET_RUNTIME?.state?.stage==='combat'?SECRET_RUNTIME.toxinState.movementMul:1;
 const sp=swimming?(zone(MAP)?.swimSpeed??3.2):(stepToPet?stepToPet[2]:rolling?(meleeConfig(MELEE).rollSpeed||7.8):(G.sneak?2.2:wantRun?Math.max(4.8,runSp):4.6)*G.obsedia.slow*fightPace)*staggerPace(P,clock)*toxinPace;
 const px0=P.x,pz0=P.z;
 const motor=playerMotorSlices({vx:P.vx,vz:P.vz,tx:rolling?0:ix*sp,tz:rolling?0:iz*sp,dt,clock,rollStart:P.rollStart,rollUntil:P.rollUntil,rollDx:P.rollDx,rollDz:P.rollDz,rollSpeed:meleeConfig(MELEE).rollSpeed||7.8});
 P.vx=motor.vx;P.vz=motor.vz;const v0=Math.hypot(P.vx,P.vz);
 // Integrate exact velocity over each simulation segment, then collide in
 // short realized-displacement slices so roll end cannot cut corners.
 for(const m of (shores[MAP]?.hunt?.held?[]:motor.slices)){
  if(caveCamera&&IN===9)moveCavePlayer(P,m.dx,m.dz,IX,IZ,.4);
  // Every ordinary interior shares the bounded swept solver. Keep the cave
  // height/path solver above; never change its special movement geometry.
  else if(MAP===0||IN>=0){const rx=IN>=0?(IN<3?Math.min(IRX,6.6):IRX):BOUND,rz=IN>=0?(IN<3?Math.min(IRZ,6.6):IRZ):BOUND,cx=IN>=0?IX:0,cz=IN>=0?IZ:0;moveStationPlayer(P,m.dx,m.dz,.4,sol,circ,cx-rx,cx+rx,cz-rz,cz+rz);}
  else if(MAP===7&&EXBASE){EXBASE.movePlayer(P,m.dx,m.dz,.4,sol,circ);}
 else if(MAP===10&&VILLAGE){VILLAGE.movePlayer(P,m.dx,m.dz,.4,sol,circ);}
  else{const count=Math.max(1,Math.ceil(Math.hypot(m.dx,m.dz)/.24));for(let i=0;i<count;i++){P.x+=m.dx/count;P.z+=m.dz/count;col(P,.4);}col(P,.4);}
 }
 if(secretCombatScene()&&!busy&&!open&&!G.open&&!isFainted()&&SECRET_AREA&&SECRET_RUNTIME?.state){
 // Roll through the torso only during its actual middle evade interval, not
 // merely because a roll button was pressed. The boss never deals hidden
 // collision damage; explicit attack geometry remains authoritative.
 const evade=rolling&&rollEvadesAt(P.rollStart,P.rollUntil,clock)&&Math.hypot(P.x-P.rollX,P.z-P.rollZ)>.25;
 separateSecretBody(P,SECRET_RUNTIME.state,{evading:evade,clampWorld:SECRET_AREA.col,before:{x:px0,z:pz0}});
 }
 if(IN>=0){P.x=Math.max(IX-IRX,Math.min(IX+IRX,P.x));P.z=Math.max(IZ-IRZ,Math.min(IZ+IRZ,P.z))}else if(MAP){const B=zone(MAP).bounds;P.x=Math.max(B.x0,Math.min(B.x1,P.x));P.z=Math.max(B.z0,Math.min(B.z1,P.z))}else{P.x=Math.max(-BOUND,Math.min(BOUND,P.x));P.z=Math.max(-BOUND,Math.min(BOUND,P.z))}
 if(dt>0){
  const dx=P.x-px0,dz=P.z-pz0;
  // Keep the exact endpoint velocity unless collision corrected a component.
  if(Math.abs(dx-motor.dx)>.0001)P.vx=dx/dt;
  if(Math.abs(dz-motor.dz)>.0001)P.vz=dz/dt;
  const v1=Math.hypot(P.vx,P.vz);if(v1>v0&&v1>0){const scv=v0/v1;P.vx*=scv;P.vz*=scv;}
 }
 P.sprinting=!!(wantRun&&!rolling&&Math.hypot(P.vx,P.vz)>Math.max(.5,4.6*G.obsedia.slow+.12));
 vitTick(dt);if(CITY?.collapsePoint&&MAP===2)CITY.collapsePoint.n=G.story.S.flags.cityUndergroundFound?'Climb down into the collapse':'Crumbling pavement';
 if(caveCamera&&!busy&&!open&&!G.open&&!G.story.S.flags.caveMusky&&Math.hypot(P.x-IX-CAVE_LAYOUT.spawn[0],P.z-IZ-CAVE_LAYOUT.spawn[1])>11){
  G.story.flag('caveMusky');G.mark();toast('Drifter: Hard to breathe down here… The air smells musky.');
 }
 if(shouldFallInCity(P,G.story.S.flags,{map:MAP,room:IN,blocked:busy||!!open||G.open||isFainted(),pursuit:G.pursuit()})){enterCityUnderground(true);return;}
 const fleeing=G.pursuit(),objects=IN>=0?IOB:MAP?(MAP==1?FOB:MAP===SECRET_MAP?[...SECRET_AREA.objects,...(SECRET_RUNTIME?.objects||[]),...(secretRewardVisible()?[secretRewardObject]:[])]:zone(MAP).objects):OB;
 // Cottage spawn overlaps the range of its exit and the explicit kitchen
 // table objective. Offer the known clue first; X can still select the exit.
 // Do not bias discovery elsewhere or when the assignment is not displayed.
 const roomTarget=MAP===0&&IN===9&&BQ==='cottage'&&!busy&&!open&&!G.open?G.objective()?.target:null;
 const preferred=roomObjectiveProp(roomTarget,objects,{map:MAP,room:IN,building:BQ});
 const focus=interactionFocus.update(objects,P,{scene:focusScene(),preferred,eligible:q=>barrierInspectionEligible(q,P,col)&&(!fleeing||q.t==='f')&&(!q.hiddenPassage||Math.hypot(P.x-q.x,P.z-q.z)<SECRET_ENTRY_RANGE)&&inQuarters(q.quarters,P.x-IX,P.z-IZ)});
 near=focus.target;let bd=Math.min(3,focus.distance);
 if(!busy&&!open&&!G.open)proficiency.travel(dt,IN<0&&ENV.exposure.wetFall>.15&&Math.hypot(P.vx,P.vz)>.5);
 if(!open && !approach && MAP===0 && !focus.manual){
   const f=G.story.S.flags;
   const caring=f.chapterOne && f.cityCall;
   for(const p of PALS){
     if(!palHere(p))continue;
     const care=caring && !f['checked'+p.n] && !(p.n==='Bimo' && G.story.S.bimoExp);
     const meal=G.mealPending(p.n);
     const meeting=IN===9 && (BQ==='shed'||BQ==='depot') && meetingLines(p.n,f);
     if(!care&&!meeting&&!meal)continue;
     const c=p.get().state,d=Math.hypot(c.x-P.x,c.z-P.z);
     if(d>=Math.min(care||meal?2.5:4.5,bd+(near?.pal||care||meal?0:1)))continue;
     const n=care?'Check on '+p.n:meal?'Feed '+p.n:meeting.inspect&&!meeting.collarOnly?'Pick up cat':'Approach '+palLabel(p);
     near={t:'g',pal:p,n};bd=d;
   }
 }
 if(rope)near=null;
 drawWorldPrompt(rope);
 if(open=='b'){bt+=dt*26;const m=window.__bmsg;$('tx').textContent=m.slice(0,bt|0);const c=$('wv'),g=c.getContext('2d');g.clearRect(0,0,300,44);g.strokeStyle='#6fae5a';g.beginPath();for(let x=0;x<300;x+=3){const a=Math.abs(Math.sin(x*.05+clock*6))*Math.min(1,bt/20)*18*Math.random();g.moveTo(x,22-a);g.lineTo(x,22+a)}g.stroke()}
 const VIT=G.story.S.vit;
 setH('dc','DISCOVERIES '+found.length+'/'+TOTAL+'<br><span style="font-size:18px;color:'+(VIT.food<.2?'#d9695a':'#b7aa8d')+'">FOOD '+vbar(VIT.food)+'</span> <span style="font-size:18px;color:'+(VIT.water<.2?'#d9695a':'#b7aa8d')+'">WATER '+vbar(VIT.water)+'</span>');
 const net=G.signal();setH('st','WNCORE NET<br><span class="net b'+net.bars+'" aria-label="Signal '+net.label+'">'+[1,2,3,4,5].map(i=>'<i'+(i<=net.bars?' class="on"':'')+'></i>').join('')+'</span> '+net.label);setH('wx',IN<0?wxIcon(WX.name,TOD.daylight<.45)+TOD.clockStr+moonHudIcon(ENV,TOD)+TOD.phase+' · '+WX.label:'')}
const dsq=Math.hypot,_look={fogHex:0,fogD:0,amb:[0,0,0],fogT:[0,0,0]},_ambOrigin={x:IX,z:IZ},_ambDuck={radio:false,broadcast:false,story:false,cine:false,encounter:false},_ambCtx={env:ENV,map:0,player:null,interiorOrigin:_ambOrigin,surface:'',air:null,riverDist:999,cityUrban:0,mastDist:999,muted:false,burst:false,duck:_ambDuck};
function anim(dt,t){
 const outd=IN<0,asp0=innerWidth/innerHeight,weatherPerspective=view>0||!!CINE?.firstPerson();
 const wxZoom=weatherPerspective||readableWorldZoom()===1?1:cam.zoom;
 // Do not register off-map and inactive interior lights in r187's
 // per-fragment light loops. Counts stay stable during day/night fades.
 for(const l of LT)if(l.pl)l.pl.visible=outd&&!l.dyn;
 beaconL.visible=outd&&MAP===0;pL.visible=MAP!==REEF_ID&&(outd||caveCamera);iL.visible=!outd&&!caveCamera;
 // weather & 24h cycle: state machine, rain, wind, lightning, daylight/twilight/night -> fog & lights
 const Zw=outd?zone(MAP):null;
 const shipCovered=!!Zw?.shelteredAt?.(P.x,P.z);
 const localLights=Zw?.environmentLights?LT.concat(Zw.environmentLights):LT;
 const simDt=worldClockRuns()&&G.ui.screen!=='map'?dt:0;
 if(outd)prepareExterior(T,ENV,MAP,MAP===0?(relayPower?.receiverZone??Zw):Zw,SPR,MAP===0?stationShells:undefined);
 // Use the shared quality and shelter contract. Land contact remains subtle
 // under cloud/storm/night and does not leak into enclosed or aquatic scenes.
 const grounded=outd&&!shipCovered&&!Zw?.underwater&&setCfg.qShadows;
 const groundingDebug=setCfg.dev&&globalThis.__CYGNUS_GROUNDING_REVIEW__===false;
 WX.update(simDt,t,{map:MAP,lampFactor:TOD.lampFactor,daylight:TOD.daylight,sunY:TOD.sunDir.y,cx:cp.x,cz:cp.z,hw:VH*asp0/wxZoom,hh:VH/wxZoom,ppu:innerHeight*ren.getPixelRatio()*wxZoom/(2*VH),out:outd&&!shipCovered,air:Zw&&Zw.air,lamps:localLights,
  persp:weatherPerspective?{cam,ppu:innerHeight*ren.getPixelRatio()/2,ground:!(MAP==3&&CLIFF.climb)}:null}); // one weather state, whichever camera is up

 // the 24h clock waits for the player: it stays at the opening dusk through the title screen and the arrival cinematic
 const oldHour=TOD.day*24+TOD.hour;
 TOD.update(simDt,WX);
 const newHour=TOD.day*24+TOD.hour;
 survivalClock(newHour-oldHour,Math.floor(newHour)!==Math.floor(oldHour));
 advanceSky(simDt,outd?selectSky(MAP,Zw):0,calm||!setCfg.fxSway);
 updateEnv(dt,t,{tod:TOD,wx:WX,map:MAP,player:P,room:IN,building:BQ,quality:setCfg,localShelter:shipCovered?{roof:1,lee:1}:MAP===1&&outd&&FST?.campAt(P.x,P.z)?CAMP_SHELTER:null});
 pu.uGroundingStrength.value.set(grounded&&!groundingDebug?(ENV.quality.tier>0?.44:.28):0,grounded&&!groundingDebug&&ENV.quality.tier>0?.34:0);
 updateGroundAir(T,simDt,ENV,MAP);
 steps.update(st===1?dt:0,MAP,IN);
 IMOOD.compute(dt,t,ENV,P,G?.story.S.flags);
 const look=TOD.mapLook(MAP,WX,_look);
 if(outd){const Z=zone(MAP),base=look?look.fogHex:(Z?Z.fog:FOG),fd=look?look.fogD:(Z?Z.fogD:FOGD0),w=WX.fogW;
  // Deepwood uses authored display-valued pixel assets in the existing linear output target.
  // Decode fog consistently with its local sky and surface lighting, not as a dark overlay.
  if(MAP===8||MAP===SECRET_MAP||isCoast(MAP))wxc.setHex(base,T.LinearSRGBColorSpace);else {wxc.set(base);restoreDayDisplayHex(wxc,base,naturalDayFromEnv(ENV,WX));}
  const ft=look?look.fogT:WX.fogT;
  wxc.r+=(ft[0]-wxc.r)*w+WX.flash*.07;wxc.g+=(ft[1]-wxc.g)*w+WX.flash*.085;wxc.b+=(ft[2]-wxc.b)*w+WX.flash*.11;
  sc.fog.color.copy(wxc);sc.background.copy(wxc);sc.fog.density=fd*WX.fogM;}
 if(MAP===BACKROOM_MAP){sc.background.set(0x554b30);sc.fog.color.set(0x554b30);sc.fog.density=.025;}
 else if(MAP===REEF_ID){const d=.4+.6*TOD.daylight;sc.background.setRGB(.035*d,.15*d,.22*d);sc.fog.color.copy(sc.background);sc.fog.density=.025;}
 else if(shipCovered){sc.background.set(0x0e171c);sc.fog.color.set(0x0e171c);sc.fog.density=.009;}
 LIGHT.updateLights(dt,t,{env:ENV,tod:TOD,wx:WX,map:MAP,outd,dl,hemi});
 if(MAP===SECRET_MAP&&SECRET_RUNTIME){
  const state=SECRET_RUNTIME.state,red=Math.max(0,Math.min(1,state?.red||0));
  // Map-local light for the standard-material creature/player and atmosphere.
  // Terrain and foliage own their native irradiance; do not multiply them
  // by another display-space grade. The mist retains contrast and the eye
  // witnesses emerge against red light, not an opaque screen tint.
  if(red>0){
   const final=state?.phase===3?Math.max(0,Math.min(1,state.stage==='transition'?state.progress??0:red)):0;
   wxc.setHex(0x5d4a50,T.LinearSRGBColorSpace);wxc.r+=(.35-wxc.r)*final;wxc.g+=(.16-wxc.g)*final;wxc.b+=(.21-wxc.b)*final;
   sc.fog.color.lerp(wxc,red*(.55+.19*final));sc.background.copy(sc.fog.color);
   wxc.setHex(0xd37572);dl.color.lerp(wxc,red*(.47+.15*final));dl.intensity*=1-.15*red;
   wxc.setHex(0x967a89);hemi.color.lerp(wxc,red*.35);hemi.intensity*=1-.10*red;
  }
 }
 const cameraRight=cam.matrixWorld.elements;
 if(outd)uDaySprite.value.set(...daylightSpriteState(TOD,ENV,WX,cameraRight,MAP));else uDaySprite.value.set(0,0,0,0);
 const sprAmb=outd?look.amb:AMB;
 const wild=[sprAmb[0]*WX.amb[0]+WX.flash*.55,sprAmb[1]*WX.amb[1]+WX.flash*.58,sprAmb[2]*WX.amb[2]+WX.flash*.66];
 const livePals=PALS.filter(palHere).map(p=>p.get().state);
 uGlassDay.value=Math.max(0,Math.min(1,1-TOD.lampFactor));uGlassSky.value.setHex(TOD.skyHex);
 CRIT.forEach((c,i)=>{if(!c)return;c.setVisible(outd&&MAP==i);if(outd&&MAP==i)c.update(t,dt,{P,pals:livePals,climate:moisture.state(i)?.climate,tier:ENV.quality.tier,disturbance:moisture.state(i)?.disturbance,name:WX.name,black:WX.black,storm:ENV.wx.storm,rain:WX.rain,wet:WX.wet,wind:WX.windNow,wdx:WX.wdx,wdz:WX.wdz,flash:WX.flash,shade:LGT.shade,shadows:setCfg.qShadows,hush:i==0&&wrong>.35,tint:wild,lampFactor:TOD.lampFactor})});
 const effWind=(calm||!setCfg.fxSway)?0:ENV.wind.speed;
 relayPower?.update({visible:MAP===0&&outd,dt:simDt,env:ENV,wet:WX.wet,reduced:calm||!setCfg.fxSway||baseMotion.matches||document.hidden});
 STORM.update(dt,t,{env:ENV,map:MAP,out:outd&&!shipCovered,view:weatherPerspective?1:view,cam,cp,P,hw:VH*asp0/wxZoom,hh:VH/wxZoom,ppu:innerHeight*ren.getPixelRatio()*wxZoom/(2*VH),persp:weatherPerspective?{cam,ppu:innerHeight*ren.getPixelRatio()/2,ground:!(MAP==3&&CLIFF.climb)}:null,calm,rain:setCfg.fxRain,sway:setCfg.fxSway,dens:setCfg.qWeather,flashes:setCfg.fxFlash,spr:SPR,sol,circ,zone:Zw});
 INT.update(t,IMOOD,G?.story.S.flags,FXK.rn>0&&setCfg.fxRain&&!calm&&setCfg.qWeather>0);BI.update(t,IMOOD,G?.story.S.flags,P,FXK.rn>0&&setCfg.fxRain&&!calm&&setCfg.qWeather>0,calm||!setCfg.fxSway,{cinematic:caveCamera&&caveRevealFrame(caveShot).perspective,camera:cam,dt,paused:busy||open||G.open||caveShot>=0,onCreatureCue:caveCreatureCue});if(MAP==1&&FST)FST.update(t,TOD,G?.story.S);if(MAP==2&&CITY&&outd)CITY.update(t,dt,P,{blackout:ENEMIES.blackout,camPos:cam.position,view,behind:behindYou,fog:sc.fog.color,rain:WX.rain,flash:WX.flash,cloud:WX.cloud,black:WX.black,starlight:WX.starlight,tod:TOD,qualityTier:ENV.quality.tier});if(MAP==3)CLIFF.update(t,cam.position,sc.fog.color,WX,TOD,ENV.worldLight);if(MAP==4)FIELD.update(t,cam.position,sc.fog.color,WX,P,TOD,setCfg.qShadows,ENV.worldLight);if(MAP==5&&RR&&IN<0)RR.update(t,cam.position,sc.fog.color,WX,P,TOD,setCfg.qShadows,ENV.worldLight);if(MAP==6&&EMB)EMB.update(t,cam.position,WX,TOD,sc.fog.color,{shadows:setCfg.qShadows,specialSky:ENV.events.length>0,worldLight:ENV.worldLight});if(MAP==7&&EXBASE&&IN<0)EXBASE.update(t,cam.position,WX,TOD,sc.fog.color,{hemi,dl,dt:simDt,reducedMotion:calm||!setCfg.fxSway||baseMotion.matches,shadows:setCfg.qShadows,specialSky:ENV.events.length>0,qualityTier:ENV.quality.tier,rainFx:FXK.rn>0&&setCfg.fxRain&&!calm,rainDensity:setCfg.qWeather});if(MAP==10&&VILLAGE&&IN<0)VILLAGE.update(t,cam.position,WX,TOD,sc.fog.color,{hemi,dl,dt:simDt,reducedMotion:calm||!setCfg.fxSway||baseMotion.matches,shadows:setCfg.qShadows,specialSky:ENV.events.length>0,qualityTier:ENV.quality.tier,meadowVista:view>0,playerPos:P,worldLight:ENV.worldLight});
 if(MAP===SECRET_MAP&&SECRET_AREA&&outd)SECRET_AREA.update(t,cam.position,WX,TOD,sc.fog.color,{shadows:setCfg.qShadows,sway:!calm&&setCfg.fxSway,player:P,dt,camera:cam,storm:ENV.wx.storm,climate:moisture.state(SECRET_MAP)?.climate,worldLight:ENV.worldLight});
 tideSound.listen(outd&&!busy?MAP:0,!!Zw?.hunt?.active);
 if(MAP===BACKROOM_MAP&&outd)Zw.update(t,cam.position,P,calm||!setCfg.fxSway||baseMotion.matches);
 if(isCoast(MAP)&&outd)Zw.update(t,cam.position,WX,TOD,sc.fog.color,P,
   busy||open||G.open||CINE||isFainted()||document.hidden?0:simDt,
   Math.hypot(P.x-P.rollX,P.z-P.rollZ)>.25&&rollEvadesAt(P.rollStart,P.rollUntil,clock),setCfg.qShadows,calm||!setCfg.fxSway||baseMotion.matches,ENV.worldLight);
 updateReefControl();
 if(MAP===8&&DEEPWOOD&&outd)DEEPWOOD.update(t,cam.position,WX,TOD,sc.fog.color,{shadows:setCfg.qShadows,specialSky:ENV.events.length>0,sway:!calm&&setCfg.fxSway,player:P,pals:livePals,dt,story:G?.story.S,camera:cam,storm:ENV.wx.storm,climate:moisture.state(8)?.climate,worldLight:ENV.worldLight});
 GRASS.update(t,MAP==0&&IN<0,P,effWind,(look.amb[0]/AMB0[0])*WX.amb[0]*(1-.08*WX.wet),(look.amb[1]/AMB0[1])*WX.amb[1]*(1-.08*WX.wet),(look.amb[2]/AMB0[2])*WX.amb[2]*(1-.08*WX.wet),ENV.wind.dirx,ENV.wind.dirz);
 // signal bursts + proximity to the mast
 const dm=IN>=0?6:dsq(P.x-bs.x,P.z-bs.z);let base=MAP==2&&IN<0?CITY.wrong(P):.1*sm(16,5,dm);burstT-=dt;if(burstT<0){burstU=.5;burstT=22+Math.random()*30}burstU=Math.max(0,burstU-dt);
 wrong+=((base+(burstU>0?.8*Math.min(1,burstU*3):0))-wrong)*Math.min(1,dt*8);pu.wrong.value=(MAP===BACKROOM_MAP||MAP===REEF_ID||calm||!setCfg.fxGlitch)?0:wrong;pu.time.value=t;
 pu.uDay.value=TOD.daylight;pu.uTwil.value=TOD.twilight;
 if(MAP===BACKROOM_MAP){pu.dark.value=0;pu.uDay.value=.8;pu.uTwil.value=0;}
 else if(MAP===REEF_ID){pu.dark.value=.035;}
 else if(outd){const dk=outdoorDarkness(ENV,TOD.daylight);pu.dark.value+=(dk-pu.dark.value)*Math.min(1,dt*3)}
 pu.kg.value=FXK.kg;pu.kt.value=FXK.kt*((MAP===SECRET_MAP||MAP===REEF_ID)?.32:1); // broad scenic clearing needs the native depth cue, not an exaggerated tilt-shift smear
 const lampK=TOD.lampFactor;
 const on=burstU>0?Math.random()<.4:Math.sin(t*2.4)>-.1;
 beaconLT.cur+=((on?1:.05)*Math.max(.35,lampK)-beaconLT.cur)*Math.min(1,dt*9);beaconL.intensity=(on?1.6:.1)*lampK;bs.beacon.material.opacity=(on?1:.08)*(.35+.65*lampK);bs.beacon.scale.setScalar(on?2.6+Math.sin(t*3)*.3:1.2);
 const reflActive=livePuddles();
 PUD.update(WX,0,rt.width,rt.height,reflActive,TOD,sc.fog.color);
 LGT.update(t,dt,{vis:outd&&MAP==0,WX,tod:TOD,env:ENV,envManaged:true,bOn:on,shadows:setCfg.qShadows,halos:setCfg.qHalos,ground:MAP==1&&FST&&FST.ground?FST.ground:MAP>1?zone(MAP).ground:ground,outer:MAP==0?OUTER:null});psh.material.opacity=outd?.82*LGT.shade:.88;
 const wxGlow=1+.08*WX.scatter+.05*WX.cloud;for(const g of GL){if(g.s===bs.beacon)continue;g.s.visible=setCfg.qHalos&&lampK>.03;g.s.material.opacity=Math.min(.46,g.I*.55*wxGlow*lampK*(.88+.12*Math.sin(t*3+g.ph)+(Math.random()<.01?-.25:0)))}
 backroomHum.update(st===1&&MAP===BACKROOM_MAP&&!busy&&!muted&&!document.hidden,t);
 if(aud.env){_ambDuck.radio=!!G?.radio?.isOpen;_ambDuck.broadcast=open=='b';_ambDuck.story=open=='s';_ambDuck.cine=!!CINE;_ambDuck.encounter=isTide(MAP)?shores[MAP].hunt.active:MAP===SECRET_MAP&&!!SECRET_RUNTIME?.active;_ambCtx.map=MAP;_ambCtx.player=P;_ambCtx.surface=surface();_ambCtx.air=Zw&&Zw.air;_ambCtx.riverDist=MAP==1&&FST?FST.riverDist(P.x,P.z):999;_ambCtx.cityUrban=MAP==2&&CITY?CITY.urban:0;_ambCtx.mastDist=dm;_ambCtx.muted=muted||MAP===BACKROOM_MAP;_ambCtx.cave=IN===9&&BQ===CITY_UNDERGROUND_ID;_ambCtx.caveRightX=cam.matrixWorld.elements[0];_ambCtx.caveRightZ=cam.matrixWorld.elements[2];_ambCtx.withdrawalScope=ambientScope();_ambCtx.withdrawalBlocked=(!!G?.ui?.screen&&G.ui.screen!=='inspect')||document.hidden;_ambCtx.burst=burstU>0;aud.env.update(dt,t,_ambCtx)}
 const mv=Math.hypot(P.vx,P.vz),run=!!P.sprinting&&mv>.5,runAllowed=!isPlayerStaggered(P,clock)&&(!normalCityCombat()||MELEE.phase==='idle')&&P.rollUntil<=clock;
 let action=null;
 if(P.rollUntil>clock&&PSPR.has('rolling'))action={an:'rolling',fr:Math.min(7,Math.floor((clock-P.rollStart)/Math.max(.01,P.rollUntil-P.rollStart)*8))};
 else if(P.swingUntil>clock){const cfg=meleeConfig(MELEE),spec=cfg[MELEE.tier]||cfg.quick;let af;
  if(normalCityCombat())af=MELEE.phase==='windup'?Math.min(1,Math.floor(MELEE.phaseT/spec.windup*2)):MELEE.phase==='active'?2+Math.min(1,Math.floor(MELEE.phaseT/spec.active*2)):4+Math.min(1,Math.floor(MELEE.phaseT/spec.recovery*2));
  else af=Math.min(5,Math.floor((clock-P.swingStart)*9));action={an:'swinging',fr:af};
 }else if(P.resting&&mv<.25)action={an:'resting',fr:Math.floor(t*3)%6};
 else if(MAP==3&&CLIFF.climb)action={an:P.slide?'sliding':'climbing',fr:P.slide?Math.floor(t*10)%8:(Math.floor(-CLIFF.climb.y/.42)%8+8)%8};
 const gait=DRIFTER_MOTION.step({x:P.x,z:P.z,scene:focusScene(),dt,speed:mv,action,runWanted:!!P.sprintWanted,runAllowed,sneak:G.sneak,sprintCapacity:P.sprintCapacity,walkCapacity:4.6*G.obsedia.slow});
 let {an,fr,bob}=gait;for(let i=0;i<gait.contacts;i++)footstep(an==='running',G.sneak);
 crouch=Math.max(0,Math.min(1,crouch+(G.sneak?1:-1)*dt*6));
 let pose=null, pairView=null,contactRig=null,pairedFinish=null;
 const poseScale=IN>=0?1.4:1, poseHeight=PH*poseScale;
 const actor={x:P.x,y:shuElev(P.x,P.z)+poseHeight*.5,z:P.z};
 const right=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,0);
 const up=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,1);
 let gestureFrame=-1, gestureAction=motion?.action, target=null;
 if(motion?.pair){
  const m=motion, sample=samplePairedLift(m.pair,clock);
  if(sample?.done){
   motion=null;closeP(true);pairedFinish=sample.finish;
  }else if(sample){
   const ground=m.pair.ground,baseArt=m.pairedArt;
   const reaction=shuPickupReaction({phase:m.pair.phase,amount:sample.amount,holdAge:Math.max(0,clock-m.pair.started-1.5)});
   const art=SHU?.carryArt?.(reaction)||baseArt;
   // Use the actual native crouched frame's opaque center, including its
   // billboard's own transparent margin, as the initial contact socket.
   const off=baseArt.planeOffsetY*poseScale;
   const worldTarget={x:ground.x+up.x*off,y:ground.y+baseArt.groundFrameY*poseScale+up.y*off,z:ground.z+up.z*off};
   const groundCenter=projectContact(worldTarget,actor,right,up,poseHeight);
   const artWidth=art.width*98/PH,artHeight=art.height*98/PH;
   // Hands close on the upper body while the cat is still crouched on the
   // floor. Weight transfer then raises the entire observed silhouette to
   // the resolved two-hand socket, continuously from its real ground pose.
   target={x:groundCenter.x,y:groundCenter.y-(baseArt.height*98/PH)*.26};
   gestureAction=sample.action;gestureFrame=sample.frame;
   contactRig=interactionPoseRig(P.dr,gestureAction,gestureFrame,target);
   const mirror=P.dr>4,w=contactRig.carryWeight,grip=contactRig.gripCenter;
   const dynOff=art.planeOffsetY*poseScale;
   const dynamicGround={x:ground.x+up.x*dynOff,y:ground.y+art.groundFrameY*poseScale+up.y*dynOff,z:ground.z+up.z*dynOff};
   const dynamicCenter=projectContact(dynamicGround,actor,right,up,poseHeight);
   const bellyX=(art.bellyOffsetX??0)*98/PH*(mirror?-1:1),bellyY=(art.bellyOffsetY??0)*98/PH;
   const center={x:dynamicCenter.x+(grip.x+bellyX-dynamicCenter.x)*w,y:dynamicCenter.y+(grip.y+bellyY-dynamicCenter.y)*w};
   const fits=Math.abs(center.x)+artWidth/2<=48&&center.y-artHeight/2>=1&&center.y+artHeight/2<=97;
   // Early lift may extend beyond the 98px actor canvas. Render its own
   // native cropped sprite at that exact attachment point until it fits;
   // composition between the two support arms then takes over with no jump.
   const socket=socketWorld(center,actor,right,up,poseHeight);
   const normal=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,2);
   const depth=((worldTarget.x-actor.x)*normal.x+(worldTarget.y-actor.y)*normal.y+(worldTarget.z-actor.z)*normal.z)*(1-w);
   const world={x:socket.x+normal.x*depth,y:socket.y+normal.y*depth,z:socket.z+normal.z*depth};
   pairView={ground,mirror,weight:w,airborne:w>0,composited:w>0&&fits,world,reaction,
    art:{image:art.image,width:artWidth,height:artHeight,mirror,offsetX:center.x-grip.x,offsetY:center.y-grip.y}};
   if(sample.ready)m.onHeld?.();
  }
 }else if(motion){
  if(motion.action==='greeting'){
   const p=PALS.find(q=>q.n===motion.pet);
   if(!greetingSafe(p,{active:true})||motion.scene!==focusScene()||P.dr!==motion.greetingDir||clock-motion.start>=GREETING_SECONDS[motion.pet])motion=null;
   gestureAction=motion?.action;gestureFrame=-1;
  }else if(motion.action==='receiver'){
   if(open||(G.open&&G.ui.screen!=='receiver')||busy||CINE||isFainted()||isPlayerStaggered(P,clock)||MELEE.phase!=='idle'||an!=='idle'){motion=null;document.dispatchEvent(new CustomEvent('cygnus:receiver-ready'));}
   else if(motion.receiverPhase==='draw'&&clock-motion.start>=RECEIVER_DRAW){motion.receiverPhase='read';motion.start=clock;document.dispatchEvent(new CustomEvent('cygnus:receiver-ready'));}
   else if(motion.receiverPhase==='stow'&&clock-motion.start>=RECEIVER_STOW)motion=null;
   gestureAction=motion?.action;gestureFrame=-1;
  }else if(motion.action==='look'){
   // No arms or fake object while reading. The normal idle sprite stays
   // planted and turns toward the authored prop for the duration of the view.
   if(!G.open&&!open&&clock-motion.start>.65)motion=null;
  }else{
   gestureFrame=poseAt(motion.action,clock-motion.start);
   if(gestureFrame<0)motion=null;
   else if(motion.target){
    let worldTarget=motion.target;
    if(motion.action==='pet'&&motion.pet){
     const pal=PALS.find(q=>q.n===motion.pet)?.get(),c=pal?.state;
     const h=pal?.petSocket?.(P,Math.round((camAz-AZ0)/(Math.PI/4)),clock-motion.start);
     if(c&&h){
      const u=h.planeOffsetX*poseScale,v=h.planeOffsetY*poseScale;
      worldTarget={x:c.x+right.x*u+up.x*v,y:shuElev(c.x,c.z)+h.frameY*poseScale+right.y*u+up.y*v,z:c.z+right.z*u+up.z*v};
     }
    }
    target=projectContact(worldTarget,actor,right,up,poseHeight);
    contactRig=interactionPoseRig(P.dr,motion.action,gestureFrame,target);
   }
  }
 }
 if(an==='idle'||an==='walking'||pairView){
   if(motion&&gestureFrame>=0)pose=poseTexture(T,FR.idle[P.dr][0],P.dr,gestureAction,gestureFrame,target,pairView?.composited?pairView.art:null);
   else if(crouch>.12&&!pairView){
     const walking=an==='walking'&&crouch>.8;
     pose=poseTexture(T,FR.idle[P.dr][0],P.dr,walking?'sneak':'crouch',walking?fr:Math.round(crouch*4));
   }
 }
 const fa=FR[an][P.dr];
 if(rainGlance>=0){
   const age=clock-rainGlance, rf=poseAt('lookUp',age);
   const step=rainGlanceCue(age,rainGlanceSpoken,rainGlanceContext());
   if(rf<0||step==='cancel'||an!=='idle'||pose)rainGlance=-1;
   else{
     pose=poseTexture(T,fa[fr%fa.length],P.dr,'lookUp',calm?3:rf);
     if(step==='speak'){
       rainGlanceSpoken=true;
       // Never displace an authored remark or urgent warning while looking up.
       if(!fieldMessageBusy())toast(rainGlanceLine);
     }
   }
 }
 let rawtex=pose||PSPR.windFrame(fa[fr%fa.length],an,STORM.playerWind,ENV.wind,cam,t,G.story.S.vit.wetness);
 // Dedicated armed keyframes turn the painted torso and sweep the rigid
 // iron across it, rather than attaching it to a forward bare-hand shove.
 const handlingPickup=!!pickupVisual&&pickupVisual.gesture===motion&&MELEE.phase==='idle';
 const weaponId=handlingPickup?null:MELEE.phase==='idle'?meleeWeapon():MELEE.weaponId,mcfg=meleeConfig(MELEE),mHeavy=MELEE.tier==='heavy';
 const visualAge=meleeVisualAge(clock-P.swingStart,mcfg[MELEE.tier]||mcfg.quick,MELEE_CFG[MELEE.tier]||MELEE_CFG.quick);
 const armedMotion=!!weaponId&&!pose&&!CINE&&(an==='swinging'||(MELEE.phase==='charge'&&an==='idle'))
  ?crowbarSwingPose(P.dr,visualAge,mHeavy,MELEE.phase==='charge'?MELEE.chargeT*MELEE_CFG.holdThreshold/mcfg.holdThreshold:null):null;
 if(armedMotion)rawtex=FR[armedMotion.state][armedMotion.dir][armedMotion.frame];
 let dtex=rawtex&&weaponId&&!pose&&!CINE&&['idle','walking','running','swinging'].includes(an)
   ?armedMotion?PSPR.crowbarFrame(rawtex,armedMotion.state,armedMotion.dir,armedMotion.frame,armedMotion.weapon,weaponId)
      :PSPR.crowbarFrame(rawtex,an,P.dr,fr%fa.length,null,weaponId):rawtex;
 // New atlas never changes collision, stamina, attack timing, or dynamic targets.
 const b8Input={outfit:PSPR.outfit,dir:P.dr,an,phase:gait.phase,fr,crouch,clock,rollStart:P.rollStart,rollUntil:P.rollUntil,
  weaponId,meleePhase:MELEE.phase,meleeTier:MELEE.tier,visualAge,gestureAction:motion?.action,gestureAge:motion?clock-motion.start:0,
  receiverPhase:motion?.receiverPhase,pet:motion?.pet,target,allowTargetPose:!!target,
  staggered:isPlayerStaggered(P,clock),staggerAge:clock-P.staggerStart,staggerDuration:P.staggerUntil-P.staggerStart,
  cinematic:!!CINE,unsupported:!!pairView||rainGlance>=0||motion?.action==='look'||
   (!!pickupVisual&&pickupVisual.gesture===motion&&(pickupVisual.renderer==='legacy'||!B8.canPickupTarget(motion.action,P.dr,target)))};
 let b8tex=null;
 if(motion?.action==='greeting'&&an==='idle'&&!CINE)b8tex=B8.greetingFrame(motion.greetingKey,P.dr,clock-motion.start);
 else if(!motion||motion.action!=='greeting')b8tex=B8.frame(b8Input);
 if(b8tex)dtex=b8tex;
 const b8Meta=b8tex?.userData?.b8??null;
 lastB8Meta=b8Meta;
 const armedFrame=!b8Meta&&!!dtex?.userData?.crowbar;
 const armedAspect=armedFrame?dtex.image.width/dtex.image.height:PSPR.aspectOf(an);
 const weaponShadowWidth=armedFrame?armedAspect/PSPR.aspectOf(an):1;
 if(dtex&&pmat.map!==dtex){pmat.map=pmat.emissiveMap=dtex;pmat.needsUpdate=true}
 updateDrifterLight();
 if(MAP===BACKROOM_MAP){pmat.color.setRGB(.93,.90,.72);pmat.emissive.setHex(0x262317);pmat.emissiveIntensity=.68;}
 else if(shipCovered){
  // A ship deck is a separate map for navigation, but light cannot treat a
  // sealed room as open sky. Windowed bridge receives the real aperture field.
  const w=Zw?.bridgeLight?.sample(P.x-Zw.O,.9,P.z-Zw.O), k=w?.strength??0,c=w?.color??[1,1,1];
  const mood=Zw?.interiorLighting?.sample(P.x-Zw.O,P.z-Zw.O);
  if(mood){pmat.color.multiplyScalar(Math.max(.66,Math.min(.96,mood.level+.26)));pmat.color.r*=1+.11*mood.warm;pmat.color.b*=1-.12*mood.warm;}
  else pmat.color.multiplyScalar(.80);
  pmat.color.r*=1+.45*k*c[0];pmat.color.g*=1+.45*k*c[1];pmat.color.b*=1+.45*k*c[2];
 }
 IMOOD.applyScene(dt,ENV,_imoodRefs);
 const low=view>0,artRoom=IN===9&&!caveCamera,artActor=low||secretCombatScene();ps.material=artRoom?imat:artActor?cmat:pmat;
 if(artRoom){roomActorColor.setHex(BI.layout(BQ)?.tint??0xffffff);applyInteriorActorMaterial(imat,roomActorColor.toArray(),IMOOD.mood.spriteTintMul,pmat.map,IMOOD.state.windowLight);}
 if(artActor&&!artRoom){ // native painted light for low shots and the fixed-angle duel, preserving the sprite's own colour and silhouette
  cmat.map=cmat.emissiveMap=pmat.map; // dims with the sky, but less than the scenery so the drifter stays readable
  const lit=i=>1-(1-WX.amb[i])*.35+WX.flash*.2;const cmMul=MAP==6?(.95+.40*TOD.daylight+.14*TOD.twilight):(.92+.48*TOD.daylight+.14*TOD.twilight);cmat.emissive.setRGB(.847*lit(0)*cmMul,.831*lit(1)*cmMul,.816*lit(2)*cmMul);if(MAP===BACKROOM_MAP)cmat.emissive.setRGB(.85,.79,.62)}
 if(outd&&!shipCovered&&MAP!==BACKROOM_MAP&&MAP!==26&&!CINE&&!secretCombatScene()&&outdoorActorState){outdoorActorLight.update(outdoorActorState,pmat.map,MAP===10?zone(MAP)?.ground?.material?.uniforms:null);ps.material=outdoorActorLight.material;}
 const hang=MAP==3&&CLIFF.climb;const IS=IN>=0?1.4:1;const b8geo=b8Meta?b8Geometry(b8Meta,PH,IS):null;const aspRatio=(armedFrame?armedAspect:pose?1:PSPR.aspectOf(an))/(64/96);ps.scale.set(b8geo?.scaleX??IS*aspRatio,b8geo?.scaleY??IS,1);const EL=caveCamera?caveFloorHeight(P.x-IX,P.z-IZ):shuElev(P.x,P.z);const shv=shiverOffset(t,P.shiver||0,calm||!setCfg.fxSway);ps.position.set(P.x+((contactRig||b8geo)?0:shv.dx),(b8geo?.centerY??PH*IS/2)+((contactRig||b8geo)?0:bob+shv.dy)+EL,P.z);psh.position.set(P.x,.035+EL,P.z);psh.scale.set((1+Math.min(.18,mv*.025))*IS*(IN>=0?.68:1),IS*(IN>=0?.72:1),1);pL.position.set(P.x,2+(caveCamera||MAP===8||MAP===10||MAP===SECRET_MAP?EL:0),P.z);EXP_FX.update(dt,ENV.wind);
 // Unified key-light shadow angle, strength, and post-shader sun-side falloff from ENV.key
 const LS=LIGHT.updateFrame(dt,t,{env:ENV,tod:TOD,wx:WX,outd,hang,cam,pu}),castStr=LS.castStr,mapShAng2=LS.shadowAng2;
 pls.visible=setCfg.qShadows&&!shipCovered&&!hang&&IN<0&&(!CINE||psh.visible)&&castStr>.01; // during the arrival cinematic the cast shadow shows once the drifter is on the ground
 pls.material.map=pmat.map;pls.geometry=b8ShadowGeometry(b8Meta);pls.scale.x=b8Meta?1:weaponShadowWidth;
 pls.material.opacity=outd?.44*castStr:0;
 pls.material.color.setRGB(TOD.shadowRGB[0]/255,TOD.shadowRGB[1]/255,TOD.shadowRGB[2]/255);
 pls.position.set(P.x,.05+EL,P.z);
 pls.rotation.y=mapShAng2-Math.PI/2;
 const castLen=ENV.events.length?TOD.legacyShadowLenMul:TOD.shadowLenMul;
 relayPower?.updateShadow(setCfg.qShadows&&ENV.quality.tier>0&&outd&&MAP===0,LS,TOD,castLen);
 pls.scale.z=Math.max(.85,Math.min(2.35+1.65*LS.dayContrast,1.25*castLen));
 // Up to 3 additional practical-light cast shadows (4x realistic multi-source shadows near lamps/buildings)
 _nearL[0].s=_nearL[1].s=_nearL[2].s=0;_nearL[0].l=_nearL[1].l=_nearL[2].l=null;
 const extraOn=setCfg.qShadows&&!hang&&IN<0&&!CINE&&lampK>.06;
 if(extraOn){
  for(let i=0;i<localLights.length;i++){
   const L=localLights[i];if((L.renderI??(L.dyn?L.cur:L.I)??1)<=0)continue;
   if(!lightVisible(L,P.x,P.z,EL+1.0))continue;
   const dx=P.x-L.x,dz=P.z-L.z,d=Math.hypot(dx,dz),R=(L.occlusion?practicalRadius(L):L.R||15)*.95;
   if(d<.22||d>=R)continue;
   const fall=1-d/R,sc0=fall*fall*(L.renderI??((L.I??1)*(L.dyn?L.cur:(L.fm??1))*lampK));
   if(sc0<=_nearL[2].s)continue;
   if(sc0>_nearL[0].s){_nearL[2].l=_nearL[1].l;_nearL[2].d=_nearL[1].d;_nearL[2].s=_nearL[1].s;_nearL[1].l=_nearL[0].l;_nearL[1].d=_nearL[0].d;_nearL[1].s=_nearL[0].s;_nearL[0].l=L;_nearL[0].d=d;_nearL[0].s=sc0}
   else if(sc0>_nearL[1].s){_nearL[2].l=_nearL[1].l;_nearL[2].d=_nearL[1].d;_nearL[2].s=_nearL[1].s;_nearL[1].l=L;_nearL[1].d=d;_nearL[1].s=sc0}
   else{_nearL[2].l=L;_nearL[2].d=d;_nearL[2].s=sc0}
  }
 }
 for(let i=0;i<3;i++){
  const m=plsExtra[i],hit=_nearL[i];
  if(!extraOn||!hit.l||hit.s<.04){m.visible=false;continue}
  const L=hit.l,dx=P.x-L.x,dz=P.z-L.z,ly=Math.max(1.8,(L.y??2.6)-EL);
  const op=Math.min(.36,hit.s*.44);
  if(op<.025){m.visible=false;continue}
  m.visible=true;m.material.map=pmat.map;m.material.opacity=op;m.geometry=b8ShadowGeometry(b8Meta);m.scale.x=b8Meta?1:weaponShadowWidth;
  m.material.color.setRGB(TOD.shadowRGB[0]/255,TOD.shadowRGB[1]/255,TOD.shadowRGB[2]/255);
  m.position.set(P.x,.048+EL+i*.001,P.z);
  m.rotation.y=Math.atan2(-dz,dx)-Math.PI/2;
  m.scale.z=Math.max(.75,Math.min(2.45,.78+(hit.d/ly)*.56));
 }
 {const pz=outd&&MAP>=3?zone(MAP):null,ex=pz&&!hang&&!(MAP==3&&CLIFF.climb)?pz.shadowCasters:null; // the low-camera maps hand over their own foliage and rocks
 SSH.update(dt,{on:setCfg.qShadows&&outd&&(MAP<=2&&!(view>0)||!!ex),SPR:MAP<=2?SPR:[],extra:ex,extraMax:14,P,strength:castStr,ang:mapShAng2,lenMul:castLen,sunShade:LS.dayContrast,shadowRGB:TOD.shadowRGB,t,wind:effWind,wdx:WX.wdx,wdz:WX.wdz})}
 psh.visible=!hang;const sw=hang?CLIFF.sway():null; // sideways swing on the rope
 if(hang){ps.position.set(CLIFF.hang.x+sw.x,PH/2+hang.y-.6,CLIFF.hang.z);pL.position.set(CLIFF.hang.x+sw.x,hang.y+1,CLIFF.hang.z-1.5)}
 // camera: follow + headroom, frame the mast near the station
 const fz=sm(24,10,dm)*3.2/.816+BIAS;const tx=caveCamera?P.x-ICX+(P.hx||0)*.7:IN>=0?IX-ICX:P.x-fz,tz=caveCamera?P.z-ICZ+(P.hz||0)*.7:IN>=0?IZ-ICZ:P.z-fz;
 updateShipCameraScale(dt);
 const followZoom=1+(readableWorldZoom()-1)*(caveCamera?1-caveRevealZoom:1),focus=worldZoomFocus(tx,tz,P,followZoom);
 const nextFocusScene=focusScene();
 if(followZoom>1&&nextFocusScene!==zoomFocusScene){cp.x=focus.x;cp.z=focus.z;}
 else{cp.x+=(focus.x-cp.x)*Math.min(1,dt*4);cp.z+=(focus.z-cp.z)*Math.min(1,dt*4);}
 zoomFocusScene=nextFocusScene;
 if(!!hang!==wasHang){wasHang=!!hang;dip=1} // fade in on the new shot
 const wantView=MAP===10&&IN<0&&VILLAGE&&resolveMeadowVista(P,view>0,VILLAGE.meadowCameraPhase)?1:lowCamera(MAP)&&IN<0?1:MAP==2&&CITY&&IN<0?CITY.view(P,view):0;
 if(wantView!==view||dip>0){dip=Math.max(0,Math.min(1,dip+(wantView!==view?dt*5:-dt*3.4)));
  if(dip>=1&&wantView!==view){view=wantView;cp.x=P.x-BIAS;cp.z=P.z-BIAS}
  veil.style.opacity=dip}
 if(isFainted())veil.style.opacity=+setCfg.fxSway*.92*Math.min(1,(P.faintUntil-clock)*1.8,(4-P.faintUntil+clock)*2.8);
 else if(P.faintUntil){P.faintUntil=0;if(!dip)veil.style.opacity=0;}
 ps.visible=psh.visible||!!hang;if(CINE)CINE.update(dt);
 aud.score?.update(MAP!==SECRET_MAP&&MAP!==BACKROOM_MAP&&G.pursuit()&&!G.story.S.flags.treeLine&&!G.open&&!open&&!busy,!muted&&VOL_BUS.music>0);
 advanceCaveReveal(dt);frameMeeting(dt);aim(dt);const introPOV=CINE?.applyCamera()||false;if(MAP===10&&IN<0&&view>0){villageVistaSky??=makeArrivalSky();villageVistaSky.show(cam,t);}else villageVistaSky?.hide();if(MAP!==BACKROOM_MAP&&MAP!==REEF_ID)STORM.applyShake(cam,view>0||introPOV);if(!introPOV)thinkFx.reframe({active:G.ui.screen==='thinkthunk',calm:calm||!setCfg.fxSway||matchMedia('(prefers-reduced-motion: reduce)').matches,dt,cam,sprite:ps,width:innerWidth,height:innerHeight,root:$('sui')});
 if(MAP===BACKROOM_MAP&&zone(MAP)?.insideActor)ps.visible=false;
 if(MAP===REEF_ID){ps.visible=psh.visible=pls.visible=false;for(const m of plsExtra)m.visible=false;ps.position.y=zone(MAP)?.swimmerY??6.5;}
 ps.quaternion.copy(cam.quaternion);if(sw)ps.rotateZ(sw.tilt);
 updatePickupVisual({pose,b8Meta,contactRig,actor,right,up,poseHeight,an});
 // Poison is a bounded visual stumble, not an altered input axis or a
 // moving hitbox. Reduced-motion players receive the static peripheral cue.
 if(secretCombatScene()&&SECRET_RUNTIME?.state?.stage==='combat'&&P.rollUntil<=clock&&!busy&&!open&&!G.open&&!calm&&setCfg.fxSway&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   const tx=SECRET_RUNTIME?.toxinState;
   if(tx?.dizziness>0)ps.rotateZ(Math.sin(tx.time*3.2)*.095*tx.dizziness);
 }
 const stumble=staggerLean(P,clock,calm||!setCfg.fxSway);if(stumble){const d=(P.staggerX||0)*Math.cos(camAz)-(P.staggerZ||0)*Math.sin(camAz);ps.rotateZ(-stumble*(d<0?-1:1));}
 LIGHT.updatePostCloud({lights:LT,player:P,env:ENV,outd:outd&&!shipCovered,view:introPOV?1:view,hang,map:MAP,cam,pu,el:EL,cdir,cpt,shaftQuality:calm?0:setCfg.qWeather,surfaceOwned:!!(outd&&zone(MAP)?.ground?.material?.userData?.directIrradiance)});
 if(MAP===BACKROOM_MAP||MAP===REEF_ID){pu.uNativeLighting.value=1;pu.uNaturalDay.value=0;pu.uHighSun.value=0;pu.uSunContrast.value=0;pu.uMoonReach.value=0;pu.uAir.value.set(1,0,0,0);pu.ck.value=0;}
 // Native HD-2D lens belongs to the quiet scenic approach. During the actual
 // duel all depth cues stay sharp so neither combatant nor warnings get blurred.
 const duelLens=secretCombatScene()&&!!SECRET_RUNTIME?.active;
 const lensTier=depthFocusTier({tier:secretCombatScene()?Math.min(1,ENV.quality.tier):ENV.quality.tier,calm,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,
   motionEnabled:setCfg.fxSway&&!duelLens,zoom:readableWorldZoom(),cinematic:!!CINE,suspended:!!hang,outdoor:outd});
 pu.uFocusTier.value=MAP===BACKROOM_MAP?-1:lensTier;
 if(lensTier>0&&MAP!==BACKROOM_MAP){
   focusProjection.copy(ps.position).project(cam);
   if(!writeFocusAnchor(pu.uDepthFocus.value,focusProjection,cam.far-cam.near))pu.uFocusTier.value=-1;
 }else pu.uDepthFocus.value.set(0,0,0,0);
 updateSunFlare(pu.uSunFlare.value,{env:ENV,cam,view,outdoors:outd,hang,reduced:calm||!setCfg.fxSway||!setCfg.fxFlash||!!CINE,halos:setCfg.qHalos,quality:setCfg.qWeather});
 const turn=Math.round((camAz-AZ0)/(Math.PI/4)); // sprite facings (0..7) shift as the camera comes round
 const swAge=clock-P.swingStart-(P.swingWindup||.22),heavyStrike=P.swingWindup>.3;
 const strike=hasMeleeWeapon()&&P.swingUntil>clock&&!hang&&!busy&&!open&&!G.open&&!isFainted()&&G.ui.screen!=='map'&&!CINE
  ?strikePose(swAge,heavyStrike,calm||!setCfg.fxSway||!setCfg.fxFlash):null;
 if(strike){
  const dx=normalCityCombat()?(P.swingDx||0):(P.hx||0),dz=normalCityCombat()?(P.swingDz??1):(P.hz??1);
  strikeRefraction.update(cam,pu.px.value,{x:P.x,y:EL+.98,z:P.z,dx,dz,pose:strike});
 }else strikeRefraction.clear();
 syncMeleeProfile();
 const rollingCounter=consumeRollStrike(MELEE,{boss:secretCombatScene()&&SECRET_RUNTIME?.state?.stage==='combat',clock,rollUntil:P.rollUntil,armed:hasMeleeWeapon(),weaponId:meleeWeapon(),blocked:!!(open||G.open||busy||isFainted()||isPlayerStaggered(P,clock)||document.hidden)});
 if(rollingCounter)startReleasedSwing(rollingCounter);
 const effortDt=open||G.open||busy||CINE||isFainted()||document.hidden?0:dt;
 const recoveryMul=(G.story.S.vit.wound==='Bruised'?.7:1)*(P.coldPen?.staminaRecMul??1)*proficiency.recovery(0)*Math.max(.45,1-.38*(P.exhaust||0));
 const mev=stepMelee(MELEE,effortDt,{running:run,rolling:P.rollUntil>clock,moving:mv>.5,resting:P.resting&&mv<.25,climbing:!!(MAP===3&&CLIFF?.climb&&P.climbV<0),coldPenalty:recoveryMul});
 P.staminaLow=MELEE.stamina<.12;
 if(!breathLatched&&P.staminaLow&&(run||MELEE.phase!=='idle'||P.rollUntil>clock)){breathLatched=true;breathCue();}
 if(MELEE.stamina>.23)breathLatched=false;
 if(mev.released)startReleasedSwing(mev.released);
 if(mev.enterActive&&IN<0){
  if(normalCityCombat())SND.swingSfx(mev.enterActive.hasCrowbar);
  const attackP=normalCityCombat()?{...P,hx:P.swingDx,hz:P.swingDz}:P;
  const attack={P:attackP,injured:G.story.S.vit.wound === "Injured arm",hasCrowbar:mev.enterActive.hasCrowbar,weaponId:mev.enterActive.weaponId,elev:shuElev,tier:mev.enterActive.tier,spec:mev.enterActive.spec,hitSet:mev.enterActive.hitSet,nowSec:clock};
  const res=isTide(MAP)?shores[MAP].hunt.swing(attack):MAP===SECRET_MAP?SECRET_RUNTIME?.onPlayerSwing(attack):ENEMIES.onPlayerSwing(attack);
  if(res&&res.hit){proficiency.hit();impact.strike(cam,res.point.x,res.point.y,res.point.z,res.shake*4,res.hitStop);}
 }
 if(mev.bufferedRoll)tryRoll();
 if(MAP===SECRET_MAP&&SECRET_RUNTIME&&outd){
  const paused=busy||!!open||G.open||!!CINE||isFainted()||document.hidden;
  SECRET_RUNTIME.update(paused?0:dt,{P,clock,rolling:P.rollUntil>clock,
    evading:age=>Math.hypot(P.x-P.rollX,P.z-P.rollZ)>.25&&rollEvadesAt(P.rollStart,P.rollUntil,clock-(age||0)),
    paused,calm:calm||!setCfg.fxSway||!setCfg.fxFlash,reducedMotion:calm||!setCfg.fxSway||!setCfg.fxFlash,camera:cam,
    shadowDir:ENV.key.dir,shadowStrength:ENV.key.shadowStrength*(1-WX.rain*.75)*(1-ENV.cloud.coverage*.55),shadowQuality:setCfg.qShadows?ENV.quality.tier:-1,
    showCombatStamina:G.story.S.settings.showCombatStamina===true,combatCueContrast:G.story.S.settings.combatCueContrast===true,
    stamina:MELEE.stamina,hp:G.story.S.vit.hp??100,rollReady:clock>=P.rollUntil+meleeConfig(MELEE).rollCooldown&&MELEE.stamina>=meleeConfig(MELEE).rollCost&&canRollCancel(MELEE),hasCrowbar:hasMeleeWeapon(),weaponId:meleeWeapon(),muted,rainFx:setCfg.fxRain&&setCfg.qWeather>0});
 }
 const lev=stepLamp(LAMP,G.open||busy?0:dt,{indoors:IN>=0&&!caveCamera,atStation:MAP===0});
 if(lev.depleted)toast('Field lamp ran dry. Refill indoors at Station 01.');
 const enemyDt=G.open||busy?0:dt;
 const cityVisited=!!(MAP===2||G?.story?.S?.flags?.cityVisited||G?.story?.S?.flags?.cityRecorded);
 const contactWorld={boxes:sol,circles:circ};
 const contactEligible=!G.inDeveloperSandbox()&&outd&&MAP===2&&!!CITY&&!view&&!G.pursuit()&&!!G.story.S.flags.cityCall&&G.enemiesAllowed()&&G.unlocked().log&&!busy&&!open&&!G.open&&!CINE&&!isFainted();
 const visibleContactActor=a=>{_contactScreen.set(a.x,1.2+shuElev(a.x,a.z),a.z).project(cam);return Math.abs(_contactScreen.x)<1.03&&Math.abs(_contactScreen.y)<1.03&&_contactScreen.z>=-1&&_contactScreen.z<=1;};
 const localDanger=contactEligible&&ENEMIES.actors.some(a=>!a.developerSpawned&&a.profile?.category==='husk'&&a.mesh?.visible&&(a.atkT>0||a.mem?.alert==='chase')&&Math.hypot(a.x-P.x,a.z-P.z)<7&&visibleContactActor(a)&&clearContact(a,P,contactWorld));
 const contactDirective=CONTACTS.step(enemyDt,{eligible:contactEligible,P,actors:ENEMIES.contactCandidates||[],world:contactWorld,flags:G.story.S.flags,env:ENV,threatened:!!localDanger,playerFighting:MELEE.phase!=='idle'||P.rollUntil>clock||isPlayerStaggered(P,clock),isOnScreen:visibleContactActor});
 ENEMIES.update(enemyDt,{actorFrame:{light:LS,length:castLen,enabled:!!(outd&&setCfg.qShadows&&!hang),worldLight:ENV.worldLight},strayedContact:contactDirective,dev:G.inDeveloperSandbox()===true,devHere:G.inDeveloperSandbox()===true&&devEnemyContext().devHere,
  pursuit:G.pursuit(),treeLine:G.pursuit() && G.story.S.flags.treeLine,map:MAP,view,here:outd&&G.enemiesAllowed()&&(MAP==0||(MAP==1&&!!FST)||(MAP==2&&!!CITY)),cityVisited,lampMode:disrupted(ENEMIES.blackout,P)?'off':LAMP.mode,glitch:setCfg.fxGlitch,origin:MAP==2?CITY?.origin:MAP==1?{x:1000,z:0}:{x:0,z:0},P,col,boxes:sol,circles:circ,bounds:zone(MAP)?.bounds,coverAt:(x,z)=>coverAt(MAP,x,z,shuElev(x,z)+1),elev:shuElev,quat:cam.quaternion,
  tone:Math.min(1.1,.52+TOD.daylight*.58),lampFactor:lampK,sneak:!!G?.sneak,run,moving:mv>.5,surface:surface(),rolling:P.rollUntil>clock,fighting:MELEE.phase==='active'||(MELEE.phase==='recovery'&&MELEE.phaseT<.12),
  isPlayerEvading:age=>normalCityCombat()&&Math.hypot(P.x-P.rollX,P.z-P.rollZ)>.25&&rollEvadesAt(P.rollStart,P.rollUntil,clock-age),
  onPlayerEvade:()=>sfx('clothing',.32),daylight:TOD.daylight,rain:WX.rain,lights:LT,WX,TOD,obsedia:G?.obsedia,env:ENV,
  onSight:kind=>{if(G)G.sighted(kind==='skoth'&&MAP!==2?'husk-skoth_patrol':'husk-'+kind)},
  reduced:calm||!setCfg.fxSway,
  onBlast:a=>impact.strike(cam,a.x,shuElev(a.x,a.z)+1,a.z,.86,0),
  onPlayerStagger:(a,{duration=.72,kind='bloater_pound'}={})=>{
   if(IN>=0||busy||open||G.open||isFainted())return false;
   const dx=P.x-a.x,dz=P.z-a.z;
   if(!beginPlayerStagger(P,clock,duration,dx,dz))return false;
   clearCombatActions();P.resting=false;motion=null;approach=null;
   P.vx=(P.staggerX||0)*3.2;P.vz=(P.staggerZ||0)*3.2;
   sfx('impact',.55);impact.strike(cam,P.x,EL+.4,P.z,.44,0);
   toast(kind==='bloater_pound'?'The ground bucks beneath me. Keep moving.':'I nearly lost my footing.');
   return true;
  },
  onPlayerHit:a=>{
   const result=G.takeHit();
   if(result==='down'){clearCombatActions();return result;}if(!result)return result;
    if(normalCityCombat())clearCombatActions();
   const dx=P.x-a.x,dz=P.z-a.z,d=Math.hypot(dx,dz)||1;
   P.vx=(dx/d)*6.5;P.vz=(dz/d)*6.5;
   SND.hitSfx(false,true);
   if(!calm&&setCfg.fxSway)ENEMIES.contactFX(P.x,EL+1,P.z,dx/d,dz/d,false);
   impact.strike(cam,P.x,EL+1,P.z,a.kind==='jawie'?1.16:.93,.072,true);
   toast(ENEMIES.hitMsg?.(a.kind,hasMeleeWeapon())||(hasMeleeWeapon()?'It lunges — press Space to strike!':'It lunges at you! Run, hold C to crouch, or find a weapon in the utility shed.'));
  },
 });
 CONTACT_WITNESS.step(enemyDt,{eligible:contactEligible,P,actors:ENEMIES.developerCount?ENEMIES.actors.filter(a=>!a.developerSpawned):ENEMIES.actors,world:contactWorld,isOnScreen:visibleContactActor,activeActorId:contactDirective?.actorId});
 ghuulRefraction.update(cam,pu.px.value,{actor:ENEMIES.blackout,time:t,enabled:outd&&MAP===2&&!calm&&setCfg.fxGlitch&&setCfg.fxSway&&!CINE&&!busy&&!open&&!G.open&&G.ui.screen!=='map'});
 const partner=G.story.S.companion;
 const liveHusk=partner && outd && !view && !G.pursuit()
   ? ENEMIES.nearestTo(P.x,P.z,42,true,partner==='Bimo'?P:null) : null;
 const visPals=PALS.filter(palHere).map(p=>({p,s:p.get().state}));
 const activePois=IN>=0?IOB:MAP?(MAP==1?FOB:MAP===SECRET_PARENT?(zone(MAP)?.objects||[]).filter(q=>!q.hiddenPassage):zone(MAP)?.objects||[]):OB;
 const activeCritters=(outd&&CRIT[MAP]?.list)||[];
 const viewRect={cx:cp.x,cz:cp.z,hw:VH*asp0,hh:VH};
 let dbgText='';
 for(const p of PALS){const C=p.get();if(!C)continue;
  if(!palHere(p)||hang){p.voiceState={};if(C.hide)C.hide();continue}
  // at the base a companion idles round its own spot; recruited, it tracks the player through every map and room
  const released=releasedShu(p);
  const run=p.with&&!!P.sprinting,ctx=p.with?{P,mv,swing:P.swingUntil>clock,resting:P.resting,zone:IN>=0?'i'+IN+':'+BQ:'m'+MAP,clamp:shuClamp,scale:IS,turn}
   :(released||G.palPen(p.n))?{P:{x:released?.x??IX+PENS[p.n].at[0],z:released?.z??IZ+PENS[p.n].at[1],vx:0,vz:0},mv:0,swing:false,resting:false,zone:'i9:'+BQ,clamp:shuClamp,scale:IS,turn,pinned:true}
   :{P:{x:p.home.x,z:p.home.z,vx:0,vz:0},mv:0,swing:false,resting:false,zone:'m0',clamp:baseClamp,scale:1,turn:0};
  // Keep the actor's spawn, the person it watches and the goal of its
  // walk distinct. A waiting dog should turn around, never jump to the player.
  const storyFlags=G.story.S.flags;
  ctx.drifter=P;
  if(released)ctx.scene='waitForPet';
  else if(storyFlags.chapterOne && ctx.pinned){
   if(BQ==='shed')ctx.scene='greet';
   if(BQ==='depot'){
    if(p.n==='Bimo')ctx.P={x:IX-.1,z:IZ-.9,vx:0,vz:0};
    ctx.scene=storyFlags.bimoOutside?'coax':'watch';
   }
  }
  if(p.n==='Shu' && p.with && BQ==='cottage' && IN===9 && storyFlags.bedClaimed && !mv){
   ctx.P={x:IX+1.42,z:IZ-1.05,vx:0,vz:0};
   ctx.resting=true;
   ctx.pinned=true;
   ctx.scene='nap';
  }
  if(p.n==='Bimo' && scoutRun?.lead && storyFlags.bimoScoutDemo)scoutRun=null;
  // The story timer starts after the first frame outdoors. Place him at the
  // shed on that first frame too, before the timer and destination arrive.
  if(p.n==='Bimo' && storyFlags.chapterOne && storyFlags.bimoOut && !storyFlags.bimoScoutDemo && IN<0){
   ctx.P={x:PENS.Bimo.door[0],z:PENS.Bimo.door[1]+1,vx:0,vz:0};
   ctx.destination=scoutRun || {x:PENS.Shu.door[0],z:PENS.Shu.door[1]};
   ctx.scene='trail';
   ctx.waiting=G.leadWaiting();
   ctx.sniff=!scoutRun || G.leadTime()<1.2;
   ctx.pinned=true;
  }else if(p.n==='Bimo' && G.story.S.bimoExp && outd && MAP===0){
    const leg=expeditionLeg(G.story.S.bimoExp,C.state,P);
    ctx.scene='searchGround';ctx.clamp=shuClamp;
    ctx.destination=leg.target;ctx.sniff=leg.sniff;
  }else if(p.n==='Bimo' && scoutRun){
    if(clock<scoutRun.until && scoutRun.map===MAP && outd && p.with && !G.fieldFocus()){
      ctx.scene='searchGround';
      ctx.destination=scoutRun;
      const dog=C.state;
      sampleTrail(scoutRun,dog,ENEMIES.nearestTo(dog.x,dog.z,9,true),activePois,ENEMIES.tracks,G.person());
      if(clock-scoutRun.start<.48)ctx.sniff=true;
      if(scoutRun.danger || scoutRun.human) scoutRun.until=clock;
      else if(Math.hypot(dog.x-scoutRun.x,dog.z-scoutRun.z)<1){
        ctx.sniff=true;
      }
    }else scoutRun=null;
  }
  if(p.with && outd && !ctx.scene && !busy && !G.open && !open && !G.pursuit()){
    const target=liveHusk || (p.n==='Shu' && G.huskNear());
    const cue=fieldCue(p.n,P,target,fieldSkill(G.story.S,p.n));
    if(p.n==='Shu' && cue) ctx.huskNear=target;
    const phaseWarning=cue==='freeze' && target.presenceOnly;
    if(!cue) p.warning=null;
    else if(cue!==p.warning && clock>=(p.warnAfter||0)){
      p.warning=cue;
      p.watchUntil=clock+(target.presenceOnly?3:1.15);
      p.warnAfter=clock+1.2;
      if(cue!=='freeze'){
       if(!aud.calls?.(cue==='hiss'?'Shu-Hiss':'Bimo_warning',Math.hypot(P.x-C.state.x,P.z-C.state.z),5))G.warn(cue);
      }
      else if(phaseWarning) sfx('rustle',.27);
    }
    if(cue && clock<p.watchUntil){
      ctx.scene='fieldWatch';ctx.target=target;
      // Pause close enough to be seen. A distant companion still catches up.
      ctx.holdWatch=phaseWarning && !run && Math.hypot(C.state.x-P.x,C.state.z-P.z)<10;
      ctx.warning=p.n==='Shu'?'scent_husk':'alert';
    }
  }
  const others=visPals.filter(x=>x.p!==p).map(x=>({x:x.s.x,z:x.s.z,kind:x.p.n.toLowerCase()}));
  Object.assign(ctx,{playerRun:run,col,elev:shuElev,shade:LGT.shade,castOpacity:setCfg.qShadows&&outd?.42*castStr:0,shadowAng:mapShAng2,shadowLen:castLen,quat:cam.quaternion,others,brain:brainOn,navCache,viewRect,rain:WX.rain,thunder:WX.flash>.4,night:TOD.daylight<.45,indoors:IN>=0,critters:activeCritters,pois:activePois,lamps:LT,playerSneak:!!G?.sneak,savedBond:G?.story?.S?.companions?.[p.n.toLowerCase()]});
  if(outd && p.with && !scoutRun && !busy && st===1){ctx.habitat=moisture.state(MAP);ctx.environment=ENV}
  if(approach?.p===p||motion?.pet===p.n&&motion.action!=='greeting'){ctx.scene=motion?.action==='pet'?'pet':'waitForPet';ctx.drifter=P;}
  if(p.n==='Shu'&&pairView)ctx.pairContact=pairView;
  if(motion?.pet===p.n&&motion.action==='pet'){ctx.petContact=true;ctx.petAge=clock-motion.start;}
  if(motion?.action==='greeting'&&motion.pet===p.n&&b8Meta?.companion===p.n)ctx.greeting={active:true,composited:true};
  const range=Math.hypot(C.state.x-P.x,C.state.z-P.z);
  // A stable pen event survives pet/paired scene overrides. First lift
  // audio starts at physical support, not at the choice or speculative reach.
  const penVoice=companionPenVoice({animal:p.n,building:BQ,pinned:ctx.pinned,released:!!released});
  const voiceAction=ctx.greeting?'greeting':ctx.petContact?'pet':
    p.n==='Shu'&&ctx.pairContact?'lift':null;
  const voiceReady=voiceAction!=='lift'||ctx.pairContact.airborne;
  updateCompanionVoice(p.voiceState??={},p.n,{pen:penVoice,action:voiceAction,
    token:voiceAction?motion:null,range:voiceReady?range:Infinity},
    !muted?aud.calls:null);

  // Normal outdoor sprite play only. Story actions, pets and greetings take priority.
  const free=p.with&&outd&&!view&&st===1&&!busy&&!open&&!G.open&&!CINE&&!isFainted()&&
    !motion&&!approach&&!P.resting&&!G.pursuit()&&!ctx.pinned&&!ctx.pairContact&&
    (!ctx.scene||ctx.scene==='fieldWatch')&&range<7;
  if(free&&p.n==='Shu'&&!run&&mv<1.2&&p.warning==='hiss'&&ctx.huskNear){
   ctx.brace=ctx.huskNear;
   ctx.yowl=()=>aud.calls?.('Shu-Yowl',range,10);
  }
  if(free&&p.n==='Bimo'&&!C.rig&&!scoutRun){
   ctx.canReact=true;
   if(MAP===2&&normalCityCombat()&&!G.inDeveloperSandbox()&&clock>=nextBark){
    const attacker=rescueTarget(ENEMIES.actors,P,C.state,contactWorld,G.story.S.vit.hp??100,isPlayerStaggered(P,clock));
    if(attacker)ctx.bite={target:attacker,commit:()=>{
     if(clock<nextBark||!threat(attacker,P,C.state,contactWorld))return false;
     interrupt(attacker);nextBark=clock+30;
     if(!aud.calls?.('Bimo_warning',range,1))G.warn('growl');
     return true;
    }};
   }
   if(MAP===0&&!ctx.scene&&!G.sneak&&!run&&mv<.25&&range<4&&!ENEMIES.nearestTo(P.x,P.z,10,true)){
    ctx.perch=perchFor(C.state,dogPerches,contactWorld);
   }
  }
  C.update(t,dt,ctx);
  if(brainDebugOn&&C.state.brain){const d=C.state.brain;const top=Object.entries(d.scores).sort((a,b)=>b[1]-a[1]).slice(0,4).map(([k,v])=>`${k}:${v.toFixed(2)}`).join(' ');dbgText+=`${p.n} [${d.action}] tail:${d.tailMood} bond:${d.bond}(T${d.tier}) path:${d.path.length}\n  ${top}\n`;}}
 // Only after the final ground-contact frame has been restored may the story
 // mark the collar inspection complete or photograph the animal.
 pairedFinish?.();
 brainDbgEl.style.display=brainDebugOn&&dbgText?'block':'none';if(brainDebugOn&&dbgText)brainDbgEl.textContent=dbgText.trim();
 NAV.update(P,{hud:st==1&&!G.open&&G.unlocked().compass,mark:!busy&&!open&&!G.open});
 // cull + tint sprites
 const asp=innerWidth/innerHeight,hw=VH*asp/cam.zoom,hh=VH/cam.zoom,wam=outd?WX.amb:ONE,fl=outd?WX.flash*.6:0;
 const pSx=(P.x-cp.x-(P.z-cp.z))*.7071,pSy=-(P.x-cp.x+P.z-cp.z)*.4082+1.1,pD=P.x+P.z;
 for(const s of SPR){const u=s.userData;const dx=u.x-cp.x,dz=u.z-cp.z,sx=(dx-dz)*.7071,sy=-(dx+dz)*.4082;
  let v=!u.hide&&Math.abs(sx)<hw+u.w*.6&&sy>-hh-4&&sy-u.c*u.h<hh+1;
  if(view&&u.city) // facing the sea: keep what is round you, drop what stands between you and the camera
   v=!u.hide&&Math.hypot(dx,dz)<95&&!behindYou(u.x-P.x,u.z-P.z);
  s.visible=v;if(!v)continue;
  // The watchtower cabin crosses the depot approach in projection.
  if(s===BLD.wtch.s){
   const dy=pSy-sy+u.c*u.h;
   const blocks=u.x+u.z>pD+.4&&Math.abs(sx-pSx)<u.w*.46&&dy>.6&&dy<u.h+.6;
   const mat=s.material;
   mat.opacity+=((blocks?.13:1)-mat.opacity)*Math.min(1,dt*13);
   if(mat.opacity>.995)mat.opacity=1;
   const fading=mat.opacity<1;
   if(mat.transparent!==fading){
    mat.transparent=fading;mat.depthWrite=!fading;mat.alphaTest=fading?.025:.4;mat.needsUpdate=true;
   }
   for(const halo of u.halos||[])halo.material.opacity*=mat.opacity;
  }
  const fu=u.mat.userData.fu;if(fu){const tg=(!view&&u.x+u.z>pD+.4&&Math.abs(sx+(.5-u.ax)*u.w-pSx)<u.w*.36&&pSy>sy+.1&&pSy<sy+u.h*.95)?.26:1;u.f+=(tg-u.f)*Math.min(1,dt*9);fu.value=s.userData.f;}
  // A material absorbs wet incident light before practical lamp contribution.
  // Legacy painted textures are retained. Explicit material metadata wins.
  const surface=u.surfaceMaterial??(u.environmentSurface??=surfaceMaterial(u.key)||'none');
  const rainFactor=outd&&surface!=='none'?surfaceWetFactor(surface,WX.wet,Math.max(shipCovered?1:0,coverAt(MAP,u.x,u.z,s.position.y+u.h+.1))):1;
  let r=sprAmb[0]*wam[0]*rainFactor+fl,g=sprAmb[1]*wam[1]*rainFactor+fl,b=sprAmb[2]*wam[2]*rainFactor+fl;
  for(const L of (u.flat?[]:u.L||LT)){
   const local=(MAP===0||MAP===2)&&!L.dyn&&L.occlusion;
   const d=Math.hypot(u.x-L.x,u.z-L.z),R=local?practicalRadius(L):L.R;
   if(d<R&&lightVisible(L,u.x,u.z,s.position.y+u.h*.5)){const f=1-d/R,k=(local?practicalAttenuation(d,R):f*(.35+.65*f))*(L.renderI??(L.I*(L.dyn?L.cur:(L.fm||1))*lampK))*.75;r+=L.cc[0]*k;g+=L.cc[1]*k;b+=L.cc[2]*k;}
  }
  u.mat.color.setRGB(Math.min(1.65,r),Math.min(1.65,g),Math.min(1.65,b));
  if(!u.mat.transparent&&!u.mat.stencilWrite){u.mat.stencilWrite=true;u.mat.stencilRef=1;u.mat.stencilZPass=T.ReplaceStencilOp}}
 if(depotMesh)depotMesh.visible=MAP===0&&IN<0&&BLD.depot.s.visible;
 cottageMesh.visible=MAP===0&&IN<0&&BLD.cottage.s.visible;
 if(CHK?.postModel)CHK.postModel.root.visible=MAP===0&&IN<0&&CHK.boothSp.visible;
 objectShadows.update(ren,cam,P,EL,MAP,Zw?.shadowCasters??SPR,ps,LS,outd&&!shipCovered&&!hang&&setCfg.qShadows&&ENV.quality.tier>0,{rain:WX.rain,cloud:WX.cloud,groundReceiver:Zw?.groundShadowReceiver??(Zw?.elev?'terrain':undefined)});
// The shared shadow atlas uses actual geometry and never admits sunlight
 // into covered ship decks through the cutaway camera.
 pu.uGeometrySun.value.set(geometrySunStrength(ENV,WX,{outdoors:outd&&!shipCovered&&setCfg.qShadows,hang,quality:calm?0:setCfg.qWeather}),ENV.quality.tier>=2?1:.5);
 pu.uSceneDirectLight.value=outd&&!shipCovered&&Zw?.ground?.material?.userData?.directIrradiance?1:0;
 LIGHT.updateShafts(dt,t,{env:ENV,outd:outd&&!shipCovered,view,map:MAP,cam,pv,P,zn:zone(MAP),SHAFT,NATM,cdir,shaftQuality:calm?0:setCfg.qWeather,geometrySun:pu.uObjectShade.value>0?pu.uGeometrySun.value.x:0,surfaceOwned:!!(outd&&Zw?.ground?.material?.userData?.directIrradiance)});
 updateFireflies(t,dt,MAP,ENV,TOD,P,outd&&!calm&&setCfg.qWeather>0);
 for(const m of MIST){m.s.visible=outd&&!shipCovered&&!view&&setCfg.qWeather>.25;
  if(!m.s.visible)continue;
  const wScale=.45+.55*Math.min(2.4,WX.windNow);
  m.x+=WX.wdx*m.v*wScale*dt;m.z+=WX.wdz*m.v*wScale*dt;
  let rx=((m.x-cp.x)%84+126)%84-42,rz=((m.z-cp.z)%84+126)%84-42;
  const wx=cp.x+rx,wz=cp.z+rz;
  m.s.position.set(wx,m.y+Math.sin(t*.4+m.ph)*.18,wz);
  // Mist banks glow softly with warm/crimson volumetric scatter as they drift past lamps & beacon
  let mr=(.74+TOD.daylight*.18+TOD.twilight*.20)+WX.flash*.35,mg=(.82+TOD.daylight*.15+TOD.twilight*.04)+WX.flash*.38,mb=(.92+TOD.daylight*.10+TOD.twilight*.02)+WX.flash*.45;
  for(let li=0;li<localLights.length;li++){const L=localLights[li],dxL=wx-L.x,dzL=wz-L.z,d2=dxL*dxL+dzL*dzL;if(d2<140&&L.cc&&lightVisible(L,wx,wz,m.y)){const k=(1-Math.sqrt(d2)/11.8)*(L.renderI??((L.I||1)*(L.dyn?(L.cur??1):(L.fm||1))*lampK))*.28;if(k>0){mr+=L.cc[0]*k;mg+=L.cc[1]*k;mb+=L.cc[2]*k}}}
  m.s.material.color.setRGB(Math.min(1.4,mr),Math.min(1.4,mg),Math.min(1.4,mb));
  m.s.material.opacity=Math.min(.42,m.o*WX.mist*setCfg.qWeather*(.88+.12*Math.sin(t*.55+m.ph)))}}
// The exterior chart reads actual immutable placement metadata, never mesh
// objects, materials, collider arrays or the active renderer.
const chartObjects=list=>list.map(s=>s.userData||{}).filter(u=>/^(fol_|rok_|street_lamp|bld_)/.test(u.key||'')&&Number.isFinite(u.x)&&Number.isFinite(u.z)).map(({key,x,z,w,h})=>({key,x,z,w,h}));
const chartLamps=list=>list.filter(l=>Number.isFinite(l.x)&&Number.isFinite(l.z)).map(({x,z,c,I,R})=>({x,z,c,I,R}));
const stationChart={ground:GB.cv,half:GH,buildings:Object.fromEntries(Object.entries(BLD).map(([id,{k,x,z,rx,rz,h}])=>[id,{k,x,z,rx,rz,h}])),objects:chartObjects(SPR),lamps:chartLamps(LT)};
const worldForChart=m=>{
 if(m===0)return stationChart;
 const z=zone(m);if(!z?.bounds)return null;
 const entries=m===MAP?ARR:WORLD[m];
 return {bounds:{...z.bounds},surfaceAt:z.surfaceAt?.bind(z),elev:z.elev?.bind(z),objects:chartObjects(entries?.SPR||[]),lamps:chartLamps(entries?.LT||[])};
};
G=createGame({T,sc,ren,col,P,toast,frames:FR,weather:WX,tod:TOD,env:ENV,images:IM,stationChart,worldForChart,
 reportDiagnostic:(...args)=>playtest.report(...args),
 developerTravel:developerJump,
 developerEnemyStatus:()=>{const c=devEnemyContext(true);return {kinds:ENEMIES.developerKinds,count:ENEMIES.developerCount,cap:ENEMIES.developerCap,allowed:c.devHere,reason:c.devHere?'Place test actors on open ground. Existing story actors are not activated.':devSpawnReasons.scene};},
 developerSpawn:(kind,count)=>{const result=ENEMIES.spawnDeveloper(kind,count,devEnemyContext(true));return result.ok?result:{...result,reason:devSpawnReasons[result.reason]||'Could not spawn here.'};},
 developerClear:()=>ENEMIES.clearDeveloper(),
 deepwoodOwlSighting:()=>MAP===8&&IN<0&&!!DEEPWOOD?.owlSighting(),
 figureChoiceFramed:figure=>MAP===2&&IN<0&&figureChoiceFramed(T,cam,figure),
 skylineSight:()=>MAP===3&&IN<0&&!busy&&!travelOccluded&&!dip&&!CINE?CLIFF?.skylineSight(P,cam,TOD)??null:null,
 cityStreetLightObservation:()=>MAP===2&&IN<0&&!busy&&!travelOccluded&&!dip&&!CINE?CITY?.streetLightObservation(P,cam,TOD,WX)??null:null,
 state:()=>({started:st==1,stamina:MELEE.stamina,busy,fainted:isFainted(),map:MAP,room:IN,building:IN==9?BQ:null,x:P.x,z:P.z,open:!!open,worldDialogue:['lines','commands','handling'].includes(open),swinging:P.swingUntil>clock,rolling:P.rollUntil>clock,rope:!!(MAP==3&&CLIFF&&CLIFF.climb)}),
 exitDanger:()=>isTide(MAP)?shores[MAP].hunt.active:MAP===SECRET_MAP?!!SECRET_RUNTIME?.active&&!SECRET_RUNTIME.state?.defeated:MAP===2&&IN<0&&ENEMIES.actors.some(a=>isPlayerExitDanger(a,P)),
 contactReviewSafe:()=>st===1&&IN>=0&&!caveCamera&&!busy&&!CINE&&!isFainted()&&!G.pursuit()&&!P.resting&&!motion&&!approach&&!isPlayerStaggered(P,clock)&&MELEE.phase==='idle'&&!(P.rollUntil>clock||P.swingUntil>clock)&&(MAP===0||MAP===2&&isCityInterior(BQ)||MAP===5&&BQ==='rain_cabin'||MAP===7&&isBaseInterior(BQ)||MAP===10&&isVillageInterior(BQ)),
 bounds:m=>zone(m)&&zone(m).bounds,markAt,closeOld:closeP,cancelCrouchDodge:()=>crouchDodge.cancel(),dodgeTap:tryRoll,
 exteriorPos:()=>chartExteriorAnchor({map:MAP,room:IN,building:BQ,
   door:IN===9&&BQ?(BDOOR[BQ]||baseDoorPosition(BQ)||villageDoorPosition(BQ)||cityInteriorDoor(BQ)||
     (BQ===CITY_UNDERGROUND_ID?CITY_COLLAPSE.returnAt:BQ==='rain_cabin'?CABIN.entrance:
       MAP===0&&BLD[BQ]?{x:BLD[BQ].x,z:BLD[BQ].z+BLD[BQ].rz+1.6}:null)):null,
   stationDoor:OB.find(q=>q.t==='d')}),
 prompt(title,text,label,action){
  this.say(title,text);
  const row=document.createElement('div'),button=document.createElement('button');
  row.className='wp-actions';button.type='button';button.textContent=label;
  button.onclick=()=>{closeP();action()};
  row.append(button);$('pn').append(row);
 },
 say:(n,text,shift)=>{closeP();open='s';const el=$('pn');el.classList.remove('hide','log');el.innerHTML='<div class="hd"><span></span><button id="wp-close" type="button">×</button></div><p></p>';el.querySelector('span').textContent=n.toUpperCase();el.querySelector('p').textContent=text;
 if(shift){const art=picture(shift).c;art.className='shift-item';el.querySelector('p').before(art)}
 $('wp-close').onclick=closeP},
 campRest:()=>{if(MAP!==1||!FST?.campAt(P.x,P.z)||isFainted())return false;P.resting=true;P.vx=P.vz=0;return true;},
 campFire:()=>FST?.lightCampfire(),
 rainLookUp:line=>{if(typeof line!=='string'||!canRainGlance(rainGlanceContext())||fieldMessageBusy())return false;rainGlance=clock;rainGlanceLine=line;rainGlanceSpoken=false;return true;},
 resourceGesture:(q,action)=>gesture(q,action),
 consume:action=>{
   gesture(P,action);
   sfx(action==='drink'?'splash':'rustle',.3);
 },
 feedPal:name=>{
   const p=PALS.find(p=>p.n===name),c=p?.get();
   if(!p||!c||!palHere(p)||Math.hypot(c.state.x-P.x,c.state.z-P.z)>2.2){toast('Walk closer to '+name+'.');return false;}
   gesture(c.state,'gather');c.feed();return true;
 },
 ambientMessageFree:()=>rainGlance<0&&!fieldMessageBusy(),
 distractDog:()=>{
   if(!BIMO) return false;
   const response=ENEMIES.distract(P,BIMO.state,clock>=nextBark);
   if(response==='clear') return false;
   if(response==='recovering') return true;
   nextBark=clock+30;
   if(!aud.calls?.('Bimo_warning',0,1))G.warn('growl');
   return true;
 },
 sendDog:(to,secs)=>{return scoutRun={...to,start:clock,map:MAP,until:clock+secs*(to.lead?1:.65)}},
 distantSteps(){
  for (const delay of [0,430,940]) setTimeout(()=>{
   if(MAP===2&&IN<0&&!busy&&!open&&!G.open)SND.sfx('distantFootstep',.80);
  },delay);
 },
 photographRecord,
 dogDistance:(x=P.x,z=P.z)=>BIMO ? Math.hypot(x-BIMO.state.x,z-BIMO.state.z) : Infinity,
 cityOrigin:()=>CITY?CITY.origin:null,animalNear:()=>{const c=IN<0&&CRIT[MAP]?.list;if(!c)return null;let k=null,b=Infinity;for(const a of c){if(!['bird','squirrel','frog','fox','hare'].includes(a.kind)||a.gone||!a.s.visible)continue;const d=dsq(a.x-P.x,a.z-P.z),range=a.kind==='fox'||a.kind==='hare'?9:7,score=d+(G.story.S.notes.some(n=>n.id==='animal-'+a.kind)?20:0);if(d<range&&score<b){b=score;k=a.kind}}return k},boxes:sol,
 audio:(vol,mute,bus)=>{VOL=.9*vol;muted=mute;if(muted){ambientRelease();tideSound.clear();}if(bus){VOL_BUS.amb=bus.amb??1;VOL_BUS.radio=bus.radio??1;VOL_BUS.sfx=bus.sfx??1;VOL_BUS.music=bus.music??.65}
  const now=AC?AC.currentTime:0;
  if(aud.mg)aud.mg.gain.setTargetAtTime(muted?0:VOL,now,.03);
  if(aud.amb)aud.amb.gain.setTargetAtTime(VOL_BUS.amb,now,.03);
  if(aud.radio)aud.radio.gain.setTargetAtTime(VOL_BUS.radio,now,.03);
  if(aud.sfx)aud.sfx.gain.setTargetAtTime(VOL_BUS.sfx,now,.03);
  if(aud.music)aud.music.gain.setTargetAtTime(VOL_BUS.music,now,.03);syncSecretMusic();
  if(aud.ambDuck&&VOL_BUS.music<=0){aud.ambDuck.gain.cancelScheduledValues(now);aud.ambDuck.gain.setTargetAtTime(1,now,.12)}},
 sfx:(k,v)=>sfx(k,v),storyReaction:startStoryReaction,ambientBeat,ambientRelease,storyScore:name=>{ambientBeat(name);if(name!=='stranger'&&!muted&&VOL_BUS.music>0)aud.score?.cue(name)},res:setRes,retreat:()=>travel(3),
 calm:v=>{calm=!!v;pu.kn.value=calm?0:FXK.kn;pu.kb.value=calm?FXK.kb*.4:FXK.kb},
 settings:t=>{
  playtest.setEnabled(t.dev===true);
  setCfg.bright=Math.max(.75,Math.min(1.35,t.bright??1));
  setCfg.worldZoom=clampWorldZoom(t.worldZoom);
  setCfg.fxRain=t.fxRain!==false;setCfg.fxFlash=t.fxFlash!==false;
  setCfg.fxGlitch=t.fxGlitch!==false;setCfg.fxSway=t.fxSway!==false;
  setCfg.tier=[0,1,2].includes(t.envTier)?t.envTier:undefined;
  setCfg.qWeather=t.qWeather??1;setCfg.qShadows=t.qShadows!==false;
  setCfg.qHalos=t.qHalos!==false;setCfg.outline=t.outline!==false;
  setCfg.pauseBlur=t.pauseBlur!==false;
  document.body.classList.toggle('cinematic-bars',!!t.cinematicBars);
  TOD.moody=t.mood!==false;TOD.setMode(t.tod||'cycle');
  ren.domElement.style.filter=Math.abs(setCfg.bright-1)>.005?`brightness(${setCfg.bright})`:'';
  WX.setOpts({rain:setCfg.fxRain&&!calm,density:setCfg.qWeather,flashes:setCfg.fxFlash&&!calm,sway:setCfg.fxSway&&!calm});
  PSPR.setOutline(setCfg.outline);
  const hb=$('help-btn');if(hb&&!TOUCH){const k=hb.querySelector('kbd');if(k)k.textContent=keyLabel(t.keys?.help||'KeyH')}
  _h.tpr=null;
 },
 animalCall:(key,gain,pan)=>muted||!!aud.calls?.(key,0,4,{gain,pan}),
 audioCtx:bus=>AC&&aud.mg?{ac:AC,out:(bus&&aud[bus])||aud.mg}:null,
 arrival(done){CINE=playIntro({calm:calm||!setCfg.fxSway,T,sc,ren,cam,cp,P,ps,psh,castGeometry:setCfg.qShadows?plsG:null,pL,FR,PH,MIST,audio:AC&&aud.mg?{ac:AC,out:aud.sfx||aud.mg}:null,bias:BIAS,station:BLD.station,makeSky:makeArrivalSky,weatherMeshes:()=>WX.fxMeshes||[],makeSet:()=>{const set=buildArrivalSet({T,ground,outerGround:OUTER,images:IM,buildings:BLD,scenery:SPR,depot:depotMesh,cottage:cottageMesh,barrierRaised:CHK?.isUp()??true});return relayPower?.decorateArrival(set)??set;}},()=>{CINE=null;done()});return CINE.skip},
 async restore(save){shuRelease.clear();clearPickupVisual();crouchDodge.cancel();restoreFieldStamina(MELEE,save.vit?.stamina);breathLatched=false;CONTACTS.reset();CONTACT_WITNESS.reset();approach=motion=null;crouch=0;rainGlance=-1;const q=save.player;for(const k of save.taken)INT.take(k.split('@')[0]);
  if(q.map!==MAP)await travel(q.map,false,true);
  // Restore Station rooms by semantic identity and the same actual movement bounds/colliders.
  // The saved indoor coordinate origin is shared, so legacy room9 without a building ID
  // cannot be guessed safely. go/goB without a door interaction does not record a discovery.
  if(q.map===0&&MAP===0){const plan=stationRestorePlan(q,MAP);
   if(plan.kind==='relay'){go(plan.room);await waitDeveloperTransition();if(IN!==plan.room)return false;}
   else if(plan.kind==='building'){const door=OB.find(d=>d.t==='b'&&d.b===plan.id);if(!door)return false;BDOOR[plan.id]=door.returnAt||{x:door.x+.8,z:door.z+.8};await goB(plan.id);await waitDeveloperTransition();if(IN!==9||BQ!==plan.id)return false;}
   const indoor=IN>=0,rx=indoor?(IN<3?Math.min(IRX,6.6):IRX):BOUND,rz=indoor?(IN<3?Math.min(IRZ,6.6):IRZ):BOUND,cx=indoor?IX:0,cz=indoor?IZ:0;
   const spawn=indoor?{x:P.x,z:P.z}:EX;
   const restored=safeStationRestorePosition(plan.position,spawn,(x,z)=>stationPositionClear(x,z,.4,sol,circ,cx-rx,cx+rx,cz-rz,cz+rz));if(!restored)return false;
   P.x=restored.x;P.z=restored.z;P.vx=P.vz=0;cp.x=indoor?IX-ICX:P.x-BIAS;cp.z=indoor?IZ-ICZ:P.z-BIAS;
   return save.regionRelocated?{relocated:true,message:'An older map checkpoint could not be identified. Loaded at the station; progress retained.'}:restored.relocated?{relocated:true,message:plan.message||(plan.label?'Loaded in '+plan.label+' at a safe position.':'Loaded at a safe station position.')}:true;
  }
  if(isTide(MAP)&&q.map===MAP){shores[MAP].reset();tideSound.clear()}
  const pos=q.map===SECRET_MAP&&MAP===SECRET_MAP?secretResumePosition(q,!!save.flags?.[SECRET_DEFEATED]):savedWorldPosition(q,MAP,{stationExit:EX,cabinEntrance:CABIN.entrance});
  if(pos===undefined)return false; // keep the valid fallback map's coordinates
 const restoreOrdinaryRoom=()=>{
  const restored=safeStationRestorePosition({x:q.x,z:q.z},{x:P.x,z:P.z},(x,z)=>stationPositionClear(x,z,.4,sol,circ,IX-IRX,IX+IRX,IZ-IRZ,IZ+IRZ));
  if(!restored)return false;
  P.x=restored.x;P.z=restored.z;P.vx=P.vz=0;cp.x=IX-ICX;cp.z=IZ-ICZ;
  return restored.relocated?{relocated:true,message:'Loaded in '+BI.layout(BQ).name+' at a safe position.'}:true;
 };
 const cr=cityInteriorRestore(q,IX,IZ);if(cr&&MAP===2){BDOOR[cr.id]=cityInteriorDoor(cr.id);await goB(cr.id);await waitDeveloperTransition();if(IN===9&&BQ===cr.id)return restoreOrdinaryRoom();}
 const ur=undergroundRestore(q,IX,IZ);if(ur&&MAP===2){BDOOR[CITY_UNDERGROUND_ID]=CITY_COLLAPSE.returnAt;await goB(ur.id);if(IN===9&&BQ===ur.id){P.x=ur.x;P.z=ur.z;P.vx=P.vz=0;cp.x=P.x-ICX;cp.z=P.z-ICZ;return true;}}
 const br=baseRoomRestore(q,IX,IZ);if(br&&MAP===7){BDOOR[br.id]=baseDoorPosition(br.id);await goB(br.id);await waitDeveloperTransition();if(IN===9&&BQ===br.id)return restoreOrdinaryRoom();}
 const vr=villageRoomRestore(q,IX,IZ);if(vr&&MAP===10){BDOOR[vr.id]=villageDoorPosition(vr.id);await goB(vr.id);await waitDeveloperTransition();if(IN===9&&BQ===vr.id)return restoreOrdinaryRoom();}
  if(pos){if(isCoast(MAP))shores[MAP].resume(pos);P.x=pos.x;P.z=pos.z;if(MAP===0&&IN<0&&relayPower?.contains(P))moveStationPlayer(P,0,0,.4,sol,circ,-BOUND,BOUND,-BOUND,BOUND);if(MAP===7&&EXBASE&&IN<0)EXBASE.movePlayer(P,0,0,.4,sol,circ);if(MAP===10&&VILLAGE&&IN<0)VILLAGE.movePlayer(P,0,0,.4,sol,circ);if(MAP===SECRET_MAP)SECRET_AREA?.col(P,.4);}
  P.vx=P.vz=0;cp.x=P.x-BIAS;cp.z=P.z-BIAS;return true}});
installProgressMenu(G);
// Desktop text can adapt around the Drifter. Touch interaction buttons use
// one predictable CSS safe-area slot, not the projected character position.
const _pf=new T.Vector3(),_ph=new T.Vector3(),_prTarget=new T.Vector3();let prPosition=null;
function projectedActorRect(){
 const W=innerWidth,H=innerHeight,scale=IN>=0?1.4:1,py=MAP===REEF_ID?(zone(MAP)?.swimmerY??6.55)-PH*.5:shuElev(P.x,P.z);
 _pf.set(P.x,py,P.z).project(cam);_ph.set(P.x,py+PH*scale,P.z).project(cam);
 const x=(_pf.x*.5+.5)*W,fy=(1-(_pf.y*.5+.5))*H,hy=(1-(_ph.y*.5+.5))*H;
 const half=Math.max(18,Math.abs(fy-hy)*.37);
 return {left:x-half,right:x+half,top:Math.min(hy,fy)-5,bottom:Math.max(hy,fy)+5};
}
function placePr(){
 const el=$('pr');if(!promptUI.visible){prPosition=null;return;}if(promptUI.holding)return;
 if(el.classList.contains('pr-touch')){
  el.style.removeProperty('bottom');el.style.removeProperty('left');prPosition=null;return;
 }
 const H=innerHeight,W=innerWidth,h=el.offsetHeight,w=el.offsetWidth;
 if(!h||!w)return;
 const actor=projectedActorRect();
 const world=[actor];
 // Keep the label away from the object itself, not just its aisle marker.
 // The prop socket is independent of the ground diamond on the selected aisle.
 const q=near?.pal?near.pal.get()?.state:near;
 if(q&&Number.isFinite(q.x)&&Number.isFinite(q.z)){
  const target=q.contact||observationContact(q,{room:IN,ix:IX,iz:IZ});
  _prTarget.set(target.x,shuElev(target.x,target.z)+(target.y??.7),target.z).project(cam);
  if(_prTarget.z>=-1&&_prTarget.z<=1){
   const x=(_prTarget.x*.5+.5)*W,y=(1-(_prTarget.y*.5+.5))*H;
   const r=Math.max(14,(actor.bottom-actor.top-10)*.28);world.push({left:x-r,right:x+r,top:y-r,bottom:y+r});
  }
 }
 const avoid=visibleOverlayBoxes(['msg','h-unlock','snote','h-obj','h-left','h-right','h-dock','log-tip','help-btn','nav-hud','h-mark','h-pick']);
 const viewport=safeViewport(),size={width:w,height:h};
 const baseline={x:W/2,y:H-Math.max(H*.16,92)-h/2};
 const prefer=prPosition||baseline;
 const pos=placeOverlay(prefer,size,viewport,[...world,...avoid],{gap:7,margin:8})
  ||placeOverlay(baseline,size,viewport,world,{gap:5,margin:6});
 if(!pos){
  // On an impossibly small viewport retain an actionable E/NEXT control in
  // the safe strip; never let a rejected coordinate push it off-screen.
  el.style.left=W/2+'px';el.style.bottom=Math.max(8,H-viewport.bottom+6)+'px';prPosition=null;return;
 }
 prPosition=pos;el.style.left=pos.x+'px';el.style.bottom=(H-pos.y-h/2)+'px';
}
let FT=16,tabPaused=false;
document.addEventListener('visibilitychange',()=>{syncSecretMusic();if(document.hidden){backroomHum.update(false);tideSound.clear();crouchDodge.cancel();dodgeButton?.cancel();ambientRelease();if(MAP===SECRET_MAP)sfx.stopSecret?.();}if(setCfg.pauseBlur&&document.hidden){tabPaused=true;for(const k in K)K[k]=0}else{tabPaused=false;last=performance.now()}});
const _reflCC=new T.Color();
function livePuddles(){
 if(puddleMirrorFailed||IN>=0||view>0||CINE?.firstPerson()||!setCfg.qShadows)return false;
 const water=moisture.state(MAP);
 if(MAP===0)return WX.wet>.08||(water?.pond??0)>.18;
 if(MAP===7)return !!EXBASE&&!!water&&Math.max(water.open[0],water.pond)>.18;
 return MAP===2&&!!water&&Math.max(water.open[0],water.pond)>.25;
}
// Three's Sprite shader takes the length of the scale axes, losing their
// signs. Flip the shared quad's UVs and mirror its anchor about the road.
const spriteQuad=BLD.cottage.s.geometry, reflectedQuad=spriteQuad.clone();
const towerMirror=relayMirror(T,bs.s.center.y);
const reflectedUV=reflectedQuad.attributes.uv;
for(let i=0;i<reflectedUV.count;i++)reflectedUV.setY(i,1-reflectedUV.getY(i));
let puddleMirrorFailed=false;
function renderPuddleReflections(){
 if(!livePuddles())return;
 ren.getClearColor(_reflCC);const ca0=ren.getClearAlpha(),previousTarget=ren.getRenderTarget(),face=ren.getActiveCubeFace(),mip=ren.getActiveMipmapLevel();
 const enemies=ENEMIES.actors.filter(a=>a.mesh.visible);
 const base=MAP===7?EXBASE:null, baseSprites=base?.reflectionSprites||[];
 const hide=[...enemies.map(a=>a.sh),relayPower?.shadowGroup,CITY?.reflectionGround,base?.reflectionGround,...(base?.reflectionFx||[]),ground,OUTER,LGT.shMesh,LGT.grp,psh,pls,...plsExtra,ff,...(GRASS.meshes||[]),...(WX.fxMeshes||[]),...MIST.map(m=>m.s),...SHAFT.map(q=>q.s),SHU?.sh,SHU?.castSh,BIMO?.sh,BIMO?.castSh];
 const actors=[...enemies.map(a=>a.mesh),depotMesh,cottageMesh,relayPower?.group,CITY?.architecture,...(base?.reflectionActors||[]),ps,SHU?.mesh,BIMO?.mesh];
 try{
  withPuddleReflection({scene:sc,hide,sprites:base?SPR.concat(baseSprites):SPR,actors,glows:GL,shadows:SSH,reflectedQuad,tower:bs.s,towerMirror,up:UV,elevatedSprites:baseSprites},()=>{
    ren.setClearColor(0x000000,0);fixStencilMask();ren.setRenderTarget(reflRT);ren.clear();ren.render(sc,cam);
  });
 }catch(e){
  // Keep wetness, ripples and procedural sky reflections if the capture
  // fails instead of repeatedly rendering a stale or invalid mirror.
  puddleMirrorFailed=true;PUD.uniforms.uReflOn.value=0;
  console.warn('Puddle capture failed; using procedural reflections',e.message);
 }finally{
  ren.setRenderTarget(previousTarget,face,mip);ren.setClearColor(_reflCC,ca0);
 }
}
// r187 itself restores the stencil write mask before a clear. Retain this
// explicit reset as a safeguard for the game's test-only stencil materials.
function syncSecretMusic(){
 const state=st===1&&MAP===SECRET_MAP&&IN<0?SECRET_RUNTIME?.state:null;
 aud.secretMusic?.update(state,{paused:!!(busy||open||G?.open||CINE||document.hidden||isFainted()),enabled:!muted&&VOL>0&&VOL_BUS.music>0});
}
function fixStencilMask(){ren.state.buffers.stencil.setMask(0xff)}
function updateThinkThunkFx(dt){const active=st===1&&G?.ui?.screen==='thinkthunk';thinkFx.update({active,calm:calm||!setCfg.fxGlitch||!setCfg.fxSway||matchMedia('(prefers-reduced-motion: reduce)').matches,dt,cam,sprite:ps,planeWidth:PW,planeHeight:PH,width:innerWidth,height:innerHeight,root:$('sui')})}
// Read-only Dev overlay. Separate post-composite scene: never a shadow caster,
 // collision actor, story interaction, screenshot or puddle reflection.
const assetDiagnostics=createAssetDiagnostics(T);
let assetDiagnosticActive=false,assetDiagnosticHud=null,assetDiagnosticLast=-1;
function hideAssetDiagnostics(){
 if(!assetDiagnosticActive)return;
 assetDiagnosticActive=false;assetDiagnostics.update({enabled:false});
 if(assetDiagnosticHud)assetDiagnosticHud.hidden=true;
 assetDiagnosticLast=-1;
}
function drawAssetDiagnostics(now){
 const cfg=G?.story.S.settings;
 if(!cfg?.dev||!(cfg.devPlacement||cfg.devOverlap||cfg.devOversize)||st!==1||busy||travelOccluded||CINE||G.ui.screen==='map'){hideAssetDiagnostics();return;}
 assetDiagnosticActive=true;
 const diagnosticSol=MAP===7&&IN<0&&EXBASE?.diagnosticColliders?[...sol,...EXBASE.diagnosticColliders()]:MAP===10&&IN<0&&VILLAGE?.diagnosticColliders?[...sol,...VILLAGE.diagnosticColliders()]:sol;
 assetDiagnostics.update({enabled:true,placement:cfg.devPlacement,overlap:cfg.devOverlap,oversize:cfg.devOversize,scene:sc,sprites:IN<0?SPR:[],footprints:IN<0&&MAP===0?BLD:null,sol:diagnosticSol,circ,player:P,elev:(x,z)=>IN<0?(zone(MAP)?.elev?.(x,z)??0):0,mapKey:MAP+':'+IN+':'+BQ,now});
 assetDiagnostics.render(ren,cam);
 // Small independent readout; never overwrite the normal objective or field HUD.
 if(!assetDiagnosticHud){assetDiagnosticHud=document.createElement('aside');assetDiagnosticHud.id='asset-diagnostics-readout';assetDiagnosticHud.setAttribute('aria-live','off');assetDiagnosticHud.style.cssText='position:fixed;left:12px;bottom:max(12px,env(safe-area-inset-bottom));z-index:5;pointer-events:none;max-width:min(88vw,360px);padding:8px 10px;color:#e6d9b8;background:#0a1019ec;border:1px solid #71664c;font:14px/1.35 VT323,monospace;white-space:pre-wrap';document.body.appendChild(assetDiagnosticHud);}
 assetDiagnosticHud.hidden=false;
 const r=assetDiagnostics.inspect();
 if(r.refreshes!==assetDiagnosticLast){
  assetDiagnosticLast=r.refreshes;
  if(playtest.enabled&&MAP!==SECRET_MAP&&(r.overlap>0||r.oversize>0)&&r.refreshes%10===0)playtest.report('review','asset-placement-review','Possible footprint overlaps or unusual bounds. These are hints, not proven mesh collisions.',{overlap:r.overlap,oversize:r.oversize,area:MAP});
  const mb=n=>((n||0)/1048576).toFixed(1);
  assetDiagnosticHud.textContent='ASSET INSPECTION  •  AREA '+MAP+(IN>=0?' / ROOM '+IN:'')+'\n'+
   'Cyan placement: '+r.candidates+'  Coral suspected overlap: '+r.overlap+'\n'+
   'Amber unusual footprint: '+r.oversize+'  (review only)\n'+
   'Sample geometry: '+mb(r.geometryAttributeBytes)+' MiB | texture RGBA base est.: '+mb(r.estimatedRgbaBaseBytes)+' MiB'+(r.truncated?'\nSample capped; move closer for more.':'')+((r.issues||[]).length?'\nNearby issues:\n'+r.issues.slice(0,4).map(v=>(v.category==='overlap'?'Coral ':'Amber ')+v.name+' ('+v.x+', '+v.z+')').join('\n'):'');
 }
}

function playtestState(){
 const S=G?.story.S, life=G?.debugLifecycle?.()||{}, publicArea=MAP>=0&&(MAP<=8||MAP===10||isCoast(MAP)),ready=st===1&&life.begun&&!life.intro&&!life.loading&&!life.restoreFailed;
 const eligible=ready&&publicArea&&!life.sandbox&&!busy&&!isFainted()&&IN<0&&!(MAP===3&&CLIFF?.climb)&&!open&&!G?.open;
 const objective=ready&&publicArea&&!life.sandbox&&!busy?G.objective()?.title:'';
 return {...life,started:st===1,map:MAP,room:IN,building:BQ,x:P.x,z:P.z,busy,fainted:isFainted(),rope:!!(MAP===3&&CLIFF?.climb),pursuit:!!G?.pursuit(),worldOpen:!!open||!!G?.open,paused:document.hidden,
  objective,assignment:S?.flags?.assignmentFocus||'',flags:S?.flags||{},time:TOD?.clockStr,weather:WX?.name,hp:S?.vit?.hp,fps:FT>0?1000/FT:null,
  chartEligible:!!eligible,chartRecorded:eligible&&S?positionSurveyed(S,MAP,P.x,P.z,0):null};
}
function samplePlaytest(){
 if(!playtest.enabled)return;
 playtest.sample(()=>{
  const s=playtestState();
  if(s.begun&&!s.intro&&!s.loading&&s.map===0&&!relayPower)playtest.report('review','relay-kit-fallback','Relay power asset kit not installed; original station fallback is active.');
  if(s.map===7&&s.room<0&&!busy&&EXBASE&&EXBASE.paintedYardCount!==9)playtest.report('review','painted-yard-fallback','Some painted yard visuals are using procedural fallback.',{loaded:EXBASE.paintedYardCount??0,expected:9});
  return s;
 });
}
function loop(now){requestAnimationFrame(loop);playtest.frame(now-last);syncSecretMusic();crouchDodge.sync();dodgeButton?.sync();fixStencilMask();if(tabPaused&&setCfg.pauseBlur){hideAssetDiagnostics();last=now;return}let dt=Math.min(.05,(now-last)/1000);last=now;FT+=(dt*1000-FT)*.05;if(!st){clearPickupVisual();hideAssetDiagnostics();thinkFx.update({active:false,root:$('sui')});strikeRefraction.clear();ghuulRefraction.clear();impact.clear();impact.sync(setCfg,true);if(TITLE)titleFrame(dt,now/1000);samplePlaytest();return}
 touchInput.sync();
 if(travelOccluded){clearPickupVisual();hideAssetDiagnostics();strikeRefraction.clear();ghuulRefraction.clear();return;}
 if(busy||open||G.open||st!==1||CINE?.inFlight()||G.ui.screen==='map'){strikeRefraction.clear();ghuulRefraction.clear();}
 if(busy||G.open||st!==1||CINE?.inFlight())impact.clear();
 const worldDt=impact.advance(dt);
 if(worldDt===0 && dt>0){
  hideAssetDiagnostics();updateThinkThunkFx(dt);impact.sync(setCfg,calm);ren.setRenderTarget(null);ren.render(pS,pC);return;
 }
 dt=worldDt;
 if(st==1&&G.ui.screen!='map')upd(dt);
 syncSecretMusic(); // phase changes are heard on the committed state, not the next render
 anim(dt,now/1000);
 updateThinkThunkFx(dt);
 impact.sync(setCfg,calm);
 if(G.ui.screen!='map'){if(!CINE?.inFlight()){if(MAP===6&&EMB)EMB.renderReflections(ren,cam);if(MAP===8&&DEEPWOOD)DEEPWOOD.renderReflections(ren,cam);if(MAP===SECRET_MAP&&SECRET_AREA)SECRET_AREA.renderReflections?.(ren,cam,{quality:setCfg.qShadows?ENV.quality.tier:0});if(MAP===7&&EXBASE)EXBASE.renderReflections(ren,cam);if(caveCamera)BI.renderCaveReflections(ren,cam,{time:now/1000,quality:ENV.quality.tier,reducedMotion:calm||!setCfg.fxSway||baseMotion.matches,include:[ps]});renderPuddleReflections();if(isTide(MAP)&&IN<0)shores[MAP]?.renderActors?.(ren,cam)}ren.setRenderTarget(rt);if(CINE?.inFlight())CINE.renderApproach();else if(!CINE?.renderPov()){ren.render(sc,cam);avatarOcclusion.render(ren,cam,ps,rt,st===1&&MAP===0&&setCfg.outline&&!busy&&!open&&!G.open&&!CINE&&!travelOccluded&&!fieldPhotoDue(now));}ren.setRenderTarget(null);ren.render(pS,pC);flushFieldPhoto(ren.domElement,G.story.S,now);drawAssetDiagnostics(now)}else hideAssetDiagnostics();G.frame(dt,now/1000);samplePlaytest()}
if(DEBUG){const h=location.hash.slice(1).split(',').map(Number);if(h.length==2&&!isNaN(h[0])){P.x=h[0];P.z=h[1];cp.x=P.x;cp.z=P.z}}
window.__W={grounding:()=>groundingDiagnostics(),shoreVisuals:()=>isTide(MAP)&&shores[MAP]?{actors:shores[MAP].actorLightingDiagnostics?.(),shells:shores[MAP].environmentObjects?.length??0,hunts:shores[MAP].hunt.list.map(h=>({kind:h.s.kind,phase:h.s.phase,x:h.s.e.x,z:h.s.e.y}))}:null,reefState:()=>MAP===REEF_ID?zone(MAP)?.diagnostics():null,objectiveRoute:()=>lastObjectiveRoute?{...lastObjectiveRoute}:null,stationColliders:()=>({boxes:sol.map(b=>({...b})),circles:circ.map(c=>({...c}))}),drifterB8State:()=>({meta:lastB8Meta,scale:{x:ps.scale.x,y:ps.scale.y},position:{y:ps.position.y},loader:B8.inspect(),greeting:motion?.action==='greeting'?motion.pet:null}),assetDiagnostics:()=>assetDiagnostics.inspect(),get TITLE(){return TITLE},get room(){return IN},get busy(){return busy},get started(){return st==1},get sound(){return {state:AC&&AC.state,title:!!TSND}},get interactionState(){return motion?{action:motion.action,phase:motion.pair?.phase??null,target:motion.target??null,ground:motion.pair?.ground??null}:null},get contactState(){return {phase:CONTACTS.phase,display:CONTACTS.display}},footfallState:()=>steps.inspect(),relayPowerState:()=>relayPower?.inspect()??null,mem:()=>({...ren.info.memory}),bounds:m=>zone(m)&&zone(m).bounds,get G(){return G},get optionalEncounterTest(){if(!G?.inDeveloperSandbox()||MAP!==SECRET_MAP||!SECRET_RUNTIME)return null;const s=SECRET_RUNTIME.state;return {stage:s.stage,mode:s.mode,phase:s.phase,height:s.y,progress:s.progress,fromPond:Math.hypot(s.x-s.pond.water.x,s.z-s.pond.water.z),toLanding:s.introLeap?Math.hypot(s.x-s.introLeap.tx,s.z-s.introLeap.tz):null,parasites:SECRET_RUNTIME.parasiteState.alive,toxin:SECRET_RUNTIME.toxinState,music:aud.secretMusic?.inspect(),tacticStage:s.tacticStage,lastTacticOutcome:s.lastTacticOutcome}},act,doSwing,hasCrowbar,ENEMIES,tryRoll,PSPR,get brainOn(){return brainOn},setBrain:v=>{brainOn=!!v},brainDebug:v=>{brainDebugOn=!!v},get near(){return near},get IN(){return IN},perf:()=>({map:MAP,room:IN,sprites:SPR.length,lights:LT.length,solids:sol.length,circles:circ.length,visible:SPR.filter(s=>s.visible).length,calls:window.__W.calls(),ms:+FT.toFixed(1),fps:Math.round(1000/FT)}),get CLIFF(){return CLIFF},get FIELD(){return FIELD},PALS,palAt,get view(){return view},get CITY(){return CITY},get SHU(){return SHU},get BIMO(){return BIMO},NAV,CRIT,WX,TOD,LGT,P,start,travel,get FST(){return FST},get DEEPWOOD(){return DEEPWOOD},get MAP(){return MAP},tp:(x,z)=>{P.x=x;P.z=z;cp.x=x-BIAS;cp.z=z-BIAS},BLD,SPR,get n(){return SPR.length},grass:GRASS.count,calls:()=>{ren.info.autoReset=false;ren.info.reset();ren.setRenderTarget(rt);ren.render(sc,cam);ren.setRenderTarget(null);const c=ren.info.render.calls;ren.info.autoReset=true;return c},ground:()=>GB.cv.toDataURL('image/png'),cull:()=>SPR.filter(s=>s.visible).length};
ren.setClearColor(0x05070b,1);ren.clear();
requestAnimationFrame(loop);
bootProgress.phase('Preparing title');
openTitle();
}

boot(A,META).catch(e=>{console.error(e);playtest.report('error','boot-failed',String(e?.message??e));const ov=document.getElementById('ovs');if(ov)ov.textContent='Failed to load: '+(e?.message??String(e));});
