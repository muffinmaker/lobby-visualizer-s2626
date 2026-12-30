import * as THREE from 'three';
import { SHADERS, GLOBAL_UNIFORMS, SCENERY } from './shaders/index.js';
import { blendPaletteStops, CAMERA_UNIFORMS, DEEP_UNIFORMS, DEPTH_UNIFORMS, LIFE_UNIFORMS, MOUSE_UNIFORMS, POST_UNIFORMS, RETRO_UNIFORMS, SURFACE_UNIFORMS, WEATHER_EFFECT_UNIFORMS, WEATHER_OWN_SECTIONS, WEATHER_SHARED_UNIFORMS, WEATHER_UNIFORMS } from './uniformSpecs.js';
import { AutoMouse, panPerScreen } from './autoMouse.js';
import { LOOK_UP_MOST, PLACES, SPIN_OF_TURN, TILTS_IN_3D, TurnClock, turnMatrix } from './turning.js';
import { getSpecMap, toShaderValues, uiToShader } from './uniformMap.js';
import { calmValues } from './calmMode.js';
import { paletteCurve } from './paletteGlsl.js';
import { TrailOverlap } from './trailOverlap.js';
import { LiquidTrails } from './liquidTrails.js';
import { UniformSmoother } from './UniformSmoother.js';
import { Echo } from './echo.js';
import { dissolveSeconds, isChoice, PictureDissolve, SettingGlides } from './smoothChanges.js';
import { SpectrumBands } from './spectrumBands.js';
import { ReactionDiffusionSim } from './reactionDiffusion.js';
import { CyclicSim, LifeSim } from './cellSims.js';
import { FrostSim, GemSim } from './crystalSims.js';
import { ParticleSim } from './particleSim.js';
import { SURFACE_POST_GLSL } from './surface.js';
import { SurfaceMaps } from './surfaceMaps.js';
import { LookAhead } from './lookAhead.js';
import { WarmUp } from './warmUp.js';
import { SpotFinder, Taps, usesTaps } from './taps.js';
import { EndlessZoom, TOGETHER, ZOOM_MAIN } from './endlessZoom.js';
import { SEED_BLEND, SEED_KEY, seedSteps } from './seed.js';
import { GO_ROUND, LIFE_OFF, LifeCycle, REBIRTH_BLEND, SHOW_LIFE_FROM, START_AGE, usesPlants } from './lifeCycle.js';

// In the list Wrap onto (uFx3dShape): 5 cube, 7 diamond and 8 room turn as a whole. On 6, the donut, and 9 and up,
// its relatives, the picture runs along the ring.
const isRing = (shape) => shape === 6 || shape > 8;
// "Flow into the next" (uFx3dFlow): these change into each other in this order, round and round, from the chosen one on.
// Neighbors are chosen so that nothing breaks into pieces on the way. The linked rings (13) stand between two donuts:
// a donut splits into them.
const FLOW_ORDER = [6, 9, 14, 10, 12, 11, 6, 13];
const FLOW_SECONDS = 16; // how long one change takes
const SIM_CLASSES = {
  reactionDiffusion: ReactionDiffusionSim,
  life: LifeSim,
  cyclic: CyclicSim,
  frost: FrostSim,
  gem: GemSim,
  particles: ParticleSim,
};

const FULLSCREEN_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const TRAIL_FRAG = `
uniform sampler2D uPrev;
uniform float uDecay;
uniform vec3 uFadeColor;
uniform float uPreserveHue;
uniform float uLongFade;
uniform float uGhost;
uniform float uCarry;
uniform float uCarryClock;
uniform float uAspect;
varying vec2 vUv;

// Flowing trails (uSpiroFlow): older paint is carried along by slow, winding currents.
vec2 carried(vec2 uv) {
  vec2 p = (uv - 0.5) * vec2(uAspect, 1.0);
  float t = uCarryClock;
  vec2 v = vec2(
    sin(p.y * 6.3 + t * 0.31) + 0.6 * sin(p.y * 13.1 - t * 0.47 + p.x * 3.0),
    sin(p.x * 5.9 - t * 0.27) + 0.6 * sin(p.x * 12.3 + t * 0.41 - p.y * 3.0));
  v += p * 1.3;
  return uv - v * uCarry / vec2(uAspect, 1.0);
}

void main() {
  vec4 prev = texture2D(uPrev, uCarry > 0.0 ? carried(vUv) : vUv);
  if (uDecay > 0.9995) {
    gl_FragColor = prev;
    return;
  }
  if (uLongFade > 0.5) {
    // Long fades: small steps toward the background, never smaller than the buffer can store.
    vec3 off = prev.rgb - uFadeColor;
    if (uGhost < 0.5 || max(max(abs(off.r), abs(off.g)), abs(off.b)) > 0.11) {
      prev.rgb -= sign(off) * min(max(abs(off) * (1.0 - uDecay), vec3(1.0 / 255.0)), abs(off));
    }
  } else if (uPreserveHue > 0.5) {
    // Keep the stroke color. Only crush bright buildup when the trail is set to fade.
    // The buffer has 256 steps per color: without the extra step, faint marks would round back up
    // to the same value forever. That is the "Faint leftovers" look (uGhost), kept for older presets.
    float fadeStep = uGhost > 0.5 ? 0.0 : 1.0 / 255.0;
    prev.rgb = min(prev.rgb * uDecay, max(prev.rgb - fadeStep, min(prev.rgb, uFadeColor)));
    if (uDecay < 0.9) {
      float peak = max(max(prev.r, prev.g), prev.b);
      if (peak > 0.98) prev.rgb *= 0.98 / peak;
    }
  } else {
    prev.rgb = mix(uFadeColor, prev.rgb, uDecay);
    // Additive strokes can clip to white — ease bright buildup back toward the fade tint.
    float lum = dot(prev.rgb, vec3(0.299, 0.587, 0.114));
    float wash = smoothstep(0.32, 0.88, lum);
    prev.rgb = mix(prev.rgb, mix(uFadeColor, prev.rgb, 0.42), wash * 0.82);
  }
  gl_FragColor = vec4(prev.rgb, 1.0);
}`;

