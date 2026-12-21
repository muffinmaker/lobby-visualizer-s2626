// Click effects: a short animation on whatever was just pressed in the menu, the toolbar or the
// phone bar. One listener on the window covers every control, so rows made later work too.
//
// Each effect is drawn on its own small canvas laid over the page (not inside the menu, so the
// menu's scrolling can't cut it off). The canvases and the animation frame exist only while
// something plays: at rest there is nothing in the page and nothing runs.
//
// These are settings of the menu, not of a look: they live in localStorage only, never in
// presets, share links, Randomize or drift.

const STORAGE_KEY = 'lobby-click-effects';
const LAYER_ID = 'click-effects-layer';
const MAX_PLAYING = 6;
const FALLBACK_COLOR = '#8fd3ff';
/** A finger that starts to scroll the menu on a slider is not a press: wait this long to be sure. */
const TOUCH_WAIT_MS = 90;

export const CLICK_EFFECTS = {
  Off: 'off',
  'Glow around the box': 'glow',
  Blink: 'blink',
  Sparkles: 'sparkles',
  'Particle burst': 'burst',
  'Ripple ring': 'ring',
  Shine: 'shine',
  'Running light': 'chase',
  Confetti: 'confetti',
  'Random (a new one each time)': 'random',
};

export const CLICK_COLORS = {
  'Match the section': 'section',
  White: 'white',
  Rainbow: 'rainbow',
  'My color': 'custom',
};

export const CLICK_DEFAULTS = {
  clickEffect: 'glow',
  clickStrength: 50, // how far it reaches
  clickSize: 50, // how big the pieces and lines are
  clickBrightness: 70,
  clickSeconds: 0.5,
  clickCount: 14,
  clickColor: 'section',
  clickCustom: '#ffcc55',
};

const RANGES = { clickStrength: [10, 100], clickSize: [10, 100], clickBrightness: [10, 100], clickSeconds: [0.2, 2], clickCount: [4, 60] };
const PARTICLES = new Set(['sparkles', 'burst', 'confetti']);
const RANDOM_POOL = Object.values(CLICK_EFFECTS).filter((id) => id !== 'off' && id !== 'random');
/** What may play in Calm: nothing that blinks, bursts or races around. */
const CALM_POOL = ['glow', 'shine', 'ring', 'sparkles'];

export const usesParticles = (effect) => PARTICLES.has(effect) || effect === 'random';

/** Strength 50 reaches about one row past the box; each end of the slider is six times less or more. */
const NORMAL_REACH = 22.5;
const REACH_SPAN = 6;
const MAX_REACH = 170;
const reachFor = (strength) => NORMAL_REACH * REACH_SPAN ** ((strength - 50) / 50);
const sizeFor = (size) => 2 ** ((size - 50) / 40);

/** Until 21 Dec 2026 Strength was the brightness and Size the reach: keep what people had chosen. */
function fromOldNames(stored) {
  if ('clickBrightness' in stored) return stored;
  const out = { ...stored, clickBrightness: stored.clickStrength === 50 ? CLICK_DEFAULTS.clickBrightness : stored.clickStrength };
  delete out.clickStrength;
  delete out.clickSize;
  if (Number.isFinite(stored.clickSize)) {
    const reach = 6 + stored.clickSize * 0.55;
    out.clickStrength = Math.round(50 + (50 * Math.log(reach / NORMAL_REACH)) / Math.log(REACH_SPAN));
  }
  return out;
}

export function loadClickSettings() {
  const out = { ...CLICK_DEFAULTS };
  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
  } catch {
    /* unreadable or blocked storage: use the defaults */
  }
  if (!stored || typeof stored !== 'object') return out;
  stored = fromOldNames(stored);
  if (Object.values(CLICK_EFFECTS).includes(stored.clickEffect)) out.clickEffect = stored.clickEffect;
  if (Object.values(CLICK_COLORS).includes(stored.clickColor)) out.clickColor = stored.clickColor;
  if (/^#[0-9a-f]{6}$/i.test(stored.clickCustom)) out.clickCustom = stored.clickCustom;
  for (const [key, [min, max]] of Object.entries(RANGES)) {
    if (Number.isFinite(stored[key])) out[key] = Math.max(min, Math.min(max, stored[key]));
  }
  return out;
}

