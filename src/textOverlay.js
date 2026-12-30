import { CALM_OVERLAY } from './calmMode.js';
import { REACT_CHOICES, Rhythm } from './rhythm.js';
import { chance, makePiece, pieceMove } from './pieceMoves.js';
import { LETTER_SHAPES, TEXT_SHAPES, shapeText } from './textShapes.js';
import { paintHalo } from './textHalo.js';
import { MOVING_LOOKS, PAINTED_LOOKS, TEXT_LOOKS, TEXT_STYLE_CHOICES } from './textLooks.js';

const ENABLED_KEY = 'lobby-viz-text-enabled';
const CONTENT_KEY = 'lobby-viz-text-content';
const SIZE_KEY = 'lobby-viz-text-size';
const OPACITY_KEY = 'lobby-viz-text-opacity';
const COLOR_KEY = 'lobby-viz-text-color';
const POSITION_KEY = 'lobby-viz-text-position';
const AUTOFIT_KEY = 'lobby-viz-text-autofit';
const LINE_HEIGHT_KEY = 'lobby-viz-text-line-height';
const FONT_KEY = 'lobby-viz-text-font';
const EFFECT_KEY = 'lobby-viz-text-effect';
const EFFECT_SPEED_KEY = 'lobby-viz-text-effect-speed';
const DRIFT_KEY = 'lobby-viz-text-drift';
const DRIFT_SPEED_KEY = 'lobby-viz-text-drift-speed';
const DRIFT_DIRECTION_KEY = 'lobby-viz-text-drift-direction';
const TRACKING_KEY = 'lobby-viz-text-tracking';
const STROKE_KEY = 'lobby-viz-text-stroke';
const ALIGN_KEY = 'lobby-viz-text-align';
const EFFECT_AMOUNT_KEY = 'lobby-viz-text-effect-amount';
const SHADOW_KEY = 'lobby-viz-text-shadow';
const CAPS_KEY = 'lobby-viz-text-caps';

export const TEXT_SIZE_MIN = 40;
export const TEXT_SIZE_MAX = 1200;

export const TEXT_FONTS = {
  System: 'system-ui, -apple-system, sans-serif',
  Sans: 'Arial, Helvetica, sans-serif',
  Serif: 'Georgia, serif',
  Times: '"Times New Roman", Times, serif',
  Palatino: 'Palatino, "Palatino Linotype", serif',
  Mono: '"Courier New", Courier, monospace',
  Verdana: 'Verdana, Geneva, sans-serif',
  Trebuchet: '"Trebuchet MS", sans-serif',
  Impact: 'Impact, Haettenschweiler, sans-serif',
  Hand: '"Comic Sans MS", "Segoe Print", cursive',
  Avenir: '"Avenir Next", Avenir, "Segoe UI", sans-serif',
  Futura: 'Futura, "Century Gothic", sans-serif',
  Rounded: 'ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", sans-serif',
  Condensed: '"Avenir Next Condensed", "Arial Narrow", sans-serif',
  Didot: 'Didot, "Bodoni MT", "Bodoni 72", serif',
  Typewriter: '"American Typewriter", Rockwell, "Courier New", serif',
  Copperplate: 'Copperplate, "Copperplate Gothic Light", fantasy',
  Marker: '"Marker Felt", "Segoe Print", cursive',
  Script: '"Snell Roundhand", "Brush Script MT", "Segoe Script", cursive',
};

export const TEXT_COLORS = {
  White: 'white',
  Black: 'black',
  'Color 1': 'custom',
  'Gradient (1 to 2)': 'gradient',
  Rainbow: 'rainbow',
};

/** Choices for the outline, glow and box. "Color 1" and "Color 2" are the two pickers in the menu. */
const ACCENT_COLORS = { White: 'white', Black: 'black', 'Color 1': 'color1', 'Color 2': 'color2' };

export const TEXT_EFFECTS = {
  None: 'none',
  Scale: 'scale',
  Wobble: 'wobble',
  Rotate: 'rotate',
  Pulse: 'pulse',
  Bounce: 'bounce',
  Shake: 'shake',
  Fade: 'fade',
  Wave: 'wave',
  Skew: 'skew',
  Orbit: 'orbit',
  Glitch: 'glitch',
  Swing: 'swing',
  Float: 'float',
  'Neon flicker': 'flicker',
  'Letter wave': 'letterwave',
  Typewriter: 'typewriter',
  'Ticker (scroll across)': 'ticker',
  'Shatter (breaks and mends)': 'shatter',
  'Jiggle (jelly letters)': 'jiggle',
  'Equalizer letters': 'equalizer',
  'Dancing letters': 'dance',
  'Flip letters': 'flip',
  'Whirl apart': 'whirl',
  'Falling letters': 'fall',
  'Ripple letters': 'ripple',
  'Nervous letters': 'nervous',
  'Digital glitch': 'digital',
  'Scramble (secret code)': 'scramble',
  'Zoom punch': 'punch',
  'Echo trail': 'echo',
};

/** Animations that move each letter by itself (src/pieceMoves.js has most of them). */
const LETTER_EFFECTS = new Set(['letterwave', 'typewriter', 'shatter', 'jiggle', 'equalizer', 'dance', 'flip', 'whirl', 'fall', 'ripple', 'nervous', 'scramble']);
/** Animations that don't wait for the hits of the rhythm. */
const OWN_CLOCK = new Set(['bounce', 'glitch', 'flicker', 'typewriter']);
/** Animations made with copies of the text. */
const GHOSTS = { digital: 7, echo: 4 };
/** Longer texts keep whole letters: hundreds of splinters would make a phone stutter. */
const MOST_SHATTERED = 60;
/** Glow color of the looks that don't use Text color. */
const LOOK_GLOW = { chrome: '#bcd7ff', gold: '#ffca4a', fire: '#ff7a1a', ice: '#7fd0ff', holo: '#c9a2ff', sunset: '#ff5f7a' };
const SCRAMBLE_SIGNS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#%&@$+=?';

export const TEXT_DRIFT_DIRECTIONS = {
  Right: 'right',
  Left: 'left',
  Up: 'up',
  Down: 'down',
  Diagonal: 'diagonal',
  Wander: 'wander',
  'Bounce off edges': 'bounce',
};

export const TEXT_POSITIONS = {
  Top: 'top',
  Center: 'center',
  Bottom: 'bottom',
};

export const TEXT_ALIGNS = {
  Left: 'left',
  Center: 'center',
  Right: 'right',
};

/**
 * Newer text settings, described in one table: the menu, the saved values and the reset button
 * all read from here, so adding a setting means adding one line (and using it below).
 * Sliders have min/max, dropdowns have choices, switches are true/false, pickers are colors.
 */