// Final pass, run once a frame on the finished picture (after any mixer layers).
// 1. camera: where to read from (zoom, angle, spin, pulse, orbit, sway, pointer, ripples)
// 2. lens: fisheye, shiny floor, 3D tilt, waving cloth, wave warp, 3D shape, repeat, mirror, glitch slices, pixelate
// 3. color: stand out in 3D, matte, texture (visuals without surfaces of their own), 3D glasses, chromatic, glow, edges, raised surface, depth shading, contrast, hue, halftone, vignette, grain, scanlines, posterize, beat
// Every effect at 0 leaves the picture untouched, and the heavier ones are skipped then.
const POST_GLSL = `
uniform float uVignette;
uniform float uGrain;
uniform float uChroma;
uniform float uContrast;
uniform float uGlobalHue;
uniform float uScanlines;
uniform float uPosterize;
uniform float uBeatPunch;
uniform float uBeat;
uniform float uFxGlow;
uniform float uFxEdges;
uniform float uFxMirror;
uniform float uMirSlices;
uniform float uMirAngle;
uniform float uMirX;
uniform float uMirY;
uniform float uMirFlip;
uniform float uFxTile;
uniform float uFxTileStyle;
uniform float uFxBorder;
uniform float uFx3dShape;
uniform float uFx3dShade;
uniform float uFx3dFlow;
uniform vec3 uFlow; // the shape it was, the shape it becomes, and how far it is (0 to 1)
uniform float uFx3dRelief;
uniform float uFx3dGlasses;
uniform float uFx3dBuild;
uniform float uFx3dHeight;
uniform float uFx3dBlock;
uniform float uFx3dCloth;
uniform float uFx3dFloor;
uniform vec2 uTilt;
uniform float uTravel;
uniform vec2 uEye;
uniform float uSwing;
uniform float uFxPixelate;
uniform float uFxHalftone;
uniform float uFxWarp;
uniform float uFxFisheye;
uniform float uFxGlitch;
uniform float uFxSnow;
uniform float uFxRain;
uniform float uFxConfetti;
uniform float uFxSparkle;
uniform float uFxBokeh;
uniform float uFxLeak;
uniform float uFxLightning;
uniform float uWxDirection;
uniform float uWxSize;
uniform float uWxCount;
uniform float uWxRandom;
uniform float uWxSoft;
uniform float uWxStrength;
uniform float uWxGlow;
uniform float uWxSwirl;
uniform float uWxColor;
uniform float uWxClock;
uniform vec2 uWxTimes[6];
uniform float uWxWindNow;
uniform float uWxDepth;
uniform vec4 uFlyLayers[19];
uniform vec2 uFlyShift[19];
uniform float uWxFly;
uniform float uWxLand;
uniform float uSnowColor;
uniform float uRainColor;
uniform float uConfColor;
uniform float uTwinkleColor;
uniform float uLightsColor;
uniform float uBoltColor;
uniform float uWxMineR;
uniform float uWxMineG;
uniform float uWxMineB;
uniform float uSnowMineR;
uniform float uSnowMineG;
uniform float uSnowMineB;
uniform float uRainMineR;
uniform float uRainMineG;
uniform float uRainMineB;
uniform float uConfMineR;
uniform float uConfMineG;
uniform float uConfMineB;
uniform float uTwinkleMineR;
uniform float uTwinkleMineG;
uniform float uTwinkleMineB;
uniform float uLightsMineR;
uniform float uLightsMineG;
uniform float uLightsMineB;
uniform float uLeakMineR;
uniform float uLeakMineG;
uniform float uLeakMineB;
uniform float uBoltMineR;
uniform float uBoltMineG;
uniform float uBoltMineB;
uniform float uSnowSize;
uniform float uSnowCount;
uniform float uSnowShape;
uniform float uSnowSway;
uniform float uSnowGround;
uniform float uRainSize;
uniform float uRainCount;
uniform float uRainLength;
uniform float uRainSplash;
uniform float uRainGlass;
uniform float uConfSize;
uniform float uConfCount;
uniform float uConfShape;
uniform float uConfShine;
uniform float uTwinkleSize;
uniform float uTwinkleCount;
uniform float uTwinkleShape;
uniform float uTwinkleRays;
uniform float uLightsSize;
uniform float uLightsCount;
uniform float uLightsShape;
uniform float uLightsRim;
uniform float uLeakSize;
uniform float uLeakColors;
uniform float uLeakRays;
uniform float uBoltFork;
uniform float uBoltFlash;
uniform float uBoltStrike; // 1 while a flash is due (updateLightning)
uniform float uFxRetroColors;
uniform float uFxDither;
uniform float uFxCrt;
uniform float uFxVhs;
uniform float uFxRollBar;
uniform float uFxStatic;
uniform float uFxOldFilm;
uniform float uClock;
uniform float uAspect;
uniform vec2 uResolution;
uniform vec2 uCamOffset;
uniform float uCamZoom;
uniform float uCamAngle;
uniform vec4 uRipples[16];
uniform int uRippleCount;
uniform float uRippleLife;
uniform vec3 uRippleTint;
uniform float uViewRippleColor;
uniform float uRipple;
uniform float uRippleStyle;
uniform float uRippleSize;
uniform float uRippleGlow;
float gRippleGlow = 0.0;
vec3 gRippleTint = vec3(0.0);
${SURFACE_POST_GLSL}

// Read outside the 0–1 picture as a mirror image, so zooming out or warping never shows an edge
// (the default for "Past the edges").
vec2 foldUv(vec2 uv) {
  return 1.0 - abs(1.0 - mod(uv, 2.0));
}

float hash12(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

// A full-strength color from around the color wheel (0–1).
vec3 wheelColor(float hue) {
  return 0.5 + 0.5 * cos(6.2831853 * (hue + vec3(0.0, 0.6667, 0.3333)));
}

// While one shape flows into the next, a pixel shows a spot of the picture for each: how far the other spot is
// from the first, and how much of it shows. sampleFold mixes them, so every effect works on both.
vec2 gOther = vec2(0.0);
float gFlow = 0.0;

// Depth shading for this pixel, set by tiltPlane and wrapShape (1 = full brightness).
float gShade = 1.0;

// 3D tilt: look at the picture as a flat screen that leans (x) and turns (y).
vec2 tiltPlane(vec2 p) {
  float cx = cos(uTilt.x);
  float sx = sin(uTilt.x);
  float cy = cos(uTilt.y);
  float sy = sin(uTilt.y);
  vec3 u = vec3(cy, 0.0, -sy);
  vec3 v = vec3(sy * sx, cx, cy * sx);
  vec3 n = vec3(sy * cx, -sx, cy * cx);
  const float EYE = 1.4;
  float facing = EYE * n.z - dot(p, n.xy);
  float dist = EYE * n.z / max(facing, 0.08);
  vec3 hit = vec3(p * dist, EYE - EYE * dist);
  gShade *= smoothstep(0.08, 0.2, facing) * mix(1.0, clamp(1.6 - 0.6 * dist, 0.0, 1.0), uFx3dShade);
  return vec2(dot(hit, u), dot(hit, v));
}

// Waving cloth: the picture hangs like a flag. High folds come closer and catch the light.
vec2 clothWave(vec2 p) {
  float a = p.x * 5.0 + p.y * 1.6 - uSwing * 3.0;
  float b = p.x * 2.3 - p.y * 3.4 + uSwing * 2.0;
  float height = 0.6 * sin(a) + 0.4 * sin(b);
  vec2 slope = 0.6 * cos(a) * vec2(5.0, 1.6) + 0.4 * cos(b) * vec2(2.3, -3.4);
  gShade *= clamp(1.0 + uFx3dCloth * uFx3dShade * 0.3 * dot(slope, vec2(-0.7, 0.7)), 0.15, 1.7);
  return p * (1.0 - 0.2 * uFx3dCloth * height) - slope * uFx3dCloth * 0.016;
}

// Shiny floor: the whole scene moves up to make room, and the floor below it mirrors it.
vec2 shinyFloor(vec2 p) {
  float top = -0.5 + 0.4 * uFx3dFloor;
  float room = 0.5 - top;
  vec2 q = vec2(p.x, p.y - 0.5 * (top + 0.5)) / room;
  if (p.y < top) {
    float down = 2.1 * (-0.5 - q.y); // seen at a flat angle, so the mirror image is squeezed
    q.y = -0.5 + down;
    q.x += 0.012 * sin(down * 60.0 / (0.4 + down) + uSwing * 5.0) * smoothstep(0.0, 0.1, down);
    gShade *= mix(0.62, 0.12, smoothstep(0.0, 1.1, down)) * smoothstep(0.0, 0.016, down);
  }
  return q;
}

mat3 turnXY(float x, float y) {
  float cx = cos(x);
  float sx = sin(x);
  float cy = cos(y);
  float sy = sin(y);
  return mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy) * mat3(1.0, 0.0, 0.0, 0.0, cx, sx, 0.0, -sx, cx);
}

// Turned by hand (src/turning.js). A direction as the shape sees it, or as you see the room around you.
// z points at the viewer. Without a turn this changes nothing.
uniform mat3 uShapeTurn;
uniform float uFineLines; // 1: a line drawing lies on the shape, see fineLines()
uniform float uShapeTurned; // 0 to 1: how far, so the back of a globe comes with it

// Round the shape and back again without a seam. Seen from the front, the picture is spread as it always was;
// its two ends only meet at the back, so the more it is turned, the more the whole of it goes round once.
float goRound(float around, float wide) {
  float full = uAspect / 3.1415927 * max(1.0, floor(1.0 / uAspect + 0.5));
  return around * mix(wide, full, uShapeTurned);
}

// The solid shapes: a ray from the eye meets 5 a cube, 6 a donut, 7 a diamond, 8 the inside of a room.
// The turning ones use whole multiples of uTravel, which starts over after a full turn.
vec2 solidShape(vec2 p, out float cover, out float light) {
  const vec3 SUN = vec3(-0.42, 0.66, 0.62);
  cover = 1.0;
  if (uFx3dShape > 7.5) {
    vec3 rd = turnXY(0.16 * sin(uSwing), 2.0 * uTravel) * uShapeTurn * vec3(p * 1.7, -1.0);
    vec3 size = vec3(uAspect, 1.0, uAspect);
    vec3 far = size / max(abs(rd), 1e-4);
    float t = min(far.x, min(far.y, far.z));
    vec3 hit = rd * t;
    vec3 gap = size - abs(hit);
    vec2 at;
    float corner;
    if (far.y <= t) {
      at = hit.xz;
      corner = min(gap.x, gap.z);
      light = rd.y > 0.0 ? 0.9 : 0.6;
    } else if (far.x <= t) {
      at = vec2(hit.z * sign(rd.x), hit.y);
      corner = min(gap.y, gap.z);
      light = 0.8;
    } else {
      at = vec2(-hit.x * sign(rd.z), hit.y);
      corner = min(gap.y, gap.x);
      light = 1.0;
    }
    light *= mix(0.25, 1.0, smoothstep(0.0, 0.45, corner));
    return at * 0.5;
  }
  if (uFx3dShape > 5.5 && uFx3dShape < 6.5) {
    mat3 m = transpose(uShapeTurn) * turnXY(0.95 + 0.25 * sin(uSwing), 0.3 * sin(uSwing * 2.0));
    vec3 ro = vec3(0.0, 0.0, 4.0) * m;
    vec3 rd = normalize(vec3(p * 0.82, -1.0)) * m;
    float t = 2.2;
    float near = 1.0;
    vec3 at = ro;
    for (int i = 0; i < 36; i++) {
      at = ro + rd * t;
      float d = length(vec2(length(at.xy) - 1.0, at.z)) - 0.45;
      near = min(near, d / t);
      if (d < 0.001 || t > 6.0) break;
      t += d;
    }
    cover = smoothstep(0.0025, 0.0005, near);
    vec2 ring = normalize(at.xy + 1e-5);
    vec2 tube = vec2(length(at.xy) - 1.0, at.z);
    vec3 n = normalize(vec3(ring * tube.x, tube.y));
    light = 0.16 + 0.84 * max(dot(n, SUN * m), 0.0);
    return vec2(atan(at.y, at.x) / 3.1415927 * uAspect + uTravel, atan(tube.y, tube.x) / 3.1415927);
  }
  bool cube = uFx3dShape < 5.5;
  mat3 m = turnXY(cube ? 0.5 + 0.2 * sin(uSwing) : 0.18 * sin(uSwing), 3.0 * uTravel) * uShapeTurn;
  // turnXY turns the eye around the shape; the light stays with the eye.
  vec3 ro = m * vec3(0.0, 0.0, 4.2);
  vec3 rd = m * normalize(vec3(p * 0.97, -1.0));
  vec3 sun = m * SUN;
  float tIn = -1e4;
  float tOut = 1e4;
  vec3 n = vec3(0.0, 0.0, 1.0);
  for (int i = 0; i < 4; i++) {
    vec3 side;
    float size = 1.0;
    if (cube) {
      if (i > 2) break;
      side = i == 0 ? vec3(1.0, 0.0, 0.0) : i == 1 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
    } else {
      side = i == 0 ? vec3(0.56, 0.45, 0.56) : i == 1 ? vec3(-0.56, 0.45, 0.56) : i == 2 ? vec3(0.56, 0.45, -0.56) : vec3(-0.56, 0.45, -0.56);
      size = 0.72;
    }
    float along = dot(rd, side);
    along = abs(along) < 1e-5 ? 1e-5 : along;
    float from = dot(ro, side);
    float a = (-size * sign(along) - from) / along;
    float b = (size * sign(along) - from) / along;
    if (a > tIn) {
      tIn = a;
      n = -side * sign(along);
    }
    tOut = min(tOut, b);
  }
  cover = smoothstep(0.0, 0.03, tOut - tIn);
  vec3 hit = ro + rd * tIn;
  light = 0.22 + 0.78 * max(dot(normalize(n), sun), 0.0);
  vec2 at;
  if (cube) {
    if (abs(n.x) > 0.5) at = vec2(-hit.z * n.x, hit.y);
    else if (abs(n.y) > 0.5) at = vec2(hit.x, -hit.z * n.y);
    else at = vec2(hit.x * n.z, hit.y);
    light *= mix(0.45, 1.0, smoothstep(0.0, 0.035, 1.0 - max(abs(at.x), abs(at.y))));
  } else {
    at = vec2(dot(hit.xz, normalize(vec2(n.z, -n.x))), hit.y * 0.8);
  }
  return at * 0.5;
}

// The relatives of the donut: 9 a knot, 10 a rope ring, 11 a twisted ring, 12 a Moebius ring, 13 two linked rings, 14 a coil ring.
// All but the linked rings are strands that wind around a ring. One strand goes round several times before it meets
// its own start, so the picture runs along the whole of it without a seam.
// Gives the distance to the shape. spot: where on the picture; x is in picture widths, and even after the whole strand.
// whole: how much of it is this shape, 1 unless it is flowing into another one.
float oneRing(float shape, float whole, vec3 at, out vec2 spot) {
  const float TURN = 6.2831853;
  if (uFx3dFlow > 0.5 && shape < 8.5) { // the donut itself, for when it flows into another one
    vec2 tube = vec2(length(at.xy) - 1.0, at.z);
    spot = vec2(atan(at.y, at.x), atan(tube.y, tube.x)) * 2.0 / TURN;
    return length(tube) - 0.45;
  }
  if (shape > 12.5 && shape < 13.5) {
    // whole: 1 is linked, 0 is both in the same place, as one donut.
    float far = 0.4 * whole;
    float size = 1.0 - 0.2 * whole;
    float tip = 0.25 * TURN * whole;
    vec3 a = vec3(at.x + far, at.y, at.z);
    vec3 b = vec3(at.x - far, at.y * cos(tip) + at.z * sin(tip), at.z * cos(tip) - at.y * sin(tip));
    vec2 tubeA = vec2(length(a.xy) - size, a.z);
    vec2 tubeB = vec2(length(b.xy) - size, b.z);
    bool first = dot(tubeA, tubeA) < dot(tubeB, tubeB);
    vec2 tube = first ? tubeA : tubeB;
    vec2 ring = first ? a.xy : b.xy;
    spot = vec2(2.0 * atan(ring.y, ring.x) / TURN + (first ? 0.0 : 1.0), abs(atan(tube.y, tube.x)) / TURN - 0.25);
    return length(tube) - mix(0.45, 0.23, whole);
  }
  float around = atan(at.y, at.x);
  float far = max(length(at.xy), 0.05);
  if (shape > 13.5) {
    // A wire wound 11 times around a ring that isn't there.
    const float WINDS = 11.0;
    vec2 tube = vec2(far - 1.0, at.z);
    float angle = atan(tube.y, tube.x);
    float off = around * WINDS - angle;
    float wind = floor(off / TURN + 0.5);
    float lean = far / WINDS;
    vec2 wire = vec2(length(tube) - 0.33, (off - wind * TURN) * lean * 0.33 / sqrt(0.1089 + lean * lean));
    spot = vec2((angle / TURN + wind) / WINDS * 12.0, abs(atan(wire.y, wire.x)) / TURN - 0.25);
    return length(wire) - 0.105;
  }
  // strands: how many you see in a cut. winds: how often they wind around in one round; times strands it is one
  // more than a multiple of strands, so after one round each strand goes on as the next one.
  bool knot = shape < 9.5;
  bool rope = shape > 9.5 && shape < 10.5;
  bool twisted = shape > 10.5 && shape < 11.5;
  float strands = knot ? 2.0 : rope ? 3.0 : twisted ? 4.0 : 2.0;
  float winds = knot ? 1.5 : rope ? 10.0 / 3.0 : twisted ? 1.25 : 0.5;
  float middle = knot ? 0.88 : rope ? 1.0 : twisted ? 1.0 : 0.95;
  float pictures = knot ? 6.0 : rope ? 10.0 : twisted ? 16.0 : 6.0;
  vec2 cut = vec2(far - middle, at.z);
  float strand = floor((atan(cut.y, cut.x) - winds * around) * strands / TURN + 0.5);
  float turn = winds * around + strand * TURN / strands;
  float c = cos(turn);
  float s = sin(turn);
  float steep = winds / far;
  float slow = 1.0 / sqrt(1.0 + dot(cut, cut) * steep * steep);
  cut = vec2(cut.x * c + cut.y * s, cut.y * c - cut.x * s);
  spot.x = (around / TURN + mod(strand, strands)) / strands * pictures;
  if (knot || rope) {
    float out1 = knot ? 0.36 : 0.25;
    cut.x -= out1;
    // A strand that leans is still round. While it melts, all strands get the same correction, or cracks show between them.
    float rise = winds * out1 / (middle + out1 * c * pow(whole, 6.0));
    cut.y /= sqrt(1.0 + rise * rise);
    spot.y = abs(atan(cut.y, cut.x)) / TURN - 0.25;
    return (length(cut) - (knot ? 0.23 : 0.2)) * 0.75;
  }
  vec2 size = twisted ? vec2(0.32) : vec2(0.045, 0.47);
  spot.y = cut.y / size.y * 0.5;
  vec2 over = abs(cut) - size + 0.03;
  return (length(max(over, 0.0)) + min(max(over.x, over.y), 0.0) - 0.03) * slow;
}

// The same for the shape of this moment: halfway between two of them it is a bit fatter, or thin parts would vanish.
// other: the spot on the shape it becomes.
float ringDistance(vec3 at, out vec2 spot, out vec2 other) {
  other = vec2(0.0);
  if (uFx3dFlow < 0.5) return oneRing(uFx3dShape, 1.0, at, spot);
  float d = oneRing(uFlow.x, 1.0 - uFlow.z, at, spot);
  if (uFlow.z <= 0.0) return d;
  float next = oneRing(uFlow.y, uFlow.z, at, other);
  if (uFlow.x > 12.5 && uFlow.x < 13.5) return d; // the linked rings become a donut by themselves
  if (uFlow.y > 12.5 && uFlow.y < 13.5) return next;
  return mix(d, next, uFlow.z) - 0.3 * uFlow.z * (1.0 - uFlow.z) * min(1.0, length(at.xy) * 2.5); // not in the hole, where nothing is near
}

float ringLean(float shape) {
  return shape < 8.5 ? 0.95 : shape < 9.5 ? 0.35 : shape < 11.5 ? 0.85 : shape < 12.5 ? -0.95 : shape < 13.5 ? 0.6 : 0.85;
}

vec2 ringShape(vec2 p, out float cover, out float light) {
  const vec3 SUN = vec3(-0.42, 0.66, 0.62);
  float lean = uFx3dFlow < 0.5 ? ringLean(uFx3dShape) : mix(ringLean(uFlow.x), ringLean(uFlow.y), uFlow.z);
  mat3 m = transpose(uShapeTurn) * turnXY(lean + 0.25 * sin(uSwing), 0.3 * sin(uSwing * 2.0));
  vec3 ro = vec3(0.0, 0.0, 4.0) * m;
  p *= max(1.0, 0.9 / uAspect); // on a tall screen the whole ring fits the width
  vec3 rd = normalize(vec3(p * 0.82, -1.0)) * m;
  cover = 0.0;
  light = 0.0;
  // Only rays that come near it have to look for it.
  float mid = -dot(ro, rd);
  float half2 = 2.4 - dot(ro, ro) + mid * mid;
  if (half2 <= 0.0) return vec2(0.0);
  float reach = sqrt(half2);
  float t = mid - reach;
  float near = 1.0;
  vec2 spot;
  vec2 other;
  vec3 at = ro;
  // A ray that only touches the rim takes its color from where it came nearest, not from where it ended up behind it.
  vec3 best = ro;
  vec2 bestSpot = vec2(0.0);
  vec2 bestOther = vec2(0.0);
  for (int i = 0; i < 64; i++) {
    at = ro + rd * t;
    float d = ringDistance(at, spot, other);
    if (d / t < near) {
      near = d / t;
      best = at;
      bestSpot = spot;
      bestOther = other;
    }
    if (d < 0.001 || t > mid + reach) break;
    t += d * 0.9;
  }
  cover = smoothstep(0.0025, 0.0005, near);
  if (cover <= 0.0) return vec2(0.0);
  at = best;
  spot = bestSpot;
  other = bestOther;
  vec2 e = vec2(1.0, -1.0) * 0.002;
  vec2 skip;
  vec2 skip2;
  vec3 n = normalize(e.xyy * ringDistance(at + e.xyy, skip, skip2) + e.yyx * ringDistance(at + e.yyx, skip, skip2)
    + e.yxy * ringDistance(at + e.yxy, skip, skip2) + e.xxx * ringDistance(at + e.xxx, skip, skip2));
  light = 0.16 + 0.84 * max(dot(n, SUN * m), 0.0);
  // Darker where another strand is close by.
  light *= mix(0.35, 1.0, clamp(ringDistance(at + n * 0.14, skip, skip2) / 0.11, 0.0, 1.0));
  // A tall screen has narrow pictures: more of them, so they are not stretched.
  vec2 wide = vec2(max(1.0, floor(1.0 / uAspect + 0.5)) * uAspect, 1.0);
  if (uFx3dFlow > 0.5) {
    gFlow = uFlow.z;
    gOther = other * wide + vec2(uTravel, 0.0);
  }
  return spot * wide + vec2(uTravel, 0.0);
}

// Wrap the picture onto a shape: 1 globe, 2 column, 3 tunnel, 4 floor and ceiling, 5 to 8 see solidShape, 9 and up ringShape.
vec2 wrapShape(vec2 p) {
  float cover = 1.0;
  float light = 1.0;
  if (uFx3dShape > 8.5 || (uFx3dFlow > 0.5 && uFx3dShape > 5.5 && uFx3dShape < 6.5)) {
    p = ringShape(p, cover, light);
  } else if (uFx3dShape > 4.5) {
    p = solidShape(p, cover, light);
  } else if (uFx3dShape < 1.5) {
    vec2 g = p / 0.46;
    float r2 = dot(g, g);
    float z = sqrt(max(1.0 - r2, 0.0));
    cover = smoothstep(1.0, 0.975, r2);
    light = 0.12 + 0.88 * z;
    vec3 n = uShapeTurn * vec3(g, max(z, 1e-4));
    p = vec2(goRound(atan(n.x, n.z), 0.31830989) + uTravel, asin(clamp(n.y, -1.0, 1.0)) / 3.1415927);
  } else if (uFx3dShape < 2.5) {
    float x = p.x / 0.5;
    float z = sqrt(max(1.0 - x * x, 0.0));
    cover = smoothstep(1.0, 0.98, abs(x));
    light = 0.12 + 0.88 * z;
    vec3 n = uShapeTurn * vec3(clamp(x, -1.0, 1.0), 0.0, z); // only turned sideways, see updateCamera
    p = vec2(goRound(atan(n.x, max(abs(n.z), 1e-5) * (n.z < 0.0 ? -1.0 : 1.0)), 0.5) + uTravel, p.y * (1.25 - 0.25 * z));
  } else if (uFx3dShape < 3.5) {
    vec3 rd = uShapeTurn * vec3(p, -0.25);
    p = rd.xy;
    float far = -rd.z;
    float r = max(length(p), 1e-3);
    float open = r * 0.25 / max(abs(far), 0.02);
    cover = smoothstep(0.015, 0.07, open);
    light = smoothstep(0.0, 0.42, open);
    p = vec2(atan(p.y, p.x) / 3.1415927 * uAspect, far / r + uTravel);
  } else {
    vec3 rd = uShapeTurn * vec3(p, -0.25);
    p = rd.xy;
    float h = max(abs(p.y), 1e-3);
    float open = h * 0.25 / max(length(vec2(rd.x * uShapeTurned, rd.z)), 0.02);
    cover = smoothstep(0.01, 0.05, open);
    light = smoothstep(0.0, 0.35, open);
    p = vec2(p.x * 0.4 / h, -rd.z / h + uTravel);
  }
  gShade *= cover * mix(1.0, light, uFx3dShade);
  return p;
}

// Repeat the picture in a grid: 0 mirrored copies, 1 plain copies, 2 bricks.
vec2 tileUv(vec2 q) {
  q = (q - 0.5) * uFxTile + 0.5;
  if (uFxTileStyle < 0.5) return foldUv(q);
  if (uFxTileStyle > 1.5) q.x += 0.5 * mod(floor(q.y), 2.0);
  return fract(q);
}

// Mirror: 1 left-right, 2 top-bottom, 3 four ways, 4 kaleidoscope, 5 diagonal, 6 spin copies.
vec2 mirrorUv(vec2 q) {
  vec2 mid = vec2(0.5 + uMirX, 0.5 + uMirY);
  float c = cos(uMirAngle);
  float s = sin(uMirAngle);
  float side = uMirFlip > 0.5 ? -1.0 : 1.0;
  vec2 k = (q - mid) * vec2(uAspect, 1.0);
  k = mat2(c, -s, s, c) * k * side;
  if (uFxMirror < 1.5) k.x = -abs(k.x);
  else if (uFxMirror < 2.5) k.y = -abs(k.y);
  else if (uFxMirror < 3.5) k = -abs(k);
  else if (uFxMirror > 4.5 && uFxMirror < 5.5) {
    if (k.x + k.y > 0.0) k = -k.yx;
  } else {
    float seg = 6.2831853 / max(uMirSlices, 2.0);
    float ang = mod(atan(k.y, k.x), seg) - seg * 0.5;
    if (uFxMirror < 4.5) ang = abs(ang);
    k = length(k) * vec2(cos(ang), sin(ang));
  }
  k = mat2(c, s, -s, c) * k * side;
  return k / vec2(uAspect, 1.0) + mid;
}

// Everything that happens on the picture itself, after the camera and the 3D shape.
vec2 ontoPicture(vec2 p) {
  p.x /= uAspect;
  vec2 q = p + 0.5;
  // On a 3D shape the picture runs on past its own edges, so fold it back into view first.
  if (uFx3dShape > 0.5) q = foldUv(q);
  if (uFxTile > 1.5) q = tileUv(q);
  if (uFxMirror > 0.5) q = mirrorUv(q);
  // Glitch: a few horizontal slices jump sideways now and then.
  if (uFxGlitch > 0.02) {
    float t = floor(uClock * 8.0);
    float band = floor(q.y * 18.0);
    float jump = hash12(vec2(band, t));
    if (jump > 1.0 - 0.35 * uFxGlitch) q.x += (hash12(vec2(t, band)) - 0.5) * 0.18 * uFxGlitch;
  }
  // Pixelate: snap to blocks up to about 1/40 of the screen height.
  if (uFxPixelate > 0.001) {
    float blocks = mix(uResolution.y * 0.5, 24.0, pow(uFxPixelate, 0.6));
    vec2 cells = vec2(blocks * uAspect, blocks);
    q = (floor(q * cells) + 0.5) / cells;
  }
  return q;
}

vec2 cameraUv(vec2 uv) {
  vec2 p = uv - 0.5;
  p.x *= uAspect;
  float r = length(p);
  // Fisheye: bulge the middle out.
  if (uFxFisheye > 0.001) {
    p *= mix(1.0, 0.55 + 0.75 * r * r, uFxFisheye);
  }
  // Tap ripples: run out from where you clicked or tapped. uRippleStyle picks the kind:
  // 0 rings, 1 splash, 2 swirl, 3 shockwave, 4 jelly, 5 bubble. uRippleSize sets how far they go.
  // uRipples holds only the ones on screen: spot (xy), age (z) and strength (w), see updateRipples.
  gRippleGlow = 0.0;
  if (uRippleCount > 0) {
    float sz = max(uRippleSize, 0.2);
    for (int i = 0; i < 16; i++) {
      if (i >= uRippleCount) break;
      vec4 rp = uRipples[i];
      float age = rp.z;
      float bend = uRipple * rp.w;
      vec2 at = vec2((rp.x - 0.5) * uAspect, rp.y - 0.5);
      vec2 d = p - at;
      float dist = length(d);
      vec2 dir = normalize(d + 1e-5);
      float fade = max(1.0 - age / uRippleLife, 0.0);
      float f2 = fade * fade;
      float glow = 0.0;
      if (uRippleStyle < 0.5) {
        // Rings: one smooth ring.
        float ring = exp(-pow((dist - age * 0.55 * sz) * 14.0, 2.0));
        p -= dir * ring * f2 * 0.035 * bend;
        glow = ring * f2;
      } else if (uRippleStyle < 1.5) {
        // Splash: a bundle of waves, like a stone dropped in water.
        float x = dist - age * 0.45 * sz;
        float wave = sin(x * 70.0) * exp(-pow(x * 7.0, 2.0));
        p -= dir * wave * f2 * 0.022 * bend;
        glow = abs(wave) * f2 * 0.8;
      } else if (uRippleStyle < 2.5) {
        // Swirl: twists the picture around the spot, then lets go.
        float r = 0.06 + age * 0.22 * sz;
        float twist = f2 * exp(-pow(dist / r, 2.0));
        float turn = 3.2 * bend * twist;
        float cs = cos(turn);
        float sn = sin(turn);
        p = at + mat2(cs, sn, -sn, cs) * d;
        glow = 0.48 * twist * (uRipple > 0.0 ? uRipple : 0.6);
      } else if (uRippleStyle < 3.5) {
        // Shockwave: one fast, sharp, strong ring that is over quickly.
        float life = clamp(1.0 - age / (uRippleLife * 0.5), 0.0, 1.0);
        float ring = exp(-pow((dist - age * 1.1 * sz) * 32.0, 2.0));
        p -= dir * ring * life * life * 0.09 * bend;
        glow = ring * life * 1.4;
      } else if (uRippleStyle < 4.5) {
        // Jelly: the area around the spot wobbles like jelly.
        float reach = exp(-dist * 3.5 / sz);
        p += vec2(sin(age * 17.0 + d.y * 28.0), cos(age * 15.0 + d.x * 28.0)) * reach * f2 * 0.022 * bend;
        glow = reach * f2 * 0.25;
      } else {
        // Bubble: a magnifying bubble grows from the spot and pops.
        float r = 0.05 + age * 0.3 * sz;
        float inside = clamp(1.0 - dist / r, 0.0, 1.0);
        p = at + d * (1.0 - inside * inside * 0.8 * bend * f2);
        glow = smoothstep(0.0, 0.12, inside) * smoothstep(0.35, 0.0, inside) * f2;
      }
      glow *= rp.w;
      gRippleGlow += glow;
      if (uViewRippleColor > 0.5) {
        vec3 tint = uRippleTint;
        if (uViewRippleColor < 1.5) tint = wheelColor(atan(dir.y, dir.x) / 6.2831853 + age * 0.15);
        else if (uViewRippleColor < 2.5) tint = wheelColor(hash12(rp.xy * 7.0));
        gRippleTint += tint * glow;
      }
    }
  }
  if (uFx3dFloor > 0.001) p = shinyFloor(p);
  if (abs(uTilt.x) + abs(uTilt.y) > 0.0005) p = tiltPlane(p);
  // Camera: angle + spin, zoom (+ pulse), offset (orbit, sway, pointer).
  float c = cos(uCamAngle);
  float s = sin(uCamAngle);
  p = mat2(c, s, -s, c) * p;
  p /= max(uCamZoom, 0.05);
  p += uCamOffset * vec2(uAspect, 1.0);
  if (uFx3dCloth > 0.001) p = clothWave(p);
  // Wave warp: gentle sideways and up-down waves.
  if (uFxWarp > 0.001) {
    p += uFxWarp * 0.045 * vec2(sin(p.y * 9.0 + uClock * 1.3), sin(p.x * 7.0 - uClock * 1.1));
  }
  if (uFx3dShape > 0.5) p = wrapShape(p);
  p = ontoPicture(p);
  if (uFx3dFlow > 0.5 && gFlow > 0.0) gOther = ontoPicture(gOther) - p;
  return p;
}

vec3 sampleOnce(sampler2D tex, vec2 uv) {
  // Past the edges: 0 mirror, 1 repeat, 2 stretch the edge, 3 black.
  if (uFxBorder < 0.5) return texture2D(tex, foldUv(uv)).rgb;
  if (uFxBorder < 1.5) return texture2D(tex, fract(uv)).rgb;
  vec3 color = texture2D(tex, clamp(uv, 0.0, 1.0)).rgb;
  if (uFxBorder > 2.5) {
    vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));
    color *= inside.x * inside.y;
  }
  return color;
}

vec3 sampleFold(sampler2D tex, vec2 uv) {
  vec3 color = sampleOnce(tex, uv);
  if (uFx3dFlow > 0.5 && gFlow > 0.0) color = mix(color, sampleOnce(tex, uv + gOther), gFlow);
  return color;
}

// ---- Stand out in 3D: bright parts of the picture come forward, seen from an eye at uEye. ----

float brightness(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

// One block's own color: a few spots of the picture inside it, so thin lines don't make it flicker.
vec3 blockColor(sampler2D tex, vec2 mid, float size, vec2 wide) {
  float o = size * 0.25;
  return 0.25 * (
    sampleFold(tex, (mid + vec2(o, o)) / wide + 0.5) + sampleFold(tex, (mid + vec2(-o, o)) / wide + 0.5) +
    sampleFold(tex, (mid + vec2(o, -o)) / wide + 0.5) + sampleFold(tex, (mid - vec2(o, o)) / wide + 0.5));
}

// 1 blocks, 2 thick shapes, 3 paper layers. Moves q to the spot of the picture that this pixel ends up seeing.
vec3 standOut(sampler2D tex, inout vec2 q, vec2 eye) {
  vec2 wide = vec2(uAspect, 1.0);
  vec2 p = (q - 0.5) * wide;
  vec2 lean = (p - eye) * min(1.0, 1.3 / max(length(p - eye), 1e-3));
  if (uFx3dBuild > 1.5 && uFx3dBuild < 2.5) {
    // Thick shapes: look through copies that lie further and further back, up to the first bright spot.
    vec3 front = sampleFold(tex, q);
    float covered = smoothstep(0.1, 0.4, brightness(front));
    vec3 color = front * covered;
    // Each pixel starts a little deeper or less deep, so the copies melt together instead of showing as steps.
    float start = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    for (int i = 0; i < 28; i++) {
      if (covered > 0.98) break;
      float back = (float(i) + start) / 28.0;
      vec3 c = sampleFold(tex, (p + lean * back * uFx3dHeight * 1.6) / wide + 0.5);
      float solid = smoothstep(0.1, 0.4, brightness(c)) * (1.0 - covered);
      color += c * solid * mix(0.6, 0.08, back);
      covered += solid;
    }
    return color + front * (1.0 - covered);
  }
  // Look down from the greatest height to the ground: t runs from 0 (top) to 1 (ground).
  vec2 path = lean * uFx3dHeight;
  if (uFx3dBuild > 2.5) {
    // Paper layers: seven sheets, each cut out where the picture is brighter than the sheet below.
    // Look from the top one down, and let each sheet drop a soft shadow on the next.
    vec3 color = vec3(0.0);
    float seen = 1.0;
    float shadow = 0.0;
    vec2 spot = p;
    for (int i = 6; i >= 0; i--) {
      float high = float(i) / 6.0;
      vec2 at = p - path * high * 0.7;
      vec3 c = sampleFold(tex, at / wide + 0.5);
      float cut = 0.06 + 0.115 * float(i);
      float paper = i == 0 ? 1.0 : smoothstep(cut - 0.012, cut + 0.012, brightness(c));
      if (i < 6) shadow = smoothstep(cut + 0.055, cut + 0.175, brightness(sampleFold(tex, (at + vec2(-0.009, 0.011)) / wide + 0.5)));
      if (paper * seen > 0.5) spot = at;
      color += c * paper * seen * (0.8 + 0.35 * high) * (1.0 - 0.6 * shadow);
      seen *= 1.0 - paper;
      if (seen < 0.01) break;
    }
    q = spot / wide + 0.5;
    return color;
  }
  float size = uFx3dBlock;
  path *= min(1.0, 9.0 * size / max(length(path), 1e-4));
  path += vec2(1e-5, 1.3e-5);
  vec2 from = p - path;
  vec2 id = floor(from / size);
  vec2 way = sign(path);
  way += vec2(equal(way, vec2(0.0)));
  vec2 every = size / max(abs(path), vec2(1e-6));
  vec2 edge = ((id + max(way, 0.0)) * size - from) / (way * max(abs(path), vec2(1e-6)));
  float t = 0.0;
  float wall = 0.0;
  vec3 color = vec3(0.0);
  for (int i = 0; i < 16; i++) {
    vec3 own = blockColor(tex, (id + 0.5) * size, size, wide);
    float high = 0.98 * sqrt(clamp(brightness(own), 0.0, 1.0));
    float leave = min(edge.x, edge.y);
    if (high >= 1.0 - t) {
      // The side of a block, darker toward the ground.
      color = own * wall * mix(0.35, 1.0, (1.0 - t) / max(high, 0.01));
      break;
    }
    if (high >= 1.0 - leave || i == 15) {
      t = 1.0 - high;
      vec2 spot = from + path * t;
      vec2 in01 = abs(spot / size - id - 0.5);
      color = mix(sampleFold(tex, spot / wide + 0.5), own, 0.65);
      color *= (0.85 + 0.35 * high) * (1.0 - 0.4 * smoothstep(0.43, 0.5, max(in01.x, in01.y)));
      break;
    }
    t = leave;
    if (edge.x < edge.y) {
      id.x += way.x;
      edge.x += every.x;
      wall = way.x > 0.0 ? 0.62 : 0.4;
    } else {
      id.y += way.y;
      edge.y += every.y;
      wall = way.y > 0.0 ? 0.28 : 0.75;
    }
  }
  q = (from + path * t) / wide + 0.5;
  return color;
}

// ---- Weather & Sparkle: drawn on top of the finished picture, on their own clock (uWxClock). ----
// Each layer cuts the screen into cells with at most one flake, drop, star or light per cell.
// The uWx… settings are shared by every effect; at their normal values they change nothing.

// Where a pixel sits in the weather, in screen heights: turned (Direction), bent (Swirl) and
// scaled (Size) around the middle. "turn" is -1 for things that rise, so they go the same way.
vec2 wxSpace(vec2 uv, float turn) {
  vec2 middle = vec2(uAspect, 1.0) * 0.5;
  vec2 p = vec2(uv.x * uAspect, uv.y) - middle;
  float c = cos(uWxDirection);
  float s = sin(uWxDirection) * turn;
  p = mat2(c, -s, s, c) * p;
  if (uWxSwirl > 0.001) {
    p += uWxSwirl * vec2(
      0.2 * sin(p.y * 2.6 + uWxClock * 0.5) + 0.025 * sin(p.y * 7.0 - uWxClock * 0.8),
      0.12 * sin(p.x * 2.9 - uWxClock * 0.4));
  }
  return p * exp2(-uWxSize) + middle;
}

// The share of cells that hold something (Population), in this cell. High Randomness gathers them in groups.
// "own" is the effect's own population, on top of the shared one.
float wxFill(float amount, vec2 id, float own) {
  float k = exp2(uWxCount + own);
  if (uWxRandom > 1.001) {
    vec2 g = id / 4.0;
    vec2 i = floor(g);
    vec2 f = fract(g);
    f = f * f * (3.0 - 2.0 * f);
    float n = mix(mix(hash12(i + 0.5), hash12(i + vec2(1.5, 0.5)), f.x), mix(hash12(i + vec2(0.5, 1.5)), hash12(i + 1.5), f.x), f.y);
    k *= mix(1.0, 5.0 * n * n, uWxRandom - 1.0);
  }
  return 1.0 - pow(1.0 - clamp(amount, 0.0, 0.999), k);
}

// How far from the middle of its cell a thing sits: 0 (neat rows) to 1. Glow needs room around it.
float wxJitter() {
  return min(uWxRandom, 1.0) * (1.0 - 0.5 * uWxGlow);
}

// Each thing's own size: all the same until Randomness goes past normal.
float wxOwnSize(float h) {
  return mix(1.0, 0.35 + 0.85 * fract(h * 57.3), max(uWxRandom - 1.0, 0.0));
}

// 1 inside radius r, 0 outside; "edge" is the normal width of the soft edge, as a share of r.
float wxDisc(float d, float r, float edge) {
  return smoothstep(r * (1.0 + 0.4 * max(uWxSoft - 1.0, 0.0)), r * max(1.0 - edge * uWxSoft * uWxSoft, -0.3), d);
}

// The round light around a thing. It ends at the nearest cell edge ("off" is how far the thing
// sits from the middle of its cell), so it is never cut off.
float wxHalo(float d, vec2 off) {
  float room = max(0.5 - max(abs(off.x), abs(off.y)), 0.05);
  float near = max(1.0 - d / room, 0.0);
  return uWxGlow * 0.9 * near * near;
}

// Nothing of this thing shows at distance d: past its own reach, and past its glow. Asked before the
// costly part of drawing it, because most pixels are between the flakes and not on one.
bool wxPast(float d, float reach, vec2 off) {
  return d > reach && (uWxGlow < 0.001 || d > max(0.5 - max(abs(off.x), abs(off.y)), 0.05));
}

// One of WEATHER_COLORS (src/uniformSpecs.js): 0 is the effect's own color.
vec3 wxPaint(float which, vec3 mine, vec3 own, float h, vec3 picture) {
  if (which < 0.5) return own;
  float r = fract(h * 31.7);
  if (which < 1.5) return vec3(1.0);
  if (which < 2.5) return mix(vec3(1.0, 0.62, 0.12), vec3(1.0, 0.88, 0.5), r);
  if (which < 3.5) return mix(vec3(0.35, 0.7, 1.0), vec3(0.75, 0.95, 1.0), r);
  if (which < 4.5) return mix(vec3(1.0, 0.25, 0.6), vec3(1.0, 0.65, 0.85), r);
  if (which < 5.5) return 0.55 + 0.45 * cos(6.2831853 * (r + vec3(0.0, 0.33, 0.67)));
  if (which < 6.5) {
    vec3 c = max(picture, 0.0);
    return mix(c / max(max(c.r, max(c.g, c.b)), 0.12), vec3(1.0), 0.3);
  }
  if (which < 7.5) return r < 0.5 ? mix(vec3(0.95, 0.16, 0.06), vec3(1.0, 0.45, 0.08), r * 2.0) : mix(vec3(1.0, 0.45, 0.08), vec3(1.0, 0.82, 0.3), r * 2.0 - 1.0);
  if (which < 8.5) return r < 0.5 ? mix(vec3(0.05, 0.3, 0.85), vec3(0.05, 0.65, 0.85), r * 2.0) : mix(vec3(0.05, 0.65, 0.85), vec3(0.5, 0.95, 0.88), r * 2.0 - 1.0);
  if (which < 9.5) return r < 0.5 ? mix(vec3(0.1, 0.45, 0.2), vec3(0.4, 0.72, 0.25), r * 2.0) : mix(vec3(0.4, 0.72, 0.25), vec3(0.85, 0.9, 0.45), r * 2.0 - 1.0);
  if (which < 10.5) return 0.82 + 0.18 * cos(6.2831853 * (r + vec3(0.0, 0.33, 0.67)));
  return mix(mine, vec3(1.0), 0.2 * r); // My color: some a little lighter, so they stay apart
}

// The color for all effects, unless this effect has picked one itself.
vec3 wxTint(vec3 own, float h, vec3 picture) {
  return wxPaint(uWxColor, vec3(uWxMineR, uWxMineG, uWxMineB), own, h, picture);
}
vec3 snowTint(vec3 own, float h, vec3 picture) {
  return uSnowColor > 0.5 ? wxPaint(uSnowColor, vec3(uSnowMineR, uSnowMineG, uSnowMineB), own, h, picture) : wxTint(own, h, picture);
}
vec3 rainTint(vec3 own, float h, vec3 picture) {
  return uRainColor > 0.5 ? wxPaint(uRainColor, vec3(uRainMineR, uRainMineG, uRainMineB), own, h, picture) : wxTint(own, h, picture);
}
vec3 confTint(vec3 own, float h, vec3 picture) {
  return uConfColor > 0.5 ? wxPaint(uConfColor, vec3(uConfMineR, uConfMineG, uConfMineB), own, h, picture) : wxTint(own, h, picture);
}
vec3 twinkleTint(vec3 own, float h, vec3 picture) {
  return uTwinkleColor > 0.5 ? wxPaint(uTwinkleColor, vec3(uTwinkleMineR, uTwinkleMineG, uTwinkleMineB), own, h, picture) : wxTint(own, h, picture);
}
vec3 lightsTint(vec3 own, float h, vec3 picture) {
  return uLightsColor > 0.5 ? wxPaint(uLightsColor, vec3(uLightsMineR, uLightsMineG, uLightsMineB), own, h, picture) : wxTint(own, h, picture);
}
vec3 boltTint(vec3 own, float h, vec3 picture) {
  return uBoltColor > 0.5 ? wxPaint(uBoltColor, vec3(uBoltMineR, uBoltMineG, uBoltMineB), own, h, picture) : wxTint(own, h, picture);
}

// Weather clocks: every effect has its own (x), and how far the wind has carried it (y). They are
// counted up in updateCamera, so a moving Speed, Wind or Gusts slider never makes things jump.
#define WX_SNOW uWxTimes[0].x
#define WX_RAIN uWxTimes[1].x
#define WX_CONFETTI uWxTimes[2].x
#define WX_TWINKLE uWxTimes[3].x
#define WX_LIGHTS uWxTimes[4].x
#define WX_LEAK uWxTimes[5].x

// An effect's own Size, on top of the shared one: scaled around the middle of the screen.
vec2 wxZoom(vec2 at, float size) {
  vec2 middle = vec2(uAspect, 1.0) * 0.5;
  return abs(size) > 0.001 ? (at - middle) * exp2(-size) + middle : at;
}

// How far the weather slides when the camera moves (Depth): times 1 is as far as the picture.
vec2 wxParallax(float turn) {
  if (uWxDepth < 0.001) return vec2(0.0);
  float c = cos(uCamAngle);
  float s = sin(uCamAngle);
  vec2 move = mat2(c, -s, s, c) * (uCamOffset * vec2(uAspect, 1.0)) * min(uCamZoom, 1.5);
  if (uWxFly > 0.5) return move * exp2(-uWxSize) * uWxDepth;
  c = cos(uWxDirection);
  s = sin(uWxDirection) * turn;
  return mat2(c, -s, s, c) * move * exp2(-uWxSize) * uWxDepth;
}

// ---- Falls towards you, or away from you (uWxFly) ----
// The weather is then a stack of layers between the sky and your eyes. Each layer grows while it comes
// closer (or shrinks while it leaves), and is a new one with other flakes when it starts over.

// Where a pixel sits, seen from the point in the sky where everything comes from. That point leans
// against the wind, as it does in real snow: then things float the way the wind blows.
vec2 flySpace(vec2 uv) {
  vec2 p = vec2((uv.x - 0.5) * uAspect, uv.y - 0.5);
  p += 0.35 * vec2(sin(uWxDirection) + uWxWindNow, 1.0 - cos(uWxDirection));
  if (uWxSwirl > 0.001) {
    p += uWxSwirl * vec2(
      0.2 * sin(p.y * 2.6 + uWxClock * 0.5) + 0.025 * sin(p.y * 7.0 - uWxClock * 0.8),
      0.12 * sin(p.x * 2.9 - uWxClock * 0.4));
  }
  return p * exp2(-uWxSize);
}

// The layers of every effect, the farthest first (FLY and updateFlight work them out once per frame).
// uFlyLayers: how near it is (0 the sky, 1 your eyes), its scale, how much of it shows, its seed.
// uFlyShift: which part of the pattern it looks at.
#define FLY_SNOW 0
#define FLY_RAIN 5
#define FLY_CONFETTI 9
#define FLY_TWINKLE 13
#define FLY_LIGHTS 16

// The share of cells that hold something, once for all layers of an effect instead of in every one.
float gFill = 0.0;

void flyFill(float amount, float own) {
  gFill = wxFill(amount, vec2(0.0), own);
}

float cellFill(float amount, vec2 id, float own) {
  return uWxFly > 0.5 && uWxRandom < 1.001 ? gFill : wxFill(amount, id, own);
}

// Above 0 while the layer that lies on the screen is drawn: how many land.
float gLanding = 0.0;

float wxLands() {
  return uWxFly > 0.5 && uWxFly < 1.5 ? uWxLand : 0.0;
}

// One thing that lands, rests and is gone again. Its age is 0 to 1.
// x: its size, y: how solid it is, z: a clock that stops when it has landed.
vec3 landed(float age, float h) {
  float down = smoothstep(0.0, 0.07, age);
  return vec3(0.25 + 0.75 * down, down * smoothstep(1.0, 0.7, age), h * 90.0 + 1.5 * down);
}

// Far weather goes behind the bright parts of the picture.
float wxBehind(vec3 picture) {
  return 1.0 - 0.85 * smoothstep(0.25, 0.75, max(picture.r, max(picture.g, picture.b)));
}

mat2 wxTurn(float a) {
  return mat2(cos(a), -sin(a), sin(a), cos(a));
}

// ---- Shapes: below 0 inside, about 1 from the middle to the tip. ----
float wxCrystal(vec2 p) {
  float l = length(p);
  float a = abs(mod(atan(p.y, p.x) + 0.5235988, 1.0471976) - 0.5235988);
  vec2 q = l * vec2(cos(a), sin(a));
  float d = max(q.y - 0.05, q.x - 1.0);
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 b = q - vec2(0.28 + 0.24 * fi, 0.0);
    float along = dot(b, vec2(0.5, 0.8660254));
    float side = abs(dot(b, vec2(0.8660254, -0.5)));
    d = min(d, max(side - 0.04, max(along - 0.36 + 0.09 * fi, -along)));
  }
  return min(d, max(q.x - 0.2, -(q.x - 0.12)));
}

float wxPetal(vec2 p) {
  float w = 0.66 * sqrt(max(1.0 - p.y * p.y, 0.0)) * (1.0 + 0.35 * p.y);
  return max(max(abs(p.x) - w, abs(p.y) - 1.0), p.y - 0.68 - abs(p.x));
}

float wxLeaf(vec2 p) {
  float w = 0.55 * (1.0 - p.y * p.y) * (1.0 - 0.35 * p.y) * (0.86 + 0.14 * abs(sin(p.y * 11.0)));
  float stem = max(abs(p.x) - 0.035, max(-p.y - 1.3, p.y));
  return min(max(abs(p.x) - w, abs(p.y) - 1.0), stem);
}

float wxStar(vec2 p) {
  float a = abs(mod(atan(p.x, p.y) + 0.6283185, 1.2566371) - 0.6283185);
  vec2 q = length(p) * vec2(cos(a), sin(a));
  // The straight edge from the tip (1, 0) to the notch between two tips.
  return dot(q - vec2(1.0, 0.0), vec2(0.5, 0.8660254)) * 0.9;
}

float wxHeart(vec2 p) {
  p = vec2(abs(p.x), p.y + 0.85) * 0.62;
  if (p.x + p.y > 1.0) return (length(p - vec2(0.25, 0.75)) - 0.3535534) / 0.62;
  vec2 a = p - vec2(0.0, 1.0);
  vec2 b = p - 0.5 * max(p.x + p.y, 0.0);
  return sqrt(min(dot(a, a), dot(b, b))) * sign(p.x - p.y) / 0.62;
}

float wxHexagon(vec2 p) {
  p = abs(p);
  return max(dot(p, vec2(0.8660254, 0.5)), p.y) - 0.87;
}

// ---- Snow ----
// "halo" is how much of the shared Glow it gets. "blur" above 0 is a flake close to the eye, out of focus.
vec3 snowLayer(vec3 color, vec3 picture, vec2 at, float scale, float fall, float amount, float r, float alpha, float halo, float seed, float blur) {
  vec2 p = at * scale;
  float clock = WX_SNOW;
  bool lies = uWxFly > 0.5 && gLanding > 0.0;
  if (uWxFly < 0.5) {
    p.y += WX_SNOW * fall;
    p.x += uWxTimes[0].y * fall * 0.3 + at.y * scale * uWxWindNow * 0.25;
  }
  if (uSnowSway > 0.001 && !lies) p.x += uSnowSway * 0.7 * sin(p.y * 0.8 + seed) * (0.6 + 0.4 * sin(WX_SNOW * 0.5 + seed));
  vec2 id = floor(p);
  float life = 0.0;
  if (lies) {
    life = WX_SNOW * 0.055 + hash12(id + 23.0) * 9.0;
    seed += floor(life) * 3.3;
  }
  float h = hash12(id + seed);
  if (h > cellFill(amount, id, uSnowCount)) return color;
  vec2 o = (vec2(hash12(id + seed + 3.1), hash12(id + seed + 7.7)) - 0.5) * 0.6;
  if (lies) {
    vec3 rest = landed(fract(life), fract(h * 77.0));
    r *= rest.x * (1.0 - 0.35 * smoothstep(0.6, 1.0, fract(life))); // it melts from the edge
    alpha *= rest.y;
    clock = rest.z;
  } else {
    o.x += sin(WX_SNOW * (0.6 + h) + h * 40.0) * 0.12;
  }
  o *= wxJitter();
  r *= wxOwnSize(h);
  if (uWxFly > 0.5) r *= 0.6 + 0.55 * fract(h * 57.3); // big and small ones in every layer, so the layers don't show
  float kind = uSnowShape;
  if (kind > 1.5 && kind < 2.5) kind = fract(h * 91.3) < 0.5 ? 1.0 : 0.0;
  float px = scale * exp2(-uWxSize - uSnowSize) / max(uResolution.y, 1.0);
  vec3 tint = vec3(0.97, 0.98, 1.0);
  float solid;
  float d;
  if (kind > 0.5 && r > px * 2.5) {
    o *= 0.55;
    r *= 1.65;
    vec2 f = fract(p) - 0.5 - o;
    d = length(f);
    float e = px / r + blur * 0.45 + 0.35 * max(uWxSoft - 1.0, 0.0);
    float reach = r * (1.45 + 1.6 * e);
    if (wxPast(d, reach, o)) return color;
    f = wxTurn(clock * (h * 71.0 - floor(h * 71.0) - 0.5) * 1.6 + h * 50.0) * f / r;
    float flip = cos(clock * (0.7 + h) + h * 90.0);
    f.x /= kind < 1.5 ? 0.75 + 0.25 * abs(flip) : 0.35 + 0.65 * abs(flip); // tumbling
    float shape;
    if (kind < 1.5) {
      shape = d < reach ? wxCrystal(f) : 9.0;
      tint = mix(vec3(0.72, 0.87, 1.0), vec3(1.0), 0.6 + 0.4 * flip);
    } else if (kind < 3.5) {
      shape = wxPetal(f);
      tint = mix(vec3(1.0, 0.5, 0.66), vec3(1.0, 0.87, 0.92), smoothstep(-0.9, 0.7, f.y)) * (0.86 + 0.14 * flip);
    } else {
      shape = wxLeaf(f);
      float hue = fract(h * 131.0);
      tint = hue < 0.5 ? mix(vec3(0.72, 0.13, 0.05), vec3(0.95, 0.45, 0.08), hue * 2.0) : mix(vec3(0.95, 0.45, 0.08), vec3(0.98, 0.78, 0.2), hue * 2.0 - 1.0);
      float vein = min(abs(f.x), abs(mod(f.y - abs(f.x) * 0.8, 0.36) - 0.18) + 0.02);
      tint *= (0.8 + 0.2 * flip) * mix(0.68, 1.0, smoothstep(0.0, 0.05 + e, vein));
    }
    solid = smoothstep(e, -e, shape);
  } else {
    d = length(fract(p) - 0.5 - o);
    if (uWxFly > 0.5) solid = wxDisc(d, r * (1.0 + 0.4 * blur), 0.65 + 0.3 * blur);
    else solid = blur > 0.0 ? smoothstep(r * (1.0 + 0.5 * blur), r * (1.0 - blur), d) : wxDisc(d, r, 0.65);
    if (kind > 2.5) tint = kind < 3.5 ? vec3(1.0, 0.72, 0.82) : vec3(0.9, 0.42, 0.1);
  }
  tint = snowTint(tint, h, picture);
  color = mix(color, tint, solid * alpha * uWxStrength);
  if (uWxGlow > 0.001) color += tint * wxHalo(d, o) * halo * uWxStrength;
  return color;
}

// Snow lying along the bottom: two soft hills, the nearer one lighter.
vec3 snowGround(vec3 color, vec3 picture, vec2 uv) {
  float x = uv.x * uAspect;
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    float hill = sin(x * (2.1 + fi) + fi * 2.4) * 0.5 + sin(x * (4.7 - fi * 1.3) + 1.0 + fi) * 0.25;
    float top = uSnowGround * (0.27 - fi * 0.11 + 0.07 * hill) - 0.02 * (1.0 - uSnowGround);
    float deep = top - uv.y;
    float cover = smoothstep(-0.002 - 0.006 * uWxSoft, 0.004, deep);
    vec3 snow = mix(vec3(0.95, 0.97, 1.0), vec3(0.55, 0.66, 0.85), clamp(deep * 3.2 + 0.25 - fi * 0.22 - hill * 0.12, 0.0, 1.0));
    color = mix(color, snow * snowTint(vec3(1.0), 0.02, picture), cover * uWxStrength);
  }
  return color;
}

// ---- Rain ----
vec3 rainLayer(vec3 color, vec3 picture, vec2 at, vec2 scale, float speed, float amount, float alpha, float halo, float seed, float blur) {
  vec2 p = at * scale;
  if (abs(uRainLength) > 0.001) p.y *= exp2(-uRainLength);
  p.y += WX_RAIN * speed;
  p.x += at.y * scale.x * uWxWindNow * 0.35; // drops fall along the way they lean
  vec2 id = floor(p);
  float h = hash12(id + seed);
  if (h >= wxFill(amount, id, uRainCount)) return color;
  vec2 f = fract(p) - 0.5;
  float shift = (hash12(id + 2.0) - 0.5) * 0.6 * wxJitter();
  float side = abs(f.x - shift);
  float along = smoothstep(0.45 * wxOwnSize(h), 0.0, abs(f.y));
  vec3 tint = rainTint(vec3(0.75, 0.82, 0.95), h, picture);
  float width = 0.16 * (1.0 + 0.5 * max(uWxSoft - 1.0, 0.0)) * (1.0 + max(-blur, 0.0)); // below 0: wider, so thin far drops do not break up
  color = mix(color, tint, wxDisc(side, width, 1.0 + max(blur, 0.0)) * along * alpha * uWxStrength);
  if (uWxGlow > 0.001) color += tint * wxHalo(side, vec2(shift, 0.0)) * along * halo * uWxStrength;
  return color;
}

// Rain that flies towards you or away: short streaks that point at the spot in the sky it comes from.
vec3 rainFlyLayer(vec3 color, vec3 picture, vec2 at, float scale, vec2 shift, float seed, float alpha) {
  vec2 p = at * scale + shift;
  vec2 id = floor(p);
  float h = hash12(id + seed);
  if (h >= cellFill(uFxRain * 0.58, id, uRainCount)) return color;
  vec2 o = (vec2(hash12(id + 2.0), hash12(id + 6.0)) - 0.5) * 0.3 * wxJitter();
  vec2 drop = id + 0.5 + o;
  vec2 way = drop - shift;
  float far = length(way);
  way /= max(far, 0.001);
  vec2 f = p - drop;
  float reach = min((0.05 + 0.3 * far / scale) * exp2(uRainLength), 0.34) * wxOwnSize(h);
  float along = dot(f, way) / reach;
  if (abs(along) > 1.0) return color;
  float side = abs(dot(f, vec2(-way.y, way.x)));
  float pixel = scale * exp2(-uWxSize - uRainSize) / max(uResolution.y, 1.0);
  float width = max(0.02 * (0.7 + 0.6 * fract(h * 91.0)), pixel * 1.3) * (1.0 + 0.5 * max(uWxSoft - 1.0, 0.0));
  vec3 tint = rainTint(vec3(0.75, 0.82, 0.95), h, picture);
  float body = (1.0 - along * along) * (0.65 + 0.35 * along); // brighter at the end that is closest to you
  color = mix(color, tint, wxDisc(side, width, 1.0) * body * alpha * uWxStrength);
  if (uWxGlow > 0.001) color += tint * wxHalo(side * 2.0, o) * body * alpha * 0.6 * uWxStrength;
  return color;
}

// Rings on a wet floor that runs from the bottom of the screen to a horizon.
vec3 rainSplashes(vec3 color, vec3 picture, vec2 uv) {
  float down = 0.44 - uv.y;
  if (down < 0.0) return color;
  float far = 0.5 / (down + 0.05);
  vec2 g = vec2((uv.x - 0.5) * uAspect * far, far) * 5.5 * exp2(-uWxSize - uRainSize * 0.5);
  float light = 0.0;
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    vec2 p = g * (1.0 + 0.37 * fi) + fi * 5.3;
    vec2 id = floor(p);
    float beat = WX_RAIN * 1.3 + hash12(id + 13.0 + fi) * 7.0;
    float slot = floor(beat);
    float age = beat - slot;
    vec2 pick = id + slot * 1.7 + fi * 3.0;
    if (hash12(pick) > wxFill(uFxRain * 0.8, id, uRainCount)) continue;
    vec2 f = fract(p) - 0.5 - (vec2(hash12(pick + 4.0), hash12(pick + 9.0)) - 0.5) * 0.4;
    float d = length(f);
    float w = 0.035 + 0.012 * far; // a little wider far away, so thin rings do not flicker
    float fade = (1.0 - age) * (1.0 - age);
    light += (smoothstep(w, 0.0, abs(d - 0.3 * age)) + 0.6 * smoothstep(w, 0.0, abs(d - 0.18 * age))) * fade;
    light += smoothstep(0.07, 0.0, d) * smoothstep(0.18, 0.0, age);
  }
  vec3 tint = rainTint(mix(vec3(0.75, 0.85, 1.0), max(picture, 0.0) * 1.5 + 0.2, 0.4), 0.3, picture);
  return color + tint * light * smoothstep(0.0, 0.1, down) * uRainSplash * 1.5 * uWxStrength;
}

// Drops on the glass. xy: how far they bend the picture; z: light on them (below 0 is their dark edge).
vec3 gDrop = vec3(0.0);

void glassDrop(vec2 q, float r, float show) {
  float d = length(q) / r;
  if (d > 1.0 || show < 0.01) return;
  vec2 n = q / r;
  float m = smoothstep(1.0, 0.8, d) * show;
  // Like a small lens: the picture is seen upside down and smaller inside a drop.
  gDrop.xy = mix(gDrop.xy, -n * (0.05 + 0.1 * d * d), m);
  gDrop.z = mix(gDrop.z, smoothstep(0.34, 0.12, length(n - vec2(-0.35, 0.42))) - 0.45 * smoothstep(0.55, 1.0, d) * (0.6 - 0.4 * n.y), m);
}

void glassDrops(vec2 uv) {
  float size = exp2(-0.5 * (uWxSize + uRainSize));
  vec2 at = vec2((uv.x - 0.5) * uAspect, uv.y - 0.5) * size;
  float more = uRainCount + uWxCount;
  // Still drops, that gather and dry up.
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    vec2 p = at * (24.0 - 11.0 * fi) + 7.0 * fi;
    vec2 id = floor(p);
    float life = WX_RAIN * 0.07 + hash12(id + 21.0) * 9.0;
    vec2 pick = id + floor(life) * 3.3;
    float h = hash12(pick + 40.0);
    if (h > 1.0 - pow(1.0 - max(uRainGlass * 0.55, wxLands() * 0.4), exp2(more))) continue;
    vec2 o = (vec2(hash12(pick + 1.0), hash12(pick + 5.0)) - 0.5) * 0.45;
    float age = fract(life);
    glassDrop((fract(p) - 0.5 - o) * vec2(1.0, 0.88), 0.1 + 0.16 * fract(h * 77.0), smoothstep(0.0, 0.08, age) * smoothstep(1.0, 0.7, age));
  }
  if (uRainGlass < 0.001) return; // only landed on you: they lie still
  // Drops that run down in jerks and leave small ones behind.
  vec2 p = at * vec2(9.0, 1.7);
  p.y += WX_RAIN * 0.05 + hash12(vec2(floor(p.x), 3.0)) * 20.0;
  vec2 id = floor(p);
  float h = hash12(id + 60.0);
  if (h > 1.0 - pow(1.0 - uRainGlass * 0.75, exp2(more))) return;
  vec2 f = fract(p) - 0.5;
  float ph = WX_RAIN * (0.35 + 0.4 * h) + h * 60.0;
  float y = -0.36 * sin(ph + sin(ph + 0.5 * sin(ph)));
  float bend = 0.07 * sin(f.y * 13.0 + h * 40.0) + (fract(h * 53.0) - 0.5) * 0.4;
  float above = (f.y - y) / max(0.42 - y, 0.05);
  if (above > 0.0 && above < 1.0) {
    vec2 bead = vec2(f.x - bend, (fract(f.y * 13.0) - 0.5) * 9.0 / 1.7 / 13.0);
    glassDrop(bead, 0.13 * (1.0 - above), smoothstep(0.02, 0.12, above));
  }
  float yBend = 0.07 * sin(y * 13.0 + h * 40.0) + (fract(h * 53.0) - 0.5) * 0.4;
  glassDrop(vec2(f.x - yBend, (f.y - y) * 9.0 / 1.7 * 0.8), 0.17 + 0.07 * fract(h * 19.0), 1.0);
}

// ---- Confetti ----
vec3 confettiLayer(vec3 color, vec3 picture, vec2 at, float scale, float fall, float alpha, float seed, float blur) {
  vec2 p = at * scale;
  float clock = WX_CONFETTI;
  bool lies = uWxFly > 0.5 && gLanding > 0.0;
  if (uWxFly < 0.5) {
    p.y += WX_CONFETTI * fall;
    p.x += uWxTimes[2].y * (0.6 - 0.4 * fall) + at.y * scale * uWxWindNow * 0.2;
  }
  vec2 id = floor(p);
  float life = 0.0;
  if (lies) {
    life = WX_CONFETTI * 0.055 + hash12(id + 23.0) * 9.0;
    seed += floor(life) * 3.3;
  }
  float h = hash12(id + seed);
  if (h >= cellFill(uFxConfetti * (lies ? 0.4 * gLanding : uWxFly > 0.5 ? 0.52 : 0.45), id, uConfCount)) return color;
  vec2 o = (vec2(hash12(id + 4.0), hash12(id + 8.0)) - 0.5) * 0.5 * wxJitter();
  float kind = uConfShape;
  if (kind > 4.5) kind = floor(fract(h * 191.0) * 5.0);
  if (kind > 3.5) o *= 0.35; // streamers need the room
  vec2 f = fract(p) - 0.5 - o;
  float d = length(f);
  float edge = 0.02 * uWxSoft * uWxSoft * uWxSoft + 0.09 * blur;
  float size = wxOwnSize(h);
  float still = 0.0; // 1 when it lies on the screen
  if (uWxFly > 0.5) size *= 0.65 + 0.35 * fract(h * 57.3);
  if (lies) {
    vec3 rest = landed(fract(life), fract(h * 77.0));
    size *= rest.x;
    alpha *= rest.y;
    clock = rest.z;
    still = smoothstep(0.0, 0.07, fract(life));
  }
  if (wxPast(d, (kind > 3.5 ? 0.38 + 1.5 * edge : 0.18 + 2.5 * edge) * size, o)) return color;
  float a = clock * (1.5 + h * 6.0) + h * 20.0;
  float flip = mix(cos(clock * (2.0 + h * 3.0) + h * 9.0), 0.9, still);
  float shade = 1.0;
  float glint = pow(abs(flip), 12.0);
  float shape;
  if (kind > 3.5) {
    // A curly ribbon, seen from the side: the turns that face away are darker.
    f = wxTurn((h * 40.0 - floor(h * 40.0) - 0.5) * 1.6) * f / size;
    float curl = f.y * 26.0 + clock * 2.0 + h * 30.0;
    shape = max(abs(f.x - 0.055 * sin(curl)) - 0.012 - 0.016 * abs(cos(curl)), abs(f.y) - 0.36);
    shade = 0.62 + 0.38 * cos(curl);
    glint = pow(max(cos(curl), 0.0), 10.0);
  } else {
    f = mat2(cos(a), -sin(a), sin(a), cos(a)) * f / size;
    f.y /= 0.25 + 0.75 * abs(flip);
    if (kind < 0.5) shape = max(abs(f.x) - 0.1, abs(f.y) - 0.05);
    else if (kind < 1.5) shape = length(f) - 0.085;
    else if (kind < 2.5) shape = wxStar(f / 0.14) * 0.14;
    else shape = wxHeart(f / 0.12) * 0.12;
    shade = 0.75 + 0.25 * sign(flip);
  }
  float m = smoothstep(edge, -0.05 * blur, shape);
  vec3 paper = confTint(0.55 + 0.45 * cos(6.2831853 * (h * 7.0 + vec3(0.0, 0.33, 0.67))), h, picture);
  // Light falls on the pieces only when something asks for it, so plain confetti stays flat.
  float lit = max(uConfShine, max(uWxDepth * 0.7, step(3.5, kind) * 0.8));
  paper *= mix(1.0, shade, lit);
  if (uConfShine > 0.001) paper = mix(paper, vec3(1.0), glint * uConfShine * 0.9);
  color = mix(color, paper, m * alpha * uWxStrength);
  if (uWxGlow > 0.001) color += paper * wxHalo(d, o) * alpha * uWxStrength;
  return color;
}

// ---- Twinkles ----
vec3 twinkleLayer(vec3 color, vec3 picture, vec2 at, float scale, float alpha, float seed) {
  vec2 p = at * scale;
  vec2 id = floor(p);
  float h = hash12(id + seed);
  if (h >= cellFill(uFxSparkle * (uWxFly > 0.5 ? 0.8 : 0.7), id, uTwinkleCount)) return color;
  float tw = sin(WX_TWINKLE * (1.2 + h * 2.5) + h * 60.0);
  if (tw <= 0.0) return color; // out at the moment
  tw = pow(tw, 6.0);
  vec2 o = (vec2(hash12(id + 5.0), hash12(id + 6.0)) - 0.5) * 0.6 * wxJitter();
  if (uTwinkleRays > 0.3201) o *= max((0.5 - uTwinkleRays) / 0.18, 0.0); // long rays need the room
  vec2 f = fract(p) - 0.5 - o;
  float glow = wxHalo(length(f), o);
  f /= wxOwnSize(h);
  float d = length(f);
  float w = 0.65 + 0.35 * uWxSoft * uWxSoft * uWxSoft;
  float star;
  if (uTwinkleShape > 2.5) {
    star = exp(-d * d / (uTwinkleRays * uTwinkleRays * 0.09)) * smoothstep(0.5, 0.3, d);
  } else {
    float rays = smoothstep(0.035 * w, 0.0, abs(f.x)) + smoothstep(0.035 * w, 0.0, abs(f.y));
    if (uTwinkleShape > 1.5) {
      vec2 g = vec2(f.x + f.y, f.x - f.y) * 0.7071068;
      rays += 0.6 * smoothstep(uTwinkleRays * 0.65, 0.0, d) * (smoothstep(0.03 * w, 0.0, abs(g.x)) + smoothstep(0.03 * w, 0.0, abs(g.y)));
    } else if (uTwinkleShape > 0.5) {
      rays = smoothstep(0.035 * w, 0.0, abs(f.x)) + smoothstep(0.035 * w, 0.0, abs(f.x * 0.5 + f.y * 0.8660254)) + smoothstep(0.035 * w, 0.0, abs(f.x * 0.5 - f.y * 0.8660254));
    }
    star = rays * smoothstep(uTwinkleRays, 0.0, d) + smoothstep(0.07 * w, 0.0, d);
  }
  star += glow;
  return color + twinkleTint(vec3(1.0, 0.97, 0.88), h, picture) * star * tw * 0.9 * alpha * uWxStrength;
}

// ---- Floating lights ----
vec3 lightsLayer(vec3 color, vec3 picture, vec2 at, float scale, float rise, float alpha, float seed) {
  vec2 p = at * scale;
  if (uWxFly < 0.5) p.y -= WX_LIGHTS * rise;
  vec2 id = floor(p);
  float h = hash12(id + seed);
  if (h >= cellFill(uFxBokeh * (uWxFly > 0.5 ? 0.88 : 0.8), id, uLightsCount)) return color;
  vec2 o = (vec2(hash12(id + 1.0), hash12(id + 2.0)) - 0.5) * 0.4 * wxJitter();
  vec2 f = fract(p) - 0.5 - o;
  float r = (0.18 + 0.16 * hash12(id + 9.0) * wxJitter()) * wxOwnSize(h);
  float d = length(f);
  if (wxPast(d, r * (1.25 + 0.5 * max(uWxSoft - 1.0, 0.0)), o)) return color;
  vec3 tint = 0.6 + 0.4 * cos(6.2831853 * (h * 3.0 + vec3(0.0, 0.33, 0.67)));
  float e = d;
  if (uLightsShape > 0.5 && uLightsShape < 1.5) e = (wxHexagon(f / r) + 1.0) * r;
  else if (uLightsShape > 2.5 && uLightsShape < 3.5) e = (wxHeart(f / r) + 1.0) * r;
  float disc = wxDisc(e, r, 0.2);
  float rim = disc * smoothstep(0.68, 0.92, e / r);
  if (uLightsShape > 1.5 && uLightsShape < 2.5) disc = rim * 1.5;
  else if (uLightsShape > 3.5) {
    // A thin shimmering skin with a window reflected in it.
    vec2 n = f / r;
    float shine = smoothstep(0.24, 0.1, length((n - vec2(-0.42, 0.45)) * vec2(1.0, 1.3))) + 0.5 * smoothstep(0.16, 0.05, length(n - vec2(0.45, -0.5)));
    tint = mix(tint, 0.55 + 0.45 * cos(6.2831853 * (e / r * 1.2 + atan(n.y, n.x) * 0.1591549 + WX_LIGHTS * 0.05 + h + vec3(0.0, 0.33, 0.67))), 0.8);
    disc = disc * (0.12 + 2.2 * pow(min(e / r, 1.0), 5.0)) + shine * 2.6 * disc;
  }
  disc += rim * uLightsRim * 1.6 + wxHalo(d, o) * 2.0;
  disc *= 0.7 + 0.3 * sin(WX_LIGHTS * 0.7 + h * 30.0);
  return color + lightsTint(tint, h, picture) * disc * 0.22 * alpha * uWxStrength;
}

// ---- Lightning bolt: a jagged line from the top, and two branches. ----
float boltPath(float y, float seed) {
  float x = 0.0;
  float size = 0.16;
  float often = 5.0;
  for (int i = 0; i < 4; i++) {
    float k = y * often;
    float n = floor(k);
    x += (mix(hash12(vec2(n, seed)), hash12(vec2(n + 1.0, seed)), k - n) - 0.5) * size;
    size *= 0.5;
    often *= 2.3;
    seed += 5.0;
  }
  return x;
}

float bolt(vec2 at, float slot) {
  float top = 1.0 - at.y;
  float x0 = (0.15 + 0.7 * hash12(vec2(slot, 31.0))) * uAspect + (hash12(vec2(slot, 33.0)) - 0.5) * 0.5 * top;
  float line = x0 + boltPath(top, slot + 3.0);
  float reach = 0.55 + 0.5 * hash12(vec2(slot, 41.0));
  float thick = 0.0016 + 0.0022 * uBoltFork;
  float light = thick / (abs(at.x - line) + 0.0008) * smoothstep(reach, reach - 0.12, top);
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    float from = 0.15 + 0.35 * hash12(vec2(slot, 51.0 + fi));
    float down = top - from;
    if (down < 0.0) continue;
    float way = hash12(vec2(slot, 61.0 + fi)) < 0.5 ? -1.0 : 1.0;
    float start = x0 + boltPath(from, slot + 3.0);
    float branch = start + way * down * 0.7 + boltPath(down, slot + 90.0 + fi * 9.0) - boltPath(0.0, slot + 90.0 + fi * 9.0);
    light += 0.5 * thick / (abs(at.x - branch) + 0.0008) * smoothstep(0.34, 0.1, down);
  }
  return light;
}

// The five effects with things that move, when they fly towards you or away.
vec3 flyWeather(vec3 color, vec2 uv) {
  vec3 picture = color;
  vec2 sky = flySpace(uv);
  vec2 slide = wxParallax(1.0);
  float behind = mix(1.0, wxBehind(picture), uWxDepth);
  float lands = wxLands();
  vec2 glass = vec2((uv.x - 0.5) * uAspect, uv.y - 0.5) * exp2(-uWxSize); // where things lie: no wind moves them there
  if (uFxSnow > 0.001) {
    vec2 s = sky * exp2(-uSnowSize);
    flyFill(uFxSnow * 0.62, uSnowCount);
    for (int i = 0; i < 5; i++) {
      vec4 layer = uFlyLayers[FLY_SNOW + i];
      float near = layer.x;
      float alpha = 0.95 * layer.z * mix(behind, 1.0, near);
      color = snowLayer(color, picture, s + slide * (0.15 + 1.4 * near) + uFlyShift[FLY_SNOW + i], layer.y, 0.0, uFxSnow * 0.62, 0.16, alpha, alpha, layer.w, smoothstep(0.45, 1.0, near) * (0.5 + 0.5 * uWxDepth));
    }
    if (uSnowGround > 0.001) color = snowGround(color, picture, uv);
    if (lands > 0.001) {
      gLanding = lands;
      flyFill(uFxSnow * 0.62 * lands, uSnowCount);
      color = snowLayer(color, picture, glass * exp2(-uSnowSize) + 9.0, 5.5, 0.0, uFxSnow * 0.62 * lands, 0.17, 0.92, 0.6, 151.0, 0.0);
      gLanding = 0.0;
    }
  }
  if (uFxRain > 0.001) {
    vec2 s = sky * exp2(-uRainSize);
    flyFill(uFxRain * 0.58, uRainCount);
    for (int i = 0; i < 4; i++) {
      vec4 layer = uFlyLayers[FLY_RAIN + i];
      float near = layer.x;
      color = rainFlyLayer(color, picture, s + slide * (0.15 + 1.4 * near), layer.y, uFlyShift[FLY_RAIN + i], layer.w, 0.8 * layer.z * mix(behind, 1.0, near));
    }
    if (uRainSplash > 0.001) color = rainSplashes(color, picture, uv);
    color *= 1.0 - uFxRain * 0.18 * uWxStrength;
    if (uRainGlass > 0.001 || lands > 0.001) color = gDrop.z > 0.0 ? mix(color, vec3(1.0), gDrop.z * 0.75) : color * (1.0 + gDrop.z);
  }
  if (uFxConfetti > 0.001) {
    vec2 s = sky * exp2(-uConfSize);
    flyFill(uFxConfetti * 0.52, uConfCount);
    for (int i = 0; i < 4; i++) {
      vec4 layer = uFlyLayers[FLY_CONFETTI + i];
      float near = layer.x;
      color = confettiLayer(color, picture, s + slide * (0.15 + 1.4 * near) + uFlyShift[FLY_CONFETTI + i], layer.y, 0.0, layer.z * mix(behind, 1.0, near), layer.w, smoothstep(0.5, 1.0, near) * (0.3 + 0.7 * uWxDepth));
    }
    if (lands > 0.001) {
      gLanding = lands;
      flyFill(uFxConfetti * 0.4 * lands, uConfCount);
      color = confettiLayer(color, picture, glass * exp2(-uConfSize) + 9.0, 5.0, 0.0, 1.0, 151.0, 0.0);
      gLanding = 0.0;
    }
  }
  if (uFxSparkle > 0.001) {
    vec2 s = sky * exp2(-uTwinkleSize);
    flyFill(uFxSparkle * 0.8, uTwinkleCount);
    for (int i = 0; i < 3; i++) {
      vec4 layer = uFlyLayers[FLY_TWINKLE + i];
      float near = layer.x;
      color = twinkleLayer(color, picture, s + slide * (0.15 + 1.4 * near) + uFlyShift[FLY_TWINKLE + i], layer.y, layer.z * mix(behind, 1.0, near), layer.w);
    }
  }
  if (uFxBokeh > 0.001) {
    vec2 s = sky * exp2(-uLightsSize);
    flyFill(uFxBokeh * 0.88, uLightsCount);
    for (int i = 0; i < 3; i++) {
      vec4 layer = uFlyLayers[FLY_LIGHTS + i];
      float near = layer.x;
      color = lightsLayer(color, picture, s + slide * (0.15 + 1.4 * near) + uFlyShift[FLY_LIGHTS + i], layer.y, 0.0, 1.2 * layer.z * mix(behind, 1.0, near), layer.w);
    }
  }
  return color;
}

// The same five, when they fall down the screen (the normal way).
vec3 fallWeather(vec3 color, vec2 uv) {
  vec3 picture = color;
  vec2 at = wxSpace(uv, 1.0);
  vec2 slide = wxParallax(1.0);
  bool deep = uWxDepth > 0.001;
  float behind = deep ? wxBehind(picture) * uWxDepth : 0.0;
  if (uFxSnow > 0.001) {
    vec2 s = wxZoom(at, uSnowSize);
    if (deep) {
      color = snowLayer(color, picture, s + slide * 0.15, 32.0, 0.5, uFxSnow * 0.95, 0.12, 0.65 * behind, 0.65 * behind, 67.0, 0.0);
    }
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      color = snowLayer(color, picture, s + slide * (0.6 - 0.15 * fi), 7.0 + fi * 6.0, 0.9 - fi * 0.22, uFxSnow * (0.35 + 0.2 * fi), 0.16 - fi * 0.035, 0.95 - fi * 0.2, 1.0, fi * 17.0, 0.0);
    }
    if (uSnowGround > 0.001) color = snowGround(color, picture, uv);
    if (deep) {
      color = snowLayer(color, picture, s + slide * 1.0, 3.6, 0.95, uFxSnow * 0.35, 0.17, 0.5 * uWxDepth, 0.5 * uWxDepth, 101.0, 0.55);
      color = snowLayer(color, picture, s + slide * 1.6, 1.7, 0.75, uFxSnow * 0.3, 0.19, 0.26 * uWxDepth, 0.26 * uWxDepth, 131.0, 0.85);
    }
  }
  if (uFxRain > 0.001) {
    vec2 s = wxZoom(at, uRainSize);
    if (deep) color = rainLayer(color, picture, s + slide * 0.15, vec2(150.0, 6.0), 9.0, uFxRain * 0.75, 0.25 * behind, 0.35 * behind, 47.0, -1.0);
    for (int i = 0; i < 2; i++) {
      float fi = float(i);
      color = rainLayer(color, picture, s + slide * (0.6 - 0.25 * fi), vec2(70.0 + fi * 40.0, 2.5 + fi), 5.5 + fi * 2.0, uFxRain * 0.55, 0.55 - fi * 0.15, 1.0, fi * 9.0, 0.0);
    }
    if (deep) color = rainLayer(color, picture, s + slide * 1.4, vec2(26.0, 1.1), 4.2, uFxRain * 0.3, 0.3 * uWxDepth, 0.3 * uWxDepth, 59.0, 0.3);
    if (uRainSplash > 0.001) color = rainSplashes(color, picture, uv);
    color *= 1.0 - uFxRain * 0.18 * uWxStrength;
    if (uRainGlass > 0.001) color = gDrop.z > 0.0 ? mix(color, vec3(1.0), gDrop.z * 0.75) : color * (1.0 + gDrop.z);
  }
  if (uFxConfetti > 0.001) {
    vec2 s = wxZoom(at, uConfSize);
    if (deep) color = confettiLayer(color, picture, s + slide * 0.2, 25.0, 0.62, 0.75 * behind, 47.0, 0.0);
    for (int i = 0; i < 2; i++) {
      float fi = float(i);
      color = confettiLayer(color, picture, s + slide * (0.7 - 0.25 * fi), 9.0 + fi * 6.0, 0.8 - fi * 0.2, 1.0, 31.0 + fi * 5.0, 0.0);
    }
    if (deep) color = confettiLayer(color, picture, s + slide * 1.4, 3.4, 0.75, 0.6 * uWxDepth, 77.0, 0.6);
  }
  if (uFxSparkle > 0.001) {
    vec2 s = wxZoom(at, uTwinkleSize);
    if (deep) color = twinkleLayer(color, picture, s + slide * 0.15, 38.0, behind, 87.0);
    color = twinkleLayer(color, picture, s + slide * 0.5, 16.0, 1.0, 51.0);
    if (deep) color = twinkleLayer(color, picture, s + slide * 1.2, 6.0, uWxDepth, 97.0);
  }
  if (uFxBokeh > 0.001) {
    vec2 s = wxZoom(wxSpace(uv, -1.0), uLightsSize);
    vec2 slideUp = wxParallax(-1.0);
    if (deep) color = lightsLayer(color, picture, s + slideUp * 0.15, 11.0, 0.1, 1.5 * behind, 91.0);
    for (int i = 0; i < 2; i++) {
      float fi = float(i);
      color = lightsLayer(color, picture, s + slideUp * (0.7 - 0.3 * fi), 3.0 + fi * 2.0, 0.05 + fi * 0.04, 1.0, 71.0 + fi * 3.0);
    }
    if (deep) color = lightsLayer(color, picture, s + slideUp * 1.5, 1.5, 0.05, 0.6 * uWxDepth, 111.0);
  }
  return color;
}

vec3 addWeather(vec3 color, vec2 uv) {
  vec3 picture = color;
  if (uWxFly > 0.5) color = flyWeather(color, uv);
  else color = fallWeather(color, uv);
  if (uFxLeak > 0.001) {
    vec2 k = vec2(uAspect, 1.0);
    vec2 a = vec2(0.05 + 0.25 * sin(WX_LEAK * 0.13), 0.85 + 0.15 * cos(WX_LEAK * 0.11)) * k;
    vec2 b = vec2(0.95 - 0.2 * sin(WX_LEAK * 0.09 + 1.0), 0.1 + 0.25 * sin(WX_LEAK * 0.07)) * k;
    // Turned and swirled like the rest, but sized in place, so big leaks stay at the edges.
    vec2 q = (wxSpace(uv, 1.0) - k * 0.5) * exp2(uWxSize) + k * 0.5;
    float tight = exp2(-2.0 * uWxSize - 1.5 * uLeakSize) * (1.0 - 0.35 * uWxGlow) / (0.4 + 0.6 * uWxSoft * uWxSoft);
    float la = exp(-dot(q - a, q - a) * 3.5 * tight);
    float lb = exp(-dot(q - b, q - b) * 4.5 * tight);
    vec3 one = vec3(1.0, 0.5, 0.18);
    vec3 two = vec3(1.0, 0.25, 0.55);
    if (uLeakColors > 4.5) {
      one = vec3(uLeakMineR, uLeakMineG, uLeakMineB);
      two = mix(one, vec3(1.0), 0.35);
    } else if (uLeakColors > 3.5) {
      one = wheelColor(WX_LEAK * 0.02);
      two = wheelColor(WX_LEAK * 0.02 + 0.35);
    } else if (uLeakColors > 2.5) {
      one = vec3(1.0, 0.72, 0.25);
      two = vec3(1.0, 0.86, 0.55);
    } else if (uLeakColors > 1.5) {
      one = vec3(0.15, 1.0, 0.55);
      two = vec3(0.5, 0.25, 1.0);
    } else if (uLeakColors > 0.5) {
      one = vec3(0.1, 0.75, 1.0);
      two = vec3(0.15, 0.3, 1.0);
    }
    if (uLeakRays > 0.001) {
      vec2 v = q - vec2(-0.12, 1.15);
      float turn = atan(v.y, v.x) * 9.0;
      float beams = (0.5 + 0.5 * sin(turn * 1.7 + WX_LEAK * 0.12)) * (0.5 + 0.5 * sin(turn * 2.9 - WX_LEAK * 0.17 + 2.0)) + 0.35 * (0.5 + 0.5 * sin(turn * 6.1 + WX_LEAK * 0.23));
      la += beams * uLeakRays * 1.3 * exp(-length(v) * 0.75 * sqrt(tight));
    }
    if (uLeakColors < 4.5) {
      one = wxTint(one, 0.012, picture);
      two = wxTint(two, 0.023, picture);
    }
    vec3 leak = one * la + two * lb;
    float amount = (1.0 - pow(1.0 - uFxLeak * 0.85, exp2(uWxCount + 1.5 * uWxGlow))) * uWxStrength;
    color = 1.0 - (1.0 - color) * (1.0 - leak * amount);
  }
  if (uFxLightning > 0.001) {
    // On real time: Speed must not turn it into a strobe light.
    float beat = mod(uClock, 3600.0) * 0.7;
    float slot = floor(beat);
    float fr = fract(beat);
    float strike = uBoltStrike;
    float flash = strike * smoothstep(0.0, 0.01, fr) * smoothstep(0.16, 0.02, fr) * (0.55 + 0.45 * step(0.5, fract(fr * 24.0)));
    color = mix(color, boltTint(vec3(0.85, 0.9, 1.0), 0.02, picture), flash * 0.75 * uBoltFlash * uWxStrength);
    if (uBoltFork > 0.001 && strike > 0.5 && fr < 0.4) {
      float glow = min(bolt(vec2(uv.x * uAspect, uv.y), slot), 3.0) * smoothstep(0.0, 0.01, fr) * smoothstep(0.4, 0.08, fr);
      color += boltTint(vec3(0.7, 0.8, 1.0), 0.02, picture) * glow * (0.4 + 0.8 * uBoltFork) * uWxStrength;
    }
  }
  return color;
}

// ---- Retro & TV ----
float bayer2(vec2 a) {
  a = floor(a);
  return fract(a.x * 0.5 + a.y * a.y * 0.75);
}

float bayer4(vec2 a) {
  return bayer2(0.5 * a) * 0.25 + bayer2(a);
}

// Retro colors: 1 Game Boy, 2 green screen, 3 amber screen, 4 sepia, 5 heat camera, 6 night vision, 7 black & white.
vec3 retroColors(vec3 color, vec2 uv) {
  // Grain, contrast and hue can push dark pixels just below 0; pow() of a negative is undefined.
  float l = max(dot(color, vec3(0.299, 0.587, 0.114)), 0.0);
  if (uFxRetroColors < 1.5) {
    float s = floor(clamp(l, 0.0, 0.999) * 4.0);
    vec3 c0 = vec3(0.06, 0.22, 0.06);
    vec3 c1 = vec3(0.19, 0.38, 0.19);
    vec3 c2 = vec3(0.55, 0.67, 0.06);
    vec3 c3 = vec3(0.61, 0.74, 0.06);
    return s < 0.5 ? c0 : s < 1.5 ? c1 : s < 2.5 ? c2 : c3;
  }
  if (uFxRetroColors < 2.5) return vec3(0.1, 1.0, 0.35) * pow(l, 0.8);
  if (uFxRetroColors < 3.5) return vec3(1.0, 0.68, 0.12) * pow(l, 0.8);
  if (uFxRetroColors < 4.5) return mix(vec3(0.16, 0.1, 0.05), vec3(1.0, 0.9, 0.72), l);
  if (uFxRetroColors < 5.5) {
    vec3 cold = vec3(0.05, 0.0, 0.35);
    vec3 mid = vec3(0.85, 0.1, 0.45);
    vec3 hot = vec3(1.0, 0.95, 0.35);
    return l < 0.5 ? mix(cold, mid, l * 2.0) : mix(mid, hot, l * 2.0 - 1.0);
  }
  if (uFxRetroColors < 6.5) {
    float n = hash12(uv * 300.0 + floor(uClock * 24.0));
    return vec3(0.25, 1.0, 0.3) * (pow(l, 0.7) * 1.3 + (n - 0.5) * 0.12);
  }
  return vec3(l);
}

vec3 addRetro(vec3 color, vec2 uv) {
  if (uFxRetroColors > 0.5) color = retroColors(color, uv);
  if (uFxDither > 0.001) {
    float levels = mix(8.0, 2.0, uFxDither);
    float th = bayer4(uv * uResolution / mix(1.0, 3.0, uFxDither)) - 0.5;
    vec3 stepped = floor(color * (levels - 1.0) + 0.5 + th) / (levels - 1.0);
    color = mix(color, stepped, smoothstep(0.0, 0.25, uFxDither));
  }
  if (uFxOldFilm > 0.001) {
    float frame = floor(uClock * 18.0);
    float l = dot(color, vec3(0.299, 0.587, 0.114));
    vec3 film = mix(vec3(0.12, 0.08, 0.04), vec3(1.0, 0.88, 0.68), l);
    film *= 0.9 + 0.2 * hash12(vec2(frame, 1.0));
    float sx = hash12(vec2(frame, 3.0));
    film *= 1.0 - 0.55 * smoothstep(0.0025, 0.0, abs(uv.x - sx)) * step(0.55, hash12(vec2(frame, 4.0)));
    vec2 dust = floor(uv * vec2(uAspect, 1.0) * 90.0);
    film *= 1.0 - 0.7 * step(0.9985, hash12(dust + frame));
    film *= smoothstep(0.95, 0.3, length((uv - 0.5) * vec2(1.1, 1.0)));
    color = mix(color, film, uFxOldFilm);
  }
  if (uFxStatic > 0.001) {
    float n = hash12(floor(uv * uResolution * 0.5) + fract(uClock * 13.7) * 91.0);
    color = mix(color, vec3(n), uFxStatic * 0.6);
  }
  if (uFxRollBar > 0.001) {
    float y = fract(uv.y * 0.8 - uClock * 0.11);
    float bar = smoothstep(0.0, 0.07, y) * smoothstep(0.22, 0.07, y);
    color *= 1.0 - uFxRollBar * 0.12 + bar * uFxRollBar * 0.4;
  }
  if (uFxCrt > 0.001) {
    vec3 mask = 0.82 + 0.18 * cos(uv.x * uResolution.x * 2.0943951 + vec3(0.0, 2.0943951, 4.1887902));
    color *= mix(vec3(1.0), mask * 1.08, uFxCrt * 0.7);
  }
  return color;
}

// Old TV screen bends the picture, video tape wobble shifts lines: both move where the
// picture is read from, before anything else. Returns how much of the screen shows (0 = black).
float retroBend(inout vec2 uv) {
  float shown = 1.0;
  if (uFxCrt > 0.001) {
    vec2 d = uv - 0.5;
    d *= 1.0 + dot(d * vec2(uAspect * 0.6, 1.0), d * vec2(uAspect * 0.6, 1.0)) * uFxCrt * 0.55;
    uv = d + 0.5;
    vec2 edge = min(uv, 1.0 - uv);
    shown = smoothstep(0.0, 0.012 + 0.02 * uFxCrt, min(edge.x, edge.y));
  }
  if (uFxVhs > 0.001) {
    float line = floor(uv.y * uResolution.y * 0.5);
    float jitter = hash12(vec2(line, floor(uClock * 24.0))) - 0.5;
    float band = smoothstep(0.08, 0.0, abs(fract(uv.y * 0.5 - uClock * 0.07) - 0.5) - 0.42);
    uv.x += (jitter * 0.004 + sin(uv.y * 40.0 + uClock * 5.0) * 0.0015 + band * jitter * 0.03) * uFxVhs;
  }
  return shown;
}

// A 3D shape shows the picture a few times smaller. One spot per pixel would skip parts of a thin line, so this
// takes four, spread over what the pixel covers. So do the rings (9 and up), where the picture gets
// very narrow at the rim. Where two ends of the picture meet, that jumps: not further than a bit.
vec3 fineLines(sampler2D tex, vec2 q) {
  vec2 a = dFdx(q), b = dFdy(q);
  a *= min(1.0, 0.012 / max(length(a), 1e-6));
  b *= min(1.0, 0.012 / max(length(b), 1e-6));
  return 0.25 * (sampleFold(tex, q + 0.375 * a + 0.125 * b) + sampleFold(tex, q - 0.125 * a + 0.375 * b)
    + sampleFold(tex, q - 0.375 * a - 0.125 * b) + sampleFold(tex, q + 0.125 * a - 0.375 * b));
}

vec3 applyPost(sampler2D tex, vec2 uv) {
  float shown = (uFxCrt > 0.001 || uFxVhs > 0.001) ? retroBend(uv) : 1.0;
  if (uFxRain > 0.001 && (uRainGlass > 0.001 || wxLands() > 0.001)) glassDrops(uv);
  vec2 q = cameraUv(uv + gDrop.xy);
  vec2 c = uv - 0.5;
  vec2 flatQ = q;
  vec3 color = uFx3dBuild > 0.5 ? standOut(tex, q, uEye) : uFx3dShape > 0.5 && (uFineLines > 0.5 || uFx3dShape > 8.5 || uFx3dFlow > 0.5) ? fineLines(tex, q) : sampleFold(tex, q);
  // Video tape: colors smear sideways a little.
  if (uFxVhs > 0.001) {
    vec2 bleed = vec2(0.0035 * uFxVhs, 0.0);
    color.r = mix(color.r, sampleFold(tex, q + bleed).r, 0.8);
    color.b = mix(color.b, sampleFold(tex, q - bleed).b, 0.8);
    float l = dot(color, vec3(0.299, 0.587, 0.114));
    color = mix(color, vec3(l), uFxVhs * 0.25);
  }
  // Red/blue 3D glasses: red from a little to one side, green and blue from the other.
  if (uFx3dGlasses > 0.0001) {
    vec2 eye = vec2(uFx3dGlasses, 0.0);
    if (uFx3dBuild > 0.5) {
      // Each eye looks from its own place, so heights are really seen in depth.
      vec2 left = flatQ - eye;
      vec2 right = flatQ + eye;
      color = vec3(standOut(tex, left, uEye - eye * 6.0).r, standOut(tex, right, uEye + eye * 6.0).gb);
    } else {
      color = vec3(sampleFold(tex, q - eye).r, sampleFold(tex, q + eye).gb);
    }
  }
  // Ripple glow: the ripples light up the picture as they pass.
  vec3 rippleLight = vec3(0.2);
  if (uViewRippleColor > 0.5 && gRippleGlow > 0.001) {
    // Ripple color: repaint the picture in the ripple's color, with a little of it on black too.
    vec3 tint = gRippleTint / gRippleGlow;
    float lum = max(color.r, max(color.g, color.b));
    color = mix(color, tint * (0.35 + lum), 0.85 * (1.0 - exp(-3.0 * gRippleGlow)));
    rippleLight *= tint;
  }
  if (uRippleGlow > 0.001) color += (rippleLight + color) * clamp(gRippleGlow, 0.0, 1.5) * uRippleGlow * 0.6;
  if (uChroma > 0.001) {
    vec2 dir = normalize(c + vec2(0.0001));
    float shift = uChroma * 0.012;
    color.r = mix(color.r, sampleFold(tex, q + dir * shift).r, clamp(uChroma, 0.0, 1.0));
    color.b = mix(color.b, sampleFold(tex, q - dir * shift).b, clamp(uChroma, 0.0, 1.0));
  }
  vec2 px = 1.0 / max(uResolution, vec2(1.0));
  // Soft glow: a wide blur of the bright parts, screened back on top (never past white).
  if (uFxGlow > 0.001) {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7853982;
      vec2 o = vec2(cos(a), sin(a)) * px * 7.0 * (1.0 + mod(float(i), 2.0));
      vec3 t = sampleFold(tex, q + o);
      sum += max(t - 0.55, 0.0);
    }
    vec3 halo = clamp(sum * (0.16 * uFxGlow), 0.0, 1.0);
    color = 1.0 - (1.0 - color) * (1.0 - halo);
  }
  // Edge glow: lights up outlines where the picture changes fast.
  if (uFxEdges > 0.001) {
    vec3 l = sampleFold(tex, q - vec2(px.x * 1.5, 0.0));
    vec3 r = sampleFold(tex, q + vec2(px.x * 1.5, 0.0));
    vec3 d = sampleFold(tex, q - vec2(0.0, px.y * 1.5));
    vec3 u = sampleFold(tex, q + vec2(0.0, px.y * 1.5));
    vec3 edge = abs(r - l) + abs(u - d);
    color = mix(color, color * 0.35 + edge * 2.2, uFxEdges * 0.85);
  }
  if (uSurfShine < 0.999) color = matte(color);
  if (uSurfTexture > 0.5) {
    vec3 bare = color;
    color = onMaterial(bare, q);
    if (uFx3dFlow > 0.5 && gFlow > 0.0) color = mix(color, onMaterial(bare, q + gOther), gFlow);
  }
  // Raised surface: light from the top left, using brightness as height.
  if (uFx3dRelief > 0.001) {
    vec2 o = vec2(-px.x, px.y) * 2.0;
    float slope = dot(sampleFold(tex, q - o) - sampleFold(tex, q + o), vec3(0.299, 0.587, 0.114));
    color *= clamp(1.0 - slope * 4.0 * uFx3dRelief, 0.25, 2.0);
  }
  color *= gShade;
  float gray = dot(color, vec3(0.299, 0.587, 0.114));
  color = mix(vec3(gray), color, uContrast);
  if (uGlobalHue > 0.001) {
    float hue = uGlobalHue * 6.2831853;
    float cs = cos(hue);
    float sn = sin(hue);
    vec3 axis = vec3(0.57735027);
    color = color * cs + cross(axis, color) * sn + axis * dot(axis, color) * (1.0 - cs);
  }
  // Halftone: round print dots whose size follows brightness.
  if (uFxHalftone > 0.001) {
    float cell = mix(3.0, 9.0, uFxHalftone);
    vec2 g = uv * uResolution / cell;
    vec2 f = fract(mat2(0.7071, -0.7071, 0.7071, 0.7071) * g) - 0.5;
    float lum = dot(color, vec3(0.299, 0.587, 0.114));
    float dotMask = smoothstep(0.08, -0.08, length(f) - sqrt(clamp(lum, 0.0, 1.0)) * 0.55);
    color = mix(color, color * dotMask * 1.25, uFxHalftone);
  }
  float vig = smoothstep(0.8, 0.2, length(c * vec2(1.2, 1.0)));
  color *= mix(1.0, vig, clamp(uVignette, 0.0, 1.0));
  if (uGrain > 0.001) {
    float grain = hash12(uv * vec2(140.0, 90.0) + uTime);
    color += (grain - 0.5) * uGrain * 0.28;
  }
  float scan = 0.72 + 0.28 * sin(uv.y * 240.0);
  color *= mix(1.0, scan, clamp(uScanlines, 0.0, 1.0));
  if (uPosterize > 0.001) {
    float levels = mix(18.0, 3.0, clamp(uPosterize, 0.0, 1.0));
    vec3 posted = floor(color * levels + 0.001) / levels;
    color = mix(color, posted, smoothstep(0.02, 0.2, uPosterize));
  }
  if (uBeatPunch > 0.001) {
    float hit = max(uBeat, 0.35 * smoothstep(0.72, 0.98, 0.5 + 0.5 * sin(uTime * 2.4)));
    color *= 1.0 + uBeatPunch * hit * 0.85;
    color += vec3(uBeatPunch * hit * 0.18);
  }
  color = addWeather(color, uv);
  color = addRetro(color, uv);
  return clamp(color, 0.0, 1.0) * shown;
}
`;

