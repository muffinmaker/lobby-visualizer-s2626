import * as THREE from 'three';
import { SHADERS, GLOBAL_UNIFORMS } from './shaders/index.js';
import { blendPaletteStops, CAMERA_UNIFORMS, MOUSE_UNIFORMS, POST_UNIFORMS, RETRO_UNIFORMS, WEATHER_EFFECT_UNIFORMS, WEATHER_TUNING_UNIFORMS, WEATHER_UNIFORMS } from './uniformSpecs.js';
import { AutoMouse, panPerScreen } from './autoMouse.js';
import { SPIN_OF_TURN, TurnClock } from './turning.js';
import { toShaderValues, uiToShader } from './uniformMap.js';
import { calmValues } from './calmMode.js';
import { paletteCurve } from './paletteGlsl.js';
import { TrailOverlap } from './trailOverlap.js';
import { LiquidTrails } from './liquidTrails.js';
import { UniformSmoother } from './UniformSmoother.js';
import { dissolveSeconds, isChoice, PictureDissolve, SettingGlides } from './smoothChanges.js';
import { SpectrumBands } from './spectrumBands.js';
import { ReactionDiffusionSim } from './reactionDiffusion.js';
import { CyclicSim, LifeSim } from './cellSims.js';
import { FrostSim, GemSim } from './crystalSims.js';

