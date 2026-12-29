// Auto quality: keeps the picture smooth on slower computers, phones and tablets by drawing fewer
// pixels when the device can't keep up, and more again when it can. The Resolution slider is never
// moved: it is the most this may use. The rest of the look stays as it is.

const STORAGE_KEY = 'lobby-visualizer-auto-quality';

/** How much of the chosen resolution to use (sideways and up/down each). */
const STEPS = [1, 0.85, 0.72, 0.6, 0.5, 0.42, 0.35];

const WINDOW_SECONDS = 1; // look at the speed once a second
const SETTLE_SECONDS = 1.5; // a new visual, or a new size, needs a moment to get going
const SLOW_FPS = 48;
const TRY_AGAIN_SECONDS = 15; // smooth for this long: try one step sharper
const LONGEST_WAIT = 3600;
const HICCUP_SECONDS = 0.4; // a single longer frame is the browser being busy, not a slow picture

export function loadAutoQuality() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function saveAutoQuality(on) {
  try {
    localStorage.setItem(STORAGE_KEY, String(Boolean(on)));
  } catch {
    /* private mode: just don't remember it */
  }
}

export class AutoQuality {
  constructor() {
    this.enabled = true;
    /**
     * What this device manages whatever the picture, once drawing fewer pixels turned out not to
     * help: a phone's battery saver and some TVs run at 30, for example.
     */
    this.limit = Infinity;
    this.fastest = 0; // frames a second at best here: screens run at 50, 60 or 120
    /** Visual -> what was found out about it: { step, wait, before, tried }. Kept, so coming back is smooth at once. */
    this.known = new Map();
    this.id = null;
    this.restart();
  }

  restart() {
    this.settle = SETTLE_SECONDS;
    this.frames = 0;
    this.seconds = 0;
    this.slowWindows = 0;
    this.goodSeconds = 0;
  }

  /** Part of the chosen resolution to draw for this visual now. */
  get scale() {
    return this.enabled ? STEPS[this.known.get(this.id)?.step ?? 0] : 1;
  }

  /**
   * Call once per drawn frame. id: what is on screen (visual and mixer layers). seconds: since the frame before.
   * Returns the scale to use.
   */
  frame(id, seconds) {
    if (!this.enabled) return 1;
    if (id !== this.id) {
      // The same visual with a mixer layer more or less: start from what it needed until now.
      const same = this.id?.split('+')[0] === id.split('+')[0];
      const step = same ? this.known.get(this.id).step : 0;
      this.id = id;
      if (!this.known.has(id)) this.known.set(id, { step, wait: TRY_AGAIN_SECONDS, before: 0, tried: false });
      this.restart();
    }
    if (seconds > HICCUP_SECONDS) return this.scale;
    if (this.settle > 0) {
      this.settle -= seconds;
      return this.scale;
    }
    this.frames += 1;
    this.seconds += seconds;
    if (this.seconds >= WINDOW_SECONDS) {
      const fps = this.frames / this.seconds;
      const time = this.seconds;
      this.frames = 0;
      this.seconds = 0;
      this.judge(this.known.get(id), fps, time);
    }
    return this.scale;
  }

  judge(now, fps, time) {
    this.fastest = Math.max(this.fastest, Math.min(fps, 60));
    if (fps > this.limit * 1.15) this.limit = Infinity; // that is over
    if (fps < Math.min(SLOW_FPS, this.limit * 0.85)) {
      this.goodSeconds = 0;
      this.slowWindows += 1;
      if (this.slowWindows < 2) return;
      if (now.tried) {
        // The sharper picture was too much: back, and wait longer before the next try.
        now.tried = false;
        now.wait = Math.min(now.wait * 3, LONGEST_WAIT);
      } else if (now.before && fps < now.before * 1.08 && now.step >= 3) {
        // A blurrier picture was for nothing: sharp again, and be content with this speed.
        now.step = 0;
        now.before = 0;
        this.limit = fps;
        this.restart();
        return;
      }
      if (now.step === STEPS.length - 1) return;
      if (now.step === 0) now.before = fps;
      // Far too slow: don't make people watch every step.
      now.step = Math.min(STEPS.length - 1, now.step + (fps < 25 ? 2 : 1));
      this.restart();
      return;
    }
    this.slowWindows = 0;
    this.goodSeconds = fps > Math.min(this.fastest, this.limit) * 0.94 ? this.goodSeconds + time : 0;
    if (this.goodSeconds < now.wait) return;
    this.goodSeconds = 0;
    now.tried = false;
    now.before = 0;
    if (now.step === 0) return;
    now.step -= 1;
    now.tried = true;
    this.restart();
  }
}