const PRESENT_FRAG = `
uniform sampler2D uMap;
uniform float uInvert;
uniform float uBlackout;
uniform float uStrobe;
uniform float uTime;
${POST_GLSL}
varying vec2 vUv;

void main() {
  vec3 color = applyPost(uMap, vUv);
  if (uInvert > 0.5) color = vec3(1.0) - color;
  if (uStrobe > 0.5 && fract(uTime * 9.0) > 0.5) color = vec3(1.0);
  if (uBlackout > 0.5) color = vec3(0.0);
  gl_FragColor = vec4(color, 1.0);
}`;

// Blends one mixer layer (uB) onto the picture so far (uA). Post effects, invert,
// strobe and blackout run once afterwards in PRESENT_FRAG, on the finished mix.
const MIX_FRAG = `
uniform sampler2D uA;
uniform sampler2D uB;
uniform float uMix;
uniform float uMode;
uniform float uBase; // how strong the picture so far is (the main visual's own fader)
uniform float uOwnAlpha; // 1: the layer says itself where it is solid
varying vec2 vUv;

void main() {
  vec3 a = texture2D(uA, vUv).rgb * uBase;
  vec4 layer = texture2D(uB, vUv);
  vec3 b = layer.rgb;
  float m = clamp(uMix, 0.0, 1.0);
  vec3 color = mix(a, b, m);
  if (uMode > 0.5 && uMode < 1.5) color = min(a + b * m, vec3(1.0));
  else if (uMode >= 1.5 && uMode < 2.5) color = mix(a, a * b, m);
  else if (uMode >= 2.5) {
    // See-through: black is empty, brighter parts cover what is below more and more. Dark things
    // that are really there (metal, a dark side) count as solid through the layer's own alpha.
    float solid = clamp(max(max(b.r, max(b.g, b.b)) * 1.5, layer.a * uOwnAlpha), 0.0, 1.0);
    color = min(a * (1.0 - solid * m) + b * m, vec3(1.0));
  }
  gl_FragColor = vec4(color, 1.0);
}`;

