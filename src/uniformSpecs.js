// UI specs: integers 0–100 unless noted. Mapped to shader ranges in uniformMap.js
import { GALAXY_NAMES } from './galaxies.js';

export const pct = (value, shaderMin, shaderMax) => ({
  value,
  min: 0,
  max: 100,
  step: 1,
  shaderMin,
  shaderMax,
});

export const center = (value, shaderMin, shaderMax) => ({
  value,
  min: 0,
  max: 100,
  step: 1,
  shaderMin,
  shaderMax,
});

/**
 * Zoom of the visuals made of cells (Life, Cyclic). Up to 75 it is what it always was; from there every
 * step is the same bit closer, up to 30x (a few cells fill the screen). Randomize and drift stop at about 5x.
 */
const cellZoom = () => ({ ...pct(50, 0.5, 2.5), shaderFar: 5, closeUp: { from: 75, to: 30 }, randomMax: 80 });

const rgb = (value) => ({ value, min: 0, max: 255, step: 1, kind: 'rgb' });
export const toggle = (value = 0) => ({ value, min: 0, max: 1, step: 1, kind: 'toggle' });
export const count = (value, min, max) => ({ value, min, max, step: 1, kind: 'count' });

// The names say what you see. Until Dec 2026 many of the first 25 were called after a color that was hardly
// in them (Gold was pink to green). Their colors never changed, because saved looks store the number.
export const BASE_PALETTE_OPTIONS = {
  Classic: 0,
  'Sky & Amber': 1,
  Daybreak: 2,
  Neon: 3,
  Dusk: 4,
  'Fire & Sky': 5,
  'Sea & Sand': 6,
  Mono: 7,
};

/**
 * Three-color palettes that blend first → second → third → first, like Custom with the colors
 * already picked. To add one, put it at the end: the number is its place in this list
 * (FIRST_BLEND_PALETTE + index) and saved presets store that number, so never reorder them.
 */
export const FIRST_BLEND_PALETTE = 26;
export const BLEND_PALETTES = [
  ['Sunrise', '#ff5e62', '#ff9966', '#ffe29a'],
  ['Cherry Blossom', '#ffb7c5', '#ff6f91', '#fff0f3'],
  ['Lavender', '#b497ff', '#e6d6ff', '#7a5cff'],
  ['Mint', '#3fe0b0', '#c8ffe9', '#1c9c86'],
  ['Peach', '#ffb48a', '#ff7f6e', '#ffe3c9'],
  ['Coral Reef', '#ff6b5e', '#12c2c2', '#ffd56b'],
  ['Tropical', '#ff3d81', '#ffc400', '#00c9a7'],
  ['Lagoon', '#004f9d', '#00b4d8', '#90f1e6'],
  ['Northern Lights', '#2cff9a', '#5a4bff', '#0a5b7c'],
  ['Deep Space', '#2a1a90', '#7b2ff7', '#ff5fa2'],
  ['Autumn', '#b3261e', '#f28c28', '#f5c84c'],
  ['Berry', '#7a1254', '#d6226f', '#ff8fb8'],
  ['Wine & Gold', '#7b1220', '#d4a017', '#f7e3a1'],
  ['Emerald & Gold', '#047b55', '#e0b13a', '#1fd18b'],
  ['Blue & Orange', '#1e5bff', '#ff8a1f', '#ffe0bd'],
  ['Red, White & Blue', '#ff2b3a', '#f4f6ff', '#2b4dff'],
  ['Black & Gold', '#120c02', '#c8921a', '#ffe9a8'],
  ['Silver', '#5b6670', '#f2f6fa', '#a7b4c0'],
  ['Eighties', '#ff2fd0', '#2de2e6', '#6a1bff'],
  ['Seventies', '#d9622b', '#e8b23a', '#3b7a78'],
  ['Bubblegum', '#ff8ad8', '#8ad8ff', '#fff3a3'],
  ['Midnight', '#0b1a4a', '#2f6bff', '#b8d4ff'],
  ['Lava', '#2a0500', '#ff3b00', '#ffd23c'],
  ['Toxic', '#0e2a05', '#8dff1a', '#eaff7a'],
  ['Holiday', '#c4161c', '#0f8a3c', '#fff4d6'],
  // One color each. Older palettes had these names but ran through half the rainbow.
  ['Gold', '#8a5a00', '#f5b301', '#ffe08a'],
  ['Copper', '#5a2410', '#c8683a', '#ffc49a'],
  ['Violet', '#3a0f8a', '#8b3dff', '#dcb8ff'],
  ['Forest', '#0c3b1e', '#3f9142', '#c3d66b'],
  ['Ice', '#0f4c81', '#7fd8ff', '#f2fbff'],
];

const STOP_KEYS = ['uPal0R', 'uPal0G', 'uPal0B', 'uPal1R', 'uPal1G', 'uPal1B', 'uPal2R', 'uPal2G', 'uPal2B'];
const BLEND_STOPS = BLEND_PALETTES.map(([, ...colors]) => Object.fromEntries(
  colors.flatMap((hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255))
    .map((value, index) => [STOP_KEYS[index], value]),
));

/** The nine color-stop values (0–1) of a blend palette, or null for every other palette. */
export function blendPaletteStops(paletteId) {
  return BLEND_STOPS[Math.round(paletteId) - FIRST_BLEND_PALETTE] ?? null;
}

export const SPIRO_PALETTE_OPTIONS = {
  ...BASE_PALETTE_OPTIONS,
  Prism: 8,
  Opal: 9,
  'Sunset & Sky': 10,
  Vivid: 11,
  'Soft Rainbow': 12,
  'Lime & Magenta': 13,
  'Magenta to Lime': 14,
  'Ice & Fire': 15,
  Candy: 16,
  'Orchid & Leaf': 17,
  'Rainbow Slide': 18,
  'Color Wheel': 19,
  'Neon Lemonade': 20,
  'Neon Cyan': 21,
  'Neon Mint': 22,
  'Neon Magenta': 23,
  'Neon Lemon': 24,
  ...Object.fromEntries(BLEND_PALETTES.map(([name], index) => [name, FIRST_BLEND_PALETTE + index])),
  // Last in the list, but 25 because saved presets already use that number.
  Custom: 25,
};

const fullPalette = (value = 0) => ({
  value,
  min: 0,
  max: FIRST_BLEND_PALETTE + BLEND_PALETTES.length - 1,
  step: 1,
  kind: 'palette',
  paletteOptions: 'spiro',
  label: 'Colors (palette)',
});

/**
 * Spiro and Star Spin zoom: past UI 58 the shader used to hit its closest zoom (11×) and below
 * UI 12 its farthest, so those parts of the slider did nothing. Now 100 reaches 3× closer and
 * 0 a bit farther; everything between 12 and 58 is unchanged. Exponents are log2 of uZoom.
 */
const POINT_ZOOM_ENDS = { low: [12, 6.15], high: [58, -4.71] };

/** Spiro Flow, Star Spin and Flow Field. Older saved looks get 0 (upgradeSavedLook in src/uniformMap.js). */
export const roundShapes = () => ({
  ...pct(100, 0, 1), label: 'Round shapes', extra: true,
  help: 'How round the paths are on a wide screen. At 100 a circle is a circle; at 0 the drawing is squeezed sideways, as it was in older looks.',
});

const objectScale = () => ({ ...pct(50, 0.25, 1.75), shaderFar: 16, label: 'Object scale' });

export const BACKGROUND_UNIFORMS = {
  uBgRed: rgb(2),
  uBgGreen: rgb(2),
  uBgBlue: rgb(8),
};

/** Spiro Flow only. The slider is 0–100; the shader still uses −50…20. */
export const SPIRO_COMPLEXITY = {
  value: 71,
  min: 0,
  max: 100,
  step: 1,
  shaderMin: -50,
  shaderMax: 20,
};

/** "Post Effects" section: color and texture filters on the finished picture. */
export const FILTER_UNIFORMS = {
  uVignette: { ...pct(0, 0, 1), label: 'Vignette' },
  uGrain: { ...pct(0, 0, 1), label: 'Grain' },
  uChroma: { ...pct(0, 0, 1), label: 'Chromatic' },
  uContrast: { ...pct(50, 0.5, 1.5), label: 'Contrast' },
  uGlobalHue: { ...pct(0, 0, 1), label: 'Global hue' },
  uScanlines: { ...pct(0, 0, 1), label: 'Scanlines' },
  uPosterize: { ...pct(0, 0, 1), label: 'Posterize' },
  uBeatPunch: { ...pct(0, 0, 1), label: 'Beat punch' },
  // Added Dec 2026. All start at 0 (off), so older presets look the same.
  uFxGlow: { ...pct(0, 0, 1), label: 'Soft glow' },
  uFxEdges: { ...pct(0, 0, 1), label: 'Edge glow' },
  uFxPixelate: { ...pct(0, 0, 1), label: 'Pixelate' },
  uFxHalftone: { ...pct(0, 0, 1), label: 'Halftone dots' },
  uFxWarp: { ...pct(0, 0, 1), label: 'Wave warp' },
  uFxGlitch: { ...pct(0, 0, 1), label: 'Glitch' },
  // Copies that every picture leaves behind (src/echo.js).
  uFxEcho: { ...pct(0, 0, 1), label: 'Echo', extra: true },
  uFxEchoZoom: { ...center(65, -1, 1), label: 'Echo in or out', extra: true },
  uFxEchoTurn: { ...center(50, -1, 1), label: 'Echo turn', extra: true },
  uFxEchoColor: { ...pct(0, 0, 1), label: 'Echo color', extra: true },
};

/**
 * Mark a visual's own extra looks (added Dec 2026, named u + ModeName + Something, e.g.
 * uOrbRings) with `extra: true`. They start off, and Randomize, random presets and
 * Auto leave them alone, so a random look doesn't switch on every effect at once.
 * Each one can still be moved or drifted by hand.
 */
export function tagModeExtras(modeId, uniforms) {
  const prefix = `u${modeId.charAt(0).toUpperCase()}${modeId.slice(1)}`;
  for (const [key, spec] of Object.entries(uniforms ?? {})) {
    if (key.startsWith(prefix) && /^[A-Z]/.test(key.slice(prefix.length))) {
      uniforms[key] = { ...spec, extra: true };
    }
  }
  return uniforms;
}

export const choice = (value, label, names) => ({
  value, min: 0, max: names.length - 1, step: 1, kind: 'options', label,
  options: Object.fromEntries(names.map((name, index) => [name, index])),
});

/** What the solarpunk visuals share. */
const dayHour = (value) => ({ ...pct(value, 0, 1), label: 'Time of day', help: 'Low is night with lit windows, the middle is a golden evening, 100 is a clear day.' });
const natural = (value) => ({ ...pct(value, 0, 1), label: 'Natural colors', help: 'High: grass is green and gold is gold. Low: everything takes on the colors of the palette.' });

/**
 * How a new mark combines with an older one under it (src/trailOverlap.js; same order as there).
 * Only the visuals that leave trails have it. `extra`, so Randomize never switches it on.
 */
export const TRAIL_OVERLAP_NAMES = ['Normal', 'Glow', 'Color shift', 'Deepen', 'Invert', 'Lighten', 'Multiply'];

const trailControls = () => ({
  uTrailDecay: {
    value: 100, min: 0, max: 100, step: 1, kind: 'trailDecay', label: 'Trails stay for',
    help: 'How long marks stay on screen. 100 is forever. 99 is about 5 minutes, 90 about a minute, 80 about 9 seconds, and 0 is gone in a moment. Needs Motion trails (in Display & Quality) above 0.',
  },
  uTrailGhost: {
    ...toggle(0), label: 'Faint leftovers', extra: true,
    help: 'On leaves a faint shadow of marks that have faded. Off lets them disappear completely. Does nothing while Trails stay for is at 100, because nothing fades then.',
  },
  uTrailBlend: {
    ...choice(0, 'When trails overlap', TRAIL_OVERLAP_NAMES),
    extra: true,
    help: 'What happens where a new mark crosses an older one. Normal paints over it. Glow adds light. Color shift moves to the next color. Deepen gets darker and richer. Invert paints the new mark in its opposite color. Lighten keeps the brighter colors. Multiply mixes them like ink.',
  },
});

