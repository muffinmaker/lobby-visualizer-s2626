// Makes the logo move: it can bounce, jiggle, glitch, break and mend, by itself or to the music.
// While nothing moves, the plain image is shown. Otherwise the logo is drawn on its own small
// canvas over the picture, from drawings prepared once (whole, tinted, cut into pieces).

import { CALM_OVERLAY } from './calmMode.js';
import { chance, makePiece, pieceMove } from './pieceMoves.js';
import { REACT_CHOICES, Rhythm } from './rhythm.js';

const OPTIONS_KEY = 'lobby-viz-logo-options';

/** How the whole logo moves. "auto" takes what its pack says; logos without a pack stand still. */
export const LOGO_MOVES = {
  'Goes with the logo': 'auto',
  'Stand still': 'none',
  'Jump up and down': 'hop',
  'Jiggle around': 'jiggle',
  'Bounce off the edges': 'edges',
  'Hop from place to place': 'jump',
  Punch: 'punch',
  Nod: 'nod',
  Swing: 'swing',
  Float: 'float',
  Circle: 'orbit',
  'Flip like a coin': 'spin',
  'Turn like a wheel': 'turn',
};

/** What happens to the drawing itself. */
export const LOGO_EFFECTS = {
  'Goes with the logo': 'auto',
  None: 'none',
  Glitch: 'glitch',
  'Shatter (breaks and mends)': 'shatter',
  'Jiggling tiles': 'jiggle',
  'Equalizer strips': 'equalizer',
  'Dancing tiles': 'dance',
  'Whirl apart': 'whirl',
  'Ripple tiles': 'ripple',
  'Nervous tiles': 'nervous',
  'Sliding slices': 'slices',
  'Flag in the wind': 'flag',
  'Flapping wings': 'flap',
  'Color split': 'split',
  Pixelate: 'pixel',
  'Echo rings': 'echo',
};

export const LOGO_OPTIONS = {
  logoMove: { label: 'Movement', value: 'auto', choices: LOGO_MOVES, help: 'How the whole logo moves. Goes with the logo: the newer packs each bring their own, other logos stand still.' },
  logoFx: { label: 'Effect', value: 'auto', choices: LOGO_EFFECTS, help: 'What happens to the drawing itself. Works together with Movement, and on your own image too.' },
  logoFxAmount: { label: 'Amount', value: 50, min: 0, max: 100, step: 1, help: 'How big the movement and the effect are.' },
  logoFxSpeed: { label: 'Speed', value: 45, min: 0, max: 100, step: 1, help: 'How fast it moves, and how often it jumps or breaks when no music is heard.' },
  logoReact: { label: 'Follows', value: 'beat', choices: REACT_CHOICES, help: 'Which part of the music drives the logo. Needs Music Mode (in Music & Sound) to be on; without music the logo keeps its own time.' },
  logoReactAmount: { label: 'Music strength', value: 70, min: 0, max: 100, step: 1, help: 'How much the music matters. Low moves evenly, high stands still in quiet parts and goes wild in loud ones.' },
  logoCopies: { label: 'How many', value: 1, min: 1, max: 12, step: 1, help: 'More logos at once, each a bit smaller and moving in its own way.' },
  logoMix: { label: 'Mix the pack', value: true, help: 'With more than one: show different logos of the pack instead of the same one. Needs a pack and How many above 1.' },
  logoGlow: { label: 'Glow', value: 0, min: 0, max: 100, step: 1, help: 'Light around the logo that flares up with the music. 0 is off.' },
  logoColor1: { label: 'Color 1', value: '#ff4fd8', color: true, help: 'For Pack variant Color 1 and Two colors, and for the glow.' },
  logoColor2: { label: 'Color 2', value: '#38e1ff', color: true, help: 'The second color of Pack variant Two colors.' },
};

export const LOGO_FX_DEFAULTS = Object.fromEntries(Object.entries(LOGO_OPTIONS).map(([key, spec]) => [key, spec.value]));

function clean(key, value) {
  const spec = LOGO_OPTIONS[key];
  if (spec.color) return /^#[0-9a-f]{6}$/i.test(value) ? value : spec.value;
  if (spec.choices) return Object.values(spec.choices).includes(value) ? value : spec.value;
  if (typeof spec.value === 'boolean') return Boolean(value);
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(spec.min, Math.min(spec.max, n)) : spec.value;
}