/** Seconds a layer takes to get most of the way to a new fader position. */
const LAYER_EASE = 0.18;
/** Blend mode number of See-through (3 in MIX_FRAG), and the empty background such a layer is drawn on. */
export const SEE_THROUGH = 3;
const NOTHING = new THREE.Color(0, 0, 0);

// Post-effect and camera settings the final pass reads from the smoothed values.
const POST_KEYS = Object.keys(POST_UNIFORMS);
const CAMERA_DEFAULTS = { uViewZoom: 1, uViewRotate: 0, uViewSpin: 0, uViewPulse: 0, uViewOrbit: 0, uViewSway: 0, uViewFollow: 0, uViewTap: 1, uViewRipple: 0.35, uViewRippleStyle: 0, uViewRippleSize: 1, uViewRippleGlow: 0, uViewRippleAuto: 0, uViewRippleSpeed: 1, uViewRippleLast: 1, uViewRippleRings: 1, uViewRippleColor: 0, uViewRippleLight: 0, uViewRippleDrag: 0, uViewRippleRain: 1 };

// Ripples (see addRipple and updateRipples).
const RIPPLE_SLOTS = 16; // the size of uRipples in the shader
const RIPPLE_CROWD = 12; // with more than this on screen, the oldest fade out early
const RIPPLE_SECONDS = 2.6; // how long one lasts at Ripple length 50 and Ripple speed 50
const RIPPLE_GAP = 0.3; // seconds between the ripples of one click
const RIPPLE_LIGHT = 0.6; // glow of "Only light it up" while Ripple glow is lower than this
// Fixed colors of Ripple color, by option number. 0–2 are worked out in the shader.
const RIPPLE_TINTS = {
  3: [1, 0.72, 0.15], 4: [0.15, 0.5, 1], 5: [1, 0.25, 0.6], 6: [0.2, 1, 0.4], 7: [0.6, 0.3, 1],
};

