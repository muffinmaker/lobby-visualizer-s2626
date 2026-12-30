// What the letters are made of (chrome, fire, neon, …) and ready-made styles that set everything at once.

export const TEXT_LOOKS = {
  Plain: 'none',
  'Neon sign': 'neon',
  'Hollow (outline only)': 'hollow',
  '3D block': 'block',
  'Comic pop': 'comic',
  Chrome: 'chrome',
  Gold: 'gold',
  Fire: 'fire',
  Ice: 'ice',
  Hologram: 'holo',
  'Candy stripes': 'candy',
  'Sunset stripes': 'sunset',
  'Sound meter (fills up)': 'meter',
};

/** Looks painted as a picture inside each letter (the colors are in index.html, under data-look). */
export const PAINTED_LOOKS = new Set(['chrome', 'gold', 'fire', 'ice', 'holo', 'candy', 'sunset', 'meter']);
/** Painted looks that move by themselves. */
export const MOVING_LOOKS = new Set(['fire', 'holo', 'meter']);

/** Each style starts from the normal values; size, place, opacity and your words stay as they are. */
const STYLES = {
  'Neon club': {
    textLook: 'neon', textColor1: '#ff2bd6', textFont: 'Rounded', textWeight: 500, textEffect: 'float',
    textReact: 'beat', textMusicGlow: 80,
  },
  'Broken glass': {
    textLook: 'ice', textFont: 'Impact', textCaps: true, textEffect: 'shatter', textReact: 'beat', textEffectAmount: 60,
  },
  'Digital glitch': {
    textFont: 'Mono', textWeight: 800, textCaps: true, textEffect: 'digital', textReact: 'beat', textEffectAmount: 75,
  },
  Jelly: {
    textLook: 'candy', textColor1: '#ff5fa8', textColor2: '#ffd9ec', textFont: 'Rounded', textWeight: 900,
    textEffect: 'jiggle', textReact: 'bass', textShadow: 25,
  },
  'Sound meter': {
    textLook: 'meter', textColor1: '#35f0a1', textColor2: '#1c5b8f', textFont: 'Futura', textWeight: 800, textCaps: true,
    textEffect: 'equalizer', textReact: 'energy',
  },
  'Gold show': {
    textLook: 'gold', textFont: 'Didot', textWeight: 700, textEffect: 'ripple', textReact: 'mid', textShadow: 35,
  },
  'Chrome 80s': {
    textLook: 'chrome', textFont: 'Futura', textWeight: 900, textItalic: true, textCaps: true, textEffect: 'punch',
    textReact: 'kick', textGlow: 35, textColor2: '#ff3fb4', textGlowColor: 'color2',
  },
  'On fire': {
    textLook: 'fire', textFont: 'Impact', textCaps: true, textEffect: 'jiggle', textEffectAmount: 40, textReact: 'bass',
    textColor1: '#ff6a00', textGlow: 45, textGlowColor: 'color1', textMusicGlow: 70,
  },
  'Comic pop': {
    textLook: 'comic', textColor1: '#ffe14d', textColor2: '#ff3d5a', textFont: 'Marker', textWeight: 800, textCaps: true,
    textTilt: 42, textEffect: 'dance', textReact: 'beat',
  },
  'Spinning record': {
    textFont: 'Condensed', textWeight: 700, textCaps: true, textShape: 'circle', textEffect: 'rotate', textEffectAmount: 60,
    textBeat: 40,
  },
  'Wave rider': {
    textLook: 'holo', textFont: 'Rounded', textWeight: 900, textShape: 'wave', textEffect: 'letterwave', textReact: 'mid',
  },
  'Secret code': {
    textColor: 'custom', textColor1: '#4dff88', textFont: 'Mono', textWeight: 700, textGlow: 30, textEffect: 'scramble',
    textReact: 'beat',
  },
  Sunset: {
    textLook: 'sunset', textFont: 'Futura', textWeight: 900, textCaps: true, textShape: 'arch', textShapeAmount: 40,
    textEffect: 'punch', textEffectAmount: 40, textReact: 'kick',
  },
  'Echo tunnel': {
    textLook: 'hollow', textColor: 'custom', textColor1: '#7de3ff', textFont: 'Avenir', textWeight: 900, textCaps: true,
    textEffect: 'echo', textReact: 'beat',
  },
  'Building blocks': {
    textLook: 'block', textColor1: '#ffd166', textColor2: '#d1495b', textFont: 'Rounded', textWeight: 900, textCaps: true,
    textEffect: 'fall', textReact: 'beat', textShadow: 0,
  },
};

export const TEXT_STYLE_CHOICES = { None: 'none', ...Object.fromEntries(Object.keys(STYLES).map((name) => [name, name])) };

const KEEP = new Set([
  'textStyle', 'textSize', 'textOpacity', 'textPosition', 'textAlign', 'textAutoFit', 'textX', 'textY', 'textWidth',
  'textCycle', 'textCycleSeconds',
]);

/** Every setting a style decides on, starting from the normal values. */
export function styleValues(name, defaults) {
  const values = Object.fromEntries(Object.entries(defaults).filter(([key]) => !KEEP.has(key)));
  return { ...values, ...(STYLES[name] ?? {}) };
}