export const TEXT_OPTIONS = {
  textStyle: { group: 'top', label: 'Ready-made style', value: 'none', choices: TEXT_STYLE_CHOICES, help: 'One click sets the font, look, shape, animation and music for you. Change anything afterwards. None goes back to plain text. Your words, size and position stay.' },
  textLook: { group: 'main', label: 'Look', value: 'none', choices: TEXT_LOOKS, help: 'What the letters are made of. Plain uses Text color. Neon, 3D block, Comic, Candy stripes and Sound meter use Color 1 and Color 2.' },
  textColor1: { group: 'main', label: 'Color 1', value: '#ffd166', color: true, help: 'Used when a color choice says Color 1, and as the start of the gradient.' },
  textColor2: { group: 'main', label: 'Color 2', value: '#ff4fa3', color: true, help: 'Used when a color choice says Color 2, and as the end of the gradient.' },
  textWeight: { group: 'letters', label: 'Thickness', value: 600, min: 100, max: 900, step: 100, help: 'Thin to heavy letters. Some fonts only have a normal and a bold version.' },
  textItalic: { group: 'letters', label: 'Italic', value: false, help: 'Slants the letters.' },
  textOutlineColor: { group: 'style', label: 'Outline color', value: 'auto', choices: { Auto: 'auto', ...ACCENT_COLORS }, help: 'Auto picks black or white, whichever stands out. Needs Outline above 0.' },
  textGlow: { group: 'style', label: 'Glow', value: 0, min: 0, max: 100, step: 1, help: 'A neon halo around the letters. 0 is off.' },
  textGlowColor: { group: 'style', label: 'Glow color', value: 'match', choices: { 'Match text': 'match', ...ACCENT_COLORS }, help: 'Color of the halo. Needs Glow above 0.' },
  textBox: { group: 'style', label: 'Background box', value: 0, min: 0, max: 100, step: 1, help: 'A panel behind the text so it stays readable on a busy picture. 0 is off, 100 is solid.' },
  textBoxColor: { group: 'style', label: 'Box color', value: 'black', choices: ACCENT_COLORS, help: 'Color of the panel. Needs Background box above 0.' },
  textBoxRound: { group: 'style', label: 'Box corners', value: 30, min: 0, max: 100, step: 1, help: '0 is square, 100 is fully rounded. Needs Background box above 0.' },
  textX: { group: 'place', label: 'Move left / right', value: 50, min: 0, max: 100, step: 1, help: 'Nudges the text sideways. 50 leaves it where Position and Align put it.' },
  textY: { group: 'place', label: 'Move up / down', value: 50, min: 0, max: 100, step: 1, help: 'Nudges the text up (higher) or down (lower). 50 leaves it where Position put it.' },
  textWidth: { group: 'place', label: 'Line width %', value: 100, min: 20, max: 200, step: 1, help: 'How wide a line can get before it wraps. Lower makes a narrow column.' },
  textTilt: { group: 'place', label: 'Tilt', value: 50, min: 0, max: 100, step: 1, help: 'Turns the text. 50 is straight, the ends are 45 degrees.' },
  textShape: { group: 'place', label: 'Shape', value: 'none', choices: TEXT_SHAPES, help: 'Bends the line of text along a shape. Very long texts (over 600 letters) stay straight.' },
  textShapeAmount: { group: 'place', label: 'Shape amount', value: 50, min: 0, max: 100, step: 1, help: 'How strong the bend is. For Circle: how wide the ring is. Needs a Shape.' },
  textReact: { group: 'music', label: 'Animation follows', value: 'off', choices: REACT_CHOICES, help: 'Which part of the music drives the Animation. Needs Music Mode (in Music & Sound) to be on; without music the text keeps its own time.' },
  textReactAmount: { group: 'music', label: 'Music strength', value: 70, min: 0, max: 100, step: 1, help: 'Low: the animation hardly cares about the music. High: quiet music makes it stand still, loud music makes it wild. Needs Animation follows.' },
  textMusicGlow: { group: 'music', label: 'Glow with the music', value: 0, min: 0, max: 100, step: 1, help: 'The halo flares up when the music gets loud. 0 is off. The color is Glow color.' },
  textMusicColor: { group: 'music', label: 'Color with the music', value: 0, min: 0, max: 100, step: 1, help: 'The music turns the colors around. White and black text have no color to turn. 0 is off.' },
  textBeat: { group: 'music', label: 'Jump to the beat', value: 0, min: 0, max: 100, step: 1, help: 'The text grows on each beat. Needs Listen to music to be on. Calm turns it off.' },
  textCycle: { group: 'messages', label: 'Rotate messages', value: false, help: 'Shows one message at a time. In the notepad, put --- on its own line between messages.' },
  textCycleSeconds: { group: 'messages', label: 'Seconds each', value: 8, min: 2, max: 120, step: 1, help: 'How long each message stays before the next one fades in.' },
};

/** Starting values of the older text settings, for the section's reset button. */
export const TEXT_DEFAULTS = {
  textFont: 'System', textSize: 100, textOpacity: 100, textColor: 'white', textPosition: 'center',
  textAutoFit: true, textLineHeight: 135, textEffect: 'none', textEffectSpeed: 45, textEffectAmount: 70,
  textDrift: false, textDriftSpeed: 30, textDriftDirection: 'right', textTracking: 40, textStroke: 0,
  textAlign: 'center', textShadow: 0, textCaps: false,
  ...Object.fromEntries(Object.entries(TEXT_OPTIONS).map(([key, spec]) => [key, spec.value])),
};

function cleanOption(key, value) {
  const spec = TEXT_OPTIONS[key];
  if (spec.color) return /^#[0-9a-f]{6}$/i.test(value) ? value : spec.value;
  if (spec.choices) return Object.values(spec.choices).includes(value) ? value : spec.value;
  if (typeof spec.value === 'boolean') return Boolean(value);
  const n = Number(value);
  return Number.isFinite(n) ? Math.max(spec.min, Math.min(spec.max, n)) : spec.value;
}

const OPTIONS_KEY = 'lobby-viz-text-options';

function loadOptions() {
  let stored = {};
  try {
    stored = JSON.parse(localStorage.getItem(OPTIONS_KEY)) || {};
  } catch {
    /* ignore */
  }
  return Object.fromEntries(
    Object.entries(TEXT_OPTIONS).map(([key, spec]) => [key, key in stored ? cleanOption(key, stored[key]) : spec.value]),
  );
}

function saveOptions(options) {
  try {
    localStorage.setItem(OPTIONS_KEY, JSON.stringify(options));
  } catch {
    /* ignore */
  }
}