const SIM_CLASSES = {
  reactionDiffusion: ReactionDiffusionSim,
  life: LifeSim,
  cyclic: CyclicSim,
  frost: FrostSim,
  gem: GemSim,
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
uniform float uTrailPersist;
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
  if (uTrailPersist > 0.5 || uDecay > 0.9995) {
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
// 2. lens: fisheye, 3D tilt, wave warp, 3D shape, repeat, mirror, glitch slices, pixelate
// 3. color: 3D glasses, chromatic, glow, edges, raised surface, depth shading, contrast, hue, halftone, vignette, grain, scanlines, posterize, beat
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
uniform float uFx3dRelief;
uniform float uFx3dGlasses;
uniform vec2 uTilt;
uniform float uTravel;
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
uniform float uWxDepth;
uniform float uWxFocus;
uniform float uWxSnowSize;
uniform float uWxSnowCount;
uniform float uWxSnowShape;
uniform float uWxSnowPile;
uniform float uWxRainSize;
uniform float uWxRainCount;
uniform float uWxRainSplash;
uniform float uWxBolts;
uniform float uWxConfettiSize;
uniform float uWxConfettiCount;
uniform float uWxConfettiShape;
uniform float uWxTwinkleSize;
uniform float uWxTwinkleCount;
uniform float uWxTwinkleShape;
uniform float uWxLightsSize;
uniform float uWxLightsCount;
uniform float uWxLightsShape;
uniform float uWxClock;
uniform float uWxWindNow;
uniform vec2 uWxTime[5];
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

// Wrap the picture onto a shape: 1 globe, 2 column, 3 tunnel, 4 floor and ceiling.
vec2 wrapShape(vec2 p) {
  float cover = 1.0;
  float light = 1.0;
  if (uFx3dShape < 1.5) {
    vec2 g = p / 0.46;
    float r2 = dot(g, g);
    float z = sqrt(max(1.0 - r2, 0.0));
    cover = smoothstep(1.0, 0.975, r2);
    light = 0.12 + 0.88 * z;
    p = vec2(atan(g.x, max(z, 1e-4)) / 3.1415927 + uTravel, asin(clamp(g.y, -1.0, 1.0)) / 3.1415927);
  } else if (uFx3dShape < 2.5) {
    float x = p.x / 0.5;
    float z = sqrt(max(1.0 - x * x, 0.0));
    cover = smoothstep(1.0, 0.98, abs(x));
    light = 0.12 + 0.88 * z;
    p = vec2(asin(clamp(x, -1.0, 1.0)) * 0.5 + uTravel, p.y * (1.25 - 0.25 * z));
  } else if (uFx3dShape < 3.5) {
    float r = max(length(p), 1e-3);
    cover = smoothstep(0.015, 0.07, r);
    light = smoothstep(0.0, 0.42, r);
    p = vec2(atan(p.y, p.x) / 3.1415927 * uAspect, 0.25 / r + uTravel);
  } else {
    float h = max(abs(p.y), 1e-3);
    cover = smoothstep(0.01, 0.05, h);
    light = smoothstep(0.0, 0.35, h);
    p = vec2(p.x * 0.4 / h, 0.25 / h + uTravel);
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
  if (abs(uTilt.x) + abs(uTilt.y) > 0.0005) p = tiltPlane(p);
  // Camera: angle + spin, zoom (+ pulse), offset (orbit, sway, pointer).
  float c = cos(uCamAngle);
  float s = sin(uCamAngle);
  p = mat2(c, s, -s, c) * p;
  p /= max(uCamZoom, 0.05);
  p += uCamOffset * vec2(uAspect, 1.0);
  // Wave warp: gentle sideways and up-down waves.
  if (uFxWarp > 0.001) {
    p += uFxWarp * 0.045 * vec2(sin(p.y * 9.0 + uClock * 1.3), sin(p.x * 7.0 - uClock * 1.1));
  }
  if (uFx3dShape > 0.5) p = wrapShape(p);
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

vec3 sampleFold(sampler2D tex, vec2 uv) {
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

// ---- Weather & Sparkle: drawn on top of the finished picture, on their own clocks. ----
// Each layer cuts the screen into cells with at most one flake, drop, star or light per cell.
// The uWx… settings change nothing at their normal values. uWxTime holds each effect's own clock
// (x) and how far the wind has carried it (y), counted up in updateCamera, so a moving Speed,
// Wind or Gusts slider never makes things jump. 0 snow, 1 rain, 2 confetti, 3 twinkles, 4 lights.

// Where a pixel sits in the weather, in screen heights: turned (Direction), bent (Swirl) and
// scaled (Size, plus the effect's own) around the middle. "turn" is -1 for things that rise, so they go the same way.
vec2 wxSpace(vec2 uv, float turn, float own) {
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
  return p * exp2(-uWxSize - own) + middle;
}

// Depth: a slow look from side to side. The same shift in cells for every layer, so on the screen
// near layers (big cells) move far and distant ones hardly, as when you walk past something.
vec2 wxLook() {
  return uWxDepth * vec2(1.1 * sin(uWxClock * 0.23), 0.3 * sin(uWxClock * 0.17 + 1.0));
}

// The share of cells that hold something (Population, plus the effect's own), in this cell. High Randomness gathers them in groups.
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
float wxDisc(float d, float r, float edge, float soft) {
  return smoothstep(r * (1.0 + 0.4 * max(soft - 1.0, 0.0)), r * max(1.0 - edge * soft * soft, -0.3), d);
}

// Softness of a layer this far in front of or behind the sharp middle.
float wxSoftAt(float away) {
  return min(uWxSoft + away * uWxFocus * 0.9, 2.1);
}

// The round light around a thing. It ends at the nearest cell edge ("off" is how far the thing
// sits from the middle of its cell), so it is never cut off.
float wxHalo(float d, vec2 off) {
  float room = max(0.5 - max(abs(off.x), abs(off.y)), 0.05);
  float near = max(1.0 - d / room, 0.0);
  return uWxGlow * 0.9 * near * near;
}

// Distance from the middle, measured so that the outline of the shape is at the same number all around.
// 0 circle, 1 hexagon, 2 heart, 3 star, 4 petal, 5 leaf.
float wxShape(vec2 f, float kind) {
  float len = length(f);
  if (kind < 0.5) return len;
  if (kind < 1.5) {
    vec2 a = abs(f);
    return max(a.x * 0.866 + a.y * 0.5, a.y) * 1.05;
  }
  if (kind < 2.5) return length(vec2(f.x, f.y - 0.75 * abs(f.x)));
  if (kind < 3.5) {
    float tip = abs(fract(atan(f.x, f.y) * 0.7957747) - 0.5) * 2.0;
    return len / mix(0.46, 1.15, tip * tip);
  }
  if (kind < 4.5) return length(vec2(f.x * (1.8 + 0.7 * f.y / max(len, 1e-4)), f.y));
  float x = abs(f.x);
  return 1.1 * x + sqrt(2.21 * x * x + f.y * f.y);
}

// A six-armed ice crystal of radius r. No two have the same side arms ("h").
float wxCrystal(vec2 f, float r, float h, float soft, float pixel) {
  float a = atan(f.y, f.x);
  a = abs(mod(a + 0.5235988, 1.0471976) - 0.5235988);
  vec2 q = length(f) * vec2(cos(a), sin(a)) / r;
  float d = max(q.y, q.x - 1.0);
  vec2 side = vec2(0.5, 0.866);
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    vec2 b = q - vec2(0.32 + 0.2 * h + fi * 0.27, 0.0);
    float along = clamp(dot(b, side), 0.0, 0.4 - fi * 0.16 + 0.12 * fract(h * 13.0));
    d = min(d, length(b - side * along));
  }
  float width = max(0.045, 0.6 * pixel / r);
  float edge = max(pixel / r, 0.09 * soft * soft);
  return (1.0 - smoothstep(width, width + edge, d)) * mix(1.0, 0.6, clamp(soft - 1.0, 0.0, 1.0));
}

vec3 wxTint(vec3 own, float h, vec3 picture) {
  if (uWxColor < 0.5) return own;
  float r = fract(h * 31.7);
  if (uWxColor < 1.5) return vec3(1.0);
  if (uWxColor < 2.5) return mix(vec3(1.0, 0.62, 0.12), vec3(1.0, 0.88, 0.5), r);
  if (uWxColor < 3.5) return mix(vec3(0.35, 0.7, 1.0), vec3(0.75, 0.95, 1.0), r);
  if (uWxColor < 4.5) return mix(vec3(1.0, 0.25, 0.6), vec3(1.0, 0.65, 0.85), r);
  if (uWxColor < 5.5) return 0.55 + 0.45 * cos(6.2831853 * (r + vec3(0.0, 0.33, 0.67)));
  vec3 c = max(picture, 0.0);
  return mix(c / max(max(c.r, max(c.g, c.b)), 0.12), vec3(1.0), 0.3);
}

// One layer of falling flakes. away: how far from the sharp middle.
vec3 snowLayer(vec3 color, vec3 picture, vec2 at, float scale, float fall, float r, float fill, float alpha, float away, float seed) {
  vec2 p = at * scale + wxLook();
  p.x -= at.y * scale * uWxWindNow * 0.25;
  p += vec2(uWxTime[0].y * 0.55, uWxTime[0].x) * fall;
  vec2 id = floor(p);
  float h = hash12(id + seed);
  if (h > wxFill(uFxSnow * fill, id, uWxSnowCount)) return color;
  float time = uWxTime[0].x;
  vec2 o = (vec2(hash12(id + seed + 3.1), hash12(id + seed + 7.7)) - 0.5) * 0.6;
  o.x += sin(time * (0.6 + h) + h * 40.0) * 0.12;
  o *= wxJitter();
  r *= wxOwnSize(h);
  float soft = wxSoftAt(away);
  vec3 own = vec3(0.97, 0.98, 1.0);
  float cover;
  float d;
  if (uWxSnowShape < 0.5) {
    d = length(fract(p) - 0.5 - o);
    cover = wxDisc(d, r, 0.65, soft);
  } else {
    // Shapes are bigger than dots, turn as they fall, and sit nearer the middle of their cell.
    o *= 0.75;
    r *= 1.35;
    vec2 f = fract(p) - 0.5 - o;
    d = length(f);
    float pick = fract(h * 91.7);
    float a = pick * 6.2831853 + time * (pick - 0.5) * 1.6;
    if (uWxSnowShape > 3.5) a = 0.5 * sin(time * (0.5 + pick) + pick * 40.0); // hearts and stars only rock
    f = mat2(cos(a), -sin(a), sin(a), cos(a)) * f;
    float pixel = scale * exp2(-uWxSize - uWxSnowSize) / uResolution.y;
    if (uWxSnowShape < 1.5) {
      // Too small to see the arms: a dot.
      float clear = smoothstep(4.0, 9.0, r / pixel);
      cover = mix(wxDisc(d, r * 0.75, 0.65, soft), wxCrystal(f, r, pick, soft, pixel), clear);
    } else {
      float edge = max(0.12, pixel / r);
      if (uWxSnowShape < 3.5) {
        float flip = cos(time * (0.8 + pick * 1.4) + pick * 30.0);
        f.x /= 0.3 + 0.7 * abs(flip);
        own = uWxSnowShape < 2.5
          ? mix(vec3(1.0, 0.66, 0.78), vec3(1.0, 0.9, 0.94), pick)
          : mix(vec3(0.78, 0.2, 0.07), vec3(1.0, 0.72, 0.18), pick) * (1.0 - 0.35 * smoothstep(0.07 * r, 0.0, abs(f.x)));
        own *= 0.8 + 0.2 * flip;
      } else {
        own = uWxSnowShape < 4.5 ? mix(vec3(0.95, 0.12, 0.25), vec3(1.0, 0.55, 0.68), pick) : mix(vec3(1.0, 0.72, 0.2), vec3(1.0, 0.95, 0.7), pick);
      }
      float kind = uWxSnowShape < 2.5 ? 4.0 : (uWxSnowShape < 3.5 ? 5.0 : (uWxSnowShape < 4.5 ? 2.0 : 3.0));
      cover = wxDisc(wxShape(f, kind), r, edge, soft);
    }
  }
  vec3 tint = wxTint(own, h, picture);
  color = mix(color, tint, cover * alpha * uWxStrength);
  if (uWxGlow > 0.001) color += tint * wxHalo(d, o) * uWxStrength * min(alpha * 1.1, 1.0);
  return color;
}

// Snow lying along the bottom: two soft hills, the nearer one lighter.
vec3 snowGround(vec3 color, vec3 picture, vec2 uv) {
  float x = uv.x * uAspect;
  for (int i = 0; i < 2; i++) {
    float fi = float(i);
    float hill = sin(x * (2.1 + fi) + fi * 2.4) * 0.5 + sin(x * (4.7 - fi * 1.3) + 1.0 + fi) * 0.25;
    float top = uWxSnowPile * (0.27 - fi * 0.11 + 0.07 * hill) - 0.02 * (1.0 - uWxSnowPile);
    float depth = top - uv.y;
    float cover = smoothstep(-0.002 - 0.006 * uWxSoft, 0.004, depth);
    vec3 snow = mix(vec3(0.95, 0.97, 1.0), vec3(0.55, 0.66, 0.85), clamp(depth * 3.2 + 0.25 - fi * 0.22 - hill * 0.12, 0.0, 1.0));
    color = mix(color, snow * wxTint(vec3(1.0), 0.02, picture), cover * uWxStrength);
  }
  return color;
}

vec3 rainLayer(vec3 color, vec3 picture, vec2 at, vec2 scale, float fall, float alpha, float away, float seed) {
  vec2 p = at * scale + wxLook();
  p.x -= at.y * uWxWindNow * 0.35 * scale.x; // drops fall along the way they lean
  p.y += uWxTime[1].x * fall;
  vec2 id = floor(p);
  float h = hash12(id + seed);
  if (h >= wxFill(uFxRain * 0.55, id, uWxRainCount)) return color;
  vec2 f = fract(p) - 0.5;
  float soft = wxSoftAt(away);
  float shift = (hash12(id + 2.0) - 0.5) * 0.6 * wxJitter();
  float side = abs(f.x - shift);
  float along = smoothstep(0.45 * wxOwnSize(h), 0.0, abs(f.y));
  vec3 tint = wxTint(vec3(0.75, 0.82, 0.95), h, picture);
  color = mix(color, tint, wxDisc(side, 0.16 * (1.0 + 0.5 * max(soft - 1.0, 0.0)), 1.0, soft) * along * alpha * uWxStrength);
  if (uWxGlow > 0.001) color += tint * wxHalo(side, vec2(shift, 0.0)) * along * uWxStrength * min(alpha * 1.8, 1.0);
  return color;
}

// Drops landing on a wet floor that runs away from you: rings that open and fade.
vec3 rainSplashes(vec3 color, vec3 picture, vec2 uv) {
  float below = 0.42 - uv.y;
  if (below <= 0.0) return color;
  float away = 1.0 / (below + 0.08);
  float light = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    vec2 g = vec2((uv.x - 0.5) * uAspect * away, away) * (2.6 + fi * 0.7) * exp2(-0.5 * (uWxSize + uWxRainSize)) + fi * 17.3;
    vec2 id = floor(g);
    float h = hash12(id + 13.0);
    float beat = uWxTime[1].x * (0.7 + 0.5 * h) + h * 50.0;
    float t = fract(beat);
    vec2 drop = id + mod(floor(beat), 61.0) * 3.7;
    if (hash12(drop) > wxFill(uFxRain * 0.75, id, uWxRainCount)) continue;
    vec2 off = (vec2(hash12(drop + 1.0), hash12(drop + 2.0)) - 0.5) * 0.3;
    float d = length(fract(g) - 0.5 - off);
    float r = 0.33 * sqrt(t);
    float w = 0.035 + 0.03 * uWxSoft * t;
    light += (smoothstep(w, 0.0, abs(d - r)) + 0.5 * smoothstep(w, 0.0, abs(d - r * 0.55))) * (1.0 - t) * (1.0 - t);
  }
  return color + wxTint(vec3(0.75, 0.85, 1.0), 0.02, picture) * light * smoothstep(0.0, 0.14, below) * uWxRainSplash * 0.8 * uWxStrength;
}

vec3 confettiLayer(vec3 color, vec3 picture, vec2 at, float scale, float fall, float alpha, float away, float seed) {
  vec2 p = at * scale + wxLook();
  p.x -= at.y * scale * uWxWindNow * 0.2;
  p += vec2(uWxTime[2].y * (0.6 - 0.2 * fall), uWxTime[2].x * fall);
  vec2 id = floor(p);
  float h = hash12(id + 31.0 + seed);
  if (h >= wxFill(uFxConfetti * 0.45, id, uWxConfettiCount)) return color;
  float time = uWxTime[2].x;
  float kind = uWxConfettiShape;
  if (kind > 4.5) kind = floor(fract(h * 77.7) * 5.0);
  vec2 o = (vec2(hash12(id + 4.0), hash12(id + 8.0)) - 0.5) * 0.5 * wxJitter();
  if (kind > 0.5) o *= 0.6;
  vec2 f = fract(p) - 0.5 - o;
  float d = length(f);
  float a = time * (1.5 + h * 6.0) * (kind > 1.5 ? 0.3 : 1.0) + h * 20.0;
  float flip = cos(time * (2.0 + h * 3.0) + h * 9.0);
  f = mat2(cos(a), -sin(a), sin(a), cos(a)) * f / wxOwnSize(h);
  float soft = wxSoftAt(away);
  float m;
  if (kind > 1.5 && kind < 2.5) {
    // Streamers: long, thin, and curling.
    f.x += 0.045 * sin(f.y * 24.0 + time * 4.0 + h * 50.0);
    m = smoothstep(0.02 * soft * soft, 0.0, max(abs(f.x) - 0.022, abs(f.y) - 0.27));
    flip = cos(f.y * 24.0 + time * 4.0 + h * 50.0);
  } else {
    f.y /= 0.25 + 0.75 * abs(flip);
    if (kind < 0.5) m = smoothstep(0.02 * soft * soft * soft, 0.0, max(abs(f.x) - 0.1, abs(f.y) - 0.05));
    else m = wxDisc(wxShape(f, kind < 1.5 ? 0.0 : kind - 1.0), kind < 1.5 ? 0.075 : 0.12, 0.15, soft);
  }
  vec3 paper = wxTint(0.55 + 0.45 * cos(6.2831853 * (h * 7.0 + vec3(0.0, 0.33, 0.67))), h, picture);
  // Depth: paper turned away from the light is darker.
  paper *= 1.0 - uWxDepth * 0.5 * (0.5 - 0.5 * flip);
  color = mix(color, paper, m * alpha * uWxStrength);
  if (uWxGlow > 0.001) color += paper * wxHalo(d, o) * alpha * uWxStrength;
  return color;
}

vec3 twinkleLayer(vec3 color, vec3 picture, vec2 at, float scale, float alpha, float away, float seed) {
  vec2 p = at * scale + wxLook();
  vec2 id = floor(p);
  float h = hash12(id + 51.0 + seed);
  if (h >= wxFill(uFxSparkle * 0.7, id, uWxTwinkleCount)) return color;
  vec2 o = (vec2(hash12(id + 5.0), hash12(id + 6.0)) - 0.5) * 0.6 * wxJitter();
  vec2 f = fract(p) - 0.5 - o;
  float glow = wxHalo(length(f), o);
  f /= wxOwnSize(h);
  float tw = pow(max(0.0, sin(uWxTime[3].x * (1.2 + h * 2.5) + h * 60.0)), 6.0);
  float d = length(f);
  float soft = wxSoftAt(away);
  float w = 0.65 + 0.35 * soft * soft * soft;
  float star = smoothstep(0.07 * w, 0.0, d);
  if (uWxTwinkleShape < 0.5) {
    star += (smoothstep(0.035 * w, 0.0, abs(f.x)) + smoothstep(0.035 * w, 0.0, abs(f.y))) * smoothstep(0.32, 0.0, d);
  } else if (uWxTwinkleShape < 2.5) {
    // Six or eight points: fold the picture so that one ray stands for all.
    float turn = uWxTwinkleShape < 1.5 ? 1.0471976 : 0.7853982;
    float a = abs(mod(atan(f.x, f.y) + turn * 0.5, turn) - turn * 0.5);
    star += 1.2 * smoothstep(0.03 * w, 0.0, d * sin(a)) * smoothstep(0.32, 0.0, d);
  } else if (uWxTwinkleShape < 3.5) {
    star = wxDisc(abs(f.x) * 1.6 + abs(f.y), 0.17, 0.35, soft) * (0.65 + 0.35 * step(f.x, 0.0));
  } else {
    star = wxDisc(d, 0.09, 0.6, soft) * 1.2;
  }
  star += glow;
  return color + wxTint(vec3(1.0, 0.97, 0.88), h, picture) * star * tw * 0.9 * alpha * uWxStrength;
}

vec3 lightLayer(vec3 color, vec3 picture, vec2 at, float scale, float rise, float alpha, float away, float seed) {
  vec2 p = at * scale + wxLook() * vec2(1.0, -1.0);
  p.y -= uWxTime[4].x * rise;
  vec2 id = floor(p);
  float h = hash12(id + 71.0 + seed);
  if (h >= wxFill(uFxBokeh * 0.8, id, uWxLightsCount)) return color;
  vec2 o = (vec2(hash12(id + 1.0), hash12(id + 2.0)) - 0.5) * 0.4 * wxJitter();
  vec2 f = fract(p) - 0.5 - o;
  float r = (0.18 + 0.16 * hash12(id + 9.0) * wxJitter()) * wxOwnSize(h);
  float d = length(f);
  float soft = wxSoftAt(away);
  float m = d;
  if (uWxLightsShape > 0.5 && uWxLightsShape < 3.5) m = wxShape(f * (uWxLightsShape > 1.5 ? 1.12 : 1.0), uWxLightsShape);
  float disc = wxDisc(m, r, 0.2, soft);
  if (uWxLightsShape > 3.5) disc *= 0.15 + 1.5 * smoothstep(r * 0.55, r * 0.9, d);
  disc += wxHalo(d, o) * 2.0;
  disc *= 0.7 + 0.3 * sin(uWxTime[4].x * 0.7 + h * 30.0);
  vec3 tint = wxTint(0.6 + 0.4 * cos(6.2831853 * (h * 3.0 + vec3(0.0, 0.33, 0.67))), h, picture);
  return color + tint * disc * 0.22 * alpha * uWxStrength;
}

// A jagged line that wanders sideways on its way down, the same for as long as "seed" is.
float boltPath(float y, float seed) {
  float x = 0.0;
  float size = 0.16;
  float steps = 3.0;
  for (int i = 0; i < 5; i++) {
    float n = y * steps + float(i) * 7.0;
    x += (mix(hash12(vec2(floor(n), seed)), hash12(vec2(floor(n) + 1.0, seed)), fract(n)) - 0.5) * size;
    size *= 0.5;
    steps *= 2.3;
  }
  return x;
}

vec3 addWeather(vec3 color, vec2 uv) {
  vec3 picture = color;
  // Depth adds layers of its own: small ones far away, drawn first, and big ones close by, drawn last.
  if (uFxSnow > 0.001) {
    vec2 at = wxSpace(uv, 1.0, uWxSnowSize);
    if (uWxDepth > 0.001) {
      color = snowLayer(color, picture, at, 52.0, 0.5, 0.12, 0.8, 0.4 * uWxDepth, 1.0, 83.0);
      color = snowLayer(color, picture, at, 38.0, 0.5, 0.12, 0.8, 0.5 * uWxDepth, 0.8, 61.0);
      color = snowLayer(color, picture, at, 27.0, 0.5, 0.11, 0.8, 0.6 * uWxDepth, 0.5, 47.0);
    }
    for (int i = 0; i < 3; i++) {
      float fi = float(i);
      color = snowLayer(color, picture, at, 7.0 + fi * 6.0, 0.9 - fi * 0.22, 0.16 - fi * 0.035, 0.35 + 0.2 * fi, 0.95 - fi * 0.2, abs(fi - 1.0) * 0.35, fi * 17.0);
    }
    if (uWxDepth > 0.001) {
      color = snowLayer(color, picture, at, 4.0, 1.0, 0.17, 0.3, 0.6 * uWxDepth, 0.8, 101.0);
      color = snowLayer(color, picture, at, 2.2, 1.1, 0.18, 0.22, 0.4 * uWxDepth, 1.2, 127.0);
    }
    if (uWxSnowPile > 0.001) color = snowGround(color, picture, uv);
  }
  if (uFxRain > 0.001) {
    vec2 at = wxSpace(uv, 1.0, uWxRainSize);
    if (uWxRainSplash > 0.001) color = rainSplashes(color, picture, uv);
    if (uWxDepth > 0.001) {
      color = rainLayer(color, picture, at, vec2(240.0, 7.0), 8.5, 0.22 * uWxDepth, 0.9, 41.0);
      color = rainLayer(color, picture, at, vec2(160.0, 5.0), 8.0, 0.32 * uWxDepth, 0.5, 29.0);
    }
    for (int i = 0; i < 2; i++) {
      float fi = float(i);
      color = rainLayer(color, picture, at, vec2(70.0 + fi * 40.0, 2.5 + fi), 5.5 + fi * 2.0, 0.55 - fi * 0.15, 0.3 * (1.0 - fi), fi * 9.0);
    }
    if (uWxDepth > 0.001) color = rainLayer(color, picture, at, vec2(26.0, 1.3), 4.2, 0.3 * uWxDepth, 1.0, 67.0);
    color *= 1.0 - uFxRain * 0.18 * uWxStrength;
  }
  if (uFxConfetti > 0.001) {
    vec2 at = wxSpace(uv, 1.0, uWxConfettiSize);
    if (uWxDepth > 0.001) {
      color = confettiLayer(color, picture, at, 34.0, 0.5, 0.55 * uWxDepth, 0.9, 43.0);
      color = confettiLayer(color, picture, at, 23.0, 0.55, 0.75 * uWxDepth, 0.5, 23.0);
    }
    for (int i = 0; i < 2; i++) {
      float fi = float(i);
      color = confettiLayer(color, picture, at, 9.0 + fi * 6.0, 0.8 - fi * 0.2, 1.0, 0.3 * (1.0 - fi), fi * 5.0);
    }
    if (uWxDepth > 0.001) color = confettiLayer(color, picture, at, 4.5, 0.95, 0.85 * uWxDepth, 1.0, 61.0);
  }
  if (uFxSparkle > 0.001) {
    vec2 at = wxSpace(uv, 1.0, uWxTwinkleSize);
    if (uWxDepth > 0.001) {
      color = twinkleLayer(color, picture, at, 44.0, 0.6 * uWxDepth, 0.9, 19.0);
      color = twinkleLayer(color, picture, at, 28.0, 0.8 * uWxDepth, 0.5, 37.0);
    }
    color = twinkleLayer(color, picture, at, 16.0, 1.0, 0.0, 0.0);
    if (uWxDepth > 0.001) color = twinkleLayer(color, picture, at, 7.0, 0.8 * uWxDepth, 0.6, 59.0);
  }
  if (uFxBokeh > 0.001) {
    vec2 rising = wxSpace(uv, -1.0, uWxLightsSize);
    if (uWxDepth > 0.001) {
      color = lightLayer(color, picture, rising, 13.0, 0.13, 0.9 * uWxDepth, 0.2, 31.0);
      color = lightLayer(color, picture, rising, 8.0, 0.11, 0.9 * uWxDepth, 0.0, 17.0);
    }
    for (int i = 0; i < 2; i++) {
      float fi = float(i);
      color = lightLayer(color, picture, rising, 3.0 + fi * 2.0, 0.05 + fi * 0.04, 1.0, 0.5 * (1.0 - fi), fi * 3.0);
    }
    if (uWxDepth > 0.001) color = lightLayer(color, picture, rising, 1.5, 0.05, 0.7 * uWxDepth, 1.0, 53.0);
  }
  if (uFxLeak > 0.001) {
    vec2 k = vec2(uAspect, 1.0);
    vec2 a = vec2(0.05 + 0.25 * sin(uWxClock * 0.13), 0.85 + 0.15 * cos(uWxClock * 0.11)) * k;
    vec2 b = vec2(0.95 - 0.2 * sin(uWxClock * 0.09 + 1.0), 0.1 + 0.25 * sin(uWxClock * 0.07)) * k;
    // Turned and swirled like the rest, but sized in place, so big leaks stay at the edges.
    vec2 q = (wxSpace(uv, 1.0, 0.0) - k * 0.5) * exp2(uWxSize) + k * 0.5;
    float tight = exp2(-2.0 * uWxSize) * (1.0 - 0.35 * uWxGlow) / (0.4 + 0.6 * uWxSoft * uWxSoft);
    float la = exp(-dot(q - a, q - a) * 3.5 * tight);
    float lb = exp(-dot(q - b, q - b) * 4.5 * tight);
    vec3 leak = wxTint(vec3(1.0, 0.5, 0.18), 0.012, picture) * la + wxTint(vec3(1.0, 0.25, 0.55), 0.023, picture) * lb;
    float amount = (1.0 - pow(1.0 - uFxLeak * 0.85, exp2(uWxCount + 1.5 * uWxGlow))) * uWxStrength;
    color = 1.0 - (1.0 - color) * (1.0 - leak * amount);
  }
  if (uFxLightning > 0.001) {
    // On real time: Speed must not turn it into a strobe light.
    float beat = mod(uClock, 3600.0) * 0.7;
    float slot = floor(beat);
    float fr = fract(beat);
    float strike = step(pow(1.0 - uFxLightning * 0.55, exp2(uWxCount)), hash12(vec2(slot, 7.0)));
    float flash = strike * smoothstep(0.0, 0.01, fr) * smoothstep(0.16, 0.02, fr) * (0.55 + 0.45 * step(0.5, fract(fr * 24.0)));
    color = mix(color, wxTint(vec3(0.85, 0.9, 1.0), 0.02, picture), flash * 0.75 * uWxStrength);
    if (uWxBolts > 0.001 && strike > 0.5) {
      // The bolt itself, with one side branch. It stays a moment longer than the flash.
      float seed = mod(slot, 997.0);
      float start = (0.15 + 0.7 * hash12(vec2(seed, 3.0))) * uAspect;
      float x = uv.x * uAspect - start;
      float end = 0.1 + 0.4 * hash12(vec2(seed, 5.0));
      float d = abs(x - boltPath(uv.y, seed) + boltPath(1.0, seed)) + 4.0 * max(end - uv.y, 0.0);
      float fork = mix(end, 1.0, 0.55);
      float lean = hash12(vec2(seed, 9.0)) > 0.5 ? 0.7 : -0.7;
      float down = fork - uv.y;
      float d2 = abs(x - boltPath(fork, seed) + boltPath(1.0, seed) - lean * down - boltPath(uv.y, seed + 31.0) + boltPath(fork, seed + 31.0))
        + 4.0 * max(down - 0.25, 0.0) + (down < 0.0 ? 9.0 : 0.0);
      float light = smoothstep(0.0045, 0.0015, d) + 0.35 * exp(-d * 45.0) + 0.6 * smoothstep(0.0035, 0.001, d2) + 0.15 * exp(-d2 * 60.0);
      color += wxTint(vec3(0.8, 0.86, 1.0), 0.02, picture) * light * smoothstep(0.0, 0.01, fr) * smoothstep(0.45, 0.05, fr) * uWxBolts * 1.4 * uWxStrength;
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

vec3 applyPost(sampler2D tex, vec2 uv) {
  float shown = (uFxCrt > 0.001 || uFxVhs > 0.001) ? retroBend(uv) : 1.0;
  vec2 q = cameraUv(uv);
  vec2 c = uv - 0.5;
  vec3 color = sampleFold(tex, q);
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
    color = vec3(sampleFold(tex, q - eye).r, sampleFold(tex, q + eye).gb);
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
varying vec2 vUv;

void main() {
  vec3 a = texture2D(uA, vUv).rgb;
  vec3 b = texture2D(uB, vUv).rgb;
  float m = clamp(uMix, 0.0, 1.0);
  vec3 color = mix(a, b, m);
  if (uMode > 0.5 && uMode < 1.5) color = min(a + b * m, vec3(1.0));
  else if (uMode >= 1.5) color = mix(a, a * b, m);
  gl_FragColor = vec4(color, 1.0);
}`;

// Post-effect and camera settings the final pass reads from the smoothed values.
const POST_KEYS = Object.keys(POST_UNIFORMS);
const CAMERA_DEFAULTS = { uViewZoom: 1, uViewRotate: 0, uViewSpin: 0, uViewPulse: 0, uViewOrbit: 0, uViewSway: 0, uViewFollow: 0, uViewRipple: 0.35, uViewRippleStyle: 0, uViewRippleSize: 1, uViewRippleGlow: 0, uViewRippleAuto: 0, uViewRippleSpeed: 1, uViewRippleLast: 1, uViewRippleRings: 1, uViewRippleColor: 0, uViewRippleLight: 0, uViewRippleDrag: 0, uViewRippleRain: 1 };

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

const POST_EXTRAS = { ...WEATHER_UNIFORMS, ...RETRO_UNIFORMS, uViewRippleColor: CAMERA_UNIFORMS.uViewRippleColor };
/** Each weather effect's own Speed, in the order the shader's uWxTime has them. */
const WEATHER_SPEEDS = ['uWxSnowSpeed', 'uWxRainSpeed', 'uWxConfettiSpeed', 'uWxTwinkleSpeed', 'uWxLightsSpeed'];
const shaderDefaults = new WeakMap();

/**
 * The settings that tune the weather effects go live together, and only while some weather is on:
 * then trying out all of them rebuilds the shader once, and moving them with no weather costs nothing.
 */
function sharedWeatherLive(values) {
  return Object.keys(WEATHER_EFFECT_UNIFORMS).some((key) => key !== 'uFxWind' && values[key] > 0.001)
    && Object.entries(WEATHER_TUNING_UNIFORMS).some(([key, spec]) => Math.abs((values[key] ?? shaderDefault(spec)) - shaderDefault(spec)) > 1e-7);
}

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
  spocks: 5e6,
};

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

    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: false,
      depth: false, // every pass draws with depthTest off, so a depth buffer is never read
      powerPreference: 'high-performance',
    });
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
        uTrailPersist: { value: 0 },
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
        uWxWindNow: { value: 0 },
        uWxTime: { value: WEATHER_SPEEDS.map(() => new THREE.Vector2()) },
        uAspect: { value: 1 },
        uResolution: { value: new THREE.Vector2(1, 1) },
        uCamOffset: { value: new THREE.Vector2(0, 0) },
        uTilt: { value: new THREE.Vector2(0, 0) },
        uTravel: { value: 0 },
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
    this.prepareFixing(
      this.compositeMaterial,
      { vertex: FULLSCREEN_VERT, fragment: PRESENT_FRAG },
      Object.entries(POST_EXTRAS).filter(([key]) => canFix(key, [PRESENT_FRAG])),
    );
    this.fixDefaults(this.compositeMaterial, {});
    this.compositeScene.add(new THREE.Mesh(createFullscreenQuad(), this.compositeMaterial));
    this.presentTarget = null;
    this.overlayTarget = null;
    this.invertColors = false;
    this.blackout = false;
    this.strobe = false;
    this.played = null;
    /** Extra turning from the Launchkey's pitch strip, radians a second. */
    this.playSpin = 0;
    this.overlay = { enabled: false, shaderId: 'kaleido', mix: 0.5, mode: 0 };
    this.overlayLayers = [];
    this.mixScene = new THREE.Scene();
    this.mixMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uA: { value: null },
        uB: { value: null },
        uMix: { value: 0.5 },
        uMode: { value: 0 },
      },
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: wrapFragment(MIX_FRAG),
      depthTest: false,
      depthWrite: false,
    });
    this.mixScene.add(new THREE.Mesh(createFullscreenQuad(), this.mixMaterial));
    this.pictureDissolve = new PictureDissolve(this.renderer, this.quadCamera, createFullscreenQuad());

    this.meshes = {};
    this.materials = {};
    this.geometries = {
      spiro: createSpiroGeometry(),
      flow: createFlowGeometry(),
    };
    this.geometries.spiro.setDrawRange(0, 6);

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
    if (id === 'flow') {
      material.uniforms.uLogoColliderVisible = { value: 0 };
      material.uniforms.uLogoColliderHalfExtents = { value: new THREE.Vector2(1.2, 2.2) };
      material.uniforms.uLogoColliderShape = { value: 0 };
    }

    const extras = Object.entries(shader.uniforms ?? {}).filter(
      ([key, spec]) => spec.extra && canFix(key, [vertex, shader.fragment]),
    );
    this.prepareFixing(material, { vertex, fragment: shader.fragment }, extras);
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
  }

  /** Remember a material's own shader text and which keys may be compiled out (see fixUniforms). */
  prepareFixing(material, sources, entries) {
    material.userData.fixing = { sources, entries, fixed: null };
  }

  /**
   * Rebuild the material's shaders when the set of keys at their defaults changes. `values` are
   * this frame's shader values; a key missing from them counts as at its default.
   */
  fixDefaults(material, values) {
    const fixing = material?.userData?.fixing;
    if (!fixing || !fixing.entries.length) return;
    // One flag per key, not bits in a number: a number only has room for 32.
    const first = !fixing.fixed;
    fixing.fixed ??= new Uint8Array(fixing.entries.length);
    let changed = first;
    const weatherLive = fixing.entries.some(([key]) => WEATHER_TUNING_UNIFORMS[key]) && sharedWeatherLive(values);
    fixing.entries.forEach(([key, spec], index) => {
      const value = values[key];
      const fix = WEATHER_TUNING_UNIFORMS[key]
        ? !weatherLive
        : value === undefined || Math.abs(value - shaderDefault(spec)) < 1e-7;
      if (fixing.fixed[index] === (fix ? 1 : 0)) return;
      fixing.fixed[index] = fix ? 1 : 0;
      changed = true;
    });
    if (!changed) return;
    const fixed = fixing.entries
      .filter((_, index) => fixing.fixed[index])
      .map(([key, spec]) => [key, shaderDefault(spec)]);
    material.vertexShader = fixUniforms(fixing.sources.vertex, fixed);
    material.fragmentShader = wrapFragment(fixUniforms(fixing.sources.fragment, fixed));
    material.needsUpdate = true;
  }

  /** Pixels per screen pixel for the chosen Resolution, before the limits in effectivePixelRatio. */
  fullPixelRatio() {
    const cap = shaderPixelRatioCap(this.currentShaderId, this.liteMode);
    const finer = this.currentShaderId === 'spocks' && !this.liteMode ? SPOCKS_RESOLUTION_MULT : 1;
    return Math.min(window.devicePixelRatio, cap) * (this.resolutionScale / 100) * finer;
  }

  effectivePixelRatio() {
    const budget = PIXEL_BUDGET[this.currentShaderId] ?? Infinity;
    const most = Math.sqrt(budget / Math.max(window.innerWidth * window.innerHeight, 1)) * (this.resolutionScale / 100);
    return Math.min(this.fullPixelRatio(), most) * this.autoScale;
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
    const { uA, uB, uMix, uMode } = this.mixMaterial.uniforms;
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
    this.currentShaderId = shaderId;
    for (const [id, mesh] of Object.entries(this.meshes)) {
      mesh.visible = id === shaderId;
    }

    if (prev !== shaderId) {
      this.glides.clear();
      this.paletteFade = null;
      const shaderValues = toShaderValues(this.calm ? calmValues(uiValues) : uiValues, shaderId);
      this.ensureMaterialUniforms(shaderId, shaderValues);
      this.uniformSmoother.snap(shaderValues);
      this.lastAnimSpeed = null;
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
      this.onResize();
    } else if (
      feedbackScale(prev, this.resolutionScale, this.liteMode)
      !== feedbackScale(shaderId, this.resolutionScale, this.liteMode)
    ) {
      this.recreateTrailBuffers();
    }

    this.applyTrailSettingsFromUi(uiValues);
  }

  /** A finger is moving these values: keep up with it instead of gliding after it. */
  followClosely(keys) {
    this.uniformSmoother.follow(keys);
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

  /** Blend from the picture on screen now to whatever is drawn next. */
  dissolve(seconds) {
    if (!this.hasPicture || this.blackout || seconds <= 0) return;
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
    this.resolutionScale = next;
    this.renderer.setPixelRatio(this.effectivePixelRatio());
    this.onResize();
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
    } else if (values.uTrailAlpha !== undefined) {
      baseDecay = 1 - values.uTrailAlpha;
    } else {
      baseDecay = 0.9;
    }

    const trailStrength = Math.max(0, Math.min(1, this.motionTrails / 100));
    const minDecay = 0.68 + (1 - trailStrength) * 0.22;
    let decay = minDecay + (baseDecay - minDecay) * trailStrength;
    const persistTrails = this.currentShaderId === 'spocks' && (values.uTrailPersist ?? 0) > 0.5;
    if (persistTrails || this.trailsNeverDecay || baseDecay >= FOREVER_DECAY) {
      decay = 1;
    }
    this.trailDecay = decay;
    this.trailMaterial.uniforms.uPreserveHue.value = usesFeedbackTrails(this.currentShaderId) ? 1 : 0;
    this.trailMaterial.uniforms.uTrailPersist.value = persistTrails ? 1 : 0;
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

  applyValues(uiValues, { syncSmooth = false, deferRebuild = false } = {}) {
    this.applyTrailSettingsFromUi(uiValues);
    this.values = { ...uiValues };
    if (this.paletteFade && uiValues.uPalette !== undefined && uiValues.uPalette !== this.paletteFade.to) this.paletteFade = null;
    const shaderValues = this.sendValues();
    if (syncSmooth) {
      this.uniformSmoother.syncCurrent(shaderValues);
    }

    if (deferRebuild) return;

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
    const shaderValues = toShaderValues(this.calm ? calmValues(shown) : shown, this.currentShaderId);
    this.ensureMaterialUniforms(this.currentShaderId, shaderValues);
    this.uniformSmoother.setTargets(shaderValues);
    return shaderValues;
  }

  /** What held Launchkey keys add on top of the menu's values (src/launchkey.js). null: nothing. */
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

  applyPostUniforms(material) {
    const fx = this.postFx || {};
    const uniforms = material?.uniforms;
    if (!uniforms) return;
    for (const key of POST_KEYS) {
      if (uniforms[key]) uniforms[key].value = fx[key] ?? (key === 'uContrast' ? 1 : 0);
    }
    if (uniforms.uBeat) uniforms.uBeat.value = this.audioBeat ?? 0;
    const cam = this.camera;
    if (uniforms.uCamZoom && cam) {
      uniforms.uCamZoom.value = cam.zoom;
      uniforms.uCamAngle.value = cam.angle;
      uniforms.uCamOffset.value.set(cam.offsetX, cam.offsetY);
      uniforms.uTilt.value.set(cam.tiltX, cam.tiltY);
      uniforms.uTravel.value = cam.travel;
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
      uniforms.uWxWindNow.value = cam.windNow;
      uniforms.uWxTime.value = cam.weatherTimes;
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
    // Gusts: the wind swells and drops, from both sides, in no steady beat.
    const wt = cam.weatherClock;
    // Negative, because the shader moves the pattern under the pixel, not the pixel over the pattern.
    cam.windNow = -(smoothed.uFxWind ?? 0)
      - (smoothed.uWxGust ?? 0) * (0.6 * Math.sin(wt * 0.37) + 0.5 * Math.sin(wt * 0.83 + 1) + 0.3 * Math.sin(wt * 1.71 + 2));
    WEATHER_SPEEDS.forEach((key, i) => {
      const own = weatherStep * Math.pow(smoothed[key] ?? 1, 1.585);
      const time = cam.weatherTimes[i];
      time.set((time.x + own) % 3600, (time.y + own * cam.windNow) % 3600);
    });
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
      // The Orb turns with the phone instead of sliding (applyTurns).
      const slide = this.currentShaderId === 'orb' ? 0 : 1;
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
    // or 2 widths (globe, column), so wrapping there never shows a jump.
    const shape = smoothed.uFx3dShape ?? 0;
    const period = shape > 2.5 ? 2 : 2 * this.compositeMaterial.uniforms.uAspect.value;
    cam.travel = shape > 0.5 ? (cam.travel + dt * (smoothed.uFx3dTravel ?? 0)) % period : 0;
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
  applyTurns(material, values) {
    for (const turn of Object.keys(SPIN_OF_TURN)) {
      const uniform = material.uniforms[turn];
      if (uniform) uniform.value = (values[turn] ?? 0) + (this.turnClock?.angles[turn] ?? 0) + (this.phoneMotion?.turns[turn] ?? 0);
    }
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

  /**
   * Ripples while dragging: call for every pointer move of a drag. A ripple starts each time the
   * pointer has gone far enough; Ripples while dragging sets how far that is.
   */
  dragRipple(x, y) {
    const cam = this.camera;
    const amount = cam?.rippleDrag ?? 0;
    if (amount <= 0.001) return;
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
    if (this.blackout) this.pictureDissolve.stop();
    this.pictureDissolve.draw(this.lastDt);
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
    this.overlayLayers = layers.slice(0, 4).map((layer) => ({
      enabled: Boolean(layer.enabled),
      shaderId: layer.shaderId,
      mix: Math.max(0, Math.min(1, layer.mix ?? 0.5)),
      mode: layer.mode ?? 0,
    }));
    const first = this.overlayLayers.find((layer) => layer.enabled);
    this.overlay.enabled = Boolean(first);
    if (first) {
      this.overlay.shaderId = first.shaderId;
      this.overlay.mix = first.mix;
      this.overlay.mode = first.mode;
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
    return (this.overlayLayers || []).some((layer) => layer.enabled && layer.shaderId === shaderId);
  }

  /**
   * Feed audio bands to spectrum shaders. Called once a frame from main.js with
   * Music Mode (or null). Skipped when no audio shader is showing.
   */
  updateSpectrum(dt, music) {
    let needed = false;
    for (const [id, shader] of Object.entries(SHADERS)) {
      if (shader.audio && this.shaderOnScreen(id)) {
        needed = true;
        break;
      }
    }
    if (!needed) return;
    this.spectrum.update(dt, music, this.audioBeat ?? 0);
  }

  /** Run per-frame work a shader needs before it draws (simulation steps). */
  prepareShader(shaderId) {
    const shader = SHADERS[shaderId];
    if (!shader?.simulation) return;
    const material = this.materials[shaderId];
    if (!material) return;
    if (shaderId === 'tunnel') material.uniforms.uTunnelRun.value = (this.animPhase * WORMHOLE_SPEED) % WORMHOLE_LAP;
    // Tunnel only needs its pattern while Living walls is on.
    if (shaderId === 'tunnel' && !(material.uniforms.uTunnelLiving?.value > 0.001)) return;
    let sim = this.sims[shaderId];
    if (!sim) {
      const SimClass = SIM_CLASSES[shader.simulation] ?? ReactionDiffusionSim;
      sim = new SimClass(this.renderer);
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
      lite: this.liteMode,
      // Wrapped once around the tunnel, so there it is square whatever the screen.
      aspect: shaderId === 'tunnel' ? 1 : u.uAspect.value,
      freshOnChange: shaderId === 'tunnel',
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
    for (const [id, sim] of Object.entries(this.sims)) {
      if (this.shaderOnScreen(id)) continue;
      sim.dispose();
      delete this.sims[id];
    }
  }

  renderShaderTo(shaderId, target) {
    const material = this.materials[shaderId];
    if (!material || !target) return;
    if (material.uniforms.uTime) material.uniforms.uTime.value = this.animPhase;
    this.prepareShader(shaderId);
    this.showOnly(shaderId);
    this.renderer.autoClear = true;
    this.renderer.setRenderTarget(target);
    this.renderer.setClearColor(this.backgroundColor, 1);
    this.renderer.clear();
    if (isPointShader(shaderId)) this.renderer.render(this.pointScene, this.pointCamera);
    else this.renderer.render(this.quadScene, this.quadCamera);
    this.showOnly(this.currentShaderId);
  }

  presentMix(baseTexture) {
    const layers = (this.overlayLayers || []).filter(
      (layer) => layer.enabled && layer.shaderId && layer.shaderId !== this.currentShaderId && this.materials[layer.shaderId],
    );
    if (!layers.length) {
      this.dropMixTargets();
      this.present(baseTexture);
      return;
    }
    this.makeMixTargets();
    // Each layer is drawn into overlayTarget and blended onto the picture so far,
    // ping-ponging between two holds. The finished mix then goes through present()
    // once, so post effects and camera moves apply to the whole picture exactly once.
    const holds = [this.mixScratch, this.mixHold];
    let source = baseTexture;
    layers.forEach((layer, index) => {
      const layerMaterial = this.materials[layer.shaderId];
      if (layerMaterial && this.lastSmoothed) {
        this.fixDefaults(layerMaterial, this.lastSmoothed);
        this.applySmoothedUniforms(layerMaterial, this.lastSmoothed);
        this.applyAutoDrag(layerMaterial, layer.shaderId, this.lastSmoothed);
        this.applyTurns(layerMaterial, this.lastSmoothed);
      }
      this.renderShaderTo(layer.shaderId, this.overlayTarget);
      const dest = holds[index % 2];
      this.mixMaterial.uniforms.uA.value = source;
      this.mixMaterial.uniforms.uB.value = this.overlayTarget.texture;
      this.mixMaterial.uniforms.uMix.value = layer.mix;
      this.mixMaterial.uniforms.uMode.value = layer.mode;
      this.renderer.setRenderTarget(dest);
      this.renderer.render(this.mixScene, this.quadCamera);
      source = dest.texture;
    });
    this.present(source);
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
    return this.liquidTrails.render(source, { melt, shine, clock: this.animPhase, background: this.backgroundColor });
  }

  render() {
    this.frameSeconds = this.clock.getDelta(); // the real time, for the fps line and Auto quality
    const dt = Math.min(this.frameSeconds, 0.05);
    this.lastDt = dt;
    this.frameId += 1;
    if ((this.frameId & 63) === 0) this.releaseIdleSims();
    const shaderId = this.currentShaderId;
    const material = this.materials[shaderId];
    if (!material) return dt;

    this.updateSmoothChanges(dt);
    const smoothed = this.uniformSmoother.update(dt);
    this.lastSmoothed = smoothed;
    this.fixDefaults(material, smoothed);
    this.applySmoothedUniforms(material, smoothed);
    this.phoneMotion?.update(dt, this.calm);
    this.updateAutoMouse(dt, smoothed);
    this.applyAutoDrag(material, shaderId, smoothed);
    this.updateTurns(dt, smoothed);
    this.applyTurns(material, smoothed);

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
    const postFx = (this.postFx ??= {});
    for (const key of POST_KEYS) postFx[key] = smoothed[key] ?? (key === 'uContrast' ? 1 : 0);
    this.updateCamera(dt, smoothed);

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
      this.renderScene(this.presentTarget);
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
    for (const mat of Object.values(this.materials)) mat.dispose();
    this.trailMaterial.dispose();
    this.trailOverlap?.destroy();
    this.liquidTrails?.destroy();
    this.presentTarget?.dispose();
    this.dropMixTargets();
    this.mixMaterial?.dispose();
    this.pictureDissolve.dispose();
    this.compositeMaterial.dispose();
    this.renderer.dispose();
  }
}
