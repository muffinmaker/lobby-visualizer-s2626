// Phone motion: the picture answers when a phone or tablet is tilted, moved or shaken. It reads the
// browser's deviceorientation (gyroscope) and devicemotion (accelerometer) events, turns them into
// a few small numbers, and Visualizer.updateCamera adds those to the camera. No slider ever moves,
// so presets, share links and undo know nothing about it; the settings are remembered in this browser.

const STORAGE_KEY = 'lobby-visualizer-phone-motion';
const RAD = Math.PI / 180;

export const SHAKE_CHOICES = { 'Next preset': 'preset', 'New colors': 'colors', Ripples: 'ripples', Nothing: 'nothing' };

export const PHONE_MOTION_DEFAULTS = {
  phoneMotion: false,
  phoneTilt: 50,
  phoneLean: 50,
  phoneKick: 40,
  phoneLevel: false,
  phoneShake: 'preset',
};

const RECENTER_SECONDS = 5; // the way you hold the phone slowly becomes the new middle
const FOLLOW_SECONDS = 0.07; // smooths the sensors' trembling, too short to feel slow
const MOST_TILT = 0.7; // radians: past 40 degrees the picture goes no further
const SHAKE_FORCE = 14; // m/s²; walking stays under it
const SHAKE_COUNT = 3; // that many jerks...
const SHAKE_SECONDS = 0.9; // ...within this time
const SHAKE_PAUSE = 1.2;
/** Calm: smaller and slower movement, and no pushes or shakes. */
const CALM_AMOUNT = 0.35;
const CALM_FOLLOW_SECONDS = 0.6;

export function loadPhoneMotion() {
  const settings = { ...PHONE_MOTION_DEFAULTS };
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    for (const [key, normal] of Object.entries(PHONE_MOTION_DEFAULTS)) {
      if (typeof stored?.[key] === typeof normal) settings[key] = stored[key];
    }
  } catch {
    /* nothing stored, or not readable: the normal values */
  }
  if (!Object.values(SHAKE_CHOICES).includes(settings.phoneShake)) settings.phoneShake = PHONE_MOTION_DEFAULTS.phoneShake;
  return settings;
}

export function savePhoneMotion(settings) {
  try {
    const kept = Object.fromEntries(Object.keys(PHONE_MOTION_DEFAULTS).map((key) => [key, settings[key]]));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(kept));
  } catch {
    /* private mode: just don't remember it */
  }
}

/** Phones and tablets. Laptops know these events too, but have no sensors to send any. */
export function canUsePhoneMotion() {
  return 'DeviceOrientationEvent' in window && navigator.maxTouchPoints > 0
    && window.matchMedia('(pointer: coarse)').matches;
}

const screenAngle = () => (window.screen.orientation?.angle ?? window.orientation ?? 0) * RAD;

/** The phone's angles as a quaternion [x, y, z, w]: unlike the angles, it never jumps when a phone is held upright. */
function toQuaternion(alpha, beta, gamma) {
  const [z, x, y] = [alpha, beta, gamma].map((degrees) => (degrees * RAD) / 2);
  const [cx, cy, cz, sx, sy, sz] = [Math.cos(x), Math.cos(y), Math.cos(z), Math.sin(x), Math.sin(y), Math.sin(z)];
  return [
    sx * cy * cz - cx * sy * sz,
    cx * sy * cz + sx * cy * sz,
    cx * cy * sz + sx * sy * cz,
    cx * cy * cz - sx * sy * sz,
  ];
}