/** "Mirroring & Pattern" section: folds and repeats the finished picture, on every visual. */
export const MIRROR_UNIFORMS = {
  uFxMirror: choice(0, 'Mirror', [
    'Off', 'Left ↔ right', 'Top ↕ bottom', 'Four ways', 'Kaleidoscope', 'Diagonal', 'Spin copies',
  ]),
  uMirSlices: { ...count(6, 2, 24), label: 'Slices' },
  uMirAngle: { ...center(50, -3.1416, 3.1416), label: 'Mirror turn' },
  uMirX: { ...center(50, -0.4, 0.4), label: 'Center left/right' },
  uMirY: { ...center(50, -0.4, 0.4), label: 'Center up/down' },
  uMirFlip: choice(0, 'Use other side', ['Off', 'On']),
  uFxTile: { ...count(1, 1, 8), label: 'Repeat picture' },
  uFxTileStyle: choice(0, 'Repeat style', ['Mirrored', 'Plain grid', 'Bricks']),
  uFxBorder: choice(0, 'Past the edges', ['Mirror', 'Repeat', 'Stretch', 'Black']),
};

/** "3D Effects" section: bends or tilts the finished picture, on every visual. */
export const DEPTH_UNIFORMS = {
  uFx3dShape: choice(0, 'Wrap onto', ['Flat', 'Globe', 'Column', 'Tunnel', 'Floor & ceiling', 'Cube', 'Donut', 'Diamond', 'Inside a room', 'Knot', 'Rope ring', 'Twisted ring', 'Möbius ring', 'Linked rings', 'Coil ring']),
  uFx3dFlow: { ...toggle(0), label: 'Flow into the next', extra: true },
  uFx3dStay: { ...pct(30, 5, 120), label: 'Each shape stays', extra: true },
  uFx3dTravel: { ...center(60, -0.5, 0.5), label: 'Shape motion' },
  uFx3dTurnX: { ...center(50, -3.1416, 3.1416), label: 'Turn the shape', extra: true },
  uFx3dTurnY: { ...center(50, -3.1416, 3.1416), label: 'Tip the shape', extra: true },
  uFx3dShade: { ...pct(70, 0, 1), label: 'Depth shading' },
  uFx3dBuild: choice(0, 'Stand out in 3D', ['Off', 'Blocks', 'Thick shapes', 'Paper layers']),
  uFx3dHeight: { ...pct(50, 0.04, 0.6), label: 'Height' },
  uFx3dBlock: { ...pct(40, 0.02, 0.14), label: 'Block size' },
  uFx3dCloth: { ...pct(0, 0, 1), label: 'Waving cloth' },
  uFx3dFloor: { ...pct(0, 0, 1), label: 'Shiny floor' },
  uFx3dTiltX: { ...center(50, -0.8, 0.8), label: 'Tilt back/forward' },
  uFx3dTiltY: { ...center(50, -0.8, 0.8), label: 'Turn left/right' },
  uFx3dSway: { ...pct(0, 0, 0.5), label: '3D sway' },
  uFxFisheye: { ...pct(0, 0, 1), label: 'Fisheye' },
  uFx3dRelief: { ...pct(0, 0, 1), label: 'Raised surface' },
  uFx3dGlasses: { ...pct(0, 0, 0.02), label: 'Red/blue 3D glasses' },
};

/** The effects of the "Weather & Sparkle" section: things that fall, float or flash over the picture. */
export const WEATHER_EFFECT_UNIFORMS = {
  uFxSnow: { ...pct(0, 0, 1), label: 'Snow', help: 'Soft snowflakes drift down over the picture. 0 is off; higher means more and closer flakes.' },
  uFxRain: { ...pct(0, 0, 1), label: 'Rain', help: 'Thin rain streaks fall over the picture. 0 is off.' },
  uFxConfetti: { ...pct(0, 0, 1), label: 'Confetti', help: 'Colorful paper confetti tumbles down. 0 is off. Good for celebrations.' },
  uFxWind: { ...center(50, -1, 1), label: 'Wind', help: 'Blows snow, rain and confetti sideways. 50 is still air; left of the middle blows left, right blows right.' },
  uFxSparkle: { ...pct(0, 0, 1), label: 'Twinkles', help: 'Little four-point stars twinkle on and off across the picture. 0 is off.' },
  uFxBokeh: { ...pct(0, 0, 1), label: 'Floating lights', help: 'Big soft out-of-focus circles of light float slowly upward. 0 is off.' },
  uFxLeak: { ...pct(0, 0, 1), label: 'Light leaks', help: 'Warm orange and pink glows wander in from the edges, like an old camera. 0 is off.' },
  uFxLightning: { ...pct(0, 0, 1), label: 'Lightning flashes', help: 'Now and then the whole picture flashes like lightning. 0 is off; higher means more often. Calm turns it off.' },
};

/** Presets store the number, so add new colors at the end. `My color` is the picker under it. */
const WEATHER_COLORS = ['White', 'Gold', 'Ice blue', 'Pink', 'Rainbow', 'From the picture', 'Fire', 'Ocean', 'Forest', 'Pastel', 'My color'];
export const WEATHER_MY_COLOR = WEATHER_COLORS.indexOf('My color') + 1;
export const LEAK_MY_COLOR = 5;

/** The red, green and blue of a "My color": one row with a picker in the menu (src/colorRows.js). */
const myColor = (prefix, [r, g, b]) => ({
  [`${prefix}MineR`]: { ...rgb(r), label: 'My color red' },
  [`${prefix}MineG`]: { ...rgb(g), label: 'My color green' },
  [`${prefix}MineB`]: { ...rgb(b), label: 'My color blue' },
});
const ownColor = (prefix, label, what, mine) => ({
  [`${prefix}Color`]: {
    ...choice(0, label, ['Normal', ...WEATHER_COLORS]),
    help: `The color of ${what}. Normal follows Color in Settings for all of them. My color is any color you pick in the row below.`,
  },
  ...myColor(prefix, mine),
});

/**
 * Depth and "Settings for all of them", inside Weather & Sparkle: settings that every weather effect
 * shares. The normal values draw the effects as they always were. Tagged `extra`, because on
 * their own (with no weather on) they show nothing.
 */
export const WEATHER_SHARED_UNIFORMS = Object.fromEntries(Object.entries({
  uWxDepth: { ...pct(0, 0, 1), label: 'Depth', help: 'Makes the weather 3D: tiny ones far away behind the bright parts of the picture, big blurry ones close to your eyes, and near ones move more than far ones when the camera moves. 0 is flat, the normal look.' },
  uWxFly: {
    ...choice(0, 'Falls', ['Down the screen', 'Towards you', 'Away from you']),
    help: 'Towards you is like lying on the ground and looking up: everything floats down around you, and some of it lands on you. Away from you flies off into the distance. Down the screen is the normal look.',
  },
  uWxLand: { ...pct(50, 0, 1), label: 'Lands on you', help: 'How much lands on the screen when it falls Towards you: snow rests there and melts, confetti lies still for a while, rain leaves drops. 0 lets everything float past.' },
  uWxDirection: { ...center(50, -3.1416, 3.1416), label: 'Direction', help: 'Which way everything moves. 50 is the normal way (snow falls down). 75 goes right, 25 goes left, and 0 or 100 turns it upside down. When it falls towards or away from you, this moves the point in the sky it comes from.' },
  uWxSpeed: { ...pct(50, 0, 2), label: 'Speed', help: 'How fast everything moves and twinkles. 0 hangs still in the air, 50 is normal, 100 is three times faster. Lightning keeps its own pace.' },
  uWxSize: { ...center(50, -1.6, 1.6), label: 'Size', help: 'How big each flake, drop, star or light is. 50 is normal, 100 is three times bigger. Bigger ones are also farther apart.' },
  uWxCount: { ...center(50, -3, 3), label: 'Population', help: 'How many there are at once. 0 is only a few, 50 is normal, 100 fills the screen. Light leaks and lightning get weaker or stronger.' },
  uWxRandom: { ...pct(50, 0, 2), label: 'Randomness', help: 'How messy it looks. 0 lines everything up in neat rows, 50 is normal, 100 mixes big and small and gathers them in groups.' },
  uWxSoft: { ...pct(50, 0.05, 1.95), label: 'Softness', help: 'The edges. 0 is sharp like cut paper, 50 is normal, 100 is blurry like far out of focus.' },
  uWxStrength: { ...pct(100, 0, 1), label: 'Visibility', help: 'How solid everything looks. 100 is fully visible, lower lets the picture show through, 0 hides it all.' },
  uWxGlow: { ...pct(0, 0, 1), label: 'Glow', help: 'A soft light around every flake, drop and star. 0 is off.' },
  uWxGust: { ...pct(0, 0, 1), label: 'Gusts', help: 'The wind swells and drops, now from one side and then the other. Moves snow, rain and confetti. 0 is steady air.' },
  uWxSwirl: { ...pct(0, 0, 1), label: 'Swirl', help: 'Bends the paths, so things float along curves as if in moving air. 0 is straight.' },
  uWxColor: {
    ...choice(0, 'Color', ['Their own', ...WEATHER_COLORS]),
    help: 'One color for all the weather effects. Their own keeps the normal colors. From the picture takes the color of whatever is behind, and My color is any color you pick in the row below. Each effect also has a color of its own, which goes before this.',
  },
  ...myColor('uWx', [255, 140, 60]),
}).map(([key, spec]) => [key, { ...spec, extra: true }]));

// Size and Population of one effect, on top of the shared ones, so their reach is wide.
const ownSize = (label, help) => ({ ...center(50, -2, 2), label, help: `${help} 50 is normal, 100 is four times bigger, 0 four times smaller. Bigger ones are also farther apart.` });
const ownCount = (label, help) => ({ ...center(50, -3, 3), label, help: `${help} 50 is normal, 0 is only a few, 100 is the most that fit.` });
const ownSpeed = (label, help) => ({ ...pct(50, 0, 2), label, help: `${help} 0 stands still, 50 is normal, 100 is three times faster.` });

/**
 * The settings of one weather effect alone: a folder for each inside Weather & Sparkle. `effect` is
 * the slider that switches it on. The normal values draw it as it always was.
 */
