import { SHADERS, SHADER_IDS } from './shaders/index.js';
import { CAMERA_UNIFORMS, DEEP_UNIFORMS, MOUSE_UNIFORMS, POST_UNIFORMS } from './uniformSpecs.js';

const SNAP_KEYS = new Set(['uResolution', 'uAspect', 'uTime']);

// Choice lists (kind 'options') jump straight to the new choice: easing between two
// list entries would show neither. Looked up once per key; the cache starts over when
// more modes are registered (custom modes load after start-up).
const optionKeys = new Map();
let modeCount = 0;
function isOptionKey(key) {
  if (SHADER_IDS.length !== modeCount) {
    optionKeys.clear();
    modeCount = SHADER_IDS.length;
  }
  let hit = optionKeys.get(key);
  if (hit === undefined) {
    hit = POST_UNIFORMS[key]?.kind === 'options'
      || CAMERA_UNIFORMS[key]?.kind === 'options'
      || DEEP_UNIFORMS[key]?.kind === 'options'
      || MOUSE_UNIFORMS[key]?.kind === 'options'
      || Object.values(SHADERS).some((shader) => shader.uniforms?.[key]?.kind === 'options');
    optionKeys.set(key, hit);
  }
  return hit;
}

const IMMEDIATE_KEYS = new Set([
  'uInvert',
  'uPalette',
  'uColorMode',
  'uMotion',
  'uFieldShape',
  'uFxMirror',
  'uMirSlices',
  'uMirFlip',
  'uFxTile',
  'uFxTileStyle',
  'uFxBorder',
  'uFx3dShape',
  'uFx3dFlow',
  'uFx3dBuild',
  'uMousePoints',
  'uVariant',
]);

const DISCRETE_KEYS = new Set([
  'uSegments',
  'uRingCount',
  'uShapeCount',
  'uCenterShape',
  'uShape2',
  'uShape3',
  'uShape4',
  'uPalette',
  'uPenShape',
  'uTrailShape',
  'uStampShape',
  'uPointShape',
  'uSymmetry',
  'uSpacingMode',
  'uPatternA',
  'uPatternB',
  'uPatternC',
  'uPolygonSides',
  'uIterations',
  'uOrbitCount',
  'uPenCount',
  'uBallCount',
  'uRibbonCount',
  'uChevrons',
]);

// While fingers move the picture it stays this close behind them (seconds), instead of gliding
// after them at the slider smoothing time.
const FOLLOW_SECONDS = 0.035;
const FOLLOW_HOLD = 0.3;
/** A scroll wheel moves in clicks: long enough to join them into one movement. */
export const WHEEL_SECONDS = 0.12;

export class UniformSmoother {
  constructor(smoothTime = 1.4) {
    this.smoothTime = smoothTime;
    this.current = {};
    this.targets = {};
    this.following = new Map(); // key -> { left, seconds }: how long still, and how closely
  }

  /** Follow these values closely for a moment: a hand is moving them. */
  follow(keys, seconds = FOLLOW_SECONDS) {
    for (const key of keys) this.following.set(key, { left: Math.max(FOLLOW_HOLD, seconds * 6), seconds });
  }

  isFollowing(key) {
    return this.following.has(key);
  }

  /** Be at the target now. */
  jump(key) {
    if (key in this.targets) this.current[key] = this.targets[key];
  }

  setEaseSeconds(seconds) {
    const next = Number(seconds);
    this.easeSeconds = Number.isFinite(next) ? Math.max(0, Math.min(10, next)) : 0.8;
  }

  /** Move where this value is now, without a glide: for angles that went all the way round. */
  shift(key, delta) {
    if (key in this.current) this.current[key] += delta;
  }

  smoothTimeFor() {
    if (this.easeSeconds != null) return this.easeSeconds;
    return this.smoothTime;
  }

  setTargets(values) {
    for (const [key, value] of Object.entries(values)) {
      if (SNAP_KEYS.has(key)) continue;
      this.targets[key] = value;
      if (!(key in this.current)) {
        this.current[key] = value;
      }
    }
  }

  syncCurrent(values) {
    for (const [key, value] of Object.entries(values)) {
      if (SNAP_KEYS.has(key)) continue;
      this.current[key] = value;
      this.targets[key] = value;
    }
  }

  snap(values = this.targets) {
    this.current = {};
    this.targets = {};
    for (const [key, value] of Object.entries(values)) {
      if (SNAP_KEYS.has(key)) continue;
      this.current[key] = value;
      this.targets[key] = value;
    }
  }

  update(dt) {
    for (const key of Object.keys(this.targets)) {
      const target = this.targets[key];
      if (DISCRETE_KEYS.has(key) || IMMEDIATE_KEYS.has(key) || isOptionKey(key)) {
        this.current[key] = target;
        continue;
      }
      const current = this.current[key] ?? target;
      const delta = target - current;
      let smoothTime = this.smoothTimeFor();
      const follow = this.following.get(key);
      if (follow) {
        smoothTime = Math.min(smoothTime, follow.seconds);
        follow.left -= dt;
        if (follow.left <= 0) this.following.delete(key);
      }
      if (smoothTime <= 0.02) {
        this.current[key] = target;
        continue;
      }
      const k = 1 - Math.exp(-dt / smoothTime);
      if (Math.abs(delta) < 1e-5) {
        this.current[key] = target;
      } else {
        this.current[key] = current + delta * k;
      }
    }
    return this.current;
  }

  getSpeed() {
    return this.current.uSpeed ?? this.targets.uSpeed ?? 0;
  }
}
