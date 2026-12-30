// What the picture does at this moment, in the few words the sound needs (STILL_WORLD in SoundEngine.js).
import { calmValues } from '../calmMode.js';
import { GALAXIES, TAKING_TURNS, galaxyOf } from '../galaxies.js';
import { GALAXY } from '../particleSim.js';
import { ZOOM_MAIN } from '../endlessZoom.js';
import { riseSeconds } from '../cityGrowth.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const share = (percent, normal = 0) => clamp01((percent ?? normal) / 100);

/** Two galaxies are between 0.41 and 0.59 apart (middles() in src/galaxies.js). 0 is far, 1 is near. */
const nearness = ({ x, y, z, w }) => clamp01((0.59 - Math.hypot(x - z, y - w)) / 0.18);

/** The galaxy that Particles makes now, or null when they do something else. The tour and a new life change it without a slider. */
function galaxyNow(state, visualizer) {
  if (state.shader !== 'particles') return null;
  const sim = visualizer.sims.particles;
  const living = visualizer.life?.running && sim?.galaxy;
  if ((living ? sim.uniforms.uDance.value : Math.round(state.uDance)) !== GALAXY) return null;
  const choice = Math.round(state.uGalaxy);
  const kind = living || choice === TAKING_TURNS ? sim?.galaxy?.now ?? 0 : galaxyOf(choice);
  return { name: GALAXIES[kind].name, near: sim ? nearness(sim.mids) : 0.5 };
}

/** What a visual sounds like: nearly always itself, but a galaxy sounds like space, and the City can be one of the future. */
function soundOf(visual, values) {
  if (visual === 'particles' && Math.round(values?.uDance ?? 0) === GALAXY) return 'galaxy';
  return visual === 'city' && values?.uCityStyle > 0 ? 'skycity' : visual;
}