/** Turn from a to b, seen from a. */
function between(a, b) {
  const [ax, ay, az, aw] = [-a[0], -a[1], -a[2], a[3]];
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

/** Go part of the way from a to b. Fine for the small steps here. */
function towards(a, b, part) {
  const sign = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
  const out = a.map((v, i) => v + (sign * b[i] - v) * part);
  const length = Math.hypot(...out) || 1;
  return out.map((v) => v / length);
}

/** Near MOST_TILT it goes slower and slower, instead of stopping dead. */
const soften = (angle) => MOST_TILT * Math.tanh(angle / MOST_TILT);

export class PhoneMotion {
  constructor(settings, { onShake } = {}) {
    this.settings = settings;
    this.onShake = onShake;
    this.listening = false;
    // What the camera reads. x and y: slide, in screen heights. Radians: roll, leanX, leanY.
    Object.assign(this, { x: 0, y: 0, roll: 0, leanX: 0, leanY: 0, kickX: 0, kickY: 0, zoom: 1, turns: {} });
    this.speed = { x: 0, y: 0 };
    this.onOrientation = this.onOrientation.bind(this);
    this.onMotion = this.onMotion.bind(this);
    this.reset();
  }

  /** Forget the readings. The picture then glides back to its place (see update). */
  reset() {
    this.pose = null; // where the phone is, as last heard
    this.middle = null; // where it counts as held still
    this.heard = false;
    this.push = { x: 0, y: 0 };
    this.jerks = [];
    this.shakeRest = 0;
  }

  /**
   * Start listening. iPhones ask the person first, and only right after a tap.
   * Returns 'on', 'refused' (they said no) or 'later' (needs a tap first).
   */
  async start() {
    const asks = [window.DeviceOrientationEvent, window.DeviceMotionEvent].filter((type) => type?.requestPermission);
    try {
      // Both at once: after waiting for the first answer the tap no longer counts for the second.
      const answers = await Promise.all(asks.map((type) => type.requestPermission()));
      if (answers.some((answer) => answer !== 'granted')) return 'refused';
    } catch {
      return 'later';
    }
    if (!this.listening) {
      this.listening = true;
      window.addEventListener('deviceorientation', this.onOrientation);
      window.addEventListener('devicemotion', this.onMotion);
    }
    return 'on';
  }

  stop() {
    this.listening = false;
    window.removeEventListener('deviceorientation', this.onOrientation);
    window.removeEventListener('devicemotion', this.onMotion);
    this.reset();
  }

  onOrientation({ alpha, beta, gamma }) {
    if (beta === null || gamma === null) return; // no sensor
    this.heard = true;
    this.pose = toQuaternion(alpha ?? 0, beta, gamma);
    this.middle ??= this.pose;
  }

  onMotion({ acceleration, timeStamp }) {
    if (!acceleration || acceleration.x === null) return;
    this.heard = true;
    const { x, y, z } = acceleration;
    this.push.x = x;
    this.push.y = y;
    if (Math.hypot(x, y, z ?? 0) < SHAKE_FORCE) return;
    const now = timeStamp / 1000;
    // One jerk is several readings long.
    if (this.jerks.length && now - this.jerks.at(-1) < 0.08) return;
    this.jerks = [...this.jerks.filter((then) => now - then < SHAKE_SECONDS), now];
    if (this.jerks.length < SHAKE_COUNT || this.shakeRest > 0) return;
    this.jerks = [];
    this.shakeRest = SHAKE_PAUSE;
    this.onShake?.(this.settings.phoneShake);
  }

  /** Once per frame: from the latest readings to what the camera adds. */
  update(dt, calm) {
    this.shakeRest = Math.max(0, this.shakeRest - dt);
    const angle = screenAngle();
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    this.updateKick(dt, calm, c, s);
    const amount = calm ? CALM_AMOUNT : 1;
    const ease = 1 - Math.exp(-dt / (calm ? CALM_FOLLOW_SECONDS : FOLLOW_SECONDS));
    const go = (key, to) => {
      this[key] += (to - this[key]) * ease;
      if (Math.abs(to - this[key]) < 1e-5) this[key] = to;
    };
    if (!this.pose) {
      for (const key of ['x', 'y', 'leanX', 'leanY', 'roll']) go(key, 0);
      go('zoom', 1);
      this.turnIn3d();
      return;
    }
    this.middle = towards(this.middle, this.pose, 1 - Math.exp(-dt / RECENTER_SECONDS));
    const turn = between(this.middle, this.pose);
    const sign = turn[3] < 0 ? -2 : 2;
    // From the phone's own left/right and up/down to the screen's: they differ when it lies on its side.
    const right = sign * (turn[0] * c - turn[1] * s);
    const up = sign * (turn[0] * s + turn[1] * c);
    const tilt = (this.settings.phoneTilt / 50) * amount;
    const lean = (this.settings.phoneLean / 50) * amount;
    // Like looking through a window: the picture stays where it is in the room.
    go('x', soften(up) * 0.45 * tilt);
    go('y', -soften(right) * 0.45 * tilt);
    go('leanX', -soften(right) * 0.5 * lean);
    go('leanY', -soften(up) * 0.5 * lean);
    // A little closer, so tilting shows less of what lies past the edges.
    go('zoom', 1 + 0.08 * Math.min(tilt + lean, 3));
    this.turnIn3d();
    this.updateLevel(ease, c, s);
  }

  /** The Orb and other 3D things don't slide: they stay put while the phone goes round them. In a place you look round. */
  turnIn3d() {
    this.turns.uOrbTurnX = -this.x * 2.5;
    this.turns.uOrbTurnY = -this.y * 2.5;
    this.turns.uTurnX = -this.x * 2.5;
    this.turns.uTurnY = -this.y * 2.5;
    this.turns.lookX = -this.x * 2.2;
    this.turns.lookY = -this.y * 2.2;
  }

  /** Stay level: turn the picture against the phone, so its top stays up. */
  updateLevel(ease, c, s) {
    const [x, y, z, w] = this.pose;
    // Straight up in the room, seen from the phone. Lying flat there is no up on the screen.
    const upX = 2 * (x * z - w * y);
    const upY = 2 * (y * z + w * x);
    const onScreen = Math.hypot(upX, upY);
    let to = 0;
    if (this.settings.phoneLevel && onScreen > 0.25) to = Math.atan2(upX * c - upY * s, upX * s + upY * c);
    else if (this.settings.phoneLevel) to = this.roll;
    const full = Math.PI * 2;
    const step = (to - this.roll) - full * Math.round((to - this.roll) / full); // the short way round
    this.roll += step * ease;
    this.roll -= full * Math.round(this.roll / full);
  }

  /** Moving the phone makes the picture swing after it, like something hanging on a spring. */
  updateKick(dt, calm, c, s) {
    const amount = calm ? 0 : this.settings.phoneKick / 50;
    const pushX = (this.push.x * c - this.push.y * s) * amount;
    const pushY = (this.push.x * s + this.push.y * c) * amount;
    for (const [key, axis, push] of [['kickX', 'x', pushX], ['kickY', 'y', pushY]]) {
      const force = Math.abs(push) < 0.4 ? 0 : Math.max(-20, Math.min(20, push));
      this.speed[axis] += (-force * 0.55 - this[key] * 70 - this.speed[axis] * 7) * dt;
      this[key] = Math.max(-0.35, Math.min(0.35, this[key] + this.speed[axis] * dt));
    }
  }
}