export const WEATHER_OWN_SECTIONS = [
  ['Snow settings', 'uFxSnow', {
    ...ownColor('uSnow', 'Snow color', 'the snow, and of snow on the ground', [150, 200, 255]),
    uSnowSize: ownSize('Flake size', 'How big the snowflakes are.'),
    uSnowCount: ownCount('Flake count', 'Population: how many snowflakes there are.'),
    uSnowSpeed: ownSpeed('Fall speed', 'How fast the snow falls.'),
    uSnowShape: {
      ...choice(0, 'Flake shape', ['Soft dots', 'Ice crystals', 'Dots and crystals', 'Cherry petals', 'Autumn leaves']),
      help: 'What falls: soft dots (the normal look), six-armed ice crystals, a mix, or tumbling petals or leaves. Make them bigger to see the details.',
    },
    uSnowSway: { ...pct(0, 0, 1), label: 'Sway', help: 'The snow swings from side to side on its way down. 0 is the normal light wobble.' },
    uSnowGround: { ...pct(0, 0, 1), label: 'Snowy ground', help: 'Soft hills of snow on the ground along the bottom of the screen. 0 is none.' },
  }],
  ['Rain settings', 'uFxRain', {
    ...ownColor('uRain', 'Rain color', 'the rain and its splashes', [90, 170, 255]),
    uRainSize: ownSize('Drop size', 'How thick and long the rain streaks are.'),
    uRainCount: ownCount('Drop count', 'Population: how many raindrops there are.'),
    uRainSpeed: ownSpeed('Rain speed', 'How fast the rain falls.'),
    uRainLength: { ...center(50, -2, 2), label: 'Streak length', help: 'Short drops or long streaks. 50 is normal. Longer ones also fall faster.' },
    uRainSplash: { ...pct(0, 0, 1), label: 'Splashes', help: 'Rings spread where drops hit the ground, as if the bottom of the screen were a wet street. 0 is off.' },
    uRainGlass: { ...pct(0, 0, 1), label: 'Drops on glass', help: 'Water drops sit on the screen and run down it, and bend the picture behind them. Higher means more drops. 0 is off.' },
  }],
  ['Confetti settings', 'uFxConfetti', {
    ...ownColor('uConf', 'Confetti color', 'the confetti', [255, 80, 120]),
    uConfSize: ownSize('Paper size', 'How big the pieces of confetti are.'),
    uConfCount: ownCount('Paper count', 'Population: how many pieces of confetti there are.'),
    uConfSpeed: ownSpeed('Tumble speed', 'How fast the confetti falls and tumbles.'),
    uConfShape: {
      ...choice(0, 'Paper shape', ['Paper', 'Dots', 'Stars', 'Hearts', 'Streamers', 'Mixed']),
      help: 'What the confetti is cut into. Streamers are long curly ribbons. Paper is the normal look.',
    },
    uConfShine: { ...pct(0, 0, 1), label: 'Foil shine', help: 'Shiny foil instead of paper: each piece flashes as it turns to the light and is darker on the back. 0 is paper.' },
  }],
  ['Twinkle settings', 'uFxSparkle', {
    ...ownColor('uTwinkle', 'Twinkle color', 'the stars', [255, 210, 110]),
    uTwinkleSize: ownSize('Star size', 'How big the twinkling stars are.'),
    uTwinkleCount: ownCount('Star count', 'Population: how many stars there are.'),
    uTwinkleSpeed: ownSpeed('Twinkle speed', 'How fast the stars go on and off.'),
    uTwinkleShape: {
      ...choice(0, 'Star shape', ['Four points', 'Six points', 'Eight points', 'Glowing dots']),
      help: 'How many rays each star has. Four points is the normal look.',
    },
    uTwinkleRays: { ...pct(50, 0.14, 0.5), label: 'Ray length', help: 'How long the rays of the stars are. 50 is normal. Glowing dots get bigger.' },
  }],
  ['Floating light settings', 'uFxBokeh', {
    ...ownColor('uLights', 'Light color', 'the floating lights', [255, 150, 70]),
    uLightsSize: ownSize('Light size', 'How big the floating lights are.'),
    uLightsCount: ownCount('Light count', 'Population: how many floating lights there are.'),
    uLightsSpeed: ownSpeed('Float speed', 'How fast the lights float.'),
    uLightsShape: {
      ...choice(0, 'Light shape', ['Circles', 'Hexagons', 'Rings', 'Hearts', 'Soap bubbles']),
      help: 'The shape of each light. Hexagons look like a camera lens. Circles is the normal look.',
    },
    uLightsRim: { ...pct(0, 0, 1), label: 'Bright rim', help: 'A brighter edge around each light, as in photos taken at night. 0 is off.' },
  }],
  ['Light leak settings', 'uFxLeak', {
    uLeakSize: { ...center(50, -2, 2), label: 'Leak size', help: 'How far the glow reaches into the picture. 50 is normal.' },
    uLeakSpeed: ownSpeed('Leak speed', 'How fast the glows wander.'),
    uLeakColors: {
      ...choice(0, 'Leak colors', ['Sunset', 'Ocean', 'Northern lights', 'Gold', 'Slow rainbow', 'My color']),
      help: 'The two colors of the light leaks. Sunset is the normal look. My color is any color you pick in the row below. Color in Settings for all of them goes before the others.',
    },
    ...myColor('uLeak', [170, 90, 255]),
    uLeakRays: { ...pct(0, 0, 1), label: 'Sun rays', help: 'Beams of light shine in from the top corner and turn slowly, like sun through a window. 0 is off.' },
  }],
  ['Lightning settings', 'uFxLightning', {
    ...ownColor('uBolt', 'Lightning color', 'the flash and the bolts', [170, 130, 255]),
    uBoltFork: { ...pct(0, 0, 1), label: 'Lightning bolts', help: 'Draws a jagged bolt with branches at each flash. Higher is brighter and thicker. 0 is only the flash.' },
    uBoltFlash: { ...pct(100, 0, 1), label: 'Flash brightness', help: 'How much the whole picture lights up. 100 is normal, 0 shows only the bolts.' },
  }],
].map(([title, effect, specs]) => ({
  title, effect, specs: Object.fromEntries(Object.entries(specs).map(([key, spec]) => [key, { ...spec, extra: true }])),
}));

/** Whole "Weather & Sparkle" section, on every visual. */
export const WEATHER_UNIFORMS = Object.assign({}, WEATHER_EFFECT_UNIFORMS, WEATHER_SHARED_UNIFORMS, ...WEATHER_OWN_SECTIONS.map(({ specs }) => specs));

/** "Retro & TV" section: old screens, tapes and film, on every visual. */
export const RETRO_UNIFORMS = {
  uFxRetroColors: {
    ...choice(0, 'Retro colors', [
      'Off', 'Game Boy', 'Green screen', 'Amber screen', 'Sepia photo', 'Heat camera', 'Night vision', 'Black & white',
    ]),
    help: 'Repaints the picture with the colors of an old device: a Game Boy, a green or amber computer screen, an old photo, a heat camera, night vision. Off keeps the real colors.',
  },
  uFxDither: { ...pct(0, 0, 1), label: 'Dither dots', help: 'Fewer colors, mixed with a fine checker pattern like old computer games. 0 is off.' },
  uFxCrt: { ...pct(0, 0, 1), label: 'Old TV screen', help: 'Bends the picture like a curved tube TV, with rounded dark corners and a fine color grid. 0 is flat.' },
  uFxVhs: { ...pct(0, 0, 1), label: 'Video tape wobble', help: 'Lines jitter sideways and colors bleed, like a worn VHS tape. 0 is off.' },
  uFxRollBar: { ...pct(0, 0, 1), label: 'Rolling bar', help: 'A bright band slowly rolls up the screen, like an old TV. 0 is off.' },
  uFxStatic: { ...pct(0, 0, 1), label: 'TV static', help: 'Mixes in black-and-white TV snow. 0 is off.' },
  uFxOldFilm: { ...pct(0, 0, 1), label: 'Old film', help: 'Brown tint, flicker, scratches and dust, like a very old movie. 0 is off.' },
};

/** Order must match MATERIALS in src/surfaceMaps.js. Presets store the number, so add new ones at the end. */
const SURFACE_TEXTURES = ['Smooth', 'Stone', 'Hammered metal', 'Brushed metal', 'Leather', 'Wood', 'Cloth', 'Cracked clay', 'Bricks'];

/** "Surface & Texture" section (src/surface.js): shine and bumps, on every visual. `extra`: Randomize and Auto leave them alone. */
export const SURFACE_UNIFORMS = {
  uSurfShine: {
    ...pct(100, 0, 1), label: 'Shine', extra: true,
    help: 'How shiny everything is. 100 is the normal look. Lower takes away reflections and bright highlights, and 0 is matte, like chalk or paper.',
  },
  uSurfTexture: {
    ...choice(0, 'Texture', SURFACE_TEXTURES), extra: true,
    help: 'What the surfaces are made of. The bumps catch the light, so shapes look like real stone, leather or wood. On flat visuals the picture looks printed on the material. Smooth is the normal look.',
  },
  uSurfBump: {
    ...pct(50, 0.05, 1.35), label: 'Bump height', extra: true,
    help: 'How deep the texture is. Low is a light touch, high is rough. Needs Texture.',
  },
  uSurfWear: {
    ...pct(50, 0, 1), label: 'Wear', extra: true,
    help: 'How old and used the material is. 0 is brand new. Higher rubs the color off, leaves dirt in the hollows and makes the shine patchy. Needs Texture.',
  },
  uSurfSize: {
    ...center(50, -1.6, 1.6), label: 'Texture size', extra: true,
    help: 'How big the grain, dents or bricks are. 50 is normal, 100 is three times bigger. Needs Texture.',
  },
};

/** Everything the final pass reads. Defaults leave the picture untouched. */
export const POST_UNIFORMS = {
  ...FILTER_UNIFORMS, ...MIRROR_UNIFORMS, ...DEPTH_UNIFORMS, ...WEATHER_UNIFORMS, ...RETRO_UNIFORMS,
  ...SURFACE_UNIFORMS,
};

/**
 * Camera moves for the finished picture, on every visual (applied in the final pass).
 * 50 on the centered sliders means "no change"; 0 on the others means off.
 */
export const CAMERA_UNIFORMS = {
  uViewZoom: { value: 50, min: 0, max: 100, step: 1, kind: 'zoom', shaderMin: -1.2, shaderMax: 1.2, label: 'Camera zoom' },
  uViewRotate: { ...center(50, -3.1416, 3.1416), label: 'Camera angle' },
  uViewSpin: { ...center(50, -0.6, 0.6), label: 'Keep turning' },
  uViewPulse: { ...pct(0, 0, 0.22), label: 'Zoom pulse' },
  uViewOrbit: { ...pct(0, 0, 0.12), label: 'Orbit drift' },
  uViewSway: { ...pct(0, 0, 0.35), label: 'Sway' },
  uViewFollow: { ...pct(0, 0, 0.14), label: 'Follow pointer' },
  // Not part of the ripples: what a click does inside the visual (src/taps.js). Older presets don't
  // have it, so they get the normal value; nothing changes until someone clicks.
  uViewTap: { ...pct(50, 0, 2), label: 'Click action', extra: true },
  uViewRipple: { ...pct(35, 0, 1), label: 'Tap ripples' },
  // Added Dec 2026. The defaults match the old single-ring ripple, so older presets look the same.
  uViewRippleStyle: {
    value: 0, min: 0, max: 5, step: 1, kind: 'options', label: 'Ripple style',
    options: { Rings: 0, Splash: 1, Swirl: 2, Shockwave: 3, Jelly: 4, Bubble: 5 },
  },
  uViewRippleSize: { ...pct(50, 0.4, 1.6), label: 'Ripple size' },
  uViewRippleGlow: { ...pct(0, 0, 1), label: 'Ripple glow' },
  uViewRippleAuto: {
    value: 0, min: 0, max: 3, step: 1, kind: 'options', label: 'Ripples by themselves',
    options: { Off: 0, 'On the beat': 1, Rain: 2, 'Beat, from the middle': 3 },
  },
  // More ripple options. 50 on the first two and on Rain amount is ×1, so the defaults change nothing.
  uViewRippleSpeed: {
    value: 50, min: 0, max: 100, step: 1, kind: 'zoom', shaderMin: -1.6, shaderMax: 1.6, label: 'Ripple speed',
    help: 'How fast ripples run. 50 is normal, left is slow motion, right is quick.',
  },
  uViewRippleLast: {
    value: 50, min: 0, max: 100, step: 1, kind: 'zoom', shaderMin: -1.4, shaderMax: 1.4, label: 'Ripple length',
    help: 'How long a ripple keeps going before it fades away. 50 is normal.',
  },
  uViewRippleRings: {
    ...count(1, 1, 5), label: 'Ripples per click',
    help: 'How many ripples follow each other out from the same spot. Works with every Ripple style, and with taps, beats and rain.',
  },
  uViewRippleColor: {
    // Order must match RIPPLE_TINTS in src/Visualizer.js.
    ...choice(0, 'Ripple color', [
      'No color', 'Rainbow', 'New color each time', 'Gold', 'Blue', 'Pink', 'Green', 'Violet',
    ]),
    help: 'Colors the picture where a ripple passes. No color leaves the colors alone. Ripple glow adds light on top.',
  },
  uViewRippleLight: {
    ...choice(0, 'Ripples do', ['Bend the picture', 'Only light it up']),
    help: 'Bend the picture pushes it around. Only light it up leaves the shapes still and sends rings of light instead; Ripple glow sets how bright.',
  },
  uViewRippleDrag: {
    ...pct(0, 0, 1), label: 'Ripples while dragging',
    help: 'Leaves a trail of ripples behind the mouse or finger while you drag. 0 is off, higher puts them closer together.',
  },
  uViewRippleRain: {
    value: 50, min: 0, max: 100, step: 1, kind: 'zoom', shaderMin: -1.5, shaderMax: 1.5, label: 'Rain amount',
    help: 'How many ripples fall when Ripples by themselves is set to Rain. 50 is normal.',
  },
};