export function saveClickSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    /* private mode: just don't remember it */
  }
}

// ---------- which box was pressed ----------

const AREAS = '.lil-gui, .phone-show-btn, #welcome-card, .tutorial-panel, .notepad-card';
const PRESSED_ON_DOWN = '.slider, .mixer-fader';
const PRESSED_ON_CLICK = 'button, .drift-toggle, .preset-override, .option-field, .controller.option .widget, '
  + '.controller.color .widget, .controller.boolean, .title.section-title, input[type=checkbox]';

function pressedBox(target, selector) {
  if (!(target instanceof Element) || !target.closest(AREAS)) return null;
  const el = target.closest(selector);
  if (!el || el.disabled || el.closest('.controller.disabled')) return null;
  return el;
}

// ---------- drawing ----------
// Every effect draws from the time alone (t runs 0 → 1), so a slow frame just skips ahead.
// (0, 0) is the box's top left corner; w × h its size; reach is how far the effect may go outside it.

const TAU = Math.PI * 2;
const easeOut = (t) => 1 - (1 - t) ** 3;
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

function boxPath(ctx, w, h, radius, grow = 0) {
  ctx.beginPath();
  ctx.roundRect(-grow, -grow, w + grow * 2, h + grow * 2, Math.max(0, radius + grow));
}

