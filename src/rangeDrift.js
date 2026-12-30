/**
 * The Drift button at the top of the menu: every slider that was given a from and a to (the two
 * handles under it, src/rangeDriftRows.js) moves slowly from one to the other and back.
 *
 * It is one mode for all visuals: ranges are kept by the setting's name, which visuals share, and
 * remembered in this browser. The button itself is off when a page starts. Like the drift squares it
 * moves the sliders themselves. It is not part of presets, share links or Randomize.
 *
 * Nothing has to tell it that a value changed (a hand, a preset, undo, a knob): it sees that the value
 * is not the one it gave, waits a moment, and goes on from there.
 */
import { CALM_SWEEP_SECONDS } from './calmMode.js';

const STORAGE_KEY = 'lobby-drift-ranges';
/** After someone else moved the slider: this long until it goes on. */
const REST_SECONDS = 1.5;
const SLOWEST = 300;
const FASTEST = 2;
export const SWEEP_SPEED_DEFAULT = 50;

/** Drift speed (0-100) to the seconds from one side to the other: 5 minutes, 50 is 24 seconds, 100 is 2. */
export function sweepSideSeconds(speed) {
  return SLOWEST * (FASTEST / SLOWEST) ** (Math.max(0, Math.min(100, speed)) / 100);
}

const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));

function load() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
    const ranges = Object.entries(stored.ranges ?? {})
      .filter(([, r]) => Number.isFinite(r?.from) && Number.isFinite(r?.to) && r.from <= r.to)
      .map(([key, { from, to, on }]) => [key, { from, to, on: on !== false }]);
    const speed = stored.speed >= 0 && stored.speed <= 100 ? Number(stored.speed) : SWEEP_SPEED_DEFAULT;
    return { ranges: Object.fromEntries(ranges), speed };
  } catch {
    return { ranges: {}, speed: SWEEP_SPEED_DEFAULT };
  }
}

export class RangeDrift {
  constructor() {
    const { ranges, speed } = load();
    this.on = false;
    this.speed = speed;
    this.ranges = ranges; // { [setting]: { from, to, on } }, never changed in place
    this.moving = new Map();
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ranges: this.ranges, speed: this.speed }));
    } catch {
      /* ignore */
    }
  }

  setOn(on) {
    this.on = Boolean(on);
    this.moving.clear();
  }

  setRanges(ranges) {
    this.ranges = ranges;
  }

  setRange(key, range) {
    this.setRanges({ ...this.ranges, [key]: range });
  }

  /** Does this setting move between two handles right now? */
  moves(key) {
    return this.on && Boolean(this.ranges[key]?.on);
  }

  /** The next values of the sliders that move, or null. `specs` are the settings of the visual on screen. */
  update(dt, values, specs, calm) {
    if (!this.on) return null;
    let side = sweepSideSeconds(this.speed);
    if (calm) side = Math.max(side, CALM_SWEEP_SECONDS);
    let next = null;
    for (const [key, range] of Object.entries(this.ranges)) {
      const spec = specs[key];
      const value = values[key];
      if (!range.on || !spec || value === undefined) {
        this.moving.delete(key);
        continue;
      }
      let at = this.moving.get(key);
      if (!at) {
        at = { pos: value, gave: value, up: true, rest: 0 };
        this.moving.set(key, at);
      } else if (at.gave !== value) {
        Object.assign(at, { pos: value, gave: value, rest: REST_SECONDS });
      }
      if (at.rest > 0) {
        at.rest -= dt;
        continue;
      }
      this.step(at, clamp(range.from, spec.min, spec.max), clamp(range.to, spec.min, spec.max), (spec.max - spec.min) * (dt / side), dt / side);
      at.gave = Math.round(at.pos);
      (next ??= {})[key] = at.gave;
    }
    return next;
  }

  step(at, from, to, glide, part) {
    // Outside the handles (or they were just moved): first walk to the nearest one.
    if (at.pos < from) {
      at.pos = Math.min(from, at.pos + glide);
      at.up = true;
      return;
    }
    if (at.pos > to) {
      at.pos = Math.max(to, at.pos - glide);
      at.up = false;
      return;
    }
    const half = (to - from) / 2;
    if (!half) return;
    // Along half a cosine, so it slows down before it turns around.
    let angle = Math.acos(clamp((from + half - at.pos) / half, -1, 1)) + (at.up ? 1 : -1) * part * Math.PI;
    if (angle >= Math.PI) {
      angle = Math.max(0, 2 * Math.PI - angle);
      at.up = false;
    } else if (angle <= 0) {
      angle = Math.min(Math.PI, -angle);
      at.up = true;
    }
    at.pos = from + half - half * Math.cos(angle);
  }
}