/**
 * "Auto mouse", inside Camera & Motion: an invisible hand that drags the picture along a
 * pattern (src/autoMouse.js). Off by default. Tagged `extra`, so Randomize and Auto
 * never switch it on; the shaders don't read these keys.
 */
export const MOUSE_UNIFORMS = Object.fromEntries(Object.entries({
  uMousePath: {
    // Order must match PATHS in src/autoMouse.js.
    ...choice(0, 'Pattern', [
      'Off', 'Circle', 'Figure eight', 'Side to side', 'Spiral', 'Flower', 'Loops', 'Star',
      'Straight sides', 'Heart', 'Bounce', 'Scribble',
    ]),
    help: 'Moves the picture by itself, as if someone dragged it with the mouse along this shape. On visuals with trails it draws the shape. Off stops it.',
  },
  uMouseAction: {
    ...choice(0, 'What it moves', ['Drag the picture', 'Glide the camera']),
    help: 'Drag the picture moves the visual itself, so trails draw the pattern. Glide the camera moves the whole finished picture, trails included.',
  },
  uMouseSpeed: { value: 35, min: 0, max: 100, step: 1, kind: 'speed', shaderMin: 0, shaderMax: 1.5, label: 'Move speed', help: 'How fast it goes around. 0 holds still.' },
  uMouseSize: { ...pct(35, 0, 0.6), label: 'Pattern size', help: 'How far it moves from the middle. 100 goes past the top and bottom edges.' },
  uMouseStretch: { ...center(50, -1, 1), label: 'Tall or wide', help: 'Squeezes the pattern. 50 is even; left is tall and thin, right is wide and flat.' },
  uMouseDirection: {
    ...choice(0, 'Direction', ['Clockwise', 'Other way', 'Back and forth']),
    help: 'Which way it goes around. Back and forth turns around after every two rounds.',
  },
  uMousePoints: { ...count(5, 3, 12), label: 'Points or petals', help: 'How many petals, loops, star points or sides. Used by Flower, Loops, Star and Straight sides.' },
  uMouseTurn: { ...center(50, -0.8, 0.8), label: 'Turn the pattern', help: 'Slowly rotates the whole pattern, so each round lands somewhere new. 50 is no turning.' },
  uMouseChange: { ...pct(0, 0, 0.95), label: 'Speed changes', help: 'How much the speed goes up and down. 0 is a steady speed.' },
  uMouseChangeStyle: {
    ...choice(0, 'Change style', ['Smooth waves', 'Random', 'Stop and go']),
    help: 'How the speed changes. Needs Speed changes above 0.',
  },
  uMouseChangePace: { ...pct(30, 0.03, 0.6), label: 'Change how often', help: 'How often the speed changes. Needs Speed changes above 0.' },
  uMouseBreathe: { ...pct(0, 0, 0.9), label: 'Size changes', help: 'Slowly shrinks and grows the pattern while it runs. 0 keeps one size.' },
  uMouseShake: { ...pct(0, 0, 1), label: 'Shaky hand', help: 'Adds small wobbles, like a real hand. 0 is perfectly smooth.' },
  uMouseZoom: { ...pct(0, 0, 0.4), label: 'Zoom in and out', help: 'Zooms gently while it moves, like using the scroll wheel. 0 is off.' },
  uMouseTaps: { ...pct(0, 0, 2), label: 'Taps', help: 'Taps along the way and sends out ripples. 0 is off. Needs Tap ripples above 0.' },
}).map(([key, spec]) => [key, { ...spec, extra: true }]));

/**
 * "Grow & change", inside Movement: the visual grows, blooms, gets old and starts again
 * (src/lifeCycle.js). Off by default. Tagged `extra`, so Randomize and Auto leave it alone. The
 * visuals don't read these keys: LifeCycle turns them into the uLife… numbers of LIFE_GLSL.
 */
export const LIFE_UNIFORMS = Object.fromEntries(Object.entries({
  uLifeAmount: {
    ...pct(0, 0, 1), label: 'Life cycle',
    help: 'The visual grows from a seed, blooms, gets old, rests and starts again as a new one, instead of moving the same way for ever. Higher shows it more strongly. 0 is off.',
  },
  uLifeLength: {
    value: 50, min: 0, max: 100, step: 1, kind: 'zoom', shaderMin: -1, shaderMax: 5, label: 'Length of a life',
    help: 'How long it takes from one seed to the next: half a minute at 0, 4 minutes at 50, half an hour at 100. Needs Life cycle above 0.',
  },
  uLifeFeed: {
    ...pct(50, 0, 2), label: 'Clicks feed it',
    help: 'Every click or tap helps it along: young ones grow faster, old ones bloom once more. In Jellyfish, Metaballs, Aurora, Water, Spiro Marble and Sky Gardens something new grows where you click. 50 is normal, 0 is off. Needs Life cycle above 0.',
  },
  uLifeDiffer: {
    ...pct(50, 0, 1), label: 'New each time',
    help: 'How different the next life is from this one: other colors and shapes. 0 grows the same one again. Needs Life cycle above 0.',
  },
}).map(([key, spec]) => [key, { ...spec, extra: true }]));

/**
 * "Endless zoom", inside Movement: the pictures of the mixer lie in each other and the view sinks into them
 * (src/endlessZoom.js, which reads these keys; no visual does). Off by default. `extra`, so Randomize and
 * Auto leave it alone.
 */
export const DEEP_UNIFORMS = Object.fromEntries(Object.entries({
  uDeepWay: {
    ...choice(0, 'Endless zoom', ['Off', 'Sink in', 'Rise out']),
    help: 'In the middle of the picture is the next picture, and the view sinks into it, on and on. With one visual it lies in itself. Add layers in Visual Settings & Layers and it goes from one visual to the next, and then back to the first. Rise out goes the other way.',
  },
  uDeepSpeed: {
    ...pct(30, 0, 0.45), label: 'Zoom speed',
    help: 'How fast it sinks in or rises out. 30 is slow and easy on the eyes, 0 stands still. Needs Endless zoom.',
  },
  uDeepStep: {
    ...pct(40, 0.8, 2.6), label: 'Distance apart',
    help: 'How deep one picture lies in the other. Low is many pictures close together, high is a small one far away. Far apart also looks softer, because each picture is magnified more. Needs Endless zoom.',
  },
  uDeepShape: {
    ...choice(0, 'Window', ['Round', 'Picture frame', 'Diamond', 'Flower', 'Cloud', 'Melt in']),
    help: 'The shape of the opening to the next picture. Melt in lets only the bright parts of it show until you are close. Needs Endless zoom.',
  },
  uDeepSoft: {
    ...pct(45, 0, 0.85), label: 'Soft edge',
    help: 'How softly one picture goes over into the next. 0 is a sharp edge. Needs Endless zoom.',
  },
  uDeepTwist: {
    ...center(50, -1.5708, 1.5708), label: 'Twist',
    help: 'Turns every next picture a bit further, so you sink in along a spiral. 50 is straight. Needs Endless zoom.',
  },
  uDeepShade: {
    ...pct(30, 0, 0.9), label: 'Shadow at the edge',
    help: 'Darkens the picture around the opening, so the next one looks deeper. 0 is no shadow. Needs Endless zoom.',
  },
  uDeepWhat: {
    ...choice(0, 'What sinks in', ['One after another', 'All together']),
    help: 'One after another gives every visual in the mixer its own turn. All together keeps the layers on top of each other and lays that whole picture in itself. Landscape, City and Water always stay on the main visual. Needs Endless zoom and a layer.',
  },
}).map(([key, spec]) => [key, { ...spec, extra: true }]));

export const GLOBAL_UNIFORMS = {
  ...BACKGROUND_UNIFORMS,
  uSpeed: { value: 13, min: 0, max: 100, step: 1, kind: 'speed', shaderMin: 0, shaderMax: 1.2 },
  uScale: { value: 11, min: 0, max: 100, step: 1, shaderMin: 0.075, shaderMax: 9.1, shaderFar: 34 },
  uComplexity: pct(40, 0.2, 3),
  uBrightness: pct(50, 0.2, 2.5),
  uSaturation: pct(67, 0, 1.5),
  uBloom: pct(40, 0, 2),
  // src/seed.js. `extra`, so Randomize and Auto leave it alone: they move the sliders themselves.
  uVariant: {
    value: 0, min: 0, max: 100, step: 1, kind: 'seed', label: 'Seed', extra: true,
    help: 'Every number is another version of this look: other shapes and places, the same colors. The same number always gives the same version. 0 is the look as it was made.',
  },
  uColorMode: { value: 0, min: 0, max: 11, step: 1, kind: 'colorMode', label: 'Color along' },
  uColorPhase: { ...pct(0, 0, 1), label: 'Color phase' },
  uWhiteness: { ...pct(0, 0, 1), label: 'Whiteness' },
  uBlackness: { ...pct(0, 0, 1), label: 'Blackness' },
  uInvert: { ...toggle(0), label: 'Invert' },
  uPanX: center(50, -15, 15),
  uPanY: center(50, -15, 15),
  uPal0R: { ...rgb(255), label: 'Stop 1 red' },
  uPal0G: { ...rgb(64), label: 'Stop 1 green' },
  uPal0B: { ...rgb(96), label: 'Stop 1 blue' },
  uPal1R: { ...rgb(64), label: 'Stop 2 red' },
  uPal1G: { ...rgb(220), label: 'Stop 2 green' },
  uPal1B: { ...rgb(180), label: 'Stop 2 blue' },
  uPal2R: { ...rgb(80), label: 'Stop 3 red' },
  uPal2G: { ...rgb(120), label: 'Stop 3 green' },
  uPal2B: { ...rgb(255), label: 'Stop 3 blue' },
};