/** Light around the edge. Clipped to the outside so the label stays readable. */
function drawGlow(ctx, fx, level) {
  const { w, h, radius, reach, power, pad } = fx;
  if (level <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(-pad, -pad, w + pad * 2, h + pad * 2);
  ctx.roundRect(0, 0, w, h, radius);
  ctx.clip('evenodd');
  ctx.shadowColor = fx.color(0.5);
  ctx.shadowBlur = reach * fx.dpr;
  ctx.fillStyle = fx.boxPaint;
  ctx.globalAlpha = level * power;
  boxPath(ctx, w, h, radius);
  // The wider the light spreads the thinner it gets, so a far-reaching glow is laid on more often.
  for (let i = 0; i < 2 + Math.min(4, Math.round(reach / 35)); i += 1) ctx.fill();
  if (reach > 40) {
    ctx.shadowBlur = 24 * fx.dpr; // and it keeps a bright core at the box
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = level * Math.min(1, power + 0.25);
  ctx.strokeStyle = fx.boxPaint;
  ctx.lineWidth = 1.5 * fx.pieces;
  boxPath(ctx, w, h, radius);
  ctx.stroke();
}

function drawStar(ctx, x, y, r, turn) {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const a = turn + (i * TAU) / 8;
    const d = i % 2 ? r * 0.34 : r;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.fill();
}

const DRAW = {
  glow(ctx, fx, t) {
    // Calm and reduced motion fade in as well as out; otherwise it is there at once.
    const rise = fx.gentle ? 0.35 : 0.06;
    drawGlow(ctx, fx, t < rise ? smooth(t / rise) : 1 - smooth((t - rise) / (1 - rise)));
  },

  blink(ctx, fx, t) {
    // One blink per 0.3 s, three at the most: never more than three flashes in a second.
    const blinks = Math.max(1, Math.min(3, Math.round(fx.ms / 300)));
    const level = Math.sin(((t * blinks) % 1) * Math.PI) ** 2;
    ctx.globalAlpha = level * fx.power * 0.6;
    ctx.fillStyle = fx.boxPaint;
    boxPath(ctx, fx.w, fx.h, fx.radius);
    ctx.fill();
    drawGlow(ctx, fx, level * 0.7);
  },

  sparkles(ctx, fx, t) {
    for (const p of fx.parts) {
      const life = clamp01((t - p.delay * 0.5) / 0.5);
      if (life <= 0 || life >= 1) continue;
      // Spread around the edge of the box, each twinkling once while it drifts up a little.
      const x = p.edgeX * fx.w + p.outX * fx.reach * 0.8;
      const y = p.edgeY * fx.h + p.outY * fx.reach * 0.8 - life * fx.reach * 0.3;
      const level = Math.sin(life * Math.PI);
      ctx.globalAlpha = level * Math.min(1, fx.power + 0.3);
      ctx.fillStyle = p.color;
      drawStar(ctx, x, y, (3 + p.size * 5) * fx.scale * fx.pieces * level, p.turn + (fx.gentle ? 0 : life));
    }
  },

  burst(ctx, fx, t) {
    const gone = easeOut(t);
    for (const p of fx.parts) {
      const d = gone * (0.35 + p.size * 0.65);
      const x = fx.px + Math.cos(p.angle) * d * fx.reach * 1.3;
      const y = fx.py + Math.sin(p.angle) * d * fx.reach + t * t * fx.reach * 0.25;
      ctx.globalAlpha = (1 - t) * Math.min(1, fx.power + 0.3);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(x, y, (1 + p.delay * 2) * fx.scale * fx.pieces * (1 - t * 0.6), 0, TAU);
      ctx.fill();
    }
  },

  confetti(ctx, fx, t) {
    for (const p of fx.parts) {
      const out = easeOut(t);
      const x = fx.px + Math.cos(p.angle) * out * fx.reach * (0.4 + p.size * 0.8);
      const y = fx.py - Math.abs(Math.sin(p.angle)) * out * fx.reach * 0.9 + t * t * fx.reach * (0.9 + p.delay * 0.6);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.turn + t * p.spin);
      ctx.scale(1, Math.cos(p.turn + t * p.spin * 1.7));
      ctx.globalAlpha = (1 - t ** 3) * Math.min(1, fx.power + 0.35);
      ctx.fillStyle = p.color;
      const unit = fx.scale * fx.pieces;
      ctx.fillRect(-2.5 * unit, -1.5 * unit, 5 * unit, 3 * unit);
      ctx.restore();
    }
  },

  ring(ctx, fx, t) {
    // Rounded rings that follow the shape of the box and widen away from it.
    for (const start of [0, 0.22]) {
      const life = clamp01((t - start) / (1 - start));
      if (life <= 0 || life >= 1) continue;
      ctx.globalAlpha = (1 - life) * fx.power * (start ? 0.55 : 1);
      ctx.strokeStyle = fx.boxPaint;
      ctx.lineWidth = (2.5 - life * 1.5) * fx.scale * fx.pieces;
      boxPath(ctx, fx.w, fx.h, fx.radius, easeOut(life) * fx.reach * 0.85);
      ctx.stroke();
    }
  },

  shine(ctx, fx, t) {
    // A soft band of light that crosses the box once.
    const { w, h } = fx;
    const band = Math.max(h, w * 0.25);
    const middle = -band + smooth(t) * (w + band * 2);
    ctx.save();
    boxPath(ctx, w, h, fx.radius);
    ctx.clip();
    ctx.fillStyle = fx.boxPaint;
    const slices = 24;
    for (let i = 0; i < slices; i += 1) {
      const u = (i + 0.5) / slices;
      ctx.globalAlpha = Math.sin(u * Math.PI) ** 2 * fx.power * 0.75;
      const x = middle + (u - 0.5) * band * 2;
      const step = (band * 2) / slices;
      ctx.beginPath();
      ctx.moveTo(x + h * 0.3, 0);
      ctx.lineTo(x + h * 0.3 + step, 0);
      ctx.lineTo(x - h * 0.3 + step, h);
      ctx.lineTo(x - h * 0.3, h);
      ctx.fill();
    }
    ctx.restore();
    drawGlow(ctx, fx, Math.sin(t * Math.PI) * 0.45);
  },

  chase(ctx, fx, t) {
    // Two lights run around the edge in opposite places, each with a fading tail.
    // With more reach they spiral away from the box while they run.
    const { w, h } = fx;
    const out = Math.max(0, fx.reach - 12 * fx.scale) * 0.6 * smooth(t);
    const length = 2 * (w + h + out * 4);
    const fade = Math.min(1, (1 - t) * 4);
    ctx.strokeStyle = fx.boxPaint;
    ctx.shadowColor = fx.color(0.5);
    ctx.shadowBlur = fx.reach * 0.5 * fx.dpr;
    ctx.lineWidth = 2 * fx.scale * fx.pieces;
    for (let i = 5; i >= 0; i -= 1) {
      ctx.globalAlpha = fade * Math.min(1, fx.power + 0.2) * (1 - i / 6);
      ctx.setLineDash([length * 0.03, length * 0.47]); // the pieces of the tail join end to end
      ctx.lineDashOffset = -length * (smooth(t) - i * 0.03);
      boxPath(ctx, w, h, fx.radius, out);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.shadowBlur = 0;
  },
};

/** How far each effect draws past the box, as a share of its reach (sets the canvas size). */
const REACH = { glow: 1.6, blink: 1.6, sparkles: 1.3, burst: 1.5, confetti: 1.7, ring: 1.1, shine: 1.6, chase: 1.6 };

// ---------- playing ----------

/**
 * @param {object} opts
 * @param {() => boolean} opts.isCalm  true while Calm is on: no blinking or flashing then
 */
export function createClickEffects({ isCalm = () => false } = {}) {
  const settings = loadClickSettings();
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let layer = null;
  let playing = [];
  let frame = 0;
  let touchTimer = 0;
  let stopWaiting = () => {};
  let lastRandom = '';
  let lastPlay = { el: null, at: 0 };

  function pickEffect() {
    let effect = settings.clickEffect;
    if (effect === 'off') return null;
    if (reduced?.matches) return 'glow'; // no movement at all: just a soft fade
    const calm = isCalm();
    if (effect === 'random') {
      const pool = (calm ? CALM_POOL : RANDOM_POOL).filter((id) => id !== lastRandom);
      effect = pool[Math.floor(Math.random() * pool.length)];
      lastRandom = effect;
      return effect;
    }
    return calm && !CALM_POOL.includes(effect) ? 'glow' : effect;
  }

  function colorPicker(el) {
    if (settings.clickColor === 'rainbow') {
      const start = Math.random() * 360;
      return (u) => `hsl(${Math.round(start + u * 360) % 360} 95% 66%)`;
    }
    let color = '#ffffff';
    if (settings.clickColor === 'custom') color = settings.clickCustom;
    else if (settings.clickColor === 'section') {
      color = getComputedStyle(el).getPropertyValue('--accent').trim() || FALLBACK_COLOR;
    }
    return () => color;
  }

  /** Play the chosen effect on an element now. (x, y) is where it was pressed; the middle if left out. */
  function play(el, x, y) {
    if (!el?.isConnected || document.hidden) return;
    const effect = pickEffect();
    if (!effect) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2 || (el.checkVisibility && !el.checkVisibility({ visibilityProperty: true }))) return;
    // A click on a switch's name is followed by the browser's own click on its box: one press, one effect.
    const now = window.performance.now();
    if (lastPlay.el === el && now - lastPlay.at < 40) return;
    const gentle = Boolean(reduced?.matches) || isCalm();
    const already = playing.find((fx) => fx.el === el);
    // Quick clicks in Calm let the glow finish instead of restarting it, which would flicker.
    if (already && gentle) return;
    if (already) drop(already);
    while (playing.length >= MAX_PLAYING) drop(playing[0]);
    lastPlay = { el, at: now };

    const scale = Math.max(0.85, Math.min(2.2, Math.min(rect.width, rect.height) / 24));
    // Calm keeps it close to the box.
    const reach = Math.min(MAX_REACH, reachFor(Math.min(settings.clickStrength, gentle ? 65 : 100)) * scale);
    // Pieces that fly far are a little bigger, or they would be lost out there.
    const pieces = sizeFor(settings.clickSize) * Math.max(1, reach / (NORMAL_REACH * scale)) ** 0.35;
    const pad = Math.ceil(reach * REACH[effect] + 8 * scale * pieces);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil((rect.width + pad * 2) * dpr);
    canvas.height = Math.ceil((rect.height + pad * 2) * dpr);
    canvas.style.cssText = `position:absolute;left:0;top:0;width:${rect.width + pad * 2}px;height:${rect.height + pad * 2}px`;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const color = colorPicker(el);
    let boxPaint = color(0.5);
    if (settings.clickColor === 'rainbow') {
      // Along the longer side, and a little past the box so rings outside it are colored too.
      boxPaint = rect.width >= rect.height
        ? ctx.createLinearGradient(-reach, 0, rect.width + reach, 0)
        : ctx.createLinearGradient(0, -reach, 0, rect.height + reach);
      for (let i = 0; i <= 6; i += 1) boxPaint.addColorStop(i / 6, color(i / 6));
    }
    const count = PARTICLES.has(effect) ? Math.round(settings.clickCount * (gentle ? 0.6 : 1)) : 0;
    const parts = Array.from({ length: count }, (_, i) => {
      const u = (i + Math.random() * 0.8) / count;
      // Walk around the edge of the box so sparkles are spread evenly, not clumped.
      let along = u * (rect.width + rect.height) * 2;
      let edge = [0, 0, 0, 0];
      if (along < rect.width) edge = [along / rect.width, 0, 0, -1];
      else if ((along -= rect.width) < rect.height) edge = [1, along / rect.height, 1, 0];
      else if ((along -= rect.height) < rect.width) edge = [1 - along / rect.width, 1, 0, 1];
      else edge = [0, 1 - (along - rect.width) / rect.height, -1, 0];
      const out = Math.random();
      return {
        angle: u * TAU,
        delay: Math.random(),
        size: Math.random(),
        turn: Math.random() * TAU,
        spin: (Math.random() - 0.5) * 14,
        edgeX: edge[0],
        edgeY: edge[1],
        outX: edge[2] * out,
        outY: edge[3] * out,
        // Some particles are white so one color still sparkles.
        color: settings.clickColor !== 'rainbow' && i % 4 === 3 ? '#ffffff' : color(u),
      };
    });
    const inBox = (value, start, size) => Math.max(0, Math.min(size, value - start));
    const fx = {
      el, effect, canvas, ctx, parts, color, boxPaint, dpr, scale, pieces, reach, pad, gentle,
      home: el.closest('.lil-gui.root'),
      left: rect.left,
      top: rect.top,
      w: rect.width,
      h: rect.height,
      px: x === undefined ? rect.width / 2 : inBox(x, rect.left, rect.width),
      py: y === undefined ? rect.height / 2 : inBox(y, rect.top, rect.height),
      radius: Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 3, rect.height / 2),
      power: settings.clickBrightness / 100 * (gentle ? 0.8 : 1),
      ms: Math.max(gentle ? 600 : 0, settings.clickSeconds * 1000),
      began: 0,
    };
    if (!layer) {
      layer = document.createElement('div');
      layer.id = LAYER_ID;
      layer.setAttribute('aria-hidden', 'true');
      layer.style.cssText = 'position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:90;contain:strict';
      document.body.append(layer);
    }
    place(fx);
    layer.append(canvas);
    playing.push(fx);
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function place(fx) {
    fx.canvas.style.transform = `translate(${fx.left - fx.pad}px, ${fx.top - fx.pad}px)`;
  }

  /** Stay on the box while the menu scrolls or folds. False when the box is gone or scrolled away. */
  function follow(fx) {
    // A section that is folding shut takes its rows with it.
    if (!fx.el.isConnected || fx.el.closest('.lil-gui.closed > .children')) return false;
    const rect = fx.el.getBoundingClientRect();
    if (!rect.width) return false;
    const middle = rect.top + rect.height / 2;
    const home = fx.home?.getBoundingClientRect();
    if (home && (middle < home.top || middle > home.bottom)) return false;
    if (rect.left !== fx.left || rect.top !== fx.top) {
      fx.left = rect.left;
      fx.top = rect.top;
      place(fx);
    }
    return true;
  }

  function drop(fx) {
    fx.canvas.remove();
    playing = playing.filter((other) => other !== fx);
    if (playing.length) return;
    layer?.remove();
    layer = null;
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function tick(now) {
    frame = 0;
    for (const fx of [...playing]) {
      if (!fx.began) fx.began = now;
      const t = (now - fx.began) / fx.ms;
      // Loose particles may finish where they are; light on a box that is gone goes with it.
      if (t >= 1 || (!follow(fx) && !PARTICLES.has(fx.effect))) {
        drop(fx);
        continue;
      }
      const { ctx, dpr, pad, canvas } = fx;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(dpr, 0, 0, dpr, pad * dpr, pad * dpr);
      DRAW[fx.effect](ctx, fx, t);
    }
    if (playing.length && !frame) frame = requestAnimationFrame(tick);
  }

  /** Stop what is playing on an element or inside it (all of it when no element is given). */
  function cancel(el) {
    for (const fx of [...playing]) if (!el || el.contains(fx.el)) drop(fx);
  }

  // ---------- the one listener ----------
  // Capture phase, because many menu buttons stop their events from travelling further.

  function onDown(event) {
    if (settings.clickEffect === 'off' || event.button > 0) return;
    const el = pressedBox(event.target, PRESSED_ON_DOWN);
    if (!el) return;
    const { clientX, clientY } = event;
    stopWaiting();
    if (event.pointerType === 'touch' && el.matches('.slider')) {
      const onMove = (move) => {
        if (Math.abs(move.clientY - clientY) > 6) stopWaiting();
      };
      touchTimer = setTimeout(() => {
        stopWaiting();
        play(el, clientX, clientY);
      }, TOUCH_WAIT_MS);
      stopWaiting = () => {
        clearTimeout(touchTimer);
        window.removeEventListener('pointermove', onMove, true);
      };
      window.addEventListener('pointermove', onMove, true);
    } else {
      play(el, clientX, clientY);
    }
  }

  const onCancel = () => stopWaiting();

  function onClick(event) {
    if (settings.clickEffect === 'off') return;
    const el = pressedBox(event.target, PRESSED_ON_CLICK);
    if (!el || el.closest(PRESSED_ON_DOWN)) return;
    // The box inside a switch, a drift square or a lock counts as its whole row or label.
    const box = el.matches('input') ? el.closest('.controller.boolean, .drift-toggle, .preset-override') ?? el : el;
    // Keys and scripts press without a pointer position (detail 0): play from the middle.
    if (event.detail === 0) play(box);
    else play(box, event.clientX, event.clientY);
  }

  window.addEventListener('pointerdown', onDown, true);
  window.addEventListener('pointercancel', onCancel, true);
  window.addEventListener('click', onClick, true);

  /** The toolbar has its own flash. It steps aside while a click effect is chosen, so there is only one. */
  function apply() {
    document.documentElement.classList.toggle('click-effects-on', settings.clickEffect !== 'off');
    if (settings.clickEffect === 'off') cancel();
  }
  apply();

  return {
    settings,
    play,
    cancel,
    /** Call after changing `settings`. */
    save() {
      saveClickSettings(settings);
      apply();
    },
    get playing() {
      return playing.length;
    },
    get nowPlaying() {
      return playing.map((fx) => fx.effect);
    },
    /** True when nothing plays, nothing is scheduled and nothing is left in the page (for QA). */
    get idle() {
      return !playing.length && !frame && !layer && !document.getElementById(LAYER_ID);
    },
    destroy() {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('pointercancel', onCancel, true);
      window.removeEventListener('click', onClick, true);
      stopWaiting();
      cancel();
      document.documentElement.classList.remove('click-effects-on');
    },
  };
}
