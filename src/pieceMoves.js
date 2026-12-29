// How pieces fly, hop and wobble. The pieces are the letters of a text (or splinters of them), or
// the parts a logo is cut into, so text and logos share the same movements.

/** A fixed "random" number from 0 to 1 for a whole number: the same one every time. */
export function chance(n) {
  const x = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * One piece. u and v: where it sits, -1 to 1 from the middle. px and py: the same in units
 * (one letter height for text, a fifth of the logo).
 */
export function makePiece(i, n, u, v, px, py) {
  return { i, n, u, v, px, py, r1: chance(i * 3 + 1), r2: chance(i * 3 + 2), r3: chance(i * 3 + 3) };
}

const clamp01 = (x) => Math.max(0, Math.min(1, x));

function bounceOut(x) {
  if (x < 0.36) return 7.6 * x * x;
  if (x < 0.73) return 7.6 * (x - 0.545) ** 2 + 0.75;
  if (x < 0.91) return 7.6 * (x - 0.82) ** 2 + 0.9375;
  return Math.min(1, 7.6 * (x - 0.955) ** 2 + 0.984);
}

export const PIECE_MOVES = {
  shatter(p, s, a, o) {
    const k = s.punch * a;
    const far = k * (1 + p.r1 * 1.6);
    o.x = (p.u * 1.4 + (p.r2 - 0.5) * 1.6) * far;
    o.y = (p.v * 1.2 + (p.r3 - 0.5) * 1.6) * far + k * k * p.r1 * 0.5;
    o.rot = (p.r2 - 0.5) * 260 * k;
    o.sx = o.sy = 1 - 0.3 * Math.min(1, k) * p.r3;
  },
  whirl(p, s, a, o) {
    const k = s.punch * a;
    const turn = k * (1.6 + p.r1 * 0.8);
    const grow = 1 + k * 0.7 * (0.4 + p.r2);
    o.x = (p.px * Math.cos(turn) - p.py * Math.sin(turn)) * grow - p.px;
    o.y = (p.px * Math.sin(turn) + p.py * Math.cos(turn)) * grow - p.py;
    o.rot = (turn * 180) / Math.PI;
  },
  jiggle(p, s, a, o) {
    const j = (0.35 + 1.2 * s.punch) * s.power * a;
    o.x = Math.sin(s.t * 7.3 + p.r2 * 6.3) * 0.07 * j;
    o.y = Math.sin(s.t * 9 + p.r1 * 6.3) * 0.12 * j;
    o.rot = Math.sin(s.t * 8 + p.r3 * 6.3) * 13 * j;
    const squash = Math.sin(s.t * 10 + p.i * 0.9) * Math.min(0.4, 0.15 * j);
    o.sx = 1 + squash;
    o.sy = 1 - squash;
  },
  equalizer(p, s, a, o) {
    const bands = s.bands;
    const at = p.n > 1 ? p.i / (p.n - 1) : 0.5;
    // The highest bands are often empty, so the pieces share the lower 80 percent.
    const level = bands?.length ? bands[Math.round(at * 0.8 * (bands.length - 1))] : 0.5 + 0.5 * Math.sin(s.t * 5 + p.i * 1.3);
    o.sy = Math.max(0.2, 1 + (level - 0.35) * 1.9 * a);
    o.y = -(o.sy - 1) * 0.36; // the feet stay on the line
  },
  dance(p, s, a, o) {
    const up = (p.i + s.count) % 2 === 0;
    o.y = (up ? -0.65 : 0.12) * s.punch * a;
    o.rot = (up ? 12 : -9) * s.punch * a * (p.r1 > 0.5 ? 1 : -1);
    o.sy = 1 + (up ? 0.14 : -0.14) * s.punch * a;
  },
  flip(p, s, a, o) {
    const at = clamp01(s.barAge * 1.5 - (p.i / p.n) * 0.9);
    o.sx = Math.cos(at * at * (3 - 2 * at) * Math.PI * 2);
    if (Math.abs(o.sx) < 0.03) o.sx = 0.03;
    o.y = -Math.sin(at * Math.PI) * 0.6 * a;
  },
  fall(p, s, a, o) {
    const at = clamp01(s.barAge * 1.3 - p.r1 * 0.9);
    o.y = -(1 - bounceOut(at)) * (1 + 5 * a);
    o.rot = (1 - at) * (p.r2 - 0.5) * 120;
    o.op = clamp01(at * 8);
  },
  ripple(p, s, a, o) {
    const from = Math.hypot(p.u, p.v);
    const ring = Math.exp(-(((s.age * 1.9 - from) * 3.4) ** 2)) * Math.min(1.2, 0.4 + s.hit) * a;
    o.sx = o.sy = 1 + 0.55 * ring;
    o.y = -0.22 * ring;
  },
  nervous(p, s, a, o) {
    const step = Math.floor(s.t * 14) * 7 + p.i * 31;
    const j = (0.35 + 1.3 * s.punch) * s.power * a;
    o.x = (chance(step) - 0.5) * 0.3 * j;
    o.y = (chance(step + 1) - 0.5) * 0.36 * j;
    o.rot = (chance(step + 2) - 0.5) * 34 * j;
  },
};

/** Movement of one piece now, written into o: x and y in units, rot in degrees, sx/sy size, op opacity. */
export function pieceMove(kind, piece, signal, amount, o) {
  o.x = 0;
  o.y = 0;
  o.rot = 0;
  o.sx = 1;
  o.sy = 1;
  o.op = 1;
  PIECE_MOVES[kind]?.(piece, signal, amount, o);
  return o;
}