export const SHADER_UNIFORM_TEMPLATES = {
  spocks: {
    uUp: center(50, -0.8, 0.8),
    uDown: center(50, -0.8, 0.8),
    uScaleY: pct(49, 0.9, 1.1),
    uScaleZ: pct(51, 0.9, 1.1),
    uWidth: pct(41, 0.05, 1.2),
    uHeight: pct(41, 0.05, 1.2),
    uStampShape: { value: 0, min: 0, max: 8, step: 1, kind: 'stampShape' },
    uPolygonSides: count(6, 3, 12),
    uRotate: center(62, -4, 4),
    uMyTime: pct(48, 0.1, 2),
    uZoom: { ...center(50, -7, 7), invert: true },
    uRed: rgb(0),
    uGreen: rgb(0),
    uBlue: rgb(155),
    uLineWidth: { ...pct(36, 0.5, 5), label: 'Line thickness' },
    uIterations: count(80, 20, 180),
    ...trailControls(),
    uWidthRand: toggle(0),
    uHeightRand: toggle(0),
    uDepthPulse: toggle(1),
    uColorSpeed: pct(52, 0, 2),
    uPalette: fullPalette(0),
    uObjectScale: objectScale(),
  },
  spiro: {
    uMotion: { value: 0, min: 0, max: 6, step: 1, kind: 'spiroMotion', label: 'Motion' },
    uPointSize: { ...pct(48, 0.35, 2.8), label: 'Orbit size' },
    uPointShape: { value: 1, min: 0, max: 9, step: 1, kind: 'pointShape', label: 'Point shape' },
    uPointRotation: { ...center(50, -3.1416, 3.1416), label: 'Point rotation' },
    uTransparency: { ...pct(8, 1, 0.08), label: 'Transparency' },
    ...trailControls(),
    uGravity: { ...pct(0, 0, 1.6), label: 'Gravity' },
    uGravityAngle: { ...center(50, 0, 6.2831853), label: 'Gravity direction' },
    uOrbitCount: count(36, 1, 200),
    uTwist: pct(28, 0, 3),
    uPulse: pct(12, 0, 0.8),
    // Zoom: the shader stops zooming past 58 (in) and below 12 (out); zoomEnds keep going instead.
    // Default was 64, which looked the same as 58.
    uZoom: { value: 58, min: 0, max: 100, step: 1, kind: 'zoom', shaderMin: -5.2, shaderMax: 6.4, invert: true, zoomEnds: POINT_ZOOM_ENDS },
    uPalette: fullPalette(0),
    uObjectScale: objectScale(),
    uHueShift: pct(50, 0, 1),
    uColorSpeed: pct(55, 0, 2),
    uColorSpread: pct(72, 0.2, 1.5),
    uTintRed: rgb(200),
    uTintGreen: rgb(180),
    uTintBlue: rgb(255),
  },
  kaleido: {
    uSegments: count(8, 3, 32),
    uRingCount: count(6, 2, 14),
    uLineSpacing: { ...pct(50, 0.04, 0.2), label: 'Line spacing' },
    uSpacingMode: { value: 0, min: 0, max: 4, step: 1, kind: 'spacingMode', label: 'Spacing mode' },
    uWarp: pct(30, 0.05, 2),
    uNoise: { ...pct(20, 0, 1), label: 'Noise' },
    uLineWidth: { value: 8, min: 0, max: 100, step: 1, shaderMin: 0.002, shaderMax: 0.2, shaderFar: 4, label: 'Line thickness' },
    uMirrorAngle: { ...center(50, -3.1416, 3.1416), label: 'Mirror angle' },
    uSymmetry: { value: 1, min: 0, max: 3, step: 1, kind: 'symmetry', label: 'Symmetry' },
    uCenterShape: { value: 1, min: 0, max: 7, step: 1, kind: 'shape' },
    uCenterSize: pct(42, 0.1, 0.75),
    uCenterStrength: pct(65, 0.3, 3),
    uShapeCount: count(2, 1, 4),
    uShape2: { value: 3, min: 0, max: 7, step: 1, kind: 'shape' },
    uShape3: { value: 5, min: 0, max: 7, step: 1, kind: 'shape' },
    uShape4: { value: 4, min: 0, max: 7, step: 1, kind: 'shape' },
    uShapeMorph: pct(22, 0, 1.5),
    uZoom: { value: 13, min: 0, max: 100, step: 1, shaderMin: 0.35, shaderMax: 8.95, shaderFar: 24 },
    uPalette: fullPalette(3),
    uObjectScale: objectScale(),
  },
  flow: {
    uPointSize: { value: 28, min: 0, max: 100, step: 1, kind: 'flowPoint', label: 'Point size' },
    uSizeSpread: { ...pct(0, 0, 1), label: 'Size mix' },
    uFieldShape: { value: 0, min: 0, max: 8, step: 1, kind: 'fieldShape', label: 'Field shape' },
    uShapeSize: { value: 50, min: 0, max: 100, step: 1, shaderMin: 0.2, shaderMax: 1.8, label: 'Shape size' },
    uMotion: { value: 0, min: 0, max: 8, step: 1, kind: 'flowMotion', label: 'Motion' },
    // Zoom: the shader stopped zooming past 62 (in) and below 22 (out). Default was 64, same look as 62.
    uZoom: { value: 62, min: 0, max: 100, step: 1, kind: 'zoom', shaderMin: -5.2, shaderMax: 6.4, invert: true, zoomEnds: { low: [22, 5.45], high: [62, -6.52] } },
    uParticleCount: {
      value: 35,
      min: 5,
      max: 100,
      step: 1,
      kind: 'particles',
      shaderMin: 2000,
      shaderMax: 30000,
      rebuild: true,
    },
    uFieldScale: pct(40, 0.5, 6),
    uNoiseScale: pct(32, 0.3, 5),
    ...trailControls(),
    uHueShift: pct(22, 0, 1),
    uColorSpeed: pct(40, 0, 2),
    uLogoCollider: toggle(0),
    uLogoColliderBounce: pct(48, 0.2, 2.6),
    uPalette: fullPalette(0),
    uObjectScale: objectScale(),
  },
  metaballs: {
    uBallCount: count(7, 3, 12),
    uSoftness: pct(35, 0.2, 1.2),
    uEdgeGlow: { ...pct(40, 0, 3), help: 'Light around the rim of the balls. When the balls fill the whole screen no rim is left to see: make them smaller with Ball size or Zoom.' },
    uDrift: { ...pct(55, 0, 1.2), label: 'Drift' },
    uWarp: { ...pct(30, 0, 1), label: 'Wander' },
    uNoise: { ...pct(0, 0, 1), label: 'Noise' },
    uZoom: { value: 10, min: 0, max: 100, step: 1, shaderMin: 0.4, shaderMax: 8.8, shaderFar: 22 },
    uPalette: fullPalette(0),
    uObjectScale: objectScale(),
  },
  wormhole: {
    uChevrons: count(8, 4, 16),
    uRingSize: pct(55, 0.4, 1.4),
    uRingWidth: pct(38, 0.15, 1.2),
    uTunnelDepth: pct(58, 0.35, 2.2),
    uSwirl: pct(48, 0, 3.2),
    uNoise: { ...pct(0, 0, 1), label: 'Noise' },
    uHorizonGlow: pct(68, 0, 2.5),
    uChevronGlow: pct(52, 0, 2.2),
    uLineThickness: { ...pct(50, 0.2, 1.8), label: 'Line thickness' },
    uTrailShape: { value: 0, min: 0, max: 11, step: 1, kind: 'trailShape' },
    uZoom: { value: 13, min: 0, max: 100, step: 1, shaderMin: 0.35, shaderMax: 7.75, shaderFar: 20 },
    uPalette: fullPalette(3),
    uObjectScale: objectScale(),
    uHueShift: pct(50, 0, 2),
    uColorSpeed: pct(42, 0, 1.6),
    uColorSpread: pct(72, 0.15, 1.8),
    uTintRed: rgb(90),
    uTintGreen: rgb(175),
    uTintBlue: rgb(255),
  },
  // Rooms you stand inside.
  mirrors: {
    uPalette: fullPalette(9),
    uLampShape: {
      ...choice(0, 'Lights', ['Globes', 'Paper lanterns', 'Cubes', 'Rings']),
      help: 'What hangs in the mirror room: round globes, ribbed paper lanterns, glowing cubes or tumbling rings.',
    },
    uLampCount: { ...count(6, 1, 9), label: 'How many lights', help: 'How many lights really hang in the room. The mirrors turn them into hundreds.' },
    uLampSize: { ...pct(40, 0.03, 0.26), label: 'Light size', help: 'How big each light is.' },
    uSwing: { ...pct(40, 0, 1.6), label: 'Swing', help: 'How far the lights swing around where they hang. 0 holds them still.' },
    uFrames: { ...pct(35, 0, 1.4), label: 'Mirror frames', help: 'The glowing lines where two mirrors meet. 0 hides them, so the room has no visible walls.' },
    uSpin: { ...pct(30, 0, 1.5), label: 'Look around', help: 'How far the view slowly turns and drifts through the room. 0 stands still.' },
    uGlow: { ...pct(48, 0, 1.4), label: 'Glow' },
    uFog: { ...pct(30, 0, 1), label: 'Mirror fade', help: 'How much light is lost in every mirror. 0 looks endless; high shows only the first reflections.' },
    uZoom: { ...pct(42, 0.3, 1.8), shaderFar: 5.2 },
  },
  blocks: {
    uPalette: fullPalette(6),
    uBlockMove: {
      ...choice(0, 'Movement', ['Swell', 'Pistons', 'Rings', 'Stairs', 'City']),
      help: 'How the blocks slide in and out: soft waves, each on its own, spreading rings, moving stairs, or slow towers.',
    },
    uBlockPush: { ...pct(55, 0, 0.72), label: 'Push', help: 'How far the blocks come out of the walls. 0 makes the walls flat.' },
    uBlockSize: { ...pct(35, 0.16, 0.95), label: 'Block size', help: 'How big each block is. Low is many small ones.' },
    uHallWidth: { ...pct(45, 0.8, 3), label: 'Hall width', help: 'How far apart the left and right walls are.' },
    uSpin: { ...pct(30, 0, 1.5), label: 'Drift', help: 'How far the view slowly glides along the hall. 0 stands still.' },
    uGlow: { ...pct(48, 0, 1.4), label: 'Glow', help: 'The light that leaks out between the blocks.' },
    uFog: { ...pct(30, 0, 1), label: 'Fog' },
    uZoom: { ...pct(42, 0.3, 1.8), shaderFar: 5.2 },
  },
  cave: {
    uPalette: fullPalette(9),
    uCrystals: { ...pct(65, 0, 1), label: 'Crystals', help: 'How many groups of glowing crystals grow in the cave. 0 = none.' },
    uCrystalSize: { ...pct(45, 0.4, 1.7), label: 'Crystal size', help: 'How tall and thick the crystals are.' },
    uStone: { ...pct(60, 0, 1.2), label: 'Hanging stone', help: 'How far the stone spikes hang down from the roof. 0 = a smooth roof.' },
    uRipple: { ...pct(35, 0, 2), label: 'Lake waves', help: 'How much the lake moves. 0 is a perfect mirror.' },
    uShimmer: { ...pct(35, 0, 1.4), label: 'Water light', help: 'The dancing light the water throws onto the rock. 0 = off.' },
    uSpin: { ...pct(30, 0, 1.5), label: 'Drift', help: 'How far the view slowly glides through the cave. 0 stands still.' },
    uGlow: { ...pct(48, 0, 1.4), label: 'Glow' },
    uFog: { ...pct(30, 0, 1), label: 'Fog' },
    uZoom: { ...pct(42, 0.3, 1.8), shaderFar: 5.2 },
  },
  // Scenes: a sky, a show, a window, the deep sea, a machine.
  aurora: {
    uPalette: fullPalette(34),
    uAuroraAngle: { ...center(50, -3.14159, 3.14159), label: 'Direction', help: 'Which way the light streams. 50 = up, 25 = left, 75 = right, 0 and 100 = down.' },
    uAuroraDrift: { ...center(60, -0.7, 0.7), label: 'Drift', help: 'How fast the curtains glide along, and which way. 50 = they stay in place, lower = to the left, higher = to the right.' },
    uCurtains: { ...count(3, 1, 6), label: 'Curtains', help: 'How many curtains of light hang in the sky.' },
    uCurtainHeight: { ...pct(50, 0.05, 0.55), label: 'Curtain height', help: 'How far the light reaches.' },
    uCurtainRays: { ...pct(45, 0, 1), label: 'Rays', help: 'Splits the curtains into rays. 0 = soft even bands.' },
    uSkyBlend: { ...pct(65, 0, 1), label: 'Blending', help: 'How softly the curtains and their colors melt into each other. 0 = clear curtains with a sharp lower edge.' },
    uSkyDance: { ...pct(45, 0, 1.6), label: 'Folds', help: 'How strongly the curtains wave and fold. 0 = straight bands.' },
    uStarCount: { ...pct(35, 0, 1), label: 'Stars' },
    uGlow: { ...pct(50, 0, 1.4), label: 'Glow' },
    uZoom: { ...pct(50, 0.4, 1.6), shaderFar: 6 },
  },
  coderain: {
    uPalette: fullPalette(29),
    uLetterSize: { ...pct(40, 0.018, 0.085), label: 'Letter size' },
    uStreams: { ...pct(60, 0.08, 1), label: 'Streams', help: 'How many columns have a stream of letters.' },
    uStreamLength: { ...pct(45, 0.08, 1), label: 'Stream length', help: 'How long the fading tail behind each stream is.' },
    uStreamMix: { ...pct(60, 0, 1), label: 'Mixed speeds', help: 'How different the speeds of the streams are. 0 = all the same.' },
    uLetterChange: { ...pct(35, 0, 2.5), label: 'Letters change', help: 'How often a letter turns into another one. 0 = never.' },
    uRainLayers: { ...count(2, 1, 4), label: 'Layers', help: 'Sheets of rain behind each other, smaller and dimmer further back.' },
    uHeadLight: { ...pct(60, 0, 1.6), label: 'Bright first letter', help: 'How white the lowest letter of each stream shines.' },
    uGlow: { ...pct(45, 0, 1.6), label: 'Glow' },
    uZoom: { ...pct(50, 0.4, 1.6), shaderFar: 6 },
  },
  smoke: {
    uPalette: fullPalette(33),
    uSmokeKind: {
      ...choice(0, 'Kind', ['Clouds', 'Rising column', 'Low fog']),
      help: 'Clouds fill the screen, Rising column climbs from one spot like incense, Low fog drifts along the floor.',
    },
    uPuffSize: { ...pct(50, 0.14, 0.75), label: 'Puff size' },
    uThickness: { ...pct(50, 0, 1), label: 'Thickness', help: 'How much smoke there is. Low leaves dark gaps, high fills the picture.' },
    uCurl: { ...pct(50, 0, 1), label: 'Curls', help: 'How much the smoke folds and swirls. 0 = plain puffs.' },
    uWisps: { ...pct(45, 0, 1), label: 'Fine wisps', help: 'Adds thin detail to the big soft shapes.' },
    uRise: { ...pct(40, 0, 1.2), label: 'Drift speed', help: 'How fast the smoke rises or drifts. The curls keep moving at 0.' },
    uGlow: { ...pct(50, 0, 1.6), label: 'Glow' },
    uZoom: { ...pct(50, 0.4, 1.6), shaderFar: 6 },
  },
  fireworks: {
    uPalette: fullPalette(8),
    uFireworkKind: {
      ...choice(0, 'Kind', ['Mixed', 'Ball', 'Ring', 'Willow', 'Palm', 'Heart']),
      help: 'The shape of the bursts: round balls, rings, hanging willows, thick palms or hearts. Mixed uses all but the hearts.',
    },
    uShells: { ...count(5, 1, 10), label: 'Rockets', help: 'How many rockets are in the air at the same time.' },
    uClimbSpeed: { ...pct(50, 0.42, 0.06), label: 'Shooting speed', help: 'How fast the rockets shoot up. Low is a slow climb, high is there at once.' },
    uBurstSpeed: { ...center(50, -1, 1), label: 'Explosion speed', help: 'How fast the bursts fly open. Low opens like a slow flower, high is a sudden bang.' },
    uBurstSize: { ...pct(50, 0.1, 0.5), label: 'Burst size' },
    uSparkCount: { ...pct(45, 12, 70), label: 'Sparks', help: 'How many sparks fly out of each burst.' },
    uSparkTail: { ...pct(45, 0, 1), label: 'Trail length', help: 'How long the trail behind each spark and rocket lasts. 0 = only dots.' },
    uSparkFall: { ...pct(40, 0, 1), shaderFar: 2.4, label: 'Gravity', help: 'How strongly the sparks are pulled down. Their trails bend along. 0 = they float.' },
    uGlow: { ...pct(50, 0, 1.4), label: 'Glow' },
    uZoom: { ...pct(50, 0.4, 1.6), shaderFar: 6 },
  },
  particles: {
    uPalette: fullPalette(9),
    uDance: {
      ...choice(0, 'What they do', ['Currents', 'Galaxy', 'Fountain', 'Tornado', 'Shapes', 'Sea']),
      help: 'How the particles move: along streams, as a turning galaxy, up from a fountain, around in a tornado, together as shapes, or as waves on a sea.',
    },
    uGrainForm: {
      ...choice(0, 'Shape', ['Taking turns', 'Ball', 'Ring', 'Heart', 'Cube', 'Knot']),
      help: 'The shape they build when What they do is on Shapes. Taking turns goes from one to the next.',
    },
    uGalaxy: {
      ...choice(0, 'Galaxy', GALAXY_NAMES),
      help: 'The kind of galaxy they build when What they do is on Galaxy: spirals, a ring, a wheel, a sombrero seen from the side, two that meet, and more. Taking turns goes from one to the next.',
    },
    uGrains: { ...pct(45, 0.06, 1), label: 'Particles', help: 'How many particles there are, from a few hundred to 65,000. Quality Lite stops at 16,000.' },
    uGrainLook: { ...choice(0, 'Look', ['Dots', 'Stars', 'Bubbles', 'Hearts']), help: 'What each particle looks like. Turn up Particle size to see it well.' },
    uGrainSize: { ...pct(25, 0.0009, 0.013), label: 'Particle size' },
    uGrainMix: { ...pct(55, 0, 1), label: 'Big and small', help: 'How much the particles differ in size. 0 = all the same.' },
    uGrainTail: { ...pct(35, 0, 1), label: 'Streaks', help: 'Stretches moving dots into streaks. 0 = round dots. Only for the look Dots.' },
    uGrainForce: { ...pct(50, 0, 2), label: 'Energy', help: 'How strong the movement is: faster streams, a quicker turning galaxy, tornado or shape, a higher fountain, bigger waves.' },
    uGrainSwirl: { ...pct(25, 0, 1.4), label: 'Turbulence', help: 'Stirs the particles about, like wind. 0 = they fly neatly.' },
    uGrainHold: { ...pct(55, 0, 1), label: 'Hold together', help: 'High keeps them close to their path or shape and brings them back quickly after a push. Low lets them float off.' },
    uGlow: { ...pct(40, 0, 1.4), label: 'Glow' },
    uZoom: { ...pct(50, 0.4, 1.6), shaderFar: 6 },
  },
  // Scenery: dark and quiet, to lie on top of another visual as a mixer layer.
  landscape: {
    uPalette: fullPalette(34),
    uRidges: { ...count(3, 1, 5), label: 'Ridges', help: 'How many rows of hills stand behind each other.' },
    uRidgeHeight: { ...pct(40, 0.02, 0.55), label: 'Hill height', help: 'Low is nearly flat land, high is mountains.' },
    uRidgeRough: { ...pct(20, 0, 1), label: 'Rough edges', help: 'Low is soft round hills, high is jagged rock.' },
    uRidgeLevel: { ...pct(30, -0.5, 0.2), label: 'Horizon', help: 'How high up in the picture the land begins.' },
    uRidgeMist: { ...pct(35, 0, 1), label: 'Mist', help: 'Pale air between the rows of hills. 0 = plain dark shapes.' },
    uRidgeTint: { ...pct(45, 0, 1), label: 'Color', help: 'How much the land takes on the colors of the palette. 0 = gray blue.' },
    uRidgeSky: { ...pct(35, 0, 1), label: 'Horizon glow', help: 'A soft light behind the hills. 0 = none.' },
    uRidgeTravel: { ...pct(0, 0, 0.6), label: 'Travel', help: 'Slowly glides along the hills. 0 = stands still.' },
    uZoom: { ...pct(50, 0.4, 1.6), shaderFar: 6 },
  },
  city: {
    uPalette: fullPalette(8),
    uSkylineHeight: { ...pct(40, 0.05, 0.6), label: 'Building height' },
    uSkylineWidth: { ...pct(40, 0.04, 0.16), label: 'Building width' },
    uSkylineLevel: { ...pct(25, -0.5, 0.2), label: 'Street level', help: 'How high up in the picture the city stands.' },
    uSkylineWindows: { ...pct(40, 0, 1), label: 'Lit windows', help: 'How many windows are lit. They go on and off slowly. 0 = plain dark shapes.' },
    uSkylineTint: { ...pct(35, 0, 1), label: 'Color', help: 'How much the city takes on the colors of the palette. 0 = gray.' },
    uSkylineHaze: { ...pct(35, 0, 1), label: 'City glow', help: 'The soft light of the city behind the buildings. 0 = none.' },
    uZoom: { ...pct(50, 0.4, 1.6), shaderFar: 6 },
  },
  water: {
    uPalette: fullPalette(34),
    uShoreLevel: { ...pct(35, -0.5, 0.2), label: 'Water level', help: 'How high the water stands in the picture.' },
    uShoreMirror: { ...pct(65, 0, 1), label: 'Mirror', help: 'How clearly the water mirrors the picture above it. 0 = dark water.' },
    uShoreWaves: { ...pct(30, 0, 1.6), label: 'Waves', help: 'How much the water moves. 0 is a perfect mirror.' },
    uShoreWaveSize: { ...pct(40, 0.4, 2.4), label: 'Wave size' },
    uShoreBlur: { ...pct(35, 0, 1), label: 'Soft mirror', help: 'Blurs the mirror picture, more so toward you. 0 = sharp.' },
    uShoreTint: { ...pct(45, 0, 2), label: 'Shine', help: 'The color of the water itself, strongest at the shore.' },
    uZoom: { ...pct(50, 0.4, 1.6), shaderFar: 6 },
  },
  rain: {
    uPalette: fullPalette(40),
    uDropCount: { ...pct(55, 0, 1), label: 'Drops', help: 'How many drops sit and run on the glass. 0 = a nearly dry window.' },
    uDropSize: { ...pct(45, 0.5, 1.7), label: 'Drop size' },
    uSlide: { ...pct(45, 0, 2), label: 'Running down', help: 'How fast the big drops run down the glass. 0 = they hang still.' },
    uMist: { ...pct(35, 0, 1), label: 'Misty glass', help: 'How fogged up the window is. Running drops wipe it clear.' },
    uLightSize: { ...pct(50, 0.12, 0.62), label: 'Blur circles', help: 'How big the out-of-focus lights are, as with a camera lens.' },
    uLightCount: { ...pct(55, 0.05, 1), label: 'City lights', help: 'How many lights shine outside.' },
    uTraffic: { ...pct(35, 0, 1.6), label: 'Moving lights', help: 'How fast the lights glide past. 0 = the city stands still.' },
    uGlow: { ...pct(50, 0, 1.4), label: 'Glow' },
    uZoom: { ...pct(50, 0.4, 1.6), shaderFar: 6 },
  },
  jelly: {
    uPalette: fullPalette(35),
    uSwarm: { ...count(6, 1, 9), label: 'Jellyfish', help: 'How many jellyfish swim in the picture.' },
    uSwimUp: { ...pct(40, 0, 1), label: 'Rising', help: 'How fast they swim up. When one leaves at the top, a new one comes up from below. 0 = they stay where they are.' },
    uSwarmKinds: { ...pct(80, 0, 1), label: 'Different kinds', help: 'Mixes moon jellies, striped sea nettles, box jellies, lion\'s manes and more, small and big. 0 = all the same kind.' },
    uBellSize: { ...pct(45, 0.05, 0.24), label: 'Size' },
    uTentacleLength: { ...pct(50, 0.8, 5), label: 'Tentacles', help: 'How long the threads under the bell are.' },
    uFrills: { ...pct(55, 0, 1), label: 'Frilly arms', help: 'The soft lace arms in the middle. 0 = only thin threads.' },
    uSwimPulse: { ...pct(55, 0, 1.6), label: 'Swimming', help: 'How strongly the bells squeeze and push. 0 = they just float.' },
    uCurrent: { ...pct(40, 0, 1.6), label: 'Current', help: 'How much the water sways them from side to side. 0 = still water.' },
    uDeepWater: { ...pct(45, 0, 1), label: 'Depth', help: 'How deep down we are. Low is bright blue water, high is nearly black.' },
    uGlow: { ...pct(50, 0, 1.4), label: 'Glow' },
    uZoom: { ...pct(50, 0.4, 1.6), shaderFar: 6 },
  },
  // Solarpunk. Sky Gardens and Garden Town share Time of day, and all three share Natural colors.
  skygarden: {
    uPalette: fullPalette(34),
    uIslands: { ...count(5, 1, 8), label: 'Islands', help: 'How many islands float in the sky.' },
    uIslandSize: { ...pct(45, 0.09, 0.42), label: 'Island size' },
    uGreenery: { ...pct(70, 0, 1), label: 'Trees & vines', help: 'How much grows on the islands. 0 = only grass.' },
    uHomes: { ...pct(65, 0, 1), label: 'Homes & windmills', help: 'How many islands have a greenhouse, a garden tower or a house with a sun roof, and a windmill. 0 = nobody lives there.' },
    uWaterfalls: { ...pct(50, 0, 1), label: 'Waterfalls', help: 'How many islands have a brook that falls off the edge, and how wide it is. 0 = none.' },
    uIslandDrift: { ...pct(35, 0, 1.6), label: 'Drifting', help: 'How fast the islands and the clouds glide by. 0 = they hang still.' },
    uWindPower: { ...pct(40, 0, 1.6), label: 'Wind', help: 'How fast the windmills turn. 0 = no wind.' },
    uDayHour: dayHour(78),
    uCloudSea: { ...pct(55, 0, 1), label: 'Sea of clouds', help: 'How high the clouds under the islands reach. 0 = clear air.' },
    uNatural: natural(85),
    uGlow: { ...pct(50, 0, 1.4), label: 'Glow', help: 'The light around the sun, and in the windows in the evening.' },
    uZoom: { ...pct(50, 0.4, 1.6), shaderFar: 6 },
  },
  sunwindow: {
    uPalette: fullPalette(39),
    uSunPetals: { ...count(18, 8, 36), label: 'Petals', help: 'How many petals the sunflower has in each of its two rings.' },
    uSunSize: { ...pct(50, 0.1, 0.42), label: 'Flower size' },
    uRayPanes: { ...count(12, 4, 24), label: 'Rays', help: 'How many rays of glass run through each half of the sky.' },
    uWhiplash: { ...pct(55, 0, 1), label: 'Curves', help: 'How much rays, hills and vines bend. 0 = straight and strict, 100 = like plants in the wind.' },
    uVines: { ...pct(80, 0, 1), label: 'Vines', help: 'How high the plants climb on both sides. 0 = none.' },
    uGlassHills: { ...pct(55, 0, 1), label: 'Hills', help: 'How high the green hills and the river stand. 0 = only sky.' },
    uLead: { ...pct(40, 0, 0.009), label: 'Lead lines', help: 'How thick the dark metal between the pieces of glass is. 0 = none.' },
    uDaylight: { ...pct(60, 0, 1), label: 'Sunlight', help: 'How strongly the sun shines through the window from outside.' },
    uSunWander: { ...pct(35, 0, 1.6), label: 'Sun wanders', help: 'How fast the bright spot travels behind the glass. 0 = it stays where it is.' },
    uNatural: natural(85),
    uGlow: { ...pct(50, 0, 1.4), label: 'Glow', help: 'The warm haze where the sunlight comes through.' },
    uZoom: { ...pct(50, 0.4, 1.6), shaderFar: 6 },
  },
  gardentown: {
    uPalette: fullPalette(54),
    uTownPlan: { ...choice(0, 'Town plan', ['Open country', 'Round town']), help: 'Open country slides by under you. Round town lies in rings around a square, and you sink toward it without ever landing.' },
    uPlotSize: { ...pct(45, 0.1, 0.5), label: 'Plot size', help: 'How big the gardens are. Low is high up in the air.' },
    uRoofs: { ...pct(50, 0, 1), label: 'Homes', help: 'How many plots have round homes with green roofs. 0 = only gardens.' },
    uSunPanels: { ...pct(45, 0, 1), label: 'Sun fields', help: 'How many plots have rows of sun panels. 0 = none.' },
    uWaterways: { ...pct(40, 0, 1), label: 'Canals', help: 'How wide the water is that winds through the town. 0 = no canals.' },
    uPathLights: { ...pct(50, 0, 1), label: 'Path lights', help: 'Little lights that travel along the paths between the gardens. 0 = none.' },
    uTownFlight: { ...pct(35, 0, 1.6), label: 'Flying', help: 'How fast you fly over the town. 0 = you hang still in the air.' },
    uDayHour: dayHour(80),
    uNatural: natural(85),
    uGlow: { ...pct(50, 0, 1.4), label: 'Glow', help: 'How brightly the lamps shine, most of all in the evening.' },
    uZoom: { ...pct(50, 0.4, 1.6), shaderFar: 6 },
  },
  gears: {
    uPalette: fullPalette(42),
    uTeeth: { ...count(20, 8, 40), step: 4, label: 'Teeth', help: 'How many teeth each gear has. It goes in steps of 4, so all neighbors fit into each other.' },
    uGearSize: { ...pct(30, 0.18, 0.75), label: 'Gear size' },
    uGearLayers: { ...count(3, 1, 4), label: 'Layers', help: 'How many layers of gears lie behind each other.' },
    uGearCount: { ...pct(65, 0.15, 1), label: 'How many gears', help: 'Low leaves gaps to look through, high fills every place.' },
    uGearMix: { ...pct(45, 0, 1), label: 'Big and small', help: 'Puts big wheels and tiny ones between the others. 0 = all wheels in a layer have the same size.' },
    uGearPlanets: { ...pct(35, 0, 1), label: 'Planet gears', help: 'Rings with teeth on the inside. Small gears travel round in them, like planets round a sun. 0 = none.' },
    uGearOvals: { ...pct(30, 0, 1), label: 'Oval gears', help: 'Pairs that are not round and still fit: one speeds up while the other slows down. 0 = none.' },
    uGearRacks: { ...pct(25, 0, 1), label: 'Straight gears', help: 'Long bars with teeth that slide through the picture and turn wheels (a rack and pinion). 0 = none.' },
    uGearMetal: { ...pct(65, 0, 1), label: 'Real metal', help: 'High is brass, steel and copper. Low is painted in the colors of the palette. In the drawings, high has the usual colors of such a drawing.' },
    uGearShine: { ...pct(55, 0, 1.5), label: 'Shine' },
    uSpin: { ...pct(35, 0, 1.5), label: 'Turning', help: 'How fast the gears turn. 0 stops the machine.' },
    uGlow: { ...pct(45, 0, 1.4), label: 'Glow', help: 'Warm light from behind the gears, and around the jewels.' },
    uZoom: { ...pct(50, 0.4, 1.6), shaderFar: 6 },
  },
  spectrum: {
    uPalette: fullPalette(21),
    uLayout: { value: 0, min: 0, max: 3, step: 1, kind: 'spectrumLayout', label: 'Layout' },
    uBarCount: { ...count(40, 8, 96), label: 'Bars' },
    uGap: { ...pct(30, 0, 0.8), label: 'Gap' },
    uGain: { ...pct(50, 0.4, 1.6), label: 'Height' },
    uGlow: { ...pct(45, 0, 1.5), label: 'Glow' },
    uRound: { ...pct(40, 0, 1), label: 'Roundness' },
    uCaps: { ...toggle(1), label: 'Peak caps' },
    uZoom: { ...pct(50, 0.6, 1.6) },
  },
  mandala: {
    uPalette: fullPalette(10),
    uPetals: { ...count(8, 3, 24), label: 'Petals' },
    uRings: { ...count(5, 1, 10), label: 'Rings' },
    uSpin: { ...pct(30, 0, 1.2), label: 'Spin' },
    uDetail: { ...pct(60, 0, 1), label: 'Detail' },
    uGlow: { ...pct(50, 0, 1.6), label: 'Glow' },
    uWarp: { ...pct(35, 0, 1.5), label: 'Breathe' },
    uLineWidth: { ...pct(30, 0, 1), label: 'Line width' },
    uZoom: { ...pct(50, 0.5, 2.2), shaderFar: 6 },
  },
  // The three relatives of Spiro Flow: a 3D cord, woven threads, and stirred paint.
  knot: {
    uPalette: fullPalette(38),
    uLoops: { ...count(3, 1, 12), label: 'Loops', help: 'How many strands lie side by side in the coil.' },
    uWinds: { ...count(7, 1, 12), label: 'Windings', help: 'How often each strand winds around the ring before it comes back. Different numbers here and in Loops make different knots.' },
    uCord: { ...pct(45, 0.025, 0.25), label: 'Cord thickness', help: 'How thick the cord is. High fills the knot up until the strands touch.' },
    uPetalDepth: { ...pct(0, 0, 1), label: 'Petals', help: 'Bends the round ring into a flower with as many petals as there are Loops. 0 is round.' },
    uGloss: { ...pct(65, 0, 1.4), label: 'Gloss', help: 'How strongly the surface mirrors the lamps. 0 is matte.' },
    uGlow: { ...pct(40, 0, 1.4), label: 'Glow' },
    uSpin: { ...pct(40, 0, 1.5), label: 'Spin' },
    uWarp: { ...pct(30, 0, 1), label: 'Breathe', help: 'The coil slowly swells and shrinks. 0 keeps its size.' },
    uZoom: { ...pct(50, 0.4, 1.6), shaderFar: 6 },
  },
  lace: {
    uPalette: fullPalette(34),
    // Own names: with Mandala's uPetals and uRings, one visual would start with the other's numbers.
    uWeavePetals: { ...count(7, 2, 24), label: 'Petals', help: 'How many loops go around the inner ring. The outer rings get a few more each.' },
    uWeaveRings: { ...count(3, 1, 6), label: 'Rings' },
    uThreads: { ...count(7, 1, 30), label: 'Threads', help: 'How many threads are woven in each ring.' },
    uThreadWidth: { ...pct(40, 0, 1), label: 'Thread width' },
    uSwirlTwist: { ...center(50, -1, 1), label: 'Swirl', help: 'Winds the rings into a spiral, one way or the other. 50 is straight.' },
    uGlow: { ...pct(40, 0, 1.6), label: 'Glow' },
    uSpin: { ...pct(35, 0, 1.5), label: 'Spin' },
    uWarp: { ...pct(35, 0, 1), label: 'Breathe', help: 'The loops slowly reach farther and pull back. 0 keeps their size.' },
    uZoom: { ...pct(50, 0.4, 1.6), shaderFar: 6 },
  },
  marble: {
    uPalette: fullPalette(31),
    uPaint: {
      ...choice(0, 'Paint', ['Rings', 'Stripes', 'Flower', 'Drops']),
      help: 'How the paint was poured before the stirring starts.',
    },
    uStirrers: { ...count(6, 1, 12), label: 'Stirring sticks', help: 'How many sticks run through the paint on spirograph loops.' },
    uStir: { ...pct(50, 0, 1), label: 'Stirring', help: 'How far each stick drags the paint around. 0 leaves the paint as it was poured.' },
    uStirSize: { ...pct(45, 0, 1), label: 'Swirl size' },
    uStripes: { ...pct(35, 3, 24), label: 'Color stripes', help: 'How many stripes of color there are. Higher is more and thinner.' },
    uGloss: { ...pct(65, 0, 1.4), label: 'Gloss', help: 'How wet and thick the paint looks. 0 is flat color.' },
    uSpin: { ...pct(40, 0, 1.5), label: 'Stick speed', help: 'How fast the sticks go around. 0 holds them still while the colors keep flowing.' },
    uZoom: { ...pct(50, 0.4, 1.6), shaderFar: 6 },
  },
  fractals: {
    uPalette: fullPalette(6),
    uFractal: {
      ...choice(0, 'Fractal', [
        'Julia', 'Mandelbrot', 'Burning Ship', 'Newton', 'Triangles', 'Snowflake', 'Bubbles', 'Crystal',
      ]),
      help: 'Which fractal is drawn. A fractal is a pattern that keeps repeating itself, smaller and smaller, however far you zoom in.',
    },
    uArms: { ...count(2, 2, 8), label: 'Arms', help: 'How many arms, corners or mirrored slices the fractal has. 2 is the classic shape.' },
    uDive: { ...pct(45, 0, 1), label: 'Dive', help: 'How deep the picture zooms into the fractal before it comes back out. 0 stays at the surface.' },
    uMorph: { ...pct(40, 0, 1), label: 'Morph', help: 'How much the shape bends and changes over time. 0 keeps one shape.' },
    uBands: { ...pct(40, 0.25, 2.5), label: 'Color bands', help: 'How many color steps run through the pattern. Low is smooth, high is stripy.' },
    uGlow: { ...pct(40, 0, 1), label: 'Edge glow' },
    uZoom: { ...pct(50, 0.4, 1.6), shaderFar: 6 },
  },
  reaction: {
    uPalette: fullPalette(6),
    uPattern: { value: 0, min: 0, max: 5, step: 1, kind: 'rdPattern', label: 'Pattern' },
    uMorph: { ...pct(35, 0, 1), label: 'Morph' },
    uSeeds: { ...pct(30, 0, 2), label: 'Seed drops' },
    uPopulation: { ...pct(50, 0, 1), label: 'Population' },
    uRelief: { ...pct(55, 0, 1.6), label: 'Relief' },
    uGlow: { ...pct(35, 0, 1.4), label: 'Glow' },
    uZoom: { ...pct(50, 0.5, 2.5) },
  },
  // Crystal 2D and Crystal 3D: 15 and 16 settings besides colors and zoom, counting the extras in custom/frost.js and gem.js.
  frost: {
    uPalette: fullPalette(15),
    uIceArms: { ...count(6, 3, 10), label: 'Arms', help: 'In how many directions the ice likes to grow. Real snow always has 6. Changing it starts a new crystal.' },
    uIceSeeds: { ...count(1, 1, 40), label: 'Crystals', help: 'How many crystals start growing. 1 is a single snowflake, many cover the screen like frost on a window. Changing it starts over.' },
    uIceBranch: { ...pct(50, 0.85, 2.05), label: 'Branches', help: 'How much heat the freezing water gives off. Low grows broad solid plates, high grows thin feathery branches.' },
    uIceSharp: { ...pct(55, 0.004, 0.055), label: 'Straight arms', help: 'How strictly the arms keep to their directions. Low is round and coral-like, high is straight and pointed.' },
    uIceTwigs: { ...pct(15, 0, 1), label: 'Wildness', help: 'Tiny random pushes while the ice grows. They wake up extra side branches. 0 = neat and even.' },
    uIceTurn: { ...pct(60, 0, 1), label: 'Mixed directions', help: 'Turns every crystal its own way. 0 = all point the same way. You see it best with many crystals.' },
    uIceGrow: { ...pct(35, 30, 700), label: 'Growth speed', help: 'How fast the ice grows. Speed at the top changes it too.' },
    uIceStay: { ...pct(30, 1, 40), label: 'Stay time', help: 'How long a finished crystal stays before it melts and a new one starts: from 1 to 40 seconds.' },
    uIceRelief: { ...pct(60, 0, 1.4), label: 'Facets', help: 'How raised and cut the ice looks. 0 = flat.' },
    uGlow: { ...pct(45, 0, 1.4), label: 'Glow' },
    uZoom: { ...pct(50, 0.4, 1.6), shaderFar: 6 },
  },
  gem: {
    uPalette: fullPalette(24),
    uMineral: {
      ...choice(0, 'Mineral', ['Quartz', 'Emerald', 'Topaz', 'Calcite', 'Fluorite', 'Diamond', 'Garnet']),
      help: 'Which mineral grows. Each one has the flat faces and angles of the real stone.',
    },
    uStoneCount: { ...count(8, 1, 12), label: 'Crystals', help: 'How many crystals grow together. 1 is a single stone.' },
    uLength: { ...pct(55, 0, 1), label: 'Length', help: 'How fast the ends grow compared to the sides. Low is short and wide, high is long and thin.' },
    uCorners: { ...pct(35, 0, 1), label: 'Corner faces', help: 'How much the small faces at the corners and tips cut into the big ones.' },
    uUneven: { ...pct(30, 0, 1), label: 'Uneven faces', help: 'Lets some faces grow faster than others, like in nature. 0 = perfectly even.' },
    uVariety: { ...pct(55, 0, 1), label: 'Big and small', help: 'Mixes big and small crystals. 0 = all the same size.' },
    uFan: { ...pct(70, 0, 1), label: 'Spread', help: 'Low stands the crystals side by side in a bundle, high lets them burst out in all directions.' },
    uGrowTime: { ...pct(60, 60, 5), label: 'Growth speed', help: 'How fast the crystals grow: from a minute down to 5 seconds. Speed at the top changes it too.' },
    uGemKeep: { ...pct(0, 0, 1), label: 'Keep growing', help: 'How long the crystals go on growing: up to 12 times as long. New ones keep coming in between, and the ones that are there keep getting bigger. 0 = one short growth.' },
    uGrownStay: { ...pct(30, 1, 60), label: 'Stay time', help: 'How long the finished crystals stay before they melt and new ones start: from 1 to 60 seconds.' },
    uClear: { ...pct(65, 0, 1), label: 'Clearness', help: 'Low is solid stone, high is clear glass that bends the light.' },
    uSpin: { ...pct(30, 0, 0.8), label: 'Spin' },
    uGlow: { ...pct(45, 0, 1.4), label: 'Inner light', help: 'Light that shines from the root of the crystals.' },
    uZoom: { ...pct(50, 0.4, 1.6), shaderFar: 6 },
  },
  life: {
    uPalette: fullPalette(3),
    uRule: choice(0, 'Rule', ['Conway', 'HighLife', 'Day & Night', 'Maze', 'Coral', 'Amoeba']),
    uPopulation: { ...pct(50, 0, 1), label: 'Population' },
    uSeeds: { ...pct(30, 0, 2), label: 'Seed drops' },
    uCellSize: { ...pct(45, 1, 0), label: 'Cell size' },
    uTrail: { ...pct(55, 0, 1), label: 'Trails' },
    uRound: { ...pct(60, 0, 1), label: 'Roundness' },
    uGlow: { ...pct(45, 0, 1.4), label: 'Glow' },
    uZoom: cellZoom(),
  },
  cyclic: {
    uPalette: fullPalette(9),
    uStyle: choice(0, 'Style', ['Spirals', 'Waves', 'Crystals', 'Storm']),
    uPopulation: { ...pct(50, 0, 1), label: 'Population' },
    uSeeds: { ...pct(15, 0, 2), label: 'Seed drops' },
    uCellSize: { ...pct(55, 1, 0), label: 'Cell size' },
    uTrail: { ...pct(50, 0, 1), label: 'Trails' },
    uGlow: { ...pct(45, 0, 1.4), label: 'Glow' },
    uZoom: cellZoom(),
  },
  illusions: {
    uPalette: fullPalette(6),
    uIllusion: choice(0, 'Illusion', [
      'Rotating snakes', 'False spiral', 'Slanted wall', 'Checker bulge',
      'Sparkle grid', 'Rolling dots', 'Moiré rings', 'Hypno spiral',
    ]),
    // randomMin: Randomize and drift stay above it, because a weak trick is no illusion.
    uTrick: { ...pct(100, 0, 1), label: 'Illusion strength', randomMin: 70 },
    uDensity: { ...pct(35, 0, 1), label: 'How much pattern' },
    uTint: { ...pct(70, 0, 1), label: 'Color amount' },
    uSway: { ...pct(20, 0, 1), label: 'Sway' },
    uZoom: { ...pct(50, 0.4, 1.6), shaderFar: 6 },
  },
  tunnel: {
    uPalette: fullPalette(3),
    uTwist: { ...pct(35, 0, 2.4), label: 'Twist' },
    uDetail: { ...pct(40, 0, 1), label: 'Ribs' },
    uGlow: { ...pct(55, 0, 1.6), label: 'Glow' },
    uFog: { ...pct(32, 0, 1), label: 'Fog' },
    uWarp: { ...pct(28, 0, 1.4), label: 'Bend' },
    uZoom: { ...pct(58, 0.22, 2.4), shaderFar: 7.5 },
  },
  orb: {
    uPalette: fullPalette(8),
    uSpin: { ...pct(40, 0.15, 2.2), label: 'Spin' },
    uDetail: { ...pct(45, 0, 1), label: 'Detail' },
    uGlow: { ...pct(60, 0, 1.8), label: 'Rim glow' },
    uWarp: { ...pct(40, 0.2, 2.4), label: 'Surface' },
    uNoise: { ...pct(0, 0, 1), label: 'Noise' },
    uZoom: { ...pct(55, 0.18, 2.2), shaderFar: 7 },
  },
  starspin: {
    uPointSize: { ...pct(55, 0.35, 2.8), label: 'Orbit size' },
    uPointShape: { value: 4, min: 0, max: 9, step: 1, kind: 'pointShape', label: 'Point shape' },
    uMotion: { value: 1, min: 0, max: 5, step: 1, kind: 'starMotion', label: 'Motion' },
    uSpin: { ...pct(48, 0, 2.4), label: 'Spin' },
    uWobble: { ...pct(35, 0, 1), label: 'Wobble' },
    uNoise: { ...pct(25, 0, 1), label: 'Noise' },
    uArms: { ...pct(60, 3, 9), label: 'Star arms' },
    uPointRotation: { ...center(50, -3.1416, 3.1416), label: 'Point rotation' },
    uTransparency: { ...pct(18, 1, 0.08), label: 'Transparency' },
    ...trailControls(),
    uOrbitCount: count(48, 1, 200),
    uTwist: pct(36, 0, 3),
    uPulse: pct(28, 0, 0.8),
    uZoom: { value: 58, min: 0, max: 100, step: 1, kind: 'zoom', shaderMin: -5.2, shaderMax: 6.4, invert: true, zoomEnds: POINT_ZOOM_ENDS },
    uPalette: fullPalette(5),
    uObjectScale: objectScale(),
    uHueShift: pct(40, 0, 1),
    uColorSpeed: pct(55, 0, 2),
    uColorSpread: pct(70, 0.2, 1.5),
  },
  ribbons: {
    uPalette: fullPalette(0),
    uRibbonCount: count(5, 2, 10),
    uRibbonShape: { value: 0, min: 0, max: 10, step: 1, kind: 'ribbonShape', label: 'Shape' },
    uSpinPattern: { value: 0, min: 0, max: 4, step: 1, kind: 'ribbonSpin', label: 'Spin pattern' },
    uThickness: pct(30, 0.01, 0.12),
    uTwistAmount: pct(38, 0, 4),
    uWave: { ...pct(38, 0, 1), label: 'Wave' },
    uGlow: { ...pct(45, 0, 1), label: 'Glow' },
    uSpread: { ...pct(0, 0, 1), label: 'Spread' },
    uAngle: { ...pct(35, 0, 3.14159), label: 'Angle spread' },
    uNoise: { ...pct(20, 0, 1), label: 'Noise' },
    uShapeWaves: { ...pct(50, 0.25, 1.75), label: 'Wave count' },
    uShapeSharp: { ...pct(0, 0, 1), label: 'Sharpness' },
    uShapeCurl: { ...pct(50, -1.5, 1.5), label: 'Curl' },
    uShapeTaper: { ...pct(0, 0, 1), label: 'Taper' },
    uShapeVariety: { ...pct(0, 0, 1), label: 'Variety' },
    uZoom: { ...pct(50, 0.04, 2.5), shaderFar: 8 },
  },
  layers: {
    uPalette: fullPalette(11),
    uPatternA: { value: 0, min: 0, max: 5, step: 1, kind: 'patternType', label: 'Pattern A' },
    uPatternB: { value: 1, min: 0, max: 5, step: 1, kind: 'patternType', label: 'Pattern B' },
    uPatternC: { value: 3, min: 0, max: 5, step: 1, kind: 'patternType', label: 'Pattern C' },
    uLayerCount: { ...count(4, 2, 6), label: 'Layer count' },
    uMix: { ...pct(55, 0, 1), label: 'Layer mix' },
    uLayerScale: { ...pct(40, 0.15, 1.2), label: 'Layer scale' },
    uSpeedOffset: { ...pct(35, 0, 1.6), label: 'Speed offset' },
    uNoise: { ...pct(0, 0, 1), label: 'Noise' },
    uZoom: { value: 13, min: 0, max: 100, step: 1, shaderMin: 0.35, shaderMax: 8.95, shaderFar: 24 },
    uObjectScale: objectScale(),
  },
};