function buildUniforms(shaderId, uiValues = {}) {
  const shader = SHADERS[shaderId];
  const specs = { ...GLOBAL_UNIFORMS, ...shader.uniforms };
  const mergedUi = {};

  for (const [key, spec] of Object.entries(specs)) {
    mergedUi[key] = uiValues[key] ?? spec.value;
  }

  const shaderValues = toShaderValues(mergedUi, shaderId);
  const uniforms = {
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uAspect: { value: 1 },
  };

  for (const [key] of Object.entries(specs)) {
    uniforms[key] = { value: shaderValues[key] };
  }

  return uniforms;
}

// Trails that keep at least this much of a mark per frame count as "forever".
const FOREVER_DECAY = 0.99995;
// From here up (Trails stay for 80–99) trails fade by the clock, in steps of LONG_FADE_STEP.
const LONG_FADE_DECAY = 0.995;
const LONG_FADE_STEP = 0.012;

function isPointShader(id) {
  return id === 'spiro' || id === 'flow' || id === 'starspin' || Boolean(SHADERS[id]?.points);
}

function usesFeedbackTrails(shaderId) {
  return isPointShader(shaderId) || shaderId === 'spocks';
}

function isTrailBlended(shaderId, points) {
  return points || shaderId === 'spocks';
}

// ---- Compiling switched-off looks out of the shaders ----
// Each visual's extra looks (spec.extra) and the Weather & Retro sections are off by default.
// Even an "if (uX > 0.001)" that never runs costs frame rate on weaker GPUs (Spirograph lost
// about a fifth). So while such a value sits at its default, the shader is built with it as a
// fixed number (#define) instead of a uniform, and the compiler drops the dead code. Moving
// the slider rebuilds that one shader with the value live (a short pause the first time; three.js
// keeps built programs, so going back and forth later is quick).

const POST_EXTRAS = {
  ...WEATHER_UNIFORMS, ...RETRO_UNIFORMS, ...SURFACE_UNIFORMS, uViewRippleColor: CAMERA_UNIFORMS.uViewRippleColor,
  ...Object.fromEntries(['uFx3dShape', 'uFx3dFlow', 'uFx3dBuild', 'uFx3dCloth', 'uFx3dFloor'].map((key) => [key, DEPTH_UNIFORMS[key]])),
};
const shaderDefaults = new WeakMap();

/**
 * The settings all weather effects share go live together, and only while some weather is on:
 * then trying out all of them rebuilds the shader once, and moving them with no weather costs
 * nothing. The same goes for each effect's own settings, while that effect is on.
 */
// Speeds and gusts only move the clocks, so they need no rebuilt shader.
const inShader = (specs) => Object.fromEntries(Object.entries(specs).filter(([key]) => !/(Speed|Gust)$/.test(key)));
// Depth is a group of its own: it draws more layers, and they stay light while the other shared settings are fixed.
const WEATHER_EFFECTS = Object.keys(WEATHER_EFFECT_UNIFORMS).filter((key) => key !== 'uFxWind');
const { uWxFly, uWxLand, uWxDepth, ...WEATHER_SHARED_REST } = WEATHER_SHARED_UNIFORMS;
const WEATHER_GROUPS = [
  { effects: WEATHER_EFFECTS, specs: { uWxDepth } },
  { effects: WEATHER_EFFECTS, specs: { uWxFly, uWxLand } },
  { effects: WEATHER_EFFECTS, specs: inShader(WEATHER_SHARED_REST) },
  ...WEATHER_OWN_SECTIONS.map(({ effect, specs }) => ({ effects: [effect], specs: inShader(specs) })),
];
const WEATHER_GROUP_OF = Object.fromEntries(WEATHER_GROUPS.flatMap(({ specs }, index) => Object.keys(specs).map((key) => [key, index])));

function weatherGroupLive({ effects, specs }, values) {
  return effects.some((key) => values[key] > 0.001)
    && Object.entries(specs).some(([key, spec]) => Math.abs((values[key] ?? shaderDefault(spec)) - shaderDefault(spec)) > 1e-7);
}

/** The effects with a clock of their own: its place in uWxTimes, and the setting that drives it. */
const WEATHER_SPEEDS = ['uSnowSpeed', 'uRainSpeed', 'uConfSpeed', 'uTwinkleSpeed', 'uLightsSpeed', 'uLeakSpeed'];

/**
 * Falls (uWxFly), towards you or away: the layers of each effect. `clock` is its place in WEATHER_SPEEDS, `pace` how many
 * layers start in a second, `far` the scale of a layer in the sky, `grow` how much of that is left right before your eyes.
 * The order and the counts match the FLY_ numbers in the shader. Paces make whole numbers an hour, when the clocks start over.
 */
const FLY = [
  { clock: 0, count: 5, pace: 0.3125, far: 30, grow: 0.06 },
  { clock: 1, count: 4, pace: 1.2, far: 24, grow: 0.1 },
  { clock: 2, count: 4, pace: 0.4, far: 26, grow: 0.075 },
  { clock: 3, count: 3, pace: 0.15, far: 32, grow: 0.1 },
  { clock: 4, count: 3, pace: 0.1125, far: 9, grow: 0.13 },
];
const FLY_COUNT = FLY.reduce((sum, { count }) => sum + count, 0);

function shaderDefault(spec) {
  let value = shaderDefaults.get(spec);
  if (value === undefined) {
    value = uiToShader(spec.value, spec);
    shaderDefaults.set(spec, value);
  }
  return value;
}

function glslFloat(value) {
  const text = String(Number(value));
  return /[.eE]/.test(text) ? `(${text})` : `(${text}.0)`;
}

/** Turn `uniform float KEY;` into `#define KEY value` for each fixed key, in one shader stage. */
function fixUniforms(source, fixed) {
  if (!source || !fixed.length) return source;
  const defines = [];
  let out = source;
  for (const [key, value] of fixed) {
    out = out.replace(new RegExp(`^[ \\t]*uniform\\s+float\\s+${key}\\s*;[ \\t]*\\n?`, 'm'), '');
    if (new RegExp(`\\b${key}\\b`).test(out)) defines.push(`#define ${key} ${glslFloat(value)}`);
  }
  return defines.length ? `${defines.join('\n')}\n${out}` : out;
}

/** A key can be fixed only if every stage that mentions it declares it as one plain `uniform float`. */
function canFix(key, sources) {
  const word = new RegExp(`\\b${key}\\b`);
  const decl = new RegExp(`^[ \\t]*uniform\\s+float\\s+${key}\\s*;`, 'm');
  return sources.some((src) => src && word.test(src))
    && sources.every((src) => !src || !word.test(src) || decl.test(src));
}

function wrapFragment(source) {
  const body = source.replace(/\bvarying vec2 vUv;\s*/g, '');
  return `#include <common>\nvarying vec2 vUv;\n${body}`;
}

function createPointGeometry(count, extraAttributes = {}) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  for (const [name, data] of Object.entries(extraAttributes)) {
    geometry.setAttribute(name, new THREE.BufferAttribute(data.array, data.itemSize));
  }
  geometry.setDrawRange(0, count);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 4);
  return geometry;
}

const SPIRO_MAX_ORBITS = 200;

function createSpiroGeometry(count = SPIRO_MAX_ORBITS) {
  const indices = new Float32Array(count);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    indices[i] = i;
    phases[i] = (i / Math.max(count, 1)) * Math.PI * 2;
  }
  const geometry = createPointGeometry(count, {
    aIndex: { array: indices, itemSize: 1 },
    aPhase: { array: phases, itemSize: 1 },
  });
  geometry.userData.maxOrbits = count;
  return geometry;
}

const FLOW_MAX_PARTICLES = 30000;
const FLOW_LITE_MAX_PARTICLES = 6000;
const FLOW_MIN_PARTICLES = 500;

function flowMaxParticles(liteMode = false) {
  return liteMode ? FLOW_LITE_MAX_PARTICLES : FLOW_MAX_PARTICLES;
}

function createFlowGeometry(count = FLOW_MAX_PARTICLES) {
  const seeds = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    seeds[i * 3] = (Math.random() - 0.5) * 2;
    seeds[i * 3 + 1] = (Math.random() - 0.5) * 2;
    seeds[i * 3 + 2] = Math.random();
  }
  const geometry = createPointGeometry(count, {
    aSeed: { array: seeds, itemSize: 3 },
  });
  geometry.userData.maxParticles = count;
  return geometry;
}

function flowDrawCount(shaderParticleCount, maxParticles = FLOW_MAX_PARTICLES) {
  return Math.max(
    FLOW_MIN_PARTICLES,
    Math.min(maxParticles, Math.floor(shaderParticleCount)),
  );
}

function setFlowParticleDrawRange(geometry, shaderParticleCount, maxParticles = FLOW_MAX_PARTICLES) {
  const count = flowDrawCount(shaderParticleCount, maxParticles);
  if (geometry.userData.drawCount === count) return;
  geometry.userData.drawCount = count;
  geometry.setDrawRange(0, count);
}

function ensureFlowGeometryCapacity(geometry, liteMode = false) {
  const max = flowMaxParticles(liteMode);
  const capacity = geometry?.attributes?.position?.count ?? 0;
  if (capacity >= max) return geometry;
  geometry?.dispose();
  return createFlowGeometry(max);
}

function createFullscreenQuad() {
  return new THREE.PlaneGeometry(2, 2);
}

const SPOCKS_RESOLUTION_MULT = 3;
// Flowing trails at 100: screen heights the currents travel per unit of animation time.
const CARRY_SPEED = 0.16;

function feedbackScale(shaderId, resolutionScale = 100, liteMode = false) {
  let base = shaderId === 'spocks' ? (liteMode ? 0.42 : 0.55) : liteMode ? 0.42 : 0.7;
  if (shaderId === 'spocks' && !liteMode) {
    base *= SPOCKS_RESOLUTION_MULT;
  }
  // Spiro Flow trails were stored at 70% of the canvas and looked soft.
  if (shaderId === 'spiro' && !liteMode) base = 1;
  return Math.min(1, base) * (resolutionScale / 100);
}

function shaderPixelRatioCap(shaderId, liteMode = false) {
  if (shaderId === 'spocks') return 1;
  if (shaderId === 'spiro' && !liteMode) return 2;
  return liteMode ? 1 : 1.5;
}

// Visuals that work hard for every pixel: on a big or sharp screen they draw at most this many and
// are scaled up, so they stay smooth on a 4K wall. A normal 1920 × 1080 picture is under the limit.
// Spirograph draws up to 3 × 3 finer than the screen for thin, clean lines; 5 million is where a
// finer picture stops looking any different (it was 75 million on a 4K wall).
const PIXEL_BUDGET = {
  mirrors: 2.1e6, cave: 2.1e6, rain: 2.1e6, aurora: 3.7e6, fireworks: 3.7e6, jelly: 3.7e6, gears: 3.7e6,
  landscape: 3.7e6, city: 3.7e6, water: 3.7e6,
  skygarden: 2.1e6, sunwindow: 3.7e6, gardentown: 2.1e6,
  particles: 3.7e6, smoke: 2.1e6, coderain: 3.7e6,
  tunnel: 5e6, ribbons: 5e6, gem: 5e6, knot: 5e6, cyclic: 5e6,
  spocks: 5e6,
};

// Weather with Depth, or that falls towards you or away, is drawn in many layers over every pixel. With enough
// of it on, every visual has this limit. Snow and confetti are the heavy ones; one light effect alone is no trouble.
const WEATHER_BUDGET = 5e6;
// So has the endless zoom from one visual to another: it draws two of them in every frame.
const WEATHER_WEIGHT = { uFxSnow: 2, uFxConfetti: 2, uFxRain: 1, uFxSparkle: 1, uFxBokeh: 1 };
const WEATHER_CALM_SECONDS = 5; // so long after it is over, the picture is sharp again

// Wormhole (Tunnel): tunnel lengths flown per unit of animation time. The count starts over after
// WORMHOLE_LAP (hours), before it gets so big that the graphics card rounds it and the flight judders.
// A lap is a whole number of the tunnel's bends (20000 pi), so they carry on without a jump.
const WORMHOLE_SPEED = 8;
const WORMHOLE_LAP = 20000 * Math.PI;

// Shaders that multiply accumulated uTime by a speed-dependent factor in the fragment shader.
const TIME_SPEED_FACTORS = {
  kaleido: (speed) => 1 + 2 * speed,
  wormhole: (speed) => 0.3 + 0.65 * speed,
};

function compensateAnimPhase(animPhase, shaderId, prevSpeed, nextSpeed) {
  const factor = TIME_SPEED_FACTORS[shaderId];
  if (!factor) return animPhase;
  const oldFactor = factor(prevSpeed);
  const newFactor = factor(nextSpeed);
  if (newFactor < 1e-7 || Math.abs(oldFactor - newFactor) < 1e-8) return animPhase;
  return animPhase * (oldFactor / newFactor);
}

const CUSTOM_PALETTE = 25;
const STOP_KEYS = Object.keys(blendPaletteStops(CUSTOM_PALETTE + 1));
const pickStops = (values) => Object.fromEntries(STOP_KEYS.map((key) => [key, values[key] ?? 0]));

export function defaultResolutionScale() {
  // An iPad calls itself a Mac, but no Mac has a touch screen.
  const iPad = /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
  if (iPad || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)) return 75;
  if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) return 85;
  return 100;
}