export function loadLogoOptions() {
  let stored = {};
  try {
    stored = JSON.parse(localStorage.getItem(OPTIONS_KEY)) || {};
  } catch {
    /* ignore */
  }
  return Object.fromEntries(Object.keys(LOGO_OPTIONS).map((key) => [key, key in stored ? clean(key, stored[key]) : LOGO_OPTIONS[key].value]));
}

/** Effects that cut the drawing into tiles, and how many across. */
const TILES = { jiggle: 7, dance: 6, ripple: 9, nervous: 7, whirl: 7 };
/** Moves that need free room around the logo, so it is drawn smaller. */
const ROOM = { edges: 0.42, jump: 0.42, orbit: 0.6, hop: 0.72, jiggle: 0.72, punch: 0.72, float: 0.85, swing: 0.8, nod: 0.8 };
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/**
 * img: the plain logo element. getLook() returns { urls, play } : the pictures to draw (more than
 * one for a mixed pack) and the pack's own { move, fx }.
 */
export function createLogoFx({ img, getLook }) {
  const options = loadLogoOptions();
  const rhythm = new Rhythm();
  let onMove = null; // for the sound: told what the logo does on each hit
  rhythm.onStrike = (count) => {
    const [move, fx] = playing.split('|');
    onMove?.(fx === 'none' ? move : fx, count);
  };
  const images = new Map();
  let canvas = null;
  let ctx = null;
  let bakes = new Map(); // url → drawings at the size on screen
  let bakedFor = '';
  let movers = [];
  let calm = false;
  let shown = false;
  let playing = '';

  function setOption(key, value) {
    if (!LOGO_OPTIONS[key]) return;
    options[key] = clean(key, value);
    try {
      localStorage.setItem(OPTIONS_KEY, JSON.stringify(options));
    } catch {
      /* ignore */
    }
  }

  function picture(url) {
    let image = images.get(url);
    if (!image) {
      if (images.size > 40) images.clear();
      image = new Image();
      image.src = url;
      images.set(url, image);
    }
    return image.complete && image.naturalWidth ? image : null;
  }

  function sheet(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  function tinted(source, color) {
    const c = sheet(source.width, source.height);
    const g = c.getContext('2d');
    g.drawImage(source, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }

  /** The logo at its size on screen, drawn once. The other drawings are made when first needed. */
  function bake(url, reach) {
    let made = bakes.get(url);
    if (made) return made;
    const image = picture(url);
    if (!image) return null;
    const k = Math.min((canvas.width * reach) / image.naturalWidth, (canvas.height * reach) / image.naturalHeight);
    const whole = sheet(image.naturalWidth * k, image.naturalHeight * k);
    whole.getContext('2d').drawImage(image, 0, 0, whole.width, whole.height);
    made = { whole, w: whole.width, h: whole.height };
    bakes.set(url, made);
    return made;
  }

  /** Cut into splinters: wedges between uneven rings and spokes that fit together exactly. */
  function splinters(b, few) {
    if (b.splinters) return b.splinters;
    const { w, h } = b;
    const spokes = few ? 7 : 11;
    const rings = few ? [0, 0.5, 1.6] : [0, 0.3, 0.62, 1.6];
    const cx = w * 0.47;
    const cy = h * 0.54;
    const corner = (r, s) => {
      const spoke = ((s % spokes) + spokes) % spokes;
      const a = ((spoke + 0.6 * chance(spoke * 9 + r)) / spokes) * Math.PI * 2;
      const reach = rings[r] * (r === rings.length - 1 ? 1 : 0.8 + 0.4 * chance(spoke * 5 + r * 3));
      return [cx + Math.cos(a) * reach * w * 0.5, cy + Math.sin(a) * reach * h * 0.5];
    };
    const list = [];
    for (let r = 0; r + 1 < rings.length; r += 1) {
      for (let s = 0; s < spokes; s += 1) {
        const points = [corner(r, s), corner(r, s + 1), corner(r + 1, s + 1), corner(r + 1, s)];
        const xs = points.map((p) => Math.max(0, Math.min(w, p[0])));
        const ys = points.map((p) => Math.max(0, Math.min(h, p[1])));
        const [x0, x1] = [Math.floor(Math.min(...xs)), Math.ceil(Math.max(...xs))];
        const [y0, y1] = [Math.floor(Math.min(...ys)), Math.ceil(Math.max(...ys))];
        if (x1 - x0 < 2 || y1 - y0 < 2) continue;
        const cut = sheet(x1 - x0, y1 - y0);
        const g = cut.getContext('2d');
        g.beginPath();
        points.forEach(([x, y], i) => (i ? g.lineTo(x - x0, y - y0) : g.moveTo(x - x0, y - y0)));
        g.clip();
        g.drawImage(b.whole, -x0, -y0);
        list.push({ cut, x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - h / 2 });
      }
    }
    b.splinters = list.map((part, i) => ({ ...part, piece: pieceAt(i, list.length, part.x, part.y, b) }));
    return b.splinters;
  }

  const unitOf = (b) => Math.min(b.w, b.h) / 5;

  function pieceAt(i, n, x, y, b) {
    return makePiece(i, n, (2 * x) / b.w, (2 * y) / b.h, x / unitOf(b), y / unitOf(b));
  }

  function tiles(b, across) {
    if (b.tiles?.across === across) return b.tiles.list;
    const size = Math.max(b.w, b.h) / across;
    const cols = Math.max(1, Math.round(b.w / size));
    const rows = Math.max(1, Math.round(b.h / size));
    const list = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const sx = Math.round((c * b.w) / cols);
        const sy = Math.round((r * b.h) / rows);
        const sw = Math.round(((c + 1) * b.w) / cols) - sx;
        const sh = Math.round(((r + 1) * b.h) / rows) - sy;
        const x = sx + sw / 2 - b.w / 2;
        const y = sy + sh / 2 - b.h / 2;
        // Neighbors take turns in a checkerboard.
        const piece = pieceAt(r * cols + c, rows * cols, x, y, b);
        piece.i = r + c;
        list.push({ sx, sy, sw, sh, x, y, piece });
      }
    }
    b.tiles = { across, list };
    return list;
  }

  const m = {};

  /** Draw one logo around 0,0 with its effect. s is its rhythm, a the amount (1 at 50). */
  function drawEffect(b, fx, s, a, few) {
    const { whole, w, h } = b;
    const still = () => ctx.drawImage(whole, -w / 2, -h / 2);
    const unit = unitOf(b);
    if (fx === 'shatter') {
      if (s.punch * a < 0.012) return still();
      for (const part of splinters(b, few)) {
        pieceMove('shatter', part.piece, s, a, m);
        ctx.save();
        ctx.translate(part.x + m.x * unit, part.y + m.y * unit);
        ctx.rotate((m.rot * Math.PI) / 180);
        ctx.scale(m.sx, m.sy);
        ctx.drawImage(part.cut, -part.cut.width / 2, -part.cut.height / 2);
        ctx.restore();
      }
      return undefined;
    }
    if (TILES[fx]) {
      for (const tile of tiles(b, few ? Math.min(5, TILES[fx]) : TILES[fx])) {
        pieceMove(fx, tile.piece, s, a * 0.8, m);
        ctx.save();
        ctx.translate(tile.x + m.x * unit, tile.y + m.y * unit);
        ctx.rotate((m.rot * Math.PI) / 180);
        ctx.scale(m.sx, m.sy);
        ctx.drawImage(whole, tile.sx, tile.sy, tile.sw, tile.sh, -tile.sw / 2, -tile.sh / 2, tile.sw, tile.sh);
        ctx.restore();
      }
      return undefined;
    }
    if (fx === 'equalizer') {
      const n = 14;
      for (let i = 0; i < n; i += 1) {
        const x0 = Math.round((i * w) / n);
        const x1 = Math.round(((i + 1) * w) / n);
        const level = s.bands?.length ? s.bands[Math.round((i / (n - 1)) * 0.8 * (s.bands.length - 1))] : 0.5 + 0.5 * Math.sin(s.t * 5 + i * 0.9);
        const tall = h * Math.max(0.15, 1 + (level - 0.45) * 1.1 * a);
        ctx.drawImage(whole, x0, 0, x1 - x0, h, x0 - w / 2, -tall / 2, x1 - x0, tall);
      }
      return undefined;
    }
    if (fx === 'flag') {
      const n = 48;
      const high = h * 0.045 * a * (0.5 + 0.7 * s.power);
      for (let i = 0; i < n; i += 1) {
        const x0 = Math.round((i * w) / n);
        const x1 = Math.round(((i + 1) * w) / n);
        const y = Math.sin(s.t * 5 - i * 0.2) * high * (0.25 + i / n);
        ctx.drawImage(whole, x0, 0, x1 - x0, h, x0 - w / 2, -h / 2 + y, x1 - x0, h);
      }
      return undefined;
    }
    if (fx === 'flap') {
      const fold = 1 - Math.min(0.85, 0.6 * a) * (0.5 + 0.5 * Math.sin(s.t * 7)) * Math.min(1.3, 0.55 + 0.45 * s.power);
      const half = Math.round(w / 2);
      ctx.drawImage(whole, 0, 0, half, h, -half * fold, -h / 2, half * fold, h);
      ctx.drawImage(whole, half, 0, w - half, h, 0, -h / 2, (w - half) * fold, h);
      return undefined;
    }
    if (fx === 'slices') {
      const n = 11;
      for (let i = 0; i < n; i += 1) {
        const y0 = Math.round((i * h) / n);
        const y1 = Math.round(((i + 1) * h) / n);
        const x = (i % 2 ? 1 : -1) * (s.punch * 0.55 + 0.03 * Math.sin(s.t * 3 + i)) * a * w * 0.5;
        ctx.drawImage(whole, 0, y0, w, y1 - y0, -w / 2 + x, y0 - h / 2, w, y1 - y0);
      }
      return undefined;
    }
    if (fx === 'split' || fx === 'glitch') {
      b.red ??= tinted(whole, '#ff1f5a');
      b.cyan ??= tinted(whole, '#12e2ff');
      const broken = fx === 'glitch' && s.hit > 0.14;
      const step = Math.floor(s.t * 15);
      const far = (0.008 + 0.06 * s.punch + (fx === 'split' ? 0.012 * Math.sin(s.t * 3) * s.power : 0)) * w * a;
      const drop = broken ? (chance(step * 7) - 0.5) * 0.05 * h * a : 0;
      ctx.drawImage(b.red, -w / 2 - far, -h / 2 + drop);
      ctx.drawImage(b.cyan, -w / 2 + far, -h / 2 - drop);
      if (!broken) return still();
      let y0 = 0;
      for (let i = 0; y0 < h; i += 1) {
        const tall = Math.min(h - y0, Math.ceil(h * (0.03 + 0.17 * chance(step * 11 + i))));
        const slip = chance(step * 3 + i) > 0.5 ? (chance(step * 13 + i) - 0.5) * 0.6 * s.hit * a * w : 0;
        ctx.drawImage(whole, 0, y0, w, tall, -w / 2 + slip, y0 - h / 2, w, tall);
        y0 += tall;
      }
      return undefined;
    }
    if (fx === 'pixel') {
      const cells = Math.round(120 / (1 + 9 * Math.min(1.4, s.punch) * a + 1.2 * a));
      b.small ??= sheet(128, 128);
      const g = b.small.getContext('2d');
      const across = Math.max(6, Math.min(120, cells));
      const down = Math.max(6, Math.min(120, Math.round((across * h) / w)));
      g.clearRect(0, 0, 128, 128);
      g.drawImage(whole, 0, 0, across, down);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(b.small, 0, 0, across, down, -w / 2, -h / 2, w, h);
      ctx.imageSmoothingEnabled = true;
      return undefined;
    }
    if (fx === 'echo') {
      const n = few ? 2 : 4;
      const alpha = ctx.globalAlpha;
      for (let i = 0; i < n; i += 1) {
        const at = (s.t * 0.45 + i / n) % 1;
        const size = 1 + at * (0.35 + 0.8 * s.punch) * a;
        ctx.globalAlpha = alpha * (1 - at) * Math.min(1, at * 6) * (0.35 + 0.4 * s.punch);
        ctx.drawImage(whole, (-w / 2) * size, (-h / 2) * size, w * size, h * size);
      }
      ctx.globalAlpha = alpha;
    }
    return still();
  }

  /** A soft copy in the glow color. Drawn small and stretched, so it costs next to nothing. */
  function glowOf(b) {
    if (b.glow?.color === options.logoColor1) return b.glow;
    const size = 160;
    const k = size / Math.max(b.w, b.h);
    const pad = 60;
    const c = sheet(b.w * k + pad * 2, b.h * k + pad * 2);
    const g = c.getContext('2d');
    g.shadowColor = options.logoColor1;
    // The logo itself is drawn far outside, so only its blurred shadow lands on the sheet.
    g.shadowOffsetX = 4000;
    for (const blur of [10, 24, 48]) {
      g.shadowBlur = blur;
      g.drawImage(b.whole, pad - 4000, pad, b.w * k, b.h * k);
    }
    b.glow = { color: options.logoColor1, c, k };
    return b.glow;
  }

  /** Where copy i rests when there are several: spread like the seeds of a sunflower. */
  function home(i, n) {
    if (n === 1) return [0, 0];
    const r = Math.sqrt((i + 0.5) / n);
    const a = i * GOLDEN + 0.6;
    return [Math.cos(a) * r * 0.4 * canvas.width, Math.sin(a) * r * 0.36 * canvas.height];
  }

  function mover(i) {
    movers[i] ??= {
      phase: chance(i * 7 + 3) * 6.283 * (i ? 1 : 0),
      x: (chance(i * 5 + 1) - 0.5) * 0.7, y: (chance(i * 5 + 2) - 0.5) * 0.7, // edges: place, −0.5 to 0.5 of the free room
      dx: chance(i) > 0.5 ? 1 : -1, dy: chance(i + 50) > 0.5 ? 1 : -1,
      vx: 0, vy: 0, jx: 0, jy: 0, turn: 0, vt: 0, // jiggle: a weight on a spring
      hx: 0, hy: 0, seen: -1,
    };
    return movers[i];
  }

  /** Put the pen where logo i is now. b is its drawing; dt real seconds. */
  function place(move, i, b, a, dt, speed) {
    const o = mover(i);
    const s = rhythm;
    const t = s.t + o.phase;
    const unit = Math.min(b.w, b.h);
    let [x, y] = move === 'edges' || move === 'jump' ? [0, 0] : home(i, options.logoCopies);
    let [rot, sx, sy] = [0, 1, 1];
    const fresh = o.seen !== s.count;
    o.seen = s.count;
    if (move === 'hop') {
      const beat = i % 2 ? Math.abs(Math.sin(t * 3)) * s.power * 0.6 : 0;
      const up = Math.min(1.3, s.punch + beat);
      y -= up * unit * 0.28 * a;
      const squash = Math.max(0, 0.25 - up) * 0.5 * a;
      sx = 1 + squash - up * 0.06 * a;
      sy = 1 - squash + up * 0.1 * a;
      y += (squash * b.h) / 2;
    } else if (move === 'jiggle') {
      if (fresh) {
        const n = s.count * 11 + i * 29;
        o.vx += (chance(n) - 0.5) * 9 * s.hit;
        o.vy += (chance(n + 1) - 0.5) * 9 * s.hit;
        o.vt += (chance(n + 2) - 0.5) * 22 * s.hit;
      }
      const step = Math.min(dt, 0.033);
      const pull = 90 * (0.5 + speed / 90);
      o.vx += (-o.jx * pull - o.vx * 3.2) * step;
      o.vy += (-o.jy * pull - o.vy * 3.2) * step;
      o.vt += (-o.turn * pull * 1.3 - o.vt * 2.6) * step;
      o.jx += o.vx * step;
      o.jy += o.vy * step;
      o.turn += o.vt * step;
      const shiver = s.power * 0.02;
      x += (o.jx + Math.sin(t * 9) * shiver) * unit * a;
      y += (o.jy + Math.cos(t * 7.7) * shiver) * unit * a;
      rot = (o.turn * 0.35 + Math.sin(t * 8.3) * shiver * 2) * a;
      sx = 1 + Math.max(-0.3, Math.min(0.3, o.vx * 0.05 * a));
      sy = 2 - sx;
    } else if (move === 'edges') {
      const roomX = Math.max(1, canvas.width - b.w * 0.92);
      const roomY = Math.max(1, canvas.height - b.h * 0.92);
      const go = (0.05 + speed / 260) * (0.4 + 0.6 * a) * (s.power * 0.6 + 0.4 + s.punch * 1.4) * canvas.height * dt * (1 + (i % 4) * 0.12);
      o.x += (o.dx * go) / roomX;
      o.y += (o.dy * go * 0.8) / roomY;
      for (const [axis, dir] of [['x', 'dx'], ['y', 'dy']]) {
        if (Math.abs(o[axis]) > 0.5) {
          o[axis] = Math.sign(o[axis]) * 0.5;
          if (Math.sign(o[dir]) === Math.sign(o[axis])) {
            o[dir] *= -1;
            o.bump = 1;
            o.bumpAxis = axis;
          }
        }
      }
      o.bump = (o.bump ?? 0) * Math.exp(-dt * 7);
      const flat = o.bump * 0.3 * Math.min(1.4, a);
      [sx, sy] = o.bumpAxis === 'x' ? [1 - flat, 1 + flat * 0.6] : [1 + flat * 0.6, 1 - flat];
      x += o.x * roomX;
      y += o.y * roomY;
      rot = Math.sin(t * 1.4) * 0.12 * a;
    } else if (move === 'jump') {
      // A new place every second hit, reached in one springy hop.
      if (fresh && s.count % 2 === 1) {
        o.fromX = o.hx;
        o.fromY = o.hy;
        const n = s.count * 17 + i * 41;
        o.toX = (chance(n) - 0.5) * Math.min(1.5, a);
        o.toY = (chance(n + 1) - 0.5) * Math.min(1.5, a);
        o.since = 0;
      }
      o.since = (o.since ?? 9) + dt;
      const at = Math.min(1, o.since / 0.32);
      const slide = 1 - (1 - at) ** 3;
      o.hx = (o.fromX ?? 0) + ((o.toX ?? 0) - (o.fromX ?? 0)) * slide;
      o.hy = (o.fromY ?? 0) + ((o.toY ?? 0) - (o.fromY ?? 0)) * slide;
      const free = [Math.max(0, canvas.width - b.w), Math.max(0, canvas.height - b.h)];
      x += Math.max(-0.5, Math.min(0.5, o.hx)) * free[0];
      y += Math.max(-0.5, Math.min(0.5, o.hy)) * free[1] - Math.sin(at * Math.PI) * unit * 0.25;
      sy = 1 + Math.sin(at * Math.PI) * 0.2 - (at === 1 ? Math.exp(-(o.since - 0.32) * 7) * 0.22 * Math.cos((o.since - 0.32) * 22) : 0);
      sx = 2 - sy;
    } else if (move === 'punch') {
      sx = sy = 1 + 0.38 * s.punch * a;
      rot = (((s.count + i) % 2 ? 1 : -1) * 0.07 * s.punch) * a;
    } else if (move === 'nod') {
      rot = ((s.count + i) % 2 ? 1 : -1) * 0.24 * s.punch * a;
      y += s.punch * unit * 0.06 * a;
    } else if (move === 'swing') {
      const turn = Math.sin(t * 2) * 0.26 * a * s.power;
      rot = turn;
      x -= Math.sin(turn) * b.h * 0.5;
      y -= (1 - Math.cos(turn)) * b.h * 0.5;
    } else if (move === 'float') {
      x += Math.sin(t * 0.7) * unit * 0.07 * a;
      y += Math.sin(t * 1.1) * unit * 0.09 * a - s.punch * unit * 0.03 * a;
      rot = Math.sin(t * 0.8) * 0.06 * a;
    } else if (move === 'orbit') {
      x += Math.cos(t * 1.2) * unit * 0.36 * a;
      y += Math.sin(t * 1.2) * unit * 0.24 * a;
      sx = sy = 1 + Math.sin(t * 1.2) * 0.16 * Math.min(1.5, a) + 0.1 * s.punch * a;
    } else if (move === 'spin') {
      // Amount sets how much of the turn is seen: from a slight sway to a full flip.
      const turn = Math.cos(t * 1.6);
      sx = 1 - (1 - turn) * Math.min(1, a);
      if (Math.abs(sx) < 0.02) sx = 0.02;
      sy = 1 + 0.08 * s.punch * a;
    } else if (move === 'turn') {
      rot = (t * 0.7 * Math.max(0.1, a) + 0.25 * s.punch * a) % (Math.PI * 2);
    }
    ctx.translate(canvas.width / 2 + x, canvas.height / 2 + y);
    ctx.rotate(rot);
    ctx.scale(sx, sy);
  }

  function show(on) {
    if (shown === on) return;
    shown = on;
    img.style.visibility = on ? 'hidden' : '';
    if (canvas) canvas.style.display = on ? 'block' : 'none';
  }

  function fitCanvas() {
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'logo-fx';
      img.closest('#hero-logo').after(canvas);
      ctx = canvas.getContext('2d');
    }
    // At most about 2000 pixels wide: a logo in motion looks the same, and big screens stay fast.
    const k = Math.min(window.devicePixelRatio || 1, 2, 2000 / Math.max(window.innerWidth, window.innerHeight));
    const w = Math.round(window.innerWidth * k);
    const h = Math.round(window.innerHeight * k);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
  }

  /** Once a frame from main.js. music: { on, values, bands }. scale and opacity: the menu's, in percent. */
  function update(dt, { music, calmNow, scale, opacity }) {
    calm = Boolean(calmNow);
    const visible = !img.classList.contains('is-hidden');
    const look = visible ? getLook() : null;
    let move = options.logoMove === 'auto' ? look?.play?.move ?? 'none' : options.logoMove;
    let fx = options.logoFx === 'auto' ? look?.play?.fx ?? 'none' : options.logoFx;
    if (calm) {
      move = CALM_OVERLAY.logoMove[move] ?? move;
      fx = CALM_OVERLAY.logoFx[fx] ?? fx;
    }
    const n = options.logoCopies;
    if (!visible || !look?.urls.length || (move === 'none' && fx === 'none' && n === 1 && options.logoGlow === 0)) {
      show(false);
      return;
    }
    fitCanvas();
    if (playing !== `${move}|${fx}|${n}`) {
      playing = `${move}|${fx}|${n}`;
      rhythm.restart();
      movers = [];
    }
    const speed = calm ? Math.min(CALM_OVERLAY.speed, options.logoFxSpeed) : options.logoFxSpeed;
    const amount = (calm ? Math.min(CALM_OVERLAY.amount, options.logoFxAmount) : options.logoFxAmount) / 50;
    rhythm.bands = music?.on && !calm ? music.bands : null;
    rhythm.update(Math.min(dt, 0.05), { music, source: calm ? 'off' : options.logoReact, speed, strength: options.logoReactAmount });

    const reach = (scale / 100) * (n > 1 ? (move === 'edges' || move === 'jump' ? 0.62 : 0.8) / Math.sqrt(n) : ROOM[move] ?? (fx === 'none' ? 1 : 0.85));
    const urls = options.logoMix && n > 1 ? look.urls : look.urls.slice(0, 1);
    const bakeKey = `${canvas.width}x${canvas.height}|${reach.toFixed(4)}|${n > 4}|${urls[0]}`;
    if (bakeKey !== bakedFor) {
      bakedFor = bakeKey;
      bakes = new Map();
    }
    const drawings = [];
    for (let i = 0; i < n; i += 1) {
      const b = bake(urls[i % urls.length], reach);
      if (b) drawings.push([i, b]);
    }
    if (!drawings.length) return; // still loading: keep showing what is there
    show(true);
    canvas.style.opacity = String(opacity / 100);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const [i, b] of drawings) {
      ctx.save();
      place(move, i, b, amount, dt, speed);
      if (options.logoGlow > 0) {
        const { c, k } = glowOf(b);
        ctx.globalAlpha = Math.min(1, (options.logoGlow / 100) * (0.35 + 0.75 * rhythm.level + 0.3 * rhythm.punch));
        ctx.drawImage(c, -c.width / k / 2, -c.height / k / 2, c.width / k, c.height / k);
        ctx.globalAlpha = 1;
      }
      drawEffect(b, fx, rhythm, amount, n > 4);
      ctx.restore();
    }
  }

  return {
    setOption,
    update,
    getOptions: () => ({ ...options }),
    setOnMove: (fn) => { onMove = fn; },
    /** For scripts/qa.mjs. */
    get state() {
      return { shown, playing, canvas };
    },
  };
}
