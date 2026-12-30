// The menu has two sizes. Simple shows ten controls and nothing else; Pro is the whole menu.
//
// Simple is not a second menu: its rows are the rows of the Pro menu, lifted out of their sections by the
// style sheet (.menu-simple in index.html). So everything a row can do works in both.
//
// - What Simple shows is SIMPLE_ROWS below. Two of the ten belong to the visual on screen: SIMPLE_OWN.
//   A visual without a line there shows its first two settings, so a new one works by itself.
// - Pro is at most two clicks deep: a colored section, then a section in it. A section inside that one can't
//   fold: makeHeading() turns it into a plain heading. paintFolderHeaders in src/SettingsPanel.js does that
//   by itself for every section that is made deeper.

const MODE_KEY = 'lobby-menu-mode';
export const SIMPLE_COUNT = 10;

/** 'own' stands for one of the visual's own settings. */
const SIMPLE_ROWS = ['shader', 'preset', 'uPalette', 'uSpeed', 'uZoom', 'own', 'own', 'uFxMirror', 'uFx3dShape', 'musicEnabled'];
/** Take the place of a row that this visual doesn't have. */
const INSTEAD = ['uBloom', 'uSaturation', 'uBrightness', 'uFxSnow'];

/** The two settings that change each visual the most. */
const SIMPLE_OWN = {
  aurora: ['uCurtains', 'uSkyDance'],
  blocks: ['uBlockMove', 'uBlockPush'],
  cave: ['uCrystals', 'uShimmer'],
  city: ['uCityStyle', 'uCityMusic'],
  coderain: ['uStreams', 'uLetterSize'],
  cyclic: ['uStyle', 'uCellSize'],
  fireworks: ['uFireworkKind', 'uShells'],
  flow: ['uFieldShape', 'uParticleCount'],
  gardentown: ['uTownPlan', 'uDayHour'],
  fractals: ['uFractal', 'uDive'],
  frost: ['uIceArms', 'uIceBranch'],
  gears: ['uGearsStyle', 'uGearMix'],
  gem: ['uMineral', 'uStoneCount'],
  illusions: ['uIllusion', 'uTrick'],
  jelly: ['uSwarm', 'uSwarmKinds'],
  kaleido: ['uSegments', 'uWarp'],
  knot: ['uLoops', 'uWinds'],
  lace: ['uWeavePetals', 'uWeaveRings'],
  landscape: ['uRidgeHeight', 'uRidgeMist'],
  layers: ['uPatternA', 'uPatternB'],
  life: ['uRule', 'uCellSize'],
  mandala: ['uPetals', 'uRings'],
  marble: ['uPaint', 'uStir'],
  metaballs: ['uBallCount', 'uSoftness'],
  mirrors: ['uLampShape', 'uLampCount'],
  orb: ['uDetail', 'uWarp'],
  particles: ['uDance', 'uGrainSize'],
  rain: ['uDropCount', 'uLightCount'],
  reaction: ['uPattern', 'uMorph'],
  ribbons: ['uRibbonShape', 'uRibbonCount'],
  skygarden: ['uDayHour', 'uIslands'],
  smoke: ['uPuffSize', 'uCurl'],
  spectrum: ['uLayout', 'uBarCount'],
  spiro: ['uMotion', 'uOrbitCount'],
  spocks: ['uStampShape', 'uRotate'],
  starspin: ['uMotion', 'uArms'],
  sunwindow: ['uSunPetals', 'uDaylight'],
  tunnel: ['uTwist', 'uDetail'],
  water: ['uShoreLevel', 'uShoreWaves'],
  wormhole: ['uChevrons', 'uSwirl'],
};

/** Someone who never chose gets Simple. The quality check (?qa) presses its way through the whole menu. */
export function loadMenuMode() {
  if (new URLSearchParams(window.location.search).has('qa')) return 'pro';
  try {
    return localStorage.getItem(MODE_KEY) === 'pro' ? 'pro' : 'simple';
  } catch {
    return 'simple';
  }
}

export function saveMenuMode(mode) {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    /* private mode: Simple again next time */
  }
}

/**
 * The names of the ten settings, from the top.
 * specs: the visual's own settings. has(key, picked): is there a row for it that can be used now? picked: it is in SIMPLE_OWN.
 */
export function simpleKeys(shaderId, specs, has) {
  const shared = new Set([...SIMPLE_ROWS, ...INSTEAD]);
  const picked = SIMPLE_OWN[shaderId] ?? [];
  const own = [...picked, ...Object.keys(specs).filter((key) => !specs[key].extra && specs[key].kind !== 'rgb')]
    .filter((key, index, all) => !shared.has(key) && all.indexOf(key) === index && has(key, picked.includes(key)));
  const keys = SIMPLE_ROWS.map((key) => (key === 'own' ? own.shift() : key)).filter((key) => key && has(key, picked.includes(key)));
  const more = [...INSTEAD.filter(has), ...own];
  return [...keys, ...more].slice(0, SIMPLE_COUNT);
}

/** A section that can't fold: its name is a heading above its rows. Its ↻ and 🔒 stay. */
export function makeHeading(folder) {
  if (folder.isHeading) return;
  folder.open();
  folder.isHeading = true;
  // Whatever closes or opens sections (Close all, N, a knob, Reset all) passes this one by.
  folder.open = () => folder;
  folder.openAnimated = () => folder;
  folder.domElement.classList.add('is-heading');
  folder.$title.removeAttribute('aria-expanded');
  folder.$title.tabIndex = -1;
}