export class Visualizer {
  constructor(container) {
    this.container = container;
    /** Calm switch (src/calmMode.js): caps speed, flashes and camera motion on the way to the GPU. */
    this.calm = false;
    this.clock = new THREE.Clock();
    this.currentShaderId = 'flow';
    this.values = {};
    this.motionTrails = 100;
    this.trailsNeverDecay = false;
    this.resolutionScale = defaultResolutionScale();
    /** Auto quality (src/autoQuality.js): the part of that resolution this device can keep up with. */
    this.autoScale = 1;
    this.weatherHeavy = false;
    this.weatherOver = 0;
    /** Tilt, movement and shaking of a phone (src/phoneMotion.js). null: not in use. */
    this.phoneMotion = null;
    this.liteMode = false;
    this.backgroundColor = new THREE.Color(0x020208);
    this.uniformSmoother = new UniformSmoother(0.8);
    this.uniformSmoother.setEaseSeconds(0.8);
    this.glides = new SettingGlides();
    this.paletteFade = null;
    this.animPhase = 0;
    this.lastAnimSpeed = null;
    this.frameId = 0;
    this.lastDt = 1 / 60;
    this.spectrum = new SpectrumBands();
    this.sims = {};
    /** Growing, blooming, getting old and starting again (src/lifeCycle.js). life.on(fn) hears what happens. */
    this.life = new LifeCycle(THREE);

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: false,
      depth: false, // every pass draws with depthTest off, so a depth buffer is never read
      powerPreference: 'high-performance',
    });
    this.surfaceMaps = new SurfaceMaps(this.renderer);
    this.renderer.setPixelRatio(this.effectivePixelRatio());
    this.renderer.setClearColor(this.backgroundColor, 1);
    container.appendChild(this.renderer.domElement);

    this.pointScene = new THREE.Scene();
    this.pointCamera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
    this.pointCamera.position.z = 4;

    this.quadScene = new THREE.Scene();
    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.trailTargets = [];
    this.trailScene = new THREE.Scene();
    this.trailMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uPrev: { value: null },
        uDecay: { value: 0.92 },
        uFadeColor: { value: new THREE.Color(0x020208) },
        uPreserveHue: { value: 0 },
        uLongFade: { value: 0 },
        uGhost: { value: 0 },
        uCarry: { value: 0 },
        uCarryClock: { value: 0 },
        uAspect: { value: 1 },
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: wrapFragment(TRAIL_FRAG),
      depthTest: false,
      depthWrite: false,
    });
    this.trailScene.add(new THREE.Mesh(createFullscreenQuad(), this.trailMaterial));

    this.compositeScene = new THREE.Scene();
    this.compositeMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: null },
        uInvert: { value: 0 },
        uBlackout: { value: 0 },
        uStrobe: { value: 0 },
        uTime: { value: 0 },
        uClock: { value: 0 },
        uWxClock: { value: 0 },
        uWxTimes: { value: WEATHER_SPEEDS.map(() => new THREE.Vector2()) },
        uWxWindNow: { value: 0 },
        uFlyLayers: { value: Array.from({ length: FLY_COUNT }, () => new THREE.Vector4()) },
        uFlyShift: { value: Array.from({ length: FLY_COUNT }, () => new THREE.Vector2()) },
        uBoltStrike: { value: 0 },
        uAspect: { value: 1 },
        uResolution: { value: new THREE.Vector2(1, 1) },
        uCamOffset: { value: new THREE.Vector2(0, 0) },
        uTilt: { value: new THREE.Vector2(0, 0) },
        uTravel: { value: 0 },
        uFlow: { value: new THREE.Vector3() },
        uShapeTurn: { value: new THREE.Matrix3() },
        uShapeTurned: { value: 0 },
        uFineLines: { value: 0 },
        uEye: { value: new THREE.Vector2(0, 0) },
        uSwing: { value: 0 },
        uCamZoom: { value: 1 },
        uCamAngle: { value: 0 },
        uRipple: { value: 0.35 },
        uRippleStyle: { value: 0 },
        uRippleSize: { value: 1 },
        uRippleGlow: { value: 0 },
        uRipples: { value: Array.from({ length: RIPPLE_SLOTS }, () => new THREE.Vector4(0.5, 0.5, 0, 0)) },
        uRippleCount: { value: 0 },
        uRippleLife: { value: RIPPLE_SECONDS },
        uRippleTint: { value: new THREE.Vector3(1, 1, 1) },
        uViewRippleColor: { value: 0 },
        uContrast: { value: 1 },
        ...Object.fromEntries(POST_KEYS.filter((k) => k !== 'uContrast').map((k) => [k, { value: 0 }])),
        uBeat: { value: 0 },
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: wrapFragment(PRESENT_FRAG),
      depthTest: false,
      depthWrite: false,
    });
    Object.assign(this.compositeMaterial.uniforms, this.surfaceMaps.uniforms);
    this.prepareFixing(
      this.compositeMaterial,
      { vertex: FULLSCREEN_VERT, fragment: PRESENT_FRAG },
      Object.entries(POST_EXTRAS).filter(([key]) => canFix(key, [PRESENT_FRAG])),
    );
    this.fixDefaults(this.compositeMaterial, {});
    this.compositeScene.add(new THREE.Mesh(createFullscreenQuad(), this.compositeMaterial));
    this.compositeMaterial.userData.fixing.lifeKeys = new Set(this.life.moves(null));
    this.spotFinder = new SpotFinder(THREE, this.renderer, POST_GLSL, this.compositeMaterial.uniforms);
    this.presentTarget = null;
    this.overlayTarget = null;
    this.invertColors = false;
    this.blackout = false;
    this.strobe = false;
    this.played = null;
    /** Extra turning from a MIDI pitch strip or joystick, radians a second. */
    this.playSpin = 0;
    this.overlay = { enabled: false, shaderId: 'kaleido', mix: 0.5, mode: 0 };
    this.overlayLayers = [];
    /** The main visual's own fader: where it should be, and where it is on its way there. */
    this.mainMix = 1;
    this.mainShown = 1;
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
    this.black.needsUpdate = true;
    this.mixScene = new THREE.Scene();
    this.mixMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uA: { value: null },
        uB: { value: null },
        uMix: { value: 0.5 },
        uMode: { value: 0 },
        uBase: { value: 1 },
        uOwnAlpha: { value: 0 },
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: wrapFragment(MIX_FRAG),
      depthTest: false,
      depthWrite: false,
    });
    this.mixScene.add(new THREE.Mesh(createFullscreenQuad(), this.mixMaterial));
    this.deep = new EndlessZoom(this.renderer);
    this.echo = new Echo(this.renderer);
    this.pictureDissolve = new PictureDissolve(this.renderer, this.quadCamera, createFullscreenQuad());

    this.meshes = {};
    this.materials = {};
    this.geometries = {
      spiro: createSpiroGeometry(),
      flow: createFlowGeometry(),
    };
    this.geometries.spiro.setDrawRange(0, 6);

    this.taps = new Taps(THREE);
    /** { minutes }: a show lets every visual live one life, also when the look itself doesn't ask for it. */
    this.lifeShow = null;
    /** What the Seed slider says (src/seed.js). */
    this.seed = 0;
    this.initPasses();
    // The canvas itself says when its size changed. The window's resize event comes too early when a
    // phone is turned: the page still had its old height then, and the picture came out squashed.
    this.checkSize = () => {
      const { width, height } = this.viewSize();
      const same = width === this.shownWidth && height === this.shownHeight;
      if (same && this.renderer.getPixelRatio() === this.effectivePixelRatio()) return;
      this.onResize();
      this.onLateResize?.();
    };
    this.sizeWatcher = new ResizeObserver(this.checkSize);
    this.sizeWatcher.observe(this.renderer.domElement);
    window.addEventListener('resize', this.checkSize); // the window moved to a sharper screen
    // Phones take the graphics memory away from a page in the background. three.js builds its own
    // things again; the simulations and trails were only in that memory, so start those over.
    this.renderer.domElement.addEventListener('webglcontextrestored', () => this.startOver());
    this.onResize();
  }

  /** Optional hook after the canvas got a new size: a paused picture needs drawing again. */
  onLateResize = null;

  /** Optional hook after viewport / camera aspect updates. */
  onViewportResize = null;

  initPasses() {
    for (const id of Object.keys(SHADERS)) {
      this.addShaderPass(id);
    }
  }

  addShaderPass(id) {
    if (this.meshes[id]) return;

    const shader = SHADERS[id];
    const points = isPointShader(id);
    const geometry = points
      ? id === 'flow'
        ? this.geometries.flow
        : this.geometries.spiro
      : createFullscreenQuad();

    const trailBlended = isTrailBlended(id, points);
    const vertex = points ? shader.vertex : shader.vertex || FULLSCREEN_VERT;
    const material = new THREE.ShaderMaterial({
      uniforms: buildUniforms(id, this.values),
      vertexShader: vertex,
      fragmentShader: wrapFragment(shader.fragment),
      transparent: trailBlended,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    if (points) material.uniforms.uPixelScale = { value: 1 };
    material.uniforms.uPalMix = { value: 0 };
    for (const slot of ['uPal', 'uPalFrom']) {
      material.uniforms[`${slot}Offset`] = { value: [0, 0, 0] };
      material.uniforms[`${slot}Curve`] = { value: [1, 1, 1, 0] };
      material.uniforms[`${slot}Bend`] = { value: [0, 0] };
    }
    if (shader.audio) {
      material.uniforms.uBands = { value: this.spectrum.bands };
      material.uniforms.uPeaks = { value: this.spectrum.peaks };
    }
    shader.hear?.(material.uniforms, 0, this.spectrum);
    if (shader.simulation) {
      material.uniforms.uState = { value: null };
      material.uniforms.uTunnelRun = { value: 0 }; // Tunnel only
      material.uniforms.uStatePrev = { value: null };
      material.uniforms.uStatePhase = { value: 1 };
      if (shader.simulation === 'cyclic') {
        for (const steps of [2, 3, 4]) material.uniforms[`uState${steps}Ago`] = { value: null };
      }
      material.uniforms.uStateTexel = { value: new THREE.Vector2(1 / 256, 1 / 256) };
    }
    // What a simulation hands over besides its texture (see apply() in crystalSims.js).
    for (const key of shader.fed ?? []) material.uniforms[key] = { value: 0 };
    if (usesTaps(shader)) Object.assign(material.uniforms, this.taps.uniforms); // clicks, see src/taps.js
    for (const key of Object.keys(LIFE_OFF)) if (shader.fragment.includes(key) || vertex.includes(key)) material.uniforms[key] = { value: LIFE_OFF[key] };
    if (usesPlants(shader)) Object.assign(material.uniforms, this.life.uniforms);
    // A layer that mirrors what is under it. As the main visual there is nothing under it.
    if (/uniform\s+sampler2D\s+uBelow\s*;/.test(shader.fragment)) material.uniforms.uBelow = { value: this.black };
    if (id === 'flow') {
      material.uniforms.uLogoColliderVisible = { value: 0 };
      material.uniforms.uLogoColliderHalfExtents = { value: new THREE.Vector2(1.2, 2.2) };
      material.uniforms.uLogoColliderShape = { value: 0 };
    }

    const surface = Object.entries(SURFACE_UNIFORMS).filter(([key]) => shader.fragment.includes(key));
    for (const [key, spec] of surface) material.uniforms[key] = { value: shaderDefault(spec) };
    if (surface.length) Object.assign(material.uniforms, this.surfaceMaps.uniforms);
    const lives = Object.entries(LIFE_OFF).map(([key, value]) => [key, { value: value * 100, min: 0, max: 100, shaderMin: 0, shaderMax: 1, extra: true }]);
    const extras = [...Object.entries(shader.uniforms ?? {}), ...surface, ...lives].filter(
      ([key, spec]) => spec.extra && canFix(key, [vertex, shader.fragment]),
    );
    if (shader.fragment.includes('uAhead')) material.userData.ahead = new LookAhead(this.renderer, material, shader.fragment);
    this.prepareFixing(material, { vertex, fragment: shader.fragment }, extras);
    material.userData.fixing.lifeKeys = new Set([...Object.keys(LIFE_OFF), ...this.life.moves(id)]);
    this.fixDefaults(material, {});

    const mesh = points
      ? new THREE.Points(geometry, material)
      : new THREE.Mesh(geometry, material);

    if (points) mesh.frustumCulled = false;
    mesh.visible = id === this.currentShaderId;
    (points ? this.pointScene : this.quadScene).add(mesh);
    this.meshes[id] = mesh;
    this.materials[id] = material;
  }

  registerShader(id) {
    this.addShaderPass(id);
    this.addParticles(id);
  }

  /** A visual that brings its own particles (Fireworks) draws those instead of one screen-filling square. */
  addParticles(id) {
    const { particles } = SHADERS[id];
    const mesh = this.meshes[id];
    if (!particles || !mesh) return;
    mesh.geometry.dispose();
    mesh.geometry = particles(THREE);
    mesh.frustumCulled = false;
    const { material } = mesh;
    // Color that is already multiplied by its alpha: with alpha 0 it only adds light.
    material.transparent = true;
    material.blending = THREE.CustomBlending;
    material.blendSrc = THREE.OneFactor;
    material.blendDst = THREE.OneMinusSrcAlphaFactor;
  }

  /** Let a visual count along with the animation clock (its frame() function), once a frame. */
  runFrame(shaderId) {
    const { frame } = SHADERS[shaderId] ?? {};
    const mesh = this.meshes[shaderId];
    if (!frame || !mesh) return;
    const last = mesh.userData.phase ?? this.animPhase;
    mesh.userData.phase = this.animPhase;
    // Another visual can set the clock differently: a big step is a jump, not time that went by.
    const step = Math.max(0, Math.min(0.1, this.animPhase - last));
    // It returns true when its picture changes at once: that is blended.
    if (frame(mesh.material.uniforms, step, mesh.geometry, this.liteMode) === true) this.dissolve(0.5);
  }

  /** Remember a material's own shader text and which keys may be compiled out (see fixUniforms). */
  prepareFixing(material, sources, entries) {
    material.userData.fixing = { sources, entries, mask: -1 };
  }

  /** Which keys of this material are fixed numbers with these values: one letter for each, 1 is fixed. */
  fixedKeys({ entries, lifeKeys }, values) {
    let mask = '';
    const live = WEATHER_GROUPS.map((group) => weatherGroupLive(group, values));
    for (const [key, spec] of entries) {
      const group = WEATHER_GROUP_OF[key];
      const value = values[key];
      // While it lives, whatever its story moves stays a real uniform: no rebuilding halfway.
      const fixed = this.life?.running && lifeKeys?.has(key) ? false : group !== undefined ? !live[group]
        : value === undefined || Math.abs(value - shaderDefault(spec)) < 1e-7;
      mask += fixed ? '1' : '0';
    }
    return mask;
  }

  fixedTexts({ sources, entries }, mask) {
    const fixed = entries
      .filter((_, index) => mask[index] === '1')
      .map(([key, spec]) => [key, shaderDefault(spec)]);
    return {
      vertexShader: fixUniforms(sources.vertex, fixed),
      fragmentShader: wrapFragment(fixUniforms(sources.fragment, fixed)),
    };
  }

  /**
   * Rebuild the material's shaders when the set of keys at their defaults changes. `values` are
   * this frame's shader values; a key missing from them counts as at its default.
   */
  fixDefaults(material, values) {
    const fixing = material?.userData?.fixing;
    if (!fixing || !fixing.entries.length) return;
    const mask = this.fixedKeys(fixing, values);
    if (mask === fixing.mask) return;
    fixing.mask = mask;
    Object.assign(material, this.fixedTexts(fixing, mask));
    material.needsUpdate = true;
  }

  /**
   * A show is about to go to this look: have its shaders built in the background (src/warmUp.js).
   * glide: the look on screen is of the same visual, and its sliders move over to the new one. On the way,
   * whatever is not at its normal value in one of the two looks has to be a real uniform.
   */
  prepareLook(shaderId, uiValues, { glide = false } = {}) {
    const mesh = this.meshes[shaderId];
    if (!mesh) return;
    this.warmUp ??= new WarmUp(this.renderer);
    const values = toShaderValues(this.calm ? calmValues(uiValues, shaderId) : uiValues, shaderId);
    if (glide) {
      const { entries = [] } = mesh.material.userData.fixing ?? {};
      for (const [key, spec] of [...entries, ...(this.compositeScene.children[0].material.userData.fixing?.entries ?? [])]) {
        const now = this.lastSmoothed[key];
        if (now !== undefined && Math.abs(now - shaderDefault(spec)) >= 1e-7) values[key] = now;
      }
    }
    const build = (each, wanted, options) => {
      const { fixing } = each.material.userData;
      if (fixing?.entries.length) this.warmUp.build(each, this.fixedTexts(fixing, this.fixedKeys(fixing, wanted)), options);
      else this.warmUp.build(each, { vertexShader: each.material.vertexShader, fragmentShader: each.material.fragmentShader }, options);
    };
    build(mesh, values);
    const post = SHADERS[shaderId].surface ? { ...values, uSurfTexture: 0 } : values;
    const [final] = this.compositeScene.children;
    build(final, post, { toScreen: true });
    // The change starts with a still of the old look (see dissolve): the final pass once more, into a target.
    this.warmUp.build(final, { vertexShader: final.material.vertexShader, fragmentShader: final.material.fragmentShader }, { again: true });
    this.pictureDissolve.prepare(this.warmUp);
  }

  /** A video is made (src/mixVideo.js): draw exactly as many pixels as it has. Null goes back to the screen. */
  setVideoSize(size) {
    this.videoSize = size;
    this.checkSize();
  }

  videoPixelRatio() {
    const { width, height } = this.viewSize();
    return Math.min(this.videoSize.width / width, this.videoSize.height / height);
  }

  /** Pixels per screen pixel for the chosen Resolution, before the limits in effectivePixelRatio. */
  fullPixelRatio() {
    if (this.videoSize) return this.videoPixelRatio();
    const cap = shaderPixelRatioCap(this.currentShaderId, this.liteMode);
    const finer = this.currentShaderId === 'spocks' && !this.liteMode ? SPOCKS_RESOLUTION_MULT : 1;
    return Math.min(window.devicePixelRatio, cap) * (this.resolutionScale / 100) * finer;
  }

  effectivePixelRatio() {
    if (this.videoSize) return this.videoPixelRatio();
    const budget = Math.min(PIXEL_BUDGET[this.currentShaderId] ?? Infinity, this.weatherHeavy ? WEATHER_BUDGET : Infinity);
    const most = Math.sqrt(budget / Math.max(window.innerWidth * window.innerHeight, 1)) * (this.resolutionScale / 100);
    return Math.min(this.fullPixelRatio(), most) * this.autoScale;
  }

  /**
   * Fewer pixels while a lot of weather is on, or an endless zoom with two visuals (WEATHER_BUDGET). Goes by where the sliders are heading, so it
   * changes once and not halfway, and waits a little before going back, or a drifting slider would switch it to and fro.
   */
  updateWeatherBudget(dt, targets) {
    const layered = (targets.uWxDepth ?? 0) > 0.001 || (targets.uWxFly ?? 0) > 0.5;
    const weight = Object.entries(WEATHER_WEIGHT).reduce((sum, [key, each]) => sum + ((targets[key] ?? 0) > 0.001 ? each : 0), 0);
    const heavy = (layered && weight >= 2) || this.deepPages?.size > 0;
    this.weatherOver = heavy ? 0 : this.weatherOver + dt;
    if (heavy === this.weatherHeavy || (!heavy && this.weatherOver < WEATHER_CALM_SECONDS)) return;
    const before = this.effectivePixelRatio();
    this.weatherHeavy = heavy;
    if (this.effectivePixelRatio() === before) return; // a normal screen is under the limit anyway
    this.dissolve(0.5);
    this.onResize({ keepPicture: true });
  }

  /**
   * Auto quality: draw fewer (or again more) pixels. The picture itself must not jump, so trails are
   * carried over and the sharpness changes in a short blend.
   */
  setAutoScale(scale) {
    if (scale === this.autoScale) return;
    this.autoScale = scale;
    this.dissolve(0.5);
    this.onResize({ keepPicture: true });
  }

  /** The graphics card forgot everything (see the constructor). */
  startOver() {
    this.surfaceMaps.forget();
    for (const [id, sim] of Object.entries(this.sims)) {
      sim.dispose();
      delete this.sims[id];
    }
    this.onResize();
    this.clearTrailBuffers();
  }

  recreateTrailBuffers({ keepPicture = false } = {}) {
    const scale = feedbackScale(this.currentShaderId, this.resolutionScale, this.liteMode);
    const w = Math.max(1, Math.floor(this.renderer.domElement.width * scale));
    const h = Math.max(1, Math.floor(this.renderer.domElement.height * scale));
    const before = this.trailTargets;
    this.trailTargets = [];
    this.trailOverlap?.dispose();
    this.liquidTrails?.dispose();

    for (let i = 0; i < 2; i++) {
      this.trailTargets.push(
        new THREE.WebGLRenderTarget(w, h, {
          minFilter: THREE.LinearFilter,
          magFilter: THREE.LinearFilter,
          format: THREE.RGBAFormat,
          depthBuffer: false,
        }),
      );
      if (keepPicture && before[i] && this.usesTrails(this.currentShaderId)) this.copyPicture(before[i], this.trailTargets[i]);
    }
    before.forEach((rt) => rt.dispose());
  }

  copyPicture(from, to) {
    const { uA, uB, uMix, uMode, uBase } = this.mixMaterial.uniforms;
    uBase.value = 1;
    uA.value = from.texture;
    uB.value = from.texture;
    uMix.value = 0;
    uMode.value = 0;
    this.renderer.setRenderTarget(to);
    this.renderer.render(this.mixScene, this.quadCamera);
    this.renderer.setRenderTarget(null);
  }

  usesTrails(shaderId) {
    if (this.liteMode || this.motionTrails <= 0) return false;
    return usesFeedbackTrails(shaderId);
  }

  setLiteMode(enabled) {
    const next = Boolean(enabled);
    if (next === this.liteMode) return;
    this.liteMode = next;

    if (next && this.geometries.flow) {
      const cap = flowMaxParticles(true);
      const current = this.geometries.flow.attributes?.position?.count ?? 0;
      if (current > cap) {
        this.geometries.flow.dispose();
        this.geometries.flow = createFlowGeometry(cap);
        if (this.meshes.flow) this.meshes.flow.geometry = this.geometries.flow;
      }
    }

    this.clearTrailBuffers();
    this.renderer.setPixelRatio(this.effectivePixelRatio());
    this.onResize();
  }

  clearTrailBuffers() {
    if (!this.trailTargets.length) return;
    for (const rt of this.trailTargets) {
      this.renderer.setRenderTarget(rt);
      this.renderer.setClearColor(this.backgroundColor, 1);
      this.renderer.clear();
    }
    this.renderer.setRenderTarget(null);
    this.trailOverlap?.clear();
  }

  setShader(shaderId, uiValues = this.values) {
    if (!SHADERS[shaderId]) return;
    const prev = this.currentShaderId;
    const fade = prev === shaderId ? 0 : this.fadeSeconds();
    this.dissolve(fade);
    if (fade) this.restartClock();
    this.deep.home();
    this.currentShaderId = shaderId;
    for (const [id, mesh] of Object.entries(this.meshes)) {
      mesh.visible = id === shaderId;
    }

    if (prev !== shaderId) {
      this.glides.clear();
      this.taps.clear();
      this.paletteFade = null;
      const shaderValues = toShaderValues(this.calm ? calmValues(uiValues, shaderId) : uiValues, shaderId);
      this.ensureMaterialUniforms(shaderId, shaderValues);
      this.uniformSmoother.snap(shaderValues);
      this.lastAnimSpeed = null;
      if (this.life.running) this.life.start(this.lifeShow ? this.lifeShow.from ?? SHOW_LIFE_FROM : START_AGE);
      this.clearTrailBuffers();
      if ((shaderId === 'spiro' || shaderId === 'starspin') && shaderValues.uOrbitCount !== undefined) {
        const pens = Math.min(
          SPIRO_MAX_ORBITS,
          Math.max(1, Math.floor(shaderValues.uOrbitCount)),
        );
        this.geometries.spiro.setDrawRange(0, pens);
      }
      if (shaderId === 'flow') {
        this.geometries.flow = ensureFlowGeometryCapacity(this.geometries.flow, this.liteMode);
        this.meshes.flow.geometry = this.geometries.flow;
        if (shaderValues.uParticleCount !== undefined) {
          setFlowParticleDrawRange(
            this.geometries.flow,
            shaderValues.uParticleCount,
            flowMaxParticles(this.liteMode),
          );
        }
      }
    }

    const dpr = this.effectivePixelRatio();
    if (prev !== shaderId || this.renderer.getPixelRatio() !== dpr) {
      this.renderer.setPixelRatio(dpr);
      this.onResize({ keepPicture: fade > 0 && this.pictureDissolve.active });
    } else if (
      feedbackScale(prev, this.resolutionScale, this.liteMode)
      !== feedbackScale(shaderId, this.resolutionScale, this.liteMode)
    ) {
      this.recreateTrailBuffers();
    }

    this.applyTrailSettingsFromUi(uiValues);
  }

  /** A hand is moving these values: keep up with it instead of gliding after it. */
  followClosely(keys, seconds) {
    this.uniformSmoother.follow(keys, seconds);
  }

  /** An angle went past the end of its slider and on from the other end: don't glide all the way back. */
  shiftAngle(key, delta) {
    this.uniformSmoother.shift(key, delta);
  }

  /**
   * Smooth changes: reach a new menu value in `seconds` per full slider instead of at once. Call it
   * before applyValues. Sliders glide, palettes mix, and choices blend over from the old picture.
   */
  glideSetting(key, spec, from, to, seconds) {
    if (this.uniformSmoother.isFollowing(key)) return; // a hand is moving it
    if (spec.kind === 'palette') this.fadePalette(from, to, seconds);
    else if (isChoice(spec) || spec.rebuild) this.dissolve(dissolveSeconds(seconds));
    else this.glides.start(key, spec, from, to, seconds);
  }

  /** Be at this value now, without the usual short glide. */
  jumpTo(key) {
    this.uniformSmoother.jump(key);
  }

  /** A preset is here: no setting is still on its way. pictureToo: also drop colors and shapes that are blending. */
  endSmoothChanges({ pictureToo = true } = {}) {
    this.glides.clear();
    if (!pictureToo) return;
    this.paletteFade = null;
    this.pictureDissolve.stop();
  }

  fadePalette(from, to, seconds) {
    if (from === to) return;
    // Three palettes at once can't be mixed: let the half-done mix fade out as a picture.
    if (this.paletteFade) this.dissolve(dissolveSeconds(seconds));
    this.paletteFade = { from, to, seconds, left: seconds };
  }

  /** How long another visual or layer takes to blend in. main.js sets this; 0 is at once. */
  fadeSeconds() {
    return 0;
  }

  /**
   * Many visuals multiply the time by a setting, so after hours of running a small change of that
   * setting swings the whole picture round. Call this while a still of the old picture fades out.
   */
  restartClock() {
    this.deep.home();
    if (!this.pictureDissolve.active || this.animPhase < 12) return;
    this.animPhase = 4 + Math.random() * 6;
  }

  /** Blend from the picture on screen now to whatever is drawn next. */
  dissolve(seconds) {
    if (!this.hasPicture || this.blackout || seconds <= 0) return;
    // Several changes before the next frame share one still. (After the first of them the old
    // picture may be gone already.)
    if (this.stillIsNew && this.pictureDissolve.active) {
      this.pictureDissolve.extend(seconds);
      return;
    }
    this.stillIsNew = true;
    this.pictureDissolve.start(seconds, (target) => {
      this.renderer.setRenderTarget(target);
      this.renderer.render(this.compositeScene, this.quadCamera);
    });
  }

  /** A new look: whatever turned by itself and no longer does goes back to upright. */
  straighten() {
    this.turnClock?.goBack();
  }

  setEaseSeconds(seconds) {
    this.uniformSmoother.setEaseSeconds(seconds);
  }

  setResolutionScale(scale) {
    const next = Math.max(25, Math.min(100, Math.round(scale)));
    if (next === this.resolutionScale) return;
    this.dissolve(0.5);
    this.resolutionScale = next;
    this.renderer.setPixelRatio(this.effectivePixelRatio());
    this.onResize({ keepPicture: this.pictureDissolve.active });
  }

  applySmoothedUniforms(material, values) {
    for (const [key, uniform] of Object.entries(material.uniforms)) {
      if (key in values && key !== 'uTime') {
        uniform.value = values[key];
      }
    }
    // Ready-made three-color palettes: their colors stand in for the Custom stops, so the
    // sliders keep the person's own Custom colors.
    const { stops, from, mix } = this.paletteNow(values);
    if (stops) {
      for (const key in stops) if (material.uniforms[key]) material.uniforms[key].value = stops[key];
    }
    for (const [slot, id] of [['uPal', values.uPalette ?? 0], ['uPalFrom', from]]) {
      const { offset, curve, bend } = paletteCurve(id);
      material.uniforms[`${slot}Offset`].value = offset;
      material.uniforms[`${slot}Curve`].value = curve;
      material.uniforms[`${slot}Bend`].value = bend;
    }
    material.uniforms.uPalMix.value = mix;

    this.applyTrailDecay(values);

    if (values.uBgRed !== undefined) {
      this.backgroundColor.setRGB(
        values.uBgRed,
        values.uBgGreen ?? this.backgroundColor.g,
        values.uBgBlue ?? this.backgroundColor.b,
      );
      this.renderer.setClearColor(this.backgroundColor, 1);
      this.trailMaterial.uniforms.uFadeColor.value.copy(this.backgroundColor);
    }
  }

  /** Color stops for this frame, and which palette is still fading out (mix 0 = none). */
  paletteNow(values) {
    const id = values.uPalette ?? 0;
    const stops = blendPaletteStops(id);
    const fade = this.paletteFade;
    if (!fade) return { stops, from: 0, mix: 0 };
    const t = Math.max(0, fade.left / fade.seconds);
    const mix = t * t * (3 - 2 * t);
    const stopsOf = (palette) => blendPaletteStops(palette) ?? (palette === CUSTOM_PALETTE ? values : null);
    const oldStops = stopsOf(fade.from);
    const newStops = stopsOf(id);
    if (!oldStops) return { stops, from: fade.from, mix };
    // The shader has room for one set of stops. Two such palettes: move the colors themselves.
    if (!newStops) return { stops: pickStops(oldStops), from: fade.from, mix };
    const between = pickStops(newStops);
    for (const key in between) between[key] += (oldStops[key] - between[key]) * mix;
    return { stops: between, from: 0, mix: 0 };
  }

  ensureMaterialUniforms(shaderId, shaderValues) {
    const material = this.materials[shaderId];
    if (!material) return;
    for (const [key, value] of Object.entries(shaderValues)) {
      if (!material.uniforms[key]) {
        material.uniforms[key] = { value };
      }
    }
  }

  applyTrailDecay(values) {
    if (!this.usesTrails(this.currentShaderId)) return;

    let baseDecay;
    if (values.uTrailDecay !== undefined) {
      baseDecay = values.uTrailDecay;
    } else {
      baseDecay = 0.9;
    }

    const trailStrength = Math.max(0, Math.min(1, this.motionTrails / 100));
    const minDecay = 0.68 + (1 - trailStrength) * 0.22;
    let decay = minDecay + (baseDecay - minDecay) * trailStrength;
    if (this.trailsNeverDecay || baseDecay >= FOREVER_DECAY) {
      decay = 1;
    }
    this.trailDecay = decay;
    this.trailMaterial.uniforms.uPreserveHue.value = usesFeedbackTrails(this.currentShaderId) ? 1 : 0;
  }

  /**
   * Set this frame's fade. The buffer stores 256 steps per color, so a slow fade done a little every
   * frame would round to nothing and leave ghosts: it waits until a real step is due instead.
   */
  updateTrailFade(dt) {
    const u = this.trailMaterial.uniforms;
    let decay = this.trailDecay ?? 1;
    const long = decay < 1 && decay >= LONG_FADE_DECAY;
    if (long) {
      this.trailFadeDue = (this.trailFadeDue ?? 0) + (1 - decay) * 60 * dt;
      decay = 1;
      if (this.trailFadeDue >= LONG_FADE_STEP) {
        decay = Math.exp(-this.trailFadeDue);
        this.trailFadeDue = 0;
      }
    }
    u.uDecay.value = decay;
    u.uLongFade.value = long ? 1 : 0;
    u.uGhost.value = this.lastSmoothed?.uTrailGhost > 0.5 ? 1 : 0;
  }

  applyTrailSettingsFromUi(uiValues) {
    if (uiValues.motionTrails !== undefined) {
      const trails = Math.max(0, Math.min(100, Math.round(uiValues.motionTrails)));
      this.motionTrails = this.liteMode ? 0 : trails;
    }
    if (uiValues.trailsNeverDecay !== undefined) {
      this.trailsNeverDecay = Boolean(uiValues.trailsNeverDecay);
    }
  }

  applyValues(uiValues, { syncSmooth = false } = {}) {
    this.applyTrailSettingsFromUi(uiValues);
    this.values = { ...uiValues };
    if (this.paletteFade && uiValues.uPalette !== undefined && uiValues.uPalette !== this.paletteFade.to) this.paletteFade = null;
    const shaderValues = this.sendValues();
    if (syncSmooth) {
      this.uniformSmoother.syncCurrent(shaderValues);
    }

    if ((this.currentShaderId === 'spiro' || this.currentShaderId === 'starspin') && shaderValues.uOrbitCount !== undefined) {
      const pens = Math.min(
        SPIRO_MAX_ORBITS,
        Math.max(1, Math.floor(shaderValues.uOrbitCount)),
      );
      this.geometries.spiro.setDrawRange(0, pens);
    }

    if (this.currentShaderId === 'flow' && shaderValues.uParticleCount !== undefined) {
      const flowMax = flowMaxParticles(this.liteMode);
      this.geometries.flow = ensureFlowGeometryCapacity(this.geometries.flow, this.liteMode);
      if (this.meshes.flow) this.meshes.flow.geometry = this.geometries.flow;
      setFlowParticleDrawRange(this.geometries.flow, shaderValues.uParticleCount, flowMax);
    }
  }

  /** Hand the menu's values to the picture, except that settings still gliding are only part of the way. */
  sendValues() {
    const shown = this.withPlayed(this.glides.overlay(this.values));
    const shaderValues = toShaderValues(this.calm ? calmValues(shown, this.currentShaderId) : shown, this.currentShaderId);
    this.ensureMaterialUniforms(this.currentShaderId, shaderValues);
    this.uniformSmoother.setTargets(shaderValues);
    return shaderValues;
  }

  /** What held MIDI keys add on top of the menu's values (src/midiPlay.js). null: nothing. */
  playOnTop(played) {
    if (!played && !this.played) return;
    const keys = new Set([played, this.played].flatMap((each) => (each ? Object.keys(each.add) : [])));
    this.played = played;
    this.uniformSmoother.follow(keys);
    this.sendValues();
  }

  withPlayed(values) {
    if (!this.played) return values;
    const { add, set, specs } = this.played;
    const out = { ...values, ...set };
    for (const [key, amount] of Object.entries(add)) {
      const { min = 0, max = 100, value } = specs[key];
      out[key] = Math.max(min, Math.min(max, (values[key] ?? value) + amount));
    }
    return out;
  }

  /** Move the running smooth changes on by one frame. */
  updateSmoothChanges(dt) {
    if (this.glides.active) {
      const blend = this.glides.update(dt);
      if (blend) this.dissolve(blend);
      this.sendValues();
    }
    if (!this.paletteFade) return;
    this.paletteFade.left -= dt;
    if (this.paletteFade.left > 0) return;
    this.paletteFade = null;
    // Trails that never fade still show the old colors: start them over, blended.
    if (this.usesTrails(this.currentShaderId) && this.trailDecay === 1) {
      this.dissolve(dissolveSeconds(Infinity));
      this.clearTrailBuffers();
    }
  }

  /** Size of the picture on the page. */
  viewSize() {
    const { clientWidth, clientHeight } = this.renderer.domElement;
    return { width: clientWidth || window.innerWidth, height: clientHeight || window.innerHeight };
  }

  onResize({ keepPicture = false } = {}) {
    if (!keepPicture) {
      this.pictureDissolve?.stop();
      this.hasPicture = false;
    }
    const { width: w, height: h } = this.viewSize();
    this.shownWidth = w;
    this.shownHeight = h;
    this.renderer.setPixelRatio(this.effectivePixelRatio());
    this.renderer.setSize(w, h, false);

    const rw = this.renderer.domElement.width;
    const rh = this.renderer.domElement.height;
    this.pointCamera.aspect = w / h;
    this.pointCamera.updateProjectionMatrix();

    // The visuals measure lines and dots in pixels of the full resolution, so drawing fewer pixels
    // makes the same picture, only less sharp.
    const less = this.effectivePixelRatio() / this.fullPixelRatio();
    for (const material of Object.values(this.materials)) {
      material.uniforms.uResolution.value.set(rw / less, rh / less);
      material.uniforms.uAspect.value = w / h;
      if (material.uniforms.uPixelScale) material.uniforms.uPixelScale.value = less;
    }

    this.compositeMaterial.uniforms.uResolution.value.set(rw, rh);
    this.compositeMaterial.uniforms.uAspect.value = w / h;
    this.recreateTrailBuffers({ keepPicture });
    this.presentTarget?.dispose();
    const targetOptions = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
    };
    this.presentTarget = new THREE.WebGLRenderTarget(rw, rh, targetOptions);
    this.dropMixTargets();
    this.onViewportResize?.();
  }

  /** The mixer's three extra pictures. Only there while a layer is on: they take a lot of memory. */
  makeMixTargets() {
    if (this.overlayTarget) return;
    const { width, height } = this.renderer.domElement;
    const make = () => new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false,
    });
    this.overlayTarget = make();
    this.mixScratch = make();
    this.mixHold = make();
  }

  dropMixTargets() {
    for (const key of ['overlayTarget', 'mixScratch', 'mixHold']) {
      this[key]?.dispose();
      this[key] = null;
    }
  }

  /** Is there a line drawing on screen, as the main visual or as a layer? (`fineLines` of a visual) */
  showsFineLines() {
    if (SHADERS[this.currentShaderId]?.fineLines?.(this.lastSmoothed ?? {})) return true;
    return (this.overlayLayers ?? []).some((layer) => layer.shown > 0
      && SHADERS[layer.shaderId]?.fineLines?.({ ...this.lastSmoothed, ...layer.own }));
  }

  applyPostUniforms(material) {
    const fx = this.postFx || {};
    const uniforms = material?.uniforms;
    if (!uniforms) return;
    for (const key of POST_KEYS) {
      if (uniforms[key]) uniforms[key].value = fx[key] ?? (key === 'uContrast' ? 1 : 0);
    }
    if (uniforms.uBeat) uniforms.uBeat.value = this.audioBeat ?? 0;
    if (uniforms.uFineLines) uniforms.uFineLines.value = this.showsFineLines() ? 1 : 0;
    const cam = this.camera;
    if (uniforms.uCamZoom && cam) {
      uniforms.uCamZoom.value = cam.zoom;
      uniforms.uCamAngle.value = cam.angle;
      uniforms.uCamOffset.value.set(cam.offsetX, cam.offsetY);
      uniforms.uTilt.value.set(cam.tiltX, cam.tiltY);
      uniforms.uTravel.value = cam.travel;
      uniforms.uFlow.value.copy(cam.flow.now);
      uniforms.uShapeTurn.value = cam.shapeTurn.matrix;
      uniforms.uShapeTurned.value = cam.shapeTurn.far;
      // The eye that looks at the raised picture: it wanders a little, and leans along with the tilt.
      uniforms.uEye.value.set(
        0.16 * Math.sin(cam.clock * 0.23) + 0.6 * Math.sin(cam.tiltY),
        0.1 * Math.sin(cam.clock * 0.19 + 1) - 0.6 * Math.sin(cam.tiltX),
      );
      // One slow round for cloth, floor and shapes. They use whole multiples, so starting over never shows.
      uniforms.uSwing.value = (cam.clock * 0.35) % (Math.PI * 2);
      uniforms.uRipple.value = cam.rippleLight ? 0 : cam.ripple;
      uniforms.uRippleStyle.value = cam.rippleStyle;
      uniforms.uRippleSize.value = cam.rippleSize;
      uniforms.uRippleGlow.value = cam.rippleLight ? Math.max(cam.rippleGlow, RIPPLE_LIGHT) : cam.rippleGlow;
      uniforms.uRippleLife.value = cam.rippleLife;
      uniforms.uViewRippleColor.value = cam.rippleColor;
      uniforms.uRippleTint.value.fromArray(RIPPLE_TINTS[cam.rippleColor] ?? [1, 1, 1]);
      this.uploadRipples(uniforms);
      uniforms.uClock.value = cam.clock;
      uniforms.uWxClock.value = cam.weatherClock;
      uniforms.uWxTimes.value = cam.weatherTimes;
      uniforms.uWxWindNow.value = cam.windNow;
      this.updateFlight(cam, uniforms);
      uniforms.uBoltStrike.value = cam.strikeNow ? 1 : 0;
    }
  }

  /**
   * Camera moves for the final pass. Spin, pulse, orbit and sway run on real time
   * (so they keep going when Speed is 0); the pointer is followed with easing.
   */
  updateCamera(dt, smoothed) {
    const cam = (this.camera ??= {
      clock: 0, weatherClock: 0, windNow: 0, weatherTimes: WEATHER_SPEEDS.map(() => new THREE.Vector2()), spinAngle: 0, zoom: 1, angle: 0, offsetX: 0, offsetY: 0, ripple: 0.35,
      pointerX: 0, pointerY: 0, followX: 0, followY: 0, tiltX: 0, tiltY: 0, travel: 0,
      rippleStyle: 0, rippleSize: 1, rippleGlow: 0, rippleRings: 1, rippleColor: 0, rippleLight: false,
      rippleDrag: 0, rippleLife: RIPPLE_SECONDS,
    });
    const v = (key) => smoothed[key] ?? CAMERA_DEFAULTS[key];
    cam.clock += dt;
    // The weather clock adds up its own speed, so moving that slider never makes the flakes jump.
    // It wraps every hour: a lobby screen runs for days, and a clock in the hundreds of thousands
    // of seconds leaves too few float bits for smooth motion. The wrap moves the flakes for one frame.
    const weatherStep = dt * Math.pow(smoothed.uWxSpeed ?? 1, 1.585);
    cam.weatherClock = (cam.weatherClock + weatherStep) % 3600;
    // Wind to the right is above 0. Gusts swell and drop, from both sides, in no steady beat.
    const wt = cam.weatherClock;
    cam.windNow = (smoothed.uFxWind ?? 0)
      + (smoothed.uWxGust ?? 0) * (0.6 * Math.sin(wt * 0.37) + 0.5 * Math.sin(wt * 0.83 + 1) + 0.3 * Math.sin(wt * 1.71 + 2));
    WEATHER_SPEEDS.forEach((key, index) => {
      const step = weatherStep * Math.pow(smoothed[key] ?? 1, 1.585);
      const time = cam.weatherTimes[index];
      // Minus, because the shader moves the pattern under the pixel, not the pixel over the pattern.
      time.set((time.x + step) % 3600, (time.y - step * cam.windNow) % 3600);
    });
    this.updateLightning(cam, smoothed);
    cam.spinAngle = this.turnClock.step(
      'camera', dt, v('uViewSpin') + this.playSpin, (this.uniformSmoother.targets.uViewSpin ?? 0) + this.playSpin, this.calm,
    );
    const t = cam.clock;
    const follow = v('uViewFollow');
    const ease = 1 - Math.exp(-dt * 2.5);
    cam.followX += (cam.pointerX * follow - cam.followX) * ease;
    cam.followY += (cam.pointerY * follow - cam.followY) * ease;
    const orbit = v('uViewOrbit');
    cam.zoom = v('uViewZoom') * (1 + v('uViewPulse') * Math.sin(t * 0.55)) * (1 + Math.abs(follow) * 0.6);
    cam.angle = v('uViewRotate') + cam.spinAngle + v('uViewSway') * Math.sin(t * 0.37);
    cam.offsetX = orbit * Math.sin(t * 0.21) + cam.followX;
    cam.offsetY = orbit * Math.sin(t * 0.29 + 1.3) * 0.8 + cam.followY;
    const phone = this.phoneMotion;
    if (phone) {
      cam.angle += phone.roll;
      cam.zoom *= phone.zoom;
      // The Orb and the other 3D visuals turn with the phone instead of sliding (applyTurns).
      const slide = TILTS_IN_3D.has(this.currentShaderId) ? 0 : 1;
      const c = Math.cos(cam.angle);
      const s = Math.sin(cam.angle);
      const x = -(phone.x * slide + phone.kickX) / Math.max(cam.zoom, 0.05);
      const y = -(phone.y * slide + phone.kickY) / Math.max(cam.zoom, 0.05);
      cam.offsetX += (x * c - y * s) / (this.compositeMaterial.uniforms.uAspect.value || 1);
      cam.offsetY += x * s + y * c;
    }
    // Auto mouse, "Glide the camera" part, plus its zoom (see updateAutoMouse).
    const mouse = this.autoMouse;
    if (mouse?.active) {
      cam.zoom *= mouse.zoom;
      // The offset is added after the camera turns and zooms, so turn and scale it the same way.
      const glide = (1 - mouse.dragging) / Math.max(cam.zoom, 0.05);
      const c = Math.cos(cam.angle);
      const s = Math.sin(cam.angle);
      const aspect = this.compositeMaterial.uniforms.uAspect.value || 1;
      cam.offsetX -= ((mouse.x * c - mouse.y * s) * glide) / aspect;
      cam.offsetY -= (mouse.x * s + mouse.y * c) * glide;
    }
    cam.ripple = v('uViewRipple');
    cam.rippleStyle = Math.round(v('uViewRippleStyle'));
    cam.rippleSize = v('uViewRippleSize');
    cam.rippleGlow = v('uViewRippleGlow');
    cam.rippleRings = Math.round(v('uViewRippleRings'));
    cam.rippleColor = Math.round(v('uViewRippleColor'));
    cam.rippleLight = Math.round(v('uViewRippleLight')) === 1;
    cam.rippleDrag = v('uViewRippleDrag');
    cam.rippleLife = RIPPLE_SECONDS * v('uViewRippleLast');
    this.postFx.uViewRippleColor = cam.rippleColor; // read by fixDefaults
    this.updateRipples(dt, v('uViewRippleSpeed'));
    this.updateAutoRipples(dt, Math.round(v('uViewRippleAuto')), v('uViewRippleRain'));
    const sway = smoothed.uFx3dSway ?? 0;
    cam.tiltX = (smoothed.uFx3dTiltX ?? 0) + sway * 0.7 * Math.sin(t * 0.31 + 0.8);
    cam.tiltY = (smoothed.uFx3dTiltY ?? 0) + sway * Math.sin(t * 0.43);
    if (phone) {
      cam.tiltX += phone.leanX;
      cam.tiltY += phone.leanY;
    }
    // Motion over a 3D shape. The folded picture repeats every 2 heights (tunnel, floor)
    // or 2 widths (globe, column, donut and its relatives). The cube, diamond and room turn, so theirs is a full turn.
    const shape = smoothed.uFx3dShape ?? 0;
    const period = shape > 4.5 && !isRing(shape) ? Math.PI * 2
      : shape > 2.5 && shape < 4.5 ? 2 : 2 * this.compositeMaterial.uniforms.uAspect.value;
    this.updateShapeFlow(cam, shape, dt, smoothed);
    // Turned by hand. The shader needs the way back: from the screen to the shape. A column only turns sideways.
    const [turnX, turnY] = [smoothed.uFx3dTurnX ?? 0, shape === 2 ? 0 : smoothed.uFx3dTurnY ?? 0];
    cam.shapeTurn ??= { matrix: new THREE.Matrix3(), spare: [new THREE.Matrix4(), new THREE.Matrix4()], far: 0 };
    cam.shapeTurn.matrix.setFromMatrix4(turnMatrix(...cam.shapeTurn.spare, turnX, turnY, -1)).transpose();
    const away = Math.min(1, Math.acos(Math.max(-1, Math.min(1, Math.cos(turnX) * Math.cos(turnY)))) / 1.4);
    cam.shapeTurn.far = away * away * (3 - 2 * away);
    cam.travel = shape > 0.5 ? (cam.travel + dt * (smoothed.uFx3dTravel ?? 0)) % period : 0;
  }

  /** The donut and its relatives change into each other: which two, and how far it is. A newly chosen shape starts there. */
  updateShapeFlow(cam, shape, dt, smoothed) {
    cam.flow ??= { from: 0, at: 0, rested: 0, going: 0, now: new THREE.Vector3() };
    const flow = cam.flow;
    if (!(smoothed.uFx3dFlow > 0.5) || flow.from !== shape) {
      flow.from = shape;
      flow.at = Math.max(0, FLOW_ORDER.indexOf(shape));
      flow.rested = 0;
      flow.going = 0;
    } else if (flow.rested < smoothed.uFx3dStay && flow.going === 0) {
      flow.rested += dt;
    } else {
      flow.going += dt / FLOW_SECONDS; // once it is on its way, the slider for how long it stays leaves it alone
    }
    if (flow.going >= 1) {
      flow.at = (flow.at + 1) % FLOW_ORDER.length;
      flow.rested = 0;
      flow.going = 0;
    }
    const x = flow.going;
    flow.now.set(FLOW_ORDER[flow.at], FLOW_ORDER[(flow.at + 1) % FLOW_ORDER.length], x * x * (3 - 2 * x));
  }

  /**
   * Weather that flies towards you or away: where each layer is on its way. A layer keeps its seed for the
   * whole way, and it appears out of the sky and is gone before it is right in your eyes.
   */
  updateFlight(cam, uniforms) {
    const way = this.postFx.uWxFly ?? 0;
    if (way < 0.5) return;
    const part = (x) => x - Math.floor(x);
    const smooth = (from, to, x) => {
      const t = Math.max(0, Math.min(1, (x - from) / (to - from)));
      return t * t * (3 - 2 * t);
    };
    let at = 0;
    for (const { clock, count, pace, far, grow } of FLY) {
      const time = cam.weatherTimes[clock].x * pace;
      const start = Math.floor(time);
      for (let i = 0; i < count; i += 1) {
        const near = (way > 1.5 ? i + 1 - (time - start) : i + time - start) / count;
        const number = way > 1.5 ? start + i : start - i;
        const seed = (((number % 89) + 89) % 89) * 1.7 + 3;
        const scale = far * grow ** near;
        uniforms.uFlyLayers.value[at].set(near, scale, smooth(0, 0.25, near) * smooth(1, 0.72, near), seed);
        uniforms.uFlyShift.value[at].set(20 + 40 * part(seed * 0.7548777), 20 + 40 * part(seed * 0.5698403));
        // Rain needs the middle it points at in cells, the others only their place.
        if (clock !== 1) uniforms.uFlyShift.value[at].divideScalar(scale);
        at += 1;
      }
    }
  }

  /**
   * Is a flash due? The shader draws it at the start of each 1.4 seconds in which one is. Worked out
   * here and not in the shader, so that thunder can follow it (src/sound/ownSound.js).
   */
  updateLightning(cam, smoothed) {
    const amount = smoothed.uFxLightning ?? 0;
    const slot = Math.floor((cam.clock % 3600) * 0.7);
    const dice = Math.sin(slot * 12.9898 + 547.6) * 43758.5453;
    cam.strikeNow = amount > 0.001
      && dice - Math.floor(dice) >= (1 - amount * 0.55) ** (2 ** (smoothed.uWxCount ?? 0));
    const seen = (smoothed.uBoltFlash ?? 1) + (smoothed.uBoltFork ?? 0) > 0.05 && (smoothed.uWxStrength ?? 1) > 0.05;
    if (cam.strikeNow && seen) this.lastStrike = slot + 1; // never 0
  }

  /** Move the invisible hand on (src/autoMouse.js). Taps go to the same ripples as real clicks. */
  updateAutoMouse(dt, smoothed) {
    const mouse = (this.autoMouse ??= new AutoMouse());
    const aspect = this.compositeMaterial.uniforms.uAspect.value || 1;
    mouse.update(
      dt,
      (key) => smoothed[key] ?? shaderDefault(MOUSE_UNIFORMS[key]),
      (x, y) => this.addRipple(0.5 + x / aspect, 0.5 + y),
    );
  }

  /** Move on everything that keeps turning by itself (src/turning.js). */
  updateTurns(dt, smoothed) {
    const clock = (this.turnClock ??= new TurnClock());
    for (const [turn, spin] of Object.entries(SPIN_OF_TURN)) {
      clock.step(turn, dt, smoothed[spin] ?? 0, this.uniformSmoother.targets[spin] ?? 0, this.calm);
    }
  }

  /** The Turn sliders plus how far the visual has turned by itself. */
  applyTurns(material, shaderId, values) {
    for (const turn of Object.keys(SPIN_OF_TURN)) {
      const uniform = material.uniforms[turn];
      if (uniform) uniform.value = (values[turn] ?? 0) + (this.turnClock?.angles[turn] ?? 0) + (this.phoneMotion?.turns[turn] ?? 0);
    }
    if (!PLACES.has(shaderId)) return;
    // Inside a place, Pan is the way you look: looking round by itself and a tilted phone come on top.
    const { uPanX, uPanY } = material.uniforms;
    const tilt = this.phoneMotion?.turns;
    uPanX.value += (this.turnClock?.angles.uLook ?? 0) + (tilt?.lookX ?? 0);
    if (tilt?.lookY) uPanY.value = Math.max(-LOOK_UP_MOST, Math.min(LOOK_UP_MOST, uPanY.value + tilt.lookY));
  }

  /** Drag one visual's picture to where the hand is, on top of its own pan sliders. */
  applyAutoDrag(material, shaderId, values) {
    const mouse = this.autoMouse;
    const { uPanX, uPanY } = material.uniforms;
    if (!mouse?.active || !uPanX || !uPanY) return;
    const [kx, ky] = panPerScreen(shaderId, values, material.uniforms.uAspect?.value || 1);
    uPanX.value = (values.uPanX ?? 0) + mouse.x * mouse.dragging * kx;
    uPanY.value = (values.uPanY ?? 0) + mouse.y * mouse.dragging * ky;
  }

  /** Pointer position in -0.5…0.5 (y up), for Follow pointer. */
  setPointer(x, y) {
    const cam = this.camera;
    if (!cam) return;
    cam.pointerX = x;
    cam.pointerY = y;
  }

  /**
   * Auto ripples: 1 = one on each music beat, 2 = rain (a few every second at random spots,
   * `rain` times as many), 3 = on each beat, from the middle.
   * Beats come from the microphone or Music mode; with no music, "on the beat" waits quietly.
   */
  updateAutoRipples(dt, mode, rain) {
    const beat = this.audioBeat ?? 0;
    const wasHigh = this.rippleBeatHigh ?? false;
    this.rippleBeatHigh = beat > 0.6;
    if (mode === 1 && this.rippleBeatHigh && !wasHigh) {
      this.addRipple(0.2 + Math.random() * 0.6, 0.2 + Math.random() * 0.6);
    } else if (mode === 3 && this.rippleBeatHigh && !wasHigh) {
      this.addRipple(0.5, 0.5);
    } else if (mode === 2) {
      this.rippleRainWait = (this.rippleRainWait ?? 0) - dt * rain;
      if (this.rippleRainWait <= 0) {
        this.rippleRainWait = 0.25 + Math.random() * 0.6;
        this.addRipple(Math.random(), Math.random());
      }
    }
  }

  /** Start a ripple at a screen point (0–1, y up), or several in a row (Ripples per click). */
  addRipple(x, y, { rings = this.camera?.rippleRings ?? 1, strength = 1 } = {}) {
    const cam = this.camera;
    if (!cam || cam.ripple <= 0.001) return;
    const list = (this.ripples ??= []);
    // The followers wait with an age below 0, and each is a bit weaker than the one before.
    for (let i = 0; i < rings; i += 1) {
      list.push({ x, y, age: -i * RIPPLE_GAP, strength: strength * 0.85 ** i, leaving: 1 });
    }
    if (list.length > 80) list.splice(0, list.length - 80);
  }

  /** A click or tap at a screen point (0–1, y up): a ripple, and whatever the visual does with it (src/taps.js). */
  tap(x, y) {
    this.addRipple(x, y);
    this.onTap?.(x, y, this.tapVisuals(x, y));
  }

  /** Give the click to the visuals that do something with it. Returns which one did and how big, or null. */
  tapVisuals(x, y) {
    // The slider itself, not the glide on the way to it: 0 is off at once.
    const size = this.uniformSmoother.targets.uViewTap ?? CAMERA_DEFAULTS.uViewTap;
    if (size < 0.01 || !this.hasPicture || this.blackout) return null;
    const { life } = this;
    const plants = life.running && Object.entries(SHADERS).some(([id, shader]) => usesPlants(shader) && this.shaderOnScreen(id));
    let sims = Object.entries(this.sims).filter(([id, sim]) => sim.tap && this.shaderOnScreen(id));
    let drawn = Object.keys(SHADERS).filter((id) => usesTaps(SHADERS[id]) && this.shaderOnScreen(id));
    if (!sims.length && !drawn.length && !plants) {
      life.feed(x, y, null);
      return null;
    }
    const aspect = this.compositeMaterial.uniforms.uAspect.value || 1;
    let spot = this.spotFinder.find(x, y);
    if (this.deep.on) {
      // The click goes to the picture that is there, on its own spot of that picture.
      spot = this.deep.find(spot.x, spot.y, aspect);
      const there = this.visualsOn(spot.page);
      sims = sims.filter(([id]) => there.has(id));
      drawn = drawn.filter((id) => there.has(id));
      if (!sims.length && !drawn.length && !plants) {
        life.feed(x, y, null);
        return null;
      }
    }
    const at = { x: (spot.x - 0.5) * aspect, y: spot.y - 0.5 };
    if (!this.taps.add(at.x, at.y, this.calm)) return null;
    life.feed(x, y, plants ? at : null);
    if (!sims.length && !drawn.length) return null; // only a plant was fed
    for (const [id, sim] of sims) sim.tap(spot.x, spot.y, size, this.calm, this.materials[id].uniforms);
    const answered = [...sims.map(([id]) => id), ...drawn];
    return { visual: answered.includes(this.currentShaderId) ? this.currentShaderId : answered[0], size };
  }

  /**
   * Ripples while dragging: call for every pointer move of a drag. A ripple starts each time the
   * pointer has gone far enough; Ripples while dragging sets how far that is.
   */
  dragRipple(x, y) {
    const cam = this.camera;
    const amount = cam?.rippleDrag ?? 0;
    // The slider itself, not the glide on the way to it: 0 is off at once.
    if (amount <= 0.001 || (this.uniformSmoother.targets.uViewRippleDrag ?? amount) <= 0.001) return;
    const last = this.rippleDragLast;
    const aspect = this.compositeMaterial.uniforms.uAspect.value || 1;
    if (last) {
      if (cam.clock - last.clock < 0.22 - 0.14 * amount) return;
      if (Math.hypot((x - last.x) * aspect, y - last.y) < 0.26 - 0.21 * amount) return;
    }
    this.rippleDragLast = { x, y, clock: cam.clock };
    this.addRipple(x, y, { rings: 1, strength: 0.7 });
  }

  /** The next drag starts its trail right away. */
  endDragRipples() {
    this.rippleDragLast = null;
  }

  /** Age the ripples and drop the finished ones. When it gets crowded the oldest fade out early. */
  updateRipples(dt, speed) {
    const list = this.ripples;
    if (!list?.length) return;
    let crowd = -RIPPLE_CROWD;
    for (const ripple of list) {
      ripple.age += dt * speed;
      if (ripple.age >= 0 && ripple.leaving === 1) crowd += 1;
    }
    for (const ripple of list) {
      if (ripple.age < 0) continue;
      if (ripple.leaving < 1 || crowd > 0) {
        if (ripple.leaving === 1) crowd -= 1;
        ripple.leaving -= dt / 0.3;
      }
    }
    const life = this.camera.rippleLife;
    this.ripples = list.filter((ripple) => ripple.age < life && ripple.leaving > 0);
  }

  /** Hand the running ripples to the final pass, the newest ones if there are too many. */
  uploadRipples(uniforms) {
    const slots = uniforms.uRipples.value;
    let count = 0;
    if (this.camera.ripple > 0.001) {
      const running = (this.ripples ?? []).filter((ripple) => ripple.age >= 0).slice(-slots.length);
      for (const { x, y, age, strength, leaving } of running) {
        slots[count].set(x, y, age, strength * leaving);
        count += 1;
      }
    }
    uniforms.uRippleCount.value = count;
  }

  present(texture) {
    if (this.postFx?.uFxEcho > 0.002) texture = this.echo.render(texture, this.postFx, this.lastDt ?? 0);
    else this.echo.release();
    this.compositeMaterial.uniforms.uMap.value = texture;
    this.compositeMaterial.uniforms.uInvert.value = this.invertColors ? 1 : 0;
    this.compositeMaterial.uniforms.uBlackout.value = this.blackout ? 1 : 0;
    this.compositeMaterial.uniforms.uStrobe.value = this.strobe ? 1 : 0;
    this.compositeMaterial.uniforms.uTime.value = this.animPhase;
    this.fixDefaults(this.compositeMaterial, this.postFx || {});
    this.applyPostUniforms(this.compositeMaterial);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.compositeScene, this.quadCamera);
    this.hasPicture = true;
    this.stillIsNew = false;
    if (this.blackout) this.pictureDissolve.stop();
    this.pictureDissolve.draw(this.lastDt);
  }

  /** Whether a layer comes, goes or becomes another visual at once (not by a fader or the music). */
  layersJump(layers) {
    const share = (layer) => (layer?.enabled ? layer.mix : 0);
    const before = this.overlayLayers ?? [];
    for (let i = 0; i < Math.max(layers.length, before.length); i += 1) {
      if (layers[i]?.audio) continue;
      const [now, was] = [share(layers[i]), share(before[i])];
      const other = layers[i]?.shaderId !== before[i]?.shaderId || (layers[i]?.mode ?? 0) !== (before[i]?.mode ?? 0);
      if (other ? now + was > 0 : Math.abs(now - was) > 0.2) return true;
    }
    return false;
  }

  setOverlay({ enabled, shaderId, mix, mode } = {}) {
    if (enabled !== undefined) this.overlay.enabled = Boolean(enabled);
    if (shaderId) this.overlay.shaderId = shaderId;
    if (mix !== undefined) this.overlay.mix = Math.max(0, Math.min(1, mix));
    if (mode !== undefined) this.overlay.mode = mode;
    this.overlayLayers = this.overlay.enabled
      ? [{ enabled: true, shaderId: this.overlay.shaderId, mix: this.overlay.mix, mode: this.overlay.mode }]
      : [];
  }

  setOverlayLayers(layers = []) {
    const before = this.overlayLayers ?? [];
    const next = layers.slice(0, 4).map((layer, index) => {
      const same = before[index]?.shaderId === layer.shaderId ? before[index] : before.find((each) => each.shaderId === layer.shaderId);
      const values = layer.values ?? {};
      const enabled = Boolean(layer.enabled);
      return {
        enabled,
        shaderId: layer.shaderId,
        mix: Math.max(0, Math.min(1, layer.mix ?? 0.5)),
        mode: layer.mode ?? 0,
        // Follows the music: no easing, or the beat would be gone.
        audio: Boolean(layer.audio),
        // Where the fader and the layer's own settings are on their way to the values above.
        shown: same?.shown ?? 0,
        target: this.layerTarget(layer.shaderId, values),
        ui: values,
        own: same?.own ?? null,
      };
    });
    // A layer that comes, goes or becomes another visual blends over instead of popping.
    if (this.layersJump(layers)) {
      this.dissolve(this.fadeSeconds());
      for (const layer of next) layer.shown ||= layer.enabled ? layer.mix : 0;
    }
    this.overlayLayers = next;
    const first = this.overlayLayers.find((layer) => layer.enabled);
    this.overlay.enabled = Boolean(first);
    if (first) {
      this.overlay.shaderId = first.shaderId;
      this.overlay.mix = first.mix;
      this.overlay.mode = first.mode;
    }
  }

  /** The main visual's own opacity, 0-1. */
  setMainMix(mix) {
    this.mainMix = Math.max(0, Math.min(1, mix));
  }

  /** A layer's own settings (menu values) as the numbers its shader wants. */
  layerTarget(shaderId, values) {
    const keys = Object.keys(values);
    if (!keys.length) return {};
    const all = toShaderValues(this.calm ? calmValues(values, shaderId) : values, shaderId);
    return Object.fromEntries(keys.filter((key) => key in all).map((key) => [key, all[key]]));
  }

  /** Move every fader and layer setting a bit closer to where it should be. */
  easeLayers(dt) {
    const step = 1 - Math.exp(-dt / LAYER_EASE);
    const ease = (from, to) => (Math.abs(to - from) < 0.002 ? to : from + (to - from) * step);
    this.mainShown = ease(this.mainShown, this.mainMix);
    for (const layer of this.overlayLayers) {
      const goal = layer.enabled ? layer.mix : 0;
      layer.shown = layer.audio && layer.enabled ? goal : ease(layer.shown, goal);
      if (!layer.own) {
        layer.own = { ...layer.target };
        continue;
      }
      const specs = SHADERS[layer.shaderId]?.uniforms ?? {};
      for (const [key, to] of Object.entries(layer.target)) {
        const from = layer.own[key];
        const spec = specs[key];
        // Choices and counts have nothing in between.
        const jumps = from === undefined || !spec || isChoice(spec) || spec.kind === 'count' || spec.kind === 'particles';
        layer.own[key] = jumps || Math.abs(to - from) < 1e-4 ? to : from + (to - from) * step;
      }
    }
  }

  /**
   * How much a layer grows because someone zoomed in or out since this look came on. Every
   * visual has its own zoom range, so a layer takes the change and not the number.
   */
  zoomFor(shaderId) {
    const mainSpec = getSpecMap(this.currentShaderId).uZoom;
    const spec = getSpecMap(shaderId).uZoom;
    const now = this.lastSmoothed?.uZoom;
    // Spocks counts its zoom from below zero: there is no "twice as big" in that.
    const plain = (each) => each && (each.kind === 'zoom' || each.shaderMin > 0);
    if (!plain(mainSpec) || !plain(spec) || !(now > 0) || !Number.isFinite(this.zoomStart)) return 1;
    const by = now / uiToShader(this.zoomStart, mainSpec);
    // On some visuals a bigger number means farther away.
    const grows = Boolean(mainSpec.invert) === Boolean(spec.invert) ? by : 1 / by;
    return Math.max(0.05, Math.min(20, grows));
  }

  /** Point visuals keep their number of dots in the geometry, which the main visual may share. */
  setDotCount(shaderId, values) {
    if (shaderId === 'flow' && values.uParticleCount !== undefined) {
      setFlowParticleDrawRange(this.geometries.flow, values.uParticleCount, flowMaxParticles(this.liteMode));
    } else if ((shaderId === 'spiro' || shaderId === 'starspin') && values.uOrbitCount !== undefined) {
      this.geometries.spiro.setDrawRange(0, Math.min(SPIRO_MAX_ORBITS, Math.max(1, Math.floor(values.uOrbitCount))));
    }
  }

  showOnly(shaderId) {
    for (const [id, mesh] of Object.entries(this.meshes)) {
      mesh.visible = id === shaderId;
    }
  }

  /** Is this shader on screen this frame, as the main mode or a mixer layer? */
  shaderOnScreen(shaderId) {
    if (shaderId === this.currentShaderId) return true;
    return (this.overlayLayers || []).some((layer) => (layer.enabled || layer.shown > 0) && layer.shaderId === shaderId);
  }

  /**
   * Feed audio bands to spectrum shaders, and to visuals with a hear() function (City). Called once a
   * frame from main.js with Music Mode (or null). Skipped when no such shader is showing.
   */
  updateSpectrum(dt, music) {
    const listening = Object.entries(SHADERS).filter(([id, shader]) => (shader.audio || shader.hear) && this.shaderOnScreen(id));
    if (!listening.length) return;
    this.spectrum.update(dt, music, this.audioBeat ?? 0);
    for (const [id, shader] of listening) shader.hear?.(this.materials[id].uniforms, dt, this.spectrum);
  }

  /** Move the life cycle on by one frame, and put what it does on top of this frame's values. */
  withLife(dt, values) {
    const { life, lifeShow } = this;
    const was = life.running;
    const wanted = values.uLifeAmount ?? 0;
    const set = (key) => values[key] ?? shaderDefault(LIFE_UNIFORMS[key]);
    const born = life.update(dt, {
      strength: lifeShow ? Math.max(1, wanted) : wanted,
      minutes: lifeShow && (lifeShow.whole || wanted < 0.001) ? lifeShow.minutes : set('uLifeLength'),
      differ: set('uLifeDiffer'),
      appetite: set('uLifeFeed'),
      visual: this.currentShaderId,
      calm: this.calm,
    });
    life.uploadPlants();
    const seeded = this.seed;
    this.showSeed(values[SEED_KEY] ?? 0);
    if (!life.running) {
      if (was || (seeded && !this.seed)) {
        for (const { uniforms } of Object.values(this.materials)) {
          for (const key in LIFE_OFF) if (uniforms[key]) uniforms[key].value = LIFE_OFF[key];
        }
        this.setDotCount(this.currentShaderId, values);
      }
      if (!this.seed) return values;
    }
    if (born) this.rebirth();
    return this.grown(this.currentShaderId, values, this.values, getSpecMap(this.currentShaderId));
  }

  specsOf(shaderId) {
    return getSpecMap(shaderId);
  }

  /** The Seed slider (src/seed.js) moved: another version of the same look, under a still of the old one. */
  showSeed(seed) {
    if (seed === this.seed) return;
    this.seed = seed;
    this.dissolve(SEED_BLEND);
    if (this.usesTrails(this.currentShaderId)) this.clearTrailBuffers();
    for (const sim of Object.values(this.sims)) sim.plant?.(seed);
    this.spectrum.plant(seed);
  }

  /** `values` with what the life cycle and the seed make of them. ui: the same settings as slider values. */
  grown(shaderId, values, ui, specs) {
    const out = { ...values, ...this.life.numbers() };
    // The middle of the picture lies in the hole of the donut and its relatives: something small there would be a black screen.
    if (isRing(ui.uFx3dShape) && out.uLifeOn) out.uLifeGrow = 0.5 + 0.5 * out.uLifeGrow;
    out.uLifeKind += this.seed;
    const all = seedSteps(shaderId, this.seed, specs, ui);
    for (const [key, steps] of Object.entries(this.life.steps(shaderId, specs, ui) ?? {})) all[key] = (all[key] ?? 0) + steps;
    const calm = (key, value) => (this.calm ? calmValues({ [key]: value }, shaderId)[key] : value);
    for (const [key, steps] of Object.entries(all)) {
      const spec = specs[key];
      if (GO_ROUND.has(key)) {
        const size = spec.shaderMax - spec.shaderMin;
        out[key] = spec.shaderMin + ((((values[key] ?? shaderDefault(spec)) - spec.shaderMin + (steps / 100) * size) % size) + size) % size;
        continue;
      }
      const from = calm(key, Number(ui[key] ?? spec.value));
      const to = calm(key, Math.max(spec.min, Math.min(spec.max, from + steps)));
      if (isChoice(spec)) {
        out[key] = uiToShader(Math.round(to), spec);
        continue;
      }
      if (spec.kind === 'count') {
        // Not rounded: the shaders let the last one of a number come and go gently.
        out[key] = Math.max(spec.min, Math.min(spec.max, (values[key] ?? from) + to - from));
        continue;
      }
      const ends = [uiToShader(spec.min, spec), uiToShader(spec.max, spec)];
      const next = (values[key] ?? uiToShader(from, spec)) + uiToShader(to, spec) - uiToShader(from, spec);
      out[key] = Math.max(Math.min(...ends), Math.min(Math.max(...ends), next));
    }
    return out;
  }

  /** One life is over and the next begins, under a still of the old picture that fades out. */
  rebirth() {
    this.dissolve(REBIRTH_BLEND);
    if (this.usesTrails(this.currentShaderId)) this.clearTrailBuffers();
    for (const [id, sim] of Object.entries(this.sims)) if (this.shaderOnScreen(id)) sim.rebirth?.();
  }

  /** Run per-frame work a shader needs before it draws (simulation steps). */
  prepareShader(shaderId) {
    const shader = SHADERS[shaderId];
    this.runFrame(shaderId);
    const material = this.materials[shaderId];
    material?.userData.ahead?.render();
    if (!shader?.simulation || !material) return;
    if (shaderId === 'tunnel') material.uniforms.uTunnelRun.value = (this.animPhase * WORMHOLE_SPEED) % WORMHOLE_LAP;
    // Tunnel only needs its pattern while Living walls is on.
    if (shaderId === 'tunnel' && !(material.uniforms.uTunnelLiving?.value > 0.001)) return;
    let sim = this.sims[shaderId];
    if (!sim) {
      const SimClass = SIM_CLASSES[shader.simulation] ?? ReactionDiffusionSim;
      sim = new SimClass(this.renderer);
      if (this.seed) sim.plant?.(this.seed);
      this.sims[shaderId] = sim;
    }
    const u = material.uniforms;
    sim.step(this.lastDt, {
      uniforms: u,
      pattern: u.uPattern?.value ?? u.uTunnelPattern?.value,
      morph: u.uMorph?.value ?? 0.3,
      seeds: u.uSeeds?.value ?? 0.5,
      population: u.uPopulation?.value,
      rule: u.uRule?.value,
      style: u.uStyle?.value,
      dropShape: u.uCyclicDrop?.value,
      smoother: u.uCyclicSmoother?.value,
      cells: u.uCellSize?.value,
      trail: u.uTrail?.value,
      speed: u.uSpeed?.value,
      beat: this.audioBeat ?? 0,
      life: this.life.growth(),
      lite: this.liteMode,
      calm: this.calm,
      pointer: this.camera,
      // Wrapped once around the tunnel, so there it is square whatever the screen.
      aspect: shaderId === 'tunnel' ? 1 : u.uAspect.value,
    }, this.frameId);
    if (sim.apply) {
      sim.apply(u);
      return;
    }
    u.uState.value = sim.texture;
    // Cell sims only: the step before, and how far to animate from it to the newest one.
    u.uStatePrev.value = sim.previousTexture ?? sim.texture;
    u.uStatePhase.value = sim.phase ?? 1;
    if (u.uState2Ago) {
      for (const steps of [2, 3, 4]) u[`uState${steps}Ago`].value = sim.textureAgo(steps);
    }
    u.uStateTexel.value.copy(sim.texel);
  }

  /** Drop sims for shaders that are no longer on screen, so their buffers are freed. */
  releaseIdleSims() {
    for (const [id, { userData }] of Object.entries(this.materials)) {
      if (userData.ahead && !this.shaderOnScreen(id)) userData.ahead.release();
    }
    for (const [id, sim] of Object.entries(this.sims)) {
      if (this.shaderOnScreen(id)) continue;
      sim.dispose();
      delete this.sims[id];
    }
  }

  renderShaderTo(shaderId, target, background = this.backgroundColor) {
    const material = this.materials[shaderId];
    if (!material || !target) return;
    if (material.uniforms.uTime) material.uniforms.uTime.value = this.animPhase;
    this.prepareShader(shaderId);
    this.showOnly(shaderId);
    this.renderer.autoClear = true;
    this.renderer.setRenderTarget(target);
    // Nothing is also not solid: Fireworks draws only its sparks, and its empty sky must not hide what is below.
    this.renderer.setClearColor(background, background === NOTHING ? 0 : 1);
    this.renderer.clear();
    this.renderer.setClearColor(this.backgroundColor, 1);
    this.renderer.autoClear = false; // cleared just now, in the color this picture needs
    if (isPointShader(shaderId)) this.renderer.render(this.pointScene, this.pointCamera);
    else this.renderer.render(this.quadScene, this.quadCamera);
    this.renderer.autoClear = true;
    this.showOnly(this.currentShaderId);
  }

  /** The layers that show, from the lowest up. */
  layersNow() {
    return (this.overlayLayers || []).filter(
      (layer) => layer.shown > 0 && layer.shaderId && layer.shaderId !== this.currentShaderId && this.materials[layer.shaderId],
    );
  }

  /** Endless zoom: which visuals take turns, and one frame on. */
  updateDeep(dt, smoothed) {
    const set = (key) => smoothed[key] ?? shaderDefault(DEEP_UNIFORMS[key]);
    const layers = set('uDeepWay') > 0 ? this.layersNow() : [];
    const together = Math.round(set('uDeepWhat')) === TOGETHER;
    this.deepPages = new Map();
    // Scenery is see-through and needs a picture behind it, so it stays on the main visual's page.
    this.onMainPage = layers.filter((layer) => together || SCENERY.has(layer.shaderId));
    for (const layer of layers) {
      if (!this.onMainPage.includes(layer)) this.deepPages.set(`${this.overlayLayers.indexOf(layer)} ${layer.shaderId}`, layer);
    }
    // A main visual that is faded out gets no turn, unless it is all there is.
    const main = this.mainShown > 0 || this.onMainPage.length || !this.deepPages.size;
    const pages = [...(main ? [ZOOM_MAIN] : []), ...this.deepPages.keys()];
    const jumped = this.deep.update(dt, pages, {
      way: set('uDeepWay'), speed: set('uDeepSpeed'), step: set('uDeepStep'), shape: set('uDeepShape'),
      soft: set('uDeepSoft'), twist: set('uDeepTwist'), shade: set('uDeepShade'),
    });
    if (jumped) this.dissolve(Math.max(0.5, this.fadeSeconds()));
  }

  /** The visuals on one page of the endless zoom. */
  visualsOn(page) {
    if (page !== ZOOM_MAIN) return new Set([this.deepPages.get(page)?.shaderId]);
    return new Set([this.currentShaderId, ...this.onMainPage.map((layer) => layer.shaderId)]);
  }

  /** False while the endless zoom shows only other visuals: then the main one need not be drawn. */
  get mainNeeded() {
    return !this.deep.on || this.deep.needed.includes(ZOOM_MAIN);
  }

  /** The endless zoom: draw the one or two pages that show, and lay them into each other. */
  presentDeep(baseTexture) {
    this.makeMixTargets();
    const pictures = {};
    const used = [];
    const spare = () => [this.overlayTarget, this.mixScratch, this.mixHold].find((target) => !used.includes(target.texture));
    const needed = this.deep.needed;
    // The main page first: its layers need all three targets while they are drawn.
    if (needed.includes(ZOOM_MAIN)) {
      const texture = this.mixLayers(baseTexture, this.onMainPage);
      used.push(texture);
      pictures[ZOOM_MAIN] = { texture, light: 1 };
    }
    for (const page of needed) {
      if (page === ZOOM_MAIN) continue;
      const layer = this.deepPages.get(page);
      const target = spare();
      this.drawLayer(layer, target, this.backgroundColor, this.black);
      used.push(target.texture);
      pictures[page] = { texture: target.texture, light: layer.shown };
    }
    this.setDotCount(this.currentShaderId, this.lastSmoothed);
    this.present(this.deep.render(pictures, spare()));
  }

  presentMix(baseTexture) {
    if (this.deep.on) {
      this.presentDeep(baseTexture);
      return;
    }
    const layers = this.layersNow();
    if (!layers.length && this.mainShown >= 1) {
      this.dropMixTargets();
      this.present(baseTexture);
      return;
    }
    this.makeMixTargets();
    const mixed = this.mixLayers(baseTexture, layers);
    this.setDotCount(this.currentShaderId, this.lastSmoothed);
    this.present(mixed);
  }

  /** Draw a layer with its own settings into a target. below: the picture under it, for reflections. */
  drawLayer(layer, target, background, below) {
    const layerMaterial = this.materials[layer.shaderId];
    // Position, colors, speed and zooming in or out come from the main visual, the rest are the layer's own settings.
    let values = { ...this.lastSmoothed, ...layer.own };
    if (layer.own.uZoom !== undefined) values.uZoom = layer.own.uZoom * this.zoomFor(layer.shaderId);
    if (this.life.running || this.seed) values = this.grown(layer.shaderId, values, layer.ui ?? {}, SHADERS[layer.shaderId].uniforms ?? {});
    // The final pass puts the material on the whole picture then, layers too: not twice.
    if (!SHADERS[this.currentShaderId].surface) values.uSurfTexture = 0;
    this.fixDefaults(layerMaterial, values);
    this.applySmoothedUniforms(layerMaterial, values);
    this.applyAutoDrag(layerMaterial, layer.shaderId, values);
    this.applyTurns(layerMaterial, layer.shaderId, values);
    this.setDotCount(layer.shaderId, values);
    const { uBelow } = layerMaterial.uniforms;
    if (uBelow) uBelow.value = below;
    this.renderShaderTo(layer.shaderId, target, background);
    if (uBelow) uBelow.value = this.black;
  }

  /** The main visual with these layers on it. Returns the finished picture's texture. */
  mixLayers(baseTexture, layers) {
    // Each layer is drawn into overlayTarget and blended onto the picture so far,
    // ping-ponging between two holds. The finished mix then goes through present()
    // once, so post effects and camera moves apply to the whole picture exactly once.
    const holds = [this.mixScratch, this.mixHold];
    const u = this.mixMaterial.uniforms;
    let source = baseTexture;
    const blend = (layerTexture, { mix = 0, mode = 0, base = 1, ownAlpha = false } = {}) => {
      const dest = holds[0];
      holds.reverse();
      u.uA.value = source;
      u.uB.value = layerTexture;
      u.uMix.value = mix;
      u.uMode.value = mode;
      u.uBase.value = base;
      u.uOwnAlpha.value = ownAlpha ? 1 : 0;
      this.renderer.setRenderTarget(dest);
      this.renderer.render(this.mixScene, this.quadCamera);
      source = dest.texture;
    };
    if (this.mainShown < 1) blend(source, { base: this.mainShown });
    for (const layer of layers) {
      this.drawLayer(layer, this.overlayTarget, layer.mode === SEE_THROUGH ? NOTHING : this.backgroundColor, source);
      blend(this.overlayTarget.texture, {
        mix: layer.shown, mode: layer.mode, ownAlpha: Boolean(SHADERS[layer.shaderId]?.ownAlpha),
      });
    }
    return source;
  }

  renderScene(target = null) {
    const shaderId = this.currentShaderId;
    this.prepareShader(shaderId);
    this.renderer.setRenderTarget(target);
    if (isPointShader(shaderId)) {
      this.renderer.render(this.pointScene, this.pointCamera);
    } else {
      this.renderer.render(this.quadScene, this.quadCamera);
    }
  }

  /** Spiro Flow's liquid look, laid over the finished trails. Hands back the plain picture when it is off. */
  liquify(source, values) {
    const melt = values.uSpiroMelt ?? 0;
    const shine = values.uSpiroShine ?? 0;
    if (this.currentShaderId !== 'spiro' || melt + shine < 0.002) {
      this.liquidTrails?.dispose();
      return source.texture;
    }
    this.liquidTrails ??= new LiquidTrails(this.renderer);
    return this.liquidTrails.render(source, { melt, shine, glints: values.uSurfShine ?? 1, clock: this.animPhase, background: this.backgroundColor });
  }

  /** How far this frame moves on, in seconds. */
  nextStep() {
    const before = this.frameSeconds ?? 0;
    this.frameSeconds = this.clock.getDelta(); // the real time, for the fps line and Auto quality
    // One long frame, such as a visual that is drawn for the first time: go on at the pace from before it,
    // or everything that is moving or fading takes one big step.
    const stalled = this.frameSeconds > 0.15 && before < 0.05 && this.lastDt > 0;
    if (!stalled) this.lastDt = Math.min(this.frameSeconds, 0.05);
    return this.lastDt;
  }

  render() {
    const dt = this.nextStep();
    this.frameId += 1;
    if ((this.frameId & 63) === 0) this.releaseIdleSims();
    const shaderId = this.currentShaderId;
    const material = this.materials[shaderId];
    if (!material) return dt;

    this.updateSmoothChanges(dt);
    this.easeLayers(dt);
    this.updateWeatherBudget(dt, this.uniformSmoother.targets);
    const smoothed = this.withLife(dt, this.uniformSmoother.update(dt));
    this.lastSmoothed = smoothed;
    this.updateDeep(dt, smoothed);
    this.fixDefaults(material, smoothed);
    this.applySmoothedUniforms(material, smoothed);
    this.phoneMotion?.update(dt, this.calm);
    this.updateAutoMouse(dt, smoothed);
    this.applyAutoDrag(material, shaderId, smoothed);
    this.updateTurns(dt, smoothed);
    this.applyTurns(material, shaderId, smoothed);

    if (this.life.running) this.setDotCount(shaderId, smoothed);
    if (shaderId === 'flow' && smoothed.uParticleCount !== undefined) {
      setFlowParticleDrawRange(
        this.geometries.flow,
        smoothed.uParticleCount,
        flowMaxParticles(this.liteMode),
      );
    }
    const nextSpeed = Math.max(smoothed.uSpeed ?? 0, 0);
    const prevSpeed = this.lastAnimSpeed ?? nextSpeed;
    this.animPhase = compensateAnimPhase(this.animPhase, shaderId, prevSpeed, nextSpeed);
    this.animPhase += dt * (prevSpeed + nextSpeed) * 0.5;
    this.lastAnimSpeed = nextSpeed;
    material.uniforms.uTime.value = this.animPhase;
    const paletteNow = smoothed.uPalette ?? 0;
    const invertNow = (smoothed.uInvert ?? 0) > 0.5;
    if (
      this.usesTrails(shaderId) &&
      !this.paletteFade && // the old marks fade out while the colors change
      (this.lastPresentedPalette !== paletteNow || this.lastPresentedInvert !== invertNow)
    ) {
      this.clearTrailBuffers();
    }
    this.lastPresentedPalette = paletteNow;
    this.lastPresentedInvert = invertNow;
    this.invertColors = invertNow;
    this.surfaceMaps.show(smoothed.uSurfTexture, this.liteMode);
    const postFx = (this.postFx ??= {});
    for (const key of POST_KEYS) postFx[key] = smoothed[key] ?? (key === 'uContrast' ? 1 : 0);
    if (SHADERS[shaderId].surface) postFx.uSurfTexture = 0; // on its own shapes already (src/surface.js)
    this.updateCamera(dt, smoothed);
    this.taps.update(dt, smoothed.uViewTap ?? CAMERA_DEFAULTS.uViewTap, this.calm);
    if (this.frameId === 60) this.spotFinder.warmUp();

    const useTrails = this.usesTrails(shaderId);
    if (!useTrails) this.trailOverlap?.dispose();

    if (useTrails && this.trailTargets.length >= 2) {
      const [prev, next] = this.trailTargets;
      this.updateTrailFade(dt);
      const overlapMode = Math.round(smoothed.uTrailBlend ?? 0);

      if (overlapMode > 0) {
        this.trailOverlap ??= new TrailOverlap(this.renderer);
        this.trailOverlap.render({
          mode: overlapMode,
          prev,
          next,
          decay: this.trailMaterial.uniforms.uDecay.value,
          ghost: this.trailMaterial.uniforms.uGhost.value,
          background: this.backgroundColor,
          dt,
          drawMarks: (target) => this.renderScene(target),
        });
        this.presentMix(this.liquify(next, smoothed));
        this.trailTargets.reverse();
        return dt;
      }
      this.trailOverlap?.dispose();

      this.trailMaterial.uniforms.uPrev.value = prev.texture;
      // Moves with the animation, so Speed (and Calm) slow the currents down too.
      this.trailMaterial.uniforms.uCarry.value = shaderId === 'spiro'
        ? (smoothed.uSpiroFlow ?? 0) * CARRY_SPEED * dt * nextSpeed
        : 0;
      this.trailMaterial.uniforms.uCarryClock.value = this.animPhase;
      this.trailMaterial.uniforms.uAspect.value = next.width / next.height;
      this.renderer.setRenderTarget(next);
      this.renderer.setClearColor(this.backgroundColor, 1);
      this.renderer.clear();
      this.renderer.render(this.trailScene, this.quadCamera);

      this.renderer.autoClear = false;
      this.renderScene(next);

      this.renderer.autoClear = true;
      this.presentMix(this.liquify(next, smoothed));

      this.trailTargets.reverse();
    } else if (this.presentTarget) {
      if (this.mainNeeded) this.renderScene(this.presentTarget);
      this.presentMix(this.liquify(this.presentTarget, smoothed));
    } else {
      this.renderer.setRenderTarget(null);
      this.renderer.setClearColor(this.backgroundColor, 1);
      this.renderer.clear();
      this.renderScene(null);
    }

    return dt;
  }

  dispose() {
    this.sizeWatcher.disconnect();
    window.removeEventListener('resize', this.checkSize);
    for (const rt of this.trailTargets) rt.dispose();
    for (const sim of Object.values(this.sims)) sim.dispose();
    for (const geo of Object.values(this.geometries)) geo.dispose();
    for (const mat of Object.values(this.materials)) {
      mat.userData.ahead?.dispose();
      mat.dispose();
    }
    this.trailMaterial.dispose();
    this.trailOverlap?.destroy();
    this.liquidTrails?.destroy();
    this.presentTarget?.dispose();
    this.dropMixTargets();
    this.mixMaterial?.dispose();
    this.black.dispose();
    this.pictureDissolve.dispose();
    this.deep.dispose();
    this.echo.dispose();
    this.compositeMaterial.dispose();
    this.spotFinder.dispose();
    this.renderer.dispose();
  }
}
