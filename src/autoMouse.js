// "Auto mouse": an invisible hand that moves the picture the way you would with the mouse.
// It traces a pattern at a fixed or changing speed and drags the picture (or glides the camera)
// along it, and can tap for ripples. Everything runs on real time, so it keeps going at Speed 0.
// Positions are in screen heights from the middle, y up.

const TAU = Math.PI * 2;

/** Order must match the "Pattern" choice (uMousePath) in uniformSpecs.js. */
const PATHS = [
  () => [0, 0],
  // Circle
  (a) => [Math.cos(a), Math.sin(a)],
  // Figure eight
  (a) => [Math.sin(a), Math.sin(a * 2) * 0.5],
  // Side to side
  (a) => [Math.sin(a), 0],
  // Spiral: six rounds out and back in
  (a) => {
    const r = 0.08 + 0.92 * (0.5 - 0.5 * Math.cos(a / 6));
    return [r * Math.cos(a), r * Math.sin(a)];
  },
  // Flower
  (a, n) => {
    const r = 0.6 + 0.4 * Math.cos(a * n);
    return [r * Math.cos(a), r * Math.sin(a)];
  },
  // Loops, like a spirograph pen
  (a, n) => [
    0.62 * Math.cos(a) + 0.38 * Math.cos(a * (n - 1)),
    0.62 * Math.sin(a) - 0.38 * Math.sin(a * (n - 1)),
  ],
  // Star
  (a, n) => corners(a, n * 2, (i) => (i % 2 ? 0.42 : 1)),
  // Straight sides: triangle, square, pentagon…
  (a, n) => corners(a, Math.max(n, 3), () => 1),
  // Heart
  (a) => [
    (16 * Math.sin(a) ** 3) / 17,
    (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17,
  ],
  // Bounce off the edges
  (a) => [zigzag(a / TAU), zigzag((a / TAU) * 0.7236 + 0.19)],
  // Scribble: never quite repeats
  (a) => [
    0.5 * Math.sin(a) + 0.3 * Math.sin(a * 2.31 + 1.1) + 0.2 * Math.sin(a * 0.37 + 4),
    0.5 * Math.sin(a * 0.83 + 2) + 0.3 * Math.sin(a * 1.93 + 0.4) + 0.2 * Math.sin(a * 0.29),
  ],
];

/** Walk around `count` corners in straight lines; radius(i) is how far corner i is from the middle. */
function corners(a, count, radius) {
  const along = (((a / TAU) % 1) + 1) % 1 * count;
  const i = Math.floor(along);
  const f = along - i;
  const point = (k) => {
    const angle = Math.PI / 2 + (k / count) * TAU;
    const r = radius(k % count);
    return [r * Math.cos(angle), r * Math.sin(angle)];
  };
  const [x0, y0] = point(i);
  const [x1, y1] = point(i + 1);
  return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f];
}

/** Back and forth between -1 and 1 in straight lines; one round per 1. */
function zigzag(u) {
  const f = ((u % 1) + 1) % 1;
  return f < 0.5 ? f * 4 - 1 : 3 - f * 4;
}

/** Smooth random numbers from -1 to 1. */
function wander(t) {
  const at = (i) => {
    const s = Math.sin(i * 127.1 + 11.7) * 43758.5453;
    return (s - Math.floor(s)) * 2 - 1;
  };
  const i = Math.floor(t);
  const f = t - i;
  const k = f * f * (3 - 2 * f);
  return at(i) + (at(i + 1) - at(i)) * k;
}

/** Speed factor (1 = steady) for "Speed changes": 0 waves, 1 random, 2 stop and go. */
function speedFactor(style, amount, t) {
  let wave;
  if (style === 1) wave = wander(t * 2);
  else if (style === 2) wave = Math.tanh(Math.sin(t * TAU) * 6);
  else wave = Math.sin(t * TAU);
  return 1 + amount * wave;
}