export function loadStoredTextEnabled() {
  try {
    return localStorage.getItem(ENABLED_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveTextEnabled(enabled) {
  try {
    localStorage.setItem(ENABLED_KEY, enabled ? '1' : '0');
  } catch {
    /* ignore */
  }
}

export function loadStoredTextContent() {
  try {
    return localStorage.getItem(CONTENT_KEY) ?? '';
  } catch {
    return '';
  }
}

export function saveTextContent(text) {
  try {
    localStorage.setItem(CONTENT_KEY, text);
  } catch {
    /* ignore */
  }
}

export function loadStoredTextSize() {
  try {
    const raw = localStorage.getItem(SIZE_KEY);
    if (raw == null) return 100;
    const n = Number(raw);
    return Number.isFinite(n) ? Math.max(TEXT_SIZE_MIN, Math.min(TEXT_SIZE_MAX, n)) : 100;
  } catch {
    return 100;
  }
}

export function saveTextSize(size) {
  try {
    localStorage.setItem(SIZE_KEY, String(size));
  } catch {
    /* ignore */
  }
}

export function loadStoredTextOpacity() {
  try {
    const raw = localStorage.getItem(OPACITY_KEY);
    if (raw == null) return 100;
    const n = Number(raw);
    return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 100;
  } catch {
    return 100;
  }
}

export function saveTextOpacity(opacity) {
  try {
    localStorage.setItem(OPACITY_KEY, String(opacity));
  } catch {
    /* ignore */
  }
}

export function loadStoredTextColor() {
  return loadEnum(COLOR_KEY, Object.values(TEXT_COLORS), 'white');
}

export function saveTextColor(color) {
  try {
    localStorage.setItem(COLOR_KEY, color);
  } catch {
    /* ignore */
  }
}

export function loadStoredTextPosition() {
  try {
    const v = localStorage.getItem(POSITION_KEY);
    return v === 'top' || v === 'bottom' ? v : 'center';
  } catch {
    return 'center';
  }
}

export function saveTextPosition(position) {
  try {
    localStorage.setItem(POSITION_KEY, position);
  } catch {
    /* ignore */
  }
}

export function loadStoredTextAutoFit() {
  try {
    return localStorage.getItem(AUTOFIT_KEY) !== '0';
  } catch {
    return true;
  }
}

export function saveTextAutoFit(enabled) {
  try {
    localStorage.setItem(AUTOFIT_KEY, enabled ? '1' : '0');
  } catch {
    /* ignore */
  }
}

export function loadStoredTextFont() {
  try {
    const stored = localStorage.getItem(FONT_KEY);
    return stored && TEXT_FONTS[stored] ? stored : 'System';
  } catch {
    return 'System';
  }
}

export function saveTextFont(font) {
  try {
    localStorage.setItem(FONT_KEY, TEXT_FONTS[font] ? font : 'System');
  } catch {
    /* ignore */
  }
}

function loadEnum(key, allowed, fallback) {
  try {
    const value = localStorage.getItem(key);
    return allowed.includes(value) ? value : fallback;
  } catch {
    return fallback;
  }
}

export function loadStoredTextEffect() {
  return loadEnum(EFFECT_KEY, Object.values(TEXT_EFFECTS), 'none');
}

export function saveTextEffect(effect) {
  const next = Object.values(TEXT_EFFECTS).includes(effect) ? effect : 'none';
  try {
    localStorage.setItem(EFFECT_KEY, next);
  } catch {
    /* ignore */
  }
}

export function loadStoredTextEffectSpeed() {
  return loadPercent(EFFECT_SPEED_KEY, 45);
}

export function saveTextEffectSpeed(speed) {
  try {
    localStorage.setItem(EFFECT_SPEED_KEY, String(speed));
  } catch {
    /* ignore */
  }
}

export function loadStoredTextDrift() {
  try {
    return localStorage.getItem(DRIFT_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveTextDrift(enabled) {
  try {
    localStorage.setItem(DRIFT_KEY, enabled ? '1' : '0');
  } catch {
    /* ignore */
  }
}

export function loadStoredTextDriftSpeed() {
  return loadPercent(DRIFT_SPEED_KEY, 30);
}

export function saveTextDriftSpeed(speed) {
  try {
    localStorage.setItem(DRIFT_SPEED_KEY, String(speed));
  } catch {
    /* ignore */
  }
}

function loadPercent(key, fallback, min = 0, max = 100) {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    const n = Number(raw);
    return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback;
  } catch {
    return fallback;
  }
}

export function loadStoredTextTracking() {
  return loadPercent(TRACKING_KEY, 40);
}

export function saveTextTracking(value) {
  try { localStorage.setItem(TRACKING_KEY, String(value)); } catch { /* ignore */ }
}

export function loadStoredTextStroke() {
  return loadPercent(STROKE_KEY, 0);
}

export function saveTextStroke(value) {
  try { localStorage.setItem(STROKE_KEY, String(value)); } catch { /* ignore */ }
}

export function loadStoredTextAlign() {
  try {
    const raw = localStorage.getItem(ALIGN_KEY);
    return raw === 'left' || raw === 'right' ? raw : 'center';
  } catch {
    return 'center';
  }
}

export function saveTextAlign(value) {
  try { localStorage.setItem(ALIGN_KEY, value); } catch { /* ignore */ }
}

export function loadStoredTextShadow() {
  return loadPercent(SHADOW_KEY, 0);
}

export function saveTextShadow(value) {
  try { localStorage.setItem(SHADOW_KEY, String(value)); } catch { /* ignore */ }
}

export function loadStoredTextCaps() {
  try {
    return localStorage.getItem(CAPS_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveTextCaps(enabled) {
  try { localStorage.setItem(CAPS_KEY, enabled ? '1' : '0'); } catch { /* ignore */ }
}

export function loadStoredTextEffectAmount() {
  return loadPercent(EFFECT_AMOUNT_KEY, 70);
}

export function saveTextEffectAmount(value) {
  try { localStorage.setItem(EFFECT_AMOUNT_KEY, String(value)); } catch { /* ignore */ }
}

export function loadStoredTextDriftDirection() {
  return loadEnum(DRIFT_DIRECTION_KEY, Object.values(TEXT_DRIFT_DIRECTIONS), 'right');
}

export function saveTextDriftDirection(direction) {
  try {
    localStorage.setItem(DRIFT_DIRECTION_KEY, direction);
  } catch {
    /* ignore */
  }
}

export function loadStoredTextLineHeight() {
  try {
    const raw = localStorage.getItem(LINE_HEIGHT_KEY);
    if (raw == null) return 135;
    const n = Number(raw);
    return Number.isFinite(n) ? Math.max(90, Math.min(220, Math.round(n))) : 135;
  } catch {
    return 135;
  }
}

export function saveTextLineHeight(lineHeight) {
  try {
    localStorage.setItem(LINE_HEIGHT_KEY, String(lineHeight));
  } catch {
    /* ignore */
  }
}

export function createTextOverlayController() {
  const el = document.getElementById('hero-text');
  const notepad = document.getElementById('notepad-panel');
  const textarea = document.getElementById('notepad-input');
  const closeBtn = document.getElementById('notepad-close');

  let enabled = loadStoredTextEnabled();
  let content = loadStoredTextContent();
  let size = loadStoredTextSize();
  let opacity = loadStoredTextOpacity();
  let color = loadStoredTextColor();
  let position = loadStoredTextPosition();
  let autoFit = loadStoredTextAutoFit();
  let lineHeight = loadStoredTextLineHeight();
  let font = loadStoredTextFont();
  let chosenEffect = loadStoredTextEffect();
  let effect = chosenEffect; // what plays: Calm swaps the wild ones for gentle ones
  let effectSpeed = loadStoredTextEffectSpeed();
  let drift = loadStoredTextDrift();
  let driftSpeed = loadStoredTextDriftSpeed();
  let driftDirection = loadStoredTextDriftDirection();
  let tracking = loadStoredTextTracking();
  let stroke = loadStoredTextStroke();
  let align = loadStoredTextAlign();
  let effectAmount = loadStoredTextEffectAmount();
  let shadow = loadStoredTextShadow();
  let caps = loadStoredTextCaps();
  const options = loadOptions();
  let driftX = 0;
  let driftY = 0;
  let bounceX = 1;
  let bounceY = 1;
  let wanderAngle = 0.4;
  let tickerX = null;
  let motionTime = 0;
  let lastFrame = 0;
  let frame = 0;
  let fit = 1;
  let beat = 0;
  let messageIndex = 0;
  let messageAge = 0;
  let clockTimer = 0;
  let letters = [];
  let shards = []; // for Shatter: the splinters of each letter
  let pieces = [];
  let bentLetters = null; // where a Shape puts each letter
  let ghosts = [];
  let halo = null; // glow and soft shadow as a small stretched picture (src/textHalo.js)
  let softShadow = null;
  let layerSize = 0;
  let layerTimer = 0;
  let em = 16;
  let music = null;
  let calm = false;
  const rhythm = new Rhythm();
  let onMove = null; // for the sound: told what the text does, when it does it
  let step = 0; // which hop, glitch, dip or letter it is at, for the animations that keep their own time
  rhythm.onStrike = (count) => {
    if (!OWN_CLOCK.has(effect)) onMove?.(effect, count);
  };
  /** Tell it once, when the number changes. */
  const stepTo = (next, tell = true) => {
    if (next === step) return;
    step = next;
    if (tell) onMove?.(effect, step);
  };
  const move = {};
  let renderedKey = '';
  let box = { width: 0, height: 0, left: 0, right: 0, top: 0, bottom: 0, pageX: 0, pageY: 0 };
  const painted = {};

  // #hero-text places and moves the text; .text-ink inside it is as wide as the words themselves
  // and carries the background box.
  const ink = document.createElement('span');
  ink.className = 'text-ink';
  el?.replaceChildren(ink);

  /** Write a style only when it changed, so a still frame costs nothing. */
  function paintStyle(target, name, value) {
    if (painted[name] === value) return;
    painted[name] = value;
    target.style[name] = value;
  }

  function messages() {
    if (!options.textCycle) return [content];
    const parts = content.split(/^\s*-{3,}\s*$/m).map((part) => part.trim()).filter(Boolean);
    return parts.length ? parts : [''];
  }

  function fillClock(text) {
    const now = new Date();
    return text
      .replace(/\{time\}/gi, () => now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))
      .replace(/\{date\}/gi, () => now.toLocaleDateString([], { month: 'long', day: 'numeric' }))
      .replace(/\{day\}/gi, () => now.toLocaleDateString([], { weekday: 'long' }));
  }

  function shownText() {
    const list = messages();
    const text = fillClock(list[messageIndex % list.length]);
    const oneLine = effect === 'ticker' || options.textShape === 'circle';
    return oneLine ? text.trim().replace(/\s*\n\s*/g, '   •   ') : text;
  }

  function accent(choice) {
    return { white: '#ffffff', black: '#000000', color1: options.textColor1, color2: options.textColor2 }[choice];
  }

  function channels(hex) {
    return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  }

  /** Dark letters need light edges, and the other way round. */
  function inkIsDark() {
    if (color === 'black') return true;
    if (color !== 'custom') return false;
    const [r, g, b] = channels(options.textColor1);
    return r * 0.299 + g * 0.587 + b * 0.114 < 90;
  }

  function shaped() {
    return LETTER_SHAPES.has(options.textShape) && effect !== 'ticker';
  }

  /** A glow that moves, or lies around a Look, comes from a small picture instead of the browser's text shadow. */
  function haloWanted() {
    const glowing = options.textGlow > 0 || options.textMusicGlow > 0;
    return options.textLook === 'neon' || options.textMusicGlow > 0
      || (options.textLook !== 'none' && glowing) || (PAINTED_LOOKS.has(options.textLook) && shadow > 0);
  }

  /** Put the words on screen. Letters only get their own element when a color or animation needs it. */
  function renderText() {
    const text = shownText();
    const short = text.length <= 600;
    const moving = (LETTER_EFFECTS.has(effect) || shaped()) && short;
    const colored = color === 'gradient' || color === 'rainbow';
    const split = (moving || colored || PAINTED_LOOKS.has(options.textLook) || haloWanted()) && short;
    const breaking = moving && effect === 'shatter' && text.replace(/\s/g, '').length <= MOST_SHATTERED;
    const kind = !split ? 'plain' : breaking ? 'shards' : effect === 'scramble' ? 'scramble' : moving ? 'move' : 'color';
    const key = `${kind}|${text}`;
    if (key !== renderedKey) {
      renderedKey = key;
      letters = [];
      shards = [];
      if (!split) {
        ink.textContent = text;
      } else {
        const nodes = [];
        for (const word of text.split(/(\s+)/)) {
          if (!word) continue;
          if (/^\s/.test(word)) {
            nodes.push(document.createTextNode(word));
            continue;
          }
          const wordEl = document.createElement('span');
          // Keep a word together on its line; very long ones may still break.
          if (moving && word.length <= 24) wordEl.className = 'text-word';
          for (const char of splitLetters(word)) {
            const letter = document.createElement('span');
            if (moving) letter.className = 'text-letter';
            if (breaking) {
              const parts = breakLetter(char, letters.length);
              letter.append(...parts);
              shards.push(parts);
            } else {
              letter.classList.add('text-leaf');
              letter.textContent = char;
            }
            wordEl.append(letter);
            letters.push(letter);
          }
          nodes.push(wordEl);
        }
        ink.replaceChildren(...nodes);
      }
    }
    ink.classList.toggle('text-leaf', !split);
    ink.classList.remove('is-whole');
    colorLetters(colored);
    for (const letter of letters) {
      letter.style.transform = '';
      letter.style.visibility = '';
      letter.style.opacity = '';
      letter.style.width = '';
      letter.style.removeProperty('--level');
    }
    ink.style.removeProperty('--level');
  }

  /** Four splinters of one letter that fit together exactly: wedges around a point near its middle. */
  function breakLetter(char, seed) {
    const cx = 35 + chance(seed * 5) * 30;
    const cy = 35 + chance(seed * 5 + 1) * 30;
    const cuts = [0, 1, 2, 3].map((k) => k * 90 + chance(seed * 7 + k) * 55);
    const far = (degrees) => {
      const a = (degrees * Math.PI) / 180;
      return `${(cx + Math.cos(a) * 400).toFixed(1)}% ${(cy + Math.sin(a) * 400).toFixed(1)}%`;
    };
    return cuts.map((from, k) => {
      const to = k < 3 ? cuts[k + 1] : cuts[0] + 360;
      const shard = document.createElement('span');
      shard.className = 'text-shard text-leaf';
      shard.textContent = char;
      shard.style.clipPath = `polygon(${cx.toFixed(1)}% ${cy.toFixed(1)}%, ${far(from)}, ${far((from + to) / 2)}, ${far(to)})`;
      return shard;
    });
  }

  function splitLetters(word) {
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      return Array.from(new Intl.Segmenter().segment(word), (part) => part.segment);
    }
    return Array.from(word);
  }

  function colorLetters(colored) {
    const from = channels(options.textColor1);
    const to = channels(options.textColor2);
    const last = Math.max(1, letters.length - 1);
    letters.forEach((letter, i) => {
      if (!colored) letter.style.color = '';
      else if (color === 'rainbow') letter.style.color = `hsl(${Math.round((i / (last + 1)) * 360)} 95% 65%)`;
      else letter.style.color = `rgb(${from.map((c, k) => Math.round(c + (to[k] - c) * (i / last))).join(' ')})`;
    });
  }

  /** Measure the words at normal size, then work out how far they must shrink to stay on screen. */
  function measure() {
    if (!el) return;
    const width = ink.offsetWidth;
    const height = ink.offsetHeight;
    placeLetters(width, height);
    const left = ink.offsetLeft;
    const top = ink.offsetTop;
    const anchorX = effect === 'ticker' || align === 'center' ? el.offsetWidth / 2 : 0;
    const anchorY = position === 'center' ? el.offsetHeight / 2 : 0;
    const wide = bentLetters?.width ?? width;
    const high = bentLetters?.height ?? height;
    box = {
      width: wide,
      height: high,
      // Distances from the middle of the words, which is the point they scale and turn around.
      left: -wide / 2,
      right: wide / 2,
      top: -high / 2,
      bottom: high / 2,
      // Middle of the words on the page before any movement.
      pageX: el.offsetLeft - anchorX + left + width / 2,
      pageY: el.offsetTop - anchorY + top + height / 2,
    };
    el.style.transformOrigin = `${left + width / 2}px ${top + height / 2}px`;
    buildGhosts();
    fit = 1;
    if (!autoFit || !width || !height) {
      layerLetters();
      return;
    }
    const scale = size / 100;
    const fitWidth = effect === 'ticker' ? 1 : (window.innerWidth * 0.94) / (wide * scale);
    fit = Math.min(1, fitWidth, (window.innerHeight * 0.84) / (high * scale));
    layerLetters();
  }

  /**
   * Moving painted letters get a layer each (see index.html). Layers cost memory, so only shorter
   * texts do. A layer stays as sharp as it was made, so another text size makes new ones.
   */
  function layerLetters() {
    const wanted = PAINTED_LOOKS.has(options.textLook) && LETTER_EFFECTS.has(effect) && effect !== 'shatter' && pieces.length > 0 && letters.length <= 80;
    const base = wanted ? (size / 100) * fit : 0;
    if (base === layerSize) return;
    layerSize = base;
    delete el.dataset.layers;
    clearTimeout(layerTimer);
    if (wanted) layerTimer = setTimeout(() => { el.dataset.layers = 'on'; }, 150);
  }

  /** Note where every letter sits, for the animations, and bend the line when a Shape is picked. */
  function placeLetters(width, height) {
    em = parseFloat(getComputedStyle(el).fontSize) || 16;
    bentLetters = null;
    pieces = [];
    halo?.remove();
    softShadow?.remove();
    halo = null;
    softShadow = null;
    if (!letters.length) return;
    const spots = letters.map((letter) => ({
      x: letter.offsetLeft + letter.offsetWidth / 2 - width / 2,
      y: letter.offsetTop + letter.offsetHeight / 2 - height / 2,
      w: letter.offsetWidth,
      h: letter.offsetHeight,
    }));
    if (shaped()) bentLetters = shapeText(options.textShape, options.textShapeAmount, spots, em);
    if (haloWanted()) buildHalo(spots, width, height);
    if (!letters[0].classList.contains('text-letter')) return;
    const n = letters.length;
    pieces = spots.map((spot, i) => {
      const x = spot.x + (bentLetters?.letters[i].x ?? 0);
      const y = spot.y + (bentLetters?.letters[i].y ?? 0);
      const u = (2 * x) / Math.max(width, 1);
      const v = (2 * y) / Math.max(height, 1);
      if (!shards[i]) return makePiece(i, n, u, v, x / em, y / em);
      // The splinters sit right, below, left and above the middle of their letter.
      return shards[i].map((_, k) => {
        const [dx, dy] = [[0.5, 0.5], [-0.5, 0.5], [-0.5, -0.5], [0.5, -0.5]][k];
        return makePiece(i * 4 + k, n * 4, u + dx * 0.5, v + dy, x / em + dx * 0.4, y / em + dy * 0.4);
      });
    });
    if (effect === 'scramble') letters.forEach((letter, i) => { letter.style.width = `${spots[i].w}px`; });
    paintLetters(false);
  }

  function buildHalo(spots, width, height) {
    const own = getComputedStyle(el).color;
    const { textLook: look, textColor1: c1 } = options;
    const tint = accent(options.textGlowColor) ?? LOOK_GLOW[look] ?? (['neon', 'candy', 'meter'].includes(look) ? c1 : null);
    const draw = (layers) => paintHalo({
      width,
      height,
      em,
      layers,
      font: (px) => `${options.textItalic ? 'italic ' : ''}${options.textWeight} ${px}px ${TEXT_FONTS[font] || TEXT_FONTS.System}`,
      spots: spots.map((spot, i) => {
        const bent = bentLetters?.letters[i];
        const char = letters[i]._sign ?? (letters[i].querySelector('.text-shard') ?? letters[i]).textContent;
        return {
          char: caps ? char.toUpperCase() : char,
          x: spot.x + (bent?.x ?? 0),
          y: spot.y + (bent?.y ?? 0),
          rot: bent?.rot ?? 0,
          color: letters[i].style.color || own,
        };
      }),
    });
    if (look === 'neon' || options.textGlow > 0 || options.textMusicGlow > 0) {
      halo = draw([{ blur: 0.22, color: tint }, { blur: 0.6, color: tint }, { blur: 1.5, color: tint }, { blur: 1.5, color: tint }]);
      ink.append(halo);
    }
    if (PAINTED_LOOKS.has(look) && shadow > 0) {
      const far = (shadow / 100) * 0.3;
      softShadow = draw([{ blur: far, dx: far * 0.3, dy: far * 0.55, color: 'rgba(0,0,0,0.8)' }]);
      ink.prepend(softShadow);
    }
  }

  /** Move the letters: first onto the Shape, then the animation on top. */
  function paintLetters(moving, amount = 1) {
    const place = (el2, base, m) => {
      const x = (base?.x ?? 0) + (m ? m.x * em : 0);
      const y = (base?.y ?? 0) + (m ? m.y * em : 0);
      const rot = (base?.rot ?? 0) + (m ? m.rot : 0);
      const size = m && (m.sx !== 1 || m.sy !== 1) ? ` scale(${m.sx.toFixed(3)}, ${m.sy.toFixed(3)})` : '';
      el2.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${rot.toFixed(2)}deg)${size}`;
    };
    pieces.forEach((piece, i) => {
      const base = bentLetters?.letters[i];
      if (Array.isArray(piece)) {
        if (base) place(letters[i], base, null);
        piece.forEach((part, k) => {
          if (moving) place(shards[i][k], null, pieceMove('shatter', part, rhythm, amount, move));
          else shards[i][k].style.transform = '';
        });
      } else if (moving) {
        pieceMove(effect, piece, rhythm, amount, move);
        place(letters[i], base, move);
        const seen = move.op < 1 ? move.op.toFixed(2) : '';
        if (letters[i].style.opacity !== seen) letters[i].style.opacity = seen;
      } else if (base) {
        place(letters[i], base, null);
      }
    });
    // While the glass is whole, one splinter shows the entire letter, so no hairline cracks appear.
    if (shards.length) ink.classList.toggle('is-whole', !moving || rhythm.punch * amount < 0.012);
  }

  /** Copies of the text for the echo and the digital glitch. They lie exactly on the words. */
  function buildGhosts() {
    for (const ghost of ghosts) ghost.remove();
    ghosts = [];
    ink.style.visibility = '';
    for (let i = 0; i < (GHOSTS[effect] ?? 0); i += 1) {
      const ghost = ink.cloneNode(true);
      for (const blur of ghost.querySelectorAll('.text-halo')) blur.remove();
      ghost.classList.add('text-ghost');
      if (effect === 'digital' && i < 2) ghost.classList.add(i ? 'is-cyan' : 'is-red');
      if (effect === 'digital' && i >= 2) ghost.classList.add('is-band');
      ghost.style.left = `${ink.offsetLeft}px`;
      ghost.style.top = `${ink.offsetTop}px`;
      ghost.style.width = `${ink.offsetWidth + 1}px`;
      ghost.style.opacity = effect === 'echo' ? '0' : '';
      el.append(ghost);
      ghosts.push(ghost);
    }
  }

  function paintDigital(amount) {
    const k = rhythm.hit * amount;
    const broken = rhythm.hit > 0.14;
    const step = Math.floor(rhythm.t * 15);
    const slip = (n, reach) => ((chance(step * 13 + n) - 0.5) * reach * k * em).toFixed(1);
    const split = (0.018 + 0.09 * k) * em * amount;
    ink.style.visibility = broken ? 'hidden' : '';
    ghosts[0].style.transform = `translate(${(-split).toFixed(2)}px, ${broken ? slip(1, 0.2) : 0}px)`;
    ghosts[1].style.transform = `translate(${split.toFixed(2)}px, ${broken ? slip(2, 0.2) : 0}px)`;
    const bands = ghosts.slice(2);
    let top = -40; // percent; starts above the words so the glow is not cut
    bands.forEach((band, i) => {
      const last = i === bands.length - 1;
      const bottom = last ? 140 : 100 * ((i + 0.3 + chance(step * 5 + i) * 1.4) / bands.length);
      band.style.visibility = broken ? 'visible' : 'hidden';
      if (broken) {
        band.style.clipPath = `inset(${top.toFixed(1)}% -100% ${(100 - bottom).toFixed(1)}% -100%)`;
        band.style.transform = `translate(${chance(step * 3 + i) > 0.45 ? slip(i + 5, 2.2) : 0}px, 0)`;
      }
      top = bottom;
    });
  }

  function paintEcho(amount) {
    ghosts.forEach((ghost, i) => {
      const at = (rhythm.t * 0.45 + i / ghosts.length) % 1;
      ghost.style.transform = `scale(${(1 + at * (0.35 + 0.8 * rhythm.punch) * amount).toFixed(4)})`;
      ghost.style.opacity = ((1 - at) * Math.min(1, at * 6) * (0.35 + 0.4 * rhythm.punch)).toFixed(3);
    });
  }

  function paintScramble(amount) {
    const step = Math.floor(rhythm.t * 14);
    const solved = (rhythm.barAge / 1.3) * (letters.length + 3);
    letters.forEach((letter, i) => {
      letter._sign ??= letter.textContent;
      const hidden = i >= solved && chance(i * 17 + rhythm.count) < 0.15 + amount * 0.7;
      const sign = hidden ? SCRAMBLE_SIGNS[Math.floor(chance(step * 29 + i * 7) * SCRAMBLE_SIGNS.length)] : letter._sign;
      if (letter.textContent !== sign) letter.textContent = sign;
    });
  }

  /** Fire, hologram and the sound meter: one number per letter, 0 to 100, that the colors use. */
  function paintLook() {
    const bands = calm ? null : music?.on && music.bands;
    const t = motionTime;
    const list = letters.length ? letters : [ink];
    list.forEach((letter, i) => {
      let level;
      if (options.textLook === 'holo') level = (t * 14 + i * 5) % 100;
      else if (options.textLook === 'fire') level = 52 + 16 * Math.sin(t * 5 + i * 1.9) + 10 * Math.sin(t * 8.3 + i * 3.1) + 26 * (rhythm.level - 0.45);
      else if (bands?.length) level = 100 * bands[Math.round((i / list.length) * 0.8 * (bands.length - 1))];
      else level = 50 + 38 * Math.sin(t * 2.4 + i * 0.7) * Math.cos(t * 0.9);
      letter.style.setProperty('--level', String(Math.round(Math.max(0, Math.min(100, level)))));
    });
  }

  /** Loudness for the glow and the colors: the part the animation follows, or the whole song. */
  function loudness() {
    return options.textReact === 'off' && music?.on && !calm ? music.values.energy : rhythm.level;
  }

  function cycling() {
    return options.textCycle && messages().length > 1;
  }

  function visible() {
    return enabled && Boolean(content.trim());
  }

  function motionActive() {
    return effect !== 'none' || drift || color === 'rainbow' || options.textBeat > 0 || cycling()
      || options.textMusicGlow > 0 || options.textMusicColor > 0 || MOVING_LOOKS.has(options.textLook);
  }

  /** Everything around the letters, as "x y blur color" parts: shadow, glow, and what some looks add. */
  function shadowParts() {
    const look = options.textLook;
    const { textColor2: c2 } = options;
    const parts = [];
    if (look === 'block') for (let i = 1; i <= 9; i += 1) parts.push(`${(i * 0.013).toFixed(3)}em ${(i * 0.013).toFixed(3)}em 0 ${c2}`);
    if (look === 'comic') parts.push(`0.075em 0.075em 0 ${c2}`, '0.1em 0.1em 0 #000');
    if (shadow > 0 && !softShadow) {
      const px = (shadow / 100) * Math.max(10, size * 0.06);
      const shade = inkIsDark() ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.75)';
      parts.push(`${(px * 0.28).toFixed(1)}px ${(px * 0.5).toFixed(1)}px ${(px * 0.85).toFixed(1)}px ${shade}`);
    }
    if (options.textGlow > 0 && !halo) {
      const g = options.textGlow / 100;
      const tint = accent(options.textGlowColor) ?? 'currentColor';
      parts.push(`0 0 ${(0.12 * g).toFixed(3)}em ${tint}`, `0 0 ${(0.35 * g).toFixed(3)}em ${tint}`, `0 0 ${(0.9 * g).toFixed(3)}em ${tint}`);
    }
    return parts;
  }

  function paintMotion(time = motionTime) {
    if (!el) return;
    const speedNow = calm ? Math.min(CALM_OVERLAY.speed, effectSpeed) : effectSpeed;
    const amount = (calm ? Math.min(CALM_OVERLAY.amount, effectAmount) : effectAmount) / 70;
    const amp = Math.max(0.05, (speedNow / 100) * amount) * rhythm.power;
    const t = time;
    const base = (size / 100) * fit;
    // Nudge sliders, plus a correction so left/right/top/bottom text grows away from its edge.
    let tx = driftX + ((options.textX - 50) / 100) * window.innerWidth;
    let ty = driftY - ((options.textY - 50) / 100) * window.innerHeight;
    if (effect !== 'ticker') {
      if (align === 'left') tx += box.left * (1 - base);
      if (align === 'right') tx += box.right * (1 - base);
    }
    if (position === 'top') ty += box.top * (1 - base);
    if (position === 'bottom') ty += box.bottom * (1 - base);
    let rot = ((options.textTilt - 50) / 50) * 45;
    let skew = 0;
    let sc = base * (1 + (options.textBeat / 100) * 0.5 * beat);
    let op = opacity / 100;
    const parts = shadowParts();

    if (effect === 'scale') sc *= 1 + 0.22 * amp * Math.sin(t * 2.2);
    if (effect === 'wobble') rot += Math.sin(t * 3.4) * 10 * amp;
    if (effect === 'rotate') rot += (t * 48 * amp) % 360;
    if (effect === 'pulse') {
      sc *= 1 + 0.14 * amp * Math.sin(t * 4);
      op *= 0.72 + 0.28 * (0.5 + 0.5 * Math.sin(t * 4));
    }
    if (effect === 'bounce') {
      ty -= Math.abs(Math.sin(t * 3.1)) * 36 * amp;
      stepTo(Math.floor((t * 3.1) / Math.PI));
    }
    if (effect === 'shake') {
      tx += Math.sin(t * 47) * 7 * amp;
      ty += Math.cos(t * 53) * 5 * amp;
    }
    if (effect === 'fade') op *= 0.15 + 0.85 * (0.5 + 0.5 * Math.sin(t * 2.4 * amp));
    if (effect === 'wave') tx += Math.sin(t * 2.1) * 42 * amp;
    if (effect === 'skew') skew = Math.sin(t * 1.7) * 16 * amp;
    if (effect === 'orbit') {
      tx += Math.cos(t * (0.6 + amp)) * 48 * amp;
      ty += Math.sin(t * (0.6 + amp)) * 32 * amp;
    }
    if (effect === 'glitch') stepTo(Math.floor((t * 9 - 0.8) / (2 * Math.PI)));
    if (effect === 'glitch' && Math.sin(t * 9) > 0.72) {
      tx += Math.sin(t * 80) * 16 * amp;
      parts.splice(0, parts.length, `${6 * amp}px 0 0 #f3c`, `${-6 * amp}px 0 0 #3cf`);
    }
    if (effect === 'swing') {
      // Hang from the top edge like a sign: turn, then shift so the top middle stays put.
      const turn = Math.sin(t * 1.9) * 14 * amp;
      const rad = (turn * Math.PI) / 180;
      const arm = (box.height / 2) * sc;
      rot += turn;
      tx -= Math.sin(rad) * arm;
      ty -= (1 - Math.cos(rad)) * arm;
    }
    if (effect === 'float') {
      tx += Math.sin(t * 0.7) * 18 * amp;
      ty += Math.sin(t * 1.1) * 26 * amp;
      rot += Math.sin(t * 0.8) * 2 * amp;
    }
    if (effect === 'flicker') {
      // Mostly steady, with short uneven dips like a tired neon tube.
      const dip = Math.sin(t * 2.3) + Math.sin(t * 3.7) > 1.5 && Math.sin(t * 23) > 0;
      stepTo(dip ? 1 : 0, dip);
      if (dip) op *= Math.max(0.2, 1 - 0.8 * Math.min(1, amp * 1.6));
    }
    if (effect === 'letterwave') {
      letters.forEach((letter, i) => {
        const bent = bentLetters?.letters[i];
        const y = Math.sin(t * 3 - i * 0.45) * 0.35 * Math.min(1.5, amp * 1.6);
        letter.style.transform = `translate(${(bent?.x ?? 0).toFixed(2)}px, calc(${(bent?.y ?? 0).toFixed(2)}px + ${y.toFixed(3)}em)) rotate(${(bent?.rot ?? 0).toFixed(2)}deg)`;
      });
    } else if (effect === 'scramble') {
      paintScramble(amount);
    } else if (LETTER_EFFECTS.has(effect) && effect !== 'typewriter') {
      paintLetters(true, amount);
    }
    if (effect === 'digital' && ghosts.length) paintDigital(amount);
    if (effect === 'echo' && ghosts.length) paintEcho(amount);
    if (effect === 'punch') {
      sc *= 1 + 0.55 * rhythm.punch * amount;
      rot += (rhythm.count % 2 ? 5 : -5) * rhythm.punch * amount;
    }
    if (MOVING_LOOKS.has(options.textLook)) paintLook();
    if (effect === 'typewriter' && letters.length) {
      const shown = Math.floor((t * 9) % (letters.length + 24));
      stepTo(Math.min(shown, letters.length), shown > 0 && shown <= letters.length);
      letters.forEach((letter, i) => {
        const want = i < shown ? '' : 'hidden';
        if (letter.style.visibility !== want) letter.style.visibility = want;
      });
    }
    if (effect === 'ticker' && tickerX != null) tx += tickerX;
    if (cycling()) op *= Math.max(0, Math.min(1, messageAge / 0.5, (options.textCycleSeconds - messageAge) / 0.5));

    const shiftX = effect === 'ticker' || align === 'center' ? 'translateX(-50%)' : '';
    const shiftY = position === 'center' ? 'translateY(-50%)' : '';
    const lean = options.textShape === 'credits' ? ` perspective(30em) rotateX(${(options.textShapeAmount * 0.65).toFixed(1)}deg)` : '';
    // Letters with a Look get no shadow in their see-through parts; the copies of the glitch
    // and the splinters of Shatter (four for each letter) are quicker without one.
    const bare = options.textLook !== 'none' || effect === 'digital' || shards.length > 0;
    paintStyle(el, 'textShadow', PAINTED_LOOKS.has(options.textLook) ? 'none' : parts.join(', ') || (bare ? 'none' : ''));
    if (halo) {
      const steady = options.textLook === 'neon' ? 0.55 : options.textGlow / 100;
      halo.style.opacity = Math.min(1, steady + (options.textMusicGlow / 100) * loudness() * 1.1).toFixed(2);
    }
    paintStyle(
      el,
      'transform',
      `${shiftX} ${shiftY} translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px)${lean} rotate(${rot.toFixed(3)}deg) skewX(${skew.toFixed(3)}deg) scale(${sc.toFixed(5)})`.trim(),
    );
    paintStyle(el, 'opacity', Math.max(0, Math.min(1, op)).toFixed(3));
    // Rainbow letters cycle by turning the hue of the whole line, a few degrees at a time.
    const turned = (color === 'rainbow' ? Math.round(t * 15) * 3 : 0) + Math.round(options.textMusicColor * 2.4 * loudness());
    const colorful = color === 'rainbow' || options.textMusicColor > 0;
    paintHue(colorful ? `hue-rotate(${turned % 360}deg)` : '');
  }

  /** The hue of the words and of their copies. */
  function paintHue(value) {
    for (const target of [ink, ...ghosts]) if (target.style.filter !== value) target.style.filter = value;
  }

  function stepDrift(dt) {
    const px = (driftSpeed / 100) * 90 * dt;
    if (driftDirection === 'bounce') {
      driftX += px * 2 * bounceX;
      driftY += px * 1.4 * bounceY;
      const scale = (size / 100) * fit;
      const nudgeX = ((options.textX - 50) / 100) * window.innerWidth;
      const nudgeY = ((50 - options.textY) / 100) * window.innerHeight;
      const turn = (axisStart, half, length, at, dir) => {
        const low = Math.min(half, length / 2) - axisStart;
        const high = Math.max(length - half, length / 2) - axisStart;
        if (at <= low) return [low, 1];
        if (at >= high) return [high, -1];
        return [at, dir];
      };
      const halfW = (box.width * scale) / 2;
      const halfH = (box.height * scale) / 2;
      // Edge-anchored text keeps its edge while it grows, so its middle moves by this much.
      const growX = align === 'left' ? halfW - box.width / 2 : align === 'right' ? box.width / 2 - halfW : 0;
      const growY = position === 'top' ? halfH - box.height / 2 : position === 'bottom' ? box.height / 2 - halfH : 0;
      [driftX, bounceX] = turn(box.pageX + growX + nudgeX, halfW, window.innerWidth, driftX, bounceX);
      [driftY, bounceY] = turn(box.pageY + growY + nudgeY, halfH, window.innerHeight, driftY, bounceY);
      return;
    }
    if (driftDirection === 'wander') {
      wanderAngle += dt * 0.35;
      driftX += Math.cos(wanderAngle) * px;
      driftY += Math.sin(wanderAngle * 0.7) * px;
    } else if (driftDirection === 'left') driftX -= px;
    else if (driftDirection === 'up') driftY -= px;
    else if (driftDirection === 'down') driftY += px;
    else if (driftDirection === 'diagonal') {
      driftX += px * 0.7;
      driftY += px * 0.45;
    } else driftX += px;
    const limit = Math.max(window.innerWidth, window.innerHeight) * 0.55;
    if (Math.abs(driftX) > limit) driftX = -Math.sign(driftX) * limit;
    if (Math.abs(driftY) > limit) driftY = -Math.sign(driftY) * limit;
  }

  function stepMotion(now) {
    frame = 0;
    if (!motionActive() || !visible()) return;
    const elapsed = lastFrame ? (now - lastFrame) / 1000 : 0.016;
    const dt = Math.min(0.05, elapsed);
    lastFrame = now;
    const speedNow = calm ? Math.min(CALM_OVERLAY.speed, effectSpeed) : effectSpeed;
    motionTime += dt * (0.35 + speedNow / 70);
    rhythm.bands = music?.on && !calm ? music.bands : null;
    rhythm.update(dt, { music, source: calm ? 'off' : options.textReact, speed: speedNow, strength: options.textReactAmount });
    if (effect === 'ticker') {
      const reach = window.innerWidth / 2 + (box.width * (size / 100) * fit) / 2;
      tickerX = tickerX == null ? reach : tickerX - (30 + effectSpeed * 5) * dt;
      if (tickerX < -reach) tickerX = reach;
    } else if (drift) {
      stepDrift(dt);
    }
    if (cycling()) {
      messageAge += Math.min(1, elapsed);
      if (messageAge >= options.textCycleSeconds) {
        messageIndex = (messageIndex + 1) % messages().length;
        messageAge = 0;
        motionTime = 0;
        tickerX = null;
        renderText();
        measure();
      }
    }
    paintMotion();
    frame = requestAnimationFrame(stepMotion);
  }

  function syncMotion() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    lastFrame = 0;
    if (motionActive() && visible()) {
      // Paint now as well: while the browser holds back frames the new setting still shows.
      paintMotion();
      frame = requestAnimationFrame(stepMotion);
    } else {
      paintMotion(0);
    }
  }

  /** Text with {time}, {date} or {day} is checked once a second. */
  function syncClock() {
    const wanted = visible() && /\{(time|date|day)\}/i.test(content);
    if (!wanted) {
      clearInterval(clockTimer);
      clockTimer = 0;
    } else if (!clockTimer) {
      clockTimer = setInterval(() => {
        const before = renderedKey;
        if (!renderedKey.endsWith(`|${shownText()}`)) renderText();
        if (before !== renderedKey) {
          measure();
          paintMotion();
        }
      }, 1000);
    }
  }

  function applyStyles() {
    if (!el) return;
    el.style.setProperty('--text-font', TEXT_FONTS[font] || TEXT_FONTS.System);
    if (textarea) textarea.style.fontFamily = TEXT_FONTS[font] || TEXT_FONTS.System;
    el.style.setProperty('--text-line-height', `${lineHeight / 100}`);
    const ticker = effect === 'ticker';
    el.dataset.color = color;
    el.dataset.look = options.textLook;
    if (PAINTED_LOOKS.has(options.textLook)) el.dataset.paint = 'on';
    else delete el.dataset.paint;
    el.style.setProperty('--text-c1', options.textColor1);
    el.style.setProperty('--text-c2', options.textColor2);
    el.dataset.position = position;
    el.dataset.align = ticker ? 'center' : align;
    el.dataset.box = options.textBox > 0 ? 'on' : 'off';
    const oneLine = ticker || (options.textShape === 'circle' && shaped());
    el.style.whiteSpace = oneLine ? 'pre' : '';
    el.style.width = oneLine ? 'max-content' : `min(92vw, ${((56 * options.textWidth) / 100).toFixed(2)}rem)`;
    const usesColor1 = color === 'custom' || color === 'gradient' || ['block', 'comic'].includes(options.textLook);
    el.style.color = usesColor1 ? options.textColor1 : '';
    el.style.fontWeight = String(options.textWeight);
    el.style.fontStyle = options.textItalic ? 'italic' : '';
    el.style.letterSpacing = `${((tracking - 40) / 100).toFixed(3)}em`;
    el.style.textTransform = caps ? 'uppercase' : 'none';
    const strokePx = (stroke / 100) * 10;
    const strokeColor = accent(options.textOutlineColor) ?? (inkIsDark() ? '#fff' : '#000');
    const lineOnly = { neon: ['0.035em', '#fff'], hollow: ['0.05em', 'currentColor'], comic: ['0.09em', '#000'] }[options.textLook];
    if (lineOnly) el.style.webkitTextStroke = `${strokePx > 0.2 ? `${strokePx.toFixed(2)}px` : lineOnly[0]} ${lineOnly[1]}`;
    else el.style.webkitTextStroke = strokePx > 0.2 ? `${strokePx.toFixed(2)}px ${strokeColor}` : '';
    if (options.textBox > 0) {
      ink.style.padding = '0.35em 0.7em';
      ink.style.background = `rgb(${channels(accent(options.textBoxColor)).join(' ')} / ${options.textBox}%)`;
      ink.style.borderRadius = `${(options.textBoxRound / 100) * 1.2}em`;
    } else {
      ink.style.padding = '';
      ink.style.background = '';
      ink.style.borderRadius = '';
    }
    if (messageIndex >= messages().length) messageIndex = 0;
    if (!ticker) tickerX = null;
    el.classList.toggle('is-hidden', !visible());
    syncClock();
    if (!visible()) {
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      return;
    }
    renderText();
    measure();
    syncMotion();
  }

  function setOption(key, value) {
    if (!TEXT_OPTIONS[key]) return;
    options[key] = cleanOption(key, value);
    if (key === 'textCycle') {
      messageIndex = 0;
      messageAge = 0;
    }
    saveOptions(options);
    applyStyles();
  }

  /** Every frame from main.js: { on, values, bands } of Music Mode, and whether Calm is on. */
  function setMusic(next, calmNow) {
    music = next;
    if (calm === Boolean(calmNow)) return;
    calm = Boolean(calmNow);
    playEffect();
  }

  function playEffect() {
    effect = calm ? CALM_OVERLAY.text[chosenEffect] ?? chosenEffect : chosenEffect;
    motionTime = 0;
    rhythm.restart();
    applyStyles();
  }

  /** Beat strength 0 to 1 from Music Mode, sent every frame by main.js. */
  function setBeat(next) {
    beat = Math.max(0, Math.min(1, next || 0));
  }

  function setEnabled(next) {
    enabled = Boolean(next);
    saveTextEnabled(enabled);
    applyStyles();
  }

  function setContent(next) {
    content = next ?? '';
    saveTextContent(content);
    applyStyles();
  }

  function setSize(percent) {
    size = Math.max(TEXT_SIZE_MIN, Math.min(TEXT_SIZE_MAX, percent));
    saveTextSize(size);
    applyStyles();
  }

  function setOpacity(percent) {
    opacity = Math.max(0, Math.min(100, percent));
    saveTextOpacity(opacity);
    applyStyles();
  }

  function setColor(next) {
    color = Object.values(TEXT_COLORS).includes(next) ? next : 'white';
    saveTextColor(color);
    applyStyles();
  }

  function setPosition(next) {
    position = next === 'top' || next === 'bottom' ? next : 'center';
    saveTextPosition(position);
    applyStyles();
  }

  function setAutoFit(next) {
    autoFit = Boolean(next);
    saveTextAutoFit(autoFit);
    applyStyles();
  }

  function setFont(next) {
    font = TEXT_FONTS[next] ? next : 'System';
    saveTextFont(font);
    applyStyles();
  }

  function setEffect(next) {
    chosenEffect = Object.values(TEXT_EFFECTS).includes(next) ? next : 'none';
    saveTextEffect(chosenEffect);
    playEffect();
  }

  function setEffectSpeed(percent) {
    effectSpeed = Math.max(0, Math.min(100, percent));
    saveTextEffectSpeed(effectSpeed);
  }

  function setDrift(next) {
    drift = Boolean(next);
    saveTextDrift(drift);
    if (!drift) {
      driftX = 0;
      driftY = 0;
    }
    syncMotion();
  }

  function setDriftSpeed(percent) {
    driftSpeed = Math.max(0, Math.min(100, percent));
    saveTextDriftSpeed(driftSpeed);
  }

  function setDriftDirection(next) {
    driftDirection = Object.values(TEXT_DRIFT_DIRECTIONS).includes(next) ? next : 'right';
    saveTextDriftDirection(driftDirection);
    driftX = 0;
    driftY = 0;
  }

  function setTracking(percent) {
    tracking = Math.max(0, Math.min(100, percent));
    saveTextTracking(tracking);
    applyStyles();
  }

  function setStroke(percent) {
    stroke = Math.max(0, Math.min(100, percent));
    saveTextStroke(stroke);
    applyStyles();
  }

  function setAlign(next) {
    align = next === 'left' || next === 'right' ? next : 'center';
    saveTextAlign(align);
    applyStyles();
  }

  function setEffectAmount(percent) {
    effectAmount = Math.max(0, Math.min(100, percent));
    saveTextEffectAmount(effectAmount);
  }

  function setShadow(percent) {
    shadow = Math.max(0, Math.min(100, percent));
    saveTextShadow(shadow);
    applyStyles();
  }

  function setCaps(next) {
    caps = Boolean(next);
    saveTextCaps(caps);
    applyStyles();
  }

  function setLineHeight(percent) {
    lineHeight = Math.max(90, Math.min(220, percent));
    saveTextLineHeight(lineHeight);
    applyStyles();
  }

  function openNotepad() {
    if (!notepad || !textarea) return;
    textarea.value = content;
    notepad.classList.add('is-open');
    textarea.focus();
  }

  function closeNotepad() {
    if (!notepad) return;
    notepad.classList.remove('is-open');
  }

  if (textarea) {
    let saveTimer = null;
    textarea.addEventListener('input', () => {
      clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        setContent(textarea.value);
      }, 200);
    });
  }

  closeBtn?.addEventListener('click', closeNotepad);
  notepad?.addEventListener('click', (e) => {
    if (e.target === notepad) closeNotepad();
  });
  window.addEventListener('resize', () => {
    if (!visible()) return;
    measure();
    paintMotion();
  });

  applyStyles();

  return {
    setEnabled,
    setContent,
    setSize,
    setOpacity,
    setColor,
    setPosition,
    setAutoFit,
    setLineHeight,
    setFont,
    setEffect,
    setEffectSpeed,
    setDrift,
    setDriftSpeed,
    setDriftDirection,
    setTracking,
    setStroke,
    setAlign,
    setEffectAmount,
    setShadow,
    setCaps,
    setOption,
    setBeat,
    setMusic,
    getOptions: () => ({ ...options }),
    openNotepad,
    closeNotepad,
    getEnabled: () => enabled,
    getContent: () => content,
    /** fn(kind, count): the text hops, breaks, types… (src/sound/momentSounds.js). */
    setOnMove: (fn) => { onMove = fn; },
    /** The words on the screen now: one message, with the time filled in. Empty when the text is off. */
    getShownText: () => (enabled ? shownText() : ''),
    getSize: () => size,
    getOpacity: () => opacity,
    getColor: () => color,
    getPosition: () => position,
    getAutoFit: () => autoFit,
    getLineHeight: () => lineHeight,
    getFont: () => font,
  };
}