const soft = (from, to, x) => {
  const t = clamp01((x - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const dayAt = (hour) => ({ day: soft(0.25, 0.7, hour), night: 1 - soft(0.08, 0.42, hour) });

/**
 * What there is to hear in a visual now, 0 to 1 each: the names after `by` in its recipe (soundscapes.js).
 * now(key, most) is the setting as it is drawn at this moment, so a life, Drift and the time of day are in it.
 */
const SCENES = {
  skygarden(now) {
    const { day, night } = dayAt(now('uDayHour'));
    const wind = now('uWindPower', 1.6);
    return { day, night, birds: day * (0.3 + 0.7 * now('uSkygardenBirds')), falls: 1.5 * now('uWaterfalls'), wind: 0.2 + 1.2 * wind, mill: 1.6 * wind * now('uHomes'), ships: now('uSkygardenShips'), seeds: now('uSkygardenSeeds') };
  },
  sunwindow: (now) => ({ day: now('uDaylight'), shimmer: 0.2 + 0.8 * now('uSunwindowShimmer') }),
  gardentown(now) {
    const { day, night } = dayAt(now('uDayHour'));
    return { day, night, birds: day, water: now('uWaterways') > 0.01 ? 0.3 + 0.9 * now('uWaterways') : 0, balloons: now('uGardentownBalloons'), lamps: night * now('uPathLights'), clouds: now('uGardentownClouds') };
  },
  skycity: (now) => ({ traffic: now('uCityTraffic'), lamps: now('uCityLamps') }),
  gears(now) {
    // Draws itself: a pencil while the lines appear, and the machine is only heard once it turns.
    const style = Math.round(5 * now('uGearsStyle', 5)); // GEAR_STYLES in src/shaders/custom/gears.js
    const drawing = now('uGearsDraw') > 0.001 && style > 1 && now('uGearsPen') < 1 ? 1 : 0;
    const metal = [1, 0.4, 0.25, 0, 0, 0][style] ?? 1; // only real gears are heavy
    const drawn = { toy: style === 1, computer: style === 2 || style === 3, paper: style > 3 };
    return { metal: metal * (1 - drawing), jewels: now('uGearsJewels'), ...Object.fromEntries(Object.entries(drawn).map(([name, is]) => [name, is ? 1 : 0])), planets: now('uGearPlanets'), ovals: now('uGearOvals'), racks: now('uGearRacks'), steam: now('uGearsSteam'), tick: now('uGearsTick'), drawing };
  },
};

function sceneOf(sound, id, values, visualizer) {
  const drawn = visualizer.materials?.[id]?.uniforms;
  return SCENES[sound]?.((key, most = 1) => (typeof drawn?.[key]?.value === 'number' ? clamp01(drawn[key].value / most) : share(values?.[key])));
}

const part = (x) => x - Math.floor(x);
/** The jellyfish that swim up: how often each has come up from below, its size and its side (as in src/shaders/custom/jelly.js). */
function swimmersNow(visualizer) {
  const u = visualizer.materials?.jelly?.uniforms;
  if (!(u?.uSwimUp?.value > 0.01)) return null;
  const count = Math.min(24, Math.ceil(u.uSwarm.value));
  return Array.from({ length: count }, (_, i) => {
    const turn = Math.floor(part(i * 0.618034 + 0.31) + u.uJellyRun.value);
    return { turn, size: clamp01((i + 1) / u.uSwarm.value), pan: 1.7 * (part(i * 0.754877 + 0.42 + ((u.uLifeKind?.value ?? 0) + turn * 7) * 0.381) - 0.5) };
  });
}

/** The buildings that grow (src/cityGrowth.js): how far up each plot is, and the seconds it takes. */
function towersNow(visualizer) {
  const u = visualizer.materials?.city?.uniforms;
  if (!u?.uCityRise || !(u.uCityMusic?.value > 0.05)) return null;
  return { heights: u.uCityRise.value, seconds: riseSeconds(u.uCityPace.value) };
}

/** The 3D shape that melts into the next one (Flow into the next): which change it is, and how far, 0 to 1. */
function meltingNow(state, visualizer) {
  const flow = visualizer.camera?.flow;
  if (!flow || !(state.uFx3dFlow > 0.5) || !flow.from) return null;
  return { turn: flow.at, going: flow.going, from: flow.now.x, to: flow.now.y };
}

/** The endless zoom: which visual is all around you, and how near each of them is. Its keys are `main` and '0 marble'. */
function deepNow(visualizer) {
  const { deep, deepPages } = visualizer;
  if (!deep?.on || !deep.pages.length) return null;
  const { top, next, into } = deep;
  const near = {};
  if (top === next) near[top] = 1;
  else Object.assign(near, { [top]: 1 - soft(0.4, 0.9, into), [next]: soft(0.1, 0.6, into) });
  const idOf = (page) => (page === ZOOM_MAIN ? ZOOM_MAIN : deepPages?.get(page)?.shaderId);
  return {
    pace: deep.pace,
    twist: deep.twist / (2 * Math.PI) / deep.step,
    around: idOf(into > 0.6 ? next : top),
    several: deep.pages.length > 1,
    near: Object.fromEntries(Object.entries(near).map(([page, much]) => [idOf(page), much])),
    turns: new Set(deep.pages.map(idOf)),
  };
}

/** state: the menu's settings. label: the visual's name. words: the text on the picture. */
export function pictureNow({ state, visualizer, label, words }) {
  const { uSpeed, uBrightness, uFxRain, uFxSnow, uFxConfetti, uFxWind, uFxSparkle, uFxBokeh, uFxLeak, uWxGust, uWxStrength, uWxFly, uWxLand } = state;
  const sliders = { uSpeed, uBrightness, uFxRain, uFxSnow, uFxConfetti, uFxWind, uFxSparkle, uFxBokeh, uFxLeak, uWxGust, uWxStrength };
  const now = visualizer.calm ? calmValues(sliders) : sliders;
  const seen = share(now.uWxStrength, 100);
  const rain = share(now.uFxRain) * seen;
  const snow = share(now.uFxSnow) * seen;
  const confetti = share(now.uFxConfetti) * seen;
  const falling = Math.max(rain, snow, confetti) > 0.02;
  const blows = Math.min(1, (Math.abs((now.uFxWind ?? 50) - 50) / 50) * 0.6 + share(now.uWxGust) * 0.7);
  const layers = (state.mixers ?? []).filter((slot) => slot.on && slot.mix > 4).map((slot) => ({ id: slot.shader, values: slot.values, visual: soundOf(slot.shader, slot.values), level: slot.mix / 100 }));
  const main = state.mainLayer;
  // With its fader down the main visual is not on the screen: the layer that is seems to be the picture.
  const hidden = main && (!main.on || main.mix < 5) && layers.length;
  // When the visual grows and gets old (src/lifeCycle.js), the music does too.
  const living = visualizer.life?.running ? visualizer.life.numbers() : null;
  const grown = living && clamp01(living.uLifeGrow * (1 - 0.75 * living.uLifeOld) + 0.2 * living.uLifeBloom);
  const galaxy = hidden ? null : galaxyNow(state, visualizer);
  const shown = hidden ? layers[0].id : state.shader; // the visual itself
  const visual = hidden ? layers[0].visual : galaxy ? 'galaxy' : shown === 'particles' ? shown : soundOf(shown, state); // its soundscape
  const onScreen = (id) => shown === id || layers.some((layer) => layer.id === id);
  const zoom = deepNow(visualizer);
  // A visual that has its turn in the endless zoom is heard while it is near. The others stay with the main one.
  const near = (id) => (zoom ? zoom.near[zoom.turns.has(id) ? id : ZOOM_MAIN] ?? 0 : 1);
  const scenes = Object.fromEntries([[visual, sceneOf(visual, shown, hidden ? layers[0].values : state, visualizer)], ...layers.map((layer) => [layer.visual, sceneOf(layer.visual, layer.id, layer.values, visualizer)])].filter(([, scene]) => scene));
  // Ribbons that melt, curl or go their own way: so does their music.
  const feel = visual === 'ribbons' ? { soft: share(state.uRibbonsSoft), swirl: share(state.uRibbonsSwirl), loose: share(state.uRibbonsRandom) } : {};
  return {
    grown,
    visual,
    shown,
    scenes,
    towers: onScreen('city') ? towersNow(visualizer) : null,
    melting: meltingNow(state, visualizer),
    swimmers: onScreen('jelly') ? swimmersNow(visualizer) : null,
    deep: zoom && {
      pace: zoom.pace,
      twist: zoom.twist,
      main: near(ZOOM_MAIN),
      page: zoom.several ? (zoom.around === ZOOM_MAIN ? visual : layers.find(({ id }) => id === zoom.around)?.visual ?? visual) : null,
    },
    galaxy,
    feel,
    // Seed in Overall Look, and the number of this life: the same two that decide the shapes (uLifeKind).
    seed: (visualizer.seed ?? 0) + (living?.uLifeKind ?? 0),
    layers: layers.map((layer) => ({ visual: layer.visual, level: layer.level * near(layer.id) })),
    weather: { rain, snow, confetti, wind: falling ? blows : 0, twinkle: share(now.uFxSparkle) * seen, lights: share(now.uFxBokeh) * seen, leak: share(now.uFxLeak) * seen, falls: ['down', 'toward', 'away'][Math.round(uWxFly ?? 0)] ?? 'down', lands: share(uWxLand, 50) },
    speed: share(now.uSpeed, 50),
    light: share(now.uBrightness, 50),
    calm: visualizer.calm,
    strike: visualizer.lastStrike,
    label,
    words,
  };
}