export class AutoMouse {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.zoom = 1;
    this.dragging = 1;
    this.phase = 0;
    this.changeClock = 0;
    this.clock = 0;
    this.tilt = 0;
    this.direction = -1;
    this.sinceTurn = 0;
    this.tapWait = 0;
    this.pattern = '0';
    this.slideX = 0;
    this.slideY = 0;
  }

  get active() {
    return this.pattern !== '0' || Math.abs(this.x) + Math.abs(this.y) + Math.abs(this.zoom - 1) > 1e-4;
  }

  /** Move on by dt seconds. `v(key)` gives a setting's shader value; onTap(x, y) sends a ripple. */
  update(dt, v, onTap) {
    const path = Math.round(v('uMousePath'));
    if (!path && !this.active) return;
    const points = Math.round(v('uMousePoints'));
    this.clock += dt;
    this.changeClock += dt * v('uMouseChangePace');

    // Direction: 0 clockwise, 1 the other way, 2 turns around every two rounds. It eases
    // through a stop, as a hand would.
    const mode = Math.round(v('uMouseDirection'));
    if (mode !== 2) this.wanted = mode === 1 ? 1 : -1;
    else if (this.sinceTurn >= 2) {
      this.wanted = -(this.wanted ?? -1);
      this.sinceTurn = 0;
    }
    this.direction += ((this.wanted ?? -1) - this.direction) * (1 - Math.exp(-dt * 5));

    const step = dt * v('uMouseSpeed')
      * speedFactor(Math.round(v('uMouseChangeStyle')), v('uMouseChange'), this.changeClock);
    this.phase += step * this.direction;
    this.sinceTurn += Math.abs(step);
    this.tilt = (this.tilt + dt * v('uMouseTurn')) % TAU;

    let [x, y] = PATHS[path]?.(this.phase * TAU, points) ?? [0, 0];
    const stretch = v('uMouseStretch');
    x *= Math.min(1, 1 + stretch);
    y *= Math.min(1, 1 - stretch);
    const size = v('uMouseSize') * (1 - v('uMouseBreathe') * (0.5 - 0.5 * Math.cos(this.clock * 0.7)));
    const c = Math.cos(this.tilt);
    const s = Math.sin(this.tilt);
    const shake = path ? v('uMouseShake') * 0.05 : 0;
    const px = (x * c - y * s) * size + shake * wander(this.clock * 7);
    const py = (x * s + y * c) * size + shake * wander(this.clock * 7 + 500);

    // Another pattern (or Off): slide over from where the hand is instead of jumping.
    const pattern = path ? `${path}/${points}` : '0';
    if (pattern !== this.pattern) {
      this.pattern = pattern;
      this.slideX = this.x - px;
      this.slideY = this.y - py;
    }
    const keep = Math.exp(-dt * 3);
    this.slideX *= keep;
    this.slideY *= keep;
    this.x = px + this.slideX;
    this.y = py + this.slideY;

    const glide = Math.round(v('uMouseAction')) === 1 ? 0 : 1;
    this.dragging += (glide - this.dragging) * (1 - Math.exp(-dt * 3));
    const zoom = path ? 1 + v('uMouseZoom') * Math.sin(this.phase * TAU * 0.5) : 1;
    this.zoom += (zoom - this.zoom) * (1 - Math.exp(-dt * 6));

    const taps = path ? v('uMouseTaps') : 0;
    if (taps > 0.01) {
      this.tapWait += dt * taps;
      if (this.tapWait >= 1) {
        this.tapWait %= 1;
        onTap?.(this.x, this.y);
      }
    } else this.tapWait = 0;
  }
}

const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));

/**
 * How much uPanX / uPanY must change to move a visual's picture by one screen height to the
 * right / up. Each visual reads its pan in its own units (see "uPan" in the shaders).
 * Orb, Tunnel, Mirror Room, Block Hall and Crystal Cave are 3D, so there it is close rather than exact.
 */
export function panPerScreen(shaderId, values, aspect) {
  const zoom = values.uZoom ?? 1;
  const same = (k) => [k, k];
  switch (shaderId) {
    case 'spocks': {
      const scale = values.uScale ?? 1;
      return same(scale / Math.max(scale, 0.2));
    }
    case 'metaballs':
      return same(clamp(2 / Math.max(Math.abs(zoom), 0.22), 0.22, 6.5));
    case 'wormhole':
      return same(clamp(2 / Math.max(zoom, 0.22), 0.22, 7));
    case 'ribbons':
      return same(clamp(2.4 / Math.max(zoom, 0.04), 0.24, 32.5));
    case 'spiro':
    case 'flow':
    case 'starspin':
      // Drawn by a 60° camera 4 units away: one screen is 2 · 4 · tan(30°) units tall.
      return same(-4.6188);
    case 'mirrors':
    case 'blocks':
    case 'cave':
      // Pan turns the view here, so this is an angle.
      return same(-1.2 / Math.max(zoom, 0.3));
    case 'orb':
      return same(1 / 0.35);
    case 'tunnel':
      return same(1 / 0.28);
    case 'mandala':
    case 'lace':
    case 'marble':
    case 'knot':
    case 'frost':
    case 'gem':
    case 'aurora':
    case 'fireworks':
    case 'particles':
    case 'skygarden':
    case 'sunwindow':
    case 'gardentown':
    case 'landscape':
    case 'city':
    case 'water':
    case 'rain':
    case 'jelly':
    case 'gears':
    case 'coderain':
    case 'smoke':
    case 'illusions':
      return same(1 / (0.05 * Math.max(zoom, 0.25)));
    case 'fractals':
      return same(1 / (0.05 * Math.max(zoom, 0.1) * Math.sqrt(Math.max(values.uScale ?? 1.0678, 0.05) / 1.0678)));
    case 'spectrum':
      return same(1 / (0.06 * Math.max(zoom, 0.3)));
    case 'life':
    case 'cyclic':
    case 'reaction': {
      const k = -1 / (0.02 * Math.max(zoom, 0.3));
      return [k / aspect, k];
    }
    default:
      return same(1);
  }
}
